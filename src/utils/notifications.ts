import { auth } from '../lib/firebase';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getNotificationPermissionState(): BrowserNotificationPermission {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  groupId?: string | null;
  url?: string;
  silent?: boolean;
}

/**
 * Ensures there is an active Service Worker registration capable of receiving Web Push
 * events in both dev (where vite-plugin-pwa devOptions is disabled) and production
 * (where Workbox sw.js imports /sw-notifications.js).
 */
export function isRunningInCrossOriginIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function ensurePushServiceWorkerRegistration(): Promise<{
  registration: ServiceWorkerRegistration | null;
  error?: string;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { registration: null, error: 'Браузер не поддерживает Service Worker для push-уведомлений.' };
  }

  const waitForReady = async (fallback: ServiceWorkerRegistration | null, timeoutMs = 5000) => {
    try {
      return await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<ServiceWorkerRegistration | null>((resolve) =>
          window.setTimeout(() => resolve(fallback), timeoutMs),
        ),
      ]);
    } catch {
      return fallback;
    }
  };

  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) {
      if (existing.active) return { registration: existing };
      const ready = await waitForReady(existing, 4500);
      return ready
        ? { registration: ready }
        : { registration: null, error: 'Фоновый сервис уведомлений ещё не активирован.' };
    }

    // In production, Workbox registers /sw.js (which imports /sw-notifications.js).
    // If it hasn't registered yet, explicitly register /sw.js and fall back to /sw-notifications.js.
    if (import.meta.env.PROD) {
      let prodReg: ServiceWorkerRegistration | null = null;
      try {
        prodReg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch {
        try {
          prodReg = await navigator.serviceWorker.register('/sw-notifications.js', { scope: '/' });
        } catch (fallbackErr) {
          const msg = fallbackErr instanceof Error ? fallbackErr.message : '';
          return {
            registration: null,
            error: isRunningInCrossOriginIframe()
              ? 'Откройте приложение в отдельной вкладке Chrome (не внутри окна предпросмотра), чтобы подключить push-уведомления.'
              : `Не удалось запустить сервис уведомлений${msg ? ` (${msg})` : ''}.`,
          };
        }
      }
      const ready = await waitForReady(prodReg, 5500);
      return ready
        ? { registration: ready }
        : { registration: null, error: 'Не удалось активировать Service Worker. Перезагрузите страницу.' };
    }

    const registered = await navigator.serviceWorker.register('/sw-notifications.js', {
      scope: '/',
    });
    const ready = await waitForReady(registered, 5000);
    return ready
      ? { registration: ready }
      : { registration: null, error: 'Не удалось активировать сервис уведомлений.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    return {
      registration: null,
      error: isRunningInCrossOriginIframe()
        ? 'Откройте приложение в отдельной вкладке Chrome (не внутри окна предпросмотра), чтобы подключить push-уведомления.'
        : `Ошибка регистрации Service Worker${msg ? `: ${msg}` : '.'}`,
    };
  }
}

const BASE64_KEY_PATTERN = /^[A-Za-z0-9_-]+=*$/;

function sanitizeSafeRelativeUrl(raw?: string): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return '/';
  }
  return trimmed;
}

/**
 * Displays a real OS/browser notification via the active Service Worker when available
 * (works on Android Chrome & desktop even when the tab is minimized or in background),
 * falling back to the standard Notification constructor.
 */
export async function showSystemNotification(payload: SystemNotificationPayload): Promise<boolean> {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;

  const options: NotificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    ...(typeof payload.silent === 'boolean' ? { silent: payload.silent } : {}),
    data: {
      url: sanitizeSafeRelativeUrl(payload.url),
      groupId: payload.groupId ?? null,
    },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration().catch(() => undefined)) ??
        undefined;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API below
  }

  try {
    const n = new Notification(payload.title, options);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors in restricted iframes
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

// ===== Web Push (VAPID) helpers for closed-app delivery =====

const DEVICE_ID_KEY = 'kadr_push_device_id';
const DEVICE_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && DEVICE_ID_PATTERN.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage read errors
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  const id = `dev_${randomPart}`.slice(0, 48);

  try {
    localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // Ignore storage write errors
  }
  return id;
}

export interface SerializedPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface ServerVapidInfo {
  publicKey: string;
  persistent: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function serializeSubscription(sub: PushSubscription): SerializedPushSubscription | null {
  const json = typeof sub.toJSON === 'function' ? sub.toJSON() : null;
  const endpoint = (json?.endpoint || sub.endpoint || '').trim();
  const p256dh = json?.keys?.p256dh?.trim() || '';
  const authKey = json?.keys?.auth?.trim() || '';
  if (
    !endpoint.startsWith('https://') ||
    endpoint.length > 2000 ||
    p256dh.length < 16 ||
    p256dh.length > 300 ||
    authKey.length < 8 ||
    authKey.length > 150 ||
    !BASE64_KEY_PATTERN.test(p256dh) ||
    !BASE64_KEY_PATTERN.test(authKey)
  ) {
    return null;
  }
  return {
    endpoint,
    keys: {
      p256dh,
      auth: authKey,
    },
  };
}

function subscriptionMatchesServerKey(sub: PushSubscription, serverPublicKey: string): boolean {
  const existingKey = sub.options?.applicationServerKey;
  if (!existingKey) return true;
  try {
    return arrayBufferToBase64Url(existingKey) === serverPublicKey.replace(/=+$/, '');
  } catch {
    return true;
  }
}

export async function fetchServerVapidPublicKey(): Promise<ServerVapidInfo | null> {
  try {
    const res = await fetch('/api/push/public-key', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { publicKey?: unknown; persistent?: unknown };
    if (typeof data.publicKey !== 'string' || !data.publicKey.trim()) return null;
    return {
      publicKey: data.publicKey.trim(),
      persistent: data.persistent === true,
    };
  } catch {
    return null;
  }
}

export async function getExistingWebPushSubscription(): Promise<SerializedPushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    return serializeSubscription(sub);
  } catch {
    return null;
  }
}

export interface SubscribeWebPushResult {
  subscription: SerializedPushSubscription;
  publicKey: string;
  persistent: boolean;
}

export type SubscribeWebPushDetailedResult =
  | { ok: true; subscription: SerializedPushSubscription; publicKey: string; persistent: boolean }
  | { ok: false; error: string };

export async function subscribeDeviceToWebPushDetailed(): Promise<SubscribeWebPushDetailedResult> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      error: isRunningInCrossOriginIframe()
        ? 'Push-уведомления недоступны в окне предпросмотра. Откройте сайт в отдельной вкладке Chrome.'
        : 'Этот браузер не поддерживает фоновые Web Push уведомления.',
    };
  }
  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      error: 'Сначала разрешите уведомления в браузере.',
    };
  }

  const [vapidInfo, swResult] = await Promise.all([
    fetchServerVapidPublicKey(),
    ensurePushServiceWorkerRegistration(),
  ]);

  if (!swResult.registration) {
    return {
      ok: false,
      error: swResult.error || 'Не удалось запустить Service Worker для push-уведомлений.',
    };
  }
  if (!vapidInfo) {
    return {
      ok: false,
      error: 'Сервер push-уведомлений не отвечает (/api/push/public-key). Проверьте соединение или обновите страницу.',
    };
  }

  const reg = swResult.registration;
  try {
    let existing = await reg.pushManager.getSubscription();
    if (existing && !subscriptionMatchesServerKey(existing, vapidInfo.publicKey)) {
      await existing.unsubscribe().catch(() => {});
      existing = null;
    }

    const activeSub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidInfo.publicKey),
      }));

    const serialized = serializeSubscription(activeSub);
    if (!serialized) {
      return {
        ok: false,
        error: 'Браузер вернул некорректную подписку Web Push.',
      };
    }

    return {
      ok: true,
      subscription: serialized,
      publicKey: vapidInfo.publicKey,
      persistent: vapidInfo.persistent,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const rawName = err instanceof Error ? err.name : '';
    if (rawName === 'AbortError' || rawMsg.toLowerCase().includes('push service error')) {
      return {
        ok: false,
        error: isRunningInCrossOriginIframe()
          ? 'Push-сервис заблокирован в окне предпросмотра. Откройте приложение в отдельной вкладке Chrome.'
          : 'Браузер не смог связаться с push-сервисом Google (FCM). На телефонах Redmi проверьте интернет/VPN и откройте сайт в Google Chrome.',
      };
    }
    if (rawName === 'NotAllowedError') {
      return {
        ok: false,
        error: 'Доступ к push-уведомлениям запрещён настройками браузера или системы.',
      };
    }
    return {
      ok: false,
      error: `Не удалось подключить Web Push${rawName ? ` (${rawName})` : ''}. Попробуйте открыть сайт в Google Chrome.`,
    };
  }
}

export async function subscribeDeviceToWebPush(): Promise<SubscribeWebPushResult | null> {
  const res = await subscribeDeviceToWebPushDetailed();
  if (!res.ok) return null;
  return {
    subscription: res.subscription,
    publicKey: res.publicKey,
    persistent: res.persistent,
  };
}

async function getBearerAuthHeaders(): Promise<Record<string, string> | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    const idToken = await currentUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    };
  } catch {
    return null;
  }
}

export async function unsubscribeDeviceFromWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await sub.unsubscribe().catch(() => {});
    }
  } catch {
    // Non-fatal cleanup during sign-out
  }
}

export interface SendPushRequest {
  subscriptions: SerializedPushSubscription[];
  groupId: string;
  eventType:
    | 'group_upload_started'
    | 'group_blocked'
    | 'group_unblocked'
    | 'group_permissions'
    | 'group_kicked';
  groupName: string;
  actorName: string;
  videoTitle?: string;
  videoCount?: number;
  source?: 'group' | 'personal_hub';
  details?: string;
  reason?: string;
}

export interface SendPushResponse {
  sent: number;
  failed: number;
  expiredEndpoints: string[];
}

export async function sendPushToServer(req: SendPushRequest): Promise<SendPushResponse> {
  if (req.subscriptions.length === 0) {
    return { sent: 0, failed: 0, expiredEndpoints: [] };
  }
  const headers = await getBearerAuthHeaders();
  if (!headers) {
    return { sent: 0, failed: 0, expiredEndpoints: [] };
  }

  try {
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subscriptions: req.subscriptions,
        groupId: req.groupId,
        eventType: req.eventType,
        groupName: req.groupName,
        actorName: req.actorName,
        videoTitle: req.videoTitle,
        videoCount: req.videoCount,
        source: req.source,
        details: req.details,
        reason: req.reason,
      }),
    });
    if (!res.ok) {
      return { sent: 0, failed: req.subscriptions.length, expiredEndpoints: [] };
    }
    const data = (await res.json()) as Partial<SendPushResponse>;
    return {
      sent: typeof data.sent === 'number' ? data.sent : 0,
      failed: typeof data.failed === 'number' ? data.failed : 0,
      expiredEndpoints: Array.isArray(data.expiredEndpoints)
        ? data.expiredEndpoints.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return { sent: 0, failed: req.subscriptions.length, expiredEndpoints: [] };
  }
}

export async function sendTestWebPush(
  subscription: SerializedPushSubscription,
): Promise<{ ok: boolean; expired?: boolean; error?: string }> {
  const headers = await getBearerAuthHeaders();
  if (!headers) {
    return { ok: false, error: 'Войдите в аккаунт для проверки push-уведомлений.' };
  }
  try {
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers,
      body: JSON.stringify({ subscription }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: unknown;
      expired?: unknown;
      error?: unknown;
    };
    if (!res.ok || data.ok !== true) {
      return {
        ok: false,
        expired: data.expired === true,
        error: typeof data.error === 'string' ? data.error : 'Не удалось отправить тестовое уведомление.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Сервер push-уведомлений сейчас недоступен.' };
  }
}

const SEEN_KEY_PREFIX = 'kadr_seen_notifs_v1_';
const MAX_SEEN_IDS = 300;

export function loadSeenNotificationIds(uid: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${SEEN_KEY_PREFIX}${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveSeenNotificationIds(uid: string, ids: Set<string>): void {
  try {
    const arr = Array.from(ids).slice(-MAX_SEEN_IDS);
    localStorage.setItem(`${SEEN_KEY_PREFIX}${uid}`, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSeenNotificationIds(uid?: string | null): void {
  if (!uid) return;
  try {
    localStorage.removeItem(`${SEEN_KEY_PREFIX}${uid}`);
  } catch {
    // Ignore storage removal errors
  }
}

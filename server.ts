import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push';
import {
  renderWidgetCardPng,
  type ServerWidgetKind,
  type ServerWidgetMetrics,
  type ServerWidgetSize,
  type ServerWidgetStyle,
} from './server-widget-image.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

const PORT = Number(readCliArg('--port') ?? process.env.PORT) || 3000;
const HOST = readCliArg('--host') ?? '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Initialize Firebase Admin with projectId ONLY (no IAM required for verifyIdToken)
let firebaseProjectId = '';
let firebaseDatabaseId = '(default)';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: unknown;
      firestoreDatabaseId?: unknown;
    };
    if (typeof parsed.projectId === 'string') {
      firebaseProjectId = parsed.projectId.trim();
    }
    if (typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()) {
      firebaseDatabaseId = parsed.firestoreDatabaseId.trim();
    }
  }
} catch {
  console.warn('Could not read firebase-applet-config.json for token verification.');
}

const SAFE_PROJECT_ID_PATTERN = /^[a-z0-9-]+$/i;
const SAFE_DATABASE_ID_PATTERN = /^(\(default\)|[a-zA-Z0-9-]+)$/;
const WIDGET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;
const ALLOWED_WIDGET_TYPES = new Set([
  'hub_dashboard',
  'video_overview',
  'publish_progress',
  'latest_video',
  'groups_overview',
  'storage_stats',
  'weekly_pulse',
  'archive_history',
]);
const ALLOWED_WIDGET_SIZES = new Set<ServerWidgetSize>(['sm', 'md', 'lg']);
const ALLOWED_WIDGET_STYLES = new Set<ServerWidgetStyle>(['dark', 'light', 'glass']);
const WIDGET_MAX_PER_MIN = 60;
const widgetRateMap = new Map<string, number[]>();

const adminApp = getApps().length
  ? getApp()
  : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
const adminAuth = getAuth(adminApp);

// Configure Web Push VAPID keys from env (with ephemeral in-memory fallback for preview)
const envPublicKey = (process.env.VAPID_PUBLIC_KEY ?? '').trim();
const envPrivateKey = (process.env.VAPID_PRIVATE_KEY ?? '').trim();
const rawSubject = (process.env.VAPID_SUBJECT ?? '').trim();
const vapidSubject =
  rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
    ? rawSubject
    : 'mailto:notifications@kadr-app.local';

const VAPID_PUBLIC_KEY_PATTERN = /^[A-Za-z0-9_-]{80,120}$/;
const VAPID_PRIVATE_KEY_PATTERN = /^[A-Za-z0-9_-]{40,80}$/;

let vapidPublicKey = '';
let vapidPrivateKey = '';
let vapidPersistent = false;
let vapidConfiguredFromInvalidEnv = false;

function tryConfigureVapid(subject: string, pub: string, priv: string): boolean {
  if (!VAPID_PUBLIC_KEY_PATTERN.test(pub) || !VAPID_PRIVATE_KEY_PATTERN.test(priv)) {
    return false;
  }
  try {
    setVapidDetails(subject, pub, priv);
    return true;
  } catch {
    return false;
  }
}

if (envPublicKey || envPrivateKey) {
  if (tryConfigureVapid(vapidSubject, envPublicKey, envPrivateKey)) {
    vapidPublicKey = envPublicKey;
    vapidPrivateKey = envPrivateKey;
    vapidPersistent = true;
  } else {
    vapidConfiguredFromInvalidEnv = true;
    console.warn(
      'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in environment are not valid VAPID keys; falling back to ephemeral in-memory keys. Generate valid keys with: npx web-push generate-vapid-keys',
    );
  }
}

if (!vapidPersistent) {
  const generated = generateVAPIDKeys();
  vapidPublicKey = generated.publicKey;
  vapidPrivateKey = generated.privateKey;
  tryConfigureVapid(vapidSubject, vapidPublicKey, vapidPrivateKey);
  if (!vapidConfiguredFromInvalidEnv) {
    console.info(
      'VAPID env vars not set; using ephemeral in-memory keys for Web Push. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Secrets for persistence across restarts.',
    );
  }
}

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const BASE64_KEY_PATTERN = /^[A-Za-z0-9_-]+=*$/;
const ALLOWED_EVENT_TYPES = new Set([
  'group_upload_started',
  'group_blocked',
  'group_unblocked',
  'group_permissions',
  'group_kicked',
]);

type PushEventType =
  | 'group_upload_started'
  | 'group_blocked'
  | 'group_unblocked'
  | 'group_permissions'
  | 'group_kicked';

interface ValidatedPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function isAllowedPushEndpoint(raw: string): boolean {
  try {
    if (/[\s\u0000-\u001f\u007f]/.test(raw)) return false;
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== '443') return false;
    const host = parsed.hostname.toLowerCase();
    // Reject raw IPv4/IPv6 literals
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) return false;
    return (
      host === 'fcm.googleapis.com' ||
      host === 'android.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host === 'push.services.mozilla.com' ||
      host === 'web.push.apple.com' ||
      host.endsWith('.push.services.mozilla.com') ||
      host.endsWith('.notify.windows.com') ||
      host.endsWith('.push.apple.com')
    );
  } catch {
    return false;
  }
}

function validatePushSubscription(raw: unknown): ValidatedPushSubscription | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const endpoint = typeof obj.endpoint === 'string' ? obj.endpoint.trim() : '';
  if (!endpoint || endpoint.length > 2000 || !isAllowedPushEndpoint(endpoint)) return null;

  const keys =
    obj.keys && typeof obj.keys === 'object' && !Array.isArray(obj.keys)
      ? (obj.keys as Record<string, unknown>)
      : null;
  if (!keys) return null;
  const p256dh = typeof keys.p256dh === 'string' ? keys.p256dh.trim() : '';
  const auth = typeof keys.auth === 'string' ? keys.auth.trim() : '';
  if (
    p256dh.length < 16 ||
    p256dh.length > 300 ||
    auth.length < 8 ||
    auth.length > 150 ||
    !BASE64_KEY_PATTERN.test(p256dh) ||
    !BASE64_KEY_PATTERN.test(auth)
  ) {
    return null;
  }

  return { endpoint, keys: { p256dh, auth } };
}

/**
 * Removes ASCII control chars, line breaks, and Unicode bidi override/isolate chars
 * so untrusted fields cannot spoof multi-line notifications or reverse text layout.
 */
function sanitizeInlineText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultilineReason(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function buildStructuredNotification(
  eventType: PushEventType,
  bodyObj: Record<string, unknown>,
): { title: string; body: string } | null {
  const groupName = sanitizeInlineText(bodyObj.groupName, 80) || 'Группа';
  const actorName = sanitizeInlineText(bodyObj.actorName, 100) || 'Участник';
  const details = sanitizeInlineText(bodyObj.details, 400);
  const reason = sanitizeMultilineReason(bodyObj.reason, 500);

  if (eventType === 'group_upload_started') {
    const videoTitle = sanitizeInlineText(bodyObj.videoTitle, 140) || 'Видео';
    const rawCount = Number(bodyObj.videoCount);
    const videoCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(200, Math.floor(rawCount))) : 1;
    const isFromHub = bodyObj.source === 'personal_hub';

    const title =
      videoCount > 1
        ? `Загрузка ${videoCount} видео в «${groupName}»`
        : `Загрузка видео в «${groupName}»`;
    const body =
      videoCount > 1
        ? `${actorName} начал(а) загрузку ${videoCount} видео ${isFromHub ? 'из личного хаба' : 'в группу'}.`
        : `${actorName} начал(а) загрузку «${videoTitle}» ${isFromHub ? 'из личного хаба' : 'в группу'}.`;
    return { title: title.slice(0, 140), body: body.slice(0, 300) };
  }

  let title = '';
  let baseBody = '';

  switch (eventType) {
    case 'group_blocked':
      title = `Доступ к «${groupName}» заблокирован`;
      baseBody = `${actorName} заблокировал(а) вас в группе «${groupName}».`;
      break;
    case 'group_unblocked':
      title = `Доступ к «${groupName}» восстановлен`;
      baseBody = `${actorName} снял(а) блокировку в группе «${groupName}».`;
      break;
    case 'group_permissions':
      title = `Изменены привилегии в «${groupName}»`;
      baseBody = `${actorName} изменил(а) ваши привилегии в группе «${groupName}».`;
      break;
    case 'group_kicked':
      title = `Исключение из «${groupName}»`;
      baseBody = `${actorName} исключил(а) вас из группы «${groupName}».`;
      break;
    default:
      return null;
  }

  const parts = [baseBody];
  if (eventType === 'group_permissions' && details) parts.push(details);
  if (reason) parts.push(`Причина: ${reason}`);

  return {
    title: title.slice(0, 140),
    body: parts.join('\n').slice(0, 600),
  };
}

// Rate limiters (per-user sliding windows + per-(sender, endpoint) cooldown)
const sendRateMap = new Map<string, number[]>();
const testRateMap = new Map<string, number[]>();
const endpointCooldownMap = new Map<string, number>();

const RATE_WINDOW_MS = 60_000;
const SEND_MAX_PER_MIN = 10;
const TEST_MAX_PER_MIN = 5;
const ENDPOINT_COOLDOWN_MS = 10_000;

function checkSlidingLimit(
  map: Map<string, number[]>,
  key: string,
  maxRequests: number,
): boolean {
  const now = Date.now();
  const prev = (map.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= maxRequests) {
    map.set(key, prev);
    return false;
  }
  prev.push(now);
  map.set(key, prev);
  if (map.size > 500) {
    for (const [k, list] of map.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) map.delete(k);
    }
  }
  return true;
}

function allowEndpointSend(uid: string, endpoint: string): boolean {
  const now = Date.now();
  const key = `${uid}|${endpoint}`;
  const last = endpointCooldownMap.get(key) ?? 0;
  if (now - last < ENDPOINT_COOLDOWN_MS) return false;
  endpointCooldownMap.set(key, now);
  if (endpointCooldownMap.size > 2000) {
    for (const [k, ts] of endpointCooldownMap.entries()) {
      if (now - ts >= ENDPOINT_COOLDOWN_MS * 2) endpointCooldownMap.delete(k);
    }
  }
  return true;
}

function verifySameOriginIfPresent(req: Request, res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    next();
    return;
  }
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
      ?.split(',')[0]
      ?.trim()
      .toLowerCase();
    const hostHeader = (req.headers.host ?? '').trim().toLowerCase();
    const allowedHosts = new Set([forwardedHost, hostHeader].filter(Boolean) as string[]);
    if (!allowedHosts.has(originHost)) {
      res.status(403).json({ error: 'Cross-origin push request rejected.' });
      return;
    }
    next();
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
  }
}

interface AuthedRequest extends Request {
  uid?: string;
}

async function requireFirebaseUser(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Invalid auth token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || !decoded.email_verified) {
      res.status(403).json({ error: 'Verified account required.' });
      return;
    }
    req.uid = decoded.uid;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired auth token.' });
  }
}

function safeJsonParser(limit: string) {
  const parser = express.json({ limit });
  return (req: Request, res: Response, next: NextFunction) => {
    parser(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
      next();
    });
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Web Push API endpoints
  app.get('/api/push/public-key', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      publicKey: vapidPublicKey,
      persistent: vapidPersistent,
    });
  });

  app.post(
    '/api/push/send',
    verifySameOriginIfPresent,
    safeJsonParser('64kb'),
    (req: Request, res: Response, next: NextFunction) => {
      void requireFirebaseUser(req as AuthedRequest, res, next);
    },
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const uid = (req as AuthedRequest).uid ?? '';
      if (!checkSlidingLimit(sendRateMap, uid, SEND_MAX_PER_MIN)) {
        res.status(429).json({ error: 'Too many notification requests.' });
        return;
      }

      const bodyObj =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : null;
      if (!bodyObj) {
        res.status(400).json({ error: 'Invalid payload.' });
        return;
      }

      const rawGroupId = typeof bodyObj.groupId === 'string' ? bodyObj.groupId.trim() : '';
      if (!ID_PATTERN.test(rawGroupId)) {
        res.status(400).json({ error: 'Valid groupId is required.' });
        return;
      }

      const rawEventType = typeof bodyObj.eventType === 'string' ? bodyObj.eventType.trim() : '';
      if (!ALLOWED_EVENT_TYPES.has(rawEventType)) {
        res.status(400).json({ error: 'Valid eventType is required.' });
        return;
      }
      const eventType = rawEventType as PushEventType;

      const composed = buildStructuredNotification(eventType, bodyObj);
      if (!composed) {
        res.status(400).json({ error: 'Could not construct notification payload.' });
        return;
      }

      const maxRecipients = eventType === 'group_upload_started' ? 25 : 5;
      const rawSubs = Array.isArray(bodyObj.subscriptions) ? bodyObj.subscriptions.slice(0, 60) : [];

      // Validate, deduplicate by endpoint, and enforce per-(uid, endpoint) cooldown
      const seenEndpoints = new Set<string>();
      const validSubs: ValidatedPushSubscription[] = [];
      for (const candidate of rawSubs) {
        const sub = validatePushSubscription(candidate);
        if (!sub || seenEndpoints.has(sub.endpoint)) continue;
        seenEndpoints.add(sub.endpoint);
        if (!allowEndpointSend(uid, sub.endpoint)) continue;
        validSubs.push(sub);
        if (validSubs.length >= maxRecipients) break;
      }

      if (validSubs.length === 0) {
        res.json({ sent: 0, failed: 0, expiredEndpoints: [] });
        return;
      }

      const serverTag = `${eventType}_${rawGroupId}_${Math.floor(Date.now() / 5000)}`.slice(0, 128);
      const payloadJson = JSON.stringify({
        title: composed.title,
        body: composed.body,
        tag: serverTag,
        groupId: eventType === 'group_upload_started' ? rawGroupId : null,
        url: '/',
      });

      const expiredEndpoints: string[] = [];
      let sent = 0;
      let failed = 0;

      await Promise.all(
        validSubs.map(async (sub) => {
          try {
            await sendNotification(sub, payloadJson, {
              TTL: 86400, // Keep pending pushes for up to 24 hours for offline devices
              urgency: 'high',
            });
            sent += 1;
          } catch (err) {
            failed += 1;
            const statusCode =
              err && typeof err === 'object' && 'statusCode' in err
                ? Number((err as { statusCode?: unknown }).statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              expiredEndpoints.push(sub.endpoint);
            }
          }
        }),
      );

      res.json({ sent, failed, expiredEndpoints });
    },
  );

  app.post(
    '/api/push/test',
    verifySameOriginIfPresent,
    safeJsonParser('16kb'),
    (req: Request, res: Response, next: NextFunction) => {
      void requireFirebaseUser(req as AuthedRequest, res, next);
    },
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const uid = (req as AuthedRequest).uid ?? '';
      if (!checkSlidingLimit(testRateMap, uid, TEST_MAX_PER_MIN)) {
        res.status(429).json({ error: 'Too many requests.' });
        return;
      }
      const bodyObj =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const sub = validatePushSubscription(bodyObj.subscription);
      if (!sub) {
        res.status(400).json({ error: 'Valid push subscription is required.' });
        return;
      }
      try {
        await sendNotification(
          sub,
          JSON.stringify({
            title: 'Кадр — проверка уведомлений',
            body: 'Фоновые уведомления включены! Они будут приходить, даже когда приложение закрыто.',
            tag: `kadr_test_${uid}`.slice(0, 128),
            groupId: null,
            url: '/',
          }),
          { TTL: 300, urgency: 'high' },
        );
        res.json({ ok: true });
      } catch (err) {
        const statusCode =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        res.status(502).json({
          ok: false,
          expired: statusCode === 404 || statusCode === 410,
          error: 'Could not deliver test push.',
        });
      }
    },
  );

  type WidgetLookupResult =
    | { ok: true; metrics: ServerWidgetMetrics & { updatedAt: string } }
    | { ok: false; status: number; error: string };

  async function fetchWidgetMetricsByToken(token: string): Promise<WidgetLookupResult> {
    if (
      !SAFE_PROJECT_ID_PATTERN.test(firebaseProjectId) ||
      !SAFE_DATABASE_ID_PATTERN.test(firebaseDatabaseId)
    ) {
      return { ok: false, status: 503, error: 'Хранилище не настроено.' };
    }

    const restUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}` +
      `/databases/${encodeURIComponent(firebaseDatabaseId)}` +
      `/documents/widgetFeeds/${encodeURIComponent(token)}`;

    try {
      const upstream = await fetch(restUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8_000),
      });

      if (upstream.status === 404) {
        return { ok: false, status: 404, error: 'Виджет не найден или ссылка отключена.' };
      }

      if (!upstream.ok) {
        return { ok: false, status: 502, error: 'Не удалось получить данные виджета.' };
      }

      const payload = (await upstream.json()) as {
        fields?: Record<
          string,
          {
            integerValue?: string;
            doubleValue?: number;
            stringValue?: string;
            timestampValue?: string;
          }
        >;
      };

      const fields = payload.fields;
      if (!fields || typeof fields !== 'object') {
        return { ok: false, status: 404, error: 'Данные виджета пусты.' };
      }

      const readNum = (name: string, max: number): number => {
        const f = fields[name];
        if (!f) return 0;
        let raw = NaN;
        if (typeof f.integerValue === 'string') raw = Number(f.integerValue);
        else if (typeof f.doubleValue === 'number') raw = f.doubleValue;
        if (!Number.isFinite(raw) || raw < 0) return 0;
        return Math.min(max, Math.floor(raw));
      };

      const readStr = (name: string, maxLen: number): string => {
        const f = fields[name];
        if (!f || typeof f.stringValue !== 'string') return '';
        return sanitizeInlineText(f.stringValue, maxLen);
      };

      const total = readNum('totalVideos', 100_000);
      const published = readNum('publishedVideos', 100_000);
      const unpublished = readNum('unpublishedVideos', 100_000);
      const archived = readNum('archivedVideos', 100_000);
      const addedToday = readNum('addedTodayCount', 100_000);
      const addedWeek = readNum('addedWeekCount', 100_000);
      const publishedWeek = readNum('publishedWeekCount', 100_000);
      const recentOpened = readNum('recentOpenedCount', 10_000);
      const groups = readNum('groupsCount', 10_000);
      const ownerGroups = readNum('ownerGroupsCount', 10_000);
      const memberGroups = Math.max(0, groups - ownerGroups);
      const invites = readNum('invitesCount', 10_000);
      const size = readStr('totalSizeLabel', 40) || '0 КБ';
      const duration = readStr('totalDurationLabel', 40) || '0:00';
      const queueSize = readStr('queueSizeLabel', 40) || '0 КБ';
      const queueDuration = readStr('queueDurationLabel', 40) || '0:00';
      const topPlatform = readStr('topPlatformLabel', 40);
      const topPlatformCount = readNum('topPlatformCount', 100_000);
      const platformsSummary = readStr('platformsSummary', 140);
      const latestTitle = readStr('latestTitle', 140);
      const latestStatus = readStr('latestStatusLabel', 40);
      const nextUpTitle = readStr('nextUpTitle', 140);
      const percent = total > 0 ? Math.min(100, Math.round((published / total) * 100)) : 0;

      const updatedAtRaw = fields.updatedAt?.timestampValue;
      const updatedAt =
        typeof updatedAtRaw === 'string' && updatedAtRaw.length <= 40 ? updatedAtRaw : '';

      return {
        ok: true,
        metrics: {
          total,
          published,
          unpublished,
          archived,
          addedToday,
          addedWeek,
          publishedWeek,
          recentOpened,
          percent,
          groups,
          ownerGroups,
          memberGroups,
          invites,
          size,
          duration,
          queueSize,
          queueDuration,
          topPlatform,
          topPlatformCount,
          platformsSummary,
          latestTitle,
          latestStatus,
          nextUpTitle,
          updatedAt,
        },
      };
    } catch {
      return { ok: false, status: 502, error: 'Ошибка соединения при обновлении виджета.' };
    }
  }

  // Rendered PNG widget card for free KWGT Image modules (100% works without KWGT Pro)
  app.get('/api/widget/:token/image.png', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const ipKey = (req.ip || 'unknown').slice(0, 128);
    if (!checkSlidingLimit(widgetRateMap, ipKey, WIDGET_MAX_PER_MIN)) {
      res.status(429).json({ error: 'Слишком много запросов. Попробуйте позже.' });
      return;
    }

    const token = typeof req.params.token === 'string' ? req.params.token : '';
    if (!WIDGET_TOKEN_PATTERN.test(token)) {
      res.status(400).json({ error: 'Некорректная ссылка виджета.' });
      return;
    }

    const rawType = typeof req.query.type === 'string' ? req.query.type.trim() : 'hub_dashboard';
    if (!ALLOWED_WIDGET_TYPES.has(rawType)) {
      res.status(400).json({ error: 'Неизвестный тип виджета.' });
      return;
    }

    const rawSize = typeof req.query.size === 'string' ? req.query.size.trim() : 'md';
    if (!ALLOWED_WIDGET_SIZES.has(rawSize as ServerWidgetSize)) {
      res.status(400).json({ error: 'Некорректный размер виджета.' });
      return;
    }

    const rawStyle = typeof req.query.style === 'string' ? req.query.style.trim() : 'dark';
    if (!ALLOWED_WIDGET_STYLES.has(rawStyle as ServerWidgetStyle)) {
      res.status(400).json({ error: 'Некорректный стиль виджета.' });
      return;
    }

    const lookup = await fetchWidgetMetricsByToken(token);
    if (!lookup.ok) {
      res.status(lookup.status).json({ error: lookup.error });
      return;
    }

    try {
      const pngBuffer = renderWidgetCardPng(
        rawType as ServerWidgetKind,
        rawSize as ServerWidgetSize,
        rawStyle as ServerWidgetStyle,
        lookup.metrics,
      );
      res.setHeader('Content-Type', 'image/png');
      res.status(200).send(pngBuffer);
    } catch {
      res.status(500).json({ error: 'Не удалось отрисовать изображение виджета.' });
    }
  });

  // Secret-token JSON feed for Android KWGT home-screen widgets (zero-IAM Firestore REST lookup)
  app.get('/api/widget/:token', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const ipKey = (req.ip || 'unknown').slice(0, 128);
    if (!checkSlidingLimit(widgetRateMap, ipKey, WIDGET_MAX_PER_MIN)) {
      res.status(429).json({ error: 'Слишком много запросов. Попробуйте позже.' });
      return;
    }

    const token = typeof req.params.token === 'string' ? req.params.token : '';
    if (!WIDGET_TOKEN_PATTERN.test(token)) {
      res.status(400).json({ error: 'Некорректная ссылка виджета.' });
      return;
    }

    const rawType = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    if (rawType && !ALLOWED_WIDGET_TYPES.has(rawType)) {
      res.status(400).json({ error: 'Неизвестный тип виджета.' });
      return;
    }

    const lookup = await fetchWidgetMetricsByToken(token);
    if (!lookup.ok) {
      res.status(lookup.status).json({ error: lookup.error });
      return;
    }

    const baseMetrics = lookup.metrics;
    const {
      total,
      published,
      unpublished,
      archived,
      addedToday,
      addedWeek,
      publishedWeek,
      recentOpened,
      percent,
      groups,
      ownerGroups,
      memberGroups,
      invites,
      size,
      duration,
      queueSize,
      queueDuration,
      topPlatform,
      topPlatformCount,
      platformsSummary,
      latestTitle,
      latestStatus,
      nextUpTitle,
    } = baseMetrics;

    const groupWord =
      groups % 10 === 1 && groups % 100 !== 11
        ? 'группа'
        : groups % 10 >= 2 && groups % 10 <= 4 && (groups % 100 < 10 || groups % 100 >= 20)
          ? 'группы'
          : 'групп';

    // Explicitly omit ownerUid and return rich flat KWGT-friendly JSON
    if (rawType === 'hub_dashboard') {
      res.status(200).json({
        type: 'hub_dashboard',
        title: 'Сводка хаба',
        headline: `${total} видео · ${percent}% готово`,
        subtitle: `${unpublished} в очереди · ${published} выложено`,
        metaLine: `${size} · ${duration} · +${addedWeek} за 7д`,
        extraLine: latestTitle
          ? `Свежее: ${latestTitle} · ${groups} ${groupWord}`
          : `${groups} ${groupWord} · инвайтов: ${invites}`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'video_overview') {
      res.status(200).json({
        type: 'video_overview',
        title: 'Обзор видео',
        headline: `${total} видео`,
        subtitle: `${unpublished} в очереди · ${published} выложено`,
        metaLine: `Сегодня +${addedToday} · За 7д +${addedWeek} · ${size}`,
        extraLine: `Очередь: ${queueSize} (${queueDuration})`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'groups_overview') {
      res.status(200).json({
        type: 'groups_overview',
        title: 'Группы и инвайты',
        headline: `${groups} ${groupWord}`,
        subtitle: `Моих: ${ownerGroups} · участник: ${memberGroups}`,
        metaLine: invites > 0 ? `Приглашений: ${invites}` : 'Новых приглашений нет',
        extraLine: `${total} личных видео в хабе`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'publish_progress') {
      res.status(200).json({
        type: 'publish_progress',
        title: 'Прогресс по сетям',
        headline: `${percent}%`,
        subtitle: `${published} из ${total} выложено`,
        metaLine: platformsSummary || 'Отметьте соцсети при публикации',
        extraLine: topPlatform
          ? `Лидер: ${topPlatform} (${topPlatformCount}) · За 7д: ${publishedWeek}`
          : `В очереди: ${unpublished} · За 7д: ${publishedWeek}`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'latest_video') {
      res.status(200).json({
        type: 'latest_video',
        title: 'Свежее и очередь',
        headline: latestTitle || 'Название скрыто',
        subtitle: `${latestStatus || 'Статус не указан'} · ${unpublished} в очереди`,
        metaLine: nextUpTitle
          ? `Далее: ${nextUpTitle}`
          : unpublished > 0
            ? `В очереди ${unpublished} видео`
            : 'Очередь пуста',
        extraLine: `Очередь: ${queueSize} · ${queueDuration}`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'storage_stats') {
      res.status(200).json({
        type: 'storage_stats',
        title: 'Объём и время',
        headline: size,
        subtitle: `Общее время: ${duration}`,
        metaLine: `Очередь: ${queueSize} (${queueDuration})`,
        extraLine: `Всего ${total} видео · в очереди ${unpublished}`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'weekly_pulse') {
      res.status(200).json({
        type: 'weekly_pulse',
        title: 'Ритм недели',
        headline: `+${addedWeek} за 7 дней`,
        subtitle: `Сегодня +${addedToday} · выложено ${publishedWeek}`,
        metaLine: `В очереди ${unpublished} · выполнено ${percent}%`,
        extraLine: topPlatform ? `Топ-сеть: ${topPlatform} (${topPlatformCount})` : `${size} в хабе`,
        ...baseMetrics,
      });
      return;
    }

    if (rawType === 'archive_history') {
      res.status(200).json({
        type: 'archive_history',
        title: 'История и просмотры',
        headline: `${archived} в архиве`,
        subtitle: `Просмотров: ${recentOpened} · выложено: ${published}`,
        metaLine: `Обработано всего: ${published + archived}`,
        extraLine: `В очереди сейчас: ${unpublished}`,
        ...baseMetrics,
      });
      return;
    }

    res.status(200).json(baseMetrics);
  });

  // Serve PWA manifest explicitly with the proper MIME type in both dev and prod
  app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
    const manifestPath = IS_PROD
      ? path.resolve(__dirname, 'dist', 'manifest.webmanifest')
      : path.resolve(__dirname, 'public', 'manifest.webmanifest');
    if (!fs.existsSync(manifestPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(manifestPath);
  });

  // Ensure sw-notifications.js is always served with correct headers in dev and prod
  app.get('/sw-notifications.js', (_req: Request, res: Response) => {
    const swPath = IS_PROD
      ? path.resolve(__dirname, 'dist', 'sw-notifications.js')
      : path.resolve(__dirname, 'public', 'sw-notifications.js');
    if (!fs.existsSync(swPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(swPath);
  });

  let viteClose: (() => Promise<void>) | null = null;

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteClose = () => vite.close();
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        dotfiles: 'ignore',
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'sw-notifications.js' ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down...`);
    const finish = () => process.exit(0);
    server.close(() => {
      if (viteClose) {
        void viteClose().finally(finish);
      } else {
        finish();
      }
    });
    setTimeout(finish, 3000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import type {
  HubSettings,
  PlatformPublishMap,
  PublishedHistoryItem,
  RecentOpenedVideo,
  SocialNetwork,
  ThemeMode,
  VideoItem,
} from '../types/video';
import { DEFAULT_SOCIAL_NETWORKS, MAX_SOCIAL_NETWORKS } from '../types/video';
import { isSafeHttpUrl } from './videoHelpers';

const VIDEOS_KEY = 'kadr_videos_v1';
const SETTINGS_KEY = 'kadr_settings_v1';
const HISTORY_KEY = 'kadr_published_history_v1';
const CLOUD_VIDEOS_CACHE_KEY = 'kadr_cloud_videos_cache_v1';
const CLOUD_HISTORY_CACHE_KEY = 'kadr_cloud_history_cache_v1';
const RECENT_OPENED_KEY = 'kadr_recent_opened_v1';
export const MAX_RECENT_OPENED = 24;

const NETWORK_ID_PATTERN = /^[a-zA-Z0-9_-]{1,32}$/;

export function normalizeSocialNetworks(raw: unknown): SocialNetwork[] {
  if (!Array.isArray(raw)) return DEFAULT_SOCIAL_NETWORKS;
  const seen = new Set<string>();
  const result: SocialNetwork[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as { id?: unknown; label?: unknown; shortLabel?: unknown };
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 32) : '';
    const shortLabel =
      typeof obj.shortLabel === 'string' && obj.shortLabel.trim()
        ? obj.shortLabel.trim().slice(0, 6)
        : label.slice(0, 2).toUpperCase();
    if (!id || !NETWORK_ID_PATTERN.test(id) || !label || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, label, shortLabel });
    if (result.length >= MAX_SOCIAL_NETWORKS) break;
  }
  return result;
}

export const DEFAULT_SETTINGS: HubSettings = {
  publicChannelName: '',
  publicChannelUrl: '',
  telegramChannelUrl: '',
  ownerPinHash: null,
  locked: false,
  theme: 'light',
  socialNetworks: DEFAULT_SOCIAL_NETWORKS,
  soundEnabled: true,
  soundVolume: 70,
  hapticsEnabled: true,
  vibrationStrength: 60,
};

function normalizePublishedPlatforms(item: VideoItem): PlatformPublishMap {
  if (item.publishedPlatforms && typeof item.publishedPlatforms === 'object') {
    const out: PlatformPublishMap = {};
    for (const [key, value] of Object.entries(item.publishedPlatforms)) {
      if (key && typeof key === 'string') {
        out[key] = typeof value === 'string' && value.length > 0 ? value : null;
      }
    }
    return out;
  }
  if (item.status === 'published') {
    const ts = item.publishedAt ?? item.addedAt;
    return {
      [item.platform || 'telegram']: ts,
    };
  }
  return {};
}

function sanitizeStoredThumbnail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) ||
    /^https:\/\/i\.ytimg\.com\/vi\/[a-zA-Z0-9_-]{6,20}\/[a-zA-Z0-9_]+\.jpg$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeStoredFileName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 255);
  return clean || undefined;
}

function sanitizeStoredMimeType(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const normalized = raw.split(';')[0].trim().toLowerCase();
  if (/^video\/(mp4|webm|ogg|quicktime|x-m4v|x-matroska)$/.test(normalized)) {
    return normalized;
  }
  return undefined;
}

function hydrateVideos(parsed: unknown): VideoItem[] {
  if (!Array.isArray(parsed)) return [];
  return (parsed as VideoItem[])
    .filter((item) => item && typeof item.id === 'string')
    .map((item) => {
      const platform =
        typeof item.platform === 'string' && item.platform.trim() ? item.platform.trim() : 'telegram';
      const publishedPlatforms = normalizePublishedPlatforms({ ...item, platform });
      return {
        ...item,
        title: typeof item.title === 'string' ? item.title.slice(0, 140) : 'Видео',
        caption: typeof item.caption === 'string' ? item.caption.slice(0, 2000) : '',
        videoUrl:
          item.sourceType === 'url' && typeof item.videoUrl === 'string' && isSafeHttpUrl(item.videoUrl)
            ? item.videoUrl.slice(0, 1000)
            : undefined,
        publicUrl:
          typeof item.publicUrl === 'string' && isSafeHttpUrl(item.publicUrl)
            ? item.publicUrl.slice(0, 1000)
            : undefined,
        thumbnailDataUrl: sanitizeStoredThumbnail(item.thumbnailDataUrl),
        fileName: sanitizeStoredFileName(item.fileName),
        mimeType: sanitizeStoredMimeType(item.mimeType),
        tags: Array.isArray(item.tags)
          ? item.tags
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim().slice(0, 40))
              .filter(Boolean)
              .slice(0, 8)
          : [],
        platform,
        publishedPlatforms,
      };
    });
}

export function loadVideos(): VideoItem[] {
  try {
    const raw = localStorage.getItem(VIDEOS_KEY);
    if (!raw) return [];
    return hydrateVideos(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveVideos(videos: VideoItem[]): void {
  try {
    localStorage.setItem(VIDEOS_KEY, JSON.stringify(videos));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCloudVideosCache(uid: string): VideoItem[] {
  try {
    const raw = localStorage.getItem(`${CLOUD_VIDEOS_CACHE_KEY}_${uid}`);
    if (!raw) return [];
    return hydrateVideos(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCloudVideosCache(uid: string, videos: VideoItem[]): void {
  try {
    localStorage.setItem(`${CLOUD_VIDEOS_CACHE_KEY}_${uid}`, JSON.stringify(videos));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPublishedHistory(): PublishedHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PublishedHistoryItem[]).filter(
      (item) => item && typeof item.id === 'string' && typeof item.title === 'string',
    );
  } catch {
    return [];
  }
}

export function savePublishedHistory(items: PublishedHistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCloudHistoryCache(uid: string): PublishedHistoryItem[] {
  try {
    const raw = localStorage.getItem(`${CLOUD_HISTORY_CACHE_KEY}_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PublishedHistoryItem[]).filter(
      (item) => item && typeof item.id === 'string' && typeof item.title === 'string',
    );
  } catch {
    return [];
  }
}

export function saveCloudHistoryCache(uid: string, items: PublishedHistoryItem[]): void {
  try {
    localStorage.setItem(`${CLOUD_HISTORY_CACHE_KEY}_${uid}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function getRecentOpenedStorageKey(uid?: string | null): string {
  return `${RECENT_OPENED_KEY}_${uid || 'local'}`;
}

export function loadRecentOpenedVideos(uid?: string | null): RecentOpenedVideo[] {
  try {
    const raw = localStorage.getItem(getRecentOpenedStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as RecentOpenedVideo[])
      .filter(
        (entry) =>
          entry &&
          typeof entry.id === 'string' &&
          typeof entry.videoId === 'string' &&
          typeof entry.title === 'string' &&
          typeof entry.openedAt === 'string',
      )
      .slice(0, MAX_RECENT_OPENED)
      .map((entry) => ({
        id: entry.id,
        videoId: entry.videoId,
        groupId: typeof entry.groupId === 'string' && entry.groupId ? entry.groupId : null,
        groupName: typeof entry.groupName === 'string' ? entry.groupName.slice(0, 80) : undefined,
        title: entry.title.slice(0, 140),
        sourceType: entry.sourceType === 'url' ? 'url' : 'file',
        // Only keep tiny safe external YouTube thumbnails in localStorage; local/group thumbs load from IndexedDB
        thumbnailDataUrl:
          typeof entry.thumbnailDataUrl === 'string' &&
          /^https:\/\/i\.ytimg\.com\/vi\/[a-zA-Z0-9_-]{6,20}\/[a-zA-Z0-9_]+\.jpg$/.test(
            entry.thumbnailDataUrl.trim(),
          )
            ? entry.thumbnailDataUrl.trim()
            : undefined,
        durationSec:
          typeof entry.durationSec === 'number' && Number.isFinite(entry.durationSec)
            ? entry.durationSec
            : undefined,
        openedAt: entry.openedAt,
      }));
  } catch {
    return [];
  }
}

export function saveRecentOpenedVideos(
  uid: string | null | undefined,
  items: RecentOpenedVideo[],
): void {
  try {
    const sanitized = items.slice(0, MAX_RECENT_OPENED).map((entry) => ({
      ...entry,
      thumbnailDataUrl:
        typeof entry.thumbnailDataUrl === 'string' &&
        /^https:\/\/i\.ytimg\.com\/vi\/[a-zA-Z0-9_-]{6,20}\/[a-zA-Z0-9_]+\.jpg$/.test(
          entry.thumbnailDataUrl.trim(),
        )
          ? entry.thumbnailDataUrl.trim()
          : undefined,
    }));
    localStorage.setItem(getRecentOpenedStorageKey(uid), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserCloudCaches(uid?: string | null): void {
  try {
    if (uid) {
      localStorage.removeItem(`${CLOUD_VIDEOS_CACHE_KEY}_${uid}`);
      localStorage.removeItem(`${CLOUD_HISTORY_CACHE_KEY}_${uid}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith(`${CLOUD_VIDEOS_CACHE_KEY}_`) ||
          key.startsWith(`${CLOUD_HISTORY_CACHE_KEY}_`))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

function parseThemeMode(value: unknown): ThemeMode {
  if (value === 'dark' || value === 'light' || value === 'system') return value;
  return 'light';
}

function clampFeedbackPercent(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function loadSettings(): HubSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<HubSettings>;
    return {
      publicChannelName: typeof parsed.publicChannelName === 'string' ? parsed.publicChannelName : '',
      publicChannelUrl: typeof parsed.publicChannelUrl === 'string' ? parsed.publicChannelUrl : '',
      telegramChannelUrl: typeof parsed.telegramChannelUrl === 'string' ? parsed.telegramChannelUrl : '',
      ownerPinHash: typeof parsed.ownerPinHash === 'string' ? parsed.ownerPinHash : null,
      locked: Boolean(parsed.ownerPinHash && parsed.locked),
      theme: parseThemeMode(parsed.theme),
      socialNetworks:
        Array.isArray(parsed.socialNetworks)
          ? normalizeSocialNetworks(parsed.socialNetworks)
          : DEFAULT_SOCIAL_NETWORKS,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      soundVolume: clampFeedbackPercent(parsed.soundVolume, DEFAULT_SETTINGS.soundVolume),
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      vibrationStrength: clampFeedbackPercent(
        parsed.vibrationStrength,
        DEFAULT_SETTINGS.vibrationStrength,
      ),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: HubSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

const PIN_PBKDF2_PREFIX = 'pbkdf2_v1:';
const PIN_PBKDF2_ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePinPbkdf2(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin.trim()),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

async function legacyHashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`kadr-owner:${pin.trim()}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isLegacyPinHash(storedHash: string | null | undefined): boolean {
  return Boolean(storedHash && !storedHash.startsWith(PIN_PBKDF2_PREFIX));
}

export async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePinPbkdf2(pin, salt);
  return `${PIN_PBKDF2_PREFIX}${bytesToBase64(salt)}:${bytesToBase64(derived)}`;
}

export async function verifyPin(
  pin: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!storedHash || !pin.trim()) return false;
  if (storedHash.startsWith(PIN_PBKDF2_PREFIX)) {
    const rest = storedHash.slice(PIN_PBKDF2_PREFIX.length);
    const [saltB64, hashB64] = rest.split(':');
    if (!saltB64 || !hashB64) return false;
    try {
      const salt = base64ToBytes(saltB64);
      const expected = base64ToBytes(hashB64);
      const actual = await derivePinPbkdf2(pin, salt);
      return timingSafeEqualBytes(actual, expected);
    } catch {
      return false;
    }
  }
  const legacy = await legacyHashPin(pin);
  return legacy === storedHash;
}

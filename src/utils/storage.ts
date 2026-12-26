import type {
  HubSettings,
  PlatformPublishMap,
  PublishedHistoryItem,
  SocialNetwork,
  ThemeMode,
  VideoItem,
} from '../types/video';
import { DEFAULT_SOCIAL_NETWORKS, MAX_SOCIAL_NETWORKS } from '../types/video';

const VIDEOS_KEY = 'kadr_videos_v1';
const SETTINGS_KEY = 'kadr_settings_v1';
const HISTORY_KEY = 'kadr_published_history_v1';
const CLOUD_VIDEOS_CACHE_KEY = 'kadr_cloud_videos_cache_v1';
const CLOUD_HISTORY_CACHE_KEY = 'kadr_cloud_history_cache_v1';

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

function parseThemeMode(value: unknown): ThemeMode {
  if (value === 'dark' || value === 'light' || value === 'system') return value;
  return 'light';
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

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`kadr-owner:${pin.trim()}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

import type {
  HubSettings,
  PlatformPublishMap,
  PublishedHistoryItem,
  ThemeMode,
  VideoItem,
} from '../types/video';

const VIDEOS_KEY = 'kadr_videos_v1';
const SETTINGS_KEY = 'kadr_settings_v1';
const HISTORY_KEY = 'kadr_published_history_v1';

export const DEFAULT_SETTINGS: HubSettings = {
  publicChannelName: '',
  publicChannelUrl: '',
  telegramChannelUrl: '',
  ownerPinHash: null,
  locked: false,
  theme: 'light',
};

function normalizePublishedPlatforms(item: VideoItem): PlatformPublishMap {
  if (item.publishedPlatforms && typeof item.publishedPlatforms === 'object') {
    return {
      telegram: typeof item.publishedPlatforms.telegram === 'string' ? item.publishedPlatforms.telegram : null,
      vk: typeof item.publishedPlatforms.vk === 'string' ? item.publishedPlatforms.vk : null,
    };
  }
  if (item.status === 'published') {
    const ts = item.publishedAt ?? item.addedAt;
    return {
      telegram: item.platform === 'vk' ? null : ts,
      vk: item.platform === 'vk' ? ts : null,
    };
  }
  return { telegram: null, vk: null };
}

export function loadVideos(): VideoItem[] {
  try {
    const raw = localStorage.getItem(VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as VideoItem[]).map((item) => {
      const platform = item.platform === 'vk' ? 'vk' : 'telegram';
      const publishedPlatforms = normalizePublishedPlatforms({ ...item, platform });
      return {
        ...item,
        platform,
        publishedPlatforms,
      };
    });
  } catch {
    return [];
  }
}

const CLOUD_VIDEOS_CACHE_KEY = 'kadr_cloud_videos_cache_v1';
const CLOUD_HISTORY_CACHE_KEY = 'kadr_cloud_history_cache_v1';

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
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as VideoItem[]).map((item) => {
      const platform = item.platform === 'vk' ? 'vk' : 'telegram';
      const publishedPlatforms = normalizePublishedPlatforms({ ...item, platform });
      return {
        ...item,
        platform,
        publishedPlatforms,
      };
    });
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
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: HubSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`kadr-owner:${pin.trim()}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

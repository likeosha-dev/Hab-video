export type VideoSourceType = 'file' | 'url';

export type VideoStatus = 'draft' | 'published';

export type VideoPlatform = string;

export interface SocialNetwork {
  id: string; // slug id e.g. 'telegram', 'vk', 'youtube', 'tiktok', or custom
  label: string; // Display name e.g. 'Telegram', 'YouTube'
  shortLabel: string; // Compact badge label e.g. 'TG', 'VK', 'YT'
}

export type PlatformPublishMap = Record<string, string | null>;

export type HubTab =
  | 'all'
  | 'unpublished'
  | 'published'
  | 'recent'
  | 'oldest'
  | 'history';

export interface VideoItem {
  id: string;
  title: string;
  caption: string;
  sourceType: VideoSourceType;
  videoUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  durationSec?: number;
  contentHash?: string;
  thumbnailDataUrl?: string;
  platform: VideoPlatform;
  tags: string[];
  status: VideoStatus;
  addedAt: string; // ISO string
  publishedAt: string | null; // ISO string or null
  publishedPlatforms?: PlatformPublishMap;
  publicUrl?: string;
}

export interface PublishedHistoryItem {
  id: string;
  title: string;
  sourceType: VideoSourceType;
  videoUrl?: string;
  fileName?: string;
  fileSize?: number;
  durationSec?: number;
  contentHash?: string;
  publishedPlatforms: PlatformPublishMap;
  publishedAt: string; // ISO string of latest publication
  deletedAt: string; // ISO string when removed from hub
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface HubSettings {
  publicChannelName: string;
  publicChannelUrl: string;
  telegramChannelUrl: string;
  ownerPinHash: string | null;
  locked: boolean;
  theme: ThemeMode;
  socialNetworks: SocialNetwork[];
}

export const MAX_SOCIAL_NETWORKS = 12;

export const PRESET_SOCIAL_NETWORKS: SocialNetwork[] = [
  { id: 'telegram', label: 'Telegram', shortLabel: 'TG' },
  { id: 'vk', label: 'VK', shortLabel: 'VK' },
  { id: 'youtube', label: 'YouTube', shortLabel: 'YT' },
  { id: 'tiktok', label: 'TikTok', shortLabel: 'TT' },
  { id: 'instagram', label: 'Instagram', shortLabel: 'IG' },
  { id: 'rutube', label: 'Rutube', shortLabel: 'RT' },
  { id: 'dzen', label: 'Дзен', shortLabel: 'ДЗ' },
  { id: 'ok', label: 'Одноклассники', shortLabel: 'OK' },
];

export const DEFAULT_SOCIAL_NETWORKS: SocialNetwork[] = [
  { id: 'telegram', label: 'Telegram', shortLabel: 'TG' },
  { id: 'vk', label: 'VK', shortLabel: 'VK' },
];

export const PLATFORM_LABELS: Record<string, string> = Object.fromEntries(
  PRESET_SOCIAL_NETWORKS.map((n) => [n.id, n.label]),
);

export function getNetworkLabel(networks: SocialNetwork[], id: string): string {
  return (
    networks.find((n) => n.id === id)?.label ??
    PLATFORM_LABELS[id] ??
    id
  );
}

export function getNetworkShortLabel(networks: SocialNetwork[], id: string): string {
  const found = networks.find((n) => n.id === id);
  if (found) return found.shortLabel;
  const preset = PRESET_SOCIAL_NETWORKS.find((n) => n.id === id);
  if (preset) return preset.shortLabel;
  return id.slice(0, 3).toUpperCase();
}

export const TAB_LABELS: Record<HubTab, string> = {
  unpublished: 'Не выложенные',
  published: 'Выложенные',
  recent: 'Недавно добавленные',
  oldest: 'Давно добавленные',
  all: 'Все видео',
  history: 'История',
};

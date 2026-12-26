export type VideoSourceType = 'file' | 'url';

export type VideoStatus = 'draft' | 'published';

export type VideoPlatform = 'telegram' | 'vk';

export interface PlatformPublishMap {
  telegram: string | null;
  vk: string | null;
}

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
  publicChannelUrl: string; // VK link
  telegramChannelUrl: string; // Telegram link
  ownerPinHash: string | null;
  locked: boolean;
  theme: ThemeMode;
}

export const PLATFORM_LABELS: Record<VideoPlatform, string> = {
  telegram: 'Telegram',
  vk: 'VK',
};

export const TAB_LABELS: Record<HubTab, string> = {
  unpublished: 'Не выложенные',
  published: 'Выложенные',
  recent: 'Недавно добавленные',
  oldest: 'Давно добавленные',
  all: 'Все видео',
  history: 'История',
};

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
  | 'views'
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
  uploaderName?: string;
  chunkCount?: number;
}

export function getVideoStorageKey(videoId: string, groupId?: string | null): string {
  return groupId ? `group_${groupId}_${videoId}` : videoId;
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

export interface RecentOpenedVideo {
  id: string; // `${groupId ?? 'personal'}:${videoId}`
  videoId: string;
  groupId: string | null;
  groupName?: string;
  title: string;
  sourceType: VideoSourceType;
  thumbnailDataUrl?: string;
  durationSec?: number;
  openedAt: string; // ISO string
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
  soundEnabled: boolean;
  soundVolume: number;
  hapticsEnabled: boolean;
  vibrationStrength: number;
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
  views: 'Просмотры',
  history: 'История',
};

export interface UserHandleProfile {
  uid: string;
  handle: string;
  handleLower: string;
  displayName: string;
}

export interface GroupPermissions {
  canUpload: boolean;
  canDownload: boolean;
  canMarkStatus: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canInvite: boolean;
}

export const FULL_OWNER_PERMISSIONS: GroupPermissions = {
  canUpload: true,
  canDownload: true,
  canMarkStatus: true,
  canEdit: true,
  canDelete: true,
  canInvite: true,
};

export const DEFAULT_MEMBER_PERMISSIONS: GroupPermissions = {
  canUpload: true,
  canDownload: true,
  canMarkStatus: true,
  canEdit: false,
  canDelete: false,
  canInvite: false,
};

export interface VideoGroup {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  kdfSalt: string;
  keyCheck: string;
  createdAtMs: number;
}

export interface GroupRef {
  groupId: string;
  name: string;
  role: 'owner' | 'member';
  ownerId: string;
}

export interface GroupMember {
  uid: string;
  displayName: string;
  handle: string;
  role: 'owner' | 'member';
  permissions: GroupPermissions;
  inviteId?: string;
  isBlocked?: boolean;
  blockReason?: string;
  blockedAt?: string | null;
}

export type AppNotificationType =
  | 'group_upload_started'
  | 'group_blocked'
  | 'group_unblocked'
  | 'group_permissions'
  | 'group_kicked';

export interface AppNotification {
  id: string;
  recipientUid: string;
  type: AppNotificationType;
  groupId: string;
  groupName: string;
  fromUid: string;
  fromName: string;
  title: string;
  body: string;
  details?: string;
  reason?: string;
  videoTitle?: string;
  read: boolean;
  createdAtMs: number;
  acknowledgedAtMs?: number | null;
}

export interface GroupInvite {
  id: string;
  groupId: string;
  groupName: string;
  groupOwnerId: string;
  fromUid: string;
  fromName: string;
  fromHandle: string;
  toUid: string;
  toHandle: string;
  kdfSalt: string;
  keyCheck: string;
  permissions: GroupPermissions;
  status: 'pending' | 'accepted' | 'declined';
}

export interface EncryptedGroupVideoMeta {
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
  addedAt: string;
  chunkCount?: number;
  uploaderName?: string;
}

export interface EncryptedGroupPublishState {
  status: VideoStatus;
  publishedAt: string | null;
  publishedPlatforms: PlatformPublishMap;
}


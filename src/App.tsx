/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckSquare,
  Cloud,
  Crown,
  Film,
  FolderInput,
  Grid2x2,
  KeyRound,
  LayoutGrid,
  List,
  Lock,
  LogIn,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  Table2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { AdminNoticeModal } from './components/AdminNoticeModal';
import {
  AppTutorialModal,
  TUTORIAL_STEPS,
  type TutorialAspectAction,
} from './components/AppTutorialModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { CustomizationModal } from './components/CustomizationModal';
import { GroupsModal } from './components/GroupsModal';
import { StandaloneWidgetView } from './components/StandaloneWidgetView';
import {
  buildHomeWidgetUrl,
  parseHomeWidgetKind,
  parseHomeWidgetSize,
  type HomeWidgetKind,
  type HomeWidgetSize,
} from './types/widgets';
import { LaunchSplash, type SplashPhase } from './components/LaunchSplash';
import { NotificationPermissionModal } from './components/NotificationPermissionModal';
import { NotificationsModal } from './components/NotificationsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OwnerSettingsModal } from './components/OwnerSettingsModal';
import { PublishedHistoryList } from './components/PublishedHistoryList';
import { PublishModal } from './components/PublishModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RecentOpenedList } from './components/RecentOpenedList';
import {
  SyncStatusBanner,
  type SyncBannerProgress,
  type SyncBannerState,
} from './components/SyncStatusBanner';
import { TransferToGroupModal } from './components/TransferToGroupModal';
import { VideoCard, VideoTableRow, type VideoViewMode } from './components/VideoCard';
import { VideoFormModal } from './components/VideoFormModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { useFirebase } from './contexts/FirebaseContext';
import {
  addPublishedHistoryEntry,
  createCloudVideo,
  createCloudVideosBatch,
  deleteCloudVideo,
  deletePublishedHistoryEntry,
  downloadPersonalVideoBlob,
  loadCloudSettings,
  PERSONAL_MAX_FILE_BYTES,
  saveCloudSettings,
  subscribeToCloudVideos,
  subscribeToPublishedHistory,
  updateCloudVideo,
  updateCloudVideoStatus,
  updateCloudVideosStatusBatch,
  uploadPersonalVideoChunks,
} from './lib/firestoreSync';
import {
  createOrRotateWidgetFeed,
  disableWidgetFeed,
  loadMyWidgetConfig,
  serializeWidgetSnapshot,
  updateWidgetFeedSnapshot,
  updateWidgetFeedTitlePref,
  type PrivateWidgetConfig,
  type WidgetFeedSnapshot,
} from './lib/widgetFeedSync';
import {
  deleteGroupVideo,
  deriveUpdatedGroupPublishState,
  downloadGroupVideoBlob,
  ensureUserHandle,
  GROUP_MAX_FILE_BYTES,
  loadGroupHeader,
  subscribeToGroupInvites,
  subscribeToGroupMembers,
  subscribeToGroupVideos,
  subscribeToIncomingInvites,
  subscribeToMyGroupMember,
  subscribeToUserGroupRefs,
  unlockEncryptedGroup,
  updateEncryptedGroupVideoMeta,
  updateEncryptedGroupVideoStatus,
  updateEncryptedGroupVideosStatusBatch,
  uploadEncryptedGroupVideo,
} from './lib/groupSync';
import {
  clearAllUserNotifications,
  deleteUserNotification,
  markAllNotificationsRead,
  markNotificationRead,
  notifyGroupUploadStarted,
  subscribeToMyNotifications,
  syncPushSubscriptionToGroups,
} from './lib/notificationsSync';
import type { CustomizationSettings, LayoutBlockId } from './types/customization';
import {
  ACCENT_COLORS,
  getStylePresetMeta,
  resolveActiveStylePreset,
  WHITE_GOLD_MARBLE_BG_URL,
} from './types/customization';
import type {
  AppNotification,
  GroupInvite,
  GroupMember,
  GroupPermissions,
  GroupRef,
  HubSettings,
  HubTab,
  PlatformPublishMap,
  PublishedHistoryItem,
  RecentOpenedVideo,
  SocialNetwork,
  ThemeMode,
  UserHandleProfile,
  VideoGroup,
  VideoItem,
  VideoPlatform,
} from './types/video';
import {
  FULL_OWNER_PERMISSIONS,
  getNetworkLabel,
  getVideoStorageKey,
} from './types/video';
import {
  loadCustomBackgroundPhoto,
  loadCustomization,
  saveCustomBackgroundPhoto,
  saveCustomization,
} from './utils/customizationStorage';
import {
  getNotificationPermissionState,
  isBrowserNotificationSupported,
  loadSeenNotificationIds,
  requestBrowserNotificationPermission,
  saveSeenNotificationIds,
  sendTestWebPush,
  showSystemNotification,
  subscribeDeviceToWebPush,
  type BrowserNotificationPermission,
  type SerializedPushSubscription,
} from './utils/notifications';
import {
  loadCloudHistoryCache,
  loadCloudVideosCache,
  loadPublishedHistory,
  loadRecentOpenedVideos,
  loadSettings,
  loadVideos,
  MAX_RECENT_OPENED,
  saveCloudHistoryCache,
  saveCloudVideosCache,
  savePublishedHistory,
  saveRecentOpenedVideos,
  saveSettings,
  saveVideos,
} from './utils/storage';
import { clearThumbMemoryCache } from './components/VideoThumbnail';
import {
  deleteVideoBlob,
  getStoredVideoBlobKeys,
  getVideoBlob,
  getVideoThumbnail,
  purgeGroupVideoCaches,
  saveVideoThumbnail,
} from './utils/videoDb';
import {
  deriveStatusFromPlatforms,
  formatDateRu,
  formatDuration,
  formatFileSize,
  generateId,
  getPublishedCount,
  getPublishedPlatforms,
  isPublishedAnywhere,
  normalizeUrlForMatch,
} from './utils/videoHelpers';
import {
  initGlobalInteractionFeedback,
  setFeedbackPreferences,
  triggerFeedback,
} from './utils/feedback';

const NAV_TABS: { id: HubTab; label: string; fullTitle: string }[] = [
  { id: 'unpublished', label: 'Не выложенные', fullTitle: 'Не выложенные видео' },
  { id: 'published', label: 'Выложенные', fullTitle: 'Выложенные видео' },
  { id: 'recent', label: 'Недавние', fullTitle: 'Недавно добавленные' },
  { id: 'oldest', label: 'Давние', fullTitle: 'Давно добавленные' },
  { id: 'all', label: 'Все видео', fullTitle: 'Все видео' },
  { id: 'views', label: 'Просмотры', fullTitle: 'История открытых видео' },
  { id: 'history', label: 'История', fullTitle: 'База выложенных и удалённых' },
];

type PublishFilter = string; // 'all' | 'none' | 'all_done' | 'partial' | 'yes:<id>' | 'no:<id>'

type SortOption =
  | 'date_desc'
  | 'date_asc'
  | 'title_asc'
  | 'title_desc'
  | 'duration_desc'
  | 'duration_asc'
  | 'status_desc'
  | 'status_asc';

const VIEW_MODE_KEY = 'kadr_view_mode_v1';
const SORT_BY_KEY = 'kadr_sort_by_v1';
const NOTIF_PROMPT_DISMISSED_KEY = 'kadr_notif_prompt_dismissed_v1';

function isNotifPromptDismissed(): boolean {
  try {
    return localStorage.getItem(NOTIF_PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function setNotifPromptDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      localStorage.setItem(NOTIF_PROMPT_DISMISSED_KEY, '1');
    } else {
      localStorage.removeItem(NOTIF_PROMPT_DISMISSED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

const VIEW_MODE_OPTIONS: { id: VideoViewMode; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'grid', label: 'Плитка', icon: LayoutGrid },
  { id: 'compact', label: 'Компактная сетка', icon: Grid2x2 },
  { id: 'list', label: 'Список', icon: List },
  { id: 'table', label: 'Таблица', icon: Table2 },
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'date_desc', label: 'Дата: новые сначала' },
  { id: 'date_asc', label: 'Дата: старые сначала' },
  { id: 'title_asc', label: 'Название: А–Я' },
  { id: 'title_desc', label: 'Название: Я–А' },
  { id: 'duration_desc', label: 'Длина: длиннее' },
  { id: 'duration_asc', label: 'Длина: короче' },
  { id: 'status_desc', label: 'Сначала выложенные' },
  { id: 'status_asc', label: 'Сначала не выложенные' },
];

function loadSavedViewMode(): VideoViewMode {
  try {
    const raw = localStorage.getItem(VIEW_MODE_KEY);
    if (raw === 'grid' || raw === 'compact' || raw === 'list' || raw === 'table') return raw;
  } catch {
    // Ignore storage failures
  }
  return 'grid';
}

function loadSavedSortBy(): SortOption {
  try {
    const raw = localStorage.getItem(SORT_BY_KEY);
    if (SORT_OPTIONS.some((o) => o.id === raw)) return raw as SortOption;
  } catch {
    // Ignore storage failures
  }
  return 'date_desc';
}

const TUTORIAL_RESUME_KEY = 'kadr_tutorial_resume_step_v1';

function loadSavedTutorialStep(): number | null {
  try {
    const raw = localStorage.getItem(TUTORIAL_RESUME_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < TUTORIAL_STEPS.length) {
      return parsed;
    }
  } catch {
    // Ignore storage failures
  }
  return null;
}

function saveTutorialResumeStep(step: number | null): void {
  try {
    if (step === null || step <= 0) {
      localStorage.removeItem(TUTORIAL_RESUME_KEY);
    } else {
      localStorage.setItem(TUTORIAL_RESUME_KEY, String(step));
    }
  } catch {
    // Ignore storage failures
  }
}

function matchesPublishFilter(
  map: PlatformPublishMap,
  filter: PublishFilter,
  networks: SocialNetwork[],
): boolean {
  if (filter === 'all') return true;
  if (filter === 'none') return !isPublishedAnywhere(map);
  if (filter === 'all_done') {
    return networks.length > 0 && networks.every((n) => Boolean(map[n.id]));
  }
  if (filter === 'partial') {
    const count = getPublishedCount(map, networks.map((n) => n.id));
    return count > 0 && count < networks.length;
  }
  if (filter.startsWith('yes:')) {
    const id = filter.slice(4);
    return Boolean(map[id]);
  }
  if (filter.startsWith('no:')) {
    const id = filter.slice(3);
    return !map[id];
  }
  return true;
}

function clampAlpha(value: number, min: number, max: number): string {
  return Math.min(max, Math.max(min, value)).toFixed(2);
}

const SURFACE_OVERRIDE_PROPS = [
  '--kadr-bg',
  '--kadr-bg-image',
  '--kadr-surface',
  '--kadr-surface-alt',
  '--kadr-surface-tint',
  '--kadr-modal-bg',
  '--kadr-control-bg',
  '--kadr-control-hover',
  '--kadr-row-hover',
  '--kadr-selected-bg',
  '--kadr-header-bg',
  '--kadr-border',
  '--kadr-border-strong',
  '--kadr-text',
  '--kadr-muted',
  '--kadr-card-shadow',
  '--kadr-card-backdrop',
  '--kadr-modal-backdrop',
  '--kadr-surface-overlay',
  '--kadr-glow',
] as const;

function applyAppearanceToDocument(
  theme: ThemeMode,
  customization: CustomizationSettings,
  hasPhotoUrl: boolean,
) {
  const customBg = customization.customBackground;
  const isPhotoActive = Boolean(customBg?.enabled && customBg?.hasPhoto && hasPhotoUrl);
  const photoPalette =
    isPhotoActive && customBg?.adaptPalette && customBg.palette ? customBg.palette : null;

  const { presetId } = resolveActiveStylePreset(customization);
  const preset = getStylePresetMeta(presetId);

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = photoPalette
    ? photoPalette.isDark
    : preset.forcesDark
      ? true
      : preset.forcesLight
        ? false
        : theme === 'dark' || (theme === 'system' && prefersDark);

  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.dataset.style = presetId;
  if (isPhotoActive) {
    root.dataset.photoBg = 'true';
  } else {
    delete root.dataset.photoBg;
  }

  for (const prop of SURFACE_OVERRIDE_PROPS) {
    root.style.removeProperty(prop);
  }

  if (photoPalette) {
    root.style.setProperty('--kadr-bg', photoPalette.bgHex);
    root.style.setProperty('--kadr-bg-image', 'none');
    root.style.setProperty('--kadr-surface', photoPalette.surfaceRgba);
    root.style.setProperty('--kadr-surface-alt', photoPalette.surfaceAltRgba);
    root.style.setProperty('--kadr-surface-tint', photoPalette.surfaceTintRgba);
    root.style.setProperty('--kadr-modal-bg', photoPalette.modalBgRgba);
    root.style.setProperty('--kadr-control-bg', photoPalette.controlBgRgba);
    root.style.setProperty('--kadr-control-hover', photoPalette.controlHoverRgba);
    root.style.setProperty('--kadr-row-hover', photoPalette.rowHoverRgba);
    root.style.setProperty('--kadr-selected-bg', photoPalette.selectedBgRgba);
    root.style.setProperty('--kadr-header-bg', photoPalette.headerBgRgba);
    root.style.setProperty('--kadr-border', photoPalette.borderRgba);
    root.style.setProperty('--kadr-border-strong', photoPalette.borderStrongRgba);
    root.style.setProperty('--kadr-text', photoPalette.textHex);
    root.style.setProperty('--kadr-muted', photoPalette.mutedHex);
    root.style.setProperty('--kadr-card-backdrop', 'none');
    root.style.setProperty('--kadr-modal-backdrop', 'none');
    root.style.setProperty(
      '--kadr-card-shadow',
      photoPalette.isDark
        ? '0 8px 28px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
        : '0 8px 24px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    );
  } else if (presetId === 'glass' || presetId === 'matte') {
    const effect = presetId === 'glass' ? customization.glassEffect : customization.matteEffect;
    const transparency = Math.min(85, Math.max(10, effect?.transparency ?? (presetId === 'glass' ? 55 : 34)));
    const blur = Math.min(28, Math.max(0, effect?.blur ?? 0));
    const surfaceAlpha = 1 - transparency / 100;

    if (presetId === 'glass') {
      const rgbSurface = isDark ? '20, 28, 56' : '255, 255, 255';
      const rgbAlt = isDark ? '30, 41, 78' : '255, 255, 255';
      const rgbTint = isDark ? '38, 51, 94' : '255, 255, 255';
      const rgbCtrl = isDark ? '28, 38, 76' : '255, 255, 255';
      const rgbHover = isDark ? '42, 56, 106' : '255, 255, 255';
      const rgbHeader = isDark ? '12, 18, 38' : '255, 255, 255';
      const rgbModal = isDark ? '16, 23, 46' : '255, 255, 255';

      root.style.setProperty('--kadr-surface', `rgba(${rgbSurface}, ${clampAlpha(surfaceAlpha, 0.15, 0.9)})`);
      root.style.setProperty('--kadr-surface-alt', `rgba(${rgbAlt}, ${clampAlpha(surfaceAlpha * 0.74, 0.1, 0.84)})`);
      root.style.setProperty('--kadr-surface-tint', `rgba(${rgbTint}, ${clampAlpha(surfaceAlpha * 0.88, 0.12, 0.88)})`);
      root.style.setProperty('--kadr-control-bg', `rgba(${rgbCtrl}, ${clampAlpha(surfaceAlpha + 0.08, 0.18, 0.94)})`);
      root.style.setProperty('--kadr-control-hover', `rgba(${rgbHover}, ${clampAlpha(surfaceAlpha + 0.28, 0.36, 0.98)})`);
      root.style.setProperty(
        '--kadr-header-bg',
        `rgba(${rgbHeader}, ${clampAlpha(surfaceAlpha + (blur > 0 ? 0.12 : 0.36), 0.38, 0.94)})`,
      );
      root.style.setProperty('--kadr-modal-bg', `rgba(${rgbModal}, ${clampAlpha(surfaceAlpha + 0.24, 0.46, 0.95)})`);
      root.style.setProperty('--kadr-card-backdrop', blur > 0 ? `blur(${blur}px) saturate(145%)` : 'none');
    } else {
      const rgbSurface = isDark ? '38, 44, 54' : '248, 250, 252';
      const rgbAlt = isDark ? '48, 55, 67' : '241, 245, 249';
      const rgbTint = isDark ? '56, 64, 78' : '226, 232, 240';
      const rgbCtrl = isDark ? '48, 55, 66' : '255, 255, 255';
      const rgbHover = isDark ? '62, 70, 84' : '255, 255, 255';
      const rgbHeader = isDark ? '26, 30, 37' : '243, 246, 250';
      const rgbModal = isDark ? '34, 39, 48' : '248, 250, 252';

      root.style.setProperty('--kadr-surface', `rgba(${rgbSurface}, ${clampAlpha(surfaceAlpha, 0.15, 0.9)})`);
      root.style.setProperty('--kadr-surface-alt', `rgba(${rgbAlt}, ${clampAlpha(surfaceAlpha * 0.84, 0.12, 0.86)})`);
      root.style.setProperty('--kadr-surface-tint', `rgba(${rgbTint}, ${clampAlpha(surfaceAlpha * 0.88, 0.14, 0.88)})`);
      root.style.setProperty('--kadr-control-bg', `rgba(${rgbCtrl}, ${clampAlpha(surfaceAlpha + 0.06, 0.18, 0.94)})`);
      root.style.setProperty('--kadr-control-hover', `rgba(${rgbHover}, ${clampAlpha(surfaceAlpha + 0.22, 0.36, 0.98)})`);
      root.style.setProperty(
        '--kadr-header-bg',
        `rgba(${rgbHeader}, ${clampAlpha(surfaceAlpha + (blur > 0 ? 0.1 : 0.24), 0.42, 0.95)})`,
      );
      root.style.setProperty('--kadr-modal-bg', `rgba(${rgbModal}, ${clampAlpha(surfaceAlpha + 0.18, 0.5, 0.95)})`);
      root.style.setProperty('--kadr-card-backdrop', blur > 0 ? `blur(${blur}px) saturate(110%)` : 'none');
    }
  }

  const accentMeta = customization.accentColor
    ? ACCENT_COLORS.find((a) => a.id === customization.accentColor)
    : undefined;

  if (accentMeta) {
    root.style.setProperty('--kadr-accent', accentMeta.hex);
    root.style.setProperty('--kadr-accent-hover', accentMeta.hoverHex);
    root.style.setProperty('--kadr-accent-soft', accentMeta.softHex);
    root.style.setProperty('--kadr-accent-text', '#ffffff');
  } else if (photoPalette) {
    root.style.setProperty('--kadr-accent', photoPalette.accentHex);
    root.style.setProperty('--kadr-accent-hover', photoPalette.accentHoverHex);
    root.style.setProperty('--kadr-accent-soft', photoPalette.accentSoftHex);
    root.style.setProperty('--kadr-accent-text', photoPalette.accentTextHex);
  } else {
    root.style.removeProperty('--kadr-accent');
    root.style.removeProperty('--kadr-accent-hover');
    root.style.removeProperty('--kadr-accent-soft');
    root.style.removeProperty('--kadr-accent-text');
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', photoPalette ? photoPalette.bgHex : isDark ? '#0B1120' : '#FFFFFF');
  }

  const iosBarMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (iosBarMeta) {
    iosBarMeta.setAttribute('content', isDark ? 'black-translucent' : 'default');
  }
}

export default function App() {
  const { user, authReady, profileReady, signingIn, authError, signInWithGoogle } = useFirebase();
  const [localVideos, setLocalVideos] = useState<VideoItem[]>(() => loadVideos());
  const [cloudVideos, setCloudVideos] = useState<VideoItem[]>([]);
  const [localHistory, setLocalHistory] = useState<PublishedHistoryItem[]>(() =>
    loadPublishedHistory(),
  );
  const [cloudHistory, setCloudHistory] = useState<PublishedHistoryItem[]>([]);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudHistorySynced, setCloudHistorySynced] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [storedPersonalBlobKeys, setStoredPersonalBlobKeys] = useState<Set<string> | null>(null);
  const [isSyncingFiles, setIsSyncingFiles] = useState(false);
  const [fileSyncProgress, setFileSyncProgress] = useState<{
    current: number;
    total: number;
    percent: number;
  } | null>(null);
  const [settings, setSettings] = useState<HubSettings>(() => loadSettings());
  const [customization, setCustomization] = useState<CustomizationSettings>(() =>
    loadCustomization(),
  );
  const [customBgPhoto, setCustomBgPhoto] = useState<string | null>(() =>
    loadCustomBackgroundPhoto(),
  );
  const [standaloneWidget, setStandaloneWidget] = useState<{
    kind: HomeWidgetKind;
    size: HomeWidgetSize;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const kind = parseHomeWidgetKind(params.get('widget'));
    if (!kind) return null;
    return {
      kind,
      size: parseHomeWidgetSize(params.get('size'), 'md'),
    };
  });

  const [activeTab, setActiveTab] = useState<HubTab>('unpublished');
  const [searchQuery, setSearchQuery] = useState('');
  const [publishFilter, setPublishFilter] = useState<PublishFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>(() => loadSavedSortBy());
  const [viewMode, setViewMode] = useState<VideoViewMode>(() => loadSavedViewMode());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [publishingVideoId, setPublishingVideoId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VideoItem | null>(null);
  const [transferTargets, setTransferTargets] = useState<VideoItem[] | null>(null);
  const [recentOpened, setRecentOpened] = useState<RecentOpenedVideo[]>(() =>
    loadRecentOpenedVideos(null),
  );
  const [pendingOpenVideo, setPendingOpenVideo] = useState<{
    videoId: string;
    groupId: string | null;
  } | null>(null);
  const [ownerModal, setOwnerModal] = useState<{ open: boolean; mode: 'settings' | 'unlock' }>({
    open: false,
    mode: 'settings',
  });

  const [isGroupsModalOpen, setIsGroupsModalOpen] = useState(false);
  const [myHandleProfile, setMyHandleProfile] = useState<UserHandleProfile | null>(null);
  const [groupRefs, setGroupRefs] = useState<GroupRef[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<GroupInvite[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [groupKeys, setGroupKeys] = useState<Record<string, CryptoKey>>({});
  const [activeGroupHeader, setActiveGroupHeader] = useState<VideoGroup | null>(null);
  const [activeGroupMembers, setActiveGroupMembers] = useState<GroupMember[]>([]);
  const [activeGroupInvites, setActiveGroupInvites] = useState<GroupInvite[]>([]);
  const [activeGroupVideos, setActiveGroupVideos] = useState<VideoItem[]>([]);
  const [groupUnlockPassword, setGroupUnlockPassword] = useState('');
  const [unlockingGroup, setUnlockingGroup] = useState(false);
  const [groupUnlockError, setGroupUnlockError] = useState<string | null>(null);
  const [groupUnlockAttempts, setGroupUnlockAttempts] = useState(0);
  const [groupUnlockLockedUntil, setGroupUnlockLockedUntil] = useState(0);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isNotifPromptOpen, setIsNotifPromptOpen] = useState(false);
  const [splashPhase, setSplashPhase] = useState<SplashPhase>('enter');
  const [introAnimDone, setIntroAnimDone] = useState(false);
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermissionState());
  const [requestingNotifPerm, setRequestingNotifPerm] = useState(false);
  const [pushActive, setPushActive] = useState(false);
  const [pushPersistent, setPushPersistent] = useState(true);
  const [testingPush, setTestingPush] = useState(false);
  const currentPushSubRef = useRef<SerializedPushSubscription | null>(null);
  const lastSyncedPushSigRef = useRef<string>('');
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifInitialSnapshotDoneRef = useRef(false);
  const notifPromptAutoShownRef = useRef(false);

  const [kwgtConfig, setKwgtConfig] = useState<PrivateWidgetConfig | null>(null);
  const [kwgtLoading, setKwgtLoading] = useState(false);
  const [kwgtBusy, setKwgtBusy] = useState(false);
  const [kwgtError, setKwgtError] = useState<string | null>(null);
  const lastPushedKwgtSigRef = useRef<string>('');

  const [toast, setToast] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialMinimized, setTutorialMinimized] = useState(false);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [tutorialResumeStep, setTutorialResumeStep] = useState<number | null>(() =>
    loadSavedTutorialStep(),
  );
  const tourHighlightTimerRef = useRef<number | null>(null);
  const tourHighlightedElRef = useRef<HTMLElement | null>(null);
  const [syncBanner, setSyncBanner] = useState<SyncBannerState>({ phase: 'idle' });
  const pendingSyncCountRef = useRef(0);
  const syncHadErrorRef = useRef(false);
  const syncHideTimerRef = useRef<number | null>(null);

  const beginSync = useCallback((message?: string) => {
    if (syncHideTimerRef.current !== null) {
      window.clearTimeout(syncHideTimerRef.current);
      syncHideTimerRef.current = null;
    }
    pendingSyncCountRef.current += 1;
    setSyncBanner({
      phase: 'syncing',
      message: message || 'Синхронизация с сервером...',
    });
  }, []);

  const endSync = useCallback((ok: boolean, customMessage?: string) => {
    if (!ok) {
      syncHadErrorRef.current = true;
    }
    pendingSyncCountRef.current = Math.max(0, pendingSyncCountRef.current - 1);
    if (pendingSyncCountRef.current > 0) return;

    const failed = syncHadErrorRef.current;
    syncHadErrorRef.current = false;

    if (syncHideTimerRef.current !== null) {
      window.clearTimeout(syncHideTimerRef.current);
    }

    setSyncBanner({
      phase: failed ? 'error' : 'success',
      message:
        customMessage ||
        (failed ? 'Не удалось синхронизировать' : 'Синхронизировано с сервером'),
    });

    triggerFeedback(failed ? 'error' : 'sync');

    syncHideTimerRef.current = window.setTimeout(
      () => {
        syncHideTimerRef.current = null;
        if (pendingSyncCountRef.current === 0) {
          setSyncBanner({ phase: 'idle' });
        }
      },
      failed ? 4200 : 2400,
    );
  }, []);

  const updateSyncProgress = useCallback(
    (message: string, progress: SyncBannerProgress) => {
      if (syncHideTimerRef.current !== null) {
        window.clearTimeout(syncHideTimerRef.current);
        syncHideTimerRef.current = null;
      }
      if (pendingSyncCountRef.current === 0) return;
      setSyncBanner({
        phase: 'syncing',
        message,
        progress,
      });
    },
    [],
  );

  const trackServerSync = useCallback(
    async <T,>(
      promise: Promise<T>,
      options?: {
        startMessage?: string;
        successMessage?: string | (() => string);
        errorMessage?: string;
      },
    ): Promise<T> => {
      beginSync(options?.startMessage);
      try {
        const result = await promise;
        const resolvedSuccess =
          typeof options?.successMessage === 'function'
            ? options.successMessage()
            : options?.successMessage;
        endSync(true, resolvedSuccess);
        return result;
      } catch (err) {
        endSync(false, options?.errorMessage);
        throw err;
      }
    },
    [beginSync, endSync],
  );

  useEffect(() => {
    return () => {
      if (syncHideTimerRef.current !== null) {
        window.clearTimeout(syncHideTimerRef.current);
      }
    };
  }, []);

  const activeNetworks = settings.socialNetworks;
  const activeNetworkIds = useMemo(() => activeNetworks.map((n) => n.id), [activeNetworks]);
  const isCloudActive = Boolean(user && authReady && profileReady);
  const canEdit = !settings.locked;

  const isGroupMode = Boolean(activeGroupId && isCloudActive);
  const activeGroupKey = activeGroupId ? groupKeys[activeGroupId] ?? null : null;
  const isGroupLocked = isGroupMode && !activeGroupKey;

  const myGroupMember = useMemo(
    () => (user ? activeGroupMembers.find((m) => m.uid === user.uid) ?? null : null),
    [activeGroupMembers, user],
  );

  const myGroupPermissions: GroupPermissions | null = useMemo(() => {
    if (!isGroupMode || !user) return null;
    if (activeGroupHeader?.ownerId === user.uid) return FULL_OWNER_PERMISSIONS;
    return myGroupMember?.permissions ?? null;
  }, [isGroupMode, user, activeGroupHeader?.ownerId, myGroupMember?.permissions]);

  const canUploadVideos = isGroupMode
    ? Boolean(activeGroupKey && myGroupPermissions?.canUpload)
    : canEdit;
  const canMarkVideos = isGroupMode
    ? Boolean(activeGroupKey && myGroupPermissions?.canMarkStatus)
    : canEdit;
  const canEditVideos = isGroupMode
    ? Boolean(activeGroupKey && myGroupPermissions?.canEdit)
    : canEdit;
  const canDeleteVideos = isGroupMode
    ? Boolean(activeGroupKey && myGroupPermissions?.canDelete)
    : canEdit;
  const canDownloadVideos = isGroupMode
    ? Boolean(activeGroupKey && myGroupPermissions?.canDownload)
    : true;
  const canManageBatchSelection = canMarkVideos;
  const canOfferGroupTransfer = isCloudActive && !isGroupMode && groupRefs.length > 0 && canEdit;

  const storageKeyFor = useCallback(
    (videoId: string) => getVideoStorageKey(videoId, isGroupMode ? activeGroupId : null),
    [isGroupMode, activeGroupId],
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  // Merge local thumbnail previews into cloud records so we don't store base64 blobs in Firestore
  const personalVideos = useMemo(() => {
    if (!isCloudActive) return localVideos;
    if (!cloudSynced && cloudVideos.length === 0) return localVideos;
    const thumbMap = new Map<string, string>();
    for (const lv of localVideos) {
      if (lv.thumbnailDataUrl) thumbMap.set(lv.id, lv.thumbnailDataUrl);
    }
    return cloudVideos.map((cv) => ({
      ...cv,
      thumbnailDataUrl: thumbMap.get(cv.id) ?? cv.thumbnailDataUrl,
    }));
  }, [isCloudActive, cloudSynced, localVideos, cloudVideos]);

  const videos = useMemo(() => {
    if (isGroupMode) {
      return activeGroupKey ? activeGroupVideos : [];
    }
    return personalVideos;
  }, [isGroupMode, activeGroupKey, activeGroupVideos, personalVideos]);

  const publishedHistory = useMemo(() => {
    const source =
      isCloudActive && (cloudHistorySynced || cloudHistory.length > 0)
        ? cloudHistory
        : localHistory;
    return source
      .slice()
      .sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());
  }, [isCloudActive, cloudHistorySynced, cloudHistory, localHistory]);

  const playingVideo = useMemo(
    () => (playingVideoId ? videos.find((v) => v.id === playingVideoId) ?? null : null),
    [videos, playingVideoId],
  );

  const publishingVideo = useMemo(
    () => (publishingVideoId ? videos.find((v) => v.id === publishingVideoId) ?? null : null),
    [videos, publishingVideoId],
  );

  const unmigratedLocalVideos = useMemo(() => {
    if (!isCloudActive || !cloudSynced) return [];
    const cloudIds = new Set(cloudVideos.map((v) => v.id));
    return localVideos.filter((v) => !cloudIds.has(v.id));
  }, [isCloudActive, cloudSynced, cloudVideos, localVideos]);

  useEffect(() => {
    if (!isCloudActive || isGroupMode || !cloudSynced) return;
    let cancelled = false;
    void getStoredVideoBlobKeys()
      .then((keys) => {
        if (!cancelled) setStoredPersonalBlobKeys(keys);
      })
      .catch(() => {
        if (!cancelled) setStoredPersonalBlobKeys(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, [isCloudActive, isGroupMode, cloudSynced]);

  const localUnsyncedFileVideos = useMemo(() => {
    if (!isCloudActive || isGroupMode || !cloudSynced || !storedPersonalBlobKeys) return [];
    return cloudVideos.filter(
      (v) =>
        v.sourceType === 'file' &&
        !(v.chunkCount && v.chunkCount > 0) &&
        (!v.fileSize || v.fileSize <= PERSONAL_MAX_FILE_BYTES) &&
        storedPersonalBlobKeys.has(v.id),
    );
  }, [isCloudActive, isGroupMode, cloudSynced, cloudVideos, storedPersonalBlobKeys]);

  useEffect(() => {
    saveVideos(localVideos);
  }, [localVideos]);

  useEffect(() => {
    savePublishedHistory(localHistory);
  }, [localHistory]);

  useEffect(() => {
    saveSettings(settings);
    setFeedbackPreferences({
      soundEnabled: settings.soundEnabled,
      soundVolume: settings.soundVolume,
      hapticsEnabled: settings.hapticsEnabled,
      vibrationStrength: settings.vibrationStrength,
    });
  }, [settings]);

  useEffect(() => {
    setFeedbackPreferences({
      soundEnabled: settings.soundEnabled,
      soundVolume: settings.soundVolume,
      hapticsEnabled: settings.hapticsEnabled,
      vibrationStrength: settings.vibrationStrength,
    });
    return initGlobalInteractionFeedback();
  }, []);

  useEffect(() => {
    saveCustomization(customization);
  }, [customization]);

  const recentStorageUid = authReady ? (user?.uid ?? null) : null;
  const lastRecordedOpenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    setRecentOpened(loadRecentOpenedVideos(user?.uid ?? null));
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (!playingVideoId) {
      lastRecordedOpenRef.current = null;
      return;
    }
    if (!playingVideo || !authReady) return;
    const gid = isGroupMode ? activeGroupId : null;
    const entryId = `${gid ?? 'personal'}:${playingVideo.id}`;
    if (lastRecordedOpenRef.current === entryId) return;
    lastRecordedOpenRef.current = entryId;

    const entry: RecentOpenedVideo = {
      id: entryId,
      videoId: playingVideo.id,
      groupId: gid,
      groupName: gid ? activeGroupHeader?.name : undefined,
      title: playingVideo.title,
      sourceType: playingVideo.sourceType,
      thumbnailDataUrl: playingVideo.thumbnailDataUrl,
      durationSec: playingVideo.durationSec,
      openedAt: new Date().toISOString(),
    };
    setRecentOpened((prev) => {
      const next = [entry, ...prev.filter((item) => item.id !== entryId)].slice(
        0,
        MAX_RECENT_OPENED,
      );
      saveRecentOpenedVideos(recentStorageUid, next);
      return next;
    });
  }, [playingVideoId, playingVideo, authReady, isGroupMode, activeGroupId, activeGroupHeader?.name, recentStorageUid]);

  useEffect(() => {
    if (!pendingOpenVideo) return;
    const currentGid = isGroupMode ? activeGroupId : null;
    if (currentGid !== pendingOpenVideo.groupId) return;
    if (isGroupLocked) return;
    if (videos.some((v) => v.id === pendingOpenVideo.videoId)) {
      setPlayingVideoId(pendingOpenVideo.videoId);
      setPendingOpenVideo(null);
    }
  }, [pendingOpenVideo, isGroupMode, activeGroupId, isGroupLocked, videos]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  useEffect(() => {
    try {
      localStorage.setItem(SORT_BY_KEY, sortBy);
    } catch {
      // Ignore storage errors
    }
  }, [sortBy]);

  // Subscribe to cloud videos, history & load cloud settings once authenticated
  useEffect(() => {
    if (!user || !authReady || !profileReady) {
      setCloudVideos([]);
      setCloudHistory([]);
      setCloudSynced(false);
      setCloudHistorySynced(false);
      return;
    }

    // Immediately hydrate from persistent local cache so videos stay visible offline
    const cachedVideos = loadCloudVideosCache(user.uid);
    if (cachedVideos.length > 0) {
      setCloudVideos(cachedVideos);
    }
    const cachedHistory = loadCloudHistoryCache(user.uid);
    if (cachedHistory.length > 0) {
      setCloudHistory(cachedHistory);
    }

    let active = true;
    let initialSyncSettled = false;
    const settleInitialSync = (ok: boolean) => {
      if (initialSyncSettled) return;
      initialSyncSettled = true;
      endSync(ok);
    };

    beginSync();

    loadCloudSettings(user.uid)
      .then((remote) => {
        if (!active || !remote) return;
        setSettings((prev) => ({
          ...prev,
          publicChannelName: remote.publicChannelName ?? prev.publicChannelName,
          publicChannelUrl: remote.publicChannelUrl ?? prev.publicChannelUrl,
          telegramChannelUrl: remote.telegramChannelUrl ?? prev.telegramChannelUrl,
          theme: remote.theme ?? prev.theme,
          socialNetworks: remote.socialNetworks ?? prev.socialNetworks,
        }));
      })
      .catch(() => {
        // Non-fatal fallback to local settings
      });

    const unsubscribeVideos = subscribeToCloudVideos(
      user.uid,
      (items) => {
        if (!active) return;
        setCloudVideos(items);
        setCloudSynced(true);
        saveCloudVideosCache(user.uid, items);
        settleInitialSync(true);
      },
      () => {
        if (!active) return;
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        settleInitialSync(offline);
        if (!offline) {
          setToast('Ошибка синхронизации с облаком.');
          triggerFeedback('error');
        }
      },
    );

    const unsubscribeHistory = subscribeToPublishedHistory(
      user.uid,
      (items) => {
        if (!active) return;
        setCloudHistory(items);
        setCloudHistorySynced(true);
        saveCloudHistoryCache(user.uid, items);
      },
      () => {
        // Non-fatal; cached/local history remains available
      },
    );

    return () => {
      active = false;
      settleInitialSync(true);
      unsubscribeVideos();
      unsubscribeHistory();
    };
  }, [user, authReady, profileReady, beginSync, endSync]);

  // Subscribe to user handle, group list refs, and incoming group invites
  useEffect(() => {
    if (!user || !authReady || !profileReady) {
      setMyHandleProfile(null);
      setGroupRefs([]);
      setIncomingInvites([]);
      setActiveGroupId(null);
      setGroupKeys({});
      setActiveGroupHeader(null);
      setActiveGroupMembers([]);
      setActiveGroupInvites([]);
      setActiveGroupVideos([]);
      clearThumbMemoryCache('group_');
      void purgeGroupVideoCaches().catch(() => {});
      return;
    }

    let active = true;
    ensureUserHandle(user)
      .then((profile) => {
        if (active) setMyHandleProfile(profile);
      })
      .catch(() => {
        // Non-fatal fallback
      });

    const unsubRefs = subscribeToUserGroupRefs(
      user.uid,
      (refs) => {
        if (!active) return;
        setGroupRefs(refs);
      },
      () => {
        // Non-fatal
      },
    );

    const unsubInvites = subscribeToIncomingInvites(
      user.uid,
      (invites) => {
        if (!active) return;
        setIncomingInvites(invites);
      },
      () => {
        // Non-fatal
      },
    );

    return () => {
      active = false;
      unsubRefs();
      unsubInvites();
    };
  }, [user, authReady, profileReady]);

  // Subscribe to active group header, member list, and outgoing invites
  useEffect(() => {
    if (!activeGroupId || !user || !authReady || !profileReady) {
      setActiveGroupHeader(null);
      setActiveGroupMembers([]);
      setActiveGroupInvites([]);
      setActiveGroupVideos([]);
      setGroupUnlockPassword('');
      setGroupUnlockError(null);
      return;
    }

    let active = true;
    let sawMemberSnapshot = false;
    setGroupUnlockPassword('');
    setGroupUnlockError(null);
    setGroupUnlockAttempts(0);
    setGroupUnlockLockedUntil(0);
    setSelectionMode(false);
    setSelectedIds([]);
    setPlayingVideoId(null);
    setPublishingVideoId(null);

    loadGroupHeader(activeGroupId)
      .then((header) => {
        if (!active) return;
        if (!header) {
          setToast('Группа не найдена или доступ к ней прекращён.');
          setGroupKeys((prev) => {
            const copy = { ...prev };
            delete copy[activeGroupId];
            return copy;
          });
          setActiveGroupId(null);
          return;
        }
        setActiveGroupHeader(header);
      })
      .catch(() => {
        if (!active) return;
        setToast('Не удалось загрузить данные группы.');
      });

    const unsubMyMember = subscribeToMyGroupMember(activeGroupId, user.uid, (member) => {
      if (!active) return;
      if (member?.isBlocked) {
        setGroupKeys((prev) => {
          const copy = { ...prev };
          delete copy[activeGroupId];
          return copy;
        });
        clearThumbMemoryCache(`group_${activeGroupId}_`);
        void purgeGroupVideoCaches(activeGroupId).catch(() => {});
        setActiveGroupId(null);
        setToast(
          member.blockReason
            ? `Вы заблокированы в группе. Причина: ${member.blockReason}`
            : 'Администратор заблокировал вам доступ к этой группе.',
        );
      }
    });

    const unsubMembers = subscribeToGroupMembers(
      activeGroupId,
      (members) => {
        if (!active) return;
        setActiveGroupMembers(members);
        const me = members.find((m) => m.uid === user.uid);
        if (me?.isBlocked) {
          setGroupKeys((prev) => {
            const copy = { ...prev };
            delete copy[activeGroupId];
            return copy;
          });
          clearThumbMemoryCache(`group_${activeGroupId}_`);
          void purgeGroupVideoCaches(activeGroupId).catch(() => {});
          setActiveGroupId(null);
          setToast(
            me.blockReason
              ? `Вы заблокированы в группе. Причина: ${me.blockReason}`
              : 'Администратор заблокировал вам доступ к этой группе.',
          );
          return;
        }
        if (sawMemberSnapshot && !me) {
          setGroupKeys((prev) => {
            const copy = { ...prev };
            delete copy[activeGroupId];
            return copy;
          });
          clearThumbMemoryCache(`group_${activeGroupId}_`);
          void purgeGroupVideoCaches(activeGroupId).catch(() => {});
          setActiveGroupId(null);
          setToast('Вы были исключены из группы.');
          triggerFeedback('error');
        }
        sawMemberSnapshot = true;
      },
      () => {
        if (!active) return;
        setGroupKeys((prev) => {
          const copy = { ...prev };
          delete copy[activeGroupId];
          return copy;
        });
        setActiveGroupId(null);
      },
    );

    return () => {
      active = false;
      unsubMyMember();
      unsubMembers();
    };
  }, [activeGroupId, user, authReady, profileReady]);

  // Subscribe to real-time inbox notifications (group upload alerts & admin actions)
  useEffect(() => {
    if (!user || !authReady || !profileReady) {
      setNotifications([]);
      notifInitialSnapshotDoneRef.current = false;
      seenNotifIdsRef.current = new Set();
      return;
    }

    const uid = user.uid;
    seenNotifIdsRef.current = loadSeenNotificationIds(uid);
    notifInitialSnapshotDoneRef.current = false;

    const unsub = subscribeToMyNotifications(
      uid,
      (items) => {
        setNotifications(items);
        const seen = seenNotifIdsRef.current;

        if (!notifInitialSnapshotDoneRef.current) {
          notifInitialSnapshotDoneRef.current = true;
          // Seed existing IDs so opening the app doesn't flood OS notifications
          let changed = false;
          for (const item of items) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              changed = true;
            }
          }
          if (changed) saveSeenNotificationIds(uid, seen);
          return;
        }

        const fresh = items.filter((item) => !item.read && !seen.has(item.id));
        if (fresh.length > 0) {
          for (const item of fresh) {
            seen.add(item.id);
            const bodyText = item.reason ? `${item.body}\nПричина: ${item.reason}` : item.body;
            void showSystemNotification({
              title: item.title,
              body: bodyText,
              tag: item.id,
              groupId: item.type === 'group_upload_started' ? item.groupId : null,
            });
          }
          saveSeenNotificationIds(uid, seen);
          setToast(fresh[0].title);
        }
      },
      () => {
        // Ignore transient offline listener errors
      },
    );

    return () => unsub();
  }, [user, authReady, profileReady]);

  const groupRefsRef = useRef<GroupRef[]>([]);
  groupRefsRef.current = groupRefs;

  // Jump to group when user clicks a Service Worker notification
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const idPattern = /^[a-zA-Z0-9_-]{1,128}$/;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; groupId?: string } | null;
      if (
        data?.type === 'KADR_OPEN_GROUP' &&
        typeof data.groupId === 'string' &&
        idPattern.test(data.groupId) &&
        groupRefsRef.current.some((r) => r.groupId === data.groupId)
      ) {
        setActiveGroupId(data.groupId);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  // Automatically subscribe device to Web Push and sync to all user groups when permitted
  const groupIdsSignature = useMemo(
    () =>
      groupRefs
        .map((r) => r.groupId)
        .sort()
        .join(','),
    [groupRefs],
  );

  useEffect(() => {
    if (!user || !authReady || !profileReady || notificationPermission !== 'granted') {
      if (notificationPermission !== 'granted') {
        setPushActive(false);
        currentPushSubRef.current = null;
        lastSyncedPushSigRef.current = '';
      }
      return;
    }

    let cancelled = false;
    void (async () => {
      const result = await subscribeDeviceToWebPush();
      if (cancelled) return;
      if (!result) {
        setPushActive(false);
        return;
      }
      currentPushSubRef.current = result.subscription;
      setPushActive(true);
      setPushPersistent(result.persistent);

      if (groupIdsSignature) {
        const sig = `${user.uid}|${result.publicKey}|${result.subscription.endpoint}|${groupIdsSignature}`;
        if (lastSyncedPushSigRef.current !== sig) {
          lastSyncedPushSigRef.current = sig;
          await syncPushSubscriptionToGroups(
            user.uid,
            groupIdsSignature.split(',').filter(Boolean),
            result.subscription,
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authReady, profileReady, notificationPermission, groupIdsSignature]);

  // Keep notification permission state in sync when user changes browser site settings
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncPermission = () => {
      setNotificationPermission(getNotificationPermissionState());
    };
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);

    let permStatus: PermissionStatus | null = null;
    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permStatus = status;
          status.addEventListener('change', syncPermission);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
      if (permStatus) {
        permStatus.removeEventListener('change', syncPermission);
      }
    };
  }, []);

  const unreadAdminNotices = useMemo(
    () =>
      notifications.filter(
        (n) =>
          !n.read &&
          (n.type === 'group_blocked' ||
            n.type === 'group_unblocked' ||
            n.type === 'group_permissions' ||
            n.type === 'group_kicked'),
      ),
    [notifications],
  );

  // Auto-open the notification permission popup once if permission has not been decided yet
  useEffect(() => {
    if (notifPromptAutoShownRef.current) return;
    if (splashPhase !== 'done') return;
    if (!authReady) return;
    if (user && !profileReady) return;
    if (!isBrowserNotificationSupported()) return;
    if (notificationPermission !== 'default') return;
    if (isNotifPromptDismissed()) return;
    if (
      isNotifPromptOpen ||
      isNotificationsOpen ||
      ownerModal.open ||
      isGroupsModalOpen ||
      isFormOpen ||
      isCustomizationOpen ||
      playingVideoId ||
      publishingVideoId ||
      deleteTarget ||
      transferTargets ||
      unreadAdminNotices.length > 0
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (notifPromptAutoShownRef.current) return;
      if (getNotificationPermissionState() !== 'default') return;
      notifPromptAutoShownRef.current = true;
      setIsNotifPromptOpen(true);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [
    splashPhase,
    authReady,
    user,
    profileReady,
    notificationPermission,
    isNotifPromptOpen,
    isNotificationsOpen,
    ownerModal.open,
    isGroupsModalOpen,
    isFormOpen,
    isCustomizationOpen,
    playingVideoId,
    publishingVideoId,
    deleteTarget,
    transferTargets,
    unreadAdminNotices.length,
  ]);

  const handleRequestNotificationPermission = useCallback(
    async (closePromptOnSuccess = false) => {
      setRequestingNotifPerm(true);
      try {
        const currentState = getNotificationPermissionState();
        const perm =
          currentState === 'granted'
            ? 'granted'
            : await requestBrowserNotificationPermission();
        setNotificationPermission(perm);

        if (perm === 'granted') {
          setNotifPromptDismissed(false);
          const result = await subscribeDeviceToWebPush();
          if (result) {
            currentPushSubRef.current = result.subscription;
            setPushActive(true);
            setPushPersistent(result.persistent);
            if (user && groupRefs.length > 0) {
              await syncPushSubscriptionToGroups(
                user.uid,
                groupRefs.map((r) => r.groupId),
                result.subscription,
              );
              lastSyncedPushSigRef.current = `${user.uid}|${result.publicKey}|${result.subscription.endpoint}|${groupIdsSignature}`;
            }
            setToast('Фоновые push-уведомления включены — придут даже при закрытом приложении.');
          } else {
            setPushActive(false);
            setToast(
              user
                ? 'Разрешение выдано, но браузер не смог подключить фоновый Web Push.'
                : 'Разрешение на уведомления выдано.',
            );
          }
          if (closePromptOnSuccess) {
            setIsNotifPromptOpen(false);
          }
        } else if (perm === 'denied') {
          setToast('Уведомления заблокированы в настройках браузера.');
        } else if (perm === 'unsupported') {
          setToast('Этот браузер не поддерживает системные уведомления.');
        }
      } finally {
        setRequestingNotifPerm(false);
      }
    },
    [user, groupRefs, groupIdsSignature],
  );

  const handleRefreshNotificationPermission = useCallback(async () => {
    setRequestingNotifPerm(true);
    try {
      let perm = getNotificationPermissionState();
      if (perm === 'default') {
        perm = await requestBrowserNotificationPermission();
      }
      setNotificationPermission(perm);
      if (perm === 'granted') {
        setNotifPromptDismissed(false);
        const result = await subscribeDeviceToWebPush();
        if (result) {
          currentPushSubRef.current = result.subscription;
          setPushActive(true);
          setPushPersistent(result.persistent);
          if (user && groupRefs.length > 0) {
            await syncPushSubscriptionToGroups(
              user.uid,
              groupRefs.map((r) => r.groupId),
              result.subscription,
            );
            lastSyncedPushSigRef.current = `${user.uid}|${result.publicKey}|${result.subscription.endpoint}|${groupIdsSignature}`;
          }
          setToast('Уведомления разрешены и подключены!');
        } else {
          setPushActive(false);
          setToast('Разрешение выдано!');
        }
        setIsNotifPromptOpen(false);
      } else if (perm === 'denied') {
        setToast('Уведомления всё ещё заблокированы в настройках браузера.');
      }
    } finally {
      setRequestingNotifPerm(false);
    }
  }, [user, groupRefs, groupIdsSignature]);

  const handleTestWebPush = useCallback(async () => {
    setTestingPush(true);
    try {
      let sub = currentPushSubRef.current;
      if (!sub) {
        const subscribed = await subscribeDeviceToWebPush();
        if (subscribed) {
          sub = subscribed.subscription;
          currentPushSubRef.current = sub;
          setPushActive(true);
          setPushPersistent(subscribed.persistent);
        }
      }
      if (!sub) {
        setToast('Подписка не найдена. Нажмите «Включить» заново.');
        return;
      }
      const res = await sendTestWebPush(sub);
      if (res.ok) {
        setToast('Тестовый push отправлен сервером — проверьте шторку уведомлений.');
      } else if (res.expired) {
        const resub = await subscribeDeviceToWebPush();
        if (resub) {
          currentPushSubRef.current = resub.subscription;
          setPushPersistent(resub.persistent);
          if (user && groupRefs.length > 0) {
            await syncPushSubscriptionToGroups(
              user.uid,
              groupRefs.map((r) => r.groupId),
              resub.subscription,
            );
          }
          const retry = await sendTestWebPush(resub.subscription);
          setToast(
            retry.ok
              ? 'Подписка обновлена, тестовый push отправлен.'
              : retry.error || 'Не удалось отправить тестовый push.',
          );
        } else {
          setToast('Подписка устарела. Попробуйте включить уведомления заново.');
        }
      } else {
        setToast(res.error || 'Не удалось отправить тестовый push.');
      }
    } finally {
      setTestingPush(false);
    }
  }, [user, groupRefs]);

  const handleOpenNotificationPromptFromSettings = useCallback(() => {
    setNotifPromptDismissed(false);
    setNotificationPermission(getNotificationPermissionState());
    setIsNotifPromptOpen(true);
  }, []);

  // Subscribe to outgoing invites when creator or permitted inviter
  useEffect(() => {
    const canSeeInvites =
      Boolean(activeGroupId && user && authReady && profileReady) &&
      (activeGroupHeader?.ownerId === user?.uid || Boolean(myGroupMember?.permissions.canInvite));
    if (!canSeeInvites || !activeGroupId || !user) {
      setActiveGroupInvites([]);
      return;
    }

    const isOwner = activeGroupHeader?.ownerId === user.uid;
    const unsub = subscribeToGroupInvites(
      activeGroupId,
      user.uid,
      isOwner,
      (invites) => setActiveGroupInvites(invites),
      () => setActiveGroupInvites([]),
    );
    return () => unsub();
  }, [
    activeGroupId,
    activeGroupHeader?.ownerId,
    myGroupMember?.permissions.canInvite,
    user,
    authReady,
    profileReady,
  ]);

  // Subscribe to & decrypt group videos when unlocked
  useEffect(() => {
    if (!activeGroupId || !activeGroupKey || !user || !authReady || !profileReady) {
      setActiveGroupVideos([]);
      return;
    }

    let active = true;
    let initialGroupSettled = false;
    const settleInitialGroup = (ok: boolean) => {
      if (initialGroupSettled) return;
      initialGroupSettled = true;
      endSync(ok);
    };

    beginSync();

    const unsub = subscribeToGroupVideos(
      activeGroupId,
      activeGroupKey,
      (items) => {
        if (!active) return;
        setActiveGroupVideos(items);
        settleInitialGroup(true);
      },
      () => {
        if (!active) return;
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        settleInitialGroup(offline);
        if (!offline) {
          setToast('Ошибка синхронизации видео группы.');
        }
      },
    );

    return () => {
      active = false;
      settleInitialGroup(true);
      unsub();
    };
  }, [activeGroupId, activeGroupKey, user, authReady, profileReady, beginSync, endSync]);

  // If the creator revokes download permissions on the active group, clear cached local video files immediately
  useEffect(() => {
    if (!isGroupMode || !activeGroupId || !user || !myGroupMember) return;
    if (activeGroupHeader?.ownerId === user.uid) return;
    if (!myGroupMember.permissions.canDownload) {
      void purgeGroupVideoCaches(activeGroupId).catch(() => {});
    }
  }, [isGroupMode, activeGroupId, user, myGroupMember, activeGroupHeader?.ownerId]);

  useLayoutEffect(() => {
    applyAppearanceToDocument(settings.theme, customization, Boolean(customBgPhoto));

    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyAppearanceToDocument('system', customization, Boolean(customBgPhoto));
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.theme, customization, customBgPhoto]);

  useEffect(() => {
    if (splashPhase === 'enter' || introAnimDone) return;
    const timer = window.setTimeout(() => setIntroAnimDone(true), 700);
    return () => window.clearTimeout(timer);
  }, [splashPhase, introAnimDone]);

  // Reset publishFilter if user removed the currently selected network
  useEffect(() => {
    if (
      (publishFilter.startsWith('yes:') || publishFilter.startsWith('no:')) &&
      !activeNetworkIds.includes(publishFilter.slice(publishFilter.indexOf(':') + 1))
    ) {
      setPublishFilter('all');
    }
  }, [publishFilter, activeNetworkIds]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback(
    (msg: string, kind?: 'error' | 'success' | 'info') => {
      setToast(msg);
      const looksLikeError =
        kind === 'error' ||
        (!kind &&
          /ошибк|не удалось|нет прав|заблок|исключ|не найден|превыш|недостаточно|некорректн|неверн|устарел|сначала|запрещ|не поддерж|больше не|прекращ/i.test(
            msg,
          ));
      if (looksLikeError) {
        triggerFeedback('error');
      } else if (kind === 'success') {
        triggerFeedback('success');
      }
    },
    [],
  );

  const stats = useMemo(() => {
    const total = videos.length;
    const publishedList = videos.filter((v) => v.status === 'published');
    const unpublishedList = videos.filter((v) => v.status !== 'published');

    const latestPublished = publishedList
      .filter((v) => Boolean(v.publishedAt))
      .sort((a, b) => new Date(b.publishedAt!).getTime() - new Date(a.publishedAt!).getTime())[0];

    return {
      total,
      unpublished: unpublishedList.length,
      published: publishedList.length,
      latestPublishedAt: latestPublished?.publishedAt ?? null,
    };
  }, [videos]);

  const networkPublishedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const net of activeNetworks) {
      counts[net.id] = 0;
    }
    for (const v of videos) {
      const map = getPublishedPlatforms(v);
      for (const net of activeNetworks) {
        if (map[net.id]) {
          counts[net.id] += 1;
        }
      }
    }
    return counts;
  }, [videos, activeNetworks]);

  const tabCounts = useMemo((): Record<HubTab, number> => {
    return {
      unpublished: stats.unpublished,
      published: stats.published,
      recent: stats.total,
      oldest: stats.total,
      all: stats.total,
      views: recentOpened.length,
      history: publishedHistory.length,
    };
  }, [stats, recentOpened.length, publishedHistory.length]);

  const kwgtSnapshot = useMemo((): WidgetFeedSnapshot => {
    let published = 0;
    let unpublished = 0;
    let totalBytes = 0;
    let totalDurationSec = 0;
    let queueBytes = 0;
    let queueDurationSec = 0;
    let addedToday = 0;
    let addedWeek = 0;
    let publishedWeek = 0;
    let latestVideo: VideoItem | null = null;
    let latestMs = -1;
    let nextUpVideo: VideoItem | null = null;
    let nextUpMs = Infinity;

    const nowMs = Date.now();
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const todayStartMs = dayStart.getTime();
    const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;

    const platformCounts: Record<string, number> = {};
    for (const net of activeNetworks) {
      platformCounts[net.id] = 0;
    }

    for (const v of personalVideos) {
      const isPub = v.status === 'published';
      if (isPub) published += 1;
      else unpublished += 1;

      const bytes = v.fileSize && Number.isFinite(v.fileSize) && v.fileSize > 0 ? v.fileSize : 0;
      const dur = v.durationSec && Number.isFinite(v.durationSec) && v.durationSec > 0 ? v.durationSec : 0;
      totalBytes += bytes;
      totalDurationSec += dur;
      if (!isPub) {
        queueBytes += bytes;
        queueDurationSec += dur;
      }

      const createdMs = new Date(v.addedAt).getTime();
      if (Number.isFinite(createdMs)) {
        if (createdMs >= todayStartMs) addedToday += 1;
        if (createdMs >= weekAgoMs) addedWeek += 1;
        if (createdMs > latestMs) {
          latestMs = createdMs;
          latestVideo = v;
        }
        if (!isPub && createdMs < nextUpMs) {
          nextUpMs = createdMs;
          nextUpVideo = v;
        }
      }

      if (v.publishedAt) {
        const pubMs = new Date(v.publishedAt).getTime();
        if (Number.isFinite(pubMs) && pubMs >= weekAgoMs) {
          publishedWeek += 1;
        }
      }

      const pubMap = getPublishedPlatforms(v);
      for (const net of activeNetworks) {
        if (pubMap[net.id]) {
          platformCounts[net.id] = (platformCounts[net.id] ?? 0) + 1;
        }
      }
    }

    let topPlatformLabel = '';
    let topPlatformCount = 0;
    const summaryParts: string[] = [];
    for (const net of activeNetworks) {
      const cnt = platformCounts[net.id] ?? 0;
      summaryParts.push(`${net.shortLabel}: ${cnt}`);
      if (cnt > topPlatformCount) {
        topPlatformCount = cnt;
        topPlatformLabel = net.label;
      }
    }
    const platformsSummary = summaryParts.join(' · ').slice(0, 140);

    const ownerGroupsCount = groupRefs.filter((r) => r.role === 'owner').length;
    const latestStatusLabel = latestVideo
      ? latestVideo.status === 'published'
        ? 'Выложено'
        : 'В очереди'
      : '';

    return {
      totalVideos: personalVideos.length,
      publishedVideos: published,
      unpublishedVideos: unpublished,
      archivedVideos: publishedHistory.length,
      addedTodayCount: addedToday,
      addedWeekCount: addedWeek,
      publishedWeekCount: publishedWeek,
      recentOpenedCount: recentOpened.length,
      groupsCount: groupRefs.length,
      ownerGroupsCount,
      invitesCount: incomingInvites.length,
      totalSizeLabel: totalBytes > 0 ? formatFileSize(totalBytes) : '0 КБ',
      totalDurationLabel: totalDurationSec > 0 ? formatDuration(totalDurationSec) : '0:00',
      queueSizeLabel: queueBytes > 0 ? formatFileSize(queueBytes) : '0 КБ',
      queueDurationLabel: queueDurationSec > 0 ? formatDuration(queueDurationSec) : '0:00',
      topPlatformLabel,
      topPlatformCount,
      platformsSummary,
      latestTitle: latestVideo?.title ?? '',
      latestStatusLabel,
      nextUpTitle: nextUpVideo?.title ?? '',
    };
  }, [
    personalVideos,
    publishedHistory.length,
    recentOpened.length,
    activeNetworks,
    groupRefs,
    incomingInvites.length,
  ]);

  // Load owner's private KWGT widget feed config when authenticated
  useEffect(() => {
    if (!user || !authReady || !profileReady) {
      setKwgtConfig(null);
      setKwgtError(null);
      setKwgtLoading(false);
      lastPushedKwgtSigRef.current = '';
      return;
    }
    let cancelled = false;
    setKwgtLoading(true);
    loadMyWidgetConfig(user.uid)
      .then((cfg) => {
        if (cancelled) return;
        setKwgtConfig(cfg);
        setKwgtError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setKwgtError('Не удалось загрузить настройки ссылки.');
        }
      })
      .finally(() => {
        if (!cancelled) setKwgtLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authReady, profileReady]);

  // Push debounced summary-only updates whenever personal hub stats change
  useEffect(() => {
    if (
      !user ||
      !authReady ||
      !profileReady ||
      !isCloudActive ||
      !cloudSynced ||
      !kwgtConfig ||
      kwgtBusy
    ) {
      return;
    }
    const sig = `${kwgtConfig.token}|${serializeWidgetSnapshot(kwgtSnapshot, kwgtConfig.includeLatestTitle)}`;
    if (sig === lastPushedKwgtSigRef.current) return;

    const timer = window.setTimeout(() => {
      lastPushedKwgtSigRef.current = sig;
      updateWidgetFeedSnapshot(user.uid, kwgtConfig.token, kwgtSnapshot, kwgtConfig.includeLatestTitle).catch(
        () => {
          lastPushedKwgtSigRef.current = '';
        },
      );
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [user, authReady, profileReady, isCloudActive, cloudSynced, kwgtConfig, kwgtSnapshot, kwgtBusy]);

  const handleKwgtEnable = useCallback(async () => {
    if (!user || !authReady || !profileReady) return;
    setKwgtBusy(true);
    setKwgtError(null);
    try {
      const cfg = await createOrRotateWidgetFeed(user.uid, kwgtConfig?.token ?? null, kwgtSnapshot, false);
      setKwgtConfig(cfg);
      lastPushedKwgtSigRef.current = `${cfg.token}|${serializeWidgetSnapshot(kwgtSnapshot, cfg.includeLatestTitle)}`;
      showToast('Ссылка для KWGT создана.', 'success');
    } catch {
      setKwgtError('Не удалось создать ссылку. Попробуйте ещё раз.');
    } finally {
      setKwgtBusy(false);
    }
  }, [user, authReady, profileReady, kwgtConfig, kwgtSnapshot, showToast]);

  const handleKwgtRotate = useCallback(async () => {
    if (!user || !authReady || !profileReady || !kwgtConfig) return;
    setKwgtBusy(true);
    setKwgtError(null);
    try {
      const cfg = await createOrRotateWidgetFeed(
        user.uid,
        kwgtConfig.token,
        kwgtSnapshot,
        kwgtConfig.includeLatestTitle,
      );
      setKwgtConfig(cfg);
      lastPushedKwgtSigRef.current = `${cfg.token}|${serializeWidgetSnapshot(kwgtSnapshot, cfg.includeLatestTitle)}`;
      showToast('Ссылка обновлена. Старый адрес больше не работает.', 'success');
    } catch {
      setKwgtError('Не удалось обновить ссылку.');
    } finally {
      setKwgtBusy(false);
    }
  }, [user, authReady, profileReady, kwgtConfig, kwgtSnapshot, showToast]);

  const handleKwgtDisable = useCallback(async () => {
    if (!user || !authReady || !profileReady || !kwgtConfig) return;
    setKwgtBusy(true);
    setKwgtError(null);
    try {
      await disableWidgetFeed(user.uid, kwgtConfig.token);
      setKwgtConfig(null);
      lastPushedKwgtSigRef.current = '';
      showToast('Ссылка для KWGT отключена.', 'info');
    } catch {
      setKwgtError('Не удалось отключить ссылку.');
    } finally {
      setKwgtBusy(false);
    }
  }, [user, authReady, profileReady, kwgtConfig, showToast]);

  const handleKwgtToggleTitle = useCallback(
    async (include: boolean) => {
      if (!user || !authReady || !profileReady || !kwgtConfig) return;
      setKwgtBusy(true);
      setKwgtError(null);
      try {
        await updateWidgetFeedTitlePref(user.uid, kwgtConfig.token, include, kwgtSnapshot);
        setKwgtConfig((cur) => (cur ? { ...cur, includeLatestTitle: include } : cur));
        lastPushedKwgtSigRef.current = `${kwgtConfig.token}|${serializeWidgetSnapshot(kwgtSnapshot, include)}`;
      } catch {
        setKwgtError('Не удалось сохранить настройку приватности.');
      } finally {
        setKwgtBusy(false);
      }
    },
    [user, authReady, profileReady, kwgtConfig, kwgtSnapshot],
  );

  const visibleNavTabs = useMemo(() => {
    const ordered = customization.tabOrder
      .map((id) => NAV_TABS.find((t) => t.id === id))
      .filter((t): t is (typeof NAV_TABS)[number] => Boolean(t));
    const filtered = ordered.filter(
      (t) => !customization.hiddenTabs.includes(t.id) && !(isGroupMode && t.id === 'history'),
    );
    return filtered.length > 0 ? filtered : [NAV_TABS[0]];
  }, [customization.tabOrder, customization.hiddenTabs, isGroupMode]);

  useEffect(() => {
    if (!visibleNavTabs.some((t) => t.id === activeTab)) {
      setActiveTab(visibleNavTabs[0].id);
    }
  }, [visibleNavTabs, activeTab]);

  const publishFilterOptions = useMemo(() => {
    const opts: { id: PublishFilter; label: string }[] = [
      { id: 'all', label: 'Все статусы' },
      { id: 'none', label: 'Не выложено нигде' },
    ];
    if (activeNetworks.length > 1) {
      opts.push({ id: 'all_done', label: `Во всех (${activeNetworks.length})` });
      opts.push({ id: 'partial', label: 'Частично выложено' });
    }
    for (const net of activeNetworks) {
      opts.push({ id: `yes:${net.id}`, label: `Есть в ${net.label}` });
      opts.push({ id: `no:${net.id}`, label: `Нет в ${net.label}` });
    }
    return opts;
  }, [activeNetworks]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedHistory.filter((item) => {
      if (!matchesPublishFilter(item.publishedPlatforms, publishFilter, activeNetworks)) {
        return false;
      }
      if (q) {
        const haystack = [item.title, item.fileName ?? '', item.videoUrl ?? '']
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [publishedHistory, searchQuery, publishFilter, activeNetworks]);

  const filteredRecentOpened = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentOpened;
    return recentOpened.filter((item) => {
      const haystack = [item.title, item.groupName ?? (item.groupId ? 'группа' : 'личный хаб')]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [recentOpened, searchQuery]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = videos.filter((video) => {
      const map = getPublishedPlatforms(video);
      const anyDone = isPublishedAnywhere(map);
      if (activeTab === 'unpublished' && anyDone) return false;
      if (activeTab === 'published' && !anyDone) return false;
      if (!matchesPublishFilter(map, publishFilter, activeNetworks)) return false;
      if (q) {
        const haystack = [
          video.title,
          video.caption,
          getNetworkLabel(activeNetworks, video.platform),
          ...video.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortBy === 'title_asc') {
        return a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' });
      }
      if (sortBy === 'title_desc') {
        return b.title.localeCompare(a.title, 'ru', { sensitivity: 'base' });
      }
      if (sortBy === 'duration_desc') {
        const ad = typeof a.durationSec === 'number' && a.durationSec > 0 ? a.durationSec : -1;
        const bd = typeof b.durationSec === 'number' && b.durationSec > 0 ? b.durationSec : -1;
        return bd - ad;
      }
      if (sortBy === 'duration_asc') {
        const ad =
          typeof a.durationSec === 'number' && a.durationSec > 0
            ? a.durationSec
            : Number.POSITIVE_INFINITY;
        const bd =
          typeof b.durationSec === 'number' && b.durationSec > 0
            ? b.durationSec
            : Number.POSITIVE_INFINITY;
        return ad - bd;
      }
      if (sortBy === 'status_desc' || sortBy === 'status_asc') {
        const am = getPublishedPlatforms(a);
        const bm = getPublishedPlatforms(b);
        const diff =
          getPublishedCount(bm, activeNetworkIds) - getPublishedCount(am, activeNetworkIds);
        if (diff !== 0) return sortBy === 'status_desc' ? diff : -diff;
        return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime();
      }
      // date_desc
      if (activeTab === 'published') {
        const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : new Date(a.addedAt).getTime();
        const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : new Date(b.addedAt).getTime();
        return bTime - aTime;
      }
      return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
    });
  }, [videos, activeTab, publishFilter, searchQuery, sortBy, activeNetworks, activeNetworkIds]);

  const VIDEO_BATCH_SIZE = 24;
  const [visibleVideoLimit, setVisibleVideoLimit] = useState(VIDEO_BATCH_SIZE);
  const loadMoreVideosRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleVideoLimit(VIDEO_BATCH_SIZE);
  }, [activeTab, publishFilter, searchQuery, sortBy, activeGroupId, viewMode]);

  const renderedVideos = useMemo(
    () => filteredVideos.slice(0, visibleVideoLimit),
    [filteredVideos, visibleVideoLimit],
  );
  const hasMoreRenderedVideos = visibleVideoLimit < filteredVideos.length;

  useEffect(() => {
    if (!hasMoreRenderedVideos) return;
    const node = loadMoreVideosRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleVideoLimit((prev) =>
            Math.min(filteredVideos.length, prev + VIDEO_BATCH_SIZE),
          );
        }
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMoreRenderedVideos, filteredVideos.length]);

  const handleSelectTab = (tabId: HubTab) => {
    setActiveTab(tabId);
    if (tabId === 'oldest') {
      setSortBy('date_asc');
    } else if (tabId === 'recent') {
      setSortBy('date_desc');
    }
    if ((tabId === 'history' || tabId === 'views') && selectionMode) {
      setSelectionMode(false);
      setSelectedIds([]);
    }
  };

  const unpublishedPoolCount = useMemo(
    () =>
      videos.filter((v) => {
        const m = getPublishedPlatforms(v);
        if (activeNetworks.length === 0) return !isPublishedAnywhere(m);
        return activeNetworks.some((n) => !m[n.id]);
      }).length,
    [videos, activeNetworks],
  );

  const handlePickRandomUnpublished = async () => {
    const completelyUnpublished = videos.filter((v) => {
      const m = getPublishedPlatforms(v);
      return !isPublishedAnywhere(m);
    });
    const partiallyUnpublished = videos.filter((v) => {
      const m = getPublishedPlatforms(v);
      return activeNetworks.some((n) => !m[n.id]);
    });

    const basePool = completelyUnpublished.length > 0 ? completelyUnpublished : partiallyUnpublished;
    if (basePool.length === 0) {
      showToast('Все видео уже выложены во все выбранные соцсети.');
      return;
    }

    let pool = basePool;
    let missingAllLocal = false;

    if (!isGroupMode) {
      const storedKeys = await getStoredVideoBlobKeys().catch(() => null);
      if (storedKeys) {
        const isPlayablePersonal = (v: VideoItem) =>
          v.sourceType === 'url' || (v.chunkCount ?? 0) > 0 || storedKeys.has(v.id);
        const playable = basePool.filter(isPlayablePersonal);
        if (playable.length > 0) {
          pool = playable;
        } else {
          // Try the partially unpublished list too if completely unpublished are all missing locally
          const playablePartial = partiallyUnpublished.filter(isPlayablePersonal);
          if (playablePartial.length > 0) {
            pool = playablePartial;
          } else {
            missingAllLocal = true;
          }
        }
      }
    }

    const candidates =
      pool.length > 1 && playingVideoId ? pool.filter((v) => v.id !== playingVideoId) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setPlayingVideoId(pick.id);
    if (missingAllLocal) {
      showToast('Файлы не выложенных клипов не найдены на этом устройстве.');
      return;
    }
    showToast(
      completelyUnpublished.length > 0 && pool.some((v) => !isPublishedAnywhere(getPublishedPlatforms(v)))
        ? `Случайный не выложенный клип: «${pick.title}»`
        : `Случайный недовыложенный клип: «${pick.title}»`,
    );
  };

  const handleOpenAdd = () => {
    if (isGroupMode) {
      if (!activeGroupKey) {
        showToast('Сначала расшифруйте группу паролем.');
        return;
      }
      if (!canUploadVideos) {
        showToast('Создатель группы не выдал право на добавление видео.');
        return;
      }
      setEditingVideo(null);
      setIsFormOpen(true);
      return;
    }
    if (!canEdit) {
      setOwnerModal({ open: true, mode: 'unlock' });
      return;
    }
    setEditingVideo(null);
    setIsFormOpen(true);
  };

  const handleSavedGroupVideo = async (
    saved: VideoItem,
    isEdit: boolean,
    fileBlob: Blob | null,
    onProgress?: (pct: number) => void,
  ) => {
    if (!activeGroupId || !activeGroupKey || !user) {
      throw new Error('Группа заблокирована или нет авторизации.');
    }
    const uploaderName =
      myHandleProfile?.handle || user.displayName || user.email?.split('@')[0] || 'Участник';
    if (isEdit) {
      await trackServerSync(
        updateEncryptedGroupVideoMeta({
          groupId: activeGroupId,
          key: activeGroupKey,
          uid: user.uid,
          item: saved,
          uploaderName: saved.uploaderName || uploaderName,
          replacementBlob: fileBlob,
          oldChunkCount: saved.chunkCount ?? 0,
          cacheLocally: canDownloadVideos,
          onProgress,
        }),
      );
      showToast('Изменения в группе сохранены.');
    } else {
      void notifyGroupUploadStarted({
        groupId: activeGroupId,
        groupName: activeGroupHeader?.name || 'Группа',
        fromUid: user.uid,
        fromName: uploaderName,
        videoTitle: saved.title,
        videoCount: 1,
        source: 'group',
        knownMemberUids: activeGroupMembers
          .filter((m) => !m.isBlocked)
          .map((m) => m.uid),
      });
      await trackServerSync(
        (async () => {
          updateSyncProgress('Загрузка в группу', {
            current: 1,
            total: 1,
            percent: 0,
            itemTitle: saved.title,
          });
          await uploadEncryptedGroupVideo({
            groupId: activeGroupId,
            key: activeGroupKey,
            uid: user.uid,
            uploaderName,
            item: saved,
            fileBlob,
            cacheLocally: canDownloadVideos,
            onProgress: (pct) => {
              onProgress?.(pct);
              updateSyncProgress('Загрузка в группу', {
                current: 1,
                total: 1,
                percent: pct,
                itemTitle: saved.title,
              });
            },
          });
        })(),
      );
      showToast('Видео зашифровано и добавлено в группу.');
    }
  };

  const handleSavedGroupBatch = async (
    entries: Array<{ video: VideoItem; file: Blob }>,
    onFileProgress?: (index: number, pct: number) => void,
  ) => {
    if (!activeGroupId || !activeGroupKey || !user) {
      throw new Error('Группа заблокирована или нет авторизации.');
    }
    const uploaderName =
      myHandleProfile?.handle || user.displayName || user.email?.split('@')[0] || 'Участник';
    if (entries.length > 0) {
      void notifyGroupUploadStarted({
        groupId: activeGroupId,
        groupName: activeGroupHeader?.name || 'Группа',
        fromUid: user.uid,
        fromName: uploaderName,
        videoTitle: entries[0].video.title,
        videoCount: entries.length,
        source: 'group',
        knownMemberUids: activeGroupMembers
          .filter((m) => !m.isBlocked)
          .map((m) => m.uid),
      });
    }
    await trackServerSync(
      (async () => {
        for (let i = 0; i < entries.length; i++) {
          const { video, file } = entries[i];
          updateSyncProgress('Загрузка видео в группу', {
            current: i + 1,
            total: entries.length,
            percent: Math.round((i / entries.length) * 100),
            itemTitle: video.title,
          });
          await uploadEncryptedGroupVideo({
            groupId: activeGroupId,
            key: activeGroupKey,
            uid: user.uid,
            uploaderName,
            item: video,
            fileBlob: file,
            cacheLocally: canDownloadVideos,
            onProgress: (pct) => {
              onFileProgress?.(i, pct);
              updateSyncProgress('Загрузка видео в группу', {
                current: i + 1,
                total: entries.length,
                percent: Math.round(((i + pct / 100) / entries.length) * 100),
                itemTitle: video.title,
              });
            },
          });
        }
      })(),
    );
    showToast(`Зашифровано и добавлено в группу: ${entries.length}.`);
  };

  const handleUnlockActiveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupHeader) return;
    const now = Date.now();
    if (groupUnlockLockedUntil > now) {
      setGroupUnlockError(
        `Слишком много неверных попыток. Подождите ${Math.ceil((groupUnlockLockedUntil - now) / 1000)} сек.`,
      );
      return;
    }
    setUnlockingGroup(true);
    setGroupUnlockError(null);
    try {
      const key = await unlockEncryptedGroup(activeGroupHeader, groupUnlockPassword);
      if (!key) {
        const nextAttempts = groupUnlockAttempts + 1;
        setGroupUnlockAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
          setGroupUnlockLockedUntil(Date.now() + delayMs);
          setGroupUnlockError(`Неверный пароль группы. Повторите через ${Math.ceil(delayMs / 1000)} сек.`);
        } else {
          setGroupUnlockError('Неверный пароль группы.');
        }
        triggerFeedback('error');
        return;
      }
      setGroupUnlockAttempts(0);
      setGroupUnlockLockedUntil(0);
      setGroupKeys((prev) => ({ ...prev, [activeGroupHeader.id]: key }));
      setGroupUnlockPassword('');
      showToast(`Группа «${activeGroupHeader.name}» расшифрована.`, 'success');
    } finally {
      setUnlockingGroup(false);
    }
  };

  const handleLockGroup = (groupId: string) => {
    setGroupKeys((prev) => {
      const copy = { ...prev };
      delete copy[groupId];
      return copy;
    });
    clearThumbMemoryCache(`group_${groupId}_`);
    void purgeGroupVideoCaches(groupId).catch(() => {});
    if (activeGroupId === groupId) {
      setPlayingVideoId(null);
      setPublishingVideoId(null);
      setSelectionMode(false);
      setSelectedIds([]);
      setGroupUnlockPassword('');
      setGroupUnlockError(null);
      setGroupUnlockAttempts(0);
      setGroupUnlockLockedUntil(0);
    }
    showToast('Ключ шифрования очищен, группа заблокирована.');
  };

  const handleSavedVideo = (saved: VideoItem, isEdit: boolean, fileBlob?: Blob | null) => {
    setLocalVideos((prev) =>
      isEdit ? prev.map((v) => (v.id === saved.id ? saved : v)) : [saved, ...prev],
    );
    if (!isEdit && saved.thumbnailDataUrl) {
      void saveVideoThumbnail(saved.id, saved.thumbnailDataUrl).catch(() => {});
    }
    if (fileBlob) {
      setStoredPersonalBlobKeys((prev) => {
        const next = new Set(prev ?? []);
        next.add(saved.id);
        return next;
      });
    }

    if (isCloudActive && user) {
      const uid = user.uid;
      const op = isEdit ? updateCloudVideo(uid, saved) : createCloudVideo(uid, saved);
      void (async () => {
        try {
          await trackServerSync(op);
        } catch {
          showToast('Не удалось сохранить изменения в облако.');
          return;
        }

        if (saved.sourceType === 'file' && fileBlob) {
          if (fileBlob.size > PERSONAL_MAX_FILE_BYTES) {
            showToast('Файл больше 100 МБ — сохранён только на этом устройстве.');
            return;
          }
          try {
            const uploadTag = `personal_upload_${saved.id}`;
            let lastOsBucket = -1;
            if (!isEdit) {
              void showSystemNotification({
                title: 'Синхронизация видео с сервером (0%)',
                body: `Загрузка «${saved.title}» из личного хаба...`,
                tag: uploadTag,
              });
            }
            await trackServerSync(
              (async () => {
                updateSyncProgress('Синхронизация с сервером', {
                  current: 1,
                  total: 1,
                  percent: 0,
                  itemTitle: saved.title,
                });
                await uploadPersonalVideoChunks({
                  uid,
                  videoId: saved.id,
                  fileBlob,
                  oldChunkCount: isEdit ? saved.chunkCount ?? 0 : 0,
                  onProgress: (pct) => {
                    updateSyncProgress('Синхронизация с сервером', {
                      current: 1,
                      total: 1,
                      percent: pct,
                      itemTitle: saved.title,
                    });
                    const bucket = Math.floor(pct / 25);
                    if (bucket > lastOsBucket && pct > 0 && pct < 100) {
                      lastOsBucket = bucket;
                      void showSystemNotification({
                        title: `Синхронизация видео (${pct}%)`,
                        body: `«${saved.title}» загружается на сервер...`,
                        tag: uploadTag,
                        silent: true,
                      });
                    }
                  },
                });
              })(),
              { successMessage: 'Видео синхронизировано с сервером' },
            );
            void showSystemNotification({
              title: 'Видео загружено на сервер',
              body: `«${saved.title}» теперь доступно на всех ваших устройствах.`,
              tag: uploadTag,
              silent: true,
            });
            showToast('Файл видео загружен в облако — доступен на всех устройствах.');
          } catch {
            void showSystemNotification({
              title: 'Ошибка синхронизации видео',
              body: `Не удалось загрузить «${saved.title}» на сервер.`,
              tag: `personal_upload_${saved.id}`,
            });
            showToast('Метаданные сохранены, но файл не удалось загрузить в облако.');
          }
        }
      })();
    }

    showToast(isEdit ? 'Изменения сохранены.' : 'Видео добавлено в хаб.', 'success');
  };

  const handleSavedVideosBatch = (
    items: VideoItem[],
    fileBlobs?: Array<{ id: string; file: Blob }>,
  ) => {
    if (items.length === 0) return;
    setLocalVideos((prev) => [...items.slice().reverse(), ...prev]);
    for (const item of items) {
      if (item.thumbnailDataUrl) {
        void saveVideoThumbnail(item.id, item.thumbnailDataUrl).catch(() => {});
      }
    }
    if (fileBlobs && fileBlobs.length > 0) {
      setStoredPersonalBlobKeys((prev) => {
        const next = new Set(prev ?? []);
        for (const entry of fileBlobs) next.add(entry.id);
        return next;
      });
    }

    if (isCloudActive && user) {
      const uid = user.uid;
      void (async () => {
        try {
          await trackServerSync(createCloudVideosBatch(uid, items));
        } catch {
          showToast('Не удалось сохранить часть видео в облако.');
          return;
        }

        if (fileBlobs && fileBlobs.length > 0) {
          const itemTitleMap = new Map(items.map((item) => [item.id, item.title]));
          const batchTag = `personal_batch_${items[0]?.id || 'upload'}`;
          let lastOsBucket = -1;
          void showSystemNotification({
            title: `Синхронизация ${fileBlobs.length} видео (0%)`,
            body: 'Начата загрузка локальных видео на сервер.',
            tag: batchTag,
          });
          let uploaded = 0;
          let oversized = 0;
          let failed = 0;
          await trackServerSync(
            (async () => {
              for (let i = 0; i < fileBlobs.length; i++) {
                const entry = fileBlobs[i];
                const title = itemTitleMap.get(entry.id) || `Видео ${i + 1}`;
                const basePct = Math.round((i / fileBlobs.length) * 100);
                updateSyncProgress('Синхронизация локальных видео', {
                  current: i + 1,
                  total: fileBlobs.length,
                  percent: basePct,
                  itemTitle: title,
                });

                if (entry.file.size > PERSONAL_MAX_FILE_BYTES) {
                  oversized += 1;
                  continue;
                }
                try {
                  await uploadPersonalVideoChunks({
                    uid,
                    videoId: entry.id,
                    fileBlob: entry.file,
                    onProgress: (pct) => {
                      const overallPct = Math.round(
                        ((i + pct / 100) / fileBlobs.length) * 100,
                      );
                      updateSyncProgress('Синхронизация локальных видео', {
                        current: i + 1,
                        total: fileBlobs.length,
                        percent: overallPct,
                        itemTitle: title,
                      });
                      const bucket = Math.floor(overallPct / 20);
                      if (bucket > lastOsBucket && overallPct > 0 && overallPct < 100) {
                        lastOsBucket = bucket;
                        void showSystemNotification({
                          title: `Синхронизация ${i + 1}/${fileBlobs.length} (${overallPct}%)`,
                          body: `Загружается «${title}»...`,
                          tag: batchTag,
                          silent: true,
                        });
                      }
                    },
                  });
                  uploaded += 1;
                } catch {
                  failed += 1;
                }
              }
            })(),
            {
              successMessage: () =>
                uploaded > 0
                  ? `Синхронизировано видео: ${uploaded}`
                  : 'Синхронизация завершена',
            },
          );
          void showSystemNotification({
            title: 'Синхронизация видео завершена',
            body:
              failed > 0
                ? `Загружено: ${uploaded}, ошибок: ${failed}.`
                : `Загружено на сервер: ${uploaded} из ${fileBlobs.length}.`,
            tag: batchTag,
            silent: true,
          });
          if (uploaded > 0 || oversized > 0 || failed > 0) {
            const parts: string[] = [];
            if (uploaded > 0) parts.push(`загружено в облако: ${uploaded}`);
            if (oversized > 0) parts.push(`>100 МБ (локально): ${oversized}`);
            if (failed > 0) parts.push(`ошибок: ${failed}`);
            showToast(`Файлы: ${parts.join(', ')}.`);
          }
        }
      })();
    }

    showToast(`Добавлено видео: ${items.length}.`, 'success');
  };

  const handleSyncLocalFilesToCloud = async () => {
    if (!isCloudActive || !user || isSyncingFiles || localUnsyncedFileVideos.length === 0) return;
    const uid = user.uid;
    const queue = [...localUnsyncedFileVideos];
    const syncTag = 'kadr_local_sync_progress';
    setIsSyncingFiles(true);
    setFileSyncProgress({ current: 0, total: queue.length, percent: 0 });

    let uploaded = 0;
    let oversized = 0;
    let missing = 0;
    let failed = 0;
    let lastOsBucket = -1;

    void showSystemNotification({
      title: `Синхронизация локальных видео (0%)`,
      body: `Подготовка к загрузке ${queue.length} видео на сервер...`,
      tag: syncTag,
    });

    try {
      await trackServerSync(
        (async () => {
          for (let i = 0; i < queue.length; i++) {
            const video = queue[i];
            const startPct = Math.round((i / queue.length) * 100);
            setFileSyncProgress({ current: i + 1, total: queue.length, percent: startPct });
            updateSyncProgress('Синхронизация локальных видео', {
              current: i + 1,
              total: queue.length,
              percent: startPct,
              itemTitle: video.title,
            });

            const blob = await getVideoBlob(video.id).catch(() => null);
            if (!blob) {
              missing += 1;
              continue;
            }
            if (blob.size > PERSONAL_MAX_FILE_BYTES) {
              oversized += 1;
              continue;
            }
            try {
              await uploadPersonalVideoChunks({
                uid,
                videoId: video.id,
                fileBlob: blob,
                oldChunkCount: video.chunkCount ?? 0,
                onProgress: (pct) => {
                  const overallPct = Math.round(((i + pct / 100) / queue.length) * 100);
                  setFileSyncProgress({
                    current: i + 1,
                    total: queue.length,
                    percent: overallPct,
                  });
                  updateSyncProgress('Синхронизация локальных видео', {
                    current: i + 1,
                    total: queue.length,
                    percent: overallPct,
                    itemTitle: video.title,
                  });
                  const bucket = Math.floor(overallPct / 20);
                  if (bucket > lastOsBucket && overallPct > 0 && overallPct < 100) {
                    lastOsBucket = bucket;
                    void showSystemNotification({
                      title: `Синхронизация ${i + 1}/${queue.length} (${overallPct}%)`,
                      body: `Загружается «${video.title}»...`,
                      tag: syncTag,
                      silent: true,
                    });
                  }
                },
              });
              uploaded += 1;
            } catch {
              failed += 1;
            }
          }
        })(),
        {
          successMessage: () =>
            uploaded > 0
              ? `Синхронизировано с сервером: ${uploaded}`
              : 'Синхронизация завершена',
        },
      );
    } finally {
      setIsSyncingFiles(false);
      setFileSyncProgress(null);
    }

    const parts: string[] = [`загружено: ${uploaded}`];
    if (oversized > 0) parts.push(`>100 МБ: ${oversized}`);
    if (missing > 0) parts.push(`не найдено: ${missing}`);
    if (failed > 0) parts.push(`ошибок: ${failed}`);
    const summaryText = parts.join(', ');

    void showSystemNotification({
      title: failed > 0 ? 'Синхронизация завершена с ошибками' : 'Синхронизация с сервером завершена',
      body: `Локальные видео — ${summaryText}.`,
      tag: syncTag,
      silent: true,
    });
    showToast(`Синхронизация файлов — ${summaryText}.`);
  };

  const handleMigrateLocalVideos = async () => {
    if (!isCloudActive || !user || unmigratedLocalVideos.length === 0) return;
    setIsMigrating(true);
    const total = unmigratedLocalVideos.length;
    try {
      await trackServerSync(
        (async () => {
          updateSyncProgress('Перенос локальных видео', {
            current: 1,
            total,
            percent: 40,
            itemTitle: unmigratedLocalVideos[0]?.title,
          });
          await createCloudVideosBatch(user.uid, unmigratedLocalVideos);
          updateSyncProgress('Перенос локальных видео', {
            current: total,
            total,
            percent: 100,
          });
        })(),
        { successMessage: `Перенесено в облако: ${total}` },
      );
      showToast(`Перенесено в облако: ${total}.`);
    } catch {
      showToast('Не удалось перенести локальные видео.');
    } finally {
      setIsMigrating(false);
    }
  };

  const handleSetAllPlatforms = (videoId: string, isPublished: boolean) => {
    if (!canMarkVideos) return;
    const target = videos.find((v) => v.id === videoId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    const currentMap = getPublishedPlatforms(target);
    const nextMap: PlatformPublishMap = { ...currentMap };
    for (const net of activeNetworks) {
      nextMap[net.id] = isPublished ? currentMap[net.id] ?? nowIso : null;
    }
    if (!isPublished) {
      for (const key of Object.keys(nextMap)) {
        nextMap[key] = null;
      }
    }
    const { status, publishedAt } = deriveStatusFromPlatforms(nextMap);

    if (isGroupMode && activeGroupId && activeGroupKey && user) {
      trackServerSync(
        updateEncryptedGroupVideoStatus({
          groupId: activeGroupId,
          key: activeGroupKey,
          uid: user.uid,
          videoId,
          status,
          publishedAt,
          publishedPlatforms: nextMap,
        }),
      ).catch(() => showToast('Не удалось обновить статус в группе.'));
      return;
    }

    setLocalVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              status,
              publishedAt,
              publishedPlatforms: nextMap,
            }
          : v,
      ),
    );

    if (isCloudActive && user) {
      trackServerSync(
        updateCloudVideoStatus(user.uid, videoId, status, publishedAt, nextMap),
      ).catch(() => showToast('Не удалось обновить статус в облаке.'));
    }
  };

  const handleSetPlatformPublished = (
    videoId: string,
    platform: VideoPlatform,
    isPublished: boolean,
  ) => {
    if (!canMarkVideos) return;
    const target = videos.find((v) => v.id === videoId);
    if (!target) return;

    if (isGroupMode && activeGroupId && activeGroupKey && user) {
      const nextState = deriveUpdatedGroupPublishState(target, platform, isPublished);
      trackServerSync(
        updateEncryptedGroupVideoStatus({
          groupId: activeGroupId,
          key: activeGroupKey,
          uid: user.uid,
          videoId,
          ...nextState,
        }),
      ).catch(() => showToast('Не удалось обновить статус в группе.'));
      return;
    }

    const currentMap = getPublishedPlatforms(target);
    const nextMap: PlatformPublishMap = {
      ...currentMap,
      [platform]: isPublished ? currentMap[platform] ?? new Date().toISOString() : null,
    };
    const { status, publishedAt } = deriveStatusFromPlatforms(nextMap);

    setLocalVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              status,
              publishedAt,
              publishedPlatforms: nextMap,
              platform: isPublished ? platform : v.platform,
            }
          : v,
      ),
    );

    if (isCloudActive && user) {
      trackServerSync(
        updateCloudVideoStatus(
          user.uid,
          videoId,
          status,
          publishedAt,
          nextMap,
          isPublished ? platform : undefined,
        ),
      ).catch(() => showToast('Не удалось обновить статус в облаке.'));
    }
  };

  const handleTogglePlatform = (video: VideoItem, platform: VideoPlatform) => {
    if (!canMarkVideos) return;
    const currentMap = getPublishedPlatforms(video);
    const nextPublished = !currentMap[platform];
    const netLabel = getNetworkLabel(activeNetworks, platform);
    handleSetPlatformPublished(video.id, platform, nextPublished);
    triggerFeedback('toggle');
    showToast(
      nextPublished
        ? `Отмечено: выложено в ${netLabel}.`
        : `Снята отметка для ${netLabel}.`,
    );
  };

  const togglePlatformRef = useRef(handleTogglePlatform);
  togglePlatformRef.current = handleTogglePlatform;
  const stableTogglePlatform = useCallback(
    (video: VideoItem, platform: VideoPlatform) => {
      togglePlatformRef.current(video, platform);
    },
    [],
  );

  const handlePlayVideo = useCallback((v: VideoItem) => {
    setPlayingVideoId(v.id);
  }, []);

  const handlePublishVideo = useCallback((v: VideoItem) => {
    setPublishingVideoId(v.id);
  }, []);

  const handleEditVideo = useCallback((v: VideoItem) => {
    setEditingVideo(v);
    setIsFormOpen(true);
  }, []);

  const handleDeleteVideo = useCallback((v: VideoItem) => {
    setDeleteTarget(v);
  }, []);

  const handleTransferToGroup = useCallback((v: VideoItem) => {
    setTransferTargets([v]);
  }, []);

  const handleTransferVideosToGroup = async (params: {
    groupId: string;
    groupName: string;
    key: CryptoKey;
    canDownload: boolean;
    videos: VideoItem[];
    removeFromPersonal: boolean;
    onProgress: (info: { current: number; total: number; title: string; pct: number }) => void;
  }): Promise<{ transferredIds: string[]; skippedCount: number }> => {
    if (!user) {
      throw new Error('Для переноса в группу войдите в аккаунт.');
    }

    const {
      groupId,
      groupName,
      key,
      canDownload,
      videos: sourceVideos,
      removeFromPersonal,
      onProgress,
    } = params;

    const uploaderName =
      myHandleProfile?.handle || user.displayName || user.email?.split('@')[0] || 'Участник';
    const transferredIds: string[] = [];
    let skippedCount = 0;

    if (sourceVideos.length > 0) {
      void notifyGroupUploadStarted({
        groupId,
        groupName,
        fromUid: user.uid,
        fromName: uploaderName,
        videoTitle: sourceVideos[0].title,
        videoCount: sourceVideos.length,
        source: 'personal_hub',
      });
    }

    await trackServerSync(
      (async () => {
        for (let i = 0; i < sourceVideos.length; i++) {
          const video = sourceVideos[i];
          let fileBlob: Blob | null = null;
          let downloadedFromCloud = false;

          if (video.sourceType === 'file') {
            fileBlob = await getVideoBlob(video.id).catch(() => null);
            if (!fileBlob && (video.chunkCount ?? 0) > 0 && user) {
              downloadedFromCloud = true;
              fileBlob = await downloadPersonalVideoBlob({
                uid: user.uid,
                videoId: video.id,
                mimeType: video.mimeType,
                expectedChunkCount: video.chunkCount,
                onProgress: (dlPct) => {
                  const mapped = Math.round(dlPct * 0.45);
                  onProgress({
                    current: i + 1,
                    total: sourceVideos.length,
                    title: `${video.title} (из облака)`,
                    pct: mapped,
                  });
                  updateSyncProgress('Загрузка из облака для переноса', {
                    current: i + 1,
                    total: sourceVideos.length,
                    percent: Math.round(((i + mapped / 100) / sourceVideos.length) * 100),
                    itemTitle: video.title,
                  });
                },
              }).catch(() => null);
            }
            if (!fileBlob || fileBlob.size > GROUP_MAX_FILE_BYTES) {
              skippedCount += 1;
              continue;
            }
          }

          let thumbnailDataUrl = video.thumbnailDataUrl;
          if (!thumbnailDataUrl) {
            const storedThumb = await getVideoThumbnail(video.id).catch(() => null);
            if (storedThumb?.dataUrl) {
              thumbnailDataUrl = storedThumb.dataUrl;
            }
          }

          const newItem: VideoItem = {
            id: generateId(),
            title: video.title,
            caption: video.caption,
            sourceType: video.sourceType,
            videoUrl: video.videoUrl,
            fileName: video.fileName,
            fileSize: fileBlob?.size ?? video.fileSize,
            mimeType: fileBlob?.type || video.mimeType,
            durationSec: video.durationSec,
            contentHash: video.contentHash,
            thumbnailDataUrl,
            platform: video.platform,
            tags: video.tags,
            status: video.status,
            addedAt: video.addedAt,
            publishedAt: video.publishedAt,
            publishedPlatforms: video.publishedPlatforms,
          };

          const reportTransferProgress = (rawPct: number) => {
            const pct = downloadedFromCloud ? 45 + Math.round(rawPct * 0.55) : rawPct;
            onProgress({
              current: i + 1,
              total: sourceVideos.length,
              title: video.title,
              pct,
            });
            updateSyncProgress('Перенос видео в группу', {
              current: i + 1,
              total: sourceVideos.length,
              percent: Math.round(((i + pct / 100) / sourceVideos.length) * 100),
              itemTitle: video.title,
            });
          };

          reportTransferProgress(0);

          try {
            await uploadEncryptedGroupVideo({
              groupId,
              key,
              item: newItem,
              uid: user.uid,
              uploaderName,
              fileBlob,
              cacheLocally: canDownload,
              onProgress: reportTransferProgress,
            });

            transferredIds.push(video.id);

            if (removeFromPersonal) {
              setLocalVideos((prev) => prev.filter((item) => item.id !== video.id));
              await deleteCloudVideo(user.uid, video.id, video.chunkCount ?? 0).catch(() => {});
              if (video.sourceType === 'file') {
                await deleteVideoBlob(video.id).catch(() => {});
                setStoredPersonalBlobKeys((prev) => {
                  if (!prev || !prev.has(video.id)) return prev;
                  const next = new Set(prev);
                  next.delete(video.id);
                  return next;
                });
              }
            }
          } catch {
            skippedCount += 1;
          }
        }
      })(),
    );

    if (transferredIds.length > 0) {
      const movedSet = new Set(transferredIds);
      if (removeFromPersonal) {
        if (playingVideoId && movedSet.has(playingVideoId)) setPlayingVideoId(null);
        if (publishingVideoId && movedSet.has(publishingVideoId)) setPublishingVideoId(null);
        if (deleteTarget && movedSet.has(deleteTarget.id)) setDeleteTarget(null);
      }
      if (selectionMode && selectedIds.some((id) => movedSet.has(id))) {
        setSelectionMode(false);
        setSelectedIds([]);
      }

      const actionLabel = removeFromPersonal ? 'Перенесено' : 'Скопировано';
      const skipSuffix = skippedCount > 0 ? `, пропущено: ${skippedCount}` : '';
      showToast(`${actionLabel} в «${groupName}»: ${transferredIds.length}${skipSuffix}.`, 'success');
    }

    return { transferredIds, skippedCount };
  };

  const handleToggleSelectVideo = useCallback((video: VideoItem) => {
    setSelectedIds((prev) =>
      prev.includes(video.id) ? prev.filter((id) => id !== video.id) : [...prev, video.id],
    );
  }, []);

  const handleExitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const handleSelectAllFiltered = () => {
    const allFilteredIds = filteredVideos.map((v) => v.id);
    const everySelected =
      allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedIds.includes(id));
    if (everySelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allFilteredIds);
    }
  };

  const handleBatchSetPlatforms = (target: string) => {
    if (!canMarkVideos || selectedIds.length === 0) return;

    const idSet = new Set(selectedIds);
    const targets = videos.filter((v) => idSet.has(v.id));
    if (targets.length === 0) return;

    const nowIso = new Date().toISOString();
    const updateMap = new Map<
      string,
      {
        status: 'draft' | 'published';
        publishedAt: string | null;
        publishedPlatforms: PlatformPublishMap;
        platform?: VideoPlatform;
      }
    >();

    for (const video of targets) {
      const current = getPublishedPlatforms(video);
      const nextMap: PlatformPublishMap = { ...current };
      if (target === 'clear') {
        for (const key of Object.keys(nextMap)) {
          nextMap[key] = null;
        }
      } else if (target === 'all') {
        for (const net of activeNetworks) {
          nextMap[net.id] = current[net.id] ?? nowIso;
        }
      } else {
        nextMap[target] = current[target] ?? nowIso;
      }
      const derived = deriveStatusFromPlatforms(nextMap);
      updateMap.set(video.id, {
        status: derived.status,
        publishedAt: derived.publishedAt,
        publishedPlatforms: nextMap,
        platform: target !== 'clear' && target !== 'all' ? target : undefined,
      });
    }

    if (isGroupMode && activeGroupId && activeGroupKey && user) {
      const groupUpdates = Array.from(updateMap.entries()).map(([videoId, patch]) => ({
        videoId,
        status: patch.status,
        publishedAt: patch.publishedAt,
        publishedPlatforms: patch.publishedPlatforms,
      }));
      trackServerSync(
        updateEncryptedGroupVideosStatusBatch({
          groupId: activeGroupId,
          key: activeGroupKey,
          uid: user.uid,
          updates: groupUpdates,
        }),
      ).catch(() => showToast('Не удалось обновить часть видео в группе.'));
    } else {
      setLocalVideos((prev) =>
        prev.map((v) => {
          const patch = updateMap.get(v.id);
          if (!patch) return v;
          return {
            ...v,
            status: patch.status,
            publishedAt: patch.publishedAt,
            publishedPlatforms: patch.publishedPlatforms,
            platform: patch.platform ?? v.platform,
          };
        }),
      );

      if (isCloudActive && user) {
        const cloudUpdates = Array.from(updateMap.entries()).map(([videoId, patch]) => ({
          videoId,
          ...patch,
        }));
        trackServerSync(updateCloudVideosStatusBatch(user.uid, cloudUpdates)).catch(() =>
          showToast('Не удалось обновить часть видео в облаке.'),
        );
      }
    }

    const count = targets.length;
    setSelectionMode(false);
    setSelectedIds([]);

    if (target === 'clear') {
      showToast(`Сняты отметки публикации: ${count} видео.`, 'success');
    } else if (target === 'all') {
      showToast(`Отмечено во всех соцсетях: ${count} видео.`, 'success');
    } else {
      showToast(`Отмечено в ${getNetworkLabel(activeNetworks, target)}: ${count} видео.`, 'success');
    }
  };

  const handleReorderNetworks = (next: SocialNetwork[]) => {
    const updated = { ...settings, socialNetworks: next };
    setSettings(updated);
    if (isCloudActive && user) {
      trackServerSync(saveCloudSettings(user.uid, updated)).catch(() => {
        // Saved locally even if offline
      });
    }
  };

  const handleDeleteConfirmed = async (video: VideoItem) => {
    if (!canDeleteVideos) {
      showToast('Нет прав на удаление видео.');
      setDeleteTarget(null);
      return;
    }

    if (isGroupMode && activeGroupId) {
      if (playingVideoId === video.id) setPlayingVideoId(null);
      if (publishingVideoId === video.id) setPublishingVideoId(null);
      if (deleteTarget?.id === video.id) setDeleteTarget(null);
      try {
        await trackServerSync(deleteGroupVideo(activeGroupId, video.id, video.chunkCount ?? 0));
        triggerFeedback('delete');
        showToast('Видео удалено из группы.');
      } catch {
        showToast('Не удалось удалить видео из группы.');
      }
      return;
    }

    const map = getPublishedPlatforms(video);
    const wasPublished = isPublishedAnywhere(map) || video.status === 'published';

    if (wasPublished) {
      const nowIso = new Date().toISOString();
      const firstDate = Object.values(map).find((v): v is string => Boolean(v));
      const publishedAt = video.publishedAt ?? firstDate ?? video.addedAt ?? nowIso;

      // Avoid storing duplicate archive records for the exact same file/URL
      const normUrl = normalizeUrlForMatch(video.videoUrl);
      const alreadyArchived = publishedHistory.some((h) => {
        if (video.contentHash && h.contentHash && video.contentHash === h.contentHash) return true;
        if (video.sourceType === 'url' && h.sourceType === 'url' && normUrl) {
          return normalizeUrlForMatch(h.videoUrl) === normUrl;
        }
        if (
          video.sourceType === 'file' &&
          h.sourceType === 'file' &&
          video.fileName &&
          h.fileName &&
          video.fileSize &&
          h.fileSize &&
          video.fileSize === h.fileSize &&
          video.fileName.trim().toLowerCase() === h.fileName.trim().toLowerCase()
        ) {
          return true;
        }
        return false;
      });

      if (!alreadyArchived) {
        const historyEntry: PublishedHistoryItem = {
          id: generateId(),
          title: video.title,
          sourceType: video.sourceType,
          videoUrl: video.videoUrl,
          fileName: video.fileName,
          fileSize: video.fileSize,
          durationSec: video.durationSec,
          contentHash: video.contentHash,
          publishedPlatforms: map,
          publishedAt,
          deletedAt: nowIso,
        };
        setLocalHistory((prev) => [historyEntry, ...prev]);
        if (isCloudActive && user) {
          trackServerSync(addPublishedHistoryEntry(user.uid, historyEntry)).catch(() =>
            showToast('Не удалось сохранить запись в облачную историю.'),
          );
        }
      }
    }

    setLocalVideos((prev) => prev.filter((v) => v.id !== video.id));
    if (playingVideoId === video.id) setPlayingVideoId(null);
    if (publishingVideoId === video.id) setPublishingVideoId(null);
    if (deleteTarget?.id === video.id) setDeleteTarget(null);

    if (isCloudActive && user) {
      trackServerSync(deleteCloudVideo(user.uid, video.id, video.chunkCount ?? 0)).catch(() =>
        showToast('Не удалось удалить видео из облака.'),
      );
    }

    if (video.sourceType === 'file') {
      try {
        await deleteVideoBlob(video.id);
      } catch {
        // Ignore cleanup errors for missing local blobs
      }
      setStoredPersonalBlobKeys((prev) => {
        if (!prev || !prev.has(video.id)) return prev;
        const next = new Set(prev);
        next.delete(video.id);
        return next;
      });
    }
    triggerFeedback('delete');
    showToast(
      wasPublished
        ? 'Видео удалено и сохранено в «Истории» выложенных.'
        : 'Видео удалено из хаба.',
    );
  };

  const handleRemoveHistoryEntry = (entry: PublishedHistoryItem) => {
    if (!canEdit) return;
    setLocalHistory((prev) => prev.filter((h) => h.id !== entry.id));
    if (isCloudActive && user) {
      trackServerSync(deletePublishedHistoryEntry(user.uid, entry.id)).catch(() =>
        showToast('Не удалось удалить запись из облачной истории.'),
      );
    }
    showToast('Запись удалена из истории выложенных.');
  };

  const removeHistoryRef = useRef(handleRemoveHistoryEntry);
  removeHistoryRef.current = handleRemoveHistoryEntry;
  const stableRemoveHistoryEntry = useCallback((entry: PublishedHistoryItem) => {
    removeHistoryRef.current(entry);
  }, []);

  const handleOpenRecentEntry = (entry: RecentOpenedVideo) => {
    const currentGid = isGroupMode ? activeGroupId : null;
    if (entry.groupId === currentGid) {
      if (videos.some((v) => v.id === entry.videoId)) {
        setPlayingVideoId(entry.videoId);
      } else {
        showToast('Это видео больше не найдено в текущем списке.');
      }
      return;
    }

    if (entry.groupId && !groupRefs.some((r) => r.groupId === entry.groupId)) {
      showToast('У вас больше нет доступа к этой группе.');
      return;
    }

    setPendingOpenVideo({ videoId: entry.videoId, groupId: entry.groupId });
    setActiveGroupId(entry.groupId);
    if (entry.groupId && !groupKeys[entry.groupId]) {
      showToast(
        entry.groupName
          ? `Введите пароль группы «${entry.groupName}», чтобы открыть видео.`
          : 'Введите пароль группы, чтобы открыть видео.',
      );
    }
  };

  const handleRemoveRecentEntry = (entryId: string) => {
    setRecentOpened((prev) => {
      const next = prev.filter((item) => item.id !== entryId);
      saveRecentOpenedVideos(recentStorageUid, next);
      return next;
    });
  };

  const handleClearRecentOpened = () => {
    setRecentOpened([]);
    saveRecentOpenedVideos(recentStorageUid, []);
    showToast('История открытых видео очищена.');
  };

  const handleLockToggleClick = () => {
    if (settings.locked) {
      setOwnerModal({ open: true, mode: 'unlock' });
    } else if (settings.ownerPinHash) {
      setSettings((prev) => ({ ...prev, locked: true }));
      showToast('Хаб переведён в режим просмотра.');
    } else {
      setOwnerModal({ open: true, mode: 'settings' });
    }
  };

  const clearTourHighlight = useCallback(() => {
    if (tourHighlightTimerRef.current !== null) {
      window.clearTimeout(tourHighlightTimerRef.current);
      tourHighlightTimerRef.current = null;
    }
    if (tourHighlightedElRef.current) {
      tourHighlightedElRef.current.classList.remove('kadr-tour-highlight');
      tourHighlightedElRef.current = null;
    }
  }, []);

  const highlightTourTarget = useCallback(
    (targetName: string) => {
      clearTourHighlight();
      window.requestAnimationFrame(() => {
        const candidates = Array.from(
          document.querySelectorAll<HTMLElement>(`[data-tour-target="${targetName}"]`),
        );
        const target =
          candidates.find((el) => el.offsetParent !== null || el.getClientRects().length > 0) ??
          candidates[0] ??
          null;
        if (!target) return;
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('kadr-tour-highlight');
        tourHighlightedElRef.current = target;
        tourHighlightTimerRef.current = window.setTimeout(() => {
          target.classList.remove('kadr-tour-highlight');
          if (tourHighlightedElRef.current === target) {
            tourHighlightedElRef.current = null;
          }
          tourHighlightTimerRef.current = null;
        }, 4200);
      });
    },
    [clearTourHighlight],
  );

  const closeTutorialTriggeredModals = useCallback(() => {
    setIsFormOpen(false);
    setEditingVideo(null);
    setPlayingVideoId(null);
    setPublishingVideoId(null);
    setIsGroupsModalOpen(false);
    setIsNotificationsOpen(false);
    setIsNotifPromptOpen(false);
    setIsCustomizationOpen(false);
    setOwnerModal((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const handleStartTutorial = useCallback(
    (startStep = 0) => {
      clearTourHighlight();
      closeTutorialTriggeredModals();
      const clamped = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, startStep));
      setTutorialStepIndex(clamped);
      setTutorialMinimized(false);
      setTutorialOpen(true);
    },
    [clearTourHighlight, closeTutorialTriggeredModals],
  );

  const handleStopTutorial = useCallback(
    (completed = false) => {
      clearTourHighlight();
      setTutorialOpen(false);
      setTutorialMinimized(false);
      if (completed) {
        setTutorialResumeStep(null);
        saveTutorialResumeStep(null);
        showToast('Обучение завершено! Его всегда можно открыть снова в Настройках.', 'success');
      } else {
        const resume = tutorialStepIndex > 0 ? tutorialStepIndex : null;
        setTutorialResumeStep(resume);
        saveTutorialResumeStep(resume);
        showToast('Обучение остановлено. Можно продолжить в любое время из Настроек.');
      }
    },
    [clearTourHighlight, showToast, tutorialStepIndex],
  );

  const handleTutorialSetMinimized = useCallback(
    (minimized: boolean) => {
      if (!minimized) {
        clearTourHighlight();
        closeTutorialTriggeredModals();
      }
      setTutorialMinimized(minimized);
    },
    [clearTourHighlight, closeTutorialTriggeredModals],
  );

  const handleTutorialAction = useCallback(
    (action: TutorialAspectAction, stepIdx: number) => {
      setTutorialStepIndex(stepIdx);
      setTutorialMinimized(true);

      switch (action) {
        case 'focus_tabs':
          highlightTourTarget('tabs');
          break;
        case 'tab_unpublished':
          handleSelectTab('unpublished');
          highlightTourTarget('tabs');
          break;
        case 'tab_all':
          handleSelectTab('all');
          highlightTourTarget('tabs');
          break;
        case 'tab_views':
          handleSelectTab('views');
          highlightTourTarget('content');
          break;
        case 'tab_history':
          handleSelectTab('history');
          highlightTourTarget('content');
          break;
        case 'open_add_video':
          if (isGroupMode && !canUploadVideos) {
            setIsGroupsModalOpen(true);
            showToast('В текущей группе нет прав на загрузку — открыты параметры групп.');
          } else if (!isGroupMode && !canEdit) {
            setOwnerModal({ open: true, mode: 'unlock' });
            showToast('Введите PIN-код автора, чтобы добавлять видео.');
          } else {
            handleOpenAdd();
          }
          break;
        case 'focus_filters':
          if (activeTab === 'views') {
            handleSelectTab('all');
          }
          highlightTourTarget('toolbar');
          break;
        case 'focus_random_batch':
          if (activeTab === 'views' || activeTab === 'history') {
            handleSelectTab('unpublished');
          }
          highlightTourTarget(videos.length > 0 ? 'random-batch' : 'toolbar');
          break;
        case 'open_first_video':
          if (videos.length > 0) {
            setPlayingVideoId(videos[0].id);
          } else {
            highlightTourTarget('add-btn');
            showToast('В списке пока нет видео — нажмите «Добавить», чтобы создать первую карточку.');
          }
          break;
        case 'open_groups':
          setIsGroupsModalOpen(true);
          break;
        case 'open_notifications':
          if (user) {
            setIsNotificationsOpen(true);
          } else {
            setIsNotifPromptOpen(true);
          }
          break;
        case 'open_styles':
          setIsCustomizationOpen(true);
          break;
        case 'open_settings':
          setOwnerModal({ open: true, mode: 'settings' });
          break;
      }
    },
    [
      activeTab,
      canEdit,
      canUploadVideos,
      handleOpenAdd,
      handleSelectTab,
      highlightTourTarget,
      isGroupMode,
      showToast,
      user,
      videos,
    ],
  );

  useEffect(() => clearTourHighlight, [clearTourHighlight]);

  const currentTabInfo = NAV_TABS.find((t) => t.id === activeTab) ?? NAV_TABS[0];
  const hasFilters = searchQuery.trim().length > 0 || publishFilter !== 'all';

  const renderBlock = (blockId: LayoutBlockId) => {
    if (blockId !== 'content' && customization.hiddenBlocks.includes(blockId)) {
      return null;
    }

    if (blockId === 'summary') {
      return (
        <div
          key="summary"
          className="kadr-divider mt-6 flex flex-col gap-5 border-b pb-6 first:mt-0 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
              {currentTabInfo.fullTitle}
            </h1>
            <p className="kadr-muted-text mt-1 text-sm text-[#64748B] dark:text-slate-400">
              {activeTab === 'unpublished' && 'Очередь роликов, готовых к публикации в ваши соцсети.'}
              {activeTab === 'published' && 'Уже опубликованные ролики с датой выхода и быстрым снятием отметки.'}
              {activeTab === 'recent' && 'Все ролики от новых к более ранним по дате добавления.'}
              {activeTab === 'oldest' && 'Ролики, которые дольше всего ждут в вашем хабе.'}
              {activeTab === 'all' && 'Полная библиотека добавленных видео с датами и статусами.'}
              {activeTab === 'views' &&
                `Последние открытые видео (${recentOpened.length}) — нажмите на карточку, чтобы сразу открыть снова.`}
              {activeTab === 'history' &&
                `База выложенных и удалённых видео (${publishedHistory.length}) — защищает от повторной загрузки.`}
            </p>
          </div>

          <div className="kadr-divider grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:items-center sm:divide-x">
            <div className="sm:pr-6">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Всего</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="sm:px-6">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Не выложено</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-[#B45309] tabular-nums dark:text-amber-400">
                {stats.unpublished}
              </p>
            </div>
            <div className="sm:px-6">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Выложено</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-[#15803D] tabular-nums dark:text-emerald-400">
                {stats.published}
              </p>
            </div>
            <div className="sm:pl-6">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Последняя публикация</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums">
                {stats.latestPublishedAt ? formatDateRu(stats.latestPublishedAt) : '—'}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (blockId === 'network_tabs') {
      return (
        <div key="network_tabs" className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setPublishFilter('all')}
            className={`inline-flex h-8 shrink-0 items-center rounded-md border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              publishFilter === 'all'
                ? 'kadr-accent-pill border-[#1D4ED8] bg-[#1D4ED8] text-white'
                : 'kadr-surface-control border-[#E4E7EC] bg-white text-[#475569] hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Все сети
          </button>
          {activeNetworks.map((net) => {
            const filterKey = `yes:${net.id}`;
            const isActive = publishFilter === filterKey;
            const count = networkPublishedCounts[net.id] ?? 0;
            return (
              <button
                key={net.id}
                type="button"
                onClick={() => setPublishFilter(isActive ? 'all' : filterKey)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'kadr-accent-pill border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'kadr-surface-control border-[#E4E7EC] bg-white text-[#475569] hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span>{net.label}</span>
                <span className={`font-mono text-[11px] tabular-nums ${isActive ? 'opacity-85' : 'text-[#94A3B8] dark:text-slate-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOwnerModal({ open: true, mode: 'settings' })}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-dashed border-[#CBD5E1] px-2.5 text-xs font-medium text-[#64748B] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:border-slate-700 dark:text-slate-400 dark:hover:border-blue-500 dark:hover:text-blue-400 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Соцсети
          </button>
        </div>
      );
    }

    if (blockId === 'toolbar') {
      return (
        <div
          key="toolbar"
          data-tour-target="toolbar"
          className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8] dark:text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по названию, тексту или тегам..."
                aria-label="Поиск видео"
                className="kadr-surface-control h-10 w-full rounded-md border border-[#E4E7EC] bg-white pr-3 pl-9 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:border-slate-800 dark:bg-slate-900 dark:placeholder:text-slate-500"
              />
            </div>

            {activeTab !== 'views' && (
              <select
                value={publishFilter}
                onChange={(e) => setPublishFilter(e.target.value)}
                aria-label="Фильтр по соцсетям"
                className="kadr-surface-control h-10 rounded-md border border-[#E4E7EC] bg-white px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:border-slate-800 dark:bg-slate-900 sm:w-48"
              >
                {publishFilterOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            {activeTab !== 'history' && activeTab !== 'views' && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Сортировка видео"
                className="kadr-surface-control h-10 rounded-md border border-[#E4E7EC] bg-white px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:border-slate-800 dark:bg-slate-900 sm:w-52"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div data-tour-target="random-batch" className="flex flex-wrap items-center gap-2">
            {activeTab !== 'history' && activeTab !== 'views' && (
              <div
                role="group"
                aria-label="Способ показа видео"
                className="kadr-surface-control inline-flex h-10 items-center rounded-md border border-[#E4E7EC] bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
              >
                {VIEW_MODE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = viewMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setViewMode(opt.id)}
                      aria-label={opt.label}
                      title={opt.label}
                      aria-pressed={active}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded transition-colors ${
                        active
                          ? 'kadr-segmented-active font-semibold'
                          : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            )}

            {videos.length > 0 && (
              <button
                type="button"
                onClick={handlePickRandomUnpublished}
                disabled={unpublishedPoolCount === 0}
                title={
                  unpublishedPoolCount > 0
                    ? 'Открыть случайный не выложенный клип'
                    : 'Все видео уже выложены во все выбранные соцсети'
                }
                className="kadr-surface-control inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-semibold transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 whitespace-nowrap shrink-0"
              >
                <Shuffle className="kadr-accent-text h-4 w-4" />
                Случайный
              </button>
            )}

            {canManageBatchSelection && activeTab !== 'history' && activeTab !== 'views' && filteredVideos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (selectionMode) {
                    handleExitSelectionMode();
                  } else {
                    setSelectionMode(true);
                  }
                }}
                aria-pressed={selectionMode}
                className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectionMode
                    ? 'kadr-accent-pill border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'kadr-surface-control border-[#E4E7EC] bg-white hover:opacity-90 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <CheckSquare className="h-4 w-4" />
                {selectionMode ? 'Готово' : 'Выбрать'}
              </button>
            )}
            </div>

            <PWAInstallButton variant="toolbar" />

            <button
              type="button"
              data-tour-target="styles-btn"
              onClick={() => setIsCustomizationOpen(true)}
              className="kadr-surface-control inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium transition-colors hover:opacity-90 dark:border-slate-800 dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Palette className="kadr-accent-text h-4 w-4" />
              Стили
            </button>

            <button
              type="button"
              data-tour-target="settings-btn"
              onClick={() => setOwnerModal({ open: true, mode: 'settings' })}
              className="kadr-surface-control inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium transition-colors hover:opacity-90 dark:border-slate-800 dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Settings className="h-4 w-4 text-[#64748B] dark:text-slate-400" />
              Настройки
            </button>

            {settings.ownerPinHash && (
              <button
                type="button"
                onClick={handleLockToggleClick}
                aria-label={settings.locked ? 'Разблокировать доступ автора' : 'Заблокировать доступ'}
                title={settings.locked ? 'Войти как автор' : 'Перевести в режим просмотра'}
                className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  settings.locked
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60'
                    : 'kadr-surface-control border-[#E4E7EC] bg-white hover:opacity-90 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {settings.locked ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Закрыто
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Заблокировать
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  const renderContentSection = () => (
    <section
      key="content"
      data-tour-target="content"
      className="mt-6"
      aria-label={currentTabInfo.fullTitle}
    >
      {activeTab === 'views' ? (
        <RecentOpenedList
          items={filteredRecentOpened}
          hasSearchFilter={searchQuery.trim().length > 0}
          currentGroupId={isGroupMode ? activeGroupId : null}
          currentVideos={videos}
          onOpen={handleOpenRecentEntry}
          onRemove={handleRemoveRecentEntry}
          onClearAll={handleClearRecentOpened}
          onResetSearch={() => setSearchQuery('')}
        />
      ) : activeTab === 'history' ? (
        <PublishedHistoryList
          items={filteredHistory}
          networks={activeNetworks}
          canEdit={canEdit}
          onRemove={stableRemoveHistoryEntry}
        />
      ) : filteredVideos.length === 0 ? (
        <div className="kadr-card flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
          <div className="kadr-badge-muted flex h-12 w-12 items-center justify-center rounded-full">
            <Film className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold">
            {videos.length === 0
              ? 'В хабе пока нет видео'
              : hasFilters
                ? 'По вашему запросу ничего не найдено'
                : activeTab === 'unpublished'
                  ? 'Все видео уже выложены'
                  : activeTab === 'published'
                    ? 'Выложенных видео пока нет'
                    : 'Список пуст'}
          </h2>
          <p className="kadr-muted-text mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400">
            {videos.length === 0
              ? 'Загрузите файл с устройства или добавьте ссылку на ролик — хаб сохранит дату добавления, текст поста и поможет выложить его в ваши соцсети.'
              : hasFilters
                ? 'Попробуйте изменить поисковый запрос или выбрать другую площадку.'
                : activeTab === 'unpublished'
                  ? 'Добавьте новый ролик или переключитесь во вкладку «Выложенные», чтобы управлять опубликованными видео.'
                  : 'Когда вы выложите ролик из хаба или отметите его вручную, он появится здесь с датой публикации.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPublishFilter('all');
                }}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Сбросить фильтры
              </button>
            )}
            {canUploadVideos && (!isGroupMode || activeGroupKey) && (activeTab !== 'published' || videos.length === 0) && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="kadr-btn-primary inline-flex h-10 items-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
              >
                <Plus className="h-4 w-4" />
                Добавить первое видео
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {renderedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  networks={activeNetworks}
                  viewMode="grid"
                  canEdit={canEditVideos}
                  canMarkStatus={canMarkVideos}
                  canEditMeta={canEditVideos}
                  canDeleteVideo={canDeleteVideos}
                  storageKey={storageKeyFor(video.id)}
                  selectionMode={selectionMode}
                  isSelected={selectedIdSet.has(video.id)}
                  onToggleSelect={handleToggleSelectVideo}
                  onPlay={handlePlayVideo}
                  onPublish={handlePublishVideo}
                  onTogglePlatform={stableTogglePlatform}
                  onEdit={handleEditVideo}
                  onDelete={handleDeleteVideo}
                  onTransferToGroup={canOfferGroupTransfer ? handleTransferToGroup : undefined}
                />
              ))}
            </div>
          ) : viewMode === 'compact' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {renderedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  networks={activeNetworks}
                  viewMode="compact"
                  canEdit={canEditVideos}
                  canMarkStatus={canMarkVideos}
                  canEditMeta={canEditVideos}
                  canDeleteVideo={canDeleteVideos}
                  storageKey={storageKeyFor(video.id)}
                  selectionMode={selectionMode}
                  isSelected={selectedIdSet.has(video.id)}
                  onToggleSelect={handleToggleSelectVideo}
                  onPlay={handlePlayVideo}
                  onPublish={handlePublishVideo}
                  onTogglePlatform={stableTogglePlatform}
                  onEdit={handleEditVideo}
                  onDelete={handleDeleteVideo}
                />
              ))}
            </div>
          ) : viewMode === 'table' ? (
            <div className="kadr-card overflow-hidden rounded-[10px] border">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="kadr-table-head border-b text-[11px] font-semibold tracking-wide uppercase">
                      {selectionMode && <th className="w-10 py-2.5 pr-1 pl-3.5" aria-label="Выбор" />}
                      <th className="py-2.5 pr-3 pl-4">Видео</th>
                      {activeNetworks.map((net) => (
                        <th key={net.id} className="px-3 py-2.5 whitespace-nowrap">
                          {net.label}
                        </th>
                      ))}
                      <th className="px-3 py-2.5">Длина</th>
                      <th className="px-3 py-2.5">Размер</th>
                      <th className="px-3 py-2.5">Добавлено</th>
                      {(canMarkVideos || canEditVideos || canDeleteVideos || canOfferGroupTransfer) && (
                        <th className="py-2.5 pr-4 pl-2 text-right">Действия</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {renderedVideos.map((video) => (
                      <VideoTableRow
                        key={video.id}
                        video={video}
                        networks={activeNetworks}
                        canEdit={canEditVideos}
                        canMarkStatus={canMarkVideos}
                        canEditMeta={canEditVideos}
                        canDeleteVideo={canDeleteVideos}
                        storageKey={storageKeyFor(video.id)}
                        selectionMode={selectionMode}
                        isSelected={selectedIdSet.has(video.id)}
                        onToggleSelect={handleToggleSelectVideo}
                        onPlay={handlePlayVideo}
                        onPublish={handlePublishVideo}
                        onTogglePlatform={stableTogglePlatform}
                        onEdit={handleEditVideo}
                        onDelete={handleDeleteVideo}
                        onTransferToGroup={canOfferGroupTransfer ? handleTransferToGroup : undefined}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="kadr-card overflow-hidden rounded-[10px] border">
              {renderedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  networks={activeNetworks}
                  viewMode="list"
                  canEdit={canEditVideos}
                  canMarkStatus={canMarkVideos}
                  canEditMeta={canEditVideos}
                  canDeleteVideo={canDeleteVideos}
                  storageKey={storageKeyFor(video.id)}
                  selectionMode={selectionMode}
                  isSelected={selectedIdSet.has(video.id)}
                  onToggleSelect={handleToggleSelectVideo}
                  onPlay={handlePlayVideo}
                  onPublish={handlePublishVideo}
                  onTogglePlatform={stableTogglePlatform}
                  onEdit={handleEditVideo}
                  onDelete={handleDeleteVideo}
                  onTransferToGroup={canOfferGroupTransfer ? handleTransferToGroup : undefined}
                />
              ))}
            </div>
          )}
          {hasMoreRenderedVideos && (
            <div ref={loadMoreVideosRef} className="flex justify-center pt-5">
              <button
                type="button"
                onClick={() =>
                  setVisibleVideoLimit((prev) =>
                    Math.min(filteredVideos.length, prev + VIDEO_BATCH_SIZE),
                  )
                }
                className="kadr-control h-9 rounded-md border px-4 text-xs font-medium transition-colors"
              >
                Показать ещё ({filteredVideos.length - renderedVideos.length})
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );

  const activeStylePresetId = resolveActiveStylePreset(customization).presetId;
  const isCustomPhotoActive = Boolean(
    customization.customBackground?.enabled &&
      customization.customBackground?.hasPhoto &&
      customBgPhoto,
  );
  const isMarblePresetActive = !isCustomPhotoActive && activeStylePresetId === 'marble';
  const customPhotoScrimRgba = (() => {
    const opacity = ((customization.customBackground?.scrimOpacity ?? 28) / 100).toFixed(2);
    const isDarkPhoto = customization.customBackground?.palette
      ? customization.customBackground.palette.isDark
      : true;
    return isDarkPhoto ? `rgba(6, 10, 20, ${opacity})` : `rgba(248, 250, 252, ${opacity})`;
  })();

  const handleSaveCustomBgPhoto = (dataUrl: string | null) => {
    const ok = saveCustomBackgroundPhoto(dataUrl);
    if (!ok) {
      showToast('Не удалось сохранить фото: недостаточно места в памяти браузера.');
      return false;
    }
    setCustomBgPhoto(dataUrl);
    return true;
  };

  if (standaloneWidget) {
    return (
      <StandaloneWidgetView
        kind={standaloneWidget.kind}
        size={standaloneWidget.size}
        videos={videos}
        networks={activeNetworks}
        networkPublishedCounts={networkPublishedCounts}
        recentOpened={recentOpened}
        publishedHistory={isGroupMode ? [] : publishedHistory}
        groupRefs={groupRefs}
        groupKeys={groupKeys}
        incomingInvites={incomingInvites}
        isGroupMode={isGroupMode}
        isGroupLocked={isGroupLocked}
        activeGroupHeader={activeGroupHeader}
        activeGroupMembersCount={activeGroupMembers.length}
        isCloudActive={isCloudActive}
        onChangeWidget={(kind, size) => {
          setStandaloneWidget({ kind, size });
          try {
            window.history.replaceState(null, '', buildHomeWidgetUrl(kind, size));
          } catch {
            // Ignore history restrictions
          }
        }}
        onOpenApp={() => {
          setStandaloneWidget(null);
          try {
            window.history.replaceState(null, '', '/');
          } catch {
            // Ignore history restrictions
          }
        }}
      />
    );
  }

  return (
    <div className="kadr-shell relative min-h-screen transition-colors duration-200">
      {isCustomPhotoActive && customBgPhoto && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src={customBgPhoto}
            alt=""
            decoding="async"
            className="h-full w-full scale-105 object-cover transition-[filter] duration-200"
            style={{
              filter:
                (customization.customBackground?.photoBlur ?? 0) > 0
                  ? `blur(${customization.customBackground?.photoBlur}px)`
                  : undefined,
            }}
          />
          <div
            className="absolute inset-0 transition-colors duration-200"
            style={{ backgroundColor: customPhotoScrimRgba }}
          />
        </div>
      )}

      {isMarblePresetActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FAF9F7]"
        >
          <img
            src={WHITE_GOLD_MARBLE_BG_URL}
            alt=""
            decoding="async"
            className="h-full w-full object-cover"
            style={{ filter: 'saturate(1.2) contrast(1.03)' }}
          />
          <img
            src={WHITE_GOLD_MARBLE_BG_URL}
            alt=""
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover mix-blend-multiply opacity-80"
            style={{
              transform: 'rotate(90deg) scale(-1.12, 1.12)',
              filter: 'saturate(1.32) contrast(1.06) brightness(1.02)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          />
        </div>
      )}

      <LaunchSplash onPhaseChange={setSplashPhase} />

      {/* Strict 3-zone Top Bar */}
      <header
        className={`kadr-header sticky top-0 z-30 border-b ${
          splashPhase !== 'enter' && !introAnimDone ? 'kadr-launch-header' : ''
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => {
              if (isGroupMode) setActiveGroupId(null);
              handleSelectTab('unpublished');
            }}
            className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            Кадр
          </button>

          <nav
            aria-label="Разделы видео"
            data-tour-target="tabs"
            className="hidden items-center gap-4 overflow-x-auto md:flex lg:gap-6"
          >
            {visibleNavTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`relative py-2 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    isActive
                      ? 'font-semibold'
                      : 'font-medium opacity-70 hover:opacity-100'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="kadr-accent-indicator absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#1D4ED8]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {user && (
              <button
                type="button"
                data-tour-target="notifications-btn"
                onClick={() => setIsNotificationsOpen(true)}
                aria-label="Уведомления"
                className="kadr-surface-control relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#334155] transition-colors hover:opacity-90 shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <Bell className="h-4 w-4" />
                {notifications.some((n) => !n.read) && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white shadow-sm">
                    {notifications.filter((n) => !n.read).length > 99
                      ? '99+'
                      : notifications.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              data-tour-target="groups-btn"
              onClick={() => setIsGroupsModalOpen(true)}
              aria-label="Группы и совместный доступ"
              className={`relative inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isGroupMode
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] dark:border-blue-500/70 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'kadr-surface-control border-[#E4E7EC] bg-white text-[#334155] hover:opacity-90 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Users className="h-4 w-4" />
              <span className={isGroupMode ? 'max-w-[110px] truncate' : 'hidden sm:inline'}>
                {isGroupMode ? activeGroupHeader?.name || 'Группа' : 'Группы'}
              </span>
              {incomingInvites.length > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {incomingInvites.length}
                </span>
              )}
            </button>

            {isGroupMode ? (
              canUploadVideos && (
                <button
                  type="button"
                  data-tour-target="add-btn"
                  onClick={handleOpenAdd}
                  className="kadr-btn-primary inline-flex h-10 items-center gap-2 rounded-md bg-[#1D4ED8] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0 sm:px-4"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Добавить видео</span>
                  <span className="sm:hidden">Добавить</span>
                </button>
              )
            ) : canEdit ? (
              <button
                type="button"
                data-tour-target="add-btn"
                onClick={handleOpenAdd}
                className="kadr-btn-primary inline-flex h-10 items-center gap-2 rounded-md bg-[#1D4ED8] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0 sm:px-4"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Добавить видео</span>
                <span className="sm:hidden">Добавить</span>
              </button>
            ) : (
              <button
                type="button"
                data-tour-target="add-btn"
                onClick={() => setOwnerModal({ open: true, mode: 'unlock' })}
                className="kadr-surface-control inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Unlock className="h-4 w-4" />
                Вход автора
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        className={`relative z-10 mx-auto max-w-[1280px] px-4 pt-6 pb-20 sm:px-6 sm:pt-8 sm:pb-20 ${
          splashPhase !== 'enter' && !introAnimDone ? 'kadr-launch-main' : ''
        }`}
      >
        {/* Mobile tab strip */}
        <div
          data-tour-target="tabs"
          className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden"
        >
          {visibleNavTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'kadr-accent-pill bg-[#0F172A] text-white'
                    : 'kadr-surface-control border border-[#E4E7EC] bg-white text-[#475569] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    isActive ? 'opacity-85' : 'text-[#94A3B8] dark:text-slate-500'
                  }`}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status banners stay right at top before customizable blocks */}

        {authReady && !user && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            <span className="flex items-center gap-2">
              <Cloud className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
              Войдите через Google, чтобы сохранять и синхронизировать список видео в облаке Firebase.
            </span>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <LogIn className="h-3.5 w-3.5" />
              {signingIn ? 'Входим...' : 'Войти'}
            </button>
          </div>
        )}

        {authError && (
          <p className="mt-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#B91C1C] dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {authError}
          </p>
        )}

        {isCloudActive && !isGroupMode && unmigratedLocalVideos.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534] dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
            <span>
              На этом устройстве найдены локальные видео ({unmigratedLocalVideos.length}), которых ещё нет в облаке.
            </span>
            <button
              type="button"
              disabled={isMigrating}
              onClick={() => void handleMigrateLocalVideos()}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#15803D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60"
            >
              <Cloud className="h-3.5 w-3.5" />
              {isMigrating ? 'Переносим...' : 'Перенести в облако'}
            </button>
          </div>
        )}

        {isCloudActive && !isGroupMode && localUnsyncedFileVideos.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A] dark:border-blue-900/60 dark:bg-blue-950/35 dark:text-blue-200">
            <span>
              Локальные видео ({localUnsyncedFileVideos.length}) ещё не загружены в облако и не откроются на других устройствах или сайтах.
            </span>
            <button
              type="button"
              disabled={isSyncingFiles}
              onClick={() => void handleSyncLocalFilesToCloud()}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Cloud className="h-3.5 w-3.5" />
              {isSyncingFiles && fileSyncProgress
                ? `Загружаем ${fileSyncProgress.current}/${fileSyncProgress.total} · ${fileSyncProgress.percent}%`
                : 'Загрузить в облако'}
            </button>
          </div>
        )}

        {incomingInvites.length > 0 && !isGroupMode && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            <span className="flex items-center gap-2 font-medium">
              <Users className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
              Новые приглашения в зашифрованные группы: {incomingInvites.length}
            </span>
            <button
              type="button"
              onClick={() => setIsGroupsModalOpen(true)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Открыть приглашения
            </button>
          </div>
        )}

        {isGroupMode && (
          <div className="kadr-card mt-4 flex flex-col gap-3 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="kadr-accent-text inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Группа: {activeGroupHeader?.name || 'Загрузка...'}
              </span>
              {activeGroupHeader?.ownerId === user?.uid ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300">
                  <Crown className="h-3 w-3" />
                  Создатель
                </span>
              ) : (
                <span className="kadr-badge-muted inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium">
                  Участник
                </span>
              )}
              <span className="kadr-muted-text text-[#475569] dark:text-slate-400">
                Участников: {activeGroupMembers.length}
                {activeGroupKey ? ' · Расшифровано (AES-256)' : ' · Требуется пароль'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsGroupsModalOpen(true)}
                className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                <Users className="h-3.5 w-3.5" />
                Участники и права
              </button>
              {activeGroupKey && activeGroupId && (
                <button
                  type="button"
                  onClick={() => handleLockGroup(activeGroupId)}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Заблокировать
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveGroupId(null)}
                className="kadr-control inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                В личный хаб
              </button>
            </div>
          </div>
        )}

        {!isGroupMode && !canEdit && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <span>
              Режим просмотра: добавлять, публиковать и менять статус видео может только автор.
            </span>
            <button
              type="button"
              onClick={() => setOwnerModal({ open: true, mode: 'unlock' })}
              className="font-semibold text-[#92400E] underline underline-offset-2 hover:text-[#78350F] dark:text-amber-200 dark:hover:text-white"
            >
              Разблокировать
            </button>
          </div>
        )}

        {canManageBatchSelection && selectionMode && activeTab !== 'history' && activeTab !== 'views' && !isGroupLocked && (
          <div className="kadr-card sticky top-[72px] z-20 mt-4 flex flex-col gap-3 rounded-xl border px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="kadr-accent-text font-semibold">
                Выбрано: {selectedIds.length}
              </span>
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="kadr-control rounded-md border px-2.5 py-1 font-medium transition-colors"
              >
                {filteredVideos.length > 0 && filteredVideos.every((v) => selectedIds.includes(v.id))
                  ? 'Снять выбор'
                  : `Выбрать все (${filteredVideos.length})`}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeNetworks.map((net) => (
                <button
                  key={net.id}
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => handleBatchSetPlatforms(net.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#BBF7D0] bg-[#F0FDF4]/80 px-3 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#DCFCE7] disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80"
                >
                  В {net.label}
                </button>
              ))}
              {activeNetworks.length > 1 && (
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => handleBatchSetPlatforms('all')}
                  className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Во все ({activeNetworks.length})
                </button>
              )}
              {canOfferGroupTransfer && (
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => {
                    const idSet = new Set(selectedIds);
                    const picked = videos.filter((v) => idSet.has(v.id));
                    if (picked.length > 0) setTransferTargets(picked);
                  }}
                  title="Перенести выбранные видео в общую группу"
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FolderInput className="h-3.5 w-3.5" />
                  В группу
                </button>
              )}
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => handleBatchSetPlatforms('clear')}
                title="Снять отметки публикации у выбранных"
                className="kadr-control inline-flex h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Снять
              </button>
              <button
                type="button"
                onClick={handleExitSelectionMode}
                aria-label="Закрыть режим выбора"
                className="kadr-control inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {isGroupLocked ? (
          <div className="kadr-card mx-auto mt-8 max-w-md rounded-2xl border p-6">
            <div className="kadr-subsurface mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
              <KeyRound className="kadr-accent-text h-6 w-6" />
            </div>
            <h1 className="mt-4 text-center text-lg font-bold">
              Группа «{activeGroupHeader?.name || '...'}» зашифрована
            </h1>
            <p className="kadr-muted-text mt-1.5 text-center text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Введите сложный пароль группы — ключ шифрования вычисляется локально на вашем устройстве и никогда не передаётся на сервер.
            </p>
            <form onSubmit={handleUnlockActiveGroup} className="mt-5 space-y-3">
              <input
                type="password"
                value={groupUnlockPassword}
                onChange={(e) => setGroupUnlockPassword(e.target.value)}
                placeholder="Пароль группы..."
                autoComplete="off"
                className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-400"
              />
              {groupUnlockError && (
                <p className="rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/50 dark:text-red-300">
                  {groupUnlockError}
                </p>
              )}
              <button
                type="submit"
                disabled={unlockingGroup || !activeGroupHeader || !groupUnlockPassword}
                className="kadr-btn-primary h-10 w-full rounded-md bg-[#1D4ED8] text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {unlockingGroup ? 'Расшифровка...' : 'Расшифровать и открыть'}
              </button>
              <button
                type="button"
                onClick={() => setActiveGroupId(null)}
                className="kadr-control h-9 w-full rounded-md border text-xs font-medium transition-colors"
              >
                Вернуться в личный хаб
              </button>
            </form>
          </div>
        ) : (
          /* Customizable page block order */
          customization.blockOrder.map((blockId) =>
            blockId === 'content' ? renderContentSection() : renderBlock(blockId),
          )
        )}
      </main>

      <VideoFormModal
        isOpen={isFormOpen}
        editingVideo={editingVideo}
        networks={activeNetworks}
        existingVideos={videos}
        publishedHistory={isGroupMode ? [] : publishedHistory}
        isGroupMode={isGroupMode}
        onClose={() => {
          setIsFormOpen(false);
          setEditingVideo(null);
        }}
        onSaved={handleSavedVideo}
        onSavedBatch={handleSavedVideosBatch}
        onSavedGroupVideo={handleSavedGroupVideo}
        onSavedGroupBatch={handleSavedGroupBatch}
      />

      <VideoPlayerModal
        video={playingVideo}
        networks={activeNetworks}
        canEdit={canEditVideos}
        canMarkStatus={canMarkVideos}
        canEditMeta={canEditVideos}
        canDeleteVideo={canDeleteVideos}
        canDownload={canDownloadVideos}
        storageKey={playingVideo ? storageKeyFor(playingVideo.id) : undefined}
        ownerUid={isCloudActive && !isGroupMode ? user?.uid ?? null : null}
        groupId={isGroupMode ? activeGroupId : null}
        groupKey={isGroupMode ? activeGroupKey : null}
        onClose={() => setPlayingVideoId(null)}
        onPublish={(v) => setPublishingVideoId(v.id)}
        onTogglePlatform={handleTogglePlatform}
        onPickRandomUnpublished={unpublishedPoolCount > 1 ? handlePickRandomUnpublished : undefined}
        onEdit={(v) => {
          setEditingVideo(v);
          setIsFormOpen(true);
        }}
        onDelete={(v) => setDeleteTarget(v)}
        onTransferToGroup={canOfferGroupTransfer ? (v) => setTransferTargets([v]) : undefined}
      />

      <PublishModal
        video={publishingVideo}
        networks={activeNetworks}
        canDownload={canDownloadVideos}
        canDeleteVideo={canDeleteVideos}
        storageKey={publishingVideo ? storageKeyFor(publishingVideo.id) : undefined}
        onDownloadGroupBlob={
          isGroupMode && activeGroupId && activeGroupKey
            ? (video) =>
                downloadGroupVideoBlob({
                  groupId: activeGroupId,
                  videoId: video.id,
                  key: activeGroupKey,
                  mimeType: video.mimeType,
                  expectedChunkCount: video.chunkCount,
                  cacheLocally: canDownloadVideos,
                })
            : undefined
        }
        onClose={() => setPublishingVideoId(null)}
        onSetPlatformPublished={handleSetPlatformPublished}
        onSetAllPublished={handleSetAllPlatforms}
        onDeleteAfterPublish={handleDeleteConfirmed}
        onOpenSettings={() => setOwnerModal({ open: true, mode: 'settings' })}
      />

      <GroupsModal
        isOpen={isGroupsModalOpen}
        user={user}
        myProfile={myHandleProfile}
        groupRefs={groupRefs}
        activeGroupId={activeGroupId}
        activeGroupHeader={activeGroupHeader}
        activeGroupUnlocked={Boolean(activeGroupKey)}
        activeGroupMembers={activeGroupMembers}
        activeGroupVideos={activeGroupVideos}
        outgoingInvites={activeGroupInvites}
        incomingInvites={incomingInvites}
        myPermissions={myGroupPermissions}
        signingIn={signingIn}
        onSignIn={signInWithGoogle}
        onClose={() => setIsGroupsModalOpen(false)}
        onUpdateMyProfile={setMyHandleProfile}
        onSelectWorkspace={(gid) => {
          setActiveGroupId(gid);
        }}
        onUnlockSuccess={(gid, key) => {
          setGroupKeys((prev) => ({ ...prev, [gid]: key }));
        }}
        onLockGroup={handleLockGroup}
        onNotify={showToast}
      />

      <TransferToGroupModal
        isOpen={Boolean(transferTargets && transferTargets.length > 0)}
        videos={transferTargets ?? []}
        userUid={user?.uid ?? null}
        groupRefs={groupRefs}
        groupKeys={groupKeys}
        onClose={() => setTransferTargets(null)}
        onUnlockSuccess={(gid, key) => {
          setGroupKeys((prev) => ({ ...prev, [gid]: key }));
        }}
        onTransfer={handleTransferVideosToGroup}
      />

      <CustomizationModal
        isOpen={isCustomizationOpen}
        customization={customization}
        customBgPhoto={customBgPhoto}
        networks={activeNetworks}
        onClose={() => setIsCustomizationOpen(false)}
        onChangeCustomization={setCustomization}
        onSaveCustomBgPhoto={handleSaveCustomBgPhoto}
        onReorderNetworks={handleReorderNetworks}
      />

      <ConfirmDeleteModal
        video={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirmed}
      />

      <OwnerSettingsModal
        isOpen={ownerModal.open}
        mode={ownerModal.mode}
        settings={settings}
        notificationPermission={notificationPermission}
        pushActive={pushActive}
        tutorialResumeStep={tutorialResumeStep}
        tutorialTotalSteps={TUTORIAL_STEPS.length}
        onStartTutorial={handleStartTutorial}
        onOpenNotificationPrompt={handleOpenNotificationPromptFromSettings}
        kwgtConfig={kwgtConfig}
        kwgtSnapshot={kwgtSnapshot}
        kwgtLoading={kwgtLoading}
        kwgtBusy={kwgtBusy}
        kwgtError={kwgtError}
        onKwgtEnable={handleKwgtEnable}
        onKwgtRotate={handleKwgtRotate}
        onKwgtDisable={handleKwgtDisable}
        onKwgtToggleTitle={handleKwgtToggleTitle}
        onClose={() => setOwnerModal((prev) => ({ ...prev, open: false }))}
        onSaveSettings={(next) => {
          setSettings(next);
          if (isCloudActive && user && ownerModal.mode === 'settings') {
            trackServerSync(saveCloudSettings(user.uid, next)).catch(() =>
              showToast('Настройки сохранены локально, но не в облако.'),
            );
          }
          showToast(
            ownerModal.mode === 'unlock'
              ? 'Доступ автора разблокирован.'
              : 'Настройки сохранены.',
            'success',
          );
        }}
        onFeedbackChange={(patch) => {
          setSettings((prev) => ({ ...prev, ...patch }));
        }}
        onThemeChange={(theme) => {
          const next = { ...settings, theme };
          setSettings(next);
          if (isCloudActive && user) {
            trackServerSync(saveCloudSettings(user.uid, next)).catch(() => {
              // Keep local theme even if offline
            });
          }
        }}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        notifications={notifications}
        permission={notificationPermission}
        requestingPermission={requestingNotifPerm}
        pushActive={pushActive}
        pushPersistent={pushPersistent}
        testingPush={testingPush}
        onRequestPermission={() => void handleRequestNotificationPermission(false)}
        onOpenPermissionPrompt={handleOpenNotificationPromptFromSettings}
        onTestPush={() => void handleTestWebPush()}
        onClose={() => setIsNotificationsOpen(false)}
        onMarkRead={(notif) => {
          if (!user) return;
          void markNotificationRead(user.uid, notif.id).catch(() => {});
        }}
        onMarkAllRead={() => {
          if (!user) return;
          const ids = notifications.filter((n) => !n.read).map((n) => n.id);
          void markAllNotificationsRead(user.uid, ids).catch(() => {});
        }}
        onDelete={(notif) => {
          if (!user) return;
          void deleteUserNotification(user.uid, notif.id).catch(() => {});
        }}
        onClearAll={() => {
          if (!user) return;
          const ids = notifications.map((n) => n.id);
          void clearAllUserNotifications(user.uid, ids).catch(() => {});
        }}
        onOpenGroup={(gid) => {
          setActiveGroupId(gid);
        }}
      />

      <NotificationPermissionModal
        isOpen={isNotifPromptOpen}
        permission={notificationPermission}
        requestingPermission={requestingNotifPerm}
        pushActive={pushActive}
        testingPush={testingPush}
        isSignedIn={Boolean(user)}
        onAllow={() => void handleRequestNotificationPermission(true)}
        onRefreshStatus={() => void handleRefreshNotificationPermission()}
        onTestPush={() => void handleTestWebPush()}
        onDismiss={() => {
          setNotifPromptDismissed(true);
          setIsNotifPromptOpen(false);
        }}
      />

      <AdminNoticeModal
        notices={unreadAdminNotices}
        onAcknowledge={(notice) => {
          if (!user) return;
          void markNotificationRead(user.uid, notice.id, true).catch(() => {});
        }}
      />

      <AppTutorialModal
        isOpen={tutorialOpen}
        isMinimized={tutorialMinimized}
        stepIndex={tutorialStepIndex}
        onSelectStep={setTutorialStepIndex}
        onSetMinimized={handleTutorialSetMinimized}
        onRunAction={handleTutorialAction}
        onStopTutorial={handleStopTutorial}
      />

      <OfflineIndicator />

      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4">
        <SyncStatusBanner state={syncBanner} />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:border dark:border-slate-700 dark:bg-slate-800"
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

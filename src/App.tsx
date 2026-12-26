/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Cloud,
  Film,
  Grid2x2,
  LayoutGrid,
  List,
  Lock,
  LogIn,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shuffle,
  Table2,
  Unlock,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { CustomizationModal } from './components/CustomizationModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OwnerSettingsModal } from './components/OwnerSettingsModal';
import { PublishedHistoryList } from './components/PublishedHistoryList';
import { PublishModal } from './components/PublishModal';
import { PWAInstallButton } from './components/PWAInstallButton';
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
  loadCloudSettings,
  saveCloudSettings,
  subscribeToCloudVideos,
  subscribeToPublishedHistory,
  updateCloudVideo,
  updateCloudVideoStatus,
  updateCloudVideosStatusBatch,
} from './lib/firestoreSync';
import type { CustomizationSettings, LayoutBlockId } from './types/customization';
import {
  ACCENT_COLORS,
  getStylePresetMeta,
  resolveActiveStylePreset,
} from './types/customization';
import type {
  HubSettings,
  HubTab,
  PlatformPublishMap,
  PublishedHistoryItem,
  SocialNetwork,
  ThemeMode,
  VideoItem,
  VideoPlatform,
} from './types/video';
import { getNetworkLabel } from './types/video';
import { loadCustomization, saveCustomization } from './utils/customizationStorage';
import {
  loadCloudHistoryCache,
  loadCloudVideosCache,
  loadPublishedHistory,
  loadSettings,
  loadVideos,
  saveCloudHistoryCache,
  saveCloudVideosCache,
  savePublishedHistory,
  saveSettings,
  saveVideos,
} from './utils/storage';
import { deleteVideoBlob, saveVideoThumbnail } from './utils/videoDb';
import {
  deriveStatusFromPlatforms,
  formatDateRu,
  generateId,
  getPublishedCount,
  getPublishedPlatforms,
  isPublishedAnywhere,
  normalizeUrlForMatch,
} from './utils/videoHelpers';

const NAV_TABS: { id: HubTab; label: string; fullTitle: string }[] = [
  { id: 'unpublished', label: 'Не выложенные', fullTitle: 'Не выложенные видео' },
  { id: 'published', label: 'Выложенные', fullTitle: 'Выложенные видео' },
  { id: 'recent', label: 'Недавние', fullTitle: 'Недавно добавленные' },
  { id: 'oldest', label: 'Давние', fullTitle: 'Давно добавленные' },
  { id: 'all', label: 'Все видео', fullTitle: 'Все видео' },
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

function applyAppearanceToDocument(theme: ThemeMode, customization: CustomizationSettings) {
  const { presetId } = resolveActiveStylePreset(customization);
  const preset = getStylePresetMeta(presetId);

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = preset.forcesDark
    ? true
    : preset.forcesLight
      ? false
      : theme === 'dark' || (theme === 'system' && prefersDark);

  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.dataset.style = presetId;

  const accentMeta = customization.accentColor
    ? ACCENT_COLORS.find((a) => a.id === customization.accentColor)
    : undefined;

  if (accentMeta) {
    root.style.setProperty('--kadr-accent', accentMeta.hex);
    root.style.setProperty('--kadr-accent-hover', accentMeta.hoverHex);
    root.style.setProperty('--kadr-accent-soft', accentMeta.softHex);
    root.style.setProperty('--kadr-accent-text', '#ffffff');
  } else {
    root.style.removeProperty('--kadr-accent');
    root.style.removeProperty('--kadr-accent-hover');
    root.style.removeProperty('--kadr-accent-soft');
    root.style.removeProperty('--kadr-accent-text');
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? '#0B1120' : '#FFFFFF');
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
  const [settings, setSettings] = useState<HubSettings>(() => loadSettings());
  const [customization, setCustomization] = useState<CustomizationSettings>(() =>
    loadCustomization(),
  );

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
  const [ownerModal, setOwnerModal] = useState<{ open: boolean; mode: 'settings' | 'unlock' }>({
    open: false,
    mode: 'settings',
  });

  const [toast, setToast] = useState<string | null>(null);

  const activeNetworks = settings.socialNetworks;
  const activeNetworkIds = useMemo(() => activeNetworks.map((n) => n.id), [activeNetworks]);
  const isCloudActive = Boolean(user && authReady && profileReady);
  const canEdit = !settings.locked;

  // Merge local thumbnail previews into cloud records so we don't store base64 blobs in Firestore
  const videos = useMemo(() => {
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
    saveVideos(localVideos);
  }, [localVideos]);

  useEffect(() => {
    savePublishedHistory(localHistory);
  }, [localHistory]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveCustomization(customization);
  }, [customization]);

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
      },
      () => {
        if (!active) return;
        if (typeof navigator === 'undefined' || navigator.onLine) {
          setToast('Ошибка синхронизации с облаком.');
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
      unsubscribeVideos();
      unsubscribeHistory();
    };
  }, [user, authReady, profileReady]);

  useEffect(() => {
    applyAppearanceToDocument(settings.theme, customization);

    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyAppearanceToDocument('system', customization);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.theme, customization]);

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

  const showToast = (msg: string) => setToast(msg);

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

  const tabCounts = useMemo((): Record<HubTab, number> => {
    return {
      unpublished: stats.unpublished,
      published: stats.published,
      recent: stats.total,
      oldest: stats.total,
      all: stats.total,
      history: publishedHistory.length,
    };
  }, [stats, publishedHistory.length]);

  const visibleNavTabs = useMemo(() => {
    const ordered = customization.tabOrder
      .map((id) => NAV_TABS.find((t) => t.id === id))
      .filter((t): t is (typeof NAV_TABS)[number] => Boolean(t));
    const filtered = ordered.filter((t) => !customization.hiddenTabs.includes(t.id));
    return filtered.length > 0 ? filtered : [NAV_TABS[0]];
  }, [customization.tabOrder, customization.hiddenTabs]);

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

  const handleSelectTab = (tabId: HubTab) => {
    setActiveTab(tabId);
    if (tabId === 'oldest') {
      setSortBy('date_asc');
    } else if (tabId === 'recent') {
      setSortBy('date_desc');
    }
    if (tabId === 'history' && selectionMode) {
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

  const handlePickRandomUnpublished = () => {
    const completelyUnpublished = videos.filter((v) => {
      const m = getPublishedPlatforms(v);
      return !isPublishedAnywhere(m);
    });
    const partiallyUnpublished = videos.filter((v) => {
      const m = getPublishedPlatforms(v);
      return activeNetworks.some((n) => !m[n.id]);
    });

    const pool = completelyUnpublished.length > 0 ? completelyUnpublished : partiallyUnpublished;
    if (pool.length === 0) {
      showToast('Все видео уже выложены во все выбранные соцсети.');
      return;
    }

    const candidates =
      pool.length > 1 && playingVideoId ? pool.filter((v) => v.id !== playingVideoId) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setPlayingVideoId(pick.id);
    showToast(
      completelyUnpublished.length > 0
        ? `Случайный не выложенный клип: «${pick.title}»`
        : `Случайный недовыложенный клип: «${pick.title}»`,
    );
  };

  const handleOpenAdd = () => {
    if (!canEdit) {
      setOwnerModal({ open: true, mode: 'unlock' });
      return;
    }
    setEditingVideo(null);
    setIsFormOpen(true);
  };

  const handleSavedVideo = (saved: VideoItem, isEdit: boolean) => {
    setLocalVideos((prev) =>
      isEdit ? prev.map((v) => (v.id === saved.id ? saved : v)) : [saved, ...prev],
    );
    if (!isEdit && saved.thumbnailDataUrl) {
      void saveVideoThumbnail(saved.id, saved.thumbnailDataUrl).catch(() => {});
    }

    if (isCloudActive && user) {
      const op = isEdit ? updateCloudVideo(user.uid, saved) : createCloudVideo(user.uid, saved);
      op.catch(() => showToast('Не удалось сохранить изменения в облако.'));
    }

    showToast(isEdit ? 'Изменения сохранены.' : 'Видео добавлено в хаб.');
  };

  const handleSavedVideosBatch = (items: VideoItem[]) => {
    if (items.length === 0) return;
    setLocalVideos((prev) => [...items.slice().reverse(), ...prev]);
    for (const item of items) {
      if (item.thumbnailDataUrl) {
        void saveVideoThumbnail(item.id, item.thumbnailDataUrl).catch(() => {});
      }
    }

    if (isCloudActive && user) {
      createCloudVideosBatch(user.uid, items).catch(() =>
        showToast('Не удалось сохранить часть видео в облако.'),
      );
    }

    showToast(`Добавлено видео: ${items.length}.`);
  };

  const handleMigrateLocalVideos = async () => {
    if (!isCloudActive || !user || unmigratedLocalVideos.length === 0) return;
    setIsMigrating(true);
    try {
      await createCloudVideosBatch(user.uid, unmigratedLocalVideos);
      showToast(`Перенесено в облако: ${unmigratedLocalVideos.length}.`);
    } catch {
      showToast('Не удалось перенести локальные видео.');
    } finally {
      setIsMigrating(false);
    }
  };

  const handleSetAllPlatforms = (videoId: string, isPublished: boolean) => {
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
      updateCloudVideoStatus(user.uid, videoId, status, publishedAt, nextMap).catch(() =>
        showToast('Не удалось обновить статус в облаке.'),
      );
    }
  };

  const handleSetPlatformPublished = (
    videoId: string,
    platform: VideoPlatform,
    isPublished: boolean,
  ) => {
    const target = videos.find((v) => v.id === videoId);
    if (!target) return;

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
      updateCloudVideoStatus(
        user.uid,
        videoId,
        status,
        publishedAt,
        nextMap,
        isPublished ? platform : undefined,
      ).catch(() => showToast('Не удалось обновить статус в облаке.'));
    }
  };

  const handleTogglePlatform = (video: VideoItem, platform: VideoPlatform) => {
    if (!canEdit) return;
    const currentMap = getPublishedPlatforms(video);
    const nextPublished = !currentMap[platform];
    const netLabel = getNetworkLabel(activeNetworks, platform);
    handleSetPlatformPublished(video.id, platform, nextPublished);
    showToast(
      nextPublished
        ? `Отмечено: выложено в ${netLabel}.`
        : `Снята отметка для ${netLabel}.`,
    );
  };

  const handleToggleSelectVideo = (video: VideoItem) => {
    setSelectedIds((prev) =>
      prev.includes(video.id) ? prev.filter((id) => id !== video.id) : [...prev, video.id],
    );
  };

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
    if (!canEdit || selectedIds.length === 0) return;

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
      updateCloudVideosStatusBatch(user.uid, cloudUpdates).catch(() =>
        showToast('Не удалось обновить часть видео в облаке.'),
      );
    }

    const count = targets.length;
    setSelectionMode(false);
    setSelectedIds([]);

    if (target === 'clear') {
      showToast(`Сняты отметки публикации: ${count} видео.`);
    } else if (target === 'all') {
      showToast(`Отмечено во всех соцсетях: ${count} видео.`);
    } else {
      showToast(`Отмечено в ${getNetworkLabel(activeNetworks, target)}: ${count} видео.`);
    }
  };

  const handleReorderNetworks = (next: SocialNetwork[]) => {
    setSettings((prev) => {
      const updated = { ...prev, socialNetworks: next };
      if (isCloudActive && user) {
        saveCloudSettings(user.uid, updated).catch(() => {
          // Saved locally even if offline
        });
      }
      return updated;
    });
  };

  const handleDeleteConfirmed = async (video: VideoItem) => {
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
          addPublishedHistoryEntry(user.uid, historyEntry).catch(() =>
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
      deleteCloudVideo(user.uid, video.id).catch(() =>
        showToast('Не удалось удалить видео из облака.'),
      );
    }

    if (video.sourceType === 'file') {
      try {
        await deleteVideoBlob(video.id);
      } catch {
        // Ignore cleanup errors for missing local blobs
      }
    }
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
      deletePublishedHistoryEntry(user.uid, entry.id).catch(() =>
        showToast('Не удалось удалить запись из облачной истории.'),
      );
    }
    showToast('Запись удалена из истории выложенных.');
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
          className="mt-6 flex flex-col gap-5 border-b border-[#E4E7EC] pb-6 first:mt-0 dark:border-slate-800 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
              {currentTabInfo.fullTitle}
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              {activeTab === 'unpublished' && 'Очередь роликов, готовых к публикации в ваши соцсети.'}
              {activeTab === 'published' && 'Уже опубликованные ролики с датой выхода и быстрым снятием отметки.'}
              {activeTab === 'recent' && 'Все ролики от новых к более ранним по дате добавления.'}
              {activeTab === 'oldest' && 'Ролики, которые дольше всего ждут в вашем хабе.'}
              {activeTab === 'all' && 'Полная библиотека добавленных видео с датами и статусами.'}
              {activeTab === 'history' &&
                `База выложенных и удалённых видео (${publishedHistory.length}) — защищает от повторной загрузки.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:items-center sm:divide-x sm:divide-[#E4E7EC] dark:sm:divide-slate-800">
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
            const count = videos.filter((v) => Boolean(getPublishedPlatforms(v)[net.id])).length;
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

            {activeTab !== 'history' && (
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
            {activeTab !== 'history' && (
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
                          ? 'bg-[#F1F5F9] text-[#0F172A] dark:bg-slate-800 dark:text-white'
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

            {canEdit && activeTab !== 'history' && filteredVideos.length > 0 && (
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

            <PWAInstallButton variant="toolbar" />

            <button
              type="button"
              onClick={() => setIsCustomizationOpen(true)}
              className="kadr-surface-control inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium transition-colors hover:opacity-90 dark:border-slate-800 dark:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Palette className="kadr-accent-text h-4 w-4" />
              Стили
            </button>

            <button
              type="button"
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
    <section key="content" className="mt-6" aria-label={currentTabInfo.fullTitle}>
      {activeTab === 'history' ? (
        <PublishedHistoryList
          items={filteredHistory}
          networks={activeNetworks}
          canEdit={canEdit}
          onRemove={handleRemoveHistoryEntry}
        />
      ) : filteredVideos.length === 0 ? (
        <div className="kadr-card flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] dark:bg-slate-800 dark:text-slate-400">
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
          <p className="mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400">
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
                className="h-10 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Сбросить фильтры
              </button>
            )}
            {canEdit && (activeTab !== 'published' || videos.length === 0) && (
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
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              networks={activeNetworks}
              viewMode="grid"
              canEdit={canEdit}
              selectionMode={selectionMode}
              isSelected={selectedIds.includes(video.id)}
              onToggleSelect={handleToggleSelectVideo}
              onPlay={(v) => setPlayingVideoId(v.id)}
              onPublish={(v) => setPublishingVideoId(v.id)}
              onTogglePlatform={handleTogglePlatform}
              onEdit={(v) => {
                setEditingVideo(v);
                setIsFormOpen(true);
              }}
              onDelete={(v) => setDeleteTarget(v)}
            />
          ))}
        </div>
      ) : viewMode === 'compact' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredVideos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              networks={activeNetworks}
              viewMode="compact"
              canEdit={canEdit}
              selectionMode={selectionMode}
              isSelected={selectedIds.includes(video.id)}
              onToggleSelect={handleToggleSelectVideo}
              onPlay={(v) => setPlayingVideoId(v.id)}
              onPublish={(v) => setPublishingVideoId(v.id)}
              onTogglePlatform={handleTogglePlatform}
              onEdit={(v) => {
                setEditingVideo(v);
                setIsFormOpen(true);
              }}
              onDelete={(v) => setDeleteTarget(v)}
            />
          ))}
        </div>
      ) : viewMode === 'table' ? (
        <div className="kadr-card overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-semibold tracking-wide text-[#64748B] uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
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
                  {canEdit && <th className="py-2.5 pr-4 pl-2 text-right">Действия</th>}
                </tr>
              </thead>
              <tbody>
                {filteredVideos.map((video) => (
                  <VideoTableRow
                    key={video.id}
                    video={video}
                    networks={activeNetworks}
                    canEdit={canEdit}
                    selectionMode={selectionMode}
                    isSelected={selectedIds.includes(video.id)}
                    onToggleSelect={handleToggleSelectVideo}
                    onPlay={(v) => setPlayingVideoId(v.id)}
                    onPublish={(v) => setPublishingVideoId(v.id)}
                    onTogglePlatform={handleTogglePlatform}
                    onEdit={(v) => {
                      setEditingVideo(v);
                      setIsFormOpen(true);
                    }}
                    onDelete={(v) => setDeleteTarget(v)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="kadr-card overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-white dark:border-slate-800 dark:bg-slate-900">
          {filteredVideos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              networks={activeNetworks}
              viewMode="list"
              canEdit={canEdit}
              selectionMode={selectionMode}
              isSelected={selectedIds.includes(video.id)}
              onToggleSelect={handleToggleSelectVideo}
              onPlay={(v) => setPlayingVideoId(v.id)}
              onPublish={(v) => setPublishingVideoId(v.id)}
              onTogglePlatform={handleTogglePlatform}
              onEdit={(v) => {
                setEditingVideo(v);
                setIsFormOpen(true);
              }}
              onDelete={(v) => setDeleteTarget(v)}
            />
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="kadr-shell min-h-screen transition-colors duration-200">
      {/* Strict 3-zone Top Bar */}
      <header className="kadr-header sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => handleSelectTab('unpublished')}
            className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            Кадр
          </button>

          <nav
            aria-label="Разделы видео"
            className="hidden items-center gap-6 md:flex"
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

          <div className="flex shrink-0 items-center">
            {canEdit ? (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="kadr-btn-primary inline-flex h-10 items-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Добавить видео
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOwnerModal({ open: true, mode: 'unlock' })}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Unlock className="h-4 w-4" />
                Вход автора
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        {/* Mobile tab strip */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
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

        {isCloudActive && unmigratedLocalVideos.length > 0 && (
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

        {!canEdit && (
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

        {canEdit && selectionMode && activeTab !== 'history' && (
          <div className="sticky top-[72px] z-20 mt-4 flex flex-col gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/95 px-4 py-3 shadow-sm backdrop-blur-sm dark:border-blue-900/70 dark:bg-slate-900/95 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-semibold text-[#1E3A8A] dark:text-blue-200">
                Выбрано: {selectedIds.length}
              </span>
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="rounded-md border border-[#BFDBFE] bg-white px-2.5 py-1 font-medium text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300 dark:hover:bg-slate-700"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#BBF7D0] bg-white px-3 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-900/70 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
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
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => handleBatchSetPlatforms('clear')}
                title="Снять отметки публикации у выбранных"
                className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Снять
              </button>
              <button
                type="button"
                onClick={handleExitSelectionMode}
                aria-label="Закрыть режим выбора"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Customizable page block order */}
        {customization.blockOrder.map((blockId) =>
          blockId === 'content' ? renderContentSection() : renderBlock(blockId),
        )}
      </main>

      <VideoFormModal
        isOpen={isFormOpen}
        editingVideo={editingVideo}
        networks={activeNetworks}
        existingVideos={videos}
        publishedHistory={publishedHistory}
        onClose={() => {
          setIsFormOpen(false);
          setEditingVideo(null);
        }}
        onSaved={handleSavedVideo}
        onSavedBatch={handleSavedVideosBatch}
      />

      <VideoPlayerModal
        video={playingVideo}
        networks={activeNetworks}
        canEdit={canEdit}
        onClose={() => setPlayingVideoId(null)}
        onPublish={(v) => setPublishingVideoId(v.id)}
        onTogglePlatform={handleTogglePlatform}
        onPickRandomUnpublished={unpublishedPoolCount > 1 ? handlePickRandomUnpublished : undefined}
        onEdit={(v) => {
          setEditingVideo(v);
          setIsFormOpen(true);
        }}
        onDelete={(v) => setDeleteTarget(v)}
      />

      <PublishModal
        video={publishingVideo}
        networks={activeNetworks}
        onClose={() => setPublishingVideoId(null)}
        onSetPlatformPublished={handleSetPlatformPublished}
        onSetAllPublished={handleSetAllPlatforms}
        onDeleteAfterPublish={handleDeleteConfirmed}
        onOpenSettings={() => setOwnerModal({ open: true, mode: 'settings' })}
      />

      <CustomizationModal
        isOpen={isCustomizationOpen}
        customization={customization}
        networks={activeNetworks}
        onClose={() => setIsCustomizationOpen(false)}
        onChangeCustomization={setCustomization}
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
        onClose={() => setOwnerModal((prev) => ({ ...prev, open: false }))}
        onSaveSettings={(next) => {
          setSettings(next);
          if (isCloudActive && user && ownerModal.mode === 'settings') {
            saveCloudSettings(user.uid, next).catch(() =>
              showToast('Настройки сохранены локально, но не в облако.'),
            );
          }
          showToast(
            ownerModal.mode === 'unlock'
              ? 'Доступ автора разблокирован.'
              : 'Настройки сохранены.',
          );
        }}
        onThemeChange={(theme) => {
          setSettings((prev) => {
            const next = { ...prev, theme };
            if (isCloudActive && user) {
              saveCloudSettings(user.uid, next).catch(() => {
                // Keep local theme even if offline
              });
            }
            return next;
          });
        }}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:border dark:border-slate-700 dark:bg-slate-800"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

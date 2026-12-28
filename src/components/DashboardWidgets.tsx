import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  EyeOff,
  Film,
  History,
  KeyRound,
  LayoutGrid,
  Lock,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Unlock,
  Users,
} from 'lucide-react';
import type { WidgetConfig, WidgetSize } from '../types/customization';
import { WIDGET_META, WIDGET_SIZE_LABELS } from '../types/customization';
import type {
  GroupInvite,
  GroupMember,
  GroupPermissions,
  GroupRef,
  HubTab,
  PublishedHistoryItem,
  RecentOpenedVideo,
  SocialNetwork,
  VideoGroup,
  VideoItem,
} from '../types/video';
import {
  formatDateRu,
  formatDuration,
  formatFileSize,
  formatPlatformSummaryRu,
  formatRelativeAgeRu,
  getPublishedPlatforms,
  isPublishedAnywhere,
} from '../utils/videoHelpers';

export interface DashboardWidgetsProps {
  widgets: WidgetConfig[];
  videos: VideoItem[];
  stats: {
    total: number;
    unpublished: number;
    published: number;
    latestPublishedAt: string | null;
  };
  networks: SocialNetwork[];
  networkPublishedCounts: Record<string, number>;
  publishFilter: string;
  recentOpened: RecentOpenedVideo[];
  publishedHistory: PublishedHistoryItem[];
  localUnsyncedCount: number;
  isCloudActive: boolean;
  isGroupMode: boolean;
  isGroupLocked: boolean;
  activeGroupId: string | null;
  activeGroupHeader: VideoGroup | null;
  activeGroupKeyUnlocked: boolean;
  activeGroupMembers: GroupMember[];
  groupRefs: GroupRef[];
  groupKeys: Record<string, CryptoKey>;
  incomingInvites: GroupInvite[];
  myGroupPermissions: GroupPermissions | null;
  canUpload: boolean;
  onChangeWidgets: (next: WidgetConfig[]) => void;
  onOpenCustomization: () => void;
  onSelectTab: (tab: HubTab) => void;
  onSetPublishFilter: (filter: string) => void;
  onPlayVideo: (video: VideoItem) => void;
  onPublishVideo: (video: VideoItem) => void;
  onOpenRecentEntry: (entry: RecentOpenedVideo) => void;
  onPickRandomUnpublished: () => void;
  onOpenAddVideo: () => void;
  onOpenGroupsModal: () => void;
  onSelectWorkspace: (groupId: string | null) => void;
  onLockGroup: (groupId: string) => void;
}

const SIZE_ORDER: WidgetSize[] = ['sm', 'md', 'lg'];

function getSizeSpanClass(size: WidgetSize): string {
  if (size === 'lg') return 'col-span-1 sm:col-span-2 lg:col-span-4';
  if (size === 'md') return 'col-span-1 sm:col-span-2 lg:col-span-2';
  return 'col-span-1';
}

function formatTotalDurationRu(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return '—';
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) return `${h} ч ${m} мин`;
  if (m > 0) return `${m} мин ${s > 0 ? `${s} с` : ''}`.trim();
  return `${s} с`;
}

function getPermissionLabels(perms: GroupPermissions | null, isOwner: boolean): string[] {
  if (isOwner) return ['Все права владельца'];
  if (!perms) return ['Только просмотр'];
  const list: string[] = [];
  if (perms.canUpload) list.push('Загрузка');
  if (perms.canMarkStatus) list.push('Отметки');
  if (perms.canEdit) list.push('Правка');
  if (perms.canDelete) list.push('Удаление');
  if (perms.canDownload) list.push('Скачивание');
  if (perms.canInvite) list.push('Приглашения');
  return list.length > 0 ? list : ['Только просмотр'];
}

export function DashboardWidgets({
  widgets,
  videos,
  stats,
  networks,
  networkPublishedCounts,
  publishFilter,
  recentOpened,
  publishedHistory,
  localUnsyncedCount,
  isCloudActive,
  isGroupMode,
  isGroupLocked,
  activeGroupId,
  activeGroupHeader,
  activeGroupKeyUnlocked,
  activeGroupMembers,
  groupRefs,
  groupKeys,
  incomingInvites,
  myGroupPermissions,
  canUpload,
  onChangeWidgets,
  onOpenCustomization,
  onSelectTab,
  onSetPublishFilter,
  onPlayVideo,
  onPublishVideo,
  onOpenRecentEntry,
  onPickRandomUnpublished,
  onOpenAddVideo,
  onOpenGroupsModal,
  onSelectWorkspace,
  onLockGroup,
}: DashboardWidgetsProps) {
  const [editMode, setEditMode] = useState(false);

  const visibleWidgets = useMemo(() => widgets.filter((w) => w.visible), [widgets]);
  const hiddenWidgets = useMemo(() => widgets.filter((w) => !w.visible), [widgets]);

  const videoMetrics = useMemo(() => {
    let totalDurationSec = 0;
    let totalFileBytes = 0;
    let fileCount = 0;
    let urlCount = 0;
    let latestVideo: VideoItem | null = null;
    let latestAddedMs = -1;

    for (const v of videos) {
      if (typeof v.durationSec === 'number' && Number.isFinite(v.durationSec) && v.durationSec > 0) {
        totalDurationSec += v.durationSec;
      }
      if (typeof v.fileSize === 'number' && Number.isFinite(v.fileSize) && v.fileSize > 0) {
        totalFileBytes += v.fileSize;
      }
      if (v.sourceType === 'file') fileCount += 1;
      else urlCount += 1;

      const addedMs = new Date(v.addedAt).getTime();
      if (Number.isFinite(addedMs) && addedMs > latestAddedMs) {
        latestAddedMs = addedMs;
        latestVideo = v;
      }
    }

    const publishPercent =
      stats.total > 0 ? Math.round((stats.published / stats.total) * 100) : 0;

    return {
      totalDurationSec,
      totalFileBytes,
      fileCount,
      urlCount,
      latestVideo,
      publishPercent,
    };
  }, [videos, stats.total, stats.published]);

  const networkProgress = useMemo(() => {
    const total = stats.total;
    const rows = networks.map((net) => {
      const done = networkPublishedCounts[net.id] ?? 0;
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      return {
        net,
        done,
        remaining: Math.max(0, total - done),
        pct,
      };
    });
    const totalSlots = total * Math.max(1, networks.length);
    const filledSlots = rows.reduce((sum, r) => sum + r.done, 0);
    const overallPct = totalSlots > 0 ? Math.min(100, Math.round((filledSlots / totalSlots) * 100)) : 0;
    return { rows, overallPct, filledSlots, totalSlots };
  }, [networks, networkPublishedCounts, stats.total]);

  const handleSetSize = (id: string, size: WidgetSize) => {
    onChangeWidgets(widgets.map((w) => (w.id === id ? { ...w, size } : w)));
  };

  const handleToggleVisible = (id: string, visible: boolean) => {
    onChangeWidgets(widgets.map((w) => (w.id === id ? { ...w, visible } : w)));
  };

  const handleMoveVisible = (id: string, delta: -1 | 1) => {
    const visIndices = widgets
      .map((w, idx) => (w.visible ? idx : -1))
      .filter((idx) => idx >= 0);
    const currentIdx = widgets.findIndex((w) => w.id === id);
    const posInVisible = visIndices.indexOf(currentIdx);
    const targetPos = posInVisible + delta;
    if (posInVisible < 0 || targetPos < 0 || targetPos >= visIndices.length) return;
    const swapIdx = visIndices[targetPos];
    const next = [...widgets];
    const temp = next[currentIdx];
    next[currentIdx] = next[swapIdx];
    next[swapIdx] = temp;
    onChangeWidgets(next);
  };

  const activeGroupRef = useMemo(
    () => (activeGroupId ? groupRefs.find((r) => r.groupId === activeGroupId) ?? null : null),
    [activeGroupId, groupRefs],
  );
  const isGroupOwner = activeGroupRef?.role === 'owner';

  const renderLockedNotice = (label: string) => (
    <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
      <div className="flex items-center gap-2 text-xs font-semibold">
        <KeyRound className="kadr-accent-text h-4 w-4 shrink-0" />
        <span>{label}</span>
      </div>
      <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
        Группа зашифрована — введите пароль, чтобы увидеть данные виджета.
      </p>
      <button
        type="button"
        onClick={onOpenGroupsModal}
        className="kadr-control mt-1 inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
      >
        <Unlock className="h-3.5 w-3.5" />
        Открыть группы
      </button>
    </div>
  );

  const renderWidgetBody = (widget: WidgetConfig) => {
    const { kind, size } = widget;

    if (kind === 'video_overview') {
      if (isGroupMode && isGroupLocked) {
        return renderLockedNotice('Данные группы скрыты');
      }
      if (size === 'sm') {
        return (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <p className="font-mono text-3xl font-bold tracking-tight tabular-nums">
                {stats.total}
              </p>
              <p className="kadr-muted-text mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                <span className="font-medium text-[#B45309] dark:text-amber-400">
                  {stats.unpublished}
                </span>{' '}
                ждут ·{' '}
                <span className="font-medium text-[#15803D] dark:text-emerald-400">
                  {stats.published}
                </span>{' '}
                выложено
              </p>
            </div>
            <div className="space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-emerald-500"
                  style={{ width: `${videoMetrics.publishPercent}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => onSelectTab(stats.unpublished > 0 ? 'unpublished' : 'all')}
                className="kadr-control inline-flex h-8 w-full items-center justify-center rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                {stats.unpublished > 0 ? 'К очереди' : 'Открыть все'}
              </button>
            </div>
          </div>
        );
      }

      if (size === 'md') {
        return (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                  Всего
                </p>
                <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums">{stats.total}</p>
              </div>
              <div>
                <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                  В очереди
                </p>
                <p className="mt-0.5 font-mono text-2xl font-bold text-[#B45309] tabular-nums dark:text-amber-400">
                  {stats.unpublished}
                </p>
              </div>
              <div>
                <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                  Выложено
                </p>
                <p className="mt-0.5 font-mono text-2xl font-bold text-[#15803D] tabular-nums dark:text-emerald-400">
                  {stats.published}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="kadr-muted-text tabular-nums text-[#64748B] dark:text-slate-400">
                  {formatTotalDurationRu(videoMetrics.totalDurationSec)}
                  {videoMetrics.totalFileBytes > 0
                    ? ` · ${formatFileSize(videoMetrics.totalFileBytes)}`
                    : ''}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {videoMetrics.publishPercent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-emerald-500"
                  style={{ width: `${videoMetrics.publishPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTab(stats.unpublished > 0 ? 'unpublished' : 'all')}
                className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                <Film className="h-3.5 w-3.5" />
                {stats.unpublished > 0 ? 'Не выложенные' : 'Все видео'}
              </button>
              {stats.unpublished > 0 ? (
                <button
                  type="button"
                  onClick={onPickRandomUnpublished}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Случайное
                </button>
              ) : (
                canUpload && (
                  <button
                    type="button"
                    onClick={onOpenAddVideo}
                    className="kadr-btn-primary inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-2.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Добавить видео
                  </button>
                )
              )}
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Всего роликов
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums">{stats.total}</p>
            </div>
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Не выложено
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-[#B45309] tabular-nums dark:text-amber-400">
                {stats.unpublished}
              </p>
            </div>
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Выложено
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-[#15803D] tabular-nums dark:text-emerald-400">
                {stats.published}
              </p>
            </div>
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Файлы / Ссылки
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {videoMetrics.fileCount} / {videoMetrics.urlCount}
              </p>
            </div>
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Длительность
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {formatTotalDurationRu(videoMetrics.totalDurationSec)}
              </p>
            </div>
            <div>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Общий объём
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {videoMetrics.totalFileBytes > 0
                  ? formatFileSize(videoMetrics.totalFileBytes)
                  : '—'}
              </p>
            </div>
          </div>

          <div className="kadr-divider flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 space-y-1.5 sm:max-w-md">
              <div className="flex items-center justify-between text-xs">
                <span className="kadr-muted-text text-[#64748B] dark:text-slate-400">
                  Выполнение очереди
                  {stats.latestPublishedAt
                    ? ` · последняя: ${formatDateRu(stats.latestPublishedAt, false)}`
                    : ''}
                  {!isGroupMode && localUnsyncedCount > 0
                    ? ` · без облака: ${localUnsyncedCount}`
                    : ''}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {videoMetrics.publishPercent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-emerald-500"
                  style={{ width: `${videoMetrics.publishPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stats.unpublished > 0 && (
                <button
                  type="button"
                  onClick={onPickRandomUnpublished}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Случайное
                </button>
              )}
              {canUpload && (
                <button
                  type="button"
                  onClick={onOpenAddVideo}
                  className="kadr-btn-primary inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Добавить видео
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'publish_progress') {
      if (isGroupMode && isGroupLocked) {
        return renderLockedNotice('Прогресс скрыт');
      }
      if (networks.length === 0) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
            <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
              Соцсети не добавлены — подключите их в настройках, чтобы видеть прогресс публикаций.
            </p>
          </div>
        );
      }

      if (size === 'sm') {
        const topRow = networkProgress.rows[0];
        return (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <p className="font-mono text-3xl font-bold tabular-nums">
                {networkProgress.overallPct}%
              </p>
              <p className="kadr-muted-text mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                {networkProgress.filledSlots} из {networkProgress.totalSlots} публикаций
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300 dark:bg-blue-500"
                  style={{ width: `${networkProgress.overallPct}%` }}
                />
              </div>
              {topRow && (
                <button
                  type="button"
                  onClick={() =>
                    onSetPublishFilter(
                      publishFilter === `yes:${topRow.net.id}` ? 'all' : `yes:${topRow.net.id}`,
                    )
                  }
                  className="kadr-muted-text flex w-full items-center justify-between text-[11px] hover:underline"
                >
                  <span className="truncate">{topRow.net.label}</span>
                  <span className="font-mono tabular-nums">
                    {topRow.done}/{stats.total}
                  </span>
                </button>
              )}
            </div>
          </div>
        );
      }

      const shownRows = size === 'md' ? networkProgress.rows.slice(0, 4) : networkProgress.rows;
      return (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div
            className={
              size === 'lg'
                ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
                : 'space-y-2.5'
            }
          >
            {shownRows.map(({ net, done, remaining, pct }) => {
              const filterKey = `yes:${net.id}`;
              const isActive = publishFilter === filterKey;
              return (
                <button
                  key={net.id}
                  type="button"
                  onClick={() => onSetPublishFilter(isActive ? 'all' : filterKey)}
                  className={`kadr-subsurface flex w-full flex-col gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                    isActive ? 'kadr-selected ring-1 ring-[#1D4ED8]/30' : 'hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold">{net.label}</span>
                    <span className="font-mono text-[11px] font-medium tabular-nums">
                      {done}/{stats.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300 dark:bg-blue-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="kadr-muted-text flex items-center justify-between text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                    <span>{pct}% готово</span>
                    <span>{remaining > 0 ? `осталось ${remaining}` : 'все выложены'}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {size === 'md' && networkProgress.rows.length > 4 && (
            <p className="kadr-muted-text text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
              И ещё сетей: {networkProgress.rows.length - 4}. Увеличьте виджет до размера L, чтобы видеть все.
            </p>
          )}
        </div>
      );
    }

    if (kind === 'groups_overview') {
      const pendingCount = incomingInvites.length;
      if (size === 'sm') {
        return (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <p className="font-mono text-3xl font-bold tabular-nums">{groupRefs.length}</p>
              <p className="kadr-muted-text mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                {pendingCount > 0 ? `${pendingCount} новых приглаш.` : 'общих групп'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGroupsModal}
              className="kadr-control inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
            >
              <Users className="h-3.5 w-3.5" />
              {isCloudActive ? 'Открыть группы' : 'Войти и создать'}
            </button>
          </div>
        );
      }

      if (!isCloudActive) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
            <p className="text-xs font-semibold">Общие зашифрованные группы</p>
            <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Войдите через Google, чтобы создавать группы с общим доступом и паролем шифрования.
            </p>
            <button
              type="button"
              onClick={onOpenGroupsModal}
              className="kadr-btn-primary mt-1 inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 text-xs font-semibold text-white"
            >
              <Users className="h-3.5 w-3.5" />
              Открыть группы
            </button>
          </div>
        );
      }

      if (groupRefs.length === 0 && pendingCount === 0) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
            <p className="text-xs font-semibold">Пока нет общих групп</p>
            <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Создайте группу для команды или примите приглашение — все видео в ней шифруются локально.
            </p>
            <button
              type="button"
              onClick={onOpenGroupsModal}
              className="kadr-control mt-1 inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Создать группу
            </button>
          </div>
        );
      }

      const shownGroups = size === 'md' ? groupRefs.slice(0, 3) : groupRefs;

      return (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div
            className={
              size === 'lg' ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-1.5'
            }
          >
            {size === 'lg' && (
              <button
                type="button"
                onClick={() => onSelectWorkspace(null)}
                className={`kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                  !isGroupMode ? 'kadr-selected ring-1 ring-[#1D4ED8]/30' : 'hover:opacity-90'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">Личный хаб</p>
                  <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                    Ваше пространство
                  </p>
                </div>
                <ShieldCheck className="kadr-accent-text h-4 w-4 shrink-0" />
              </button>
            )}

            {shownGroups.map((g) => {
              const isSelected = activeGroupId === g.groupId;
              const unlocked = Boolean(groupKeys[g.groupId]);
              return (
                <button
                  key={g.groupId}
                  type="button"
                  onClick={() => onSelectWorkspace(g.groupId)}
                  className={`kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                    isSelected ? 'kadr-selected ring-1 ring-[#1D4ED8]/30' : 'hover:opacity-90'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{g.name}</p>
                    <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                      {g.role === 'owner' ? 'Владелец' : 'Участник'} ·{' '}
                      {unlocked ? 'расшифрована' : 'нужен пароль'}
                    </p>
                  </div>
                  {unlocked ? (
                    <Unlock className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-amber-400" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="kadr-muted-text text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
              Групп: {groupRefs.length}
              {pendingCount > 0 ? ` · приглашений: ${pendingCount}` : ''}
            </span>
            <button
              type="button"
              onClick={onOpenGroupsModal}
              className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
            >
              <Users className="h-3.5 w-3.5" />
              {pendingCount > 0 ? `Приглашения (${pendingCount})` : 'Управление'}
            </button>
          </div>
        </div>
      );
    }

    if (kind === 'active_group') {
      if (!isGroupMode) {
        return (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Личный хаб</p>
              <p className="kadr-muted-text mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                {isCloudActive ? 'Синхронизация с облаком' : 'Локальное хранилище'} · архив{' '}
                <span className="font-mono tabular-nums">{publishedHistory.length}</span>
              </p>
            </div>
            {size === 'lg' && (
              <div className="kadr-divider flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3 text-xs">
                <span className="kadr-muted-text tabular-nums text-[#64748B] dark:text-slate-400">
                  Доступных групп:{' '}
                  <strong className="font-mono text-current">{groupRefs.length}</strong>
                </span>
                <span className="kadr-muted-text tabular-nums text-[#64748B] dark:text-slate-400">
                  Недавних открытий:{' '}
                  <strong className="font-mono text-current">{recentOpened.length}</strong>
                </span>
                <span className="kadr-muted-text tabular-nums text-[#64748B] dark:text-slate-400">
                  Локальных без облака:{' '}
                  <strong className="font-mono text-current">{localUnsyncedCount}</strong>
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenGroupsModal}
                className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                <Users className="h-3.5 w-3.5" />
                Выбрать группу
              </button>
              {size !== 'sm' && (
                <button
                  type="button"
                  onClick={() => onSelectTab('history')}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                >
                  <History className="h-3.5 w-3.5" />
                  История
                </button>
              )}
            </div>
          </div>
        );
      }

      const groupName = activeGroupHeader?.name ?? activeGroupRef?.name ?? 'Группа';
      const permLabels = getPermissionLabels(myGroupPermissions, isGroupOwner);
      const blockedCount = activeGroupMembers.filter((m) => m.isBlocked).length;

      if (size === 'sm') {
        return (
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{groupName}</p>
              <p className="kadr-muted-text mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                {activeGroupMembers.length} участн. ·{' '}
                {activeGroupKeyUnlocked ? 'открыта' : 'под паролем'}
              </p>
            </div>
            <button
              type="button"
              onClick={
                activeGroupKeyUnlocked && activeGroupId
                  ? () => onLockGroup(activeGroupId)
                  : onOpenGroupsModal
              }
              className="kadr-control inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
            >
              {activeGroupKeyUnlocked ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Закрыть ключ
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5" />
                  Разблокировать
                </>
              )}
            </button>
          </div>
        );
      }

      return (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{groupName}</p>
              <p className="kadr-muted-text mt-0.5 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                {isGroupOwner ? 'Владелец' : 'Участник'} · {activeGroupMembers.length} участн.
                {blockedCount > 0 ? ` · заблокировано: ${blockedCount}` : ''} ·{' '}
                {activeGroupKeyUnlocked ? 'ключ активен' : 'требуется пароль'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {activeGroupKeyUnlocked && activeGroupId && (
                <button
                  type="button"
                  onClick={() => onLockGroup(activeGroupId)}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Закрыть ключ
                </button>
              )}
              <button
                type="button"
                onClick={onOpenGroupsModal}
                className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                <Users className="h-3.5 w-3.5" />
                Детали
              </button>
            </div>
          </div>

          <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
            Права: <span className="font-medium text-current">{permLabels.join(' · ')}</span>
          </p>

          {size === 'lg' && activeGroupMembers.length > 0 && (
            <div className="kadr-divider grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeGroupMembers.slice(0, 6).map((m) => (
                <div
                  key={m.uid}
                  className="kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {m.displayName || m.handle}
                    </p>
                    <p className="kadr-muted-text truncate font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                      @{m.handle}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-medium ${
                      m.isBlocked
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'kadr-muted-text text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {m.isBlocked ? 'блок' : m.role === 'owner' ? 'владелец' : 'участник'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (kind === 'latest_video') {
      if (isGroupMode && isGroupLocked) {
        return renderLockedNotice('Видео скрыто');
      }
      const latest = videoMetrics.latestVideo;
      if (!latest) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
            <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
              В этом пространстве пока нет видео.
            </p>
            {canUpload && (
              <button
                type="button"
                onClick={onOpenAddVideo}
                className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Добавить
              </button>
            )}
          </div>
        );
      }

      const publishedMap = getPublishedPlatforms(latest);
      const isPub = isPublishedAnywhere(publishedMap) || latest.status === 'published';
      const pubSummary = formatPlatformSummaryRu(publishedMap, networks);
      const dur = formatDuration(latest.durationSec);
      const fsize = formatFileSize(latest.fileSize);

      if (size === 'sm') {
        return (
          <button
            type="button"
            onClick={() => onPlayVideo(latest)}
            className="group flex flex-1 flex-col justify-between gap-2.5 text-left"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black/10 dark:bg-white/5">
              {latest.thumbnailDataUrl ? (
                <img
                  src={latest.thumbnailDataUrl}
                  alt={latest.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Film className="kadr-muted-text h-6 w-6 opacity-50" />
                </div>
              )}
              {dur && (
                <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white tabular-nums">
                  {dur}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-1 text-xs font-semibold">{latest.title}</p>
              <p className="kadr-muted-text mt-0.5 text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                {formatRelativeAgeRu(latest.addedAt) || formatDateRu(latest.addedAt, false)} ·{' '}
                {isPub ? 'выложено' : 'в очереди'}
              </p>
            </div>
          </button>
        );
      }

      if (size === 'md') {
        return (
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onPlayVideo(latest)}
              className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-black/10 sm:w-36 dark:bg-white/5"
            >
              {latest.thumbnailDataUrl ? (
                <img
                  src={latest.thumbnailDataUrl}
                  alt={latest.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Film className="kadr-muted-text h-6 w-6 opacity-50" />
                </div>
              )}
              {dur && (
                <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white tabular-nums">
                  {dur}
                </span>
              )}
            </button>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
              <div className="min-w-0">
                <p className="line-clamp-1 text-sm font-semibold">{latest.title}</p>
                {latest.caption && (
                  <p className="kadr-muted-text mt-0.5 line-clamp-2 text-xs text-[#64748B] dark:text-slate-400">
                    {latest.caption}
                  </p>
                )}
                <p className="kadr-muted-text mt-1 text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                  {formatDateRu(latest.addedAt, false)}
                  {fsize ? ` · ${fsize}` : ''} · {isPub ? pubSummary || 'выложено' : 'не выложено'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlayVideo(latest)}
                  className="kadr-btn-primary inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-2.5 text-xs font-semibold text-white"
                >
                  <Play className="h-3 w-3" />
                  Смотреть
                </button>
                <button
                  type="button"
                  onClick={() => onPublishVideo(latest)}
                  className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                >
                  <Send className="h-3 w-3" />
                  Выложить
                </button>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => onPlayVideo(latest)}
            className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-black/10 sm:w-64 dark:bg-white/5"
          >
            {latest.thumbnailDataUrl ? (
              <img
                src={latest.thumbnailDataUrl}
                alt={latest.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Film className="kadr-muted-text h-8 w-8 opacity-50" />
              </div>
            )}
            {dur && (
              <span className="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
                {dur}
              </span>
            )}
          </button>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-semibold sm:text-lg">{latest.title}</p>
              {latest.caption && (
                <p className="kadr-muted-text mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  {latest.caption}
                </p>
              )}
              <p className="kadr-muted-text mt-2 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                Добавлено: {formatDateRu(latest.addedAt)}
                {fsize ? ` · ${fsize}` : ''}
                {latest.uploaderName ? ` · автор: ${latest.uploaderName}` : ''} ·{' '}
                {isPub ? `выложено: ${pubSummary || 'да'}` : 'ожидает публикации'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPlayVideo(latest)}
                className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white"
              >
                <Play className="h-3.5 w-3.5" />
                Открыть плеер
              </button>
              <button
                type="button"
                onClick={() => onPublishVideo(latest)}
                className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Опубликовать
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (size === 'sm') {
      return (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div>
            <p className="font-mono text-3xl font-bold tabular-nums">{recentOpened.length}</p>
            <p className="kadr-muted-text mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
              просмотров · {publishedHistory.length} в архиве
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('views')}
            className="kadr-control inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
          >
            <Clock className="h-3.5 w-3.5" />
            Открыть историю
          </button>
        </div>
      );
    }

    const shownRecent = recentOpened.slice(0, size === 'lg' ? 4 : 3);
    const shownHistory = size === 'lg' ? publishedHistory.slice(0, 3) : [];

    if (shownRecent.length === 0 && shownHistory.length === 0) {
      return (
        <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2">
          <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
            Здесь появятся недавно открытые ролики и удалённые публикации из архива.
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col justify-between gap-3">
        <div className={size === 'lg' ? 'grid grid-cols-1 gap-4 lg:grid-cols-2' : 'space-y-1.5'}>
          <div className="space-y-1.5">
            {size === 'lg' && (
              <p className="kadr-muted-text text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                Открывали недавно
              </p>
            )}
            {shownRecent.length === 0 ? (
              <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                Пока нет недавних просмотров.
              </p>
            ) : (
              shownRecent.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onOpenRecentEntry(entry)}
                  className="kadr-row-hover flex w-full items-center justify-between gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="h-9 w-14 shrink-0 overflow-hidden rounded bg-black/10 dark:bg-white/10">
                      {entry.thumbnailDataUrl ? (
                        <img
                          src={entry.thumbnailDataUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Film className="kadr-muted-text h-3.5 w-3.5 opacity-50" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{entry.title}</p>
                      <p className="kadr-muted-text truncate text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                        {entry.groupName ? `${entry.groupName} · ` : ''}
                        {formatRelativeAgeRu(entry.openedAt) || formatDateRu(entry.openedAt, false)}
                      </p>
                    </div>
                  </div>
                  <Play className="kadr-muted-text h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
              ))
            )}
          </div>

          {size === 'lg' && (
            <div className="kadr-divider space-y-1.5 lg:border-l lg:pl-4">
              <p className="kadr-muted-text text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                Недавние в архиве
              </p>
              {shownHistory.length === 0 ? (
                <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                  Архив удалённых публикаций пока пуст.
                </p>
              ) : (
                shownHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{item.title}</p>
                      <p className="kadr-muted-text truncate text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                        {formatPlatformSummaryRu(item.publishedPlatforms, networks) || 'выложено'} ·{' '}
                        {formatDateRu(item.publishedAt || item.deletedAt, false)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="kadr-muted-text text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
            Просмотров: {recentOpened.length} · архив: {publishedHistory.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTab('views')}
              className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors"
            >
              Просмотры
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('history')}
              className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors"
            >
              История
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="mt-5" aria-label="Виджеты видео и групп">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutGrid className="kadr-accent-text h-4 w-4 shrink-0" />
          <h2 className="text-sm font-semibold">Виджеты</h2>
          <span className="kadr-muted-text text-xs tabular-nums text-[#64748B] dark:text-slate-400">
            {visibleWidgets.length} из {widgets.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditMode((prev) => !prev)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
              editMode
                ? 'kadr-btn-primary border-transparent bg-[#1D4ED8] text-white'
                : 'kadr-control'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{editMode ? 'Готово' : 'Размеры'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenCustomization}
            className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
          >
            <span>Кастомизация</span>
          </button>
        </div>
      </div>

      {visibleWidgets.length === 0 ? (
        <div className="kadr-card flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center">
          <p className="text-sm font-semibold">Все виджеты скрыты</p>
          <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
            Нажмите на нужный виджет ниже или включите их в разделе «Кастомизация».
          </p>
        </div>
      ) : (
        <div className="grid grid-flow-dense grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {visibleWidgets.map((widget, visIdx) => {
            const meta = WIDGET_META[widget.kind];
            return (
              <article
                key={widget.id}
                className={`kadr-card flex flex-col rounded-xl border p-4 transition-all ${getSizeSpanClass(widget.size)} ${
                  editMode ? 'ring-1 ring-[#1D4ED8]/25' : ''
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                      {meta.label}
                    </h3>
                  </div>

                  {editMode && (
                    <div className="flex shrink-0 items-center gap-1">
                      <div
                        className="kadr-subsurface inline-flex items-center rounded-md border p-0.5"
                        role="group"
                        aria-label={`Размер виджета «${meta.label}»`}
                      >
                        {SIZE_ORDER.map((sz) => {
                          const active = widget.size === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => handleSetSize(widget.id, sz)}
                              title={WIDGET_SIZE_LABELS[sz].label}
                              aria-label={`${meta.label}: ${WIDGET_SIZE_LABELS[sz].label}`}
                              aria-pressed={active}
                              className={`h-6 w-6 rounded text-[10px] font-bold transition-colors ${
                                active
                                  ? 'kadr-btn-primary bg-[#1D4ED8] text-white'
                                  : 'text-[#64748B] hover:text-current dark:text-slate-400'
                              }`}
                            >
                              {WIDGET_SIZE_LABELS[sz].short}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={visIdx === 0}
                        onClick={() => handleMoveVisible(widget.id, -1)}
                        aria-label={`Передвинуть «${meta.label}» назад`}
                        className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded-md border disabled:opacity-35"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={visIdx === visibleWidgets.length - 1}
                        onClick={() => handleMoveVisible(widget.id, 1)}
                        aria-label={`Передвинуть «${meta.label}» вперёд`}
                        className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded-md border disabled:opacity-35"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVisible(widget.id, false)}
                        aria-label={`Скрыть виджет «${meta.label}»`}
                        title="Скрыть виджет"
                        className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded-md border"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {renderWidgetBody(widget)}
              </article>
            );
          })}
        </div>
      )}

      {(editMode || visibleWidgets.length === 0) && hiddenWidgets.length > 0 && (
        <div className="kadr-subsurface mt-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5">
          <span className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
            Скрытые виджеты:
          </span>
          {hiddenWidgets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => handleToggleVisible(w.id, true)}
              className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors"
            >
              <Plus className="h-3 w-3" />
              {WIDGET_META[w.kind].label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

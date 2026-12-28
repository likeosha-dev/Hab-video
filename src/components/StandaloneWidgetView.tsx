import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Film,
  FolderOpen,
  History,
  LayoutGrid,
  Lock,
  Play,
  Share2,
  Smartphone,
  Unlock,
  Users,
} from 'lucide-react';
import type {
  GroupInvite,
  GroupRef,
  PublishedHistoryItem,
  RecentOpenedVideo,
  SocialNetwork,
  VideoGroup,
  VideoItem,
} from '../types/video';
import type { HomeWidgetKind, HomeWidgetSize } from '../types/widgets';
import {
  buildHomeWidgetUrl,
  HOME_WIDGET_LIST,
  HOME_WIDGET_META,
  HOME_WIDGET_SIZE_LABELS,
} from '../types/widgets';
import { formatDateRu, formatDuration, formatFileSize } from '../utils/videoHelpers';

interface StandaloneWidgetViewProps {
  kind: HomeWidgetKind;
  size: HomeWidgetSize;
  videos: VideoItem[];
  networks: SocialNetwork[];
  networkPublishedCounts: Record<string, number>;
  recentOpened: RecentOpenedVideo[];
  publishedHistory: PublishedHistoryItem[];
  groupRefs: GroupRef[];
  groupKeys: Record<string, CryptoKey>;
  incomingInvites: GroupInvite[];
  isGroupMode: boolean;
  isGroupLocked: boolean;
  activeGroupHeader: VideoGroup | null;
  activeGroupMembersCount: number;
  isCloudActive: boolean;
  onChangeWidget: (kind: HomeWidgetKind, size: HomeWidgetSize) => void;
  onOpenApp: () => void;
}

export function StandaloneWidgetView({
  kind,
  size,
  videos,
  networks,
  networkPublishedCounts,
  recentOpened,
  publishedHistory,
  groupRefs,
  groupKeys,
  incomingInvites,
  isGroupMode,
  isGroupLocked,
  activeGroupHeader,
  activeGroupMembersCount,
  isCloudActive,
  onChangeWidget,
  onOpenApp,
}: StandaloneWidgetViewProps) {
  const [copied, setCopied] = useState(false);
  const [showAddHelp, setShowAddHelp] = useState(false);

  const meta = HOME_WIDGET_META[kind];
  const isIOS = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      /iphone|ipad|ipod/i.test(navigator.userAgent || ''),
    [],
  );

  const stats = useMemo(() => {
    const total = videos.length;
    const published = videos.filter((v) => v.status === 'published').length;
    const unpublished = total - published;
    const totalSizeBytes = videos.reduce((acc, v) => acc + (v.fileSize ?? 0), 0);
    const totalDurationSec = videos.reduce((acc, v) => acc + (v.durationSec ?? 0), 0);
    const latest = [...videos].sort(
      (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
    )[0];
    return { total, published, unpublished, totalSizeBytes, totalDurationSec, latest };
  }, [videos]);

  const widthClass =
    size === 'sm' ? 'max-w-[300px]' : size === 'md' ? 'max-w-[440px]' : 'max-w-[600px]';

  const handleCopyUrl = async () => {
    const url = `${window.location.origin}${buildHomeWidgetUrl(kind, size)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const renderCardBody = () => {
    if (isGroupMode && isGroupLocked && kind !== 'groups_overview') {
      return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Lock className="kadr-muted-text mb-2.5 h-7 w-7 opacity-60" />
          <p className="text-sm font-semibold">Группа защищена паролем</p>
          <p className="kadr-muted-text mt-1 text-xs">
            Откройте приложение «Кадр», чтобы разблокировать данные группы.
          </p>
        </div>
      );
    }

    switch (kind) {
      case 'video_overview':
        return (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="kadr-muted-text text-xs font-medium">
                  {isGroupMode ? activeGroupHeader?.name || 'Группа' : 'Личный хаб'}
                </p>
                <p className="mt-1 font-mono text-4xl font-bold tabular-nums tracking-tight">
                  {stats.total}
                </p>
                <p className="kadr-muted-text mt-0.5 text-xs">
                  {stats.unpublished} в очереди · {stats.published} выложено
                </p>
              </div>
              <span className="kadr-subsurface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                <Film className="kadr-accent-text h-5 w-5" />
              </span>
            </div>

            {size !== 'sm' && (
              <div className="kadr-divider grid grid-cols-2 gap-3 border-t pt-3.5 text-xs">
                <div>
                  <p className="kadr-muted-text text-[11px]">Общий объём</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums">
                    {stats.totalSizeBytes > 0 ? formatFileSize(stats.totalSizeBytes) : '—'}
                  </p>
                </div>
                <div>
                  <p className="kadr-muted-text text-[11px]">Длительность</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums">
                    {stats.totalDurationSec > 0 ? formatDuration(stats.totalDurationSec) : '—'}
                  </p>
                </div>
              </div>
            )}

            {size === 'lg' && stats.total > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="kadr-muted-text">Готовность публикаций</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {Math.round((stats.published / stats.total) * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="kadr-accent-indicator h-full rounded-full transition-all"
                    style={{ width: `${Math.round((stats.published / stats.total) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        );

      case 'groups_overview':
        return (
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="kadr-muted-text text-xs font-medium">Общие группы</p>
                <p className="mt-1 font-mono text-4xl font-bold tabular-nums tracking-tight">
                  {groupRefs.length}
                </p>
                <p className="kadr-muted-text mt-0.5 text-xs">
                  {incomingInvites.length > 0
                    ? `Приглашений: ${incomingInvites.length}`
                    : 'Нет новых приглашений'}
                </p>
              </div>
              <span className="kadr-subsurface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                <Users className="kadr-accent-text h-5 w-5" />
              </span>
            </div>

            {size !== 'sm' && (
              <div className="kadr-divider space-y-2 border-t pt-3">
                {groupRefs.length === 0 ? (
                  <p className="kadr-muted-text text-xs">
                    Пока нет подключённых групп.
                  </p>
                ) : (
                  groupRefs.slice(0, size === 'lg' ? 5 : 3).map((ref) => {
                    const unlocked = Boolean(groupKeys[ref.groupId]);
                    return (
                      <div
                        key={ref.groupId}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{ref.name}</p>
                          <p className="kadr-muted-text text-[11px]">
                            {ref.role === 'owner' ? 'Создатель' : 'Участник'}
                          </p>
                        </div>
                        <span className="kadr-muted-text inline-flex shrink-0 items-center gap-1 text-[11px]">
                          {unlocked ? (
                            <>
                              <Unlock className="h-3 w-3 text-[#15803D] dark:text-emerald-400" />
                              Открыта
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              Ключ
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        );

      case 'publish_progress': {
        const list = size === 'sm' ? networks.slice(0, 3) : networks.slice(0, size === 'lg' ? 8 : 5);
        return (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="kadr-muted-text text-xs font-medium">Прогресс по соцсетям</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums">
                  {stats.published} из {stats.total} видео
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums">
                {stats.total > 0 ? Math.round((stats.published / stats.total) * 100) : 0}%
              </span>
            </div>

            {list.length === 0 ? (
              <p className="kadr-muted-text text-xs">Нет подключённых соцсетей.</p>
            ) : (
              <div className="space-y-2.5">
                {list.map((net) => {
                  const count = networkPublishedCounts[net.id] ?? 0;
                  const pct = stats.total > 0 ? Math.min(100, Math.round((count / stats.total) * 100)) : 0;
                  return (
                    <div key={net.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium">{net.label}</span>
                        <span className="kadr-muted-text font-mono text-[11px] tabular-nums">
                          {count}/{stats.total} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div
                          className="kadr-accent-indicator h-full rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'latest_video': {
        const latest = stats.latest;
        if (!latest) {
          return (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Film className="kadr-muted-text mb-2 h-6 w-6 opacity-50" />
              <p className="text-sm font-semibold">Видео пока нет</p>
              <p className="kadr-muted-text mt-1 text-xs">Добавьте первый ролик в «Кадр».</p>
            </div>
          );
        }
        return (
          <div className="space-y-3">
            <p className="kadr-muted-text text-xs font-medium">Последнее видео</p>
            {latest.thumbnailDataUrl && (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black/20">
                <img
                  src={latest.thumbnailDataUrl}
                  alt={latest.title}
                  className="h-full w-full object-cover"
                />
                {latest.durationSec ? (
                  <span className="absolute right-2 bottom-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {formatDuration(latest.durationSec)}
                  </span>
                ) : null}
              </div>
            )}
            <div>
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{latest.title}</p>
              <p className="kadr-muted-text mt-1 flex items-center gap-1.5 text-[11px]">
                <span>{latest.status === 'published' ? 'Опубликовано' : 'В очереди'}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDateRu(latest.addedAt)}</span>
              </p>
            </div>
            {size === 'lg' && latest.caption && (
              <p className="kadr-muted-text line-clamp-3 text-xs leading-relaxed">
                {latest.caption}
              </p>
            )}
          </div>
        );
      }

      case 'active_group':
        return (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="kadr-muted-text text-xs font-medium">Текущее пространство</p>
                <p className="mt-1 truncate text-lg font-bold">
                  {isGroupMode ? activeGroupHeader?.name || 'Группа' : 'Личный хаб'}
                </p>
              </div>
              <span className="kadr-subsurface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                {isGroupMode ? (
                  <Users className="kadr-accent-text h-5 w-5" />
                ) : (
                  <FolderOpen className="kadr-accent-text h-5 w-5" />
                )}
              </span>
            </div>
            <div className="kadr-divider space-y-1.5 border-t pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="kadr-muted-text">Видео</span>
                <span className="font-mono font-semibold tabular-nums">{stats.total}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="kadr-muted-text">Синхронизация</span>
                <span className="font-medium">{isCloudActive ? 'Облако активно' : 'Локально'}</span>
              </div>
              {isGroupMode && size !== 'sm' && (
                <div className="flex items-center justify-between">
                  <span className="kadr-muted-text">Участников</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {activeGroupMembersCount}
                  </span>
                </div>
              )}
            </div>
          </div>
        );

      case 'recent_activity': {
        const items = size === 'sm' ? recentOpened.slice(0, 2) : recentOpened.slice(0, size === 'lg' ? 5 : 3);
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="kadr-muted-text text-xs font-medium">Недавние просмотры</p>
              <Clock className="kadr-muted-text h-4 w-4" />
            </div>

            {items.length === 0 ? (
              <p className="kadr-muted-text py-3 text-xs">Нет недавних просмотров.</p>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 text-xs">
                    <span className="kadr-subsurface flex h-7 w-7 shrink-0 items-center justify-center rounded-md border">
                      <Play className="h-3 w-3 opacity-70" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="kadr-muted-text text-[10px]">
                        {formatDateRu(item.openedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {size === 'lg' && publishedHistory.length > 0 && (
              <div className="kadr-divider border-t pt-2.5">
                <p className="kadr-muted-text mb-1.5 flex items-center gap-1.5 text-[11px]">
                  <History className="h-3.5 w-3.5" />
                  Выложено ранее: {publishedHistory.length}
                </p>
              </div>
            )}
          </div>
        );
      }
    }
  };

  return (
    <div className="kadr-shell flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className={`w-full ${widthClass} space-y-4 transition-all duration-200`}>
        {/* Standalone Widget Card */}
        <article className="kadr-card rounded-2xl border p-5 shadow-lg">
          {renderCardBody()}
        </article>

        {/* Quick Actions Under Widget */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onOpenApp}
            className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Открыть «Кадр»
          </button>
          <button
            type="button"
            onClick={() => setShowAddHelp((prev) => !prev)}
            className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium"
          >
            <Smartphone className="h-3.5 w-3.5" />
            На экран
          </button>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Скопировано' : 'Ссылка'}
          </button>
        </div>

        {/* Add-to-home-screen guide */}
        {showAddHelp && (
          <div className="kadr-card space-y-2 rounded-xl border p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-semibold">
              <Share2 className="kadr-accent-text h-3.5 w-3.5" />
              Как вынести виджет «{meta.label}» на экран
            </p>
            <p className="kadr-muted-text leading-relaxed">
              {isIOS
                ? 'Нажмите «Поделиться» в Safari → «На экран «Домой»». Этот виджет появится отдельной иконкой и будет открываться сразу в 1 касание.'
                : 'Нажмите меню браузера «⋮» → «Добавить на главный экран». Этот виджет появится на рабочем столе отдельным ярлыком.'}
            </p>
            <p className="kadr-muted-text text-[11px] opacity-80">
              Примечание: браузерные (PWA) виджеты добавляются отдельными мини-окнами по ярлыку. Полноценные живые виджеты прямо поверх обоев доступны только в нативном APK/iOS-приложении.
            </p>
          </div>
        )}

        {/* Compact widget & size switcher */}
        <div className="kadr-card space-y-2.5 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="kadr-muted-text flex items-center gap-1.5 text-[11px] font-medium">
              <LayoutGrid className="h-3 w-3" />
              Виджет и размер
            </span>
            <div className="kadr-segmented inline-flex rounded-md border p-0.5">
              {(['sm', 'md', 'lg'] as HomeWidgetSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeWidget(kind, sz)}
                  className={`h-6 w-7 rounded text-[10px] font-bold transition-colors ${
                    size === sz ? 'kadr-segmented-active' : 'kadr-muted-text'
                  }`}
                >
                  {HOME_WIDGET_SIZE_LABELS[sz].short}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {HOME_WIDGET_LIST.map((wk) => (
              <button
                key={wk}
                type="button"
                onClick={() => onChangeWidget(wk, size)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  kind === wk
                    ? 'kadr-accent-pill'
                    : 'kadr-subsurface border opacity-80 hover:opacity-100'
                }`}
              >
                {HOME_WIDGET_META[wk].shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

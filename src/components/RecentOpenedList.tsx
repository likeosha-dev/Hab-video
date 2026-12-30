import { memo, useEffect, useState } from 'react';
import {
  Clock,
  Film,
  Link2,
  Play,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { RecentOpenedVideo, VideoItem } from '../types/video';
import { getVideoStorageKey } from '../types/video';
import { getVideoThumbnail } from '../utils/videoDb';
import { formatDateRu, formatDuration } from '../utils/videoHelpers';
import { isSafeThumbSrc } from './VideoThumbnail';

interface RecentOpenedListProps {
  items: RecentOpenedVideo[];
  hasSearchFilter: boolean;
  currentGroupId: string | null;
  currentVideos: VideoItem[];
  onOpen: (entry: RecentOpenedVideo) => void;
  onRemove: (entryId: string) => void;
  onClearAll: () => void;
  onResetSearch?: () => void;
}

const RecentVideoThumb = memo(function RecentVideoThumb({
  entry,
  liveThumb,
}: {
  entry: RecentOpenedVideo;
  liveThumb?: string;
}) {
  const [cachedThumb, setCachedThumb] = useState<string | null>(null);
  const directThumb = liveThumb || entry.thumbnailDataUrl || null;

  useEffect(() => {
    if (directThumb) {
      setCachedThumb(null);
      return;
    }
    let active = true;
    getVideoThumbnail(getVideoStorageKey(entry.videoId, entry.groupId))
      .then((res) => {
        if (active && res?.dataUrl) {
          setCachedThumb(res.dataUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [directThumb, entry.videoId, entry.groupId]);

  const rawSrc = directThumb || cachedThumb;
  const src = rawSrc && isSafeThumbSrc(rawSrc) ? rawSrc : null;
  const durationLabel = formatDuration(entry.durationSec);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-[#0F172A]/95">
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-400">
          {entry.sourceType === 'url' ? (
            <Link2 className="h-8 w-8 opacity-75" />
          ) : (
            <Film className="h-8 w-8 opacity-75" />
          )}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/30">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-lg transition-transform duration-150 group-hover:scale-105">
          <Play className="h-5 w-5 translate-x-[1px] fill-current" />
        </span>
      </div>
      {durationLabel && (
        <span className="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
          {durationLabel}
        </span>
      )}
    </div>
  );
});

export const RecentOpenedList = memo(function RecentOpenedList({
  items,
  hasSearchFilter,
  currentGroupId,
  currentVideos,
  onOpen,
  onRemove,
  onClearAll,
  onResetSearch,
}: RecentOpenedListProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (items.length === 0) {
    return (
      <div className="kadr-card flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
        <div className="kadr-badge-muted flex h-12 w-12 items-center justify-center rounded-full">
          <Clock className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#0F172A] dark:text-slate-100">
          {hasSearchFilter
            ? 'По вашему запросу ничего не найдено'
            : 'История открытых видео пока пуста'}
        </h2>
        <p className="kadr-muted-text mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400">
          {hasSearchFilter
            ? 'Попробуйте изменить поиск или сбросить фильтр.'
            : 'Здесь сразу будут отображаться ролики, которые вы открываете для просмотра или через кнопку «Случайный».'}
        </p>
        {hasSearchFilter && onResetSearch && (
          <button
            type="button"
            onClick={onResetSearch}
            className="kadr-control mt-5 inline-flex h-9 items-center rounded-md border px-3.5 text-xs font-semibold transition-colors"
          >
            Сбросить поиск
          </button>
        )}
      </div>
    );
  }

  const liveVideoMap = new Map<string, VideoItem>();
  for (const v of currentVideos) {
    liveVideoMap.set(v.id, v);
  }

  return (
    <div className="space-y-4">
      {!hasSearchFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="kadr-muted-text text-[#64748B] dark:text-slate-400">
            Хранится локально на этом устройстве (до 24 последних роликов).
          </p>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="inline-flex h-8 items-center rounded-md bg-[#DC2626] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
              >
                Подтвердить очистку
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="kadr-control h-8 rounded-md border px-3 text-xs font-medium"
              >
                Отмена
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium text-[#64748B] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Очистить историю
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 min-[560px]:landscape:grid-cols-2 min-[860px]:landscape:grid-cols-3 lg:grid-cols-3 short-landscape:gap-3.5">
        {items.map((entry) => {
          const isSameWorkspace = entry.groupId === currentGroupId;
          const liveVideo = isSameWorkspace ? liveVideoMap.get(entry.videoId) : undefined;
          const isMissingInCurrent = isSameWorkspace && !liveVideo;

          return (
            <article
              key={entry.id}
              className={`kadr-card group relative flex flex-col overflow-hidden rounded-[10px] border transition-colors ${
                isMissingInCurrent ? 'opacity-70' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onOpen(entry)}
                className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <RecentVideoThumb entry={entry} liveThumb={liveVideo?.thumbnailDataUrl} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(entry.id);
                }}
                aria-label={`Убрать «${entry.title}» из истории просмотров`}
                title="Убрать из истории"
                className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-[#DC2626]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex flex-1 flex-col p-3.5">
                <button
                  type="button"
                  onClick={() => onOpen(entry)}
                  className="line-clamp-2 text-left text-sm font-semibold leading-snug text-[#0F172A] transition-colors hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                >
                  {liveVideo?.title || entry.title}
                </button>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 opacity-75" />
                    {formatDateRu(entry.openedAt)}
                  </span>

                  {entry.groupId ? (
                    <span className="kadr-badge-muted inline-flex max-w-[160px] items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium">
                      <Users className="h-3 w-3 shrink-0" />
                      <span className="truncate">{entry.groupName || 'Группа'}</span>
                    </span>
                  ) : (
                    <span className="kadr-badge-muted inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium">
                      Личный хаб
                    </span>
                  )}
                </div>

                {isMissingInCurrent && (
                  <p className="mt-2 text-[11px] font-medium text-[#B91C1C] dark:text-red-300">
                    Это видео удалено или недоступно в текущем списке.
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
});

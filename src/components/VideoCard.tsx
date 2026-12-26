import {
  Check,
  CheckCircle2,
  Circle,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import type { SocialNetwork, VideoItem, VideoPlatform } from '../types/video';
import {
  formatDateRu,
  formatDuration,
  formatFileSize,
  formatPlatformSummaryRu,
  formatRelativeAgeRu,
  getPublishedPlatforms,
  isPublishedAnywhere,
} from '../utils/videoHelpers';
import { VideoThumbnail } from './VideoThumbnail';

export type VideoViewMode = 'grid' | 'compact' | 'list' | 'table';

interface VideoCardProps {
  video: VideoItem;
  networks: SocialNetwork[];
  viewMode: Exclude<VideoViewMode, 'table'>;
  canEdit: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (video: VideoItem) => void;
  onPlay: (video: VideoItem) => void;
  onPublish: (video: VideoItem) => void;
  onTogglePlatform: (video: VideoItem, platform: VideoPlatform) => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
}

function PlatformBadges({
  video,
  networks,
  canEdit,
  onTogglePlatform,
}: {
  video: VideoItem;
  networks: SocialNetwork[];
  canEdit: boolean;
  onTogglePlatform: (video: VideoItem, platform: VideoPlatform) => void;
}) {
  const map = getPublishedPlatforms(video);
  if (networks.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {networks.map((net) => {
        const done = Boolean(map[net.id]);
        const title = canEdit
          ? done
            ? `Выложено в ${net.label} — нажмите, чтобы снять отметку`
            : `Не выложено в ${net.label} — нажмите, чтобы отметить`
          : done
            ? `Выложено в ${net.label}`
            : `Не выложено в ${net.label}`;

        if (!canEdit) {
          return (
            <span
              key={net.id}
              title={title}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                done
                  ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-400'
                  : 'bg-[#F1F5F9] text-[#64748B] dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {done ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              {net.shortLabel}
            </span>
          );
        }

        return (
          <button
            key={net.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlatform(video, net.id);
            }}
            title={title}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              done
                ? 'bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-950/80'
                : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A] dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100'
            }`}
          >
            {done ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
            {net.shortLabel}: {done ? 'да' : 'нет'}
          </button>
        );
      })}
    </div>
  );
}

export function VideoCard({
  video,
  networks,
  viewMode,
  canEdit,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  onPlay,
  onPublish,
  onTogglePlatform,
  onEdit,
  onDelete,
}: VideoCardProps) {
  const map = getPublishedPlatforms(video);
  const allDone = networks.length > 0 && networks.every((n) => Boolean(map[n.id]));
  const anyDone = isPublishedAnywhere(map);
  const ageLabel = formatRelativeAgeRu(video.addedAt);
  const sizeLabel = formatFileSize(video.fileSize);

  const summaryStatus = formatPlatformSummaryRu(map, networks) || 'Не выложено';

  const handlePrimaryAction = () => {
    if (selectionMode && onToggleSelect) {
      onToggleSelect(video);
    } else {
      onPlay(video);
    }
  };

  if (viewMode === 'list') {
    return (
      <article
        onClick={selectionMode ? handlePrimaryAction : undefined}
        className={`flex flex-col gap-4 border-b border-[#E4E7EC] px-4 py-3.5 transition-colors duration-150 last:border-b-0 dark:border-slate-800 sm:flex-row sm:items-center ${
          selectionMode ? 'cursor-pointer' : ''
        } ${
          isSelected
            ? 'bg-[#EFF6FF] dark:bg-blue-950/35'
            : 'bg-white hover:bg-[#FAFBFD] dark:bg-slate-900 dark:hover:bg-slate-800/60'
        }`}
      >
        {selectionMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.(video);
            }}
            aria-label={isSelected ? `Снять выбор с «${video.title}»` : `Выбрать «${video.title}»`}
            aria-pressed={isSelected}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
              isSelected
                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                : 'border-[#CBD5E1] bg-white text-transparent hover:border-[#1D4ED8] dark:border-slate-600 dark:bg-slate-800'
            }`}
          >
            <Check className="h-4 w-4" />
          </button>
        )}

        <div className="w-full shrink-0 sm:w-40">
          <VideoThumbnail video={video} onPlay={handlePrimaryAction} compact />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <PlatformBadges
              video={video}
              networks={networks}
              canEdit={canEdit}
              onTogglePlatform={onTogglePlatform}
            />
            {sizeLabel && (
              <span className="font-mono text-[#64748B] tabular-nums dark:text-slate-400">{sizeLabel}</span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              if (selectionMode) e.stopPropagation();
              handlePrimaryAction();
            }}
            className="mt-1.5 block max-w-full truncate text-left text-[15px] font-semibold text-[#0F172A] transition-colors hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
          >
            {video.title}
          </button>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#64748B] tabular-nums dark:text-slate-400">
            <span>
              Добавлено:{' '}
              <span className="font-mono text-[#334155] dark:text-slate-200">
                {formatDateRu(video.addedAt)}
              </span>
              {ageLabel && <span className="text-[#94A3B8] dark:text-slate-500"> ({ageLabel})</span>}
            </span>
            {anyDone && video.publishedAt && (
              <span>
                Выложено ({summaryStatus}):{' '}
                <span className="font-mono text-[#15803D] dark:text-emerald-400">
                  {formatDateRu(video.publishedAt)}
                </span>
              </span>
            )}
          </div>
        </div>

        {canEdit && (
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
            <button
              type="button"
              onClick={() => onPublish(video)}
              className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {allDone ? 'Статус' : 'Выложить'}
            </button>

            <button
              type="button"
              onClick={() => onEdit(video)}
              aria-label={`Редактировать «${video.title}»`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Редактировать"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(video)}
              aria-label={`Удалить «${video.title}»`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] text-[#64748B] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
              title="Удалить"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </article>
    );
  }

  if (viewMode === 'compact') {
    return (
      <article
        onClick={selectionMode ? handlePrimaryAction : undefined}
        className={`kadr-card relative flex flex-col overflow-hidden rounded-lg border transition-colors duration-150 ${
          selectionMode ? 'cursor-pointer' : ''
        } ${
          isSelected
            ? 'kadr-selected border-[#1D4ED8] bg-[#EFF6FF]/40 ring-2 ring-[#1D4ED8]/20 dark:border-blue-500 dark:bg-blue-950/30 dark:ring-blue-500/20'
            : 'border-[#E4E7EC] bg-white hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        }`}
      >
        <div className="relative">
          <VideoThumbnail video={video} onPlay={handlePrimaryAction} />
          {selectionMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect?.(video);
              }}
              aria-label={isSelected ? `Снять выбор с «${video.title}»` : `Выбрать «${video.title}»`}
              aria-pressed={isSelected}
              className={`absolute top-2 left-2 z-10 flex h-6 w-6 items-center justify-center rounded border shadow-sm transition-colors ${
                isSelected
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                  : 'border-white/80 bg-black/45 text-transparent hover:bg-black/65'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-2.5">
          <button
            type="button"
            onClick={(e) => {
              if (selectionMode) e.stopPropagation();
              handlePrimaryAction();
            }}
            className="line-clamp-2 text-left text-xs font-semibold leading-snug text-[#0F172A] transition-colors hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
          >
            {video.title}
          </button>

          <div className="mt-auto flex items-center justify-between gap-1.5 pt-0.5">
            <PlatformBadges
              video={video}
              networks={networks}
              canEdit={canEdit}
              onTogglePlatform={onTogglePlatform}
            />
            {canEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPublish(video);
                }}
                aria-label={`Выложить «${video.title}»`}
                title={allDone ? 'Изменить статус' : 'Выложить'}
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                  allDone
                    ? 'border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    : 'kadr-btn-primary bg-[#1D4ED8] text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                <Send className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={selectionMode ? handlePrimaryAction : undefined}
      className={`kadr-card relative flex flex-col overflow-hidden rounded-[10px] border transition-colors duration-150 ${
        selectionMode ? 'cursor-pointer' : ''
      } ${
        isSelected
          ? 'kadr-selected border-[#1D4ED8] bg-[#EFF6FF]/40 ring-2 ring-[#1D4ED8]/20 dark:border-blue-500 dark:bg-blue-950/30 dark:ring-blue-500/20'
          : 'border-[#E4E7EC] bg-white hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
      }`}
    >
      <div className="relative">
        <VideoThumbnail video={video} onPlay={handlePrimaryAction} />
        {selectionMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.(video);
            }}
            aria-label={isSelected ? `Снять выбор с «${video.title}»` : `Выбрать «${video.title}»`}
            aria-pressed={isSelected}
            className={`absolute top-2.5 left-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-md border shadow-sm transition-colors ${
              isSelected
                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                : 'border-white/80 bg-black/45 text-transparent hover:bg-black/65'
            }`}
          >
            <Check className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <PlatformBadges
            video={video}
            networks={networks}
            canEdit={canEdit}
            onTogglePlatform={onTogglePlatform}
          />
          {sizeLabel && (
            <span className="truncate font-mono text-[#64748B] tabular-nums dark:text-slate-400">
              {sizeLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            if (selectionMode) e.stopPropagation();
            handlePrimaryAction();
          }}
          className="mt-2.5 line-clamp-2 text-left text-[15px] font-semibold leading-snug text-[#0F172A] transition-colors hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
        >
          {video.title}
        </button>

        {video.caption && (
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#64748B] dark:text-slate-400">
            {video.caption}
          </p>
        )}

        {video.tags.length > 0 && (
          <p className="mt-2 truncate text-xs text-[#64748B] dark:text-slate-400">
            {video.tags.join(' · ')}
          </p>
        )}

        <div className="min-h-4 flex-1" />

        <div className="space-y-1 border-t border-[#F1F5F9] pt-3 text-xs tabular-nums dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-[#64748B] dark:text-slate-400">
            <span>Добавлено</span>
            <span className="font-mono text-[#334155] dark:text-slate-200">
              {formatDateRu(video.addedAt)}
            </span>
          </div>
          {networks.slice(0, 4).map((net) => {
            const date = map[net.id];
            return (
              <div
                key={net.id}
                className="flex items-center justify-between gap-2 text-[#64748B] dark:text-slate-400"
              >
                <span className="truncate">{net.label}</span>
                <span
                  className={`shrink-0 font-mono ${
                    date
                      ? 'text-[#15803D] dark:text-emerald-400'
                      : 'text-[#94A3B8] dark:text-slate-500'
                  }`}
                >
                  {date ? formatDateRu(date, false) : 'Не выложено'}
                </span>
              </div>
            );
          })}
          {networks.length > 4 && (
            <div className="flex items-center justify-between gap-2 text-[#64748B] dark:text-slate-400">
              <span>Ещё площадок: {networks.length - 4}</span>
              <span className="font-mono">
                {networks.slice(4).filter((n) => Boolean(map[n.id])).length}/{networks.length - 4}
              </span>
            </div>
          )}
        </div>

        {canEdit && (
          <div className="mt-3.5 flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onPublish(video)}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap ${
                allDone
                  ? 'border border-[#E4E7EC] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  : 'kadr-btn-primary bg-[#1D4ED8] text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              {allDone ? 'Статус' : anyDone ? 'Довыложить' : 'Выложить'}
            </button>

            <button
              type="button"
              onClick={() => onEdit(video)}
              aria-label={`Редактировать «${video.title}»`}
              title="Редактировать"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E4E7EC] text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDelete(video)}
              aria-label={`Удалить «${video.title}»`}
              title="Удалить"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E4E7EC] text-[#64748B] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

interface VideoTableRowProps {
  video: VideoItem;
  networks: SocialNetwork[];
  canEdit: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (video: VideoItem) => void;
  onPlay: (video: VideoItem) => void;
  onPublish: (video: VideoItem) => void;
  onTogglePlatform: (video: VideoItem, platform: VideoPlatform) => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
}

export function VideoTableRow({
  video,
  networks,
  canEdit,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  onPlay,
  onPublish,
  onTogglePlatform,
  onEdit,
  onDelete,
}: VideoTableRowProps) {
  const map = getPublishedPlatforms(video);
  const allDone = networks.length > 0 && networks.every((n) => Boolean(map[n.id]));
  const durationLabel = formatDuration(video.durationSec);
  const sizeLabel = formatFileSize(video.fileSize);

  const handlePrimaryAction = () => {
    if (selectionMode && onToggleSelect) {
      onToggleSelect(video);
    } else {
      onPlay(video);
    }
  };

  const renderPlatformCell = (net: SocialNetwork) => {
    const date = map[net.id];
    const done = Boolean(date);
    if (!canEdit) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
            done
              ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'bg-[#F1F5F9] text-[#64748B] dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          {done ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
          {done ? formatDateRu(date, false) : 'Нет'}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onTogglePlatform(video, net.id);
        }}
        title={done ? `Снять отметку для ${net.label}` : `Отметить выложенным в ${net.label}`}
        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
          done
            ? 'bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-950/80'
            : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A] dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100'
        }`}
      >
        {done ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
        {done ? formatDateRu(date, false) : 'Нет'}
      </button>
    );
  };

  return (
    <tr
      onClick={selectionMode ? handlePrimaryAction : undefined}
      className={`border-b border-[#E4E7EC] last:border-b-0 transition-colors dark:border-slate-800 ${
        selectionMode ? 'cursor-pointer' : ''
      } ${
        isSelected
          ? 'bg-[#EFF6FF] dark:bg-blue-950/35'
          : 'bg-white hover:bg-[#FAFBFD] dark:bg-slate-900 dark:hover:bg-slate-800/50'
      }`}
    >
      {selectionMode && (
        <td className="w-10 py-2.5 pr-1 pl-3.5 align-middle">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.(video);
            }}
            aria-label={isSelected ? `Снять выбор с «${video.title}»` : `Выбрать «${video.title}»`}
            aria-pressed={isSelected}
            className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
              isSelected
                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                : 'border-[#CBD5E1] bg-white text-transparent hover:border-[#1D4ED8] dark:border-slate-600 dark:bg-slate-800'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </td>
      )}

      <td className="min-w-[220px] max-w-[360px] py-2.5 pr-3 pl-4 align-middle">
        <div className="flex items-center gap-3">
          <div className="w-16 shrink-0">
            <VideoThumbnail video={video} onPlay={handlePrimaryAction} compact />
          </div>
          <div className="min-w-0">
            <button
              type="button"
              onClick={(e) => {
                if (selectionMode) e.stopPropagation();
                handlePrimaryAction();
              }}
              className="block max-w-full truncate text-left text-xs font-semibold text-[#0F172A] transition-colors hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
            >
              {video.title}
            </button>
            {video.tags.length > 0 && (
              <p className="mt-0.5 truncate text-[11px] text-[#94A3B8] dark:text-slate-500">
                {video.tags.join(' · ')}
              </p>
            )}
          </div>
        </div>
      </td>

      {networks.map((net) => (
        <td key={net.id} className="px-3 py-2.5 align-middle">
          {renderPlatformCell(net)}
        </td>
      ))}

      <td className="px-3 py-2.5 align-middle font-mono text-xs text-[#475569] tabular-nums whitespace-nowrap dark:text-slate-300">
        {durationLabel || '—'}
      </td>

      <td className="px-3 py-2.5 align-middle font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap dark:text-slate-400">
        {sizeLabel || '—'}
      </td>

      <td className="px-3 py-2.5 align-middle font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap dark:text-slate-400">
        {formatDateRu(video.addedAt, false)}
      </td>

      {canEdit && (
        <td className="py-2.5 pr-4 pl-2 text-right align-middle whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPublish(video);
              }}
              title={allDone ? 'Изменить статус' : 'Выложить'}
              aria-label={`Выложить «${video.title}»`}
              className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                allDone
                  ? 'border border-[#E4E7EC] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  : 'kadr-btn-primary bg-[#1D4ED8] text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              <Send className="h-3 w-3" />
              {allDone ? 'Статус' : 'Выложить'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(video);
              }}
              title="Редактировать"
              aria-label={`Редактировать «${video.title}»`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E7EC] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(video);
              }}
              title="Удалить"
              aria-label={`Удалить «${video.title}»`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E7EC] text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}

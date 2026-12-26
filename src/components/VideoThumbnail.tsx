import { useEffect, useState } from 'react';
import { Film, Play } from 'lucide-react';
import type { VideoItem } from '../types/video';
import { PLATFORM_LABELS } from '../types/video';
import {
  getVideoBlob,
  getVideoThumbnail,
  saveVideoThumbnail,
  THUMBNAIL_VERSION,
} from '../utils/videoDb';
import {
  captureThumbnailFromUrl,
  extractVideoMetadata,
  formatDuration,
  getHostLabel,
  parseVideoUrl,
} from '../utils/videoHelpers';

interface VideoThumbnailProps {
  video: VideoItem;
  onPlay: () => void;
  compact?: boolean;
}

const memoryThumbCache = new Map<string, string>();
const inFlightThumbTasks = new Map<string, Promise<string | undefined>>();

async function resolveVideoCover(video: VideoItem): Promise<string | undefined> {
  const existing = memoryThumbCache.get(video.id);
  if (existing) return existing;

  const running = inFlightThumbTasks.get(video.id);
  if (running) return running;

  const task = (async () => {
    try {
      const stored = await getVideoThumbnail(video.id);
      if (stored && stored.v >= THUMBNAIL_VERSION && stored.dataUrl) {
        memoryThumbCache.set(video.id, stored.dataUrl);
        return stored.dataUrl;
      }

      if (video.sourceType === 'file') {
        const blob = await getVideoBlob(video.id);
        if (!blob) return stored?.dataUrl;
        const meta = await extractVideoMetadata(blob);
        if (meta.thumbnailDataUrl) {
          memoryThumbCache.set(video.id, meta.thumbnailDataUrl);
          await saveVideoThumbnail(video.id, meta.thumbnailDataUrl).catch(() => {});
          return meta.thumbnailDataUrl;
        }
        return stored?.dataUrl;
      }

      const parsed = parseVideoUrl(video.videoUrl);
      if (parsed.kind === 'direct-video' && video.videoUrl) {
        const dataUrl = await captureThumbnailFromUrl(video.videoUrl);
        if (dataUrl) {
          memoryThumbCache.set(video.id, dataUrl);
          await saveVideoThumbnail(video.id, dataUrl).catch(() => {});
          return dataUrl;
        }
      }
      return stored?.dataUrl;
    } catch {
      return undefined;
    } finally {
      inFlightThumbTasks.delete(video.id);
    }
  })();

  inFlightThumbTasks.set(video.id, task);
  return task;
}

export function VideoThumbnail({ video, onPlay, compact = false }: VideoThumbnailProps) {
  const [imgError, setImgError] = useState(false);
  const [resolvedThumb, setResolvedThumb] = useState<string | undefined>(() =>
    memoryThumbCache.get(video.id),
  );

  const parsed = video.sourceType === 'url' ? parseVideoUrl(video.videoUrl) : null;

  useEffect(() => {
    setImgError(false);
    const cached = memoryThumbCache.get(video.id);
    if (cached) {
      setResolvedThumb(cached);
      return;
    }
    if (parsed?.thumbnailUrl) {
      setResolvedThumb(undefined);
      return;
    }

    let cancelled = false;
    void resolveVideoCover(video).then((dataUrl) => {
      if (!cancelled && dataUrl) {
        setResolvedThumb(dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [video.id, video.sourceType, video.videoUrl, parsed?.thumbnailUrl]);

  const thumbSrc = !imgError
    ? resolvedThumb || parsed?.thumbnailUrl || video.thumbnailDataUrl || undefined
    : undefined;
  const durationLabel = formatDuration(video.durationSec);
  const hostLabel = video.sourceType === 'url' ? getHostLabel(video.videoUrl) : '';

  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`Открыть видео «${video.title}»`}
      className={`group relative block w-full overflow-hidden bg-[#111827] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
        compact ? 'aspect-video rounded-md' : 'aspect-video rounded-t-[10px]'
      }`}
    >
      {thumbSrc ? (
        <img
          src={thumbSrc}
          alt={video.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
        />
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#172033] p-4">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Film className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {video.sourceType === 'file'
                ? 'Локальный файл'
                : hostLabel || PLATFORM_LABELS[video.platform]}
            </span>
          </div>
          {!compact && (
            <p className="line-clamp-2 pr-10 text-sm font-medium leading-snug text-slate-100">
              {video.title}
            </p>
          )}
        </div>
      )}

      {/* Light scrim when a cover frame is visible so the photo stays clear */}
      <div
        className={`absolute inset-0 transition-opacity duration-200 ${
          thumbSrc
            ? 'bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-70 group-hover:opacity-90'
            : 'bg-gradient-to-t from-black/60 via-black/15 to-transparent opacity-80 group-hover:opacity-100'
        }`}
      />

      {/* Center play affordance */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={`flex items-center justify-center rounded-full text-[#0F172A] shadow-sm transition-transform duration-200 ease-out group-hover:scale-105 ${
            thumbSrc ? 'bg-white/80 backdrop-blur-[1px] group-hover:bg-white/95' : 'bg-white/95'
          } ${compact ? 'h-8 w-8' : 'h-10 w-10'}`}
        >
          <Play
            className={
              compact ? 'ml-0.5 h-3.5 w-3.5 fill-current' : 'ml-0.5 h-4 w-4 fill-current'
            }
          />
        </span>
      </div>

      {/* Bottom meta inside preview */}
      <div className="absolute right-2.5 bottom-2 flex items-center gap-1.5 text-[11px] font-medium text-white tabular-nums">
        {durationLabel && (
          <span className="rounded bg-black/75 px-1.5 py-0.5 font-mono">
            {durationLabel}
          </span>
        )}
      </div>
    </button>
  );
}

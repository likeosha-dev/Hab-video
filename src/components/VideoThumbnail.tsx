import { memo, useEffect, useMemo, useState } from 'react';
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
  storageKey?: string;
}

const memoryThumbCache = new Map<string, string>();
const inFlightThumbTasks = new Map<string, Promise<string | undefined>>();

export function isSafeThumbSrc(src?: string): boolean {
  if (!src || typeof src !== 'string') return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) {
    return true;
  }
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:' && parsed.hostname === 'i.ytimg.com';
  } catch {
    return false;
  }
}

export function clearThumbMemoryCache(prefix = 'group_'): void {
  for (const key of Array.from(memoryThumbCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryThumbCache.delete(key);
    }
  }
}

const MAX_CONCURRENT_THUMB_DECODES = 2;
let activeThumbDecodes = 0;
const thumbDecodeQueue: Array<() => void> = [];

function runThumbDecodeTask<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeThumbDecodes += 1;
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeThumbDecodes = Math.max(0, activeThumbDecodes - 1);
          const next = thumbDecodeQueue.shift();
          if (next) next();
        });
    };

    if (activeThumbDecodes < MAX_CONCURRENT_THUMB_DECODES) {
      start();
    } else {
      thumbDecodeQueue.push(start);
    }
  });
}

async function resolveVideoCover(video: VideoItem, cacheKey: string): Promise<string | undefined> {
  if (video.thumbnailDataUrl) {
    if (!isSafeThumbSrc(video.thumbnailDataUrl)) return undefined;
    memoryThumbCache.set(cacheKey, video.thumbnailDataUrl);
    return video.thumbnailDataUrl;
  }

  const existing = memoryThumbCache.get(cacheKey);
  if (existing) return existing;

  const running = inFlightThumbTasks.get(cacheKey);
  if (running) return running;

  const task = (async () => {
    try {
      const stored = await getVideoThumbnail(cacheKey);
      if (stored && stored.v >= THUMBNAIL_VERSION && stored.dataUrl) {
        memoryThumbCache.set(cacheKey, stored.dataUrl);
        return stored.dataUrl;
      }

      if (video.sourceType === 'file') {
        return await runThumbDecodeTask(async () => {
          const blob = await getVideoBlob(cacheKey);
          if (!blob) return stored?.dataUrl;
          const meta = await extractVideoMetadata(blob);
          if (meta.thumbnailDataUrl) {
            memoryThumbCache.set(cacheKey, meta.thumbnailDataUrl);
            await saveVideoThumbnail(cacheKey, meta.thumbnailDataUrl).catch(() => {});
            return meta.thumbnailDataUrl;
          }
          return stored?.dataUrl;
        });
      }

      const parsed = parseVideoUrl(video.videoUrl);
      if (parsed.kind === 'direct-video' && video.videoUrl) {
        return await runThumbDecodeTask(async () => {
          const dataUrl = await captureThumbnailFromUrl(video.videoUrl!);
          if (dataUrl) {
            memoryThumbCache.set(cacheKey, dataUrl);
            await saveVideoThumbnail(cacheKey, dataUrl).catch(() => {});
            return dataUrl;
          }
          return stored?.dataUrl;
        });
      }
      return stored?.dataUrl;
    } catch {
      return undefined;
    } finally {
      inFlightThumbTasks.delete(cacheKey);
    }
  })();

  inFlightThumbTasks.set(cacheKey, task);
  return task;
}

export const VideoThumbnail = memo(function VideoThumbnail({
  video,
  onPlay,
  compact = false,
  storageKey,
}: VideoThumbnailProps) {
  const effectiveKey = storageKey || video.id;
  const [imgError, setImgError] = useState(false);
  const [resolvedThumb, setResolvedThumb] = useState<string | undefined>(() => {
    if (video.thumbnailDataUrl && isSafeThumbSrc(video.thumbnailDataUrl)) {
      return video.thumbnailDataUrl;
    }
    return memoryThumbCache.get(effectiveKey);
  });

  const parsed = useMemo(
    () => (video.sourceType === 'url' ? parseVideoUrl(video.videoUrl) : null),
    [video.sourceType, video.videoUrl],
  );

  useEffect(() => {
    setImgError(false);
    if (video.thumbnailDataUrl) {
      setResolvedThumb(isSafeThumbSrc(video.thumbnailDataUrl) ? video.thumbnailDataUrl : undefined);
      return;
    }
    const cached = memoryThumbCache.get(effectiveKey);
    if (cached) {
      setResolvedThumb(cached);
      return;
    }
    if (parsed?.thumbnailUrl) {
      setResolvedThumb(undefined);
      return;
    }

    let cancelled = false;
    void resolveVideoCover(video, effectiveKey).then((dataUrl) => {
      if (!cancelled && dataUrl) {
        setResolvedThumb(dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveKey, video.id, video.sourceType, video.videoUrl, video.thumbnailDataUrl, parsed?.thumbnailUrl]);

  const rawThumbSrc = resolvedThumb || parsed?.thumbnailUrl || video.thumbnailDataUrl || undefined;
  const thumbSrc = !imgError && isSafeThumbSrc(rawThumbSrc) ? rawThumbSrc : undefined;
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
          loading={thumbSrc.startsWith('http') ? 'lazy' : 'eager'}
          decoding="async"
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
            thumbSrc ? 'bg-white/85 group-hover:bg-white' : 'bg-white/95'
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
});

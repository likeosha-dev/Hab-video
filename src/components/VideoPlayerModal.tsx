import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Pencil,
  Send,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { SocialNetwork, VideoItem, VideoPlatform } from '../types/video';
import { getVideoBlob } from '../utils/videoDb';
import {
  copyToClipboard,
  formatDateRu,
  formatFileSize,
  getPublishedPlatforms,
  isPublishedAnywhere,
  isSafeHttpUrl,
  parseVideoUrl,
  triggerBlobDownload,
} from '../utils/videoHelpers';

interface VideoPlayerModalProps {
  video: VideoItem | null;
  networks: SocialNetwork[];
  canEdit: boolean;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
  onTogglePlatform: (video: VideoItem, platform: VideoPlatform) => void;
  onPickRandomUnpublished?: () => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
}

export function VideoPlayerModal({
  video,
  networks,
  canEdit,
  onClose,
  onPublish,
  onTogglePlatform,
  onPickRandomUnpublished,
  onEdit,
  onDelete,
}: VideoPlayerModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoadingBlob, setIsLoadingBlob] = useState(false);
  const [blobError, setBlobError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!video || video.sourceType !== 'file') {
      setBlobUrl(null);
      setBlobError(false);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setIsLoadingBlob(true);
    setBlobError(false);

    getVideoBlob(video.id)
      .then((blob) => {
        if (!active) return;
        if (!blob) {
          setBlobError(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setBlobError(true);
      })
      .finally(() => {
        if (active) setIsLoadingBlob(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [video]);

  if (!video) return null;

  const platformMap = getPublishedPlatforms(video);
  const allPublished = networks.length > 0 && networks.every((n) => Boolean(platformMap[n.id]));
  const anyPublished = isPublishedAnywhere(platformMap);
  const parsed = video.sourceType === 'url' ? parseVideoUrl(video.videoUrl) : null;
  const postText = [video.title, video.caption].filter(Boolean).join('\n\n');

  const handleCopy = async () => {
    const ok = await copyToClipboard(postText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadFile = async () => {
    const blob = await getVideoBlob(video.id);
    if (!blob) {
      setBlobError(true);
      return;
    }
    triggerBlobDownload(blob, video.fileName || `${video.title}.mp4`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px] dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-video w-full shrink-0 bg-[#0B1120]">
          {video.sourceType === 'file' ? (
            isLoadingBlob ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-300">
                Загрузка видео...
              </div>
            ) : blobUrl ? (
              <video
                src={blobUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-slate-300">
                <p>
                  {blobError
                    ? 'Не удалось загрузить локальный файл из памяти браузера.'
                    : 'Видеофайл недоступен.'}
                </p>
              </div>
            )
          ) : parsed?.kind === 'direct-video' && parsed.embedUrl ? (
            <video
              src={parsed.embedUrl}
              controls
              autoPlay
              playsInline
              className="h-full w-full bg-black object-contain"
            />
          ) : parsed?.embedUrl ? (
            <iframe
              src={parsed.embedUrl}
              title={video.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-slate-200">
              <p className="text-sm text-slate-300">
                Эту ссылку нельзя встроить напрямую, но её можно открыть в новой вкладке.
              </p>
              {video.videoUrl && isSafeHttpUrl(video.videoUrl) && (
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                >
                  <ExternalLink className="h-4 w-4" />
                  Открыть видео
                </a>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть плеер"
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="text-[#64748B] tabular-nums dark:text-slate-400">
              Добавлено:{' '}
              <span className="font-mono text-[#334155] dark:text-slate-200">
                {formatDateRu(video.addedAt)}
              </span>
            </span>
            {video.fileSize ? (
              <>
                <span className="text-[#CBD5E1] dark:text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono text-[#64748B] tabular-nums dark:text-slate-400">
                  {formatFileSize(video.fileSize)}
                </span>
              </>
            ) : null}
          </div>

          <h2 id="player-modal-title" className="mt-2 text-xl font-semibold text-[#0F172A] dark:text-slate-100">
            {video.title}
          </h2>

          {networks.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {networks.map((net) => {
                const date = platformMap[net.id];
                const done = Boolean(date);
                return (
                  <button
                    key={net.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => onTogglePlatform(video, net.id)}
                    title={
                      canEdit
                        ? done
                          ? `Снять отметку для ${net.label}`
                          : `Отметить выложенным в ${net.label}`
                        : undefined
                    }
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      done
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-300'
                        : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#475569] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                    } ${canEdit ? 'hover:opacity-85' : 'cursor-default'}`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-slate-500" />
                      )}
                      <span className="truncate">
                        {net.label}: {done ? 'выложено' : 'не выложено'}
                      </span>
                    </span>
                    {date && (
                      <span className="shrink-0 font-mono text-[11px] opacity-80 tabular-nums">
                        {formatDateRu(date)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {video.caption && (
            <div className="mt-4 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Текст поста</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] dark:text-blue-400 dark:hover:text-blue-300"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Скопировать
                    </>
                  )}
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                {video.caption}
              </p>
            </div>
          )}

          {video.tags.length > 0 && (
            <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">{video.tags.join(' · ')}</p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {video.sourceType === 'file' && !blobError && (
                <button
                  type="button"
                  onClick={() => void handleDownloadFile()}
                  disabled={isLoadingBlob}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать
                </button>
              )}
              {video.sourceType === 'url' && video.videoUrl && isSafeHttpUrl(video.videoUrl) && (
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={parsed?.kind === 'direct-video' ? true : undefined}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {parsed?.kind === 'direct-video' ? (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      Скачать
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" />
                      Открыть ссылку
                    </>
                  )}
                </a>
              )}
              {onPickRandomUnpublished && (
                <button
                  type="button"
                  onClick={onPickRandomUnpublished}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Другой
                </button>
              )}
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPublish(video);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Send className="h-3.5 w-3.5" />
                  {allPublished ? 'Статус' : anyPublished ? 'Довыложить' : 'Выложить'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(video);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Изменить
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(video);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Удалить
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

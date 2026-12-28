import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { SocialNetwork, VideoItem, VideoPlatform } from '../types/video';
import { getNetworkLabel } from '../types/video';
import { getVideoBlob, isBlobReadable } from '../utils/videoDb';
import {
  copyToClipboard,
  formatDateRu,
  getPublishedPlatforms,
  isPublishedAnywhere,
  triggerBlobDownload,
} from '../utils/videoHelpers';
import { triggerFeedback } from '../utils/feedback';

interface PublishModalProps {
  video: VideoItem | null;
  networks: SocialNetwork[];
  canDownload?: boolean;
  canDeleteVideo?: boolean;
  storageKey?: string;
  onDownloadGroupBlob?: (video: VideoItem) => Promise<Blob>;
  onClose: () => void;
  onOpenSettings: () => void;
  onSetPlatformPublished: (
    videoId: string,
    platform: VideoPlatform,
    isPublished: boolean,
  ) => void;
  onSetAllPublished: (videoId: string, isPublished: boolean) => void;
  onDeleteAfterPublish: (video: VideoItem) => void;
}

export function PublishModal({
  video,
  networks,
  canDownload = true,
  canDeleteVideo = true,
  storageKey,
  onDownloadGroupBlob,
  onClose,
  onOpenSettings,
  onSetPlatformPublished,
  onSetAllPublished,
  onDeleteAfterPublish,
}: PublishModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!video) return;
    setCopied(false);
    setDownloading(false);
    setNotice(null);
  }, [video?.id]);

  if (!video) return null;

  const platformMap = getPublishedPlatforms(video);
  const allPublished = networks.length > 0 && networks.every((n) => Boolean(platformMap[n.id]));
  const anyPublished = isPublishedAnywhere(platformMap);
  const postText = [video.title, video.caption].filter(Boolean).join('\n\n');

  const handleCopyText = async () => {
    const ok = await copyToClipboard(postText);
    if (ok) {
      triggerFeedback('success');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      triggerFeedback('error');
    }
  };

  const handleDownload = async () => {
    if (!canDownload) return;
    setNotice(null);
    setDownloading(true);
    try {
      let blob = await getVideoBlob(storageKey || video.id);
      if (blob && !(await isBlobReadable(blob))) {
        blob = null;
      }
      if (!blob && onDownloadGroupBlob) {
        blob = await onDownloadGroupBlob(video);
      }
      if (!blob) {
        triggerFeedback('error');
        setNotice('Файл видео не найден в памяти этого браузера.');
        return;
      }
      const safeDownloadName = (video.fileName || `${video.title}.mp4`).replace(
        /[\\/:*?"<>|\u0000-\u001f]/g,
        '_',
      );
      triggerBlobDownload(blob, safeDownloadName || 'video.mp4');
      triggerFeedback('success');
    } catch (err) {
      triggerFeedback('error');
      setNotice(err instanceof Error ? err.message : 'Не удалось скачать видео.');
    } finally {
      setDownloading(false);
    }
  };

  const handleTogglePlatform = (platformId: string) => {
    const nextPublished = !platformMap[platformId];
    onSetPlatformPublished(video.id, platformId, nextPublished);
    if (nextPublished) {
      void copyToClipboard(postText);
    }
    triggerFeedback('toggle');
    const label = getNetworkLabel(networks, platformId);
    setNotice(
      nextPublished
        ? `Отмечено: выложено в ${label}. Текст скопирован.`
        : `Отметка «${label}» снята.`,
    );
  };

  const handleToggleAll = () => {
    const nextPublished = !allPublished;
    onSetAllPublished(video.id, nextPublished);
    if (nextPublished) {
      void copyToClipboard(postText);
    }
    triggerFeedback(nextPublished ? 'success' : 'toggle');
    setNotice(
      nextPublished
        ? 'Отмечено: выложено во все соцсети. Текст скопирован.'
        : 'Все отметки соцсетей сняты.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div>
            <h2 id="publish-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
              Выложить видео
            </h2>
            <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Выберите площадку — она сразу отметится как выложенная
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {networks.length === 0 ? (
            <div className="kadr-subsurface rounded-lg border border-dashed p-4 text-center">
              <p className="kadr-muted-text text-xs text-[#475569] dark:text-slate-300">
                Список соцсетей пуст. Добавьте нужные площадки в настройках.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="kadr-btn-primary mt-3 inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold"
              >
                <Settings className="h-3.5 w-3.5" />
                Настроить соцсети
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {networks.map((net) => {
                  const publishedDate = platformMap[net.id];
                  const isDone = Boolean(publishedDate);
                  return (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => handleTogglePlatform(net.id)}
                      className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                        isDone
                          ? 'border-[#86EFAC] bg-[#F0FDF4] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70'
                          : 'kadr-control'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#0F172A] dark:text-white">
                          {net.label}
                        </span>
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-[#94A3B8] dark:text-slate-500" />
                        )}
                      </div>
                      <span
                        className={`mt-1 text-[11px] font-medium ${
                          isDone
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : 'kadr-muted-text text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        {isDone ? 'Выложено' : 'Нажмите, чтобы отметить'}
                      </span>
                      {publishedDate && (
                        <span className="kadr-muted-text mt-0.5 font-mono text-[10px] text-[#64748B] tabular-nums dark:text-slate-400">
                          {formatDateRu(publishedDate, false)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {networks.length > 1 && (
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors ${
                    allPublished
                      ? 'kadr-control border'
                      : 'kadr-btn-primary'
                  }`}
                >
                  {allPublished ? (
                    'Снять все отметки'
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Выложить во все ({networks.length})
                    </>
                  )}
                </button>
              )}
            </>
          )}

          {/* Download file + Copy caption */}
          <div className="kadr-divider space-y-2.5 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {video.sourceType === 'file' && canDownload && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownload()}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? 'Расшифровка...' : 'Скачать видео'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
              >
                <Settings className="h-3.5 w-3.5" />
                Соцсети
              </button>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#475569] dark:text-slate-300">
                  Текст публикации
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="kadr-accent-text inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] transition-colors hover:text-[#1E40AF] dark:text-blue-400 dark:hover:text-blue-300"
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
              <div className="kadr-subsurface max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                {postText}
              </div>
            </div>
          </div>

          {notice && (
            <p className="rounded-md bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#166534] dark:bg-emerald-950/40 dark:text-emerald-300">
              {notice}
            </p>
          )}
        </div>

        <div className="kadr-modal-band kadr-divider flex flex-wrap items-center justify-between gap-2 border-t px-4 py-4 sm:px-6">
          {anyPublished && canDeleteVideo ? (
            <button
              type="button"
              onClick={() => {
                onDeleteAfterPublish(video);
                onClose();
              }}
              className="kadr-control inline-flex h-10 items-center gap-1.5 rounded-md border border-[#FECACA]/80 px-3.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {allPublished ? 'Удалить видео' : 'Удалить из хаба'}
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="kadr-btn-primary h-10 rounded-md px-5 text-sm font-semibold transition-colors"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

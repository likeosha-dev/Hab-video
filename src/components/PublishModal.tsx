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
import { getVideoBlob } from '../utils/videoDb';
import {
  copyToClipboard,
  formatDateRu,
  getPublishedPlatforms,
  isPublishedAnywhere,
  triggerBlobDownload,
} from '../utils/videoHelpers';

interface PublishModalProps {
  video: VideoItem | null;
  networks: SocialNetwork[];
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
  onClose,
  onOpenSettings,
  onSetPlatformPublished,
  onSetAllPublished,
  onDeleteAfterPublish,
}: PublishModalProps) {
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!video) return;
    setCopied(false);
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
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = async () => {
    setNotice(null);
    const blob = await getVideoBlob(video.id);
    if (!blob) {
      setNotice('Файл видео не найден в памяти этого браузера.');
      return;
    }
    triggerBlobDownload(blob, video.fileName || `${video.title}.mp4`);
  };

  const handleTogglePlatform = (platformId: string) => {
    const nextPublished = !platformMap[platformId];
    onSetPlatformPublished(video.id, platformId, nextPublished);
    if (nextPublished) {
      void copyToClipboard(postText);
    }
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
    setNotice(
      nextPublished
        ? 'Отмечено: выложено во все соцсети. Текст скопирован.'
        : 'Все отметки соцсетей сняты.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4 dark:border-slate-800">
          <div>
            <h2 id="publish-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
              Выложить видео
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Выберите площадку — она сразу отметится как выложенная
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          {networks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center dark:border-slate-700 dark:bg-slate-950/60">
              <p className="text-xs text-[#475569] dark:text-slate-300">
                Список соцсетей пуст. Добавьте нужные площадки в настройках.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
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
                          : 'border-[#E4E7EC] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-500 dark:hover:bg-blue-950/40'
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
                            : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        {isDone ? 'Выложено' : 'Нажмите, чтобы отметить'}
                      </span>
                      {publishedDate && (
                        <span className="mt-0.5 font-mono text-[10px] text-[#64748B] tabular-nums dark:text-slate-400">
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
                      ? 'border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                      : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500'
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
          <div className="space-y-2.5 border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {video.sourceType === 'file' && (
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать видео
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] transition-colors hover:text-[#1E40AF] dark:text-blue-400 dark:hover:text-blue-300"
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
              <div className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#0F172A] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100">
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#F8FAFC] px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50">
          {anyPublished ? (
            <button
              type="button"
              onClick={() => {
                onDeleteAfterPublish(video);
                onClose();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/60"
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
            className="h-10 rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

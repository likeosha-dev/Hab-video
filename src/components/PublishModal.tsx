import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Trash2,
  X,
} from 'lucide-react';
import type { VideoItem, VideoPlatform } from '../types/video';
import { PLATFORM_LABELS } from '../types/video';
import { getVideoBlob } from '../utils/videoDb';
import {
  copyToClipboard,
  formatDateRu,
  getPublishedPlatforms,
  triggerBlobDownload,
} from '../utils/videoHelpers';

interface PublishModalProps {
  video: VideoItem | null;
  onClose: () => void;
  onSetPlatformPublished: (
    videoId: string,
    platform: VideoPlatform,
    isPublished: boolean,
  ) => void;
  onSetBothPublished: (videoId: string, isPublished: boolean) => void;
  onDeleteAfterPublish: (video: VideoItem) => void;
}

const PLATFORMS: VideoPlatform[] = ['telegram', 'vk'];

export function PublishModal({
  video,
  onClose,
  onSetPlatformPublished,
  onSetBothPublished,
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
  const tgPublishedAt = platformMap.telegram;
  const vkPublishedAt = platformMap.vk;
  const bothPublished = Boolean(tgPublishedAt && vkPublishedAt);
  const anyPublished = Boolean(tgPublishedAt || vkPublishedAt);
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

  const handleTogglePlatform = (platform: VideoPlatform) => {
    const nextPublished = !platformMap[platform];
    onSetPlatformPublished(video.id, platform, nextPublished);
    if (nextPublished) {
      void copyToClipboard(postText);
    }
    setNotice(
      nextPublished
        ? `Отмечено: выложено в ${PLATFORM_LABELS[platform]}. Текст скопирован.`
        : `Отметка «${PLATFORM_LABELS[platform]}» снята.`,
    );
  };

  const handleToggleBoth = () => {
    const nextPublished = !bothPublished;
    onSetBothPublished(video.id, nextPublished);
    if (nextPublished) {
      void copyToClipboard(postText);
    }
    setNotice(
      nextPublished
        ? 'Отмечено: выложено в Telegram и VK. Текст скопирован.'
        : 'Отметки Telegram и VK сняты.',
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
          {/* Direct one-click platform toggles */}
          <div className="grid grid-cols-2 gap-3">
            {PLATFORMS.map((p) => {
              const publishedDate = platformMap[p];
              const isDone = Boolean(publishedDate);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleTogglePlatform(p)}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    isDone
                      ? 'border-[#86EFAC] bg-[#F0FDF4] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70'
                      : 'border-[#E4E7EC] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-500 dark:hover:bg-blue-950/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-base font-semibold text-[#0F172A] dark:text-white">
                      {PLATFORM_LABELS[p]}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[#94A3B8] dark:text-slate-500" />
                    )}
                  </div>
                  <span
                    className={`mt-1 text-xs font-medium ${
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

          <button
            type="button"
            onClick={handleToggleBoth}
            className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors ${
              bothPublished
                ? 'border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500'
            }`}
          >
            {bothPublished ? (
              'Снять отметки TG и VK'
            ) : (
              <>
                <Check className="h-4 w-4" />
                Выложить в обе (TG и VK)
              </>
            )}
          </button>

          {/* Download file + Copy caption */}
          <div className="space-y-2.5 border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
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
              {bothPublished ? 'Удалить видео' : 'Удалить из хаба'}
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

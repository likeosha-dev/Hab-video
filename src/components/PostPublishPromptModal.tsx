import { CheckCircle2, Trash2, X } from 'lucide-react';
import type { VideoItem } from '../types/video';
import { formatDateRu } from '../utils/videoHelpers';

interface PostPublishPromptModalProps {
  video: VideoItem | null;
  onKeep: () => void;
  onDelete: (video: VideoItem) => void;
}

export function PostPublishPromptModal({
  video,
  onKeep,
  onDelete,
}: PostPublishPromptModalProps) {
  if (!video) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 pt-4 pb-20 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-publish-title"
      onClick={onKeep}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#15803D] dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <h2 id="post-publish-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Отмечено как выложенное
            </h2>
          </div>
          <button
            type="button"
            onClick={onKeep}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
          Видео <span className="font-semibold text-[#0F172A] dark:text-slate-100">«{video.title}»</span> перенесено во вкладку{' '}
          <span className="font-medium text-[#0F172A] dark:text-slate-100">«Выложенные»</span>.
          {video.publishedAt && (
            <>
              {' '}Дата публикации:{' '}
              <span className="font-mono text-xs text-[#15803D] tabular-nums dark:text-emerald-400">
                {formatDateRu(video.publishedAt)}
              </span>
              .
            </>
          )}
        </p>

        <p className="mt-4 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-sm font-medium text-[#0F172A] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100">
          Удалить это видео из хаба или оставить?
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onKeep}
            className="h-10 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Оставить в хабе
          </button>
          <button
            type="button"
            onClick={() => onDelete(video)}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-[#DC2626] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <Trash2 className="h-4 w-4" />
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}

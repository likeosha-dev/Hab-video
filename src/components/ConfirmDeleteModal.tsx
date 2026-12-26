import { AlertTriangle, X } from 'lucide-react';
import type { VideoItem } from '../types/video';
import { getPublishedPlatforms, isPublishedAnywhere } from '../utils/videoHelpers';

interface ConfirmDeleteModalProps {
  video: VideoItem | null;
  onCancel: () => void;
  onConfirm: (video: VideoItem) => void;
}

export function ConfirmDeleteModal({ video, onCancel, onConfirm }: ConfirmDeleteModalProps) {
  if (!video) return null;

  const map = getPublishedPlatforms(video);
  const isPublished = isPublishedAnywhere(map) || video.status === 'published';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#DC2626] dark:text-red-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h2 id="delete-modal-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Удалить видео из хаба?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
          Ролик <span className="font-semibold text-[#0F172A] dark:text-slate-100">«{video.title}»</span>
          {video.sourceType === 'file' ? ' и его локальный файл' : ''} будут безвозвратно удалены из этого браузера.
        </p>

        {isPublished && (
          <p className="mt-3 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#166534] dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200">
            Так как видео было отмечено выложенным, его отпечаток сохранится во вкладке «История» — при случайном повторном добавлении хаб предупредит об этом.
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => onConfirm(video)}
            className="h-10 rounded-md bg-[#DC2626] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}

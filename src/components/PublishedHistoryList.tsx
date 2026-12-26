import { CheckCircle2, History, Link2, Trash2, Upload } from 'lucide-react';
import type { PublishedHistoryItem, SocialNetwork } from '../types/video';
import { getNetworkLabel } from '../types/video';
import { formatDateRu, formatFileSize } from '../utils/videoHelpers';

interface PublishedHistoryListProps {
  items: PublishedHistoryItem[];
  networks: SocialNetwork[];
  canEdit: boolean;
  onRemove: (item: PublishedHistoryItem) => void;
}

export function PublishedHistoryList({
  items,
  networks,
  canEdit,
  onRemove,
}: PublishedHistoryListProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] dark:bg-slate-800 dark:text-slate-400">
          <History className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#0F172A] dark:text-slate-100">
          База удалённых публикаций пока пуста
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400">
          Когда вы выложите видео в любую из ваших соцсетей, а потом удалите его из хаба, запись останется здесь, чтобы защитить от повторной загрузки.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="divide-y divide-[#E4E7EC] dark:divide-slate-800">
        {items.map((item) => {
          const publishedEntries = Object.entries(item.publishedPlatforms).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0,
          );
          return (
            <div
              key={item.id}
              className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {item.sourceType === 'url' ? (
                    <Link2 className="h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                  ) : (
                    <Upload className="h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                  )}
                  <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {item.title}
                  </p>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
                  {publishedEntries.map(([platformId, date]) => (
                    <span
                      key={platformId}
                      className="inline-flex items-center gap-1 font-medium text-[#15803D] dark:text-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {getNetworkLabel(networks, platformId)}: {formatDateRu(date)}
                    </span>
                  ))}
                  <span className="font-mono text-[11px] tabular-nums">
                    Удалено: {formatDateRu(item.deletedAt)}
                  </span>
                  {item.fileName && (
                    <span className="truncate font-mono text-[11px] text-[#94A3B8] dark:text-slate-500">
                      {item.fileName}
                      {typeof item.fileSize === 'number' && item.fileSize > 0
                        ? ` (${formatFileSize(item.fileSize)})`
                        : ''}
                    </span>
                  )}
                </div>
              </div>

              {canEdit && (
                <div className="flex shrink-0 items-center justify-end">
                  <button
                    type="button"
                    onClick={() => onRemove(item)}
                    title="Убрать из базы выложенных (разрешит добавлять повторно без предупреждения)"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#64748B] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Забыть
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

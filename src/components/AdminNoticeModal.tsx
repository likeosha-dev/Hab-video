import { ShieldBan, ShieldCheck, SlidersHorizontal, UserMinus } from 'lucide-react';
import type { AppNotification } from '../types/video';

interface AdminNoticeModalProps {
  notices: AppNotification[];
  onAcknowledge: (notice: AppNotification) => void;
}

export function AdminNoticeModal({ notices, onAcknowledge }: AdminNoticeModalProps) {
  if (notices.length === 0) return null;
  const notice = notices[0];
  const total = notices.length;

  const isDanger = notice.type === 'group_blocked' || notice.type === 'group_kicked';
  const isSuccess = notice.type === 'group_unblocked';

  const Icon =
    notice.type === 'group_blocked'
      ? ShieldBan
      : notice.type === 'group_kicked'
        ? UserMinus
        : notice.type === 'group_unblocked'
          ? ShieldCheck
          : SlidersHorizontal;

  const accentBg = isDanger
    ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/60 dark:text-red-400'
    : isSuccess
      ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-400'
      : 'bg-[#FFFBEB] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-400';

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        day: '2-digit',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(notice.createdAtMs));
    } catch {
      return '';
    }
  })();

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/75"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="admin-notice-title"
    >
      <div className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-2xl">
        <div className="overflow-y-auto px-5 py-6 sm:px-6">
          <div className="flex items-start gap-3.5">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accentBg}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="admin-notice-title"
                  className="text-base font-bold text-[#0F172A] dark:text-slate-100"
                >
                  {notice.title}
                </h2>
                {total > 1 && (
                  <span className="kadr-badge-muted shrink-0 rounded px-2 py-0.5 font-mono text-[11px] font-semibold">
                    1/{total}
                  </span>
                )}
              </div>
              {formattedDate && (
                <p className="kadr-muted-text mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  {formattedDate}
                </p>
              )}
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#334155] dark:text-slate-200">
            {notice.body}
          </p>

          {notice.details && (
            <div className="kadr-subsurface mt-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium text-[#0F172A] dark:text-slate-100">
              {notice.details}
            </div>
          )}

          {notice.reason ? (
            <div className="mt-3.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-xs text-[#991B1B] dark:border-red-900/70 dark:bg-red-950/45 dark:text-red-200">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide opacity-80">
                Причина от администратора
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed font-medium">
                {notice.reason}
              </p>
            </div>
          ) : (
            <p className="kadr-muted-text mt-3 text-xs text-[#64748B] dark:text-slate-400">
              Администратор не указал дополнительную причину.
            </p>
          )}
        </div>

        <div className="kadr-divider border-t px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => onAcknowledge(notice)}
            className={`inline-flex h-10 w-full items-center justify-center rounded-md px-4 text-sm font-semibold text-white transition-colors ${
              isDanger
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'kadr-btn-primary bg-[#1D4ED8] hover:bg-[#1E40AF]'
            }`}
          >
            {total > 1 ? `Понятно (далее ещё ${total - 1})` : 'Понятно'}
          </button>
        </div>
      </div>
    </div>
  );
}

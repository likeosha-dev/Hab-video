import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export type SyncBannerPhase = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncBannerProgress {
  current: number;
  total: number;
  percent: number;
  itemTitle?: string;
}

export interface SyncBannerState {
  phase: SyncBannerPhase;
  message?: string;
  progress?: SyncBannerProgress;
}

interface SyncStatusBannerProps {
  state: SyncBannerState;
}

export function SyncStatusBanner({ state }: SyncStatusBannerProps) {
  if (state.phase === 'idle') return null;

  const isSyncing = state.phase === 'syncing';
  const isSuccess = state.phase === 'success';
  const isError = state.phase === 'error';
  const progress = isSyncing ? state.progress : undefined;
  const clampedPercent = progress
    ? Math.max(0, Math.min(100, Math.round(progress.percent)))
    : 0;

  const label =
    state.message ||
    (isSyncing
      ? 'Синхронизация с сервером...'
      : isSuccess
        ? 'Синхронизировано с сервером'
        : 'Не удалось синхронизировать');

  if (progress) {
    const countLabel =
      progress.total > 1
        ? `${progress.current}/${progress.total} · ${clampedPercent}%`
        : `${clampedPercent}%`;

    return (
      <div
        role="status"
        aria-live="polite"
        className="kadr-card pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 text-xs shadow-xl transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Loader2
              aria-hidden="true"
              className="kadr-accent-text h-4 w-4 shrink-0 animate-spin"
            />
            <span className="truncate font-semibold text-[#0F172A] dark:text-slate-100">
              {label}
            </span>
          </div>
          <span className="kadr-accent-text shrink-0 font-mono text-[11px] font-semibold tabular-nums">
            {countLabel}
          </span>
        </div>

        {progress.itemTitle && (
          <p className="kadr-muted-text mt-1 truncate pl-6 text-[11px] text-[#64748B] dark:text-slate-400">
            {progress.itemTitle}
          </p>
        )}

        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedPercent}
          aria-label={label}
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
        >
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-out"
            style={{
              width: `${clampedPercent}%`,
              backgroundColor: 'var(--kadr-accent, #1D4ED8)',
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`kadr-card pointer-events-auto inline-flex max-w-full items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-medium shadow-lg transition-all duration-200 ${
        isError ? 'border-red-500/45 dark:border-red-400/40' : ''
      }`}
    >
      {isSyncing && (
        <Loader2
          aria-hidden="true"
          className="kadr-accent-text h-4 w-4 shrink-0 animate-spin"
        />
      )}
      {isSuccess && (
        <CheckCircle2
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
        />
      )}
      {isError && (
        <AlertCircle
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
        />
      )}
      <span className="truncate">{label}</span>
    </div>
  );
}

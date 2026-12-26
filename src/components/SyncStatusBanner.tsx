import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export type SyncBannerPhase = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncBannerState {
  phase: SyncBannerPhase;
  message?: string;
}

interface SyncStatusBannerProps {
  state: SyncBannerState;
}

export function SyncStatusBanner({ state }: SyncStatusBannerProps) {
  if (state.phase === 'idle') return null;

  const isSyncing = state.phase === 'syncing';
  const isSuccess = state.phase === 'success';
  const isError = state.phase === 'error';

  const label =
    state.message ||
    (isSyncing
      ? 'Синхронизация с сервером...'
      : isSuccess
        ? 'Синхронизировано с сервером'
        : 'Не удалось синхронизировать');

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

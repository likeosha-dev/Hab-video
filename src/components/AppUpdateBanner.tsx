import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import type { SplashPhase } from './LaunchSplash';
import {
  applyAppUpdate,
  dismissJustUpdated,
  dismissUpdateAvailable,
  getAppUpdateState,
  subscribeToAppUpdate,
  type AppUpdateState,
} from '../utils/appUpdate';

interface AppUpdateBannerProps {
  splashPhase: SplashPhase;
}

export function AppUpdateBanner({ splashPhase }: AppUpdateBannerProps) {
  const [updateState, setUpdateState] = useState<AppUpdateState>(() => getAppUpdateState());

  useEffect(() => {
    return subscribeToAppUpdate(setUpdateState);
  }, []);

  const showAvailable = updateState.updateAvailable && !updateState.dismissedUpdate;
  const showJustUpdated = !showAvailable && updateState.justUpdated;

  useEffect(() => {
    if (!showJustUpdated || splashPhase !== 'done') return;
    const timer = window.setTimeout(() => {
      dismissJustUpdated();
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [showJustUpdated, splashPhase]);

  // Never cover the fullscreen launch splash while it is playing
  if (splashPhase === 'enter') return null;
  if (!showAvailable && !showJustUpdated) return null;

  if (showAvailable) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[62] flex justify-center px-3">
        <div
          role="status"
          aria-live="polite"
          className="kadr-modal pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-2xl"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--kadr-accent-soft)] text-[var(--kadr-accent)]">
            <Sparkles className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F172A] sm:text-sm dark:text-slate-100">
              Доступно обновление сайта
            </p>
            <p className="kadr-muted-text truncate text-[11px] text-[#64748B] dark:text-slate-400">
              Вышла новая версия — обновите страницу
            </p>
          </div>

          <button
            type="button"
            disabled={updateState.updating}
            onClick={() => void applyAppUpdate()}
            className="kadr-btn-primary inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-opacity disabled:opacity-70"
          >
            {updateState.updating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Обновление…</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Обновить</span>
              </>
            )}
          </button>

          {!updateState.updating && (
            <button
              type="button"
              onClick={dismissUpdateAvailable}
              aria-label="Скрыть уведомление об обновлении"
              className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[62] flex justify-center px-3">
      <div
        role="status"
        aria-live="polite"
        className="kadr-modal pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-emerald-500/35 px-3.5 py-2.5 shadow-2xl dark:border-emerald-400/30"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#0F172A] sm:text-sm dark:text-slate-100">
            Сайт обновлён
          </p>
          <p className="kadr-muted-text truncate text-[11px] text-[#64748B] dark:text-slate-400">
            Загружена новая версия приложения
          </p>
        </div>

        <button
          type="button"
          onClick={dismissJustUpdated}
          aria-label="Закрыть уведомление"
          className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

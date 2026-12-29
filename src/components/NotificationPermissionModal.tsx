import { Bell, BellOff, BellRing, CheckCircle2, RefreshCw, Send, Smartphone, X } from 'lucide-react';
import type { BrowserNotificationPermission } from '../utils/notifications';

interface NotificationPermissionModalProps {
  isOpen: boolean;
  permission: BrowserNotificationPermission;
  requestingPermission: boolean;
  pushActive: boolean;
  pushError?: string | null;
  testingPush: boolean;
  isSignedIn: boolean;
  onAllow: () => void;
  onRefreshStatus: () => void;
  onTestPush?: () => void;
  onDismiss: () => void;
}

export function NotificationPermissionModal({
  isOpen,
  permission,
  requestingPermission,
  pushActive,
  pushError,
  testingPush,
  isSignedIn,
  onAllow,
  onRefreshStatus,
  onTestPush,
  onDismiss,
}: NotificationPermissionModalProps) {
  if (!isOpen) return null;

  const isGranted = permission === 'granted';
  const isDenied = permission === 'denied';
  const isUnsupported = permission === 'unsupported';

  const iconWrapClass = isGranted
    ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-400'
    : isDenied
      ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/60 dark:text-red-400'
      : isUnsupported
        ? 'bg-[#F1F5F9] text-[#64748B] dark:bg-slate-800 dark:text-slate-300'
        : 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-400';

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-permission-modal-title"
      onClick={onDismiss}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}>
              {isGranted ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : isDenied || isUnsupported ? (
                <BellOff className="h-5 w-5" />
              ) : (
                <BellRing className="h-5 w-5" />
              )}
            </div>
            <h2
              id="notif-permission-modal-title"
              className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
            >
              {isGranted
                ? 'Уведомления разрешены'
                : isDenied
                  ? 'Уведомления заблокированы'
                  : isUnsupported
                    ? 'Уведомления не поддерживаются'
                    : 'Разрешить уведомления'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 overflow-y-auto px-5 py-5">
          {permission === 'default' && (
            <>
              <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-200">
                Включите уведомления, чтобы сразу узнавать, когда кто-то из участников начинает загрузку видео в группу, а также о действиях администратора — даже когда приложение закрыто.
              </p>
              <div className="kadr-subsurface rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                После нажатия <strong className="text-[#0F172A] dark:text-slate-100">«Разрешить уведомления»</strong> браузер покажет системный запрос — выберите <strong className="text-[#0F172A] dark:text-slate-100">«Разрешить»</strong>.
              </div>
              {!isSignedIn && (
                <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  Подписка на уведомления групп автоматически активируется после входа в Google-аккаунт.
                </p>
              )}
            </>
          )}

          {isDenied && (
            <>
              <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-200">
                Сейчас для этого сайта в браузере стоит запрет на уведомления, поэтому системное окно не может появиться повторно автоматически.
              </p>
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2]/80 px-3.5 py-3 text-xs leading-relaxed text-[#991B1B] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                <p className="mb-1.5 font-semibold">Как включить вручную:</p>
                <ol className="space-y-1">
                  <li>1. Нажмите на значок настроек сайта (или замок) слева от адреса в браузере.</li>
                  <li>2. Откройте «Разрешения» → «Уведомления».</li>
                  <li>3. Выберите «Разрешить» (или «Спрашивать») и нажмите «Проверить снова» ниже.</li>
                </ol>
              </div>
            </>
          )}

          {isUnsupported && (
            <>
              <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-200">
                Этот браузер или режим просмотра не поддерживает системные push-уведомления.
              </p>
              <div className="kadr-subsurface flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                <span>
                  На iPhone / iPad уведомления работают только если добавить сайт на экран Домой через «Поделиться» → «На экран Домой» и открывать приложение с иконки.
                </span>
              </div>
            </>
          )}

          {isGranted && (
            <>
              <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-200">
                {pushActive
                  ? 'Разрешение получено, и устройство подписано на фоновые push-уведомления. Вы будете получать оповещения, даже если приложение закрыто.'
                  : 'Разрешение в браузере уже выдано. Нажмите кнопку ниже, чтобы подключить или обновить фоновую подписку устройства.'}
              </p>
              {!pushActive && pushError && (
                <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#991B1B] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                  {pushError}
                </p>
              )}
              {!isSignedIn && (
                <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs leading-relaxed text-[#92400E] dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                  Войдите через Google-аккаунт в настройках или в шапке приложения, чтобы привязать уведомления к вашим группам.
                </p>
              )}
            </>
          )}
        </div>

        <div className="kadr-modal-band kadr-divider flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5">
          {permission === 'default' && (
            <>
              <button
                type="button"
                onClick={onDismiss}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Позже
              </button>
              <button
                type="button"
                disabled={requestingPermission}
                onClick={onAllow}
                className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold disabled:opacity-60"
              >
                <Bell className="h-4 w-4" />
                {requestingPermission ? 'Запрашиваем...' : 'Разрешить уведомления'}
              </button>
            </>
          )}

          {isDenied && (
            <>
              <button
                type="button"
                onClick={onDismiss}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Закрыть
              </button>
              <button
                type="button"
                disabled={requestingPermission}
                onClick={onRefreshStatus}
                className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${requestingPermission ? 'animate-spin' : ''}`} />
                Проверить снова
              </button>
            </>
          )}

          {isUnsupported && (
            <button
              type="button"
              onClick={onDismiss}
              className="kadr-btn-primary h-10 w-full rounded-md px-4 text-sm font-semibold"
            >
              Понятно
            </button>
          )}

          {isGranted && (
            <>
              <button
                type="button"
                onClick={onDismiss}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Готово
              </button>
              {!pushActive ? (
                <button
                  type="button"
                  disabled={requestingPermission}
                  onClick={onAllow}
                  className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold disabled:opacity-60"
                >
                  <Bell className="h-4 w-4" />
                  {requestingPermission ? 'Подключаем...' : 'Подключить пуши'}
                </button>
              ) : (
                onTestPush && (
                  <button
                    type="button"
                    disabled={testingPush}
                    onClick={onTestPush}
                    className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    {testingPush ? 'Отправляем...' : 'Проверить пуш'}
                  </button>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

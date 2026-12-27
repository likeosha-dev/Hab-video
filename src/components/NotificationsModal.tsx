import {
  Bell,
  BellOff,
  CheckCheck,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserMinus,
  X,
} from 'lucide-react';
import type { AppNotification, AppNotificationType } from '../types/video';
import type { BrowserNotificationPermission } from '../utils/notifications';

interface NotificationsModalProps {
  isOpen: boolean;
  notifications: AppNotification[];
  permission: BrowserNotificationPermission;
  requestingPermission: boolean;
  pushActive?: boolean;
  pushPersistent?: boolean;
  testingPush?: boolean;
  onRequestPermission: () => void;
  onOpenPermissionPrompt?: () => void;
  onTestPush?: () => void;
  onClose: () => void;
  onMarkRead: (notif: AppNotification) => void;
  onMarkAllRead: () => void;
  onDelete: (notif: AppNotification) => void;
  onClearAll: () => void;
  onOpenGroup: (groupId: string) => void;
}

function formatNotifTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function renderTypeIcon(type: AppNotificationType) {
  switch (type) {
    case 'group_upload_started':
      return <Upload className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />;
    case 'group_blocked':
      return <ShieldBan className="h-4 w-4 text-[#DC2626] dark:text-red-400" />;
    case 'group_unblocked':
      return <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-emerald-400" />;
    case 'group_permissions':
      return <SlidersHorizontal className="h-4 w-4 text-[#B45309] dark:text-amber-400" />;
    case 'group_kicked':
      return <UserMinus className="h-4 w-4 text-[#DC2626] dark:text-red-400" />;
  }
}

function iconWrapClass(type: AppNotificationType): string {
  switch (type) {
    case 'group_upload_started':
      return 'bg-[#EFF6FF] dark:bg-blue-950/50';
    case 'group_blocked':
    case 'group_kicked':
      return 'bg-[#FEF2F2] dark:bg-red-950/50';
    case 'group_unblocked':
      return 'bg-[#F0FDF4] dark:bg-emerald-950/50';
    case 'group_permissions':
      return 'bg-[#FFFBEB] dark:bg-amber-950/50';
  }
}

export function NotificationsModal({
  isOpen,
  notifications,
  permission,
  requestingPermission,
  pushActive = false,
  pushPersistent = true,
  testingPush = false,
  onRequestPermission,
  onOpenPermissionPrompt,
  onTestPush,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onClearAll,
  onOpenGroup,
}: NotificationsModalProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Bell className="kadr-accent-text h-5 w-5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
            <div>
              <h2
                id="notifications-modal-title"
                className="text-lg font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Уведомления
              </h2>
              <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                Загрузки видео и действия администраторов групп
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-6">
          {/* Browser / OS & Closed-App Web Push status */}
          <div className="kadr-subsurface flex flex-col gap-2.5 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                {permission === 'granted' ? (
                  <>
                    <Bell className="h-3.5 w-3.5 text-[#15803D] dark:text-emerald-400" />
                    {pushActive ? 'Фоновые push-уведомления активны' : 'Уведомления браузера включены'}
                  </>
                ) : permission === 'denied' ? (
                  <>
                    <BellOff className="h-3.5 w-3.5 text-[#DC2626] dark:text-red-400" />
                    Уведомления заблокированы в браузере
                  </>
                ) : permission === 'unsupported' ? (
                  <>
                    <BellOff className="h-3.5 w-3.5 text-[#64748B]" />
                    Системные уведомления не поддерживаются
                  </>
                ) : (
                  <>
                    <Bell className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" />
                    Включить уведомления даже при закрытом приложении
                  </>
                )}
              </p>
              <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                {permission === 'granted'
                  ? pushActive
                    ? 'Устройство подписано на серверные пуши — оповещения о загрузках и действиях админа придут, даже если приложение и браузер закрыты.'
                    : 'Разрешение получено. Нажмите «Подключить пуши» или обновите страницу, чтобы активировать доставку при закрытом приложении.'
                  : permission === 'denied'
                    ? 'Разрешите уведомления в настройках сайта в браузере, чтобы получать их даже при закрытом приложении.'
                    : 'Подпишите устройство на push-уведомления, чтобы получать оповещения о загрузках и действиях админа, даже когда приложение закрыто.'}
              </p>
              {permission === 'granted' && pushActive && !pushPersistent && (
                <p className="mt-1 text-[10px] leading-snug text-[#B45309] dark:text-amber-400">
                  Используются временные ключи сервера — после перезапуска сервера подписка обновится при открытии приложения.
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {permission === 'default' && (
                <button
                  type="button"
                  disabled={requestingPermission}
                  onClick={onRequestPermission}
                  className="kadr-btn-primary inline-flex h-8 shrink-0 items-center justify-center rounded-md px-3 text-xs font-semibold disabled:opacity-60"
                >
                  {requestingPermission ? 'Запрос...' : 'Включить'}
                </button>
              )}
              {permission === 'denied' && onOpenPermissionPrompt && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPermissionPrompt();
                  }}
                  className="kadr-control inline-flex h-8 shrink-0 items-center justify-center rounded-md border px-3 text-xs font-semibold"
                >
                  Как включить
                </button>
              )}
              {permission === 'granted' && !pushActive && (
                <button
                  type="button"
                  disabled={requestingPermission}
                  onClick={onRequestPermission}
                  className="kadr-btn-primary inline-flex h-8 shrink-0 items-center justify-center rounded-md px-3 text-xs font-semibold disabled:opacity-60"
                >
                  {requestingPermission ? 'Подключение...' : 'Подключить пуши'}
                </button>
              )}
              {permission === 'granted' && pushActive && onTestPush && (
                <button
                  type="button"
                  disabled={testingPush}
                  onClick={onTestPush}
                  className="kadr-control inline-flex h-8 shrink-0 items-center justify-center rounded-md border px-3 text-xs font-semibold disabled:opacity-60"
                >
                  {testingPush ? 'Отправка...' : 'Проверить пуш'}
                </button>
              )}
            </div>
          </div>

          {notifications.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                Всего: {notifications.length}
                {unreadCount > 0 ? ` · непрочитанных: ${unreadCount}` : ''}
              </span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="kadr-control inline-flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-medium"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Прочитать все
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClearAll}
                  className="kadr-control inline-flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Очистить
                </button>
              </div>
            </div>
          )}

          <div className="mt-3 space-y-2.5">
            {notifications.length === 0 ? (
              <div className="kadr-subsurface rounded-lg border border-dashed px-4 py-10 text-center">
                <Bell className="kadr-muted-text mx-auto h-7 w-7 text-[#94A3B8]" />
                <p className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-100">
                  Уведомлений пока нет
                </p>
                <p className="kadr-muted-text mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Здесь появятся оповещения о старте загрузки видео в ваши группы и действиях администраторов.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (!notif.read) onMarkRead(notif);
                  }}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    notif.read
                      ? 'kadr-subsurface opacity-85'
                      : 'border-[#BFDBFE] bg-[#EFF6FF]/60 dark:border-blue-800/70 dark:bg-blue-950/25'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrapClass(notif.type)}`}
                    >
                      {renderTypeIcon(notif.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {!notif.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#1D4ED8] dark:bg-blue-400" />
                            )}
                            <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                              {notif.title}
                            </p>
                          </div>
                          <p className="kadr-muted-text mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
                            {formatNotifTime(notif.createdAtMs)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(notif);
                          }}
                          aria-label="Удалить уведомление"
                          className="rounded p-1 text-[#94A3B8] hover:bg-black/5 hover:text-[#DC2626] dark:hover:bg-white/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[#334155] dark:text-slate-200">
                        {notif.body}
                      </p>

                      {notif.details && (
                        <p className="mt-1.5 rounded bg-black/5 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:bg-white/5 dark:text-slate-200">
                          {notif.details}
                        </p>
                      )}

                      {notif.reason && (
                        <div className="mt-2 rounded-md border border-[#FECACA]/70 bg-[#FEF2F2]/80 px-2.5 py-2 text-xs text-[#991B1B] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                          <span className="font-semibold">Причина: </span>
                          {notif.reason}
                        </div>
                      )}

                      {notif.type === 'group_upload_started' && notif.groupId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!notif.read) onMarkRead(notif);
                            onOpenGroup(notif.groupId);
                            onClose();
                          }}
                          className="kadr-accent-text mt-2 text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          Открыть группу «{notif.groupName}»
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

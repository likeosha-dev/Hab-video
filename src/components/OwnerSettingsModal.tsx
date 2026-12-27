import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Cloud,
  Lock,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Smartphone,
  Sun,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import type { HubSettings, SocialNetwork, ThemeMode } from '../types/video';
import { MAX_SOCIAL_NETWORKS, PRESET_SOCIAL_NETWORKS } from '../types/video';
import type { BrowserNotificationPermission } from '../utils/notifications';
import { hashPin, isLegacyPinHash, verifyPin } from '../utils/storage';
import { deriveShortLabel, sanitizeNetworkId } from '../utils/videoHelpers';
import { isHapticsSupported, triggerFeedback } from '../utils/feedback';
import { PWAInstallButton } from './PWAInstallButton';

interface OwnerSettingsModalProps {
  isOpen: boolean;
  mode: 'settings' | 'unlock';
  settings: HubSettings;
  notificationPermission?: BrowserNotificationPermission;
  pushActive?: boolean;
  onOpenNotificationPrompt?: () => void;
  onClose: () => void;
  onSaveSettings: (next: HubSettings) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onFeedbackChange?: (patch: Partial<Pick<HubSettings, 'soundEnabled' | 'hapticsEnabled'>>) => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Светлая', icon: Sun },
  { id: 'dark', label: 'Тёмная', icon: Moon },
  { id: 'system', label: 'Системная', icon: Monitor },
];

export function OwnerSettingsModal({
  isOpen,
  mode,
  settings,
  notificationPermission = 'default',
  pushActive = false,
  onOpenNotificationPrompt,
  onClose,
  onSaveSettings,
  onThemeChange,
  onFeedbackChange,
}: OwnerSettingsModalProps) {
  const { user, signingIn, authError, signInWithGoogle, signOutUser } = useFirebase();
  const [networks, setNetworks] = useState<SocialNetwork[]>(settings.socialNetworks);
  const [customName, setCustomName] = useState('');
  const [customShort, setCustomShort] = useState('');
  const [newPin, setNewPin] = useState('');
  const [unlockPin, setUnlockPin] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [pinLockedUntil, setPinLockedUntil] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNetworks(settings.socialNetworks);
    setCustomName('');
    setCustomShort('');
    setNewPin('');
    setUnlockPin('');
  }, [isOpen, settings.socialNetworks]);

  if (!isOpen) return null;

  const availablePresets = PRESET_SOCIAL_NETWORKS.filter(
    (preset) => !networks.some((n) => n.id === preset.id),
  );

  const showError = (msg: string) => {
    setError(msg);
    triggerFeedback('error');
  };

  const handleAddPreset = (preset: SocialNetwork) => {
    setError(null);
    if (networks.length >= MAX_SOCIAL_NETWORKS) {
      showError(`Можно добавить не больше ${MAX_SOCIAL_NETWORKS} соцсетей.`);
      return;
    }
    if (networks.some((n) => n.id === preset.id)) return;
    setNetworks((prev) => [...prev, preset]);
  };

  const handleAddCustomNetwork = () => {
    setError(null);
    const label = customName.trim().slice(0, 32);
    if (!label) {
      showError('Введите название соцсети.');
      return;
    }
    if (networks.length >= MAX_SOCIAL_NETWORKS) {
      showError(`Можно добавить не больше ${MAX_SOCIAL_NETWORKS} соцсетей.`);
      return;
    }
    if (networks.some((n) => n.label.toLowerCase() === label.toLowerCase())) {
      showError(`Соцсеть «${label}» уже добавлена.`);
      return;
    }

    let id = sanitizeNetworkId(label);
    if (networks.some((n) => n.id === id)) {
      id = `${id.slice(0, 20)}_${Date.now().toString(36).slice(-4)}`;
    }
    const shortLabel = (customShort.trim() || deriveShortLabel(label)).slice(0, 6).toUpperCase();

    setNetworks((prev) => [...prev, { id, label, shortLabel }]);
    setCustomName('');
    setCustomShort('');
  };

  const handleRemoveNetwork = (id: string) => {
    setError(null);
    setNetworks((prev) => prev.filter((n) => n.id !== id));
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const now = Date.now();
    if (pinLockedUntil > now) {
      const waitSec = Math.ceil((pinLockedUntil - now) / 1000);
      showError(`Слишком много неверных попыток. Подождите ${waitSec} сек.`);
      return;
    }
    if (!unlockPin.trim()) {
      showError('Введите PIN-код автора.');
      return;
    }
    const ok = await verifyPin(unlockPin, settings.ownerPinHash);
    if (!ok) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
        setPinLockedUntil(Date.now() + delayMs);
        showError(`Неверный PIN-код. Повторите через ${Math.ceil(delayMs / 1000)} сек.`);
      } else {
        showError('Неверный PIN-код.');
      }
      return;
    }
    setFailedAttempts(0);
    setPinLockedUntil(0);
    const nextPinHash = isLegacyPinHash(settings.ownerPinHash)
      ? await hashPin(unlockPin)
      : settings.ownerPinHash;
    onSaveSettings({ ...settings, ownerPinHash: nextPinHash, locked: false });
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let ownerPinHash = settings.ownerPinHash;
    if (newPin.trim()) {
      if (newPin.trim().length < 4) {
        showError('PIN-код должен быть не короче 4 символов.');
        return;
      }
      ownerPinHash = await hashPin(newPin);
    }

    onSaveSettings({
      ...settings,
      socialNetworks: networks,
      ownerPinHash,
      locked: ownerPinHash ? settings.locked : false,
    });
    onClose();
  };

  const handleLockNow = () => {
    onSaveSettings({ ...settings, locked: true });
    onClose();
  };

  const handleRemovePin = () => {
    onSaveSettings({ ...settings, ownerPinHash: null, locked: false });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <h2 id="owner-modal-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
            {mode === 'unlock' ? 'Вход автора' : 'Настройки'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'unlock' ? (
          <form onSubmit={handleUnlock} className="space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            <p className="kadr-muted-text text-sm text-[#475569] dark:text-slate-300">
              Хаб сейчас в режиме просмотра. Введите ваш PIN-код, чтобы добавлять, публиковать и редактировать видео.
            </p>
            <div>
              <label
                htmlFor="unlock-pin"
                className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300"
              >
                PIN-код автора
              </label>
              <input
                id="unlock-pin"
                type="password"
                autoFocus
                value={unlockPin}
                onChange={(e) => setUnlockPin(e.target.value)}
                placeholder="Введите код"
                className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
              />
            </div>

            {error && (
              <p className="rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold"
              >
                <Unlock className="h-4 w-4" />
                Разблокировать
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-y-auto">
            <div className="space-y-5 px-4 py-5 sm:px-6">
              {/* Cloud Account (Firebase Google Auth) */}
              <div>
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Облачная синхронизация
                </span>
                <div className="kadr-subsurface rounded-lg border p-3.5">
                  {user ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          <Cloud className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
                          <span className="truncate">{user.displayName || user.email || 'Google-аккаунт'}</span>
                        </p>
                        <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                          Список видео и настройки синхронизируются
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void signOutUser()}
                        className="kadr-control inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Выйти
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="kadr-muted-text text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                        Войдите через Google, чтобы синхронизировать очередь видео, подписи и даты между телефоном и компьютером. Сами видеофайлы остаются в памяти устройства.
                      </p>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void signInWithGoogle()}
                        className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        {signingIn ? 'Входим...' : 'Войти через Google'}
                      </button>
                    </div>
                  )}
                  {authError && (
                    <p className="mt-2 text-xs font-medium text-[#B91C1C] dark:text-red-300">
                      {authError}
                    </p>
                  )}
                </div>
              </div>

              {/* Social Networks Manager */}
              <div className="kadr-divider border-t pt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-slate-300">
                    Соцсети и паблики ({networks.length}/{MAX_SOCIAL_NETWORKS})
                  </span>
                </div>

                {/* Active networks */}
                {networks.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {networks.map((net) => (
                      <span
                        key={net.id}
                        className="kadr-subsurface inline-flex items-center gap-1.5 rounded-md border py-1 pr-1.5 pl-2.5 text-xs font-semibold"
                      >
                        <span className="kadr-muted-text font-mono text-[10px]">
                          {net.shortLabel}
                        </span>
                        <span>{net.label}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveNetwork(net.id)}
                          title={`Убрать «${net.label}»`}
                          aria-label={`Убрать «${net.label}»`}
                          className="rounded p-0.5 text-[#64748B] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="kadr-subsurface rounded-md border border-dashed px-3 py-2 text-xs text-[#64748B] dark:text-slate-400">
                    Пока ни одной соцсети не выбрано — добавьте базовую или создайте свою ниже.
                  </p>
                )}

                {/* Preset quick-add */}
                {availablePresets.length > 0 && (
                  <div className="mt-3">
                    <span className="kadr-muted-text mb-1.5 block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Добавить из базовых:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {availablePresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleAddPreset(preset)}
                          className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors"
                        >
                          <Plus className="h-3 w-3" />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add custom social network */}
                <div className="kadr-subsurface mt-3 space-y-2 rounded-lg border p-3">
                  <span className="block text-[11px] font-medium text-[#475569] dark:text-slate-300">
                    Добавить свою соцсеть:
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomNetwork();
                        }
                      }}
                      maxLength={32}
                      placeholder="Например: Threads, Канал 2"
                      className="kadr-control h-9 min-w-0 flex-1 rounded-md border px-2.5 text-xs placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={customShort}
                      onChange={(e) => setCustomShort(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomNetwork();
                        }
                      }}
                      maxLength={6}
                      placeholder="Код"
                      title="Короткое обозначение для бейджа (необязательно)"
                      className="kadr-control h-9 w-16 shrink-0 rounded-md border px-2 text-center font-mono text-xs uppercase placeholder:text-[#94A3B8] placeholder:normal-case focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomNetwork}
                      className="kadr-btn-primary inline-flex h-9 shrink-0 items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="kadr-muted-text mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  Убранные соцсети исчезают из вкладок, фильтров и карточек, но уже сохранённые отметки не удаляются.
                </p>
              </div>

              {/* Appearance / Theme */}
              <div className="kadr-divider border-t pt-4">
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Оформление
                </span>
                <div className="kadr-segmented grid grid-cols-3 gap-1.5 rounded-lg border p-1">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const active = settings.theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onThemeChange(option.id)}
                        className={`inline-flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-2.5 py-2 text-[11px] font-semibold leading-tight transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-xs ${
                          active
                            ? 'kadr-segmented-active'
                            : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sound & Haptics Feedback */}
              <div className="kadr-divider border-t pt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-slate-300">
                    Звук и виброотклик
                  </span>
                  {(settings.soundEnabled || settings.hapticsEnabled) && (
                    <button
                      type="button"
                      data-no-feedback="true"
                      onClick={() =>
                        triggerFeedback('success', {
                          forceSound: settings.soundEnabled,
                          forceHaptics: settings.hapticsEnabled,
                        })
                      }
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                    >
                      Проверить отклик
                    </button>
                  )}
                </div>
                <div className="kadr-subsurface space-y-3 rounded-lg border p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Smartphone className="kadr-accent-text h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                          Виброотклик
                        </p>
                        <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                          {isHapticsSupported()
                            ? 'Лёгкая вибрация при нажатиях, ошибках и синхронизации'
                            : 'Не поддерживается текущим браузером (будет работать на Android)'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.hapticsEnabled}
                      aria-label="Переключить виброотклик"
                      data-no-feedback="true"
                      onClick={() => {
                        const next = !settings.hapticsEnabled;
                        onFeedbackChange?.({ hapticsEnabled: next });
                        if (next) {
                          triggerFeedback('toggle', {
                            forceHaptics: true,
                            forceSound: settings.soundEnabled,
                          });
                        }
                      }}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        settings.hapticsEnabled
                          ? 'kadr-btn-primary bg-[#1D4ED8]'
                          : 'bg-[#CBD5E1] dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          settings.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="kadr-divider flex items-center justify-between gap-3 border-t pt-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {settings.soundEnabled ? (
                        <Volume2 className="kadr-accent-text h-4 w-4 shrink-0" />
                      ) : (
                        <VolumeX className="kadr-muted-text h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                          Звуки интерфейса
                        </p>
                        <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                          Мягкие звуковые сигналы действий, завершения и ошибок
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      aria-label="Переключить звуки интерфейса"
                      data-no-feedback="true"
                      onClick={() => {
                        const next = !settings.soundEnabled;
                        onFeedbackChange?.({ soundEnabled: next });
                        if (next) {
                          triggerFeedback('success', {
                            forceSound: true,
                            forceHaptics: settings.hapticsEnabled,
                          });
                        }
                      }}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        settings.soundEnabled
                          ? 'kadr-btn-primary bg-[#1D4ED8]'
                          : 'bg-[#CBD5E1] dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* PWA Install */}
              <div className="kadr-divider border-t pt-4">
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Приложение на телефон
                </span>
                <PWAInstallButton variant="settings" />
              </div>

              {/* Notifications Permission Prompt */}
              {onOpenNotificationPrompt && (
                <div className="kadr-divider border-t pt-4">
                  <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Уведомления и фоновые пуши
                  </span>
                  <div className="kadr-subsurface space-y-2.5 rounded-lg border p-3.5">
                    <div className="flex items-start gap-2.5">
                      {notificationPermission === 'granted' ? (
                        <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
                      ) : notificationPermission === 'denied' || notificationPermission === 'unsupported' ? (
                        <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-red-400" />
                      ) : (
                        <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                          {notificationPermission === 'granted'
                            ? pushActive
                              ? 'Уведомления включены (даже при закрытом приложении)'
                              : 'Разрешение выдано, фоновые пуши не подключены'
                            : notificationPermission === 'denied'
                              ? 'Уведомления заблокированы в браузере'
                              : notificationPermission === 'unsupported'
                                ? 'Уведомления не поддерживаются в этом браузере'
                                : 'Разрешение на уведомления ещё не выдано'}
                        </p>
                        <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                          Нажмите кнопку ниже, чтобы снова открыть всплывающее окно запроса уведомлений.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenNotificationPrompt();
                      }}
                      className={
                        notificationPermission === 'granted' && pushActive
                          ? 'kadr-control inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors'
                          : 'kadr-btn-primary inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors'
                      }
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Открыть окно разрешения уведомлений
                    </button>
                  </div>
                </div>
              )}

              {/* Owner PIN */}
              <div className="kadr-divider border-t pt-4">
                <label
                  htmlFor="owner-new-pin"
                  className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300"
                >
                  {settings.ownerPinHash
                    ? 'Сменить PIN-код автора (оставьте пустым, чтобы не менять)'
                    : 'Установить PIN-код автора (чтобы добавлять и менять видео могли только вы)'}
                </label>
                <input
                  id="owner-new-pin"
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Минимум 4 символа"
                  className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                />
                <p className="kadr-muted-text mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
                  Локальная блокировка интерфейса в этом браузере (PBKDF2-SHA256 с солью).
                </p>

                {settings.ownerPinHash && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLockNow}
                      className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Заблокировать сейчас
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePin}
                      className="inline-flex h-9 items-center rounded-md px-3 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:text-red-400 dark:hover:bg-red-950/50"
                    >
                      Убрать PIN-код
                    </button>
                  </div>
                )}
              </div>

              {error && (
                <p className="rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300">
                  {error}
                </p>
              )}
            </div>

            <div className="kadr-modal-band kadr-divider flex items-center justify-end gap-2.5 border-t px-4 py-4 sm:px-6">
              <button
                type="button"
                onClick={onClose}
                className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="kadr-btn-primary h-10 rounded-md px-4 text-sm font-semibold"
              >
                Сохранить
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

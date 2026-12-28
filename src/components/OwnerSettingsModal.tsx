import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Cloud,
  Copy,
  Download,
  GraduationCap,
  Image as ImageIcon,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Unlock,
  Vibrate,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import type { HubSettings, SocialNetwork, ThemeMode } from '../types/video';
import { MAX_SOCIAL_NETWORKS, PRESET_SOCIAL_NETWORKS } from '../types/video';
import type { BrowserNotificationPermission } from '../utils/notifications';
import { hashPin, isLegacyPinHash, verifyPin } from '../utils/storage';
import { deriveShortLabel, sanitizeNetworkId, triggerBlobDownload } from '../utils/videoHelpers';
import { isHapticsSupported, triggerFeedback } from '../utils/feedback';
import {
  buildKwgtArchiveBlob,
  buildKwgtClipString,
  getKwgtFileName,
} from '../lib/kwgtTemplateBuilder';
import {
  buildWidgetFeedUrl,
  buildWidgetImageUrl,
  KWGT_WIDGET_LIST,
  KWGT_WIDGET_SPECS,
  type KwgtPreviewStyle,
  type KwgtWidgetKind,
  type KwgtWidgetSize,
  type PrivateWidgetConfig,
  type WidgetFeedSnapshot,
} from '../lib/widgetFeedSync';
import { KwgtWidgetPreview } from './KwgtWidgetPreview';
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
  onFeedbackChange?: (
    patch: Partial<
      Pick<HubSettings, 'soundEnabled' | 'soundVolume' | 'hapticsEnabled' | 'vibrationStrength'>
    >,
  ) => void;
  tutorialResumeStep?: number | null;
  tutorialTotalSteps?: number;
  onStartTutorial?: (startStep?: number) => void;
  kwgtConfig?: PrivateWidgetConfig | null;
  kwgtSnapshot?: WidgetFeedSnapshot | null;
  kwgtLoading?: boolean;
  kwgtBusy?: boolean;
  kwgtError?: string | null;
  onKwgtEnable?: () => void;
  onKwgtRotate?: () => void;
  onKwgtDisable?: () => void;
  onKwgtToggleTitle?: (include: boolean) => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Светлая', icon: Sun },
  { id: 'dark', label: 'Тёмная', icon: Moon },
  { id: 'system', label: 'Системная', icon: Monitor },
];

const FEEDBACK_PRESETS = [
  { value: 20, label: '20%' },
  { value: 50, label: '50%' },
  { value: 80, label: '80%' },
  { value: 100, label: '100%' },
] as const;

const KWGT_SIZE_LABELS: Record<KwgtWidgetSize, { short: string; label: string }> = {
  sm: { short: 'S', label: 'Компактный (2×2)' },
  md: { short: 'M', label: 'Средний (4×2)' },
  lg: { short: 'L', label: 'Подробный (4×3)' },
};

function getVibrationLevelLabel(value: number): string {
  if (value <= 0) return 'Выключена';
  if (value <= 25) return 'Едва заметная';
  if (value <= 55) return 'Средняя';
  if (value <= 85) return 'Сильная';
  return 'Максимум';
}

function getSoundLevelLabel(value: number): string {
  if (value <= 0) return 'Без звука';
  if (value <= 25) return 'Тихо';
  if (value <= 55) return 'Средне';
  if (value <= 85) return 'Громко';
  return 'Максимум';
}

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
  tutorialResumeStep = null,
  tutorialTotalSteps = 10,
  onStartTutorial,
  kwgtConfig = null,
  kwgtSnapshot = null,
  kwgtLoading = false,
  kwgtBusy = false,
  kwgtError = null,
  onKwgtEnable,
  onKwgtRotate,
  onKwgtDisable,
  onKwgtToggleTitle,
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
  const [kwgtKind, setKwgtKind] = useState<KwgtWidgetKind>('hub_dashboard');
  const [kwgtSize, setKwgtSize] = useState<KwgtWidgetSize>('md');
  const [kwgtStyle, setKwgtStyle] = useState<KwgtPreviewStyle>('dark');
  const [copiedKwgt, setCopiedKwgt] = useState<string | null>(null);
  const lastHapticPreviewAt = useRef(0);
  const lastSoundPreviewAt = useRef(0);

  const previewVibration = (val: number, immediate = false) => {
    if (val <= 0) return;
    const now = performance.now();
    if (!immediate && now - lastHapticPreviewAt.current < 190) return;
    lastHapticPreviewAt.current = now;
    triggerFeedback('toggle', {
      forceHaptics: true,
      forceSound: false,
      vibrationStrength: val,
      bypassGestureCheck: true,
    });
  };

  const previewSound = (val: number, immediate = false) => {
    if (val <= 0) return;
    const now = performance.now();
    if (!immediate && now - lastSoundPreviewAt.current < 140) return;
    lastSoundPreviewAt.current = now;
    triggerFeedback('toggle', {
      forceSound: true,
      forceHaptics: false,
      soundVolume: val,
      bypassGestureCheck: true,
    });
  };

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
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-slate-300">
                    Звук и виброотклик
                  </span>
                  {(settings.soundEnabled || settings.hapticsEnabled) && (
                    <button
                      type="button"
                      data-no-feedback="true"
                      onClick={() =>
                        triggerFeedback('success', {
                          forceSound: settings.soundEnabled && settings.soundVolume > 0,
                          forceHaptics: settings.hapticsEnabled && settings.vibrationStrength > 0,
                          soundVolume: settings.soundVolume,
                          vibrationStrength: settings.vibrationStrength,
                          bypassGestureCheck: true,
                        })
                      }
                      className="kadr-control inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold transition-colors"
                    >
                      <Play className="kadr-accent-text h-3 w-3 fill-current" />
                      Проверить
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {/* Vibration Card */}
                  <div className="kadr-subsurface rounded-xl border p-3.5 transition-colors">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            settings.hapticsEnabled && settings.vibrationStrength > 0
                              ? 'bg-[var(--kadr-accent-soft)] text-[var(--kadr-accent)]'
                              : 'bg-black/5 text-[#64748B] dark:bg-white/5 dark:text-slate-400'
                          }`}
                        >
                          <Vibrate className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold leading-tight text-[#0F172A] dark:text-slate-100">
                            Виброотклик
                          </p>
                          <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                            {isHapticsSupported()
                              ? 'Тактильный отклик на нажатия и события'
                              : 'Будет работать на телефоне (Android)'}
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
                            previewVibration(settings.vibrationStrength || 60, true);
                          }
                        }}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                          settings.hapticsEnabled
                            ? 'kadr-accent-indicator'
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

                    {settings.hapticsEnabled && (
                      <div className="kadr-divider mt-3.5 space-y-2.5 border-t pt-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <label
                            htmlFor="vibration-strength-slider"
                            className="text-xs font-medium text-[#475569] dark:text-slate-300"
                          >
                            Сила ·{' '}
                            <span className="kadr-muted-text font-normal">
                              {getVibrationLevelLabel(settings.vibrationStrength)}
                            </span>
                          </label>
                          <span className="font-mono text-sm font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                            {settings.vibrationStrength}%
                          </span>
                        </div>

                        <div className="relative flex h-8 items-center">
                          <div className="pointer-events-none absolute inset-x-0 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                            <div
                              className="kadr-accent-indicator h-full rounded-full transition-[width] duration-75"
                              style={{ width: `${settings.vibrationStrength}%` }}
                            />
                          </div>
                          <input
                            id="vibration-strength-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            data-no-feedback="true"
                            value={settings.vibrationStrength}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              onFeedbackChange?.({ vibrationStrength: val });
                              previewVibration(val);
                            }}
                            onPointerUp={(e) => {
                              previewVibration(Number((e.target as HTMLInputElement).value), true);
                            }}
                            onKeyUp={(e) => {
                              previewVibration(Number((e.target as HTMLInputElement).value), true);
                            }}
                            className="kadr-range relative z-10 h-8 w-full"
                          />
                        </div>

                        <div className="kadr-segmented grid grid-cols-4 gap-1 rounded-lg border p-1">
                          {FEEDBACK_PRESETS.map((preset) => {
                            const active = settings.vibrationStrength === preset.value;
                            return (
                              <button
                                key={preset.value}
                                type="button"
                                data-no-feedback="true"
                                onClick={() => {
                                  onFeedbackChange?.({ vibrationStrength: preset.value });
                                  previewVibration(preset.value, true);
                                }}
                                className={`h-7 rounded-md font-mono text-[11px] font-semibold tabular-nums transition-all ${
                                  active
                                    ? 'kadr-segmented-active'
                                    : 'kadr-muted-text hover:text-[#0F172A] dark:hover:text-slate-100'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sound Card */}
                  <div className="kadr-subsurface rounded-xl border p-3.5 transition-colors">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            settings.soundEnabled && settings.soundVolume > 0
                              ? 'bg-[var(--kadr-accent-soft)] text-[var(--kadr-accent)]'
                              : 'bg-black/5 text-[#64748B] dark:bg-white/5 dark:text-slate-400'
                          }`}
                        >
                          {!settings.soundEnabled || settings.soundVolume <= 0 ? (
                            <VolumeX className="h-4.5 w-4.5" />
                          ) : settings.soundVolume <= 50 ? (
                            <Volume1 className="h-4.5 w-4.5" />
                          ) : (
                            <Volume2 className="h-4.5 w-4.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold leading-tight text-[#0F172A] dark:text-slate-100">
                            Звуки интерфейса
                          </p>
                          <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                            Сигналы действий, успеха и ошибок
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
                            previewSound(settings.soundVolume || 70, true);
                          }
                        }}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                          settings.soundEnabled
                            ? 'kadr-accent-indicator'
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

                    {settings.soundEnabled && (
                      <div className="kadr-divider mt-3.5 space-y-2.5 border-t pt-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <label
                            htmlFor="sound-volume-slider"
                            className="text-xs font-medium text-[#475569] dark:text-slate-300"
                          >
                            Громкость ·{' '}
                            <span className="kadr-muted-text font-normal">
                              {getSoundLevelLabel(settings.soundVolume)}
                            </span>
                          </label>
                          <span className="font-mono text-sm font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                            {settings.soundVolume}%
                          </span>
                        </div>

                        <div className="relative flex h-8 items-center">
                          <div className="pointer-events-none absolute inset-x-0 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                            <div
                              className="kadr-accent-indicator h-full rounded-full transition-[width] duration-75"
                              style={{ width: `${settings.soundVolume}%` }}
                            />
                          </div>
                          <input
                            id="sound-volume-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            data-no-feedback="true"
                            value={settings.soundVolume}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              onFeedbackChange?.({ soundVolume: val });
                              previewSound(val);
                            }}
                            onPointerUp={(e) => {
                              previewSound(Number((e.target as HTMLInputElement).value), true);
                            }}
                            onKeyUp={(e) => {
                              previewSound(Number((e.target as HTMLInputElement).value), true);
                            }}
                            className="kadr-range relative z-10 h-8 w-full"
                          />
                        </div>

                        <div className="kadr-segmented grid grid-cols-4 gap-1 rounded-lg border p-1">
                          {FEEDBACK_PRESETS.map((preset) => {
                            const active = settings.soundVolume === preset.value;
                            return (
                              <button
                                key={preset.value}
                                type="button"
                                data-no-feedback="true"
                                onClick={() => {
                                  onFeedbackChange?.({ soundVolume: preset.value });
                                  previewSound(preset.value, true);
                                }}
                                className={`h-7 rounded-md font-mono text-[11px] font-semibold tabular-nums transition-all ${
                                  active
                                    ? 'kadr-segmented-active'
                                    : 'kadr-muted-text hover:text-[#0F172A] dark:hover:text-slate-100'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Interactive Tutorial */}
              {onStartTutorial && (
                <div className="kadr-divider border-t pt-4">
                  <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Обучение и обзор функций
                  </span>
                  <div className="kadr-subsurface space-y-2.5 rounded-lg border p-3.5">
                    <div className="flex items-start gap-2.5">
                      <GraduationCap className="kadr-accent-text mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                          {tutorialResumeStep !== null && tutorialResumeStep > 0
                            ? `Обучение приостановлено (шаг ${tutorialResumeStep + 1} из ${tutorialTotalSteps})`
                            : 'Интерактивный гид по всем функциям'}
                        </p>
                        <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                          Покажем, как добавлять ролики, отмечать соцсети, работать в группах, настраивать стили и фон. В любой момент можно перейти в нужный раздел или остановить обучение.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {tutorialResumeStep !== null && tutorialResumeStep > 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              triggerFeedback('open');
                              onClose();
                              onStartTutorial(tutorialResumeStep);
                            }}
                            className="kadr-btn-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                            Продолжить (шаг {tutorialResumeStep + 1})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerFeedback('open');
                              onClose();
                              onStartTutorial(0);
                            }}
                            className="kadr-control inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                            Сначала
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            triggerFeedback('open');
                            onClose();
                            onStartTutorial(0);
                          }}
                          className="kadr-btn-primary inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors"
                        >
                          <GraduationCap className="h-4 w-4 shrink-0" />
                          Пройти обучение
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* PWA Install */}
              <div className="kadr-divider border-t pt-4">
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Приложение на телефон
                </span>
                <PWAInstallButton variant="settings" />
              </div>

              {/* Desktop Widgets (KWGT) */}
              {onKwgtEnable && (
                <div className="kadr-divider border-t pt-4">
                  <span className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-slate-300">
                    <Link2 className="kadr-accent-text h-3.5 w-3.5" />
                    Виджеты на рабочий стол (KWGT)
                  </span>

                  {(() => {
                    const spec = KWGT_WIDGET_SPECS[kwgtKind];
                    const feedUrl = kwgtConfig ? buildWidgetFeedUrl(kwgtConfig.token, kwgtKind) : '';
                    const imageUrl = kwgtConfig
                      ? buildWidgetImageUrl(kwgtConfig.token, kwgtKind, kwgtSize, kwgtStyle)
                      : '';
                    const formulaSnippet = feedUrl ? spec.buildFormula(feedUrl, kwgtSize) : '';
                    const previewSnapshot: WidgetFeedSnapshot = kwgtSnapshot ?? {
                      totalVideos: 0,
                      publishedVideos: 0,
                      unpublishedVideos: 0,
                      archivedVideos: 0,
                      addedTodayCount: 0,
                      addedWeekCount: 0,
                      publishedWeekCount: 0,
                      recentOpenedCount: 0,
                      groupsCount: 0,
                      ownerGroupsCount: 0,
                      invitesCount: 0,
                      totalSizeLabel: '0 КБ',
                      totalDurationLabel: '0:00',
                      queueSizeLabel: '0 КБ',
                      queueDurationLabel: '0:00',
                      topPlatformLabel: '',
                      topPlatformCount: 0,
                      platformsSummary: '',
                      latestTitle: '',
                      latestStatusLabel: '',
                      nextUpTitle: '',
                    };
                    const isPreviewHost =
                      typeof window !== 'undefined' &&
                      (window.location.hostname.includes('ais-dev-') ||
                        window.location.hostname === 'localhost' ||
                        window.location.hostname === '127.0.0.1');

                    const copyKwgtText = async (text: string, key: string) => {
                      try {
                        await navigator.clipboard.writeText(text);
                        setCopiedKwgt(key);
                        setTimeout(() => setCopiedKwgt((cur) => (cur === key ? null : cur)), 1600);
                      } catch {
                        // Ignore clipboard errors
                      }
                    };

                    return (
                      <div className="kadr-subsurface space-y-3 rounded-xl border p-3">
                        <p className="kadr-muted-text text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                          Выберите один из 8 виджетов, оцените предпросмотр на экране и скопируйте специальную ссылку с готовой формулой для KWGT.
                        </p>

                        {/* 8-Widget selector */}
                        <div className="space-y-1.5">
                          <span className="kadr-muted-text block text-[10px] font-medium uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                            Выбор виджета (8 вариантов)
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                            {KWGT_WIDGET_LIST.map((wk) => {
                              const active = kwgtKind === wk;
                              return (
                                <button
                                  key={wk}
                                  type="button"
                                  onClick={() => {
                                    triggerFeedback('toggle');
                                    setKwgtKind(wk);
                                  }}
                                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                                    active
                                      ? 'kadr-btn-primary border-transparent'
                                      : 'kadr-control'
                                  }`}
                                >
                                  {KWGT_WIDGET_SPECS[wk].shortLabel}
                                </button>
                              );
                            })}
                          </div>
                          <p className="kadr-muted-text text-[10px] leading-snug text-[#64748B] dark:text-slate-400">
                            <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                              {spec.label}:
                            </span>{' '}
                            {spec.description}.
                          </p>
                        </div>

                        {/* Size & preview style controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="kadr-segmented inline-flex rounded-md border p-0.5">
                            {(['sm', 'md', 'lg'] as KwgtWidgetSize[]).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => {
                                  triggerFeedback('toggle');
                                  setKwgtSize(sz);
                                }}
                                title={KWGT_SIZE_LABELS[sz].label}
                                className={`h-6 rounded px-2 text-[10px] font-bold transition-colors ${
                                  kwgtSize === sz ? 'kadr-segmented-active' : 'kadr-muted-text'
                                }`}
                              >
                                {KWGT_SIZE_LABELS[sz].short}
                              </button>
                            ))}
                          </div>

                          <div className="kadr-segmented inline-flex rounded-md border p-0.5">
                            {(
                              [
                                { id: 'dark', label: 'Тёмный' },
                                { id: 'light', label: 'Светлый' },
                                { id: 'glass', label: 'Стекло' },
                              ] as { id: KwgtPreviewStyle; label: string }[]
                            ).map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  triggerFeedback('toggle');
                                  setKwgtStyle(st.id);
                                }}
                                className={`h-6 rounded px-2 text-[10px] font-semibold transition-colors ${
                                  kwgtStyle === st.id ? 'kadr-segmented-active' : 'kadr-muted-text'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Live in-app wallpaper preview */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="kadr-muted-text text-[10px] font-medium uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                              Предпросмотр на экране
                            </span>
                            <span className="kadr-muted-text text-[10px] text-[#64748B] dark:text-slate-400">
                              {KWGT_SIZE_LABELS[kwgtSize].label}
                            </span>
                          </div>
                        <KwgtWidgetPreview
                          kind={kwgtKind}
                          size={kwgtSize}
                          style={kwgtStyle}
                          snapshot={previewSnapshot}
                          includeLatestTitle={Boolean(kwgtConfig?.includeLatestTitle)}
                        />
                      </div>

                      {!user ? (
                        <div className="space-y-2 pt-0.5">
                          <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                            Войдите через Google, чтобы создать защищённую ссылку для «{spec.label}».
                          </p>
                          <button
                            type="button"
                            disabled={signingIn}
                            onClick={() => {
                              triggerFeedback('open');
                              void signInWithGoogle();
                            }}
                            className="kadr-btn-primary inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-60"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Войти через Google
                          </button>
                        </div>
                      ) : kwgtLoading ? (
                        <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                          Загрузка настроек ссылки…
                        </p>
                      ) : !kwgtConfig ? (
                        <button
                          type="button"
                          disabled={kwgtBusy}
                          onClick={() => {
                            triggerFeedback('open');
                            onKwgtEnable();
                          }}
                          className="kadr-btn-primary inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-60"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {kwgtBusy ? 'Создание…' : `Создать ссылку для «${spec.shortLabel}»`}
                        </button>
                      ) : (
                        <div className="space-y-2.5">
                          {/* Privacy checkbox (button role="checkbox" for reliable Android Chrome toggle) */}
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={kwgtConfig.includeLatestTitle}
                            data-no-feedback
                            disabled={kwgtBusy}
                            onClick={() => {
                              triggerFeedback('toggle');
                              onKwgtToggleTitle?.(!kwgtConfig.includeLatestTitle);
                            }}
                            className={`kadr-divider flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-60 ${
                              kwgtKind === 'latest_video' && !kwgtConfig.includeLatestTitle
                                ? 'ring-1 ring-[#1D4ED8]/40 dark:ring-blue-400/40'
                                : ''
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                kwgtConfig.includeLatestTitle
                                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                                  : 'border-[#94A3B8] bg-transparent dark:border-slate-500'
                              }`}
                            >
                              {kwgtConfig.includeLatestTitle && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[11px] font-semibold text-[#0F172A] dark:text-slate-100">
                                Передавать названия роликов
                              </span>
                              <span className="kadr-muted-text block text-[10px] leading-snug text-[#64748B] dark:text-slate-400">
                                {kwgtConfig.includeLatestTitle
                                  ? 'Включено: передаются заголовки свежего и следующего роликов.'
                                  : 'Выключено: передаются только счётчики, проценты, соцсети, объём и время.'}
                              </span>
                            </span>
                          </button>

                          {/* 100% Free KWGT Method: Live Styled PNG Card via Image Module */}
                          <div className="kadr-divider space-y-2.5 rounded-lg border border-emerald-500/30 bg-emerald-50/40 p-2.5 dark:border-emerald-400/25 dark:bg-emerald-950/20">
                            <div>
                              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A] dark:text-slate-100">
                                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" />
                                Со стилем в бесплатном KWGT (без Pro)
                              </span>
                              <p className="kadr-muted-text mt-0.5 text-[10px] leading-snug text-[#475569] dark:text-slate-300">
                                Импорт файлов в KWGT платный, но элемент <strong>«Изображение»</strong> по ссылке работает бесплатно — сервер сам рисует карточку с фоном, рамкой, плитками и свежими цифрами!
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                readOnly
                                value={imageUrl}
                                aria-label={`Ссылка на картинку виджета «${spec.label}» для бесплатного KWGT`}
                                className="kadr-control min-w-0 flex-1 truncate rounded-md border px-2.5 py-1.5 font-mono text-[10px]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  triggerFeedback('open');
                                  void copyKwgtText(imageUrl, 'imageUrl');
                                }}
                                aria-label="Скопировать ссылку-картинку для KWGT"
                                className="kadr-btn-primary inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold"
                              >
                                {copiedKwgt === 'imageUrl' ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 shrink-0" />
                                    Готово!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                    Копировать
                                  </>
                                )}
                              </button>
                            </div>

                            <ol className="kadr-muted-text list-inside list-decimal space-y-0.5 text-[10px] leading-snug text-[#475569] dark:text-slate-300">
                              <li>
                                Откройте пустой виджет KWGT → нажмите <strong>+</strong> → <strong>Изображение</strong>.
                              </li>
                              <li>
                                Нажмите <strong>Битмап</strong> → значок <strong>калькулятора</strong> справа сверху → вставьте скопированную ссылку.
                              </li>
                              <li>
                                Увеличьте <strong>Ширину</strong> (например, 680–720) и сохраните — картинка обновляется сама каждые 5 минут.
                              </li>
                            </ol>
                          </div>

                          {/* Optional KWGT Pro & Manual Text/JSON Controls */}
                          <details className="kadr-divider rounded-lg border px-2.5 py-2">
                            <summary className="cursor-pointer select-none text-[11px] font-semibold text-[#475569] dark:text-slate-300">
                              Для KWGT Pro или ручной настройки текста (JSON и .kwgt)
                            </summary>

                            <div className="mt-2.5 space-y-2.5">
                              {/* Styled KWGT Preset Export (##KUSTOMCLIP## + .kwgt file — requires KWGT Pro) */}
                              <div className="space-y-1.5">
                                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-[#0F172A] dark:text-slate-100">
                                  <Sparkles className="kadr-accent-text h-3 w-3 shrink-0" />
                                  Шаблон со слоями (требует KWGT Pro)
                                </span>
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerFeedback('open');
                                      const clip = buildKwgtClipString(kwgtKind, kwgtSize, kwgtStyle, feedUrl);
                                      void copyKwgtText(clip, 'clip');
                                    }}
                                    className="kadr-control inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold"
                                  >
                                    {copiedKwgt === 'clip' ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                                        Скопировано!
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5 shrink-0" />
                                        Копировать слои
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerFeedback('open');
                                      const blob = buildKwgtArchiveBlob(kwgtKind, kwgtSize, kwgtStyle, feedUrl);
                                      triggerBlobDownload(blob, getKwgtFileName(kwgtKind, kwgtSize, kwgtStyle));
                                    }}
                                    className="kadr-control inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold"
                                  >
                                    <Download className="h-3.5 w-3.5 shrink-0" />
                                    Скачать .kwgt
                                  </button>
                                </div>
                              </div>

                              {/* Widget-specific JSON Feed URL */}
                              <div className="space-y-1">
                                <span className="kadr-muted-text block text-[10px] font-medium uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                                  Спец. JSON-ссылка для «{spec.label}»
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    readOnly
                                    value={feedUrl}
                                    aria-label={`Специальная ссылка JSON для виджета «${spec.label}»`}
                                    className="kadr-control min-w-0 flex-1 truncate rounded-md border px-2.5 py-1.5 font-mono text-[10px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void copyKwgtText(feedUrl, 'url')}
                                    aria-label="Скопировать ссылку JSON для KWGT"
                                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border"
                                  >
                                    {copiedKwgt === 'url' ? (
                                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Ready KWGT Formula tailored to selected widget + size */}
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="kadr-muted-text block text-[10px] font-medium uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                                    Текстовая формула (вручную)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void copyKwgtText(formulaSnippet, 'formula')}
                                    className="kadr-control inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-semibold"
                                  >
                                    {copiedKwgt === 'formula' ? (
                                      <>
                                        <Check className="h-3 w-3 text-[#15803D]" />
                                        Скопировано
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        Копировать
                                      </>
                                    )}
                                  </button>
                                </div>
                                <textarea
                                  readOnly
                                  rows={formulaSnippet.split('\n').length}
                                  value={formulaSnippet}
                                  aria-label="Формула для KWGT"
                                  className="kadr-control w-full resize-none rounded-md border px-2.5 py-1.5 font-mono text-[10px] leading-relaxed"
                                />
                              </div>

                              {/* Tap-to-copy individual JSON field formulas */}
                              <div className="space-y-1">
                                <span className="kadr-muted-text block text-[10px] font-medium text-[#64748B] dark:text-slate-400">
                                  Отдельные поля (нажмите, чтобы скопировать формулу):
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {spec.fields.map((field) => {
                                    const fieldFormula = `$wg("${feedUrl}", json, ${field.key})$`;
                                    const chipKey = `field:${field.key}`;
                                    const isCopied = copiedKwgt === chipKey;
                                    return (
                                      <button
                                        key={field.key}
                                        type="button"
                                        onClick={() => void copyKwgtText(fieldFormula, chipKey)}
                                        className="kadr-control inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium"
                                        title={`Скопировать формулу для поля ${field.key}`}
                                      >
                                        {isCopied ? (
                                          <Check className="h-2.5 w-2.5 text-[#15803D]" />
                                        ) : (
                                          <Copy className="h-2.5 w-2.5 opacity-70" />
                                        )}
                                        <span>{field.label}</span>
                                        <span className="kadr-muted-text font-mono text-[9px]">
                                          {field.key}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </details>

                          {isPreviewHost && (
                            <p className="rounded-md border border-amber-300/60 bg-amber-50/70 px-2.5 py-1.5 text-[10px] leading-snug text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                              Чтобы KWGT работал всегда, копируйте ссылку из настроек на основном адресе сайта (Render).
                            </p>
                          )}

                          {/* Rotate & Disable */}
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              disabled={kwgtBusy}
                              onClick={() => {
                                triggerFeedback('open');
                                onKwgtRotate?.();
                              }}
                              className="kadr-control inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold disabled:opacity-60"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Обновить ссылку
                            </button>
                            <button
                              type="button"
                              disabled={kwgtBusy}
                              onClick={() => {
                                triggerFeedback('open');
                                onKwgtDisable?.();
                              }}
                              className="kadr-control inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold text-[#DC2626] disabled:opacity-60 dark:text-red-400"
                            >
                              <Power className="h-3 w-3" />
                              Отключить
                            </button>
                          </div>
                        </div>
                      )}

                        {kwgtError && (
                          <p className="text-[11px] font-medium text-[#DC2626] dark:text-red-400">
                            {kwgtError}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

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

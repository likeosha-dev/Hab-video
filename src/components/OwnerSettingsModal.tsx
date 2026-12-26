import { useEffect, useState } from 'react';
import { Cloud, Lock, LogIn, LogOut, Monitor, Moon, Sun, Unlock, X } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import type { HubSettings, ThemeMode } from '../types/video';
import { hashPin } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface OwnerSettingsModalProps {
  isOpen: boolean;
  mode: 'settings' | 'unlock';
  settings: HubSettings;
  onClose: () => void;
  onSaveSettings: (next: HubSettings) => void;
  onThemeChange: (theme: ThemeMode) => void;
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
  onClose,
  onSaveSettings,
  onThemeChange,
}: OwnerSettingsModalProps) {
  const { user, signingIn, authError, signInWithGoogle, signOutUser } = useFirebase();
  const [newPin, setNewPin] = useState('');
  const [unlockPin, setUnlockPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNewPin('');
    setUnlockPin('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!unlockPin.trim()) {
      setError('Введите PIN-код автора.');
      return;
    }
    const candidateHash = await hashPin(unlockPin);
    if (candidateHash !== settings.ownerPinHash) {
      setError('Неверный PIN-код.');
      return;
    }
    onSaveSettings({ ...settings, locked: false });
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let ownerPinHash = settings.ownerPinHash;
    if (newPin.trim()) {
      if (newPin.trim().length < 4) {
        setError('PIN-код должен быть не короче 4 символов.');
        return;
      }
      ownerPinHash = await hashPin(newPin);
    }

    onSaveSettings({
      ...settings,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4 dark:border-slate-800">
          <h2 id="owner-modal-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
            {mode === 'unlock' ? 'Вход автора' : 'Настройки'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'unlock' ? (
          <form onSubmit={handleUnlock} className="space-y-4 overflow-y-auto px-6 py-5">
            <p className="text-sm text-[#475569] dark:text-slate-300">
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
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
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
                className="h-10 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Unlock className="h-4 w-4" />
                Разблокировать
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-y-auto">
            <div className="space-y-5 px-6 py-5">
              {/* Cloud Account (Firebase Google Auth) */}
              <div>
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Облачная синхронизация
                </span>
                <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  {user ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          <Cloud className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
                          <span className="truncate">{user.displayName || user.email || 'Google-аккаунт'}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                          Список видео и настройки синхронизируются
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void signOutUser()}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Выйти
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                        Войдите через Google, чтобы синхронизировать очередь видео, подписи и даты между телефоном и компьютером. Сами видеофайлы остаются в памяти устройства.
                      </p>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void signInWithGoogle()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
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

              {/* Appearance / Theme */}
              <div className="border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Оформление
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F9] p-1 dark:bg-slate-800">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const active = settings.theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onThemeChange(option.id)}
                        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#0F172A] shadow-sm dark:bg-slate-950 dark:text-slate-100'
                            : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PWA Install */}
              <div className="border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
                <span className="mb-2 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Приложение на телефон
                </span>
                <PWAInstallButton variant="settings" />
              </div>

              {/* Owner PIN */}
              <div className="border-t border-[#E4E7EC] pt-4 dark:border-slate-800">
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
                  className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
                  Код хранится в виде SHA-256 хеша в этом браузере.
                </p>

                {settings.ownerPinHash && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLockNow}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E7EC] bg-[#F8FAFC] px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="h-10 rounded-md bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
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

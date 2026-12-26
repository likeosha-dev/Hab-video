import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'settings';
}

export function PWAInstallButton({ variant = 'toolbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (variant === 'toolbar') {
    if (isInstalled || (!isInstallable && !isIOS)) {
      return null;
    }

    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              setShowGuide(true);
            }
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Установить
        </button>

        {showGuide && (
          <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />
        )}
      </>
    );
  }

  // Settings variant: always visible with honest status
  if (isInstalled) {
    return (
      <p className="text-xs leading-relaxed text-[#15803D] dark:text-emerald-400">
        Приложение уже установлено на этом устройстве и открывается в отдельном окне.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {isInstallable ? (
        <button
          type="button"
          onClick={() => {
            void install();
          }}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Download className="h-4 w-4" />
          Установить «Кадр» на устройство
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Smartphone className="h-4 w-4" />
          Как установить на телефон
        </button>
      )}
      <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
        После установки «Кадр» появится на главном экране и будет работать как обычное приложение.
      </p>

      {showGuide && (
        <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />
      )}
    </div>
  );
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="install-guide-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
            Установка на {isIOS ? 'iPhone / iPad' : 'телефон'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            <li>1. Откройте приложение в браузере Safari.</li>
            <li>2. Нажмите кнопку <strong className="text-[#0F172A] dark:text-white">«Поделиться»</strong> внизу экрана.</li>
            <li>3. Выберите пункт <strong className="text-[#0F172A] dark:text-white">«На экран Домой»</strong> и нажмите «Добавить».</li>
          </ol>
        ) : (
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            <p>
              <strong className="text-[#0F172A] dark:text-white">Android (Chrome):</strong> откройте меню браузера (три точки) и выберите «Установить приложение» или «Добавить на главный экран».
            </p>
            <p>
              <strong className="text-[#0F172A] dark:text-white">iPhone / iPad (Safari):</strong> нажмите «Поделиться» → «На экран Домой» → «Добавить».
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-10 w-full rounded-md bg-[#1D4ED8] text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Понятно
        </button>
      </div>
    </div>
  );
}

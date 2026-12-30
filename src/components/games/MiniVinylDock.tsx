import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ScrollingTrackText } from './ScrollingTrackText';
import {
  getTetrisTrackMeta,
  getVinylTheme,
  stopBackgroundListening,
  useTetrisMusicStore,
} from './tetrisMusic';

interface MiniVinylDockProps {
  onOpenSpeakers: () => void;
}

export function MiniVinylDock({ onOpenSpeakers }: MiniVinylDockProps) {
  const music = useTetrisMusicStore();
  const [launching, setLaunching] = useState(false);

  // Visible whenever listening mode continues in background and the full Tetris screen isn't open
  const visible =
    !music.tetrisMounted &&
    music.speakersMode &&
    music.trackId !== 'off' &&
    !music.musicPaused &&
    music.musicVolume > 0;

  useEffect(() => {
    if (!visible) {
      setLaunching(false);
    }
  }, [visible]);

  if (!visible) return null;

  const meta = getTetrisTrackMeta(music.trackId);
  const theme = getVinylTheme(music.trackId);

  const handleOpen = () => {
    if (launching) return;
    setLaunching(true);
    window.setTimeout(() => {
      onOpenSpeakers();
    }, 150);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[60] flex justify-center px-3 sm:bottom-4 short-landscape:bottom-1.5">
      <div
        className={`pointer-events-auto flex items-center gap-2 rounded-full border border-slate-700/90 bg-slate-900/95 py-1.5 pl-1.5 pr-2 text-slate-100 shadow-[0_14px_34px_rgba(2,6,23,0.52),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none short-landscape:py-1 short-landscape:pl-1 ${
          launching
            ? 'scale-110 -translate-y-7 opacity-0'
            : 'animate-[kadrDockSlideIn_320ms_cubic-bezier(0.16,1,0.3,1)_both]'
        }`}
      >
        <button
          type="button"
          onClick={handleOpen}
          title="Открыть колонки и виниловый плеер"
          aria-label={`Открыть колонки: играет ${meta.label}`}
          className="group flex min-w-0 items-center gap-2.5 rounded-full pr-1.5 text-left transition-transform active:scale-95"
        >
          {/* Spinning Mini Vinyl Record */}
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center short-landscape:h-8 short-landscape:w-8">
            {/* Soft radial accent glow behind disc */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full opacity-45 blur-[6px]"
              style={{ background: theme.labelBg }}
            />
            <div
              className="relative flex h-10 w-10 items-center justify-center rounded-full shadow-[0_3px_10px_rgba(0,0,0,0.75)] animate-[spin_2.2s_linear_infinite] motion-reduce:animate-none short-landscape:h-8 short-landscape:w-8"
              style={{
                background:
                  'repeating-radial-gradient(circle at 50% 50%, #0b0e14 0px, #0b0e14 1.5px, #1b2231 2px, #090c11 2.6px)',
              }}
            >
              <div className="pointer-events-none absolute inset-[1px] rounded-full border border-white/15" />
              <div
                className="flex h-[18px] w-[18px] items-center justify-center rounded-full border shadow-inner"
                style={{
                  background: theme.labelBg,
                  borderColor: `${theme.labelAccent}66`,
                }}
              >
                <div className="h-1.5 w-1.5 rounded-full border border-slate-300/75 bg-slate-950" />
              </div>
            </div>
          </div>

          <div className="min-w-0 max-w-[155px] sm:max-w-[220px] short-landscape:max-w-[260px]">
            <ScrollingTrackText
              text={meta.label}
              className="text-xs font-semibold leading-tight text-white"
            />
            <span className="block truncate text-[10px] leading-tight text-slate-400">
              К колонкам
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            stopBackgroundListening();
          }}
          aria-label="Остановить музыку"
          title="Остановить музыку"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

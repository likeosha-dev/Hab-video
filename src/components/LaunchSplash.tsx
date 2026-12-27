import { useEffect, useState } from 'react';

export type SplashPhase = 'enter' | 'exit' | 'done';

interface LaunchSplashProps {
  onPhaseChange?: (phase: SplashPhase) => void;
}

export function LaunchSplash({ onPhaseChange }: LaunchSplashProps) {
  const [phase, setPhase] = useState<SplashPhase>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'done';
    }
    return 'enter';
  });

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  useEffect(() => {
    if (phase === 'done') return;

    if (phase === 'enter') {
      const exitTimer = window.setTimeout(() => {
        setPhase('exit');
      }, 920);
      return () => window.clearTimeout(exitTimer);
    }

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 460);
    return () => window.clearTimeout(doneTimer);
  }, [phase]);

  if (phase === 'done') return null;

  const isExiting = phase === 'exit';

  return (
    <div
      aria-hidden="true"
      onClick={() => {
        if (phase === 'enter') setPhase('exit');
      }}
      className={`kadr-splash fixed inset-0 z-[70] flex select-none items-center justify-center overflow-hidden ${
        isExiting ? 'kadr-splash-exit pointer-events-none' : 'cursor-pointer'
      }`}
    >
      {/* Subtle ambient glow matched to active accent color */}
      <div className="kadr-splash-glow pointer-events-none absolute h-80 w-80 rounded-full" />

      <div className="relative flex flex-col items-center px-6 text-center">
        {/* Emblem container */}
        <div className="kadr-splash-badge relative flex h-24 w-24 items-center justify-center rounded-[24px] bg-[#0F172A] shadow-2xl ring-1 ring-white/10">
          <div className="kadr-splash-halo pointer-events-none absolute inset-0 rounded-[24px]" />
          <svg
            viewBox="0 0 96 96"
            className="h-24 w-24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="17"
              y="22"
              width="62"
              height="52"
              rx="10"
              stroke="#FFFFFF"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="kadr-splash-frame"
            />
            <polygon
              points="41,36 41,60 61,48"
              style={{ fill: 'var(--kadr-accent, #3B82F6)' }}
              className="kadr-splash-play"
            />
          </svg>
        </div>

        {/* Wordmark & subtitle */}
        <h1 className="kadr-splash-title mt-5 text-3xl font-bold tracking-tight">
          Кадр
        </h1>
        <p className="kadr-splash-subtitle kadr-muted-text mt-1 text-xs font-medium tracking-[0.14em] uppercase opacity-75">
          Личный видеохаб
        </p>

        {/* Sleek timeline sweep */}
        <div className="mt-5 h-[2px] w-28 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
          <div className="kadr-splash-line h-full w-full origin-center rounded-full" />
        </div>
      </div>
    </div>
  );
}

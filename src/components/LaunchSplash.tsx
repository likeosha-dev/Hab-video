import { useEffect, useState } from 'react';

export type SplashPhase = 'enter' | 'exit' | 'done';

interface LaunchSplashProps {
  onPhaseChange?: (phase: SplashPhase) => void;
}

declare global {
  interface Window {
    __kadrBootStartedAt?: number;
  }
}

export function LaunchSplash({ onPhaseChange }: LaunchSplashProps) {
  const [phase, setPhase] = useState<SplashPhase>(() => {
    if (typeof window === 'undefined') return 'done';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.getElementById('kadr-boot-splash')?.remove();
      return 'done';
    }
    const el = document.getElementById('kadr-boot-splash');
    if (!el) return 'done';
    return el.classList.contains('is-exiting') ? 'exit' : 'enter';
  });

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  useEffect(() => {
    const el = document.getElementById('kadr-boot-splash');
    if (!el) {
      setPhase('done');
      return;
    }

    if (phase === 'done') {
      el.remove();
      return;
    }

    if (phase === 'enter') {
      const handleEarlyTap = () => setPhase('exit');
      el.addEventListener('click', handleEarlyTap, { once: true });

      const startedAt = window.__kadrBootStartedAt ?? 0;
      const elapsed = Math.max(0, performance.now() - startedAt);
      const remaining = Math.max(0, 2650 - elapsed);

      const exitTimer = window.setTimeout(() => {
        setPhase('exit');
      }, remaining);

      return () => {
        el.removeEventListener('click', handleEarlyTap);
        window.clearTimeout(exitTimer);
      };
    }

    el.classList.add('is-exiting');
    const doneTimer = window.setTimeout(() => {
      el.remove();
      setPhase('done');
    }, 550);
    return () => window.clearTimeout(doneTimer);
  }, [phase]);

  return null;
}

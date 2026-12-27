import { useEffect, useState } from 'react';

export type SplashPhase = 'enter' | 'exit' | 'done';

interface LaunchSplashProps {
  onPhaseChange?: (phase: SplashPhase) => void;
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

      let raf1 = 0;
      let raf2 = 0;
      let exitTimer = 0;

      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          el.classList.add('is-playing');
          exitTimer = window.setTimeout(() => {
            setPhase('exit');
          }, 4950);
        });
      });

      return () => {
        el.removeEventListener('click', handleEarlyTap);
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
        if (exitTimer) window.clearTimeout(exitTimer);
      };
    }

    el.classList.add('is-exiting');
    const doneTimer = window.setTimeout(() => {
      el.remove();
      setPhase('done');
    }, 600);
    return () => window.clearTimeout(doneTimer);
  }, [phase]);

  return null;
}

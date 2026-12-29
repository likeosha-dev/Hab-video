import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AudioEnergySample } from './games/tetrisMusic';

export interface NewYearGarlandHandle {
  update: (sample: AudioEnergySample | undefined, dtSec: number, now: number) => void;
}

interface NewYearGarlandProps {
  /** Runs an autonomous cozy New Year twinkle loop when not driven externally (e.g. app-wide New Year theme). */
  autoAnimate?: boolean;
  /** Pauses autonomous animation loop (e.g. while a full-screen game modal is covering the page). */
  paused?: boolean;
  /** Tailwind z-index utility class for stacking order. */
  zIndexClass?: string;
}

interface BulbSpec {
  id: number;
  x: number;
  y: number;
  tiltDeg: number;
  colorIndex: number;
}

interface BulbPalette {
  glassDim: string;
  glassBright: string;
  glowRgb: string;
  filament: string;
}

// Classic festive New Year glass bulb tones (Ruby Red, Warm Amber/Gold, Emerald, Frost Blue)
const NEW_YEAR_BULB_PALETTE: readonly BulbPalette[] = [
  {
    glassDim: '#6b1420',
    glassBright: '#ff2e46',
    glowRgb: '255, 46, 70',
    filament: '#ffd1d6',
  },
  {
    glassDim: '#6d4c0c',
    glassBright: '#ffb703',
    glowRgb: '255, 190, 28',
    filament: '#fff4c2',
  },
  {
    glassDim: '#10542b',
    glassBright: '#22c55e',
    glowRgb: '38, 214, 104',
    filament: '#d4ffe3',
  },
  {
    glassDim: '#11486b',
    glassBright: '#38bdf8',
    glowRgb: '56, 189, 248',
    filament: '#dcf4ff',
  },
];

function computeSwagGeometry(width: number) {
  const safeW = Math.max(320, width);
  const compact = safeW < 640;
  const swagCount = Math.max(2, Math.round(safeW / (compact ? 175 : 290)));
  const bulbCount = Math.max(7, Math.min(28, Math.round(safeW / (compact ? 48 : 56))));
  const swagW = safeW / swagCount;
  const yTop = compact ? 1 : 2;
  const yCtrl = compact ? 13 : 22;

  const segments: string[] = [];
  for (let s = 0; s < swagCount; s++) {
    const x0 = s * swagW;
    const x1 = (s + 1) * swagW;
    const xMid = (x0 + x1) / 2;
    segments.push(
      s === 0
        ? `M ${x0.toFixed(1)} ${yTop} Q ${xMid.toFixed(1)} ${yCtrl} ${x1.toFixed(1)} ${yTop}`
        : `Q ${xMid.toFixed(1)} ${yCtrl} ${x1.toFixed(1)} ${yTop}`,
    );
  }
  const wirePath = segments.join(' ');

  const bulbs: BulbSpec[] = [];
  const stepX = safeW / bulbCount;
  for (let i = 0; i < bulbCount; i++) {
    const x = (i + 0.5) * stepX;
    const rawSwagIdx = Math.min(swagCount - 1, Math.floor(x / swagW));
    const t = Math.max(0.05, Math.min(0.95, (x - rawSwagIdx * swagW) / swagW));
    const oneMinusT = 1 - t;
    const y = oneMinusT * oneMinusT * yTop + 2 * oneMinusT * t * yCtrl + t * t * yTop;
    const dyDt = 2 * oneMinusT * (yCtrl - yTop) + 2 * t * (yTop - yCtrl);
    const dxDt = swagW;
    const angleDeg = (Math.atan2(dyDt, dxDt) * 180) / Math.PI;

    bulbs.push({
      id: i,
      x,
      y,
      tiltDeg: Number((angleDeg * 0.35).toFixed(2)),
      colorIndex: i % NEW_YEAR_BULB_PALETTE.length,
    });
  }

  return { width: safeW, compact, wirePath, bulbs, height: compact ? 34 : 46 };
}

export const NewYearGarland = forwardRef<NewYearGarlandHandle, NewYearGarlandProps>(
  function NewYearGarland({ autoAnimate = false, paused = false, zIndexClass = 'z-[60]' }, ref) {
    const [viewportWidth, setViewportWidth] = useState<number>(() =>
      typeof window !== 'undefined' ? window.innerWidth : 1024,
    );

    useEffect(() => {
      const onResize = () => {
        setViewportWidth(window.innerWidth);
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }, []);

    const layout = useMemo(() => computeSwagGeometry(viewportWidth), [viewportWidth]);

    const litRefs = useRef<(HTMLDivElement | null)[]>([]);
    const haloRefs = useRef<(HTMLDivElement | null)[]>([]);
    const animStateRef = useRef<{
      levels: number[];
      step: number;
      drumCooldownSec: number;
      lastBassTriggered: boolean;
    }>({
      levels: [],
      step: 0,
      drumCooldownSec: 0,
      lastBassTriggered: false,
    });

    useEffect(() => {
      animStateRef.current.levels = Array.from({ length: layout.bulbs.length }, (_, i) =>
        i % 2 === 0 ? 0.72 : 0.22,
      );
    }, [layout.bulbs.length]);

    const applySample = (sample: AudioEnergySample | undefined, dtSec: number, now: number) => {
      const count = layout.bulbs.length;
      if (count === 0) return;

      const dt = Math.min(0.05, Math.max(0.004, dtSec));
      const st = animStateRef.current;
      if (st.levels.length !== count) {
        st.levels = Array.from({ length: count }, (_, i) => (i % 2 === 0 ? 0.72 : 0.22));
      }

      if (sample?.active) {
        st.drumCooldownSec = Math.max(0, st.drumCooldownSec - dt);
        const drumTransient = sample.drum > 0.44 && st.drumCooldownSec <= 0;
        const bassBeat = sample.bass > 0.66 && !st.lastBassTriggered && st.drumCooldownSec <= 0;
        st.lastBassTriggered = sample.bass > 0.56;

        if (drumTransient || bassBeat) {
          st.step = (st.step + 1) % 8;
          st.drumCooldownSec = 0.115;
        }

        const beatPunch = Math.min(1, sample.bass * 0.62 + sample.energy * 0.38);
        const drumHit = Math.min(1, sample.drum);
        const wallOfSound = Math.min(1, Math.max(0, sample.mood * 0.9 + sample.surge * 0.35));
        const flashWave = Math.max(beatPunch * 0.85, drumHit * 0.98);

        for (let i = 0; i < count; i++) {
          const pairActive = (i + st.step) % 2 === 0;
          const chaseActive = i % 4 === st.step % 4 || (i + 2) % 4 === st.step % 4;
          const isLitGroup = st.step % 3 === 0 ? chaseActive : pairActive;

          const chorusLift = wallOfSound * (0.28 + 0.18 * Math.sin(now * 0.007 + i * 0.85));
          const target = isLitGroup
            ? Math.min(1, 0.38 + flashWave * 0.64 + wallOfSound * 0.22)
            : Math.min(0.82, 0.08 + sample.energy * 0.22 + chorusLift);

          const tau = target > st.levels[i] ? 0.024 : 0.115;
          st.levels[i] += (target - st.levels[i]) * (1 - Math.exp(-dt / tau));
        }
      } else {
        // Cozy multi-phase New Year garland program (alternating pairs -> chase -> twinkle)
        const sec = now / 1000;
        const program = Math.floor(sec / 9) % 3;
        const tickIdx = Math.floor(sec * 1.45);
        for (let i = 0; i < count; i++) {
          let target = 0.5;
          if (program === 0) {
            // Classic alternating pairs blink
            const on = (i + tickIdx) % 2 === 0;
            target = on ? 0.9 : 0.12;
          } else if (program === 1) {
            // Smooth running festive chase wave
            const chase = (i - Math.floor(sec * 3.2)) % 3;
            const norm = ((chase % 3) + 3) % 3;
            target = norm === 0 ? 0.94 : norm === 1 ? 0.44 : 0.12;
          } else {
            // Gentle New Year sparkle shimmer
            const wave = 0.5 + 0.5 * Math.sin(sec * 2.6 + i * 1.37);
            const shimmer = 0.5 + 0.5 * Math.cos(sec * 1.5 - i * 0.7);
            target = 0.14 + wave * shimmer * 0.8;
          }
          const tau = target > st.levels[i] ? 0.09 : 0.17;
          st.levels[i] += (target - st.levels[i]) * (1 - Math.exp(-dt / tau));
        }
      }

      for (let i = 0; i < count; i++) {
        const level = Math.max(0.05, Math.min(1, st.levels[i]));
        const litEl = litRefs.current[i];
        const haloEl = haloRefs.current[i];

        if (litEl) {
          const litOp = Math.min(1, 0.08 + level * 0.94);
          litEl.style.opacity = litOp.toFixed(3);
        }
        if (haloEl) {
          const haloOp = Math.min(0.95, Math.pow(level, 1.25) * 0.92);
          const haloScale = 0.58 + level * 0.68;
          haloEl.style.opacity = haloOp.toFixed(3);
          haloEl.style.transform = `translate(-50%, -18%) scale(${haloScale.toFixed(3)})`;
        }
      }
    };

    const applySampleRef = useRef(applySample);
    applySampleRef.current = applySample;

    useImperativeHandle(
      ref,
      () => ({
        update(sample, dtSec, now) {
          applySampleRef.current(sample, dtSec, now);
        },
      }),
      [],
    );

    useEffect(() => {
      if (!autoAnimate || paused) return;

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        for (let i = 0; i < layout.bulbs.length; i++) {
          const litEl = litRefs.current[i];
          const haloEl = haloRefs.current[i];
          if (litEl) litEl.style.opacity = '0.72';
          if (haloEl) {
            haloEl.style.opacity = '0.52';
            haloEl.style.transform = 'translate(-50%, -18%) scale(0.95)';
          }
        }
        return;
      }

      let rafId = 0;
      let lastTs = performance.now();

      const loop = (now: number) => {
        if (!document.hidden) {
          const dtSec = (now - lastTs) / 1000;
          applySampleRef.current(undefined, dtSec, now);
        }
        lastTs = now;
        rafId = requestAnimationFrame(loop);
      };

      rafId = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafId);
    }, [autoAnimate, paused, layout.bulbs.length]);

    if (typeof document === 'undefined') return null;

    const bulbW = layout.compact ? 12 : 15;
    const bulbH = layout.compact ? 18 : 22;

    return createPortal(
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 overflow-hidden select-none ${zIndexClass}`}
        style={{ height: `${layout.height}px` }}
      >
        {/* Draped dark New Year cord */}
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block w-full"
        >
          <path
            d={layout.wirePath}
            fill="none"
            stroke="rgba(15, 23, 42, 0.85)"
            strokeWidth={layout.compact ? 2.2 : 2.6}
            strokeLinecap="round"
          />
          <path
            d={layout.wirePath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth={0.7}
            strokeLinecap="round"
          />
        </svg>

        {/* Glass New Year bulbs mounted along the cord */}
        {layout.bulbs.map((bulb, idx) => {
          const palette = NEW_YEAR_BULB_PALETTE[bulb.colorIndex];
          return (
            <div
              key={bulb.id}
              className="absolute"
              style={{
                left: `${bulb.x}px`,
                top: `${bulb.y - 1}px`,
                width: `${bulbW}px`,
                height: `${bulbH}px`,
                transform: `translateX(-50%) rotate(${bulb.tiltDeg}deg)`,
                transformOrigin: 'top center',
              }}
            >
              {/* Soft GPU radial halo behind the bulb */}
              <div
                ref={(el) => {
                  haloRefs.current[idx] = el;
                }}
                className="pointer-events-none absolute left-1/2 top-1/2 rounded-full will-change-[transform,opacity]"
                style={{
                  width: `${bulbW * 2.9}px`,
                  height: `${bulbW * 2.9}px`,
                  background: `radial-gradient(circle, rgba(${palette.glowRgb}, 0.72) 0%, rgba(${palette.glowRgb}, 0.28) 42%, rgba(${palette.glowRgb}, 0) 74%)`,
                  opacity: 0.35,
                  transform: 'translate(-50%, -18%) scale(0.8)',
                }}
              />

              {/* Unlit tinted glass base + dark socket (always visible when off in a blink) */}
              <svg
                width={bulbW}
                height={bulbH}
                viewBox="0 0 16 24"
                className="relative block overflow-visible"
              >
                <rect x="5" y="0" width="6" height="4.2" rx="1.2" fill="#1e293b" />
                <rect x="4.3" y="3.5" width="7.4" height="2.2" rx="0.8" fill="#334155" />
                <path
                  d="M5.1 5.6 C3.0 8.0, 2.2 11.4, 2.9 14.6 C3.6 18.2, 5.7 21.8, 8 22.4 C10.3 21.8, 12.4 18.2, 13.1 14.6 C13.8 11.4, 13.0 8.0, 10.9 5.6 Z"
                  fill={palette.glassDim}
                  stroke="rgba(15, 23, 42, 0.45)"
                  strokeWidth="0.7"
                />
                <path
                  d="M4.8 8.8 C4.2 11.0, 4.3 13.4, 5.0 15.6"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.28)"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
              </svg>

              {/* Lit inner bulb & incandescent filament layer (animated smoothly via opacity) */}
              <div
                ref={(el) => {
                  litRefs.current[idx] = el;
                }}
                className="pointer-events-none absolute inset-0 will-change-[opacity]"
                style={{ opacity: 0.45 }}
              >
                <svg
                  width={bulbW}
                  height={bulbH}
                  viewBox="0 0 16 24"
                  className="block overflow-visible"
                >
                  <path
                    d="M5.1 5.6 C3.0 8.0, 2.2 11.4, 2.9 14.6 C3.6 18.2, 5.7 21.8, 8 22.4 C10.3 21.8, 12.4 18.2, 13.1 14.6 C13.8 11.4, 13.0 8.0, 10.9 5.6 Z"
                    fill={palette.glassBright}
                  />
                  <ellipse cx="8" cy="13.8" rx="3.1" ry="4.4" fill={palette.filament} opacity="0.78" />
                  <path
                    d="M6.8 6.4 L6.8 11.6 Q8 13.2 9.2 11.6 L9.2 6.4"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="0.95"
                    strokeLinecap="round"
                  />
                  <path
                    d="M4.8 8.8 C4.2 11.0, 4.3 13.4, 5.0 15.6"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.65)"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>,
      document.body,
    );
  },
);

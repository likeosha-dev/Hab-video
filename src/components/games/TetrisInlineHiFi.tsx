import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, Power } from 'lucide-react';
import type { TetrisTrackId } from './tetrisMusic';
import {
  makeVinylData,
  VinylRecordArtwork,
  type TetrisSpeakersVisualState,
  type VinylDiscData,
} from './TetrisSpeakers';

export interface TetrisInlineHiFiHandle {
  update: (
    sample: Parameters<import('./TetrisSpeakers').TetrisSpeakersHandle['update']>[0],
    dtSec: number,
    now: number,
    visual: TetrisSpeakersVisualState,
  ) => void;
}

type SwapStage = 'idle' | 'lifting' | 'inserting' | 'settling';

export const TetrisTopSpeaker = forwardRef<TetrisInlineHiFiHandle>(
  function TetrisTopSpeaker(_, ref) {
    const cabinetRef = useRef<HTMLDivElement | null>(null);
    const cabinetRimRef = useRef<HTMLDivElement | null>(null);
    const tweeterDomeRef = useRef<HTMLDivElement | null>(null);
    const tweeterRingRef = useRef<HTMLDivElement | null>(null);
    const midConeRef = useRef<HTMLDivElement | null>(null);
    const midRingRef = useRef<HTMLDivElement | null>(null);
    const subConeRef = useRef<HTMLDivElement | null>(null);
    const subSurroundRef = useRef<HTMLDivElement | null>(null);
    const subGlowRef = useRef<HTMLDivElement | null>(null);
    const subWaveRef = useRef<HTMLDivElement | null>(null);
    const portGlowLeftRef = useRef<HTMLDivElement | null>(null);
    const portGlowRightRef = useRef<HTMLDivElement | null>(null);
    const statusLedRef = useRef<HTMLDivElement | null>(null);

    const animRef = useRef({
      subPos: 0,
      subVel: 0,
      midPos: 0,
      highPos: 0,
      waveLife: 0,
      prevBass: 0,
      lastColorKey: '',
      lastColorPaintTs: 0,
    });

    useImperativeHandle(
      ref,
      () => ({
        update(sample, dtSec, now, visual) {
          const dt = Math.min(0.05, Math.max(0.004, dtSec));
          const st = animRef.current;

          const isActive = Boolean(sample?.active);
          const bass = isActive ? (sample?.bass ?? 0) : 0;
          const mid = isActive ? (sample?.mid ?? 0) : 0;
          const high = isActive ? (sample?.high ?? 0) : 0;
          const drum = isActive ? (sample?.drum ?? 0) : 0;
          const surge = isActive ? (sample?.surge ?? 0) : 0;
          const energy = isActive ? (sample?.energy ?? 0) : 0;

          const bassOnset = bass - st.prevBass;
          st.prevBass = bass;
          if (isActive && ((bass > 0.56 && bassOnset > 0.08) || drum > 0.72)) {
            st.waveLife = Math.max(st.waveLife, 0.92);
          }

          const targetSub = isActive
            ? Math.min(1.18, Math.pow(bass, 0.85) * 0.9 + drum * 0.34 + surge * 0.16)
            : 0.025 * (0.5 + 0.5 * Math.sin(now * 0.002));
          const accel = (targetSub - st.subPos) * 310 - st.subVel * 21;
          st.subVel += accel * dt;
          st.subPos = Math.max(-0.08, Math.min(1.22, st.subPos + st.subVel * dt));

          const targetMid = isActive
            ? Math.min(1.1, mid * 0.82 + energy * 0.25 + drum * 0.18)
            : 0.018 * (0.5 + 0.5 * Math.sin(now * 0.0024));
          const midTau = targetMid > st.midPos ? 0.018 : 0.085;
          st.midPos += (targetMid - st.midPos) * (1 - Math.exp(-dt / midTau));

          const targetHigh = isActive
            ? Math.min(1.15, high * 0.9 + drum * 0.42)
            : 0.01 * (0.5 + 0.5 * Math.sin(now * 0.003));
          const highTau = targetHigh > st.highPos ? 0.008 : 0.055;
          st.highPos += (targetHigh - st.highPos) * (1 - Math.exp(-dt / highTau));

          st.waveLife = Math.max(0, st.waveLife - dt * 2.9);

          const subV = Math.max(0, st.subPos);
          const midV = Math.max(0, st.midPos);
          const highV = Math.max(0, st.highPos);
          const waveV = st.waveLife;

          const neonAmt = visual.neonStrength;
          const activeNeonMix = neonAmt > 0.01 ? neonAmt : 0.18;
          const col = visual.leftColor;
          const rightCol = visual.rightColor;
          const colorKey = `${col.r},${col.g},${col.b}:${rightCol.r},${rightCol.g},${rightCol.b}`;
          const canRepaintColor = now - st.lastColorPaintTs >= 75;

          if (st.lastColorKey === '' || (st.lastColorKey !== colorKey && canRepaintColor)) {
            st.lastColorKey = colorKey;
            st.lastColorPaintTs = now;
            const rgbStr = `${col.r}, ${col.g}, ${col.b}`;
            const rightStr = `${rightCol.r}, ${rightCol.g}, ${rightCol.b}`;

            if (cabinetRimRef.current) {
              cabinetRimRef.current.style.borderColor = `rgba(${rgbStr}, 0.55)`;
            }
            if (tweeterRingRef.current) {
              tweeterRingRef.current.style.borderColor = `rgba(${rgbStr}, 0.85)`;
              tweeterRingRef.current.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.34) 0%, rgba(${rgbStr}, 0) 72%)`;
            }
            if (midRingRef.current) {
              midRingRef.current.style.borderColor = `rgba(${rightStr}, 0.82)`;
              midRingRef.current.style.background = `radial-gradient(circle, rgba(${rightStr}, 0.26) 0%, rgba(${rightStr}, 0) 70%)`;
            }
            if (subGlowRef.current) {
              subGlowRef.current.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.58) 0%, rgba(${rgbStr}, 0.22) 50%, rgba(${rgbStr}, 0) 76%)`;
            }
            if (subWaveRef.current) {
              subWaveRef.current.style.borderColor = `rgba(${rgbStr}, 0.72)`;
            }
            if (portGlowLeftRef.current) {
              portGlowLeftRef.current.style.background = `radial-gradient(ellipse at center, rgba(${rgbStr}, 0.8) 0%, rgba(${rgbStr}, 0) 75%)`;
            }
            if (portGlowRightRef.current) {
              portGlowRightRef.current.style.background = `radial-gradient(ellipse at center, rgba(${rightStr}, 0.8) 0%, rgba(${rightStr}, 0) 75%)`;
            }
          }

          if (cabinetRef.current) {
            const recoilY = isActive ? subV * 1.4 : 0;
            const recoilScale = 1 + (isActive ? subV * 0.009 : 0);
            cabinetRef.current.style.transform = `translate3d(0, ${recoilY.toFixed(2)}px, 0) scale(${recoilScale.toFixed(4)})`;
          }
          if (cabinetRimRef.current) {
            const rimOp =
              neonAmt > 0.01
                ? Math.min(0.9, (0.14 + (bass * 0.5 + energy * 0.5) * 0.74) * neonAmt)
                : 0;
            cabinetRimRef.current.style.opacity = rimOp.toFixed(3);
          }

          if (tweeterDomeRef.current) {
            tweeterDomeRef.current.style.transform = `scale(${(1 + highV * 0.09).toFixed(3)})`;
          }
          if (tweeterRingRef.current) {
            tweeterRingRef.current.style.opacity = Math.min(1, (0.14 + highV * 0.86) * activeNeonMix).toFixed(3);
            tweeterRingRef.current.style.transform = `scale(${(0.94 + highV * 0.16).toFixed(3)})`;
          }

          if (midConeRef.current) {
            midConeRef.current.style.transform = `scale(${(1 + midV * 0.12).toFixed(3)})`;
          }
          if (midRingRef.current) {
            midRingRef.current.style.opacity = Math.min(1, (0.14 + midV * 0.84) * activeNeonMix).toFixed(3);
            midRingRef.current.style.transform = `scale(${(0.96 + midV * 0.12).toFixed(3)})`;
          }

          if (subConeRef.current) {
            subConeRef.current.style.transform = `scale(${(1 + subV * 0.15).toFixed(3)})`;
          }
          if (subSurroundRef.current) {
            subSurroundRef.current.style.transform = `scale(${(1 + subV * 0.065).toFixed(3)})`;
          }
          if (subGlowRef.current) {
            subGlowRef.current.style.opacity = Math.min(0.96, (0.14 + subV * 0.84) * activeNeonMix).toFixed(3);
            subGlowRef.current.style.transform = `scale(${(0.86 + subV * 0.26).toFixed(3)})`;
          }
          if (subWaveRef.current) {
            const wScale = 0.95 + (1 - waveV) * 0.32;
            const wOp = waveV * (neonAmt > 0.01 ? Math.min(0.85, 0.45 + 0.4 * neonAmt) : 0.32);
            subWaveRef.current.style.opacity = wOp.toFixed(3);
            subWaveRef.current.style.transform = `scale(${wScale.toFixed(3)})`;
          }

          const portOp = Math.min(0.95, (0.08 + subV * 0.88) * activeNeonMix).toFixed(3);
          const portTransform = `scale(${(0.9 + subV * 0.2).toFixed(3)})`;
          if (portGlowLeftRef.current) {
            portGlowLeftRef.current.style.opacity = portOp;
            portGlowLeftRef.current.style.transform = portTransform;
          }
          if (portGlowRightRef.current) {
            portGlowRightRef.current.style.opacity = portOp;
            portGlowRightRef.current.style.transform = portTransform;
          }
          if (statusLedRef.current) {
            statusLedRef.current.style.opacity = isActive ? (0.45 + drum * 0.55).toFixed(2) : '0.2';
          }
        },
      }),
      [],
    );

    return (
      <div
        ref={cabinetRef}
        aria-label="Верхняя одиночная колонка"
        className="relative z-20 flex w-full max-w-[440px] shrink-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-slate-700/90 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-3 py-1.5 shadow-[0_8px_20px_rgba(2,6,23,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] will-change-transform sm:px-4 sm:py-2"
      >
        <div
          ref={cabinetRimRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-[2px] rounded-[10px] border-2 will-change-[opacity]"
          style={{ opacity: 0.2 }}
        />

        {/* Corner cabinet screws */}
        <span aria-hidden="true" className="absolute left-1.5 top-1.5 h-1 w-1 rounded-full bg-slate-600/80" />
        <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-1 w-1 rounded-full bg-slate-600/80" />
        <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 h-1 w-1 rounded-full bg-slate-600/80" />
        <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 h-1 w-1 rounded-full bg-slate-600/80" />

        {/* Left Bass-Reflex Port + Label */}
        <div className="flex items-center gap-1.5">
          <div className="relative h-6 w-2 overflow-hidden rounded-full border border-slate-700/80 bg-black shadow-inner sm:h-7 sm:w-2.5">
            <div
              ref={portGlowLeftRef}
              aria-hidden="true"
              className="h-full w-full will-change-[transform,opacity]"
              style={{ opacity: 0.16 }}
            />
          </div>
          <span className="hidden font-mono text-[8px] font-bold tracking-widest text-slate-400 sm:inline">
            3-WAY
          </span>
        </div>

        {/* Driver 1: Tweeter (ВЧ) */}
        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-600/80 bg-gradient-to-b from-slate-700 to-slate-900 shadow-inner sm:h-8 sm:w-8">
          <div
            ref={tweeterRingRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2px] rounded-full border-2 will-change-[transform,opacity]"
            style={{ opacity: 0.25 }}
          />
          <div className="relative flex h-4 w-4 items-center justify-center rounded-full bg-slate-950 shadow-inner sm:h-5 sm:w-5">
            <div
              ref={tweeterDomeRef}
              className="h-2.5 w-2.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#cbd5e1_0%,#475569_45%,#0f172a_100%)] shadow-[0_1px_3px_rgba(0,0,0,0.8)] will-change-transform sm:h-3 sm:w-3"
            />
          </div>
        </div>

        {/* Driver 2: Center Subwoofer (НЧ) */}
        <div className="relative flex shrink-0 items-center justify-center">
          <div
            ref={subWaveRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-full border-2 will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={subGlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1.5 rounded-full will-change-[transform,opacity]"
            style={{ opacity: 0.25 }}
          />
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-700/90 bg-gradient-to-b from-slate-800 to-slate-950 shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] sm:h-12 sm:w-12">
            <div
              ref={subSurroundRef}
              className="relative flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[radial-gradient(circle,#020617_60%,#334155_78%,#0f172a_92%,#1e293b_100%)] shadow-inner will-change-transform sm:h-[41px] sm:w-[41px]"
            >
              <div
                ref={subConeRef}
                className="relative flex h-[27px] w-[27px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#334155_0%,#1e293b_44%,#090e1a_86%,#020617_100%)] shadow-[0_2px_6px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.12)] will-change-transform sm:h-[33px] sm:w-[33px]"
              >
                <div className="pointer-events-none absolute inset-[3px] rounded-full border border-white/10 sm:inset-[4px]" />
                <div className="h-2.5 w-2.5 rounded-full border border-white/10 bg-[radial-gradient(circle_at_34%_28%,#cbd5e1_0%,#475569_42%,#0f172a_92%)] shadow sm:h-3 sm:w-3" />
              </div>
            </div>
          </div>
        </div>

        {/* Driver 3: Midrange (СЧ) */}
        <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-950 shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)] sm:h-9 sm:w-9">
          <div
            ref={midRingRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-0.5 rounded-full border-2 will-change-[transform,opacity]"
            style={{ opacity: 0.25 }}
          />
          <div className="relative flex h-[26px] w-[26px] items-center justify-center rounded-full bg-slate-900 ring-1 ring-slate-800 sm:h-[30px] sm:w-[30px]">
            <div
              ref={midConeRef}
              className="relative flex h-[21px] w-[21px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_42%,#334155_0%,#1e293b_46%,#0f172a_85%,#020617_100%)] shadow-inner will-change-transform sm:h-[25px] sm:w-[25px]"
            >
              <div className="h-2 w-2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#94a3b8_0%,#334155_45%,#0f172a_100%)] sm:h-2.5 sm:w-2.5" />
            </div>
          </div>
        </div>

        {/* Right Bass-Reflex Port + Pulse LED */}
        <div className="flex items-center gap-1.5">
          <div
            ref={statusLedRef}
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] will-change-[opacity]"
            style={{ opacity: 0.2 }}
          />
          <div className="relative h-6 w-2 overflow-hidden rounded-full border border-slate-700/80 bg-black shadow-inner sm:h-7 sm:w-2.5">
            <div
              ref={portGlowRightRef}
              aria-hidden="true"
              className="h-full w-full will-change-[transform,opacity]"
              style={{ opacity: 0.16 }}
            />
          </div>
        </div>
      </div>
    );
  },
);

export interface TetrisBottomHiFiDeckProps {
  trackId: TetrisTrackId;
  trackLabel: string;
  trackShortLabel: string;
  isPlaying: boolean;
  musicVolume: number;
  onTogglePlayPause?: () => void;
  onStepTrack?: (delta: -1 | 1) => void;
  onVolumeChange?: (nextVol: number) => void;
}

export const TetrisBottomHiFiDeck = forwardRef<TetrisInlineHiFiHandle, TetrisBottomHiFiDeckProps>(
  function TetrisBottomHiFiDeck(
    {
      trackId,
      trackLabel,
      trackShortLabel,
      isPlaying,
      musicVolume,
      onTogglePlayPause,
      onStepTrack,
      onVolumeChange,
    },
    ref,
  ) {
    const platterDiscRef = useRef<HTMLDivElement | null>(null);
    const platterGlowRef = useRef<HTMLDivElement | null>(null);
    const stylusLedRef = useRef<HTMLDivElement | null>(null);
    const vuNeedleLeftRef = useRef<HTMLDivElement | null>(null);
    const vuNeedleRightRef = useRef<HTMLDivElement | null>(null);
    const vuBacklightLeftRef = useRef<HTMLDivElement | null>(null);
    const vuBacklightRightRef = useRef<HTMLDivElement | null>(null);
    const ampPeakLeftRef = useRef<HTMLDivElement | null>(null);
    const ampPeakRightRef = useRef<HTMLDivElement | null>(null);
    const ampGlowBarRef = useRef<HTMLDivElement | null>(null);
    const ampLedRefs = useRef<(HTMLDivElement | null)[]>([]);

    const [activeVinyl, setActiveVinyl] = useState<VinylDiscData | null>(() =>
      trackId === 'off' ? null : makeVinylData(trackId, trackShortLabel),
    );
    const [exitingVinyl, setExitingVinyl] = useState<VinylDiscData | null>(null);
    const [swapStage, setSwapStage] = useState<SwapStage>('idle');
    const [incomingReady, setIncomingReady] = useState(true);
    const [exitingMoved, setExitingMoved] = useState(false);

    const prevTrackRef = useRef<TetrisTrackId>(trackId);
    const swapTimersRef = useRef<number[]>([]);
    const swapStageRef = useRef<SwapStage>('idle');
    swapStageRef.current = swapStage;
    const isPlayingRef = useRef(isPlaying);
    isPlayingRef.current = isPlaying;

    useEffect(() => {
      if (prevTrackRef.current === trackId) return;
      const prevId = prevTrackRef.current;
      prevTrackRef.current = trackId;

      for (const timer of swapTimersRef.current) {
        window.clearTimeout(timer);
      }
      swapTimersRef.current = [];

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (reducedMotion) {
        setExitingVinyl(null);
        setExitingMoved(false);
        setActiveVinyl(trackId === 'off' ? null : makeVinylData(trackId, trackShortLabel));
        setIncomingReady(true);
        setSwapStage('idle');
        return;
      }

      const currentDisc = activeVinyl;
      if (prevId !== 'off' && currentDisc) {
        setExitingVinyl(currentDisc);
        setExitingMoved(false);
      } else {
        setExitingVinyl(null);
        setExitingMoved(false);
      }

      setSwapStage('lifting');
      const rafKick = window.requestAnimationFrame(() => {
        if (prevId !== 'off' && currentDisc) {
          setExitingMoved(true);
        }
      });

      if (trackId === 'off') {
        const tDone = window.setTimeout(() => {
          setExitingVinyl(null);
          setExitingMoved(false);
          setActiveVinyl(null);
          setIncomingReady(true);
          setSwapStage('idle');
        }, 420);
        swapTimersRef.current.push(tDone);
        return () => window.cancelAnimationFrame(rafKick);
      }

      const tInsert = window.setTimeout(() => {
        setSwapStage('inserting');
        setIncomingReady(false);
        setActiveVinyl(makeVinylData(trackId, trackShortLabel));

        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setIncomingReady(true);
          });
        });
      }, prevId === 'off' ? 110 : 250);

      const tSettle = window.setTimeout(() => {
        setExitingVinyl(null);
        setExitingMoved(false);
        setSwapStage('settling');
      }, prevId === 'off' ? 460 : 620);

      const tIdle = window.setTimeout(() => {
        setSwapStage('idle');
      }, prevId === 'off' ? 560 : 760);

      swapTimersRef.current.push(tInsert, tSettle, tIdle);
      return () => {
        window.cancelAnimationFrame(rafKick);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [trackId, trackShortLabel]);

    useEffect(() => {
      return () => {
        for (const timer of swapTimersRef.current) {
          window.clearTimeout(timer);
        }
      };
    }, []);

    const animRef = useRef({
      vinylAngle: 0,
      spinVel: 0,
      vuLeft: 0,
      vuRight: 0,
      lastColorKey: '',
      lastColorPaintTs: 0,
    });

    useImperativeHandle(
      ref,
      () => ({
        update(sample, dtSec, now, visual) {
          const dt = Math.min(0.05, Math.max(0.004, dtSec));
          const st = animRef.current;

          const isActive = Boolean(sample?.active);
          const bass = isActive ? (sample?.bass ?? 0) : 0;
          const mid = isActive ? (sample?.mid ?? 0) : 0;
          const high = isActive ? (sample?.high ?? 0) : 0;
          const drum = isActive ? (sample?.drum ?? 0) : 0;
          const energy = isActive ? (sample?.energy ?? 0) : 0;

          // Turntable platter spin with inertia
          const platterShouldSpin =
            isPlayingRef.current && swapStageRef.current === 'idle';
          const targetVel = platterShouldSpin ? 195 : 0;
          const spinTau = targetVel > st.spinVel ? 0.24 : 0.34;
          st.spinVel += (targetVel - st.spinVel) * (1 - Math.exp(-dt / spinTau));
          if (Math.abs(st.spinVel) > 0.2) {
            st.vinylAngle = (st.vinylAngle + st.spinVel * dt) % 360;
            if (platterDiscRef.current) {
              platterDiscRef.current.style.transform = `rotate(${st.vinylAngle.toFixed(2)}deg)`;
            }
          }

          const neonAmt = visual.neonStrength;
          const activeNeonMix = neonAmt > 0.01 ? neonAmt : 0.16;
          const leftColor = visual.leftColor;
          const rightColor = visual.rightColor;
          const colorKey = `${leftColor.r},${leftColor.g},${leftColor.b}:${rightColor.r},${rightColor.g},${rightColor.b}`;
          const canRepaintColor = now - st.lastColorPaintTs >= 75;

          if (st.lastColorKey === '' || (st.lastColorKey !== colorKey && canRepaintColor)) {
            st.lastColorKey = colorKey;
            st.lastColorPaintTs = now;
            const cStr = `${leftColor.r}, ${leftColor.g}, ${leftColor.b}`;
            const rStr = `${rightColor.r}, ${rightColor.g}, ${rightColor.b}`;

            if (platterGlowRef.current) {
              platterGlowRef.current.style.background = `radial-gradient(circle, rgba(${cStr}, 0.55) 0%, rgba(${cStr}, 0.18) 54%, rgba(${cStr}, 0) 76%)`;
            }
            if (ampGlowBarRef.current) {
              ampGlowBarRef.current.style.background = `linear-gradient(90deg, rgba(${cStr}, 0.88) 0%, rgba(${rStr}, 0.88) 100%)`;
            }
            if (vuBacklightLeftRef.current) {
              vuBacklightLeftRef.current.style.background = `radial-gradient(circle at 50% 85%, rgba(${cStr}, 0.35) 0%, rgba(251, 191, 36, 0.18) 55%, rgba(15, 23, 42, 0.92) 100%)`;
            }
            if (vuBacklightRightRef.current) {
              vuBacklightRightRef.current.style.background = `radial-gradient(circle at 50% 85%, rgba(${rStr}, 0.35) 0%, rgba(251, 191, 36, 0.18) 55%, rgba(15, 23, 42, 0.92) 100%)`;
            }
          }

          if (platterGlowRef.current) {
            const pgOp = Math.min(
              0.92,
              (isActive ? 0.18 + energy * 0.55 + bass * 0.3 : 0.08) * activeNeonMix,
            );
            platterGlowRef.current.style.opacity = pgOp.toFixed(3);
            platterGlowRef.current.style.transform = `scale(${(0.95 + energy * 0.12).toFixed(3)})`;
          }

          if (stylusLedRef.current) {
            stylusLedRef.current.style.opacity = (
              isPlayingRef.current && swapStageRef.current === 'idle' ? 0.55 + high * 0.45 : 0.1
            ).toFixed(3);
          }

          // Amplifier VU meters
          const targetVuL = isActive
            ? Math.min(1.06, bass * 0.58 + mid * 0.34 + drum * 0.32)
            : 0;
          const targetVuR = isActive
            ? Math.min(1.06, mid * 0.48 + high * 0.38 + drum * 0.32)
            : 0;
          const vuTauL = targetVuL > st.vuLeft ? 0.038 : 0.17;
          const vuTauR = targetVuR > st.vuRight ? 0.038 : 0.17;
          st.vuLeft += (targetVuL - st.vuLeft) * (1 - Math.exp(-dt / vuTauL));
          st.vuRight += (targetVuR - st.vuRight) * (1 - Math.exp(-dt / vuTauR));

          if (vuNeedleLeftRef.current) {
            vuNeedleLeftRef.current.style.transform = `rotate(${(-42 + Math.min(1, st.vuLeft) * 84).toFixed(1)}deg)`;
          }
          if (vuNeedleRightRef.current) {
            vuNeedleRightRef.current.style.transform = `rotate(${(-42 + Math.min(1, st.vuRight) * 84).toFixed(1)}deg)`;
          }
          if (ampPeakLeftRef.current) {
            ampPeakLeftRef.current.style.opacity = st.vuLeft > 0.78 || drum > 0.74 ? '1' : '0.18';
          }
          if (ampPeakRightRef.current) {
            ampPeakRightRef.current.style.opacity = st.vuRight > 0.76 || drum > 0.74 ? '1' : '0.18';
          }
          if (ampGlowBarRef.current) {
            const barOp = isActive
              ? Math.min(0.95, (0.2 + bass * 0.5 + energy * 0.35) * activeNeonMix)
              : 0.16 * activeNeonMix;
            ampGlowBarRef.current.style.opacity = barOp.toFixed(3);
          }

          const meterNorm = isActive ? Math.min(1, energy * 0.65 + bass * 0.45 + drum * 0.25) : 0;
          const activeLeds = Math.round(meterNorm * 8);
          for (let i = 0; i < 8; i++) {
            const ledEl = ampLedRefs.current[i];
            if (ledEl) {
              ledEl.style.opacity = i < activeLeds ? '0.96' : '0.16';
            }
          }
        },
      }),
      [],
    );

    const tonearmOnRecord = isPlaying && trackId !== 'off' && swapStage === 'idle';
    const volumeKnobDeg = -135 + (Math.max(0, Math.min(100, musicVolume)) / 100) * 270;

    return (
      <div className="relative z-20 grid w-full max-w-[440px] shrink-0 grid-cols-2 gap-1.5 sm:gap-2.5">
        {/* LEFT UNIT: STEREO AMPLIFIER */}
        <div className="relative flex flex-col justify-between gap-1 overflow-hidden rounded-xl border border-slate-700/90 bg-gradient-to-b from-slate-700/95 via-slate-800 to-slate-950 p-1.5 shadow-[0_8px_20px_rgba(2,6,23,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] sm:gap-1.5 sm:p-2">
          <div
            ref={ampGlowBarRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2.5 top-0 h-[2px] rounded-full will-change-[opacity]"
            style={{ opacity: 0.25 }}
          />

          {/* Dual Compact Analog VU Meters */}
          <div className="grid grid-cols-2 gap-1">
            {[
              { ch: 'L', backlightRef: vuBacklightLeftRef, needleRef: vuNeedleLeftRef, peakRef: ampPeakLeftRef },
              { ch: 'R', backlightRef: vuBacklightRightRef, needleRef: vuNeedleRightRef, peakRef: ampPeakRightRef },
            ].map((meter) => (
              <div
                key={meter.ch}
                className="relative h-7 overflow-hidden rounded border border-slate-950 bg-slate-950 shadow-[inset_0_2px_4px_rgba(0,0,0,0.95)] sm:h-8"
              >
                <div
                  ref={meter.backlightRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 85%, rgba(251,191,36,0.22) 0%, rgba(15,23,42,0.95) 100%)',
                  }}
                />
                <svg
                  viewBox="0 0 100 50"
                  className="pointer-events-none relative h-full w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M 16 40 A 38 38 0 0 1 68 18"
                    fill="none"
                    stroke="#cbd5e1"
                    strokeOpacity="0.55"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M 69 18 A 38 38 0 0 1 84 40"
                    fill="none"
                    stroke="#ef4444"
                    strokeOpacity="0.85"
                    strokeWidth="1.7"
                  />
                  <text x="12" y="15" fill="#94a3b8" fontSize="8" fontWeight="700">
                    {meter.ch}
                  </text>
                  <text x="42" y="15" fill="#cbd5e1" fontSize="7" fontFamily="monospace">
                    VU
                  </text>
                </svg>
                <div
                  ref={meter.peakRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1 top-1 h-1 w-1 rounded-full bg-red-500 shadow-[0_0_5px_#ef4444] will-change-[opacity]"
                  style={{ opacity: 0.18 }}
                />
                <div
                  ref={meter.needleRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[-3px] left-1/2 h-[22px] w-[1.5px] -translate-x-1/2 origin-bottom rounded-full bg-amber-300 shadow-[0_0_4px_rgba(251,191,36,0.7)] will-change-transform sm:h-[26px]"
                  style={{ transform: 'rotate(-42deg)' }}
                />
                <div className="pointer-events-none absolute bottom-[-3px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-slate-500 bg-slate-800" />
              </div>
            ))}
          </div>

          {/* 8-LED Live Output Strip */}
          <div className="flex items-center justify-between gap-1 px-0.5">
            <span className="text-[7.5px] font-bold tracking-wider text-slate-400">AMP</span>
            <div className="flex flex-1 items-center justify-center gap-0.5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  ref={(el) => {
                    ampLedRefs.current[i] = el;
                  }}
                  aria-hidden="true"
                  className={`h-1 flex-1 rounded-full will-change-[opacity] ${
                    i >= 6 ? 'bg-red-500' : i >= 4 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ opacity: 0.16 }}
                />
              ))}
            </div>
            <span className="font-mono text-[8px] tabular-nums text-slate-300">
              {trackId === 'off' ? '0%' : `${musicVolume}%`}
            </span>
          </div>

          {/* Power & Rotary Volume Control */}
          <div className="flex items-center justify-between gap-1 border-t border-white/10 pt-1">
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'Пауза усилителя' : 'Включить звук'}
              title={isPlaying ? 'Пауза усилителя' : 'Включить звук'}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors ${
                isPlaying
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.28)]'
                  : 'border-slate-600 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Power className="h-3 w-3" />
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onVolumeChange?.(Math.max(0, musicVolume - 10))}
                aria-label="Убавить громкость"
                title="Тише"
                className="flex h-5 w-4 items-center justify-center rounded border border-slate-600/80 bg-slate-900/90 text-slate-300 hover:border-slate-400 hover:text-white"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>

              <div
                title={`Громкость ${musicVolume}%`}
                className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500/80 bg-[conic-gradient(from_180deg,#334155,#94a3b8,#1e293b,#64748b,#334155)] p-0.5 shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:h-7 sm:w-7"
              >
                <div
                  className="relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-slate-700 to-slate-900 transition-transform duration-150"
                  style={{ transform: `rotate(${volumeKnobDeg.toFixed(0)}deg)` }}
                >
                  <span className="absolute top-0.5 h-1.5 w-[1.5px] rounded-full bg-amber-300 shadow-[0_0_4px_#fcd34d]" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onVolumeChange?.(Math.min(100, musicVolume + 10))}
                aria-label="Прибавить громкость"
                title="Громче"
                className="flex h-5 w-4 items-center justify-center rounded border border-slate-600/80 bg-slate-900/90 text-slate-300 hover:border-slate-400 hover:text-white"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT UNIT: VINYL TURNTABLE PLAYER */}
        <div className="relative flex flex-col justify-between gap-1 overflow-hidden rounded-xl border border-slate-700/90 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-1.5 shadow-[0_8px_20px_rgba(2,6,23,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] sm:p-2">
          {/* Header: Name + RPM + Transport */}
          <div className="flex items-center justify-between gap-1">
            <div className="min-w-0">
              <span className="block truncate text-[9px] font-semibold leading-tight text-slate-200 sm:text-[10px]">
                Винил ·{' '}
                <span className="font-mono text-[8px] font-normal text-slate-400">
                  {trackId === 'off' ? 'IDLE' : '33⅓'}
                </span>
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onStepTrack?.(-1)}
                aria-label="Предыдущая пластинка"
                title="Предыдущая пластинка"
                className="flex h-5 w-5 items-center justify-center rounded border border-slate-600/80 bg-slate-800/90 text-slate-200 hover:border-slate-400 hover:bg-slate-700"
              >
                <ChevronLeft className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Пауза винила' : 'Запустить винил'}
                title={isPlaying ? 'Поднять тонарм (Пауза)' : 'Опустить тонарм (Играть)'}
                className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                  isPlaying
                    ? 'border-blue-400/70 bg-blue-500/20 text-blue-200'
                    : 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                }`}
              >
                {isPlaying ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
              </button>
              <button
                type="button"
                onClick={() => onStepTrack?.(1)}
                aria-label="Следующая пластинка"
                title="Следующая пластинка"
                className="flex h-5 w-5 items-center justify-center rounded border border-slate-600/80 bg-slate-800/90 text-slate-200 hover:border-slate-400 hover:bg-slate-700"
              >
                <ChevronRight className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>

          {/* Platter + Tonearm + Track Label */}
          <div className="flex flex-1 items-center justify-between gap-1.5 overflow-hidden">
            {/* Compact Turntable Platter + Tonearm */}
            <div className="relative flex h-[54px] w-[72px] shrink-0 items-center justify-start overflow-hidden pl-0.5 sm:h-[62px] sm:w-[82px]">
              {/* Platter Neon Underglow */}
              <div
                ref={platterGlowRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 h-[52px] w-[52px] rounded-full will-change-[transform,opacity] sm:h-[60px] sm:w-[60px]"
                style={{ opacity: 0.16 }}
              />

              {/* Recessed Metallic Platter */}
              <div className="relative flex h-[50px] w-[50px] items-center justify-center rounded-full border border-slate-600/80 bg-[radial-gradient(circle,#1e293b_0%,#0f172a_72%,#020617_100%)] shadow-[inset_0_2px_6px_rgba(0,0,0,0.9),0_2px_8px_rgba(0,0,0,0.6)] sm:h-[58px] sm:w-[58px]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[2px] rounded-full border border-dashed border-slate-400/25"
                />
                <div className="relative flex h-[42px] w-[42px] items-center justify-center rounded-full bg-slate-950/95 shadow-inner sm:h-[50px] sm:w-[50px]">
                  <div className="h-1.5 w-1.5 rounded-full border border-slate-300/80 bg-gradient-to-b from-slate-200 to-slate-500 shadow" />
                </div>

                {/* Exiting Vinyl Layer */}
                {exitingVinyl && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[3px] transition-[transform,opacity] duration-[380ms] ease-out motion-reduce:transition-none"
                    style={{
                      transform: exitingMoved
                        ? 'translate3d(125%, -22%, 0) scale(0.82) rotate(-24deg)'
                        : 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
                      opacity: exitingMoved ? 0 : 1,
                    }}
                  >
                    <VinylRecordArtwork disc={exitingVinyl} />
                  </div>
                )}

                {/* Active Spinning Vinyl Layer */}
                {activeVinyl && (
                  <div
                    className="absolute inset-[3px] transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{
                      transform: incomingReady
                        ? swapStage === 'lifting'
                          ? 'translate3d(0, -2px, 0) scale(1.03)'
                          : 'translate3d(0, 0, 0) scale(1)'
                        : 'translate3d(-122%, -20%, 0) scale(0.84) rotate(22deg)',
                      opacity: incomingReady ? 1 : 0,
                    }}
                  >
                    <div ref={platterDiscRef} className="h-full w-full will-change-transform">
                      <VinylRecordArtwork disc={activeVinyl} />
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full"
                      style={{
                        background:
                          'conic-gradient(from 25deg, rgba(255,255,255,0.14) 0deg, transparent 36deg, transparent 175deg, rgba(255,255,255,0.1) 205deg, transparent 245deg, transparent 360deg)',
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Compact Articulated Tonearm */}
              <div className="pointer-events-none absolute right-0 top-0.5 h-[50px] w-7 sm:h-[58px] sm:w-8">
                <div className="absolute right-1.5 top-[30px] h-2 w-1.5 rounded-sm border border-slate-600 bg-slate-800 sm:top-[36px]" />
                <div className="relative ml-auto mr-1.5 mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-slate-500/80 bg-gradient-to-b from-slate-600 to-slate-900 shadow sm:h-4.5 sm:w-4.5">
                  <div className="h-1.5 w-1.5 rounded-full border border-slate-400/60 bg-slate-800" />
                  <div
                    className="absolute left-1/2 top-1/2 -ml-[1px] -mt-[1px] origin-top transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{
                      transform: tonearmOnRecord ? 'rotate(28deg)' : 'rotate(-6deg)',
                    }}
                  >
                    <div className="absolute -top-2 left-1/2 h-2 w-2 -translate-x-1/2 rounded-sm border border-slate-400/50 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600" />
                    <div className="h-[30px] w-[2px] rounded-full bg-gradient-to-r from-slate-400 via-white to-slate-500 shadow sm:h-[36px]" />
                    <div className="relative -ml-[2px] -mt-0.5 h-2.5 w-1.5 rotate-[18deg] rounded-sm border border-slate-400/70 bg-slate-800">
                      <div
                        ref={stylusLedRef}
                        className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_5px_#fcd34d] will-change-[opacity]"
                        style={{ opacity: tonearmOnRecord ? 0.9 : 0.1 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Track Name */}
            <div className="min-w-0 flex-1 text-right">
              <p
                className="truncate text-[10px] font-semibold text-slate-200 sm:text-[11px]"
                title={trackLabel}
              >
                {trackId === 'off' ? 'Без трека' : trackShortLabel}
              </p>
              <p className="truncate text-[8.5px] text-slate-400 sm:text-[9px]">
                {trackId === 'off'
                  ? 'Выберите трек'
                  : isPlaying
                    ? 'Игла на дорожке'
                    : 'Пауза'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

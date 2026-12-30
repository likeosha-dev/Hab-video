import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, Power } from 'lucide-react';
import { ScrollingTrackText } from './ScrollingTrackText';
import {
  VINYL_THEMES,
  type AudioEnergySample,
  type TetrisTrackId,
  type VinylTheme,
} from './tetrisMusic';

export interface SpeakerRgbColor {
  r: number;
  g: number;
  b: number;
}

export interface TetrisSpeakersVisualState {
  leftColor: SpeakerRgbColor;
  rightColor: SpeakerRgbColor;
  neonStrength: number; // 0 when neon disabled, 0.28..1 when enabled
}

export interface TetrisSpeakersHandle {
  update: (
    sample: AudioEnergySample | undefined,
    dtSec: number,
    now: number,
    visual: TetrisSpeakersVisualState,
  ) => void;
}

export interface TetrisSpeakersProps {
  trackId: TetrisTrackId;
  trackLabel: string;
  trackShortLabel: string;
  isPlaying: boolean;
  musicVolume: number;
  onTogglePlayPause?: () => void;
  onStepTrack?: (delta: -1 | 1) => void;
  onVolumeChange?: (nextVol: number) => void;
}

interface VinylDiscData {
  trackId: TetrisTrackId;
  shortLabel: string;
  theme: VinylTheme;
}

function makeVinylData(trackId: TetrisTrackId, shortLabel: string): VinylDiscData {
  return {
    trackId,
    shortLabel,
    theme: VINYL_THEMES[trackId] ?? VINYL_THEMES.theme_a,
  };
}

interface TowerDomRefs {
  cabinet: HTMLDivElement | null;
  cabinetRim: HTMLDivElement | null;
  tweeterDome: HTMLDivElement | null;
  tweeterRing: HTMLDivElement | null;
  tweeterGlow: HTMLDivElement | null;
  tweeterWave: HTMLDivElement | null;
  tweeterSustainWaveA: HTMLDivElement | null;
  tweeterSustainWaveB: HTMLDivElement | null;
  midCone: HTMLDivElement | null;
  midRing: HTMLDivElement | null;
  midGlow: HTMLDivElement | null;
  midBeatWave: HTMLDivElement | null;
  midSustainWaveA: HTMLDivElement | null;
  midSustainWaveB: HTMLDivElement | null;
  subCone: HTMLDivElement | null;
  subSurround: HTMLDivElement | null;
  subGlow: HTMLDivElement | null;
  subWave: HTMLDivElement | null;
  subSustainWaveA: HTMLDivElement | null;
  subSustainWaveB: HTMLDivElement | null;
  portGlow: HTMLDivElement | null;
}

function createEmptyTowerRefs(): TowerDomRefs {
  return {
    cabinet: null,
    cabinetRim: null,
    tweeterDome: null,
    tweeterRing: null,
    tweeterGlow: null,
    tweeterWave: null,
    tweeterSustainWaveA: null,
    tweeterSustainWaveB: null,
    midCone: null,
    midRing: null,
    midGlow: null,
    midBeatWave: null,
    midSustainWaveA: null,
    midSustainWaveB: null,
    subCone: null,
    subSurround: null,
    subGlow: null,
    subWave: null,
    subSustainWaveA: null,
    subSustainWaveB: null,
    portGlow: null,
  };
}

interface SubwooferDomRefs {
  cabinet: HTMLDivElement | null;
  rim: HTMLDivElement | null;
  glow: HTMLDivElement | null;
  wave: HTMLDivElement | null;
  sustainA: HTMLDivElement | null;
  sustainB: HTMLDivElement | null;
  surround: HTMLDivElement | null;
  cone: HTMLDivElement | null;
  portL: HTMLDivElement | null;
  portR: HTMLDivElement | null;
  barFillL: HTMLDivElement | null;
  barFillR: HTMLDivElement | null;
}

function createEmptySubwooferRefs(): SubwooferDomRefs {
  return {
    cabinet: null,
    rim: null,
    glow: null,
    wave: null,
    sustainA: null,
    sustainB: null,
    surround: null,
    cone: null,
    portL: null,
    portR: null,
    barFillL: null,
    barFillR: null,
  };
}

type SwapStage = 'idle' | 'lifting' | 'inserting' | 'settling';

function VinylRecordArtwork({ disc }: { disc: VinylDiscData }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
      style={{
        background:
          'repeating-radial-gradient(circle at 50% 50%, #0b0e14 0px, #0b0e14 2px, #161c28 2.6px, #090c11 3.4px)',
      }}
    >
      {/* Outer beveled lip */}
      <div className="pointer-events-none absolute inset-[2px] rounded-full border border-white/10" />
      {/* Inner runout groove ring */}
      <div className="pointer-events-none absolute inset-[26%] rounded-full border border-white/10" />

      {/* Center printed paper label */}
      <div
        className="relative h-[43%] w-[43%] overflow-hidden rounded-full border text-center shadow-inner"
        style={{
          background: disc.theme.labelBg,
          borderColor: `${disc.theme.labelAccent}55`,
          color: disc.theme.labelText,
        }}
      >
        <div className="absolute inset-x-0.5 bottom-[calc(50%+5px)] flex flex-col items-center justify-end sm:inset-x-1 sm:bottom-[calc(50%+6px)]">
          <span
            className="max-w-[74%] truncate text-[4.5px] font-bold uppercase leading-none tracking-[0.06em] opacity-85 sm:text-[6px]"
            style={{ color: disc.theme.labelAccent }}
          >
            {disc.theme.subText}
          </span>
          <span className="mt-[1px] max-w-[90%] truncate text-[5.5px] font-extrabold leading-none sm:mt-0.5 sm:text-[7.5px]">
            {disc.shortLabel}
          </span>
        </div>

        <div className="absolute inset-x-0.5 top-[calc(50%+5.5px)] flex justify-center sm:inset-x-1 sm:top-[calc(50%+6.5px)]">
          <span className="max-w-[78%] truncate text-[4.5px] font-mono font-semibold uppercase leading-none tracking-wider opacity-75 sm:text-[5.5px]">
            {disc.theme.edition}
          </span>
        </div>
      </div>

      {/* Brushed center spindle hole pinned to exact disc center */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-300/70 bg-slate-950 shadow-inner sm:h-2.5 sm:w-2.5" />
    </div>
  );
}

export const TetrisSpeakers = forwardRef<TetrisSpeakersHandle, TetrisSpeakersProps>(
  function TetrisSpeakers(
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
    const towerRefs = useRef<[TowerDomRefs, TowerDomRefs]>([
      createEmptyTowerRefs(),
      createEmptyTowerRefs(),
    ]);
    const lfeRef = useRef<SubwooferDomRefs>(createEmptySubwooferRefs());

    // Turntable & Amplifier live animation DOM refs (compositor-only transforms/opacity)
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

    // Vinyl swap animation state machine
    const [activeVinyl, setActiveVinyl] = useState<VinylDiscData | null>(() =>
      trackId === 'off' ? null : makeVinylData(trackId, trackShortLabel),
    );
    const [exitingVinyl, setExitingVinyl] = useState<VinylDiscData | null>(null);
    const [swapStage, setSwapStage] = useState<SwapStage>('idle');
    const [incomingReady, setIncomingReady] = useState(true);
    const [exitingMoved, setExitingMoved] = useState(false);

    const prevTrackRef = useRef<TetrisTrackId>(trackId);
    const prevShortLabelRef = useRef<string>(trackShortLabel);
    const swapTimersRef = useRef<number[]>([]);
    const swapStageRef = useRef<SwapStage>('idle');
    swapStageRef.current = swapStage;
    const isPlayingRef = useRef(isPlaying);
    isPlayingRef.current = isPlaying;

    useEffect(() => {
      if (prevTrackRef.current === trackId && prevShortLabelRef.current === trackShortLabel) return;
      const prevId = prevTrackRef.current;
      prevTrackRef.current = trackId;
      prevShortLabelRef.current = trackShortLabel;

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

      // Capture currently spinning vinyl to animate it smoothly off the platter
      const currentDisc = activeVinyl;
      if (prevId !== 'off' && currentDisc) {
        setExitingVinyl(currentDisc);
        setExitingMoved(false);
      } else {
        setExitingVinyl(null);
        setExitingMoved(false);
      }

      // Stage 1: Tonearm lifts & parks on rest, exiting vinyl begins sliding out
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

      // Stage 2: Incoming vinyl prepares off-platter and glides onto spindle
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

      // Stage 3: Exiting vinyl gone, new record settles onto platter
      const tSettle = window.setTimeout(() => {
        setExitingVinyl(null);
        setExitingMoved(false);
        setSwapStage('settling');
      }, prevId === 'off' ? 460 : 620);

      // Stage 4: Spin up & tonearm gracefully lowers onto groove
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
      subPos: [0, 0],
      subVel: [0, 0],
      midPos: [0, 0],
      highPos: [0, 0],
      waveLife: [0, 0],
      prevBass: [0, 0],
      midWaveLife: [0, 0],
      prevMid: [0, 0],
      highWaveLife: [0, 0],
      prevHigh: [0, 0],
      sustainPhase: [0, 0],
      sustainAmp: [0, 0],
      midWavePhase: [0, 0],
      midWaveAmp: [0, 0],
      highWavePhase: [0, 0],
      highWaveAmp: [0, 0],
      vinylAngle: 0,
      spinVel: 0,
      vuLeft: 0,
      vuRight: 0,
      lfePos: 0,
      lfeVel: 0,
      lfeWaveLife: 0,
      lfePrevBass: 0,
      lfeSustainPhase: 0,
      lfeSustainAmp: 0,
      lastColorKey: ['', ''],
      lastCenterKey: '',
      lastLfeColorKey: '',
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
          const guitar = isActive ? (sample?.guitar ?? 0) : 0;
          const surge = isActive ? (sample?.surge ?? 0) : 0;
          const energy = isActive ? (sample?.energy ?? 0) : 0;
          const leftSide = sample?.left;
          const rightSide = sample?.right;
          const sideSamples = [
            {
              bass: isActive ? (leftSide?.bass ?? bass) : 0,
              mid: isActive ? (leftSide?.mid ?? mid) : 0,
              high: isActive ? (leftSide?.high ?? high) : 0,
              energy: isActive ? (leftSide?.energy ?? energy) : 0,
              drum: isActive ? (leftSide?.drum ?? drum) : 0,
              guitar: isActive ? (leftSide?.guitar ?? guitar) : 0,
              sustain: isActive ? (leftSide?.sustain ?? sample?.sustain ?? 0) : 0,
            },
            {
              bass: isActive ? (rightSide?.bass ?? bass) : 0,
              mid: isActive ? (rightSide?.mid ?? mid) : 0,
              high: isActive ? (rightSide?.high ?? high) : 0,
              energy: isActive ? (rightSide?.energy ?? energy) : 0,
              drum: isActive ? (rightSide?.drum ?? drum) : 0,
              guitar: isActive ? (rightSide?.guitar ?? guitar) : 0,
              sustain: isActive ? (rightSide?.sustain ?? sample?.sustain ?? 0) : 0,
            },
          ] as const;

          // 1. Turntable vinyl rotational inertia (33⅓ RPM = 200°/s visual speed)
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

          // Neon platter glow & amplifier colors
          const neonAmt = visual.neonStrength;
          const activeNeonMix = neonAmt > 0.01 ? neonAmt : 0.16;
          const centerColor = visual.leftColor;
          const rightColor = visual.rightColor;
          const canRepaintColor = now - st.lastColorPaintTs >= 120;
          const centerKey = `${centerColor.r},${centerColor.g},${centerColor.b}`;

          if (st.lastCenterKey === '' || (st.lastCenterKey !== centerKey && canRepaintColor)) {
            st.lastCenterKey = centerKey;
            const cStr = `${centerColor.r}, ${centerColor.g}, ${centerColor.b}`;
            const rStr = `${rightColor.r}, ${rightColor.g}, ${rightColor.b}`;
            if (platterGlowRef.current) {
              platterGlowRef.current.style.background = `radial-gradient(circle, rgba(${cStr}, 0.52) 0%, rgba(${cStr}, 0.18) 54%, rgba(${cStr}, 0) 74%)`;
            }
            if (ampGlowBarRef.current) {
              ampGlowBarRef.current.style.background = `linear-gradient(90deg, rgba(${cStr}, 0.85) 0%, rgba(${rStr}, 0.85) 100%)`;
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
              (isActive ? 0.16 + energy * 0.55 + bass * 0.3 : 0.08) * activeNeonMix,
            );
            const pgScale = 0.95 + energy * 0.12;
            platterGlowRef.current.style.opacity = pgOp.toFixed(3);
            platterGlowRef.current.style.transform = `scale(${pgScale.toFixed(3)})`;
          }

          if (stylusLedRef.current) {
            const stOp =
              isPlayingRef.current && swapStageRef.current === 'idle'
                ? 0.55 + high * 0.45
                : 0.1;
            stylusLedRef.current.style.opacity = stOp.toFixed(3);
          }

          // 2. Stereo Amplifier dual VU needle physics driven by real Left/Right channels
          const targetVuL = isActive
            ? Math.min(
                1.06,
                sideSamples[0].bass * 0.48 +
                  sideSamples[0].mid * 0.34 +
                  sideSamples[0].high * 0.14 +
                  sideSamples[0].drum * 0.28,
              )
            : 0;
          const targetVuR = isActive
            ? Math.min(
                1.06,
                sideSamples[1].bass * 0.48 +
                  sideSamples[1].mid * 0.34 +
                  sideSamples[1].high * 0.14 +
                  sideSamples[1].drum * 0.28,
              )
            : 0;
          const vuTauL = targetVuL > st.vuLeft ? 0.036 : 0.165;
          const vuTauR = targetVuR > st.vuRight ? 0.036 : 0.165;
          st.vuLeft += (targetVuL - st.vuLeft) * (1 - Math.exp(-dt / vuTauL));
          st.vuRight += (targetVuR - st.vuRight) * (1 - Math.exp(-dt / vuTauR));

          if (vuNeedleLeftRef.current) {
            const degL = -42 + Math.min(1, st.vuLeft) * 84;
            vuNeedleLeftRef.current.style.transform = `rotate(${degL.toFixed(1)}deg)`;
          }
          if (vuNeedleRightRef.current) {
            const degR = -42 + Math.min(1, st.vuRight) * 84;
            vuNeedleRightRef.current.style.transform = `rotate(${degR.toFixed(1)}deg)`;
          }
          if (ampPeakLeftRef.current) {
            ampPeakLeftRef.current.style.opacity =
              st.vuLeft > 0.78 || sideSamples[0].drum > 0.72 ? '1' : '0.18';
          }
          if (ampPeakRightRef.current) {
            ampPeakRightRef.current.style.opacity =
              st.vuRight > 0.78 || sideSamples[1].drum > 0.72 ? '1' : '0.18';
          }
          if (ampGlowBarRef.current) {
            const barOp = isActive
              ? Math.min(0.95, (0.2 + bass * 0.5 + energy * 0.35) * activeNeonMix)
              : 0.16 * activeNeonMix;
            ampGlowBarRef.current.style.opacity = barOp.toFixed(3);
          }

          // 8-LED output meter across amplifier center strip
          const meterNorm = isActive ? Math.min(1, energy * 0.65 + bass * 0.45 + drum * 0.25) : 0;
          const activeLeds = Math.round(meterNorm * 8);
          for (let i = 0; i < 8; i++) {
            const ledEl = ampLedRefs.current[i];
            if (ledEl) {
              ledEl.style.opacity = i < activeLeds ? '0.96' : '0.16';
            }
          }

          // 3. Left & Right 3-way Speaker Towers (real stereo per side + 5.1-like driver zoning)
          const colors = [visual.leftColor, visual.rightColor];
          for (let tIdx = 0; tIdx < 2; tIdx++) {
            const dom = towerRefs.current[tIdx];
            const col = colors[tIdx];
            const side = sideSamples[tIdx];
            const colorKey = `${col.r},${col.g},${col.b}`;

            // Per-side band onsets trigger outward beat rings ("обручи в такт музыке") uniformly across all drivers
            const bassOnset = side.bass - st.prevBass[tIdx];
            st.prevBass[tIdx] = side.bass;
            if (
              isActive &&
              ((side.bass > 0.5 && bassOnset > 0.065) ||
                side.drum > 0.66 ||
                (side.bass > 0.62 && st.waveLife[tIdx] < 0.25))
            ) {
              if (st.waveLife[tIdx] < 0.42) {
                st.waveLife[tIdx] = 1;
              }
            }

            const midDrive = Math.max(side.mid, side.guitar * 0.95);
            const midOnset = midDrive - st.prevMid[tIdx];
            st.prevMid[tIdx] = midDrive;
            if (
              isActive &&
              ((midDrive > 0.22 && midOnset > 0.032) ||
                (side.guitar > 0.44 && st.midWaveLife[tIdx] < 0.36) ||
                (side.drum > 0.56 && st.midWaveLife[tIdx] < 0.36) ||
                (midDrive > 0.5 && st.midWaveLife[tIdx] < 0.24))
            ) {
              if (st.midWaveLife[tIdx] < 0.42) {
                st.midWaveLife[tIdx] = 1;
              }
            }

            const highOnset = side.high - st.prevHigh[tIdx];
            st.prevHigh[tIdx] = side.high;
            if (
              isActive &&
              ((side.high > 0.16 && highOnset > 0.028) ||
                (side.high > 0.42 && st.highWaveLife[tIdx] < 0.34) ||
                (side.drum > 0.54 && st.highWaveLife[tIdx] < 0.34))
            ) {
              if (st.highWaveLife[tIdx] < 0.42) {
                st.highWaveLife[tIdx] = 1;
              }
            }

            // Sustained circular wave rings (dual alternating waves on ALL drivers: high, mid, low)
            const targetSubSus =
              isActive && side.sustain > 0.12
                ? Math.min(1, side.sustain * (0.62 + side.bass * 0.45))
                : 0;
            const susAmpTau = targetSubSus > st.sustainAmp[tIdx] ? 0.2 : 0.28;
            st.sustainAmp[tIdx] += (targetSubSus - st.sustainAmp[tIdx]) * (1 - Math.exp(-dt / susAmpTau));
            if (st.sustainAmp[tIdx] > 0.02) {
              st.sustainPhase[tIdx] =
                (st.sustainPhase[tIdx] + dt * (0.58 + st.sustainAmp[tIdx] * 0.48)) % 1;
            }

            const targetMidSus =
              isActive && (side.sustain > 0.06 || midDrive > 0.2)
                ? Math.min(
                    1,
                    Math.max(
                      side.sustain * (0.6 + midDrive * 0.52),
                      (midDrive - 0.16) * 0.85,
                    ),
                  )
                : 0;
            const midAmpTau = targetMidSus > st.midWaveAmp[tIdx] ? 0.18 : 0.24;
            st.midWaveAmp[tIdx] += (targetMidSus - st.midWaveAmp[tIdx]) * (1 - Math.exp(-dt / midAmpTau));
            if (st.midWaveAmp[tIdx] > 0.02) {
              st.midWavePhase[tIdx] =
                (st.midWavePhase[tIdx] + dt * (0.62 + st.midWaveAmp[tIdx] * 0.46)) % 1;
            }

            const targetHighSus =
              isActive && (side.sustain > 0.06 || side.high > 0.16)
                ? Math.min(
                    1,
                    Math.max(
                      side.sustain * (0.56 + side.high * 0.58),
                      (side.high - 0.12) * 0.92,
                    ),
                  )
                : 0;
            const highAmpTau = targetHighSus > st.highWaveAmp[tIdx] ? 0.16 : 0.22;
            st.highWaveAmp[tIdx] += (targetHighSus - st.highWaveAmp[tIdx]) * (1 - Math.exp(-dt / highAmpTau));
            if (st.highWaveAmp[tIdx] > 0.02) {
              st.highWavePhase[tIdx] =
                (st.highWavePhase[tIdx] + dt * (0.68 + st.highWaveAmp[tIdx] * 0.44)) % 1;
            }

            // 7.1 tuning: side tower woofers handle tight stereo mid-bass punch while bottom LFE subwoofer takes deep bass boom
            const targetSub = isActive
              ? Math.min(1.16, Math.pow(side.bass, 0.9) * 0.72 + side.mid * 0.16 + side.drum * 0.3 + surge * 0.12)
              : 0.02 * (0.5 + 0.5 * Math.sin(now * 0.002 + tIdx * 0.7));

            const stiffness = 365;
            const damping = 24;
            const accel = (targetSub - st.subPos[tIdx]) * stiffness - st.subVel[tIdx] * damping;
            st.subVel[tIdx] += accel * dt;
            st.subPos[tIdx] = Math.max(
              -0.07,
              Math.min(1.2, st.subPos[tIdx] + st.subVel[tIdx] * dt),
            );

            const targetMid = isActive
              ? Math.min(1.12, side.mid * 0.86 + side.energy * 0.22 + side.drum * 0.16)
              : 0.016 * (0.5 + 0.5 * Math.sin(now * 0.0024 + tIdx * 1.1));
            const midTau = targetMid > st.midPos[tIdx] ? 0.018 : 0.085;
            st.midPos[tIdx] += (targetMid - st.midPos[tIdx]) * (1 - Math.exp(-dt / midTau));

            const targetHigh = isActive
              ? Math.min(1.18, side.high * 0.92 + side.drum * 0.38)
              : 0.01 * (0.5 + 0.5 * Math.sin(now * 0.003 + tIdx));
            const highTau = targetHigh > st.highPos[tIdx] ? 0.008 : 0.055;
            st.highPos[tIdx] += (targetHigh - st.highPos[tIdx]) * (1 - Math.exp(-dt / highTau));

            st.waveLife[tIdx] = Math.max(0, st.waveLife[tIdx] - dt * 2.5);
            st.midWaveLife[tIdx] = Math.max(0, st.midWaveLife[tIdx] - dt * 2.35);
            st.highWaveLife[tIdx] = Math.max(0, st.highWaveLife[tIdx] - dt * 2.4);

            const subV = Math.max(0, st.subPos[tIdx]);
            const midV = Math.max(0, st.midPos[tIdx]);
            const highV = Math.max(0, st.highPos[tIdx]);
            const waveV = st.waveLife[tIdx];
            const midBeatV = st.midWaveLife[tIdx];
            const highBeatV = st.highWaveLife[tIdx];

            if (st.lastColorKey[tIdx] === '' || (st.lastColorKey[tIdx] !== colorKey && canRepaintColor)) {
              st.lastColorKey[tIdx] = colorKey;
              if (tIdx === 1) st.lastColorPaintTs = now;

              const rgbStr = `${col.r}, ${col.g}, ${col.b}`;
              if (dom.cabinetRim) {
                dom.cabinetRim.style.borderColor = `rgba(${rgbStr}, 0.55)`;
              }
              if (dom.tweeterRing) {
                dom.tweeterRing.style.borderColor = `rgba(${rgbStr}, 0.85)`;
                dom.tweeterRing.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.34) 0%, rgba(${rgbStr}, 0) 72%)`;
              }
              if (dom.tweeterGlow) {
                dom.tweeterGlow.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.52) 0%, rgba(${rgbStr}, 0.2) 48%, rgba(${rgbStr}, 0) 75%)`;
              }
              if (dom.tweeterWave) {
                dom.tweeterWave.style.borderColor = `rgba(${rgbStr}, 0.88)`;
              }
              if (dom.tweeterSustainWaveA) {
                dom.tweeterSustainWaveA.style.borderColor = `rgba(${rgbStr}, 0.72)`;
              }
              if (dom.tweeterSustainWaveB) {
                dom.tweeterSustainWaveB.style.borderColor = `rgba(${rgbStr}, 0.72)`;
              }
              if (dom.midRing) {
                dom.midRing.style.borderColor = `rgba(${rgbStr}, 0.85)`;
                dom.midRing.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.26) 0%, rgba(${rgbStr}, 0) 70%)`;
              }
              if (dom.midGlow) {
                dom.midGlow.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.54) 0%, rgba(${rgbStr}, 0.22) 48%, rgba(${rgbStr}, 0) 75%)`;
              }
              if (dom.midBeatWave) {
                dom.midBeatWave.style.borderColor = `rgba(${rgbStr}, 0.88)`;
              }
              if (dom.midSustainWaveA) {
                dom.midSustainWaveA.style.borderColor = `rgba(${rgbStr}, 0.72)`;
              }
              if (dom.midSustainWaveB) {
                dom.midSustainWaveB.style.borderColor = `rgba(${rgbStr}, 0.72)`;
              }
              if (dom.subGlow) {
                dom.subGlow.style.background = `radial-gradient(circle, rgba(${rgbStr}, 0.58) 0%, rgba(${rgbStr}, 0.24) 48%, rgba(${rgbStr}, 0) 75%)`;
              }
              if (dom.subWave) {
                dom.subWave.style.borderColor = `rgba(${rgbStr}, 0.85)`;
              }
              if (dom.subSustainWaveA) {
                dom.subSustainWaveA.style.borderColor = `rgba(${rgbStr}, 0.68)`;
              }
              if (dom.subSustainWaveB) {
                dom.subSustainWaveB.style.borderColor = `rgba(${rgbStr}, 0.68)`;
              }
              if (dom.portGlow) {
                dom.portGlow.style.background = `radial-gradient(ellipse at center, rgba(${rgbStr}, 0.75) 0%, rgba(${rgbStr}, 0) 75%)`;
              }
            }

            // Audio-reactive acoustic micro-tremble per driver band (strictly scaled by live stereo audio)
            const cabVibAmp = isActive
              ? Math.min(0.65, Math.max(0, subV * 0.36 + midV * 0.14 + side.drum * 0.28 - 0.08))
              : 0;
            const cabVibX =
              cabVibAmp * (Math.sin(now * 0.057 + tIdx * 1.9) * 0.65 + Math.cos(now * 0.091 + tIdx) * 0.35);
            const cabVibY =
              cabVibAmp * (Math.cos(now * 0.069 + tIdx * 2.3) * 0.65 + Math.sin(now * 0.103 + tIdx) * 0.35);

            const highVibAmp = isActive
              ? Math.min(0.62, Math.max(0, highV * 0.44 + side.drum * 0.24 - 0.06))
              : 0;
            const highVibX =
              highVibAmp * (Math.sin(now * 0.138 + tIdx * 1.7) * 0.6 + Math.cos(now * 0.211 + tIdx) * 0.4);
            const highVibY =
              highVibAmp * (Math.cos(now * 0.163 + tIdx * 2.1) * 0.6 + Math.sin(now * 0.237 + tIdx) * 0.4);

            const midVibAmp = isActive
              ? Math.min(0.84, Math.max(0, midV * 0.52 + side.guitar * 0.36 + side.drum * 0.18 - 0.07))
              : 0;
            const midVibX =
              midVibAmp * (Math.sin(now * 0.094 + tIdx * 1.4) * 0.65 + Math.cos(now * 0.147 + tIdx) * 0.35);
            const midVibY =
              midVibAmp * (Math.cos(now * 0.112 + tIdx * 2.2) * 0.65 + Math.sin(now * 0.169 + tIdx) * 0.35);

            const subVibAmp = isActive
              ? Math.min(1.05, Math.max(0, subV * 0.66 + side.drum * 0.34 - 0.08))
              : 0;
            const subVibX =
              subVibAmp * (Math.sin(now * 0.062 + tIdx * 1.6) * 0.65 + Math.cos(now * 0.098 + tIdx) * 0.35);
            const subVibY =
              subVibAmp * (Math.cos(now * 0.074 + tIdx * 2.5) * 0.65 + Math.sin(now * 0.116 + tIdx) * 0.35);

            if (dom.cabinet) {
              const recoilY = (isActive ? subV * 1.9 : 0) + cabVibY;
              const recoilScale = 1 + (isActive ? subV * 0.011 : 0);
              dom.cabinet.style.transform = `translate3d(${cabVibX.toFixed(2)}px, ${recoilY.toFixed(2)}px, 0) scale(${recoilScale.toFixed(4)})`;
            }

            if (dom.cabinetRim) {
              const rimOp =
                neonAmt > 0.01
                  ? Math.min(0.92, (0.14 + (side.bass * 0.5 + side.energy * 0.5) * 0.76) * neonAmt)
                  : 0;
              dom.cabinetRim.style.opacity = rimOp.toFixed(3);
            }

            if (dom.tweeterDome) {
              dom.tweeterDome.style.transform = `translate3d(${highVibX.toFixed(2)}px, ${highVibY.toFixed(2)}px, 0) scale(${(1 + highV * 0.09).toFixed(3)})`;
            }
            if (dom.tweeterRing) {
              const tOp = Math.min(1, (0.12 + highV * 0.88) * activeNeonMix);
              dom.tweeterRing.style.opacity = tOp.toFixed(3);
              dom.tweeterRing.style.transform = `scale(${(0.94 + highV * 0.16).toFixed(3)})`;
            }
            if (dom.tweeterGlow) {
              const tgOp = Math.min(0.92, (0.12 + highV * 0.78) * activeNeonMix);
              dom.tweeterGlow.style.opacity = tgOp.toFixed(3);
              dom.tweeterGlow.style.transform = `scale(${(0.88 + highV * 0.26).toFixed(3)})`;
            }
            // High tweeter rings mirror the low woofer ring presentation cleanly outside the small tweeter bezel
            if (dom.tweeterWave) {
              const hpBeat = 1 - highBeatV;
              const twScale = 0.98 + hpBeat * 0.78;
              const twEnv = highBeatV > 0.005 ? Math.sin(Math.pow(hpBeat, 0.52) * Math.PI) : 0;
              const twOp = twEnv * (neonAmt > 0.01 ? Math.min(0.9, 0.48 + 0.42 * neonAmt) : 0.36);
              dom.tweeterWave.style.opacity = Math.max(0, twOp).toFixed(3);
              dom.tweeterWave.style.transform = `scale(${twScale.toFixed(3)})`;
            }
            if (dom.tweeterSustainWaveA) {
              const pa = st.highWavePhase[tIdx];
              const hsScale = 0.96 + pa * 0.74;
              const hsOp =
                st.highWaveAmp[tIdx] *
                Math.sin(pa * Math.PI) *
                (neonAmt > 0.01 ? 0.54 * neonAmt + 0.14 : 0.26);
              dom.tweeterSustainWaveA.style.opacity = Math.max(0, hsOp).toFixed(3);
              dom.tweeterSustainWaveA.style.transform = `scale(${hsScale.toFixed(3)})`;
            }
            if (dom.tweeterSustainWaveB) {
              const pb = (st.highWavePhase[tIdx] + 0.5) % 1;
              const hsScaleB = 0.96 + pb * 0.74;
              const hsOpB =
                st.highWaveAmp[tIdx] *
                Math.sin(pb * Math.PI) *
                (neonAmt > 0.01 ? 0.54 * neonAmt + 0.14 : 0.26);
              dom.tweeterSustainWaveB.style.opacity = Math.max(0, hsOpB).toFixed(3);
              dom.tweeterSustainWaveB.style.transform = `scale(${hsScaleB.toFixed(3)})`;
            }

            if (dom.midCone) {
              dom.midCone.style.transform = `translate3d(${midVibX.toFixed(2)}px, ${midVibY.toFixed(2)}px, 0) scale(${(1 + midV * 0.115).toFixed(3)})`;
            }
            if (dom.midRing) {
              const mOp = Math.min(1, (0.14 + midV * 0.84) * activeNeonMix);
              dom.midRing.style.opacity = mOp.toFixed(3);
              dom.midRing.style.transform = `scale(${(0.96 + midV * 0.12).toFixed(3)})`;
            }
            if (dom.midGlow) {
              const mgOp = Math.min(0.94, (0.13 + midV * 0.8) * activeNeonMix);
              dom.midGlow.style.opacity = mgOp.toFixed(3);
              dom.midGlow.style.transform = `scale(${(0.88 + midV * 0.26).toFixed(3)})`;
            }
            // Midrange rings mirror the low woofer ring presentation cleanly outside the midrange bezel
            if (dom.midBeatWave) {
              const mpBeat = 1 - midBeatV;
              const mbScale = 0.98 + mpBeat * 0.62;
              const mbEnv = midBeatV > 0.005 ? Math.sin(Math.pow(mpBeat, 0.52) * Math.PI) : 0;
              const mbOp = mbEnv * (neonAmt > 0.01 ? Math.min(0.9, 0.48 + 0.42 * neonAmt) : 0.36);
              dom.midBeatWave.style.opacity = Math.max(0, mbOp).toFixed(3);
              dom.midBeatWave.style.transform = `scale(${mbScale.toFixed(3)})`;
            }
            if (dom.midSustainWaveA) {
              const ma = st.midWavePhase[tIdx];
              const mScaleA = 0.96 + ma * 0.6;
              const mWaveOpA =
                st.midWaveAmp[tIdx] *
                Math.sin(ma * Math.PI) *
                (neonAmt > 0.01 ? 0.54 * neonAmt + 0.14 : 0.26);
              dom.midSustainWaveA.style.opacity = Math.max(0, mWaveOpA).toFixed(3);
              dom.midSustainWaveA.style.transform = `scale(${mScaleA.toFixed(3)})`;
            }
            if (dom.midSustainWaveB) {
              const mb = (st.midWavePhase[tIdx] + 0.5) % 1;
              const mScaleB = 0.96 + mb * 0.6;
              const mWaveOpB =
                st.midWaveAmp[tIdx] *
                Math.sin(mb * Math.PI) *
                (neonAmt > 0.01 ? 0.54 * neonAmt + 0.14 : 0.26);
              dom.midSustainWaveB.style.opacity = Math.max(0, mWaveOpB).toFixed(3);
              dom.midSustainWaveB.style.transform = `scale(${mScaleB.toFixed(3)})`;
            }

            if (dom.subCone) {
              dom.subCone.style.transform = `translate3d(${subVibX.toFixed(2)}px, ${subVibY.toFixed(2)}px, 0) scale(${(1 + subV * 0.155).toFixed(3)})`;
            }
            if (dom.subSurround) {
              dom.subSurround.style.transform = `translate3d(${(subVibX * 0.45).toFixed(2)}px, ${(subVibY * 0.45).toFixed(2)}px, 0) scale(${(1 + subV * 0.065).toFixed(3)})`;
            }
            if (dom.subGlow) {
              const gOp = Math.min(0.98, (0.14 + subV * 0.86) * activeNeonMix);
              dom.subGlow.style.opacity = gOp.toFixed(3);
              dom.subGlow.style.transform = `scale(${(0.86 + subV * 0.28).toFixed(3)})`;
            }
            if (dom.subWave) {
              const wScale = 0.94 + (1 - waveV) * 0.44;
              const wOp = waveV * (neonAmt > 0.01 ? Math.min(0.92, 0.5 + 0.42 * neonAmt) : 0.36);
              dom.subWave.style.opacity = wOp.toFixed(3);
              dom.subWave.style.transform = `scale(${wScale.toFixed(3)})`;
            }
            if (dom.subSustainWaveA) {
              const pa = st.sustainPhase[tIdx];
              const saScale = 0.92 + pa * 0.56;
              const saOp =
                st.sustainAmp[tIdx] *
                Math.sin(pa * Math.PI) *
                (neonAmt > 0.01 ? 0.56 * neonAmt + 0.14 : 0.28);
              dom.subSustainWaveA.style.opacity = Math.max(0, saOp).toFixed(3);
              dom.subSustainWaveA.style.transform = `scale(${saScale.toFixed(3)})`;
            }
            if (dom.subSustainWaveB) {
              const pb = (st.sustainPhase[tIdx] + 0.5) % 1;
              const sbScale = 0.92 + pb * 0.56;
              const sbOp =
                st.sustainAmp[tIdx] *
                Math.sin(pb * Math.PI) *
                (neonAmt > 0.01 ? 0.56 * neonAmt + 0.14 : 0.28);
              dom.subSustainWaveB.style.opacity = Math.max(0, sbOp).toFixed(3);
              dom.subSustainWaveB.style.transform = `scale(${sbScale.toFixed(3)})`;
            }
            if (dom.portGlow) {
              const pOp = Math.min(0.95, (0.08 + subV * 0.9) * activeNeonMix);
              dom.portGlow.style.opacity = pOp.toFixed(3);
              dom.portGlow.style.transform = `scale(${(0.88 + subV * 0.22).toFixed(3)})`;
            }
          }

          // 4. Dedicated Bottom LFE Active Subwoofer (.1 channel in 7.1 rig)
          const lfe = lfeRef.current;
          const lfeBass = isActive
            ? Math.max(bass, (sideSamples[0].bass + sideSamples[1].bass) * 0.52)
            : 0;
          const lfeSustain = isActive
            ? Math.max(sample?.sustain ?? 0, (sideSamples[0].sustain + sideSamples[1].sustain) * 0.5)
            : 0;
          const lfeOnset = lfeBass - st.lfePrevBass;
          st.lfePrevBass = lfeBass;
          if (isActive && ((lfeBass > 0.46 && lfeOnset > 0.06) || drum > 0.62)) {
            st.lfeWaveLife = Math.max(st.lfeWaveLife, 1);
          }

          const targetLfeSus =
            isActive && lfeSustain > 0.12 && lfeBass > 0.2
              ? Math.min(1, lfeSustain * (0.62 + lfeBass * 0.5))
              : 0;
          const lfeSusTau = targetLfeSus > st.lfeSustainAmp ? 0.2 : 0.28;
          st.lfeSustainAmp += (targetLfeSus - st.lfeSustainAmp) * (1 - Math.exp(-dt / lfeSusTau));
          if (st.lfeSustainAmp > 0.02) {
            st.lfeSustainPhase =
              (st.lfeSustainPhase + dt * (0.5 + st.lfeSustainAmp * 0.46)) % 1;
          }

          // Heavier, deeper long-throw bass suspension physics
          const targetLfe = isActive
            ? Math.min(1.28, Math.pow(lfeBass, 0.82) * 1.02 + drum * 0.36 + surge * 0.16)
            : 0.022 * (0.5 + 0.5 * Math.sin(now * 0.0018));
          const lfeStiff = 215;
          const lfeDamp = 17.5;
          const lfeAccel = (targetLfe - st.lfePos) * lfeStiff - st.lfeVel * lfeDamp;
          st.lfeVel += lfeAccel * dt;
          st.lfePos = Math.max(-0.1, Math.min(1.32, st.lfePos + st.lfeVel * dt));
          st.lfeWaveLife = Math.max(0, st.lfeWaveLife - dt * 2.5);

          const lfeV = Math.max(0, st.lfePos);
          const lfeWaveV = st.lfeWaveLife;
          const lfeRgb = {
            r: Math.round((visual.leftColor.r + visual.rightColor.r) * 0.5),
            g: Math.round((visual.leftColor.g + visual.rightColor.g) * 0.5),
            b: Math.round((visual.leftColor.b + visual.rightColor.b) * 0.5),
          };
          const lfeKey = `${lfeRgb.r},${lfeRgb.g},${lfeRgb.b},${visual.leftColor.r},${visual.rightColor.r}`;
          if (st.lastLfeColorKey === '' || (st.lastLfeColorKey !== lfeKey && canRepaintColor)) {
            st.lastLfeColorKey = lfeKey;
            const cStr = `${lfeRgb.r}, ${lfeRgb.g}, ${lfeRgb.b}`;
            const lStr = `${visual.leftColor.r}, ${visual.leftColor.g}, ${visual.leftColor.b}`;
            const rStr = `${visual.rightColor.r}, ${visual.rightColor.g}, ${visual.rightColor.b}`;
            if (lfe.rim) lfe.rim.style.borderColor = `rgba(${cStr}, 0.58)`;
            if (lfe.glow) {
              lfe.glow.style.background = `radial-gradient(circle, rgba(${cStr}, 0.62) 0%, rgba(${cStr}, 0.24) 48%, rgba(${cStr}, 0) 76%)`;
            }
            if (lfe.wave) lfe.wave.style.borderColor = `rgba(${cStr}, 0.9)`;
            if (lfe.sustainA) lfe.sustainA.style.borderColor = `rgba(${cStr}, 0.7)`;
            if (lfe.sustainB) lfe.sustainB.style.borderColor = `rgba(${cStr}, 0.7)`;
            if (lfe.portL) {
              lfe.portL.style.background = `radial-gradient(ellipse at center, rgba(${lStr}, 0.85) 0%, rgba(${lStr}, 0) 76%)`;
            }
            if (lfe.portR) {
              lfe.portR.style.background = `radial-gradient(ellipse at center, rgba(${rStr}, 0.85) 0%, rgba(${rStr}, 0) 76%)`;
            }
            if (lfe.barFillL) {
              lfe.barFillL.style.background = `linear-gradient(270deg, rgba(${lStr}, 0.95) 0%, rgba(${lStr}, 0.25) 100%)`;
            }
            if (lfe.barFillR) {
              lfe.barFillR.style.background = `linear-gradient(90deg, rgba(${rStr}, 0.95) 0%, rgba(${rStr}, 0.25) 100%)`;
            }
          }

          const panX = isActive ? (sample?.stereoPan ?? 0) * lfeV * 1.6 : 0;
          const lfeVibAmp = isActive
            ? Math.min(1.25, Math.max(0, lfeV * 0.72 + drum * 0.36 - 0.09))
            : 0;
          const lfeVibX =
            lfeVibAmp * (Math.sin(now * 0.054) * 0.65 + Math.cos(now * 0.087) * 0.35);
          const lfeVibY =
            lfeVibAmp * (Math.cos(now * 0.066) * 0.65 + Math.sin(now * 0.104) * 0.35);

          if (lfe.cabinet) {
            const recoilY = (isActive ? lfeV * 2.2 : 0) + lfeVibY * 0.55;
            const recoilScale = 1 + (isActive ? lfeV * 0.012 : 0);
            lfe.cabinet.style.transform = `translate3d(${(panX + lfeVibX * 0.55).toFixed(2)}px, ${recoilY.toFixed(2)}px, 0) scale(${recoilScale.toFixed(4)})`;
          }
          if (lfe.rim) {
            const rimOp =
              neonAmt > 0.01
                ? Math.min(0.95, (0.14 + lfeV * 0.72) * neonAmt)
                : 0;
            lfe.rim.style.opacity = rimOp.toFixed(3);
          }
          if (lfe.cone) {
            lfe.cone.style.transform = `translate3d(${lfeVibX.toFixed(2)}px, ${lfeVibY.toFixed(2)}px, 0) scale(${(1 + lfeV * 0.18).toFixed(3)})`;
          }
          if (lfe.surround) {
            lfe.surround.style.transform = `translate3d(${(lfeVibX * 0.45).toFixed(2)}px, ${(lfeVibY * 0.45).toFixed(2)}px, 0) scale(${(1 + lfeV * 0.08).toFixed(3)})`;
          }
          if (lfe.glow) {
            const gOp = Math.min(0.98, (0.16 + lfeV * 0.84) * activeNeonMix);
            lfe.glow.style.opacity = gOp.toFixed(3);
            lfe.glow.style.transform = `scale(${(0.86 + lfeV * 0.34).toFixed(3)})`;
          }
          if (lfe.wave) {
            const wScale = 0.94 + (1 - lfeWaveV) * 0.56;
            const wOp = lfeWaveV * (neonAmt > 0.01 ? Math.min(0.94, 0.52 + 0.42 * neonAmt) : 0.38);
            lfe.wave.style.opacity = wOp.toFixed(3);
            lfe.wave.style.transform = `scale(${wScale.toFixed(3)})`;
          }
          if (lfe.sustainA) {
            const pa = st.lfeSustainPhase;
            const saScale = 0.92 + pa * 0.62;
            const saOp =
              st.lfeSustainAmp *
              Math.sin(pa * Math.PI) *
              (neonAmt > 0.01 ? 0.58 * neonAmt + 0.14 : 0.28);
            lfe.sustainA.style.opacity = Math.max(0, saOp).toFixed(3);
            lfe.sustainA.style.transform = `scale(${saScale.toFixed(3)})`;
          }
          if (lfe.sustainB) {
            const pb = (st.lfeSustainPhase + 0.5) % 1;
            const sbScale = 0.92 + pb * 0.62;
            const sbOp =
              st.lfeSustainAmp *
              Math.sin(pb * Math.PI) *
              (neonAmt > 0.01 ? 0.58 * neonAmt + 0.14 : 0.28);
            lfe.sustainB.style.opacity = Math.max(0, sbOp).toFixed(3);
            lfe.sustainB.style.transform = `scale(${sbScale.toFixed(3)})`;
          }
          if (lfe.portL) {
            const opL = Math.min(0.96, (0.1 + sideSamples[0].bass * 0.88 + lfeV * 0.18) * activeNeonMix);
            lfe.portL.style.opacity = opL.toFixed(3);
            lfe.portL.style.transform = `scale(${(0.9 + sideSamples[0].bass * 0.22).toFixed(3)})`;
          }
          if (lfe.portR) {
            const opR = Math.min(0.96, (0.1 + sideSamples[1].bass * 0.88 + lfeV * 0.18) * activeNeonMix);
            lfe.portR.style.opacity = opR.toFixed(3);
            lfe.portR.style.transform = `scale(${(0.9 + sideSamples[1].bass * 0.22).toFixed(3)})`;
          }
          if (lfe.barFillL) {
            const wL = Math.max(0.06, Math.min(1, sideSamples[0].bass * 0.82 + sideSamples[0].drum * 0.25));
            lfe.barFillL.style.transform = `scaleX(${wL.toFixed(3)})`;
            lfe.barFillL.style.opacity = Math.min(1, (0.28 + wL * 0.72) * activeNeonMix).toFixed(3);
          }
          if (lfe.barFillR) {
            const wR = Math.max(0.06, Math.min(1, sideSamples[1].bass * 0.82 + sideSamples[1].drum * 0.25));
            lfe.barFillR.style.transform = `scaleX(${wR.toFixed(3)})`;
            lfe.barFillR.style.opacity = Math.min(1, (0.28 + wR * 0.72) * activeNeonMix).toFixed(3);
          }
        },
      }),
      [],
    );

    const renderSpeakerTower = (idx: 0 | 1) => (
      <div
        key={idx}
        ref={(el) => {
          towerRefs.current[idx].cabinet = el;
        }}
        className="relative flex h-full max-h-[348px] w-[90px] shrink-0 flex-col items-center justify-between overflow-hidden rounded-2xl border border-slate-700/90 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-1.5 py-2.5 shadow-[0_14px_34px_rgba(2,6,23,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] will-change-transform sm:max-h-[400px] sm:w-[162px] sm:px-3.5 sm:py-3"
      >
        <div
          ref={(el) => {
            towerRefs.current[idx].cabinetRim = el;
          }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[13px] border-2 will-change-[opacity]"
          style={{ opacity: 0.2 }}
        />

        <span aria-hidden="true" className="absolute left-1.5 top-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:left-2 sm:top-2 sm:h-1.5 sm:w-1.5" />
        <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:right-2 sm:top-2 sm:h-1.5 sm:w-1.5" />
        <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:bottom-2 sm:left-2 sm:h-1.5 sm:w-1.5" />
        <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:bottom-2 sm:right-2 sm:h-1.5 sm:w-1.5" />

        {/* 1. Tweeter (ВЧ) */}
        <div className="relative flex flex-col items-center">
          <div
            ref={(el) => {
              towerRefs.current[idx].tweeterSustainWaveA = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].tweeterSustainWaveB = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].tweeterWave = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].tweeterGlow = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1.5 rounded-full will-change-[transform,opacity] sm:-inset-2"
            style={{ opacity: 0.22 }}
          />
          <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-600/80 bg-gradient-to-b from-slate-700 to-slate-900 shadow-inner sm:h-14 sm:w-14">
            <div
              ref={(el) => {
                towerRefs.current[idx].tweeterRing = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-[2px] rounded-full border-2 will-change-[transform,opacity] sm:inset-[3px]"
              style={{ opacity: 0.25 }}
            />
            <div className="relative flex h-5.5 w-5.5 items-center justify-center rounded-full bg-slate-950 shadow-inner sm:h-8 sm:w-8">
              <div
                ref={(el) => {
                  towerRefs.current[idx].tweeterDome = el;
                }}
                className="h-3.5 w-3.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#cbd5e1_0%,#475569_45%,#0f172a_100%)] shadow-[0_1px_4px_rgba(0,0,0,0.8)] will-change-transform sm:h-5 sm:w-5"
              />
            </div>
          </div>
        </div>

        {/* 2. Midrange (СЧ) */}
        <div className="relative flex items-center justify-center">
          <div
            ref={(el) => {
              towerRefs.current[idx].midSustainWaveA = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].midSustainWaveB = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].midBeatWave = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 will-change-[transform,opacity]"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].midGlow = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1.5 rounded-full will-change-[transform,opacity] sm:-inset-2.5"
            style={{ opacity: 0.24 }}
          />
          <div className="relative flex h-[54px] w-[54px] items-center justify-center rounded-full border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-950 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] sm:h-[88px] sm:w-[88px]">
            <div
              ref={(el) => {
                towerRefs.current[idx].midRing = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-0.5 rounded-full border-2 will-change-[transform,opacity] sm:-inset-1"
              style={{ opacity: 0.25 }}
            />
            <div className="relative flex h-[44px] w-[44px] items-center justify-center rounded-full bg-slate-900 ring-1 ring-slate-800 sm:h-[74px] sm:w-[74px] sm:ring-2">
              <div
                ref={(el) => {
                  towerRefs.current[idx].midCone = el;
                }}
                className="relative flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_42%,#334155_0%,#1e293b_46%,#0f172a_85%,#020617_100%)] shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)] will-change-transform sm:h-[62px] sm:w-[62px]"
              >
                <div className="pointer-events-none absolute inset-[4px] rounded-full border border-white/10 sm:inset-[7px]" />
                <div className="h-[14px] w-[14px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#94a3b8_0%,#334155_45%,#0f172a_100%)] shadow-md sm:h-[24px] sm:w-[24px]" />
              </div>
            </div>
          </div>
        </div>

        {/* 3. Subwoofer (НЧ) */}
        <div className="relative flex items-center justify-center">
          <div
            ref={(el) => {
              towerRefs.current[idx].subSustainWaveA = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-full border will-change-[transform,opacity] sm:-inset-1.5"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].subSustainWaveB = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-full border will-change-[transform,opacity] sm:-inset-1.5"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].subWave = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1.5 rounded-full border-2 will-change-[transform,opacity] sm:-inset-2"
            style={{ opacity: 0 }}
          />
          <div
            ref={(el) => {
              towerRefs.current[idx].subGlow = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-full will-change-[transform,opacity] sm:-inset-3"
            style={{ opacity: 0.25 }}
          />
          <div className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full border border-slate-700/90 bg-gradient-to-b from-slate-800 to-slate-950 shadow-[inset_0_3px_10px_rgba(0,0,0,0.9)] sm:h-[124px] sm:w-[124px]">
            <div
              ref={(el) => {
                towerRefs.current[idx].subSurround = el;
              }}
              className="relative flex h-[62px] w-[62px] items-center justify-center rounded-full bg-[radial-gradient(circle,#020617_60%,#334155_78%,#0f172a_92%,#1e293b_100%)] shadow-inner will-change-transform sm:h-[110px] sm:w-[110px]"
            >
              <div
                ref={(el) => {
                  towerRefs.current[idx].subCone = el;
                }}
                className="relative flex h-[50px] w-[50px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#334155_0%,#1e293b_44%,#090e1a_86%,#020617_100%)] shadow-[0_3px_10px_rgba(0,0,0,0.75),inset_0_1px_2px_rgba(255,255,255,0.12)] will-change-transform sm:h-[88px] sm:w-[88px]"
              >
                <div className="pointer-events-none absolute inset-[5px] rounded-full border border-white/10 sm:inset-[7px]" />
                <div className="pointer-events-none absolute inset-[10px] rounded-full border border-white/5 sm:inset-[14px]" />
                <div className="h-[20px] w-[20px] rounded-full border border-white/10 bg-[radial-gradient(circle_at_34%_28%,#cbd5e1_0%,#475569_42%,#0f172a_92%)] shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:h-[34px] sm:w-[34px]" />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bass-Reflex Port */}
        <div className="relative mt-0.5 flex h-2.5 w-11 items-center justify-center overflow-hidden rounded-full border border-slate-700/80 bg-black shadow-inner sm:h-3 sm:w-16">
          <div
            ref={(el) => {
              towerRefs.current[idx].portGlow = el;
            }}
            aria-hidden="true"
            className="h-full w-full will-change-[transform,opacity]"
            style={{ opacity: 0.15 }}
          />
        </div>
      </div>
    );

    const tonearmOnRecord = isPlaying && trackId !== 'off' && swapStage === 'idle';
    const volumeKnobDeg = -135 + (Math.max(0, Math.min(100, musicVolume)) / 100) * 270;

    return (
      <div className="flex h-full min-h-0 w-full max-w-[720px] flex-col items-stretch justify-center gap-2 px-0.5 py-0.5 sm:gap-3 sm:px-2">
        {/* Top Row: Left Tower · Turntable + AMP 7.1 · Right Tower */}
        <div className="flex min-h-0 flex-1 items-center justify-between gap-1.5 sm:gap-6">
          {/* Left Speaker Tower */}
          {renderSpeakerTower(0)}

          {/* Center Hi-Fi Audio Rack: Top Vinyl Turntable + Bottom 7.1 Amplifier */}
          <div className="flex h-full max-h-[340px] min-w-0 flex-1 max-w-[276px] flex-col items-stretch justify-center gap-1.5 sm:max-h-[388px] sm:gap-2">
            {/* TOP UNIT: VINYL TURNTABLE PLAYER */}
            <div className="relative flex flex-1 min-h-[164px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-700/90 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-2 shadow-[0_12px_28px_rgba(2,6,23,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] sm:min-h-[202px] sm:p-2.5">
            {/* Top chassis nameplate + strobe speed badge */}
            <div className="flex items-center justify-between gap-1 text-[9px] font-medium text-slate-400 sm:text-[10px]">
              <span className="truncate font-semibold tracking-wide text-slate-200">
                Виниловый плеер
              </span>
              <span className="shrink-0 font-mono tabular-nums text-slate-400">
                {trackId === 'off' ? 'IDLE' : '33⅓ RPM'}
              </span>
            </div>

            {/* Turntable Platter + Animated Vinyl Swap Area */}
            <div className="relative my-1 flex flex-1 items-center justify-center overflow-hidden">
              {/* Platter Neon Underglow */}
              <div
                ref={platterGlowRef}
                aria-hidden="true"
                className="pointer-events-none absolute h-[96px] w-[96px] rounded-full will-change-[transform,opacity] sm:h-[126px] sm:w-[126px]"
                style={{ opacity: 0.16 }}
              />

              {/* Recessed metallic strobe platter base */}
              <div className="relative flex h-[90px] w-[90px] items-center justify-center rounded-full border border-slate-600/80 bg-[radial-gradient(circle,#1e293b_0%,#0f172a_72%,#020617_100%)] shadow-[inset_0_2px_10px_rgba(0,0,0,0.9),0_4px_12px_rgba(0,0,0,0.6)] sm:h-[118px] sm:w-[118px]">
                {/* Strobe timing dots along platter rim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[2px] rounded-full border border-dashed border-slate-400/25"
                />

                {/* Rubber platter mat + center steel spindle visible during record swap */}
                <div className="relative flex h-[78px] w-[78px] items-center justify-center rounded-full bg-slate-950/95 shadow-inner sm:h-[104px] sm:w-[104px]">
                  <div className="h-2.5 w-2.5 rounded-full border border-slate-300/80 bg-gradient-to-b from-slate-200 to-slate-500 shadow sm:h-3 sm:w-3" />
                </div>

                {/* Exiting Vinyl Layer (slides out smoothly when changing tracks) */}
                {exitingVinyl && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[5px] transition-[transform,opacity] duration-[380ms] ease-out motion-reduce:transition-none sm:inset-[7px]"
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

                {/* Active Vinyl Layer (slides in smoothly onto spindle, then spins continuously) */}
                {activeVinyl && (
                  <div
                    className="absolute inset-[5px] transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none sm:inset-[7px]"
                    style={{
                      transform: incomingReady
                        ? swapStage === 'lifting'
                          ? 'translate3d(0, -3px, 0) scale(1.03)'
                          : 'translate3d(0, 0, 0) scale(1)'
                        : 'translate3d(-122%, -20%, 0) scale(0.84) rotate(22deg)',
                      opacity: incomingReady ? 1 : 0,
                    }}
                  >
                    {/* Rotating Vinyl Disc */}
                    <div
                      ref={platterDiscRef}
                      className="h-full w-full will-change-transform"
                    >
                      <VinylRecordArtwork disc={activeVinyl} />
                    </div>

                    {/* Fixed Studio Specular Sheen over vinyl grooves (stays angled while grooves spin beneath) */}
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

              {/* Articulated Metallic Tonearm (Right side of platter) */}
              <div className="pointer-events-none absolute right-2 top-1 h-[80px] w-12 sm:right-3 sm:top-1.5 sm:h-[106px] sm:w-14">
                {/* Tonearm rest post aligned with parked arm angle */}
                <div className="absolute right-2 top-[48px] h-2.5 w-2 rounded-sm border border-slate-600 bg-slate-800 shadow-inner sm:right-2.5 sm:top-[64px]" />

                {/* Gimbal pivot housing */}
                <div className="relative ml-auto mr-2 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-500/80 bg-gradient-to-b from-slate-600 to-slate-900 shadow-md sm:mr-2.5 sm:h-8 sm:w-8">
                  <div className="h-2.5 w-2.5 rounded-full border border-slate-400/60 bg-slate-800 sm:h-3.5 sm:w-3.5" />

                  {/* Rotating arm assembly */}
                  <div
                    className="absolute left-1/2 top-1/2 -ml-[1.5px] -mt-[1.5px] origin-top transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{
                      transform: tonearmOnRecord ? 'rotate(28deg)' : 'rotate(-6deg)',
                    }}
                  >
                    {/* Counterweight above pivot */}
                    <div className="absolute -top-3.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-sm border border-slate-400/50 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600 shadow sm:-top-4 sm:h-3.5 sm:w-3.5" />
                    {/* Brushed aluminum arm tube */}
                    <div className="h-[48px] w-[3px] rounded-full bg-gradient-to-r from-slate-400 via-white to-slate-500 shadow-[1px_2px_4px_rgba(0,0,0,0.65)] sm:h-[64px] sm:w-[3.5px]" />
                    {/* Angled headshell & stylus cartridge */}
                    <div className="relative -ml-[3px] -mt-0.5 h-3.5 w-2.5 rotate-[18deg] rounded-sm border border-slate-400/70 bg-slate-800 shadow-md sm:h-4 sm:w-3">
                      <div
                        ref={stylusLedRef}
                        className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_6px_#fcd34d] will-change-[opacity]"
                        style={{ opacity: tonearmOnRecord ? 0.9 : 0.1 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Turntable Micro Transport & Track Ticker */}
            <div className="flex items-center justify-between gap-1.5 border-t border-white/10 pt-1.5">
              <ScrollingTrackText
                text={trackId === 'off' ? 'Выберите пластинку' : trackLabel}
                title={trackLabel}
                className="min-w-0 flex-1 text-[10px] font-medium text-slate-300 sm:text-[11px]"
              />
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onStepTrack?.(-1)}
                  aria-label="Предыдущая пластинка"
                  title="Предыдущая пластинка"
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-800/90 text-slate-200 transition-colors hover:border-slate-400 hover:bg-slate-700"
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  aria-label={isPlaying ? 'Пауза винила' : 'Запустить винил'}
                  title={isPlaying ? 'Поднять тонарм (Пауза)' : 'Опустить тонарм (Играть)'}
                  className={`flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                    isPlaying
                      ? 'border-blue-400/70 bg-blue-500/20 text-blue-200'
                      : 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onStepTrack?.(1)}
                  aria-label="Следующая пластинка"
                  title="Следующая пластинка"
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-800/90 text-slate-200 transition-colors hover:border-slate-400 hover:bg-slate-700"
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* BOTTOM UNIT: STEREO AMPLIFIER */}
          <div className="relative flex flex-col justify-between gap-1.5 overflow-hidden rounded-2xl border border-slate-700/90 bg-gradient-to-b from-slate-700/95 via-slate-800 to-slate-950 p-2 shadow-[0_12px_28px_rgba(2,6,23,0.55),inset_0_1px_0_rgba(255,255,255,0.2)] sm:gap-2 sm:p-3">
            {/* Neon underglow accent strip along top bezel */}
            <div
              ref={ampGlowBarRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-0 h-[2px] rounded-full will-change-[opacity]"
              style={{ opacity: 0.25 }}
            />

            {/* Dual Analog VU Meters */}
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
              {[
                { ch: 'L', backlightRef: vuBacklightLeftRef, needleRef: vuNeedleLeftRef, peakRef: ampPeakLeftRef },
                { ch: 'R', backlightRef: vuBacklightRightRef, needleRef: vuNeedleRightRef, peakRef: ampPeakRightRef },
              ].map((meter) => (
                <div
                  key={meter.ch}
                  className="relative h-10 overflow-hidden rounded-md border border-slate-950 bg-slate-950 shadow-[inset_0_2px_6px_rgba(0,0,0,0.95)] sm:h-12"
                >
                  {/* Warm analog + neon tinted backlight */}
                  <div
                    ref={meter.backlightRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 85%, rgba(251,191,36,0.22) 0%, rgba(15,23,42,0.95) 100%)',
                    }}
                  />
                  {/* Scale arc & dB markings */}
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
                      strokeWidth="1.4"
                    />
                    <path
                      d="M 69 18 A 38 38 0 0 1 84 40"
                      fill="none"
                      stroke="#ef4444"
                      strokeOpacity="0.85"
                      strokeWidth="1.6"
                    />
                    <text x="12" y="14" fill="#94a3b8" fontSize="7" fontWeight="700">
                      {meter.ch}
                    </text>
                    <text x="43" y="14" fill="#cbd5e1" fontSize="6" fontFamily="monospace">
                      VU
                    </text>
                  </svg>
                  {/* Peak clip red LED */}
                  <div
                    ref={meter.peakRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444] will-change-[opacity]"
                    style={{ opacity: 0.18 }}
                  />
                  {/* Live Ballistic VU Needle */}
                  <div
                    ref={meter.needleRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[-4px] left-1/2 h-[34px] w-[1.5px] -translate-x-1/2 origin-bottom rounded-full bg-amber-300 shadow-[0_0_4px_rgba(251,191,36,0.7)] will-change-transform sm:h-[42px]"
                    style={{ transform: 'rotate(-42deg)' }}
                  />
                  <div className="pointer-events-none absolute bottom-[-4px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-slate-500 bg-slate-800" />
                </div>
              ))}
            </div>

            {/* 8-LED Live Stereo Level Strip */}
            <div className="flex items-center justify-between gap-1 px-0.5">
              <span className="text-[8px] font-bold tracking-wider text-slate-400 sm:text-[9px]">
                AMP 7.1
              </span>
              <div className="flex flex-1 items-center justify-center gap-1">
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
              <span className="font-mono text-[8px] tabular-nums text-slate-300 sm:text-[9px]">
                {trackId === 'off' ? '0%' : `${musicVolume}%`}
              </span>
            </div>

            {/* Bottom Hardware Controls: Power/Play Switch + Rotary Volume Dial + Tone Knobs */}
            <div className="flex items-center justify-between gap-1.5 border-t border-white/10 pt-1.5">
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Выключить воспроизведение' : 'Включить воспроизведение'}
                title={isPlaying ? 'Пауза усилителя' : 'Включить звук'}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  isPlaying
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.28)]'
                    : 'border-slate-600 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
              </button>

              {/* Rotary Volume Knob + Quick +/- Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onVolumeChange?.(Math.max(0, musicVolume - 10))}
                  aria-label="Убавить громкость"
                  title="Тише"
                  className="flex h-6 w-5 items-center justify-center rounded border border-slate-600/80 bg-slate-900/90 text-slate-300 hover:border-slate-400 hover:text-white"
                >
                  <Minus className="h-2.5 w-2.5" />
                </button>

                <div
                  title={`Громкость ${musicVolume}%`}
                  className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-500/80 bg-[conic-gradient(from_180deg,#334155,#94a3b8,#1e293b,#64748b,#334155)] p-0.5 shadow-[0_3px_8px_rgba(0,0,0,0.75)] sm:h-9 sm:w-9"
                >
                  <div
                    className="relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-slate-700 to-slate-900 transition-transform duration-150"
                    style={{ transform: `rotate(${volumeKnobDeg.toFixed(0)}deg)` }}
                  >
                    <span className="absolute top-1 h-1.5 w-[2px] rounded-full bg-amber-300 shadow-[0_0_4px_#fcd34d]" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onVolumeChange?.(Math.min(100, musicVolume + 10))}
                  aria-label="Прибавить громкость"
                  title="Громче"
                  className="flex h-6 w-5 items-center justify-center rounded border border-slate-600/80 bg-slate-900/90 text-slate-300 hover:border-slate-400 hover:text-white"
                >
                  <Plus className="h-2.5 w-2.5" />
                </button>
              </div>

              {/* Compact Bass / Treble Mini Knobs */}
              <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                <div className="flex flex-col items-center">
                  <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-slate-500/80 bg-slate-800 shadow-inner">
                    <span className="absolute top-0.5 h-1.5 w-[1.5px] rotate-[28deg] rounded-full bg-slate-300" />
                  </div>
                  <span className="mt-0.5 text-[7px] font-semibold text-slate-400">BASS</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-slate-500/80 bg-slate-800 shadow-inner">
                    <span className="absolute top-0.5 h-1.5 w-[1.5px] -rotate-[18deg] rounded-full bg-slate-300" />
                  </div>
                  <span className="mt-0.5 text-[7px] font-semibold text-slate-400">TREB</span>
                </div>
              </div>
            </div>
          </div>
        </div>

          {/* Right Speaker Tower */}
          {renderSpeakerTower(1)}
        </div>

        {/* Bottom Dedicated Active Subwoofer (.1 LFE channel — heavy bass foundation for 7.1 rig) */}
        <div
          ref={(el) => {
            lfeRef.current.cabinet = el;
          }}
          className="relative flex h-[82px] shrink-0 items-center justify-between overflow-hidden rounded-2xl border border-slate-700/90 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-2.5 py-1.5 shadow-[0_14px_32px_rgba(2,6,23,0.6),inset_0_1px_0_rgba(255,255,255,0.14)] will-change-transform sm:h-[108px] sm:px-5 sm:py-2"
        >
          {/* Neon bass rim outline */}
          <div
            ref={(el) => {
              lfeRef.current.rim = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-[3px] rounded-[13px] border-2 will-change-[opacity]"
            style={{ opacity: 0.2 }}
          />
          <span aria-hidden="true" className="absolute left-2 top-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:h-1.5 sm:w-1.5" />
          <span aria-hidden="true" className="absolute right-2 top-1.5 h-1 w-1 rounded-full bg-slate-600/80 sm:h-1.5 sm:w-1.5" />
          <span aria-hidden="true" className="absolute bottom-1.5 left-2 h-1 w-1 rounded-full bg-slate-600/80 sm:h-1.5 sm:w-1.5" />
          <span aria-hidden="true" className="absolute bottom-1.5 right-2 h-1 w-1 rounded-full bg-slate-600/80 sm:h-1.5 sm:w-1.5" />

          {/* Left side bass-reflex port + L-bass level bar */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <div className="relative h-9 w-2.5 shrink-0 overflow-hidden rounded-full border border-slate-700/80 bg-black shadow-inner sm:h-12 sm:w-3.5">
              <div
                ref={(el) => {
                  lfeRef.current.portL = el;
                }}
                aria-hidden="true"
                className="h-full w-full will-change-[transform,opacity]"
                style={{ opacity: 0.16 }}
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
              <span className="truncate font-mono text-[8px] font-bold tracking-[0.14em] text-slate-300 sm:text-[9px]">
                SUB · .1
              </span>
              <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full border border-slate-700/70 bg-slate-950/90 shadow-inner">
                <div
                  ref={(el) => {
                    lfeRef.current.barFillL = el;
                  }}
                  aria-hidden="true"
                  className="h-full w-full origin-right will-change-[transform,opacity]"
                  style={{ opacity: 0.28, transform: 'scaleX(0.1)' }}
                />
              </div>
            </div>
          </div>

          {/* Center Long-Throw Oval Active Subwoofer Driver */}
          <div className="relative mx-2.5 flex shrink-0 items-center justify-center sm:mx-6">
            <div
              ref={(el) => {
                lfeRef.current.sustainA = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 rounded-full border will-change-[transform,opacity] sm:-inset-x-2 sm:-inset-y-1.5"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => {
                lfeRef.current.sustainB = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 rounded-full border will-change-[transform,opacity] sm:-inset-x-2 sm:-inset-y-1.5"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => {
                lfeRef.current.wave = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-2 -inset-y-1.5 rounded-full border-2 will-change-[transform,opacity] sm:-inset-x-2.5 sm:-inset-y-2"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => {
                lfeRef.current.glow = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-full will-change-[transform,opacity] sm:-inset-x-4 sm:-inset-y-3"
              style={{ opacity: 0.28 }}
            />
            <div className="relative flex h-[62px] w-[112px] items-center justify-center rounded-full border border-slate-600/90 bg-gradient-to-b from-slate-700 to-slate-950 shadow-[inset_0_3px_12px_rgba(0,0,0,0.95)] sm:h-[84px] sm:w-[158px]">
              <div
                ref={(el) => {
                  lfeRef.current.surround = el;
                }}
                className="relative flex h-[52px] w-[100px] items-center justify-center rounded-full bg-[radial-gradient(ellipse_at_center,#020617_58%,#334155_78%,#0f172a_92%,#1e293b_100%)] shadow-inner will-change-transform sm:h-[72px] sm:w-[142px]"
              >
                <div
                  ref={(el) => {
                    lfeRef.current.cone = el;
                  }}
                  className="relative flex h-[40px] w-[82px] items-center justify-center rounded-full bg-[radial-gradient(ellipse_at_50%_38%,#475569_0%,#1e293b_44%,#090e1a_86%,#020617_100%)] shadow-[0_3px_12px_rgba(0,0,0,0.85),inset_0_1px_2px_rgba(255,255,255,0.16)] will-change-transform sm:h-[58px] sm:w-[118px]"
                >
                  <div className="pointer-events-none absolute inset-x-[7px] inset-y-[4px] rounded-full border border-white/10 sm:inset-x-[10px] sm:inset-y-[6px]" />
                  <div className="pointer-events-none absolute inset-x-[14px] inset-y-[8px] rounded-full border border-white/5 sm:inset-x-[20px] sm:inset-y-[11px]" />
                  <div className="h-[16px] w-[34px] rounded-full border border-white/15 bg-[radial-gradient(ellipse_at_36%_30%,#e2e8f0_0%,#475569_44%,#0f172a_92%)] shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:h-[24px] sm:w-[50px]" />
                </div>
              </div>
            </div>
          </div>

          {/* Right side bass-reflex port + R-bass level bar */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <span className="truncate font-mono text-[8px] font-bold tracking-[0.14em] text-slate-300 sm:text-[9px]">
                7.1 LFE
              </span>
              <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full border border-slate-700/70 bg-slate-950/90 shadow-inner">
                <div
                  ref={(el) => {
                    lfeRef.current.barFillR = el;
                  }}
                  aria-hidden="true"
                  className="h-full w-full origin-left will-change-[transform,opacity]"
                  style={{ opacity: 0.28, transform: 'scaleX(0.1)' }}
                />
              </div>
            </div>
            <div className="relative h-9 w-2.5 shrink-0 overflow-hidden rounded-full border border-slate-700/80 bg-black shadow-inner sm:h-12 sm:w-3.5">
              <div
                ref={(el) => {
                  lfeRef.current.portR = el;
                }}
                aria-hidden="true"
                className="h-full w-full will-change-[transform,opacity]"
                style={{ opacity: 0.16 }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  },
);

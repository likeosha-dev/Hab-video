export type FeedbackType =
  | 'tap'
  | 'toggle'
  | 'open'
  | 'success'
  | 'sync'
  | 'error'
  | 'delete';

export interface FeedbackPreferences {
  soundEnabled: boolean;
  soundVolume: number; // 0..100
  hapticsEnabled: boolean;
  vibrationStrength: number; // 0..100
}

const HAPTIC_PATTERNS: Record<FeedbackType, number | number[]> = {
  tap: 8,
  open: 10,
  toggle: 14,
  delete: [16, 36, 12],
  sync: [12, 34, 18],
  success: [15, 40, 24],
  error: [34, 48, 34, 48, 42],
};

function clampPercent(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

let prefs: FeedbackPreferences = {
  soundEnabled: true,
  soundVolume: 70,
  hapticsEnabled: true,
  vibrationStrength: 60,
};

let audioCtx: AudioContext | null = null;
let audioMasterBus: AudioNode | null = null;
let hasUserInteracted = false;
let globalListenersAttached = false;
let lastTapAt = 0;
let lastSemanticAt = 0;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function setFeedbackPreferences(
  next: Pick<FeedbackPreferences, 'soundEnabled' | 'hapticsEnabled'> &
    Partial<Pick<FeedbackPreferences, 'soundVolume' | 'vibrationStrength'>>,
): void {
  prefs = {
    soundEnabled: Boolean(next.soundEnabled),
    soundVolume: clampPercent(next.soundVolume, prefs.soundVolume),
    hapticsEnabled: Boolean(next.hapticsEnabled),
    vibrationStrength: clampPercent(next.vibrationStrength, prefs.vibrationStrength),
  };
}

export function getFeedbackPreferences(): FeedbackPreferences {
  return { ...prefs };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx && audioCtx.state !== 'closed') return audioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    audioMasterBus = null;
    return audioCtx;
  } catch {
    return null;
  }
}

function getAudioOutputNode(ctx: AudioContext): AudioNode {
  if (audioMasterBus) return audioMasterBus;
  try {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.12, ctx.currentTime);
    compressor.connect(ctx.destination);
    audioMasterBus = compressor;
    return compressor;
  } catch {
    return ctx.destination;
  }
}

export function unlockFeedbackAudio(): void {
  hasUserInteracted = true;
  if (!prefs.soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Scales vibration duration with a wide quadratic curve tailored for phone motors:
 *  - 1..20%  -> ultra-light micro-tick (5..14 ms)
 *  - 50%     -> balanced crisp tap (~34 ms)
 *  - 80%     -> strong noticeable pulse (~78 ms)
 *  - 100%    -> firm full pulse (~115 ms)
 */
function scaleHapticMs(baseMs: number, strength: number, maxCap = 140): number {
  if (strength <= 0) return 0;
  const normalized = Math.max(0.01, Math.min(1, strength / 100));
  // Reference factor: 0.28 at 1%, ~1.0 at 50%, ~3.4 at 100%
  const curve = 0.24 + normalized * 0.8 + normalized * normalized * 2.5;
  return Math.max(5, Math.min(maxCap, Math.round(baseMs * curve)));
}

function scaleHapticPattern(pattern: number | number[], strength: number): number | number[] | null {
  if (strength <= 0) return null;
  if (typeof pattern === 'number') {
    const ms = scaleHapticMs(pattern, strength, 130);
    // At very high strength, add a subtle secondary punch so 100% feels unmistakably stronger
    if (strength >= 88 && pattern >= 12) {
      return [Math.min(95, ms), 26, Math.min(60, Math.round(ms * 0.58))];
    }
    return ms;
  }
  return pattern.map((ms, index) => {
    if (index % 2 === 0) {
      return scaleHapticMs(ms, strength, 180);
    }
    // Keep pause gaps legible at high intensity
    return Math.max(24, Math.min(72, Math.round(ms * (0.9 + (strength / 100) * 0.35))));
  });
}

/**
 * Perceptual dB scale spanning -36 dB (1% subtle whisper) to 0 dB (100% full, loud chime).
 * Each +25% step adds ~+9 dB (~2x perceived loudness), making slider changes unmistakably clear.
 */
function getSoundVolumeScale(volumePercent: number): number {
  if (volumePercent <= 0) return 0;
  const clamped = Math.max(1, Math.min(100, volumePercent));
  const db = -36 + ((clamped - 1) / 99) * 36;
  return Math.pow(10, db / 20);
}

function playTone(
  ctx: AudioContext,
  options: {
    startOffsetSec: number;
    durationSec: number;
    freqStart: number;
    freqEnd?: number;
    gainPeak: number;
    type?: OscillatorType;
    lowpassHz?: number;
  },
  volumeScale = 1,
): void {
  const scaledPeak = Math.min(0.65, options.gainPeak * volumeScale);
  if (scaledPeak <= 0.0005) return;

  const t0 = ctx.currentTime + options.startOffsetSec;
  const tEnd = t0 + options.durationSec;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freqStart, t0);
  if (options.freqEnd && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, options.freqEnd), tEnd);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(scaledPeak, t0 + Math.min(0.01, options.durationSec * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  const output = getAudioOutputNode(ctx);
  if (options.lowpassHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(options.lowpassHz, t0);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(output);
  osc.start(t0);
  osc.stop(tEnd + 0.02);
}

function playSoundCue(ctx: AudioContext, type: FeedbackType, volumePercent: number): void {
  const volumeScale = getSoundVolumeScale(volumePercent);
  if (volumeScale <= 0) return;

  try {
    switch (type) {
      case 'tap':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.042,
            freqStart: 680,
            freqEnd: 380,
            gainPeak: 0.28,
            type: 'triangle',
            lowpassHz: 2800,
          },
          volumeScale,
        );
        break;

      case 'open':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.075,
            freqStart: 440,
            freqEnd: 740,
            gainPeak: 0.26,
            type: 'sine',
          },
          volumeScale,
        );
        break;

      case 'toggle':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.068,
            freqStart: 560,
            freqEnd: 880,
            gainPeak: 0.34,
            type: 'triangle',
            lowpassHz: 3200,
          },
          volumeScale,
        );
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.06,
            freqStart: 1120,
            freqEnd: 1320,
            gainPeak: 0.14,
            type: 'sine',
          },
          volumeScale,
        );
        break;

      case 'delete':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.11,
            freqStart: 460,
            freqEnd: 195,
            gainPeak: 0.32,
            type: 'triangle',
            lowpassHz: 1900,
          },
          volumeScale,
        );
        break;

      case 'sync':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.09,
            freqStart: 784,
            freqEnd: 784,
            gainPeak: 0.28,
            type: 'sine',
          },
          volumeScale,
        );
        playTone(
          ctx,
          {
            startOffsetSec: 0.07,
            durationSec: 0.16,
            freqStart: 988,
            freqEnd: 1046,
            gainPeak: 0.32,
            type: 'triangle',
            lowpassHz: 3200,
          },
          volumeScale,
        );
        break;

      case 'success':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.095,
            freqStart: 523.25,
            gainPeak: 0.3,
            type: 'sine',
          },
          volumeScale,
        );
        playTone(
          ctx,
          {
            startOffsetSec: 0.06,
            durationSec: 0.11,
            freqStart: 659.25,
            gainPeak: 0.32,
            type: 'sine',
          },
          volumeScale,
        );
        playTone(
          ctx,
          {
            startOffsetSec: 0.12,
            durationSec: 0.19,
            freqStart: 783.99,
            gainPeak: 0.38,
            type: 'triangle',
            lowpassHz: 3400,
          },
          volumeScale,
        );
        break;

      case 'error':
        playTone(
          ctx,
          {
            startOffsetSec: 0,
            durationSec: 0.095,
            freqStart: 240,
            freqEnd: 170,
            gainPeak: 0.4,
            type: 'triangle',
            lowpassHz: 1400,
          },
          volumeScale,
        );
        playTone(
          ctx,
          {
            startOffsetSec: 0.105,
            durationSec: 0.14,
            freqStart: 185,
            freqEnd: 120,
            gainPeak: 0.44,
            type: 'triangle',
            lowpassHz: 1200,
          },
          volumeScale,
        );
        break;
    }
  } catch {
    // Ignore transient audio scheduling failures
  }
}

export function triggerFeedback(
  type: FeedbackType,
  options?: {
    forceSound?: boolean;
    forceHaptics?: boolean;
    soundVolume?: number;
    vibrationStrength?: number;
    bypassGestureCheck?: boolean;
  },
): void {
  const now = nowMs();

  if (type === 'tap') {
    if (now - lastSemanticAt < 85 || now - lastTapAt < 35) return;
    lastTapAt = now;
  } else {
    lastSemanticAt = now;
  }

  const allowWithoutGesture = Boolean(
    options?.bypassGestureCheck || options?.forceSound || options?.forceHaptics,
  );
  if (!hasUserInteracted && !allowWithoutGesture) {
    return;
  }

  const shouldVibrate = options?.forceHaptics ?? prefs.hapticsEnabled;
  const vibrationStrength = clampPercent(options?.vibrationStrength, prefs.vibrationStrength);
  if (shouldVibrate && vibrationStrength > 0 && isHapticsSupported()) {
    const pattern = scaleHapticPattern(HAPTIC_PATTERNS[type], vibrationStrength);
    if (pattern !== null) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibrate restrictions
      }
    }
  }

  const shouldPlaySound = options?.forceSound ?? prefs.soundEnabled;
  const soundVolume = clampPercent(options?.soundVolume, prefs.soundVolume);
  if (shouldPlaySound && soundVolume > 0) {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => playSoundCue(ctx, type, soundVolume))
          .catch(() => {});
      } else {
        playSoundCue(ctx, type, soundVolume);
      }
    }
  }
}

export function triggerCustomHaptic(pattern: number | number[]): void {
  if (!hasUserInteracted || !prefs.hapticsEnabled || prefs.vibrationStrength <= 0) return;
  if (!isHapticsSupported()) return;

  // Scale relative to the default 60% slider level so relative feel (soft vs medium vs hard) stays clear
  const scale = Math.max(0.45, Math.min(1.65, prefs.vibrationStrength / 60));
  const scaled =
    typeof pattern === 'number'
      ? Math.max(5, Math.min(120, Math.round(pattern * scale)))
      : pattern.map((ms, idx) =>
          idx % 2 === 0
            ? Math.max(5, Math.min(120, Math.round(ms * scale)))
            : Math.max(12, Math.min(40, Math.round(ms))),
        );

  try {
    navigator.vibrate(scaled);
  } catch {
    // Ignore vibrate restrictions
  }
}

export function initGlobalInteractionFeedback(): () => void {
  if (typeof document === 'undefined' || globalListenersAttached) {
    return () => {};
  }
  globalListenersAttached = true;

  const onFirstGesture = () => {
    unlockFeedbackAudio();
  };

  const onClickCapture = (event: MouseEvent) => {
    hasUserInteracted = true;
    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;
    const interactive = rawTarget.closest(
      'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), a[href], summary',
    );
    if (!interactive) return;
    if (interactive.closest('[data-no-feedback]')) return;

    queueMicrotask(() => {
      triggerFeedback('tap');
    });
  };

  const onChangeCapture = (event: Event) => {
    hasUserInteracted = true;
    const rawTarget = event.target;
    if (!(rawTarget instanceof HTMLElement)) return;
    if (rawTarget.closest('[data-no-feedback]')) return;

    if (rawTarget instanceof HTMLSelectElement) {
      queueMicrotask(() => triggerFeedback('tap'));
      return;
    }

    if (
      rawTarget instanceof HTMLInputElement &&
      (rawTarget.type === 'checkbox' || rawTarget.type === 'radio')
    ) {
      queueMicrotask(() => triggerFeedback('toggle'));
    }
  };

  document.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
  document.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
  document.addEventListener('click', onClickCapture, { capture: true, passive: true });
  document.addEventListener('change', onChangeCapture, { capture: true, passive: true });

  return () => {
    globalListenersAttached = false;
    document.removeEventListener('pointerdown', onFirstGesture, { capture: true });
    document.removeEventListener('keydown', onFirstGesture, { capture: true });
    document.removeEventListener('click', onClickCapture, { capture: true });
    document.removeEventListener('change', onChangeCapture, { capture: true });
  };
}

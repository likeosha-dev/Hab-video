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
  hapticsEnabled: boolean;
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

let prefs: FeedbackPreferences = {
  soundEnabled: true,
  hapticsEnabled: true,
};

let audioCtx: AudioContext | null = null;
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

export function setFeedbackPreferences(next: FeedbackPreferences): void {
  prefs = {
    soundEnabled: Boolean(next.soundEnabled),
    hapticsEnabled: Boolean(next.hapticsEnabled),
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
    return audioCtx;
  } catch {
    return null;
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
): void {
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
  gain.gain.linearRampToValueAtTime(options.gainPeak, t0 + Math.min(0.008, options.durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  if (options.lowpassHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(options.lowpassHz, t0);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(tEnd + 0.01);
}

function playSoundCue(ctx: AudioContext, type: FeedbackType): void {
  try {
    switch (type) {
      case 'tap':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.028,
          freqStart: 640,
          freqEnd: 360,
          gainPeak: 0.042,
          type: 'sine',
          lowpassHz: 1800,
        });
        break;

      case 'open':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.055,
          freqStart: 440,
          freqEnd: 680,
          gainPeak: 0.038,
          type: 'sine',
        });
        break;

      case 'toggle':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.048,
          freqStart: 540,
          freqEnd: 820,
          gainPeak: 0.052,
          type: 'sine',
        });
        break;

      case 'delete':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.09,
          freqStart: 460,
          freqEnd: 210,
          gainPeak: 0.048,
          type: 'triangle',
          lowpassHz: 1400,
        });
        break;

      case 'sync':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.08,
          freqStart: 784,
          freqEnd: 784,
          gainPeak: 0.045,
          type: 'sine',
        });
        playTone(ctx, {
          startOffsetSec: 0.06,
          durationSec: 0.14,
          freqStart: 988,
          freqEnd: 1046,
          gainPeak: 0.05,
          type: 'sine',
        });
        break;

      case 'success':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.075,
          freqStart: 523.25,
          gainPeak: 0.048,
          type: 'sine',
        });
        playTone(ctx, {
          startOffsetSec: 0.052,
          durationSec: 0.085,
          freqStart: 659.25,
          gainPeak: 0.05,
          type: 'sine',
        });
        playTone(ctx, {
          startOffsetSec: 0.105,
          durationSec: 0.15,
          freqStart: 783.99,
          gainPeak: 0.055,
          type: 'sine',
        });
        break;

      case 'error':
        playTone(ctx, {
          startOffsetSec: 0,
          durationSec: 0.08,
          freqStart: 225,
          freqEnd: 165,
          gainPeak: 0.07,
          type: 'triangle',
          lowpassHz: 900,
        });
        playTone(ctx, {
          startOffsetSec: 0.09,
          durationSec: 0.115,
          freqStart: 175,
          freqEnd: 125,
          gainPeak: 0.075,
          type: 'triangle',
          lowpassHz: 800,
        });
        break;
    }
  } catch {
    // Ignore transient audio scheduling failures
  }
}

export function triggerFeedback(
  type: FeedbackType,
  options?: { forceSound?: boolean; forceHaptics?: boolean; bypassGestureCheck?: boolean },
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
  if (shouldVibrate && isHapticsSupported()) {
    try {
      navigator.vibrate(HAPTIC_PATTERNS[type]);
    } catch {
      // Ignore vibrate restrictions
    }
  }

  const shouldPlaySound = options?.forceSound ?? prefs.soundEnabled;
  if (shouldPlaySound) {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => playSoundCue(ctx, type))
          .catch(() => {});
      } else {
        playSoundCue(ctx, type);
      }
    }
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

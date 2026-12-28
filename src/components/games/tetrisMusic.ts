import { getFeedbackPreferences } from '../../utils/feedback';

export type TetrisTrackId = 'theme_a' | 'theme_b' | 'theme_c' | 'off';

export interface TetrisTrackMeta {
  id: TetrisTrackId;
  label: string;
}

export const TETRIS_TRACKS: TetrisTrackMeta[] = [
  { id: 'theme_a', label: 'Тема A (Коробейники)' },
  { id: 'theme_b', label: 'Тема B (Аркада)' },
  { id: 'theme_c', label: 'Тема C (Бах)' },
  { id: 'off', label: 'Без музыки' },
];

type NoteEvent = readonly [midi: number, beats: number];

// 0 = rest; MIDI note numbers (69 = A4 = 440Hz)
const TRACK_DATA: Record<
  Exclude<TetrisTrackId, 'off'>,
  {
    bpm: number;
    lead: readonly NoteEvent[];
    bass: readonly NoteEvent[];
  }
> = {
  // Iconic Tetris Theme A — Korobeiniki
  theme_a: {
    bpm: 146,
    lead: [
      // Part A
      [76, 1], [71, 0.5], [72, 0.5], [74, 1], [72, 0.5], [71, 0.5],
      [69, 1], [69, 0.5], [72, 0.5], [76, 1], [74, 0.5], [72, 0.5],
      [71, 1.5], [72, 0.5], [74, 1], [76, 1],
      [72, 1], [69, 1], [69, 1], [0, 1],
      [0, 0.5], [74, 1], [77, 0.5], [81, 1], [79, 0.5], [77, 0.5],
      [76, 1.5], [72, 0.5], [76, 1], [74, 0.5], [72, 0.5],
      [71, 1], [71, 0.5], [72, 0.5], [74, 1], [76, 1],
      [72, 1], [69, 1], [69, 1], [0, 1],
      // Part B
      [76, 2], [72, 2], [74, 2], [71, 2],
      [72, 2], [69, 2], [68, 2], [71, 1], [0, 1],
      [76, 2], [72, 2], [74, 2], [71, 2],
      [72, 1], [76, 1], [81, 2], [80, 2], [0, 2],
    ],
    bass: [
      [40, 0.5], [52, 0.5], [40, 0.5], [52, 0.5], [40, 0.5], [52, 0.5], [40, 0.5], [52, 0.5],
      [45, 0.5], [57, 0.5], [45, 0.5], [57, 0.5], [45, 0.5], [57, 0.5], [45, 0.5], [57, 0.5],
      [44, 0.5], [56, 0.5], [44, 0.5], [56, 0.5], [40, 0.5], [52, 0.5], [40, 0.5], [52, 0.5],
      [45, 0.5], [57, 0.5], [45, 0.5], [57, 0.5], [45, 1], [47, 0.5], [48, 0.5],
      [50, 0.5], [62, 0.5], [50, 0.5], [62, 0.5], [50, 0.5], [62, 0.5], [50, 0.5], [62, 0.5],
      [48, 0.5], [60, 0.5], [48, 0.5], [60, 0.5], [48, 0.5], [60, 0.5], [48, 0.5], [60, 0.5],
      [47, 0.5], [59, 0.5], [47, 0.5], [59, 0.5], [40, 0.5], [52, 0.5], [40, 0.5], [52, 0.5],
      [45, 0.5], [57, 0.5], [45, 0.5], [57, 0.5], [45, 1], [0, 1],
      // Part B bass
      [45, 1], [52, 1], [45, 1], [52, 1], [44, 1], [52, 1], [44, 1], [52, 1],
      [45, 1], [52, 1], [45, 1], [52, 1], [40, 1], [52, 1], [40, 1], [52, 1],
      [45, 1], [52, 1], [45, 1], [52, 1], [44, 1], [52, 1], [44, 1], [52, 1],
      [45, 1], [57, 1], [53, 1], [57, 1], [52, 2], [40, 2],
    ],
  },

  // Classic Game Boy Tetris Theme B
  theme_b: {
    bpm: 150,
    lead: [
      [69, 0.5], [71, 0.5], [72, 1], [76, 1], [74, 0.5], [72, 0.5],
      [71, 1], [72, 0.5], [74, 0.5], [76, 1], [72, 1],
      [69, 1], [71, 0.5], [72, 0.5], [74, 1], [71, 1],
      [72, 1], [69, 1], [68, 1.5], [0, 0.5],
      [76, 1], [77, 0.5], [79, 0.5], [81, 1], [79, 0.5], [77, 0.5],
      [76, 1], [74, 0.5], [72, 0.5], [74, 1], [71, 1],
      [72, 0.5], [74, 0.5], [76, 1], [74, 0.5], [72, 0.5], [71, 1],
      [69, 1], [72, 1], [69, 1.5], [0, 0.5],
    ],
    bass: [
      [45, 1], [52, 1], [45, 1], [52, 1],
      [44, 1], [52, 1], [45, 1], [52, 1],
      [45, 1], [50, 1], [47, 1], [55, 1],
      [48, 1], [45, 1], [40, 1.5], [0, 0.5],
      [48, 1], [55, 1], [45, 1], [53, 1],
      [48, 1], [55, 1], [43, 1], [55, 1],
      [45, 1], [52, 1], [44, 1], [52, 1],
      [45, 1], [52, 1], [45, 1.5], [0, 0.5],
    ],
  },

  // Classic Game Boy Tetris Theme C (J.S. Bach — French Suite No. 3 Minuet in B minor)
  theme_c: {
    bpm: 132,
    lead: [
      [71, 1], [74, 0.5], [73, 0.5], [71, 0.5], [73, 0.5],
      [74, 1], [66, 1], [74, 1],
      [73, 1], [71, 0.5], [69, 0.5], [67, 0.5], [66, 0.5],
      [67, 1], [64, 1], [67, 1],
      [66, 0.5], [67, 0.5], [69, 1], [67, 0.5], [66, 0.5],
      [64, 0.5], [66, 0.5], [67, 1], [66, 0.5], [64, 0.5],
      [62, 0.5], [64, 0.5], [66, 0.5], [67, 0.5], [69, 0.5], [71, 0.5],
      [73, 2], [0, 1],
    ],
    bass: [
      [47, 1], [59, 1], [54, 1],
      [47, 1], [54, 1], [59, 1],
      [52, 1], [55, 1], [52, 1],
      [45, 1], [52, 1], [57, 1],
      [50, 1], [54, 1], [57, 1],
      [43, 1], [50, 1], [55, 1],
      [42, 1], [47, 1], [52, 1],
      [42, 2], [0, 1],
    ],
  },
};

const TRACK_STORAGE_KEY = 'kadr_tetris_track_v1';

export function loadSavedTetrisTrack(): TetrisTrackId {
  if (typeof window === 'undefined') return 'theme_a';
  try {
    const raw = window.localStorage.getItem(TRACK_STORAGE_KEY);
    if (raw === 'theme_a' || raw === 'theme_b' || raw === 'theme_c' || raw === 'off') {
      return raw;
    }
  } catch {
    // Ignore storage failures
  }
  return 'theme_a';
}

export function saveTetrisTrack(track: TetrisTrackId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRACK_STORAGE_KEY, track);
  } catch {
    // Ignore storage failures
  }
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class TetrisChiptunePlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private activeOscs = new Set<OscillatorNode>();
  private playing = false;
  private trackId: Exclude<TetrisTrackId, 'off'> = 'theme_a';
  private leadIndex = 0;
  private bassIndex = 0;
  private nextLeadTime = 0;
  private nextBassTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getVolumeScale(): number {
    const { soundEnabled, soundVolume } = getFeedbackPreferences();
    if (!soundEnabled || soundVolume <= 0) return 0;
    return Math.max(0.015, Math.min(0.16, (soundVolume / 100) * 0.13));
  }

  public start(track: TetrisTrackId): void {
    this.stop();
    if (track === 'off') return;
    const { soundEnabled, soundVolume } = getFeedbackPreferences();
    if (!soundEnabled || soundVolume <= 0) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.trackId = track;
    this.playing = true;
    this.leadIndex = 0;
    this.bassIndex = 0;
    const startAt = ctx.currentTime + 0.05;
    this.nextLeadTime = startAt;
    this.nextBassTime = startAt;

    this.scheduleLoop();
    this.timerId = window.setInterval(() => this.scheduleLoop(), 60);
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeOscs.clear();
  }

  public destroy(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }

  private scheduleNote(
    midi: number,
    startTime: number,
    durationSec: number,
    wave: OscillatorType,
    peakGain: number,
  ): void {
    if (!this.ctx || !this.masterGain || midi <= 0) return;
    const scale = this.getVolumeScale();
    if (scale <= 0) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(midiToFreq(midi), startTime);

      const peak = peakGain * scale;
      const playDur = Math.max(0.03, durationSec * 0.88);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.01);
      gain.gain.setValueAtTime(peak * 0.78, startTime + playDur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + playDur);

      osc.connect(gain);
      gain.connect(this.masterGain);
      this.activeOscs.add(osc);
      osc.onended = () => {
        this.activeOscs.delete(osc);
      };
      osc.start(startTime);
      osc.stop(startTime + playDur + 0.02);
    } catch {
      // Ignore Web Audio scheduling failures
    }
  }

  private scheduleLoop(): void {
    if (!this.playing || !this.ctx) return;
    const data = TRACK_DATA[this.trackId];
    const secPerBeat = 60 / data.bpm;
    const horizon = this.ctx.currentTime + 0.25;

    while (this.nextLeadTime < horizon) {
      const [midi, beats] = data.lead[this.leadIndex];
      const dur = beats * secPerBeat;
      this.scheduleNote(midi, this.nextLeadTime, dur, 'square', 0.55);
      this.nextLeadTime += dur;
      this.leadIndex = (this.leadIndex + 1) % data.lead.length;
    }

    while (this.nextBassTime < horizon) {
      const [midi, beats] = data.bass[this.bassIndex];
      const dur = beats * secPerBeat;
      this.scheduleNote(midi, this.nextBassTime, dur, 'triangle', 0.75);
      this.nextBassTime += dur;
      this.bassIndex = (this.bassIndex + 1) % data.bass.length;
    }
  }
}

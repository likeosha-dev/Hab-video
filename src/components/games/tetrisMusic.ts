import { useSyncExternalStore } from 'react';
import { getFeedbackPreferences } from '../../utils/feedback';

export type SynthTrackId = 'theme_a' | 'theme_b' | 'theme_c';

export type AudioTrackId =
  | 'revenga'
  | 'question'
  | 'radio_video'
  | 'toxicity'
  | 'innervision'
  | 'faint'
  | 'american_idiot'
  | 'whatsername'
  | 'blow_out'
  | 'chop_suey'
  | 'symphony_of_destruction'
  | 'dig';

export type TetrisTrackId = SynthTrackId | AudioTrackId | 'off';

export interface TetrisTrackMeta {
  id: TetrisTrackId;
  label: string;
  shortLabel: string;
  group: 'classic' | 'covers' | 'none';
  audioUrl?: string;
}

export const TETRIS_TRACKS: TetrisTrackMeta[] = [
  { id: 'theme_a', label: 'Тема A (Коробейники)', shortLabel: 'Коробейники', group: 'classic' },
  { id: 'theme_b', label: 'Тема B (Аркада)', shortLabel: 'Тема B', group: 'classic' },
  { id: 'theme_c', label: 'Тема C (Бах)', shortLabel: 'Тема C (Бах)', group: 'classic' },
  {
    id: 'revenga',
    label: 'SOAD — Revenga (8-bit)',
    shortLabel: 'Revenga',
    group: 'covers',
    audioUrl: '/audio/tetris-revenga.mp3',
  },
  {
    id: 'question',
    label: 'SOAD — Question! (8-bit)',
    shortLabel: 'Question!',
    group: 'covers',
    audioUrl: '/audio/tetris-question.mp3',
  },
  {
    id: 'radio_video',
    label: 'SOAD — Radio/Video (8-bit)',
    shortLabel: 'Radio/Video',
    group: 'covers',
    audioUrl: '/audio/tetris-radio-video.mp3',
  },
  {
    id: 'toxicity',
    label: 'SOAD — Toxicity (8-bit)',
    shortLabel: 'Toxicity',
    group: 'covers',
    audioUrl: '/audio/tetris-toxicity.mp3',
  },
  {
    id: 'innervision',
    label: 'SOAD — Innervision (8-bit)',
    shortLabel: 'Innervision',
    group: 'covers',
    audioUrl: '/audio/tetris-innervision.mp3',
  },
  {
    id: 'faint',
    label: 'Linkin Park — Faint (8-bit)',
    shortLabel: 'Faint',
    group: 'covers',
    audioUrl: '/audio/tetris-faint.mp3',
  },
  {
    id: 'american_idiot',
    label: 'Green Day — American Idiot (8-bit)',
    shortLabel: 'American Idiot',
    group: 'covers',
    audioUrl: '/audio/tetris-american-idiot.mp3',
  },
  {
    id: 'whatsername',
    label: 'Green Day — Whatsername (8-bit)',
    shortLabel: 'Whatsername',
    group: 'covers',
    audioUrl: '/audio/tetris-whatsername.mp3',
  },
  {
    id: 'blow_out',
    label: 'Radiohead — Blow Out (8-bit)',
    shortLabel: 'Blow Out',
    group: 'covers',
    audioUrl: '/audio/tetris-blow-out.mp3',
  },
  {
    id: 'chop_suey',
    label: 'SOAD — Chop Suey! (8-bit)',
    shortLabel: 'Chop Suey!',
    group: 'covers',
    audioUrl: '/audio/tetris-chop-suey.mp3',
  },
  {
    id: 'symphony_of_destruction',
    label: 'Megadeth — Symphony of Destruction (8-bit)',
    shortLabel: 'Symphony of Destruction',
    group: 'covers',
    audioUrl: '/audio/tetris-symphony-of-destruction.mp3',
  },
  {
    id: 'dig',
    label: 'Mudvayne — Dig (8-bit)',
    shortLabel: 'Dig',
    group: 'covers',
    audioUrl: '/audio/tetris-dig.mp3',
  },
  { id: 'off', label: 'Без музыки', shortLabel: 'Выкл', group: 'none' },
];

const TRACK_BY_ID = new Map<TetrisTrackId, TetrisTrackMeta>(
  TETRIS_TRACKS.map((track) => [track.id, track]),
);

export function getTetrisTrackMeta(id: TetrisTrackId): TetrisTrackMeta {
  return TRACK_BY_ID.get(id) ?? TETRIS_TRACKS[0];
}

export interface VinylTheme {
  labelBg: string;
  labelAccent: string;
  labelText: string;
  subText: string;
  edition: string;
}

export const VINYL_THEMES: Record<TetrisTrackId, VinylTheme> = {
  theme_a: {
    labelBg: 'radial-gradient(circle at 35% 30%, #dc2626 0%, #991b1b 65%, #450a0a 100%)',
    labelAccent: '#fbbf24',
    labelText: '#fef2f2',
    subText: 'TETRIS CLASSIC',
    edition: '33 RPM · A',
  },
  theme_b: {
    labelBg: 'radial-gradient(circle at 35% 30%, #2563eb 0%, #1e40af 65%, #172554 100%)',
    labelAccent: '#93c5fd',
    labelText: '#eff6ff',
    subText: 'ARCADE EDITION',
    edition: '33 RPM · B',
  },
  theme_c: {
    labelBg: 'radial-gradient(circle at 35% 30%, #f59e0b 0%, #b45309 68%, #451a03 100%)',
    labelAccent: '#fde68a',
    labelText: '#fffbeb',
    subText: 'CLASSIC 8-BIT',
    edition: '33 RPM · C',
  },
  revenga: {
    labelBg: 'radial-gradient(circle at 35% 30%, #e11d48 0%, #881337 68%, #2e0615 100%)',
    labelAccent: '#fda4af',
    labelText: '#fff1f2',
    subText: 'SOAD · 8-BIT',
    edition: 'LP · SIDE A',
  },
  question: {
    labelBg: 'radial-gradient(circle at 35% 30%, #9333ea 0%, #581c87 68%, #2e1065 100%)',
    labelAccent: '#d8b4fe',
    labelText: '#faf5ff',
    subText: 'SOAD · 8-BIT',
    edition: 'LP · SIDE A',
  },
  radio_video: {
    labelBg: 'radial-gradient(circle at 35% 30%, #0ea5e9 0%, #0369a1 68%, #082f49 100%)',
    labelAccent: '#bae6fd',
    labelText: '#f0f9ff',
    subText: 'SOAD · 8-BIT',
    edition: 'LP · SIDE B',
  },
  toxicity: {
    labelBg: 'radial-gradient(circle at 35% 30%, #10b981 0%, #065f46 68%, #022c22 100%)',
    labelAccent: '#a7f3d0',
    labelText: '#ecfdf5',
    subText: 'SOAD · 8-BIT',
    edition: 'LP · PRESS',
  },
  innervision: {
    labelBg: 'radial-gradient(circle at 35% 30%, #6366f1 0%, #3730a3 68%, #1e1b4b 100%)',
    labelAccent: '#c7d2fe',
    labelText: '#eef2ff',
    subText: 'SOAD · 8-BIT',
    edition: 'LP · 33 RPM',
  },
  faint: {
    labelBg: 'radial-gradient(circle at 35% 30%, #06b6d4 0%, #0e7490 68%, #083344 100%)',
    labelAccent: '#a5f3fc',
    labelText: '#ecfeff',
    subText: 'LINKIN PARK',
    edition: '8-BIT MIX',
  },
  american_idiot: {
    labelBg: 'radial-gradient(circle at 35% 30%, #ef4444 0%, #991b1b 68%, #1f2937 100%)',
    labelAccent: '#fecaca',
    labelText: '#ffffff',
    subText: 'GREEN DAY',
    edition: '45 RPM',
  },
  whatsername: {
    labelBg: 'radial-gradient(circle at 35% 30%, #64748b 0%, #334155 68%, #0f172a 100%)',
    labelAccent: '#e2e8f0',
    labelText: '#f8fafc',
    subText: 'GREEN DAY',
    edition: '8-BIT LP',
  },
  blow_out: {
    labelBg: 'radial-gradient(circle at 35% 30%, #3b82f6 0%, #1d4ed8 68%, #0f172a 100%)',
    labelAccent: '#dbeafe',
    labelText: '#eff6ff',
    subText: 'RADIOHEAD',
    edition: '33 RPM',
  },
  chop_suey: {
    labelBg: 'radial-gradient(circle at 35% 30%, #f97316 0%, #c2410c 68%, #431407 100%)',
    labelAccent: '#fed7aa',
    labelText: '#fff7ed',
    subText: 'SOAD · 8-BIT',
    edition: 'HEAVY LP',
  },
  symphony_of_destruction: {
    labelBg: 'radial-gradient(circle at 35% 30%, #71717a 0%, #27272a 68%, #09090b 100%)',
    labelAccent: '#fbbf24',
    labelText: '#fafafa',
    subText: 'MEGADETH',
    edition: 'METAL 8B',
  },
  dig: {
    labelBg: 'radial-gradient(circle at 35% 30%, #14b8a6 0%, #115e59 68%, #042f2e 100%)',
    labelAccent: '#99f6e4',
    labelText: '#f0fdfa',
    subText: 'MUDVAYNE',
    edition: 'BASS 8B',
  },
  off: {
    labelBg: 'radial-gradient(circle at 35% 30%, #334155 0%, #1e293b 70%, #0f172a 100%)',
    labelAccent: '#94a3b8',
    labelText: '#cbd5e1',
    subText: 'NO DISC',
    edition: 'IDLE',
  },
};

const VALID_TRACK_IDS = new Set<string>(TETRIS_TRACKS.map((t) => t.id));

type NoteEvent = readonly [midi: number, beats: number];

// 0 = rest; MIDI note numbers (69 = A4 = 440Hz)
const TRACK_DATA: Record<
  SynthTrackId,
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
const VOLUME_STORAGE_KEY = 'kadr_tetris_volume_v1';
const DEFAULT_MUSIC_VOLUME = 65;

export function loadSavedTetrisTrack(): TetrisTrackId {
  if (typeof window === 'undefined') return 'theme_a';
  try {
    const raw = window.localStorage.getItem(TRACK_STORAGE_KEY);
    if (raw && VALID_TRACK_IDS.has(raw)) {
      return raw as TetrisTrackId;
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

export function loadSavedTetrisVolume(): number {
  if (typeof window === 'undefined') return DEFAULT_MUSIC_VOLUME;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return Math.max(0, Math.min(100, Math.round(parsed)));
      }
    }
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_MUSIC_VOLUME;
}

export function saveTetrisVolume(volume: number): void {
  if (typeof window === 'undefined') return;
  const clamped = Math.max(0, Math.min(100, Math.round(volume)));
  try {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
  } catch {
    // Ignore storage failures
  }
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface AudioEnergySample {
  energy: number; // 0..1 crisp overall rhythmic brightness drive
  bass: number; // 0..1 punchy kick/bass hit pulse
  mid: number; // 0..1 midrange melody / guitar / synth / vocal body
  high: number; // 0..1 crisp hi-hats / cymbals / 8-bit high transients
  drum: number; // 0..1 sharp multi-band drum transient (kick + snare + hats)
  surge: number; // 0..1 "шквал" intensity spike above moving baseline
  mood: number; // 0..1 responsive sustained intensity ("wall of sound")
  active: boolean; // whether music is actively playing aloud
}

export class TetrisChiptunePlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private pshhFilter: BiquadFilterNode | null = null;
  private pshhAnalyser: AnalyserNode | null = null;
  private pshhSilentGain: GainNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private floatFreqData: Float32Array<ArrayBuffer> | null = null;
  private timeData: Float32Array<ArrayBuffer> | null = null;
  private pshhTimeData: Float32Array<ArrayBuffer> | null = null;
  private timerId: number | null = null;
  private audioSyncTimerId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private activeOscs = new Set<OscillatorNode>();
  private playing = false;
  private trackId: SynthTrackId = 'theme_a';
  private lastSynthTrackId: SynthTrackId | null = null;
  private leadIndex = 0;
  private bassIndex = 0;
  private leadLoops = 0;
  private endedFired = false;
  private nextLeadTime = 0;
  private nextBassTime = 0;
  private musicVolume = loadSavedTetrisVolume();
  private onTrackEnded: (() => void) | null = null;
  private neonKickAvg = 40;
  private neonPrevBass = 0;
  private neonPshhAvg = 1.6;
  private neonPrevPshh = 0;
  private neonDrumCooldownSec = 0;
  private neonDriveFast = 0;
  private neonEnergy = 0;
  private neonBass = 0;
  private neonMid = 0;
  private neonHigh = 0;
  private neonDrum = 0;
  private neonSurge = 0;
  private neonMood = 0;

  public setOnTrackEnded(cb: (() => void) | null): void {
    this.onTrackEnded = cb;
  }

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
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.15;
        this.floatFreqData = new Float32Array(this.analyser.frequencyBinCount) as Float32Array<ArrayBuffer>;
        this.timeData = new Float32Array(this.analyser.fftSize) as Float32Array<ArrayBuffer>;

        // Silent parallel high-pass side-chain to catch crisp 8-bit white-noise drums ("пшыки") instantly
        this.pshhFilter = this.ctx.createBiquadFilter();
        this.pshhFilter.type = 'highpass';
        this.pshhFilter.frequency.value = 4800;
        this.pshhFilter.Q.value = 0.7;
        this.pshhAnalyser = this.ctx.createAnalyser();
        this.pshhAnalyser.fftSize = 256;
        this.pshhAnalyser.smoothingTimeConstant = 0.05;
        this.pshhTimeData = new Float32Array(this.pshhAnalyser.fftSize) as Float32Array<ArrayBuffer>;
        // Zero-gain sink keeps the parallel branch actively pulled on Safari/iOS and Chromium
        this.pshhSilentGain = this.ctx.createGain();
        this.pshhSilentGain.gain.value = 0;

        this.masterGain.connect(this.analyser);
        this.masterGain.connect(this.pshhFilter);
        this.pshhFilter.connect(this.pshhAnalyser);
        this.pshhAnalyser.connect(this.pshhSilentGain);
        this.pshhSilentGain.connect(this.ctx.destination);
        this.analyser.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureAudioAnalyserConnected(audio: HTMLAudioElement): void {
    if (this.mediaSource) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.analyser) return;
    try {
      this.mediaSource = ctx.createMediaElementSource(audio);
      this.mediaSource.connect(this.analyser);
      if (this.pshhFilter) {
        this.mediaSource.connect(this.pshhFilter);
      }
    } catch {
      // If browser blocks media element graph capture, keep audio playing normally
      this.mediaSource = null;
    }
  }

  private ensureAudioElement(url: string): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const audio = new Audio();
      audio.loop = false;
      audio.preload = 'auto';
      audio.addEventListener('ended', () => {
        if (this.endedFired) return;
        this.endedFired = true;
        this.clearAudioSyncTimer();
        this.onTrackEnded?.();
      });
      this.audioEl = audio;
    }
    if (this.currentAudioUrl !== url) {
      this.audioEl.pause();
      this.audioEl.src = url;
      this.currentAudioUrl = url;
      this.endedFired = false;
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }
    return this.audioEl;
  }

  private isAudioAllowed(): boolean {
    const { soundEnabled } = getFeedbackPreferences();
    return soundEnabled && this.musicVolume > 0;
  }

  private getVolumeScale(): number {
    if (!this.isAudioAllowed()) return 0;
    return Math.max(0.005, Math.min(0.18, (this.musicVolume / 100) * 0.16));
  }

  private getAudioVolume(): number {
    if (!this.isAudioAllowed()) return 0;
    return Math.max(0, Math.min(1, (this.musicVolume / 100) * 0.9));
  }

  private syncAudioVolume(): void {
    const audio = this.audioEl;
    if (!audio) return;
    const vol = this.getAudioVolume();
    audio.volume = vol;
    audio.muted = vol <= 0;
  }

  public isPlaying(): boolean {
    if (this.playing) return true;
    return Boolean(this.audioEl && !this.audioEl.paused);
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(100, Math.round(volume)));
    this.syncAudioVolume();
  }

  private stopSynth(): void {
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

  private clearAudioSyncTimer(): void {
    if (this.audioSyncTimerId !== null) {
      window.clearInterval(this.audioSyncTimerId);
      this.audioSyncTimerId = null;
    }
  }

  public start(track: TetrisTrackId, options?: { restart?: boolean }): void {
    const meta = TRACK_BY_ID.get(track);
    if (!options?.restart && track !== 'off' && this.isPlaying()) {
      if (meta?.audioUrl && this.currentAudioUrl === meta.audioUrl) {
        this.syncAudioVolume();
        return;
      }
      if (!meta?.audioUrl && this.lastSynthTrackId === track && this.playing) {
        return;
      }
    }

    this.stopSynth();
    this.clearAudioSyncTimer();
    this.endedFired = false;
    if (options?.restart) {
      this.neonKickAvg = 40;
      this.neonPrevBass = 0;
      this.neonPshhAvg = 1.6;
      this.neonPrevPshh = 0;
      this.neonDrumCooldownSec = 0;
      this.neonDriveFast = 0;
      this.neonMid = 0;
      this.neonHigh = 0;
      this.neonDrum = 0;
      this.neonMood = 0;
    }

    if (track === 'off') {
      this.audioEl?.pause();
      return;
    }
    if (meta?.audioUrl) {
      const audio = this.ensureAudioElement(meta.audioUrl);
      if (!audio) return;
      if (options?.restart) {
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
      this.syncAudioVolume();
      if (this.isAudioAllowed()) {
        this.ensureAudioAnalyserConnected(audio);
        if (this.ctx?.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        if (audio.paused) {
          void audio.play().catch(() => {});
        }
      } else {
        audio.pause();
      }
      this.audioSyncTimerId = window.setInterval(() => this.syncAudioVolume(), 400);
      return;
    }

    if (!this.isAudioAllowed()) {
      this.audioEl?.pause();
      return;
    }

    // Switching to a synthesized chiptune track pauses and rewinds any MP3 track
    if (this.audioEl) {
      this.audioEl.pause();
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const synthId = track as SynthTrackId;
    const isSameTrack = this.lastSynthTrackId === synthId && !options?.restart;
    this.trackId = synthId;
    this.lastSynthTrackId = synthId;
    this.playing = true;
    if (!isSameTrack) {
      this.leadIndex = 0;
      this.bassIndex = 0;
      this.leadLoops = 0;
    }
    const startAt = ctx.currentTime + 0.05;
    this.nextLeadTime = startAt;
    this.nextBassTime = startAt;

    this.scheduleLoop();
    this.timerId = window.setInterval(() => this.scheduleLoop(), 60);
  }

  public stop(): void {
    this.stopSynth();
    this.clearAudioSyncTimer();
    this.audioEl?.pause();
  }

  public resetAudio(): void {
    this.leadIndex = 0;
    this.bassIndex = 0;
    this.leadLoops = 0;
    this.endedFired = false;
    if (!this.audioEl) return;
    try {
      this.audioEl.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }
  }

  public sampleAudioEnergy(dtSec = 1 / 60): AudioEnergySample {
    const dt = Math.min(0.05, Math.max(0.004, dtSec));
    const lerpRate = (tauSec: number) => 1 - Math.exp(-dt / tauSec);

    const active = this.isPlaying() && this.isAudioAllowed();
    if (!active) {
      const decayFast = Math.exp(-dt / 0.16);
      const decayDrum = Math.exp(-dt / 0.09);
      const decaySlow = Math.exp(-dt / 0.5);
      this.neonEnergy *= decayFast;
      this.neonBass *= decayFast;
      this.neonMid *= decayFast;
      this.neonHigh *= decayDrum;
      this.neonDrum *= decayDrum;
      this.neonSurge *= decayFast;
      this.neonDriveFast *= decaySlow;
      this.neonMood *= decaySlow;
      this.neonPrevBass = 0;
      this.neonPrevPshh = 0;
      this.neonDrumCooldownSec = 0;
      return {
        energy: this.neonEnergy,
        bass: this.neonBass,
        mid: this.neonMid,
        high: this.neonHigh,
        drum: this.neonDrum,
        surge: this.neonSurge,
        mood: this.neonMood,
        active: false,
      };
    }

    let rmsLin = 0;
    let bassLin = 0;
    let midLin = 0;
    let pshhLin = 0;
    let gotAudio = false;

    if (this.analyser && this.floatFreqData && this.timeData && this.ctx?.state === 'running') {
      try {
        // 1) True linear RMS loudness from time-domain waveform (zero dB compression, zero clipping!)
        this.analyser.getFloatTimeDomainData(this.timeData);
        let sumSq = 0;
        const tLen = this.timeData.length;
        for (let i = 0; i < tLen; i++) {
          const v = this.timeData[i];
          sumSq += v * v;
        }
        const rawRms = Math.sqrt(sumSq / tLen);

        // 2) Unclipped linear FFT magnitudes via getFloatFrequencyData (unaffected by minDecibels/maxDecibels)
        this.analyser.getFloatFrequencyData(this.floatFreqData);
        const fLen = this.floatFreqData.length;
        const toLin = (db: number) => (Number.isFinite(db) && db > -110 ? Math.pow(10, db / 20) : 0);

        // Bass / kick band: bins 1..4 (~86..430Hz)
        let bassSq = 0;
        const bEnd = Math.min(5, fLen);
        for (let i = 1; i < bEnd; i++) {
          const m = toLin(this.floatFreqData[i]);
          bassSq += m * m;
        }
        const rawBass = bEnd > 1 ? Math.sqrt(bassSq / (bEnd - 1)) : 0;

        // Mid / multi-instrument richness band: bins 5..27 (~430..2410Hz)
        let midSq = 0;
        const mStart = Math.min(5, fLen);
        const mEnd = Math.min(28, fLen);
        for (let i = mStart; i < mEnd; i++) {
          const m = toLin(this.floatFreqData[i]);
          midSq += m * m;
        }
        const rawMid = mEnd > mStart ? Math.sqrt(midSq / (mEnd - mStart)) : 0;

        // 3) Instant 4.8kHz+ high-pass side-chain RMS for 8-bit white-noise drums ("пшыки")
        let rawPshh = 0;
        if (this.pshhAnalyser && this.pshhTimeData) {
          this.pshhAnalyser.getFloatTimeDomainData(this.pshhTimeData);
          let pSq = 0;
          const pLen = this.pshhTimeData.length;
          for (let i = 0; i < pLen; i++) {
            const v = this.pshhTimeData[i];
            pSq += v * v;
          }
          rawPshh = Math.sqrt(pSq / pLen);
        }

        // Normalize for slider volume so reactivity matches real loudness at quiet OR loud volume
        const isMp3 = Boolean(this.audioEl && !this.audioEl.paused);
        const volNorm = isMp3
          ? Math.max(0.18, this.audioEl?.volume ?? 0.9)
          : Math.max(0.02, this.getVolumeScale() * 3.8);

        rmsLin = (rawRms / volNorm) * 100; // Matches measured scale: ~5 quiet, ~12 verse, ~19-26 heavy chorus
        bassLin = (rawBass / volNorm) * 1000; // ~2-26 quiet, ~35-58 verse, ~65-170 heavy/kick
        midLin = (rawMid / volNorm) * 1000; // ~4-10 quiet, ~10-13 verse, ~15-22 full wall of sound
        pshhLin = (rawPshh / volNorm) * 100; // Instant 4.8kHz+ noise energy ("пшыки")

        gotAudio = rmsLin > 0.25;
      } catch {
        gotAudio = false;
      }
    }

    if (gotAudio) {
      // --- 1. Sustained multi-instrument power ("шквал" & Drive color: Blue -> Orange -> Red) ---
      // Calibrated to exact Web Audio Blackman-windowed FFT + time-domain RMS measurements across MP3 tracks.
      // Never uses a rising floor that would cancel out long choruses after 3 seconds!
      const powerScore = Math.max(0, Math.min(1, (rmsLin - 8.0) / 10.5)); // <=8 quiet/blue, 13.2 mid, >=18.5 full
      const richnessScore = Math.max(0, Math.min(1, (midLin - 3.6) / 3.4)); // <=3.6 sparse intro, >=7.0 dense wall of sound
      const bassDrive = Math.max(0, Math.min(1, (bassLin - 11.0) / 15.0)); // <=11 light, >=26 heavy low-end
      const rawHeavy = Math.max(0, Math.min(1, powerScore * 0.45 + richnessScore * 0.4 + bassDrive * 0.15));

      const driveTau = rawHeavy > this.neonDriveFast ? 0.14 : 0.28;
      this.neonDriveFast += (rawHeavy - this.neonDriveFast) * lerpRate(driveTau);
      this.neonMood = Math.max(0, Math.min(1, this.neonDriveFast));

      // --- 2. Crisp 8-bit "пшык" noise drum + kick transient detector (with short cooldown) ---
      this.neonDrumCooldownSec = Math.max(0, this.neonDrumCooldownSec - dt);
      const pshhTau = pshhLin < this.neonPshhAvg ? 0.08 : 0.22;
      this.neonPshhAvg += (pshhLin - this.neonPshhAvg) * lerpRate(pshhTau);
      const kickTau = bassLin < this.neonKickAvg ? 0.09 : 0.24;
      this.neonKickAvg += (bassLin - this.neonKickAvg) * lerpRate(kickTau);

      const pshhJump = Math.max(
        0,
        (pshhLin - this.neonPshhAvg * 1.12) / Math.max(0.55, this.neonPshhAvg * 0.52),
      );
      const pshhFlux = Math.max(
        0,
        (pshhLin - this.neonPrevPshh) / Math.max(0.75, this.neonPrevPshh * 0.42),
      );
      const kickJump = Math.max(
        0,
        (bassLin - this.neonKickAvg * 1.18) / Math.max(12, this.neonKickAvg * 0.55),
      );
      const kickFlux = Math.max(
        0,
        (bassLin - this.neonPrevBass) / Math.max(16, this.neonPrevBass * 0.5),
      );
      this.neonPrevPshh = pshhLin;
      this.neonPrevBass = bassLin;

      const drumCandidate = Math.max(
        0,
        Math.min(1, Math.max(pshhJump * 0.95, pshhFlux * 0.85, kickJump * 0.9, kickFlux * 0.8)),
      );
      if (drumCandidate > 0.32 && (this.neonDrumCooldownSec <= 0 || drumCandidate > this.neonDrum + 0.25)) {
        this.neonDrum = Math.max(this.neonDrum, drumCandidate);
        this.neonDrumCooldownSec = 0.09; // ~90ms hold-off prevents double-trigger blur on fast hits
      } else {
        this.neonDrum *= Math.exp(-dt / 0.095);
      }

      // --- 3. Bass, mid, high & sustained surge (holds bright for the ENTIRE duration of a heavy section!) ---
      const bassRaw = Math.max(0, Math.min(1, (bassLin - 6) / 26 + kickJump * 0.55));
      const midRaw = Math.max(0, Math.min(1, (midLin - 2.0) / 7.2));
      const highRaw = Math.max(0, Math.min(1, pshhJump * 0.72 + Math.min(1, pshhLin / 6.5) * 0.45));
      const energyRaw = Math.max(0, Math.min(1, this.neonMood * 0.62 + bassRaw * 0.38));
      const surgeRaw = Math.max(0, Math.min(1, this.neonMood * 0.95 + Math.max(0, rawHeavy - this.neonMood) * 0.35));

      this.neonBass += (bassRaw - this.neonBass) * (bassRaw > this.neonBass ? lerpRate(0.018) : lerpRate(0.12));
      this.neonMid += (midRaw - this.neonMid) * (midRaw > this.neonMid ? lerpRate(0.024) : lerpRate(0.11));
      this.neonHigh += (highRaw - this.neonHigh) * (highRaw > this.neonHigh ? lerpRate(0.012) : lerpRate(0.075));
      this.neonEnergy += (energyRaw - this.neonEnergy) * (energyRaw > this.neonEnergy ? lerpRate(0.03) : lerpRate(0.16));
      this.neonSurge += (surgeRaw - this.neonSurge) * (surgeRaw > this.neonSurge ? lerpRate(0.09) : lerpRate(0.26));
    } else {
      // Punchy fallback beat pulse when browser blocks spectrum capture; keep Drive cool blue instead of fake red
      const t = performance.now() / 1000;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.15), 3.6);
      const offBeat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 4.3 + 0.8), 4.0) * 0.45;
      const wave = 0.5 + 0.5 * Math.sin(t * 0.42);
      const targetEnergy = Math.min(1, 0.1 + beat * 0.62 + offBeat * 0.32 + wave * 0.2);
      const targetSurge = Math.max(0, wave - 0.5) * 1.0;
      const targetDrum = Math.min(1, Math.pow(beat, 1.5) * 0.95 + offBeat * 0.65);
      const targetMid = Math.min(1, 0.22 + offBeat * 0.85 + wave * 0.3);
      const targetHigh = Math.min(1, offBeat * 1.15 + Math.pow(beat, 2) * 0.45);
      this.neonBass += (Math.min(1, beat + offBeat * 0.5) - this.neonBass) * lerpRate(0.045);
      this.neonMid += (targetMid - this.neonMid) * lerpRate(0.04);
      this.neonHigh += (targetHigh - this.neonHigh) * lerpRate(0.025);
      this.neonDrum += (targetDrum - this.neonDrum) * lerpRate(0.025);
      this.neonEnergy += (targetEnergy - this.neonEnergy) * lerpRate(0.07);
      this.neonSurge += (targetSurge - this.neonSurge) * lerpRate(0.18);
      this.neonMood += (0.14 - this.neonMood) * lerpRate(0.6);
    }

    return {
      energy: this.neonEnergy,
      bass: this.neonBass,
      mid: this.neonMid,
      high: this.neonHigh,
      drum: this.neonDrum,
      surge: this.neonSurge,
      mood: this.neonMood,
      active: true,
    };
  }

  public destroy(): void {
    this.stop();
    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.mediaSource = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.analyser = null;
    }
    if (this.pshhAnalyser) {
      try {
        this.pshhAnalyser.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.pshhAnalyser = null;
    }
    if (this.pshhFilter) {
      try {
        this.pshhFilter.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.pshhFilter = null;
    }
    if (this.pshhSilentGain) {
      try {
        this.pshhSilentGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.pshhSilentGain = null;
    }
    this.floatFreqData = null;
    this.timeData = null;
    this.pshhTimeData = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
      this.audioEl = null;
      this.currentAudioUrl = null;
    }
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
    if (!this.playing || !this.ctx || this.endedFired) return;
    const data = TRACK_DATA[this.trackId];
    const secPerBeat = 60 / data.bpm;
    const horizon = this.ctx.currentTime + 0.25;
    const maxLoops = this.trackId === 'theme_c' ? 3 : 2;

    while (this.nextLeadTime < horizon) {
      const [midi, beats] = data.lead[this.leadIndex];
      const dur = beats * secPerBeat;
      this.scheduleNote(midi, this.nextLeadTime, dur, 'square', 0.55);
      this.nextLeadTime += dur;
      this.leadIndex += 1;
      if (this.leadIndex >= data.lead.length) {
        this.leadIndex = 0;
        this.leadLoops += 1;
        if (this.leadLoops >= maxLoops && !this.endedFired) {
          this.endedFired = true;
          const remainingMs = Math.max(0, (this.nextLeadTime - this.ctx.currentTime) * 1000);
          window.setTimeout(() => {
            if (this.endedFired && this.playing) {
              this.onTrackEnded?.();
            }
          }, remainingMs);
          return;
        }
      }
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

/* ---------- Persistent App-Wide Music Store (continues playing when exiting listening mode) ---------- */

export interface TetrisMusicState {
  trackId: TetrisTrackId;
  musicVolume: number;
  musicPaused: boolean;
  speakersMode: boolean;
  tetrisMounted: boolean;
  tetrisPlaying: boolean;
  isPlayingNow: boolean;
}

const initialVol = loadSavedTetrisVolume();
let lastNonZeroVolume = initialVol > 0 ? initialVol : 65;

let musicState: TetrisMusicState = {
  trackId: loadSavedTetrisTrack(),
  musicVolume: initialVol,
  musicPaused: false,
  speakersMode: false,
  tetrisMounted: false,
  tetrisPlaying: false,
  isPlayingNow: false,
};

let sharedPlayer: TetrisChiptunePlayer | null = null;
const musicListeners = new Set<() => void>();

function computePlayingNow(st: TetrisMusicState): boolean {
  return (
    st.trackId !== 'off' &&
    !st.musicPaused &&
    st.musicVolume > 0 &&
    (st.tetrisPlaying || st.speakersMode)
  );
}

function emitMusicState(): void {
  for (const listener of musicListeners) {
    listener();
  }
}

function updateMusicState(
  patch: Partial<Omit<TetrisMusicState, 'isPlayingNow'>>,
  options?: { restart?: boolean },
): void {
  const next: TetrisMusicState = {
    ...musicState,
    ...patch,
    isPlayingNow: false,
  };
  next.isPlayingNow = computePlayingNow(next);

  const trackChanged = next.trackId !== musicState.trackId;
  musicState = next;
  syncSharedPlayback({ restart: options?.restart ?? trackChanged });
  emitMusicState();
}

function syncSharedPlayback(options?: { restart?: boolean }): void {
  const player = getSharedTetrisPlayer();
  player.setMusicVolume(musicState.musicVolume);
  if (musicState.isPlayingNow) {
    player.start(musicState.trackId, { restart: options?.restart });
  } else {
    player.stop();
  }
}

export function getSharedTetrisPlayer(): TetrisChiptunePlayer {
  if (!sharedPlayer) {
    sharedPlayer = new TetrisChiptunePlayer();
    sharedPlayer.setMusicVolume(musicState.musicVolume);
    sharedPlayer.setOnTrackEnded(() => {
      if (!musicState.isPlayingNow) return;
      const playable = TETRIS_TRACKS.filter((t) => t.id !== 'off');
      if (playable.length === 0) return;
      const curIdx = playable.findIndex((t) => t.id === musicState.trackId);
      const nextTrack = playable[(curIdx + 1) % playable.length].id;
      saveTetrisTrack(nextTrack);
      updateMusicState({ trackId: nextTrack }, { restart: true });
    });
  }
  return sharedPlayer;
}

export function getTetrisMusicSnapshot(): TetrisMusicState {
  return musicState;
}

export function subscribeTetrisMusic(listener: () => void): () => void {
  musicListeners.add(listener);
  return () => {
    musicListeners.delete(listener);
  };
}

export function useTetrisMusicStore(): TetrisMusicState {
  return useSyncExternalStore(subscribeTetrisMusic, getTetrisMusicSnapshot, getTetrisMusicSnapshot);
}

export function selectTetrisMusicTrack(nextTrack: TetrisTrackId): void {
  saveTetrisTrack(nextTrack);
  updateMusicState(
    {
      trackId: nextTrack,
      musicPaused: nextTrack !== 'off' ? false : musicState.musicPaused,
    },
    { restart: true },
  );
}

export function stepTetrisMusicTrack(delta: -1 | 1): void {
  const playable = TETRIS_TRACKS.filter((t) => t.id !== 'off');
  if (playable.length === 0) return;
  const curIdx = playable.findIndex((t) => t.id === musicState.trackId);
  const nextIdx = curIdx === -1 ? 0 : (curIdx + delta + playable.length) % playable.length;
  selectTetrisMusicTrack(playable[nextIdx].id);
}

export function setTetrisMusicVolumeLevel(nextVol: number): void {
  const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
  if (clamped > 0) lastNonZeroVolume = clamped;
  saveTetrisVolume(clamped);
  updateMusicState({ musicVolume: clamped });
}

export function toggleTetrisMusicMute(): void {
  if (musicState.trackId === 'off') {
    saveTetrisTrack('theme_a');
    if (musicState.musicVolume === 0) {
      saveTetrisVolume(lastNonZeroVolume);
      updateMusicState(
        { trackId: 'theme_a', musicPaused: false, musicVolume: lastNonZeroVolume },
        { restart: true },
      );
    } else {
      updateMusicState({ trackId: 'theme_a', musicPaused: false }, { restart: true });
    }
    return;
  }
  if (musicState.musicVolume > 0) {
    lastNonZeroVolume = musicState.musicVolume;
    setTetrisMusicVolumeLevel(0);
  } else {
    setTetrisMusicVolumeLevel(lastNonZeroVolume || 65);
  }
}

export function toggleTetrisMusicPause(): void {
  if (musicState.trackId === 'off') {
    saveTetrisTrack('theme_a');
    const restoredVol = musicState.musicVolume === 0 ? lastNonZeroVolume || 65 : musicState.musicVolume;
    saveTetrisVolume(restoredVol);
    updateMusicState(
      { trackId: 'theme_a', musicPaused: false, musicVolume: restoredVol },
      { restart: true },
    );
    return;
  }
  if (musicState.musicPaused && musicState.musicVolume === 0) {
    const restoredVol = lastNonZeroVolume || 65;
    saveTetrisVolume(restoredVol);
    updateMusicState({ musicPaused: false, musicVolume: restoredVol });
    return;
  }
  updateMusicState({ musicPaused: !musicState.musicPaused });
}

export function setTetrisSpeakersMode(active: boolean): void {
  if (active) {
    const nextTrack = musicState.trackId === 'off' ? 'theme_a' : musicState.trackId;
    if (musicState.trackId === 'off') saveTetrisTrack('theme_a');
    const restoredVol = musicState.musicVolume === 0 ? lastNonZeroVolume || 65 : musicState.musicVolume;
    if (musicState.musicVolume === 0) saveTetrisVolume(restoredVol);
    updateMusicState(
      {
        speakersMode: true,
        trackId: nextTrack,
        musicPaused: false,
        musicVolume: restoredVol,
      },
      { restart: false },
    );
  } else {
    updateMusicState({ speakersMode: false }, { restart: false });
  }
}

export function stopBackgroundListening(): void {
  updateMusicState({ speakersMode: false, musicPaused: true }, { restart: false });
}

export function setTetrisLifecycle(patch: { mounted?: boolean; playing?: boolean }): void {
  const nextMounted = patch.mounted ?? musicState.tetrisMounted;
  const nextPlaying = patch.playing ?? musicState.tetrisPlaying;
  // If exiting Tetris while listening mode is ON and music is actively playing, keep it playing in background!
  // Otherwise, if paused/muted/off upon exit, clear speakersMode cleanly so nothing lingers silently.
  let nextSpeakersMode = musicState.speakersMode;
  if (!nextMounted && nextSpeakersMode) {
    const activeListening =
      musicState.trackId !== 'off' && !musicState.musicPaused && musicState.musicVolume > 0;
    if (!activeListening) {
      nextSpeakersMode = false;
    }
  }
  updateMusicState(
    {
      tetrisMounted: nextMounted,
      tetrisPlaying: nextPlaying,
      speakersMode: nextSpeakersMode,
    },
    { restart: false },
  );
}


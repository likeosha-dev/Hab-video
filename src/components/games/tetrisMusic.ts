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
  drum: number; // 0..1 sharp multi-band drum transient (kick + snare + hats)
  surge: number; // 0..1 "шквал" intensity spike above moving baseline
  mood: number; // 0..1 responsive sustained intensity ("wall of sound")
  active: boolean; // whether music is actively playing aloud
}

export class TetrisChiptunePlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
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
  private neonBassAvg = 0.22;
  private neonFullAvg = 0.22;
  private neonBassFloor = 0.08;
  private neonBassPeak = 0.45;
  private neonFullFloor = 0.08;
  private neonFullPeak = 0.45;
  private neonPrevBass = 0;
  private neonPrevFull = 0;
  private neonDriveFast = 0;
  private neonDriveLow = 0.18;
  private neonDriveHigh = 0.5;
  private neonKickAvg = 0.16;
  private neonSnareAvg = 0.12;
  private neonNoiseAvg = 0.05;
  private neonPrevNoise = 0;
  private neonEnergy = 0;
  private neonBass = 0;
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
        this.analyser.smoothingTimeConstant = 0.32;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
        this.masterGain.connect(this.analyser);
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
    this.stopSynth();
    this.clearAudioSyncTimer();
    this.endedFired = false;
    if (options?.restart) {
      this.neonBassFloor = 0.08;
      this.neonBassPeak = 0.45;
      this.neonFullFloor = 0.08;
      this.neonFullPeak = 0.45;
      this.neonDriveFast = 0;
      this.neonDriveLow = 0.18;
      this.neonDriveHigh = 0.5;
      this.neonNoiseAvg = 0.05;
      this.neonPrevNoise = 0;
      this.neonDrum = 0;
      this.neonMood = 0;
    }

    if (track === 'off') {
      this.audioEl?.pause();
      return;
    }

    const meta = TRACK_BY_ID.get(track);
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
      const decaySlow = Math.exp(-dt / 0.85);
      this.neonEnergy *= decayFast;
      this.neonBass *= decayFast;
      this.neonDrum *= decayDrum;
      this.neonSurge *= decayFast;
      this.neonMood *= decaySlow;
      this.neonPrevBass = 0;
      this.neonPrevFull = 0;
      this.neonPrevNoise = 0;
      return {
        energy: this.neonEnergy,
        bass: this.neonBass,
        drum: this.neonDrum,
        surge: this.neonSurge,
        mood: this.neonMood,
        active: false,
      };
    }

    let bassRaw = 0;
    let midRaw = 0;
    let highRaw = 0;
    let snareBandRaw = 0;
    let noiseBandRaw = 0;
    let densityRaw = 0;
    let gotSpectrum = false;

    if (this.analyser && this.freqData && this.ctx?.state === 'running') {
      try {
        this.analyser.getByteFrequencyData(this.freqData);
        const len = this.freqData.length;

        // With fftSize = 512 @ 44.1kHz (~86Hz/bin):
        // Bins 0..3 ≈ 0..344Hz (tight kick & bass punch)
        const bassBins = Math.min(4, len);
        let bassSum = 0;
        let bassWeight = 0;
        for (let i = 0; i < bassBins; i++) {
          const w = bassBins - i + 0.5;
          bassSum += this.freqData[i] * w;
          bassWeight += w;
        }
        bassRaw = bassWeight > 0 ? bassSum / (bassWeight * 255) : 0;

        // Bins 4..26 ≈ 344..2325Hz (snare snap, chiptune lead, rock guitars)
        const midStart = bassBins;
        const midEnd = Math.min(26, len);
        let midSum = 0;
        for (let i = midStart; i < midEnd; i++) {
          midSum += this.freqData[i];
        }
        midRaw = midEnd > midStart ? midSum / ((midEnd - midStart) * 255) : 0;

        // Bins 26..68 ≈ 2325..5940Hz (cymbals, sharp square harmonics)
        const highStart = midEnd;
        const highEnd = Math.min(68, len);
        let highSum = 0;
        for (let i = highStart; i < highEnd; i++) {
          highSum += this.freqData[i];
        }
        highRaw = highEnd > highStart ? highSum / ((highEnd - highStart) * 255) : 0;

        // Snare/clap crack band: bins 14..48 ≈ 1200..4130Hz
        const snareStart = Math.min(14, len);
        const snareEnd = Math.min(48, len);
        let snareSum = 0;
        for (let i = snareStart; i < snareEnd; i++) {
          snareSum += this.freqData[i];
        }
        snareBandRaw = snareEnd > snareStart ? snareSum / ((snareEnd - snareStart) * 255) : 0;

        // Upper broadband 8-bit noise drum ("пшык") band: bins 52..165 ≈ 4.5..14.2kHz
        const noiseStart = Math.min(52, len);
        const noiseEnd = Math.min(165, len);
        let noiseSum = 0;
        for (let i = noiseStart; i < noiseEnd; i++) {
          noiseSum += this.freqData[i];
        }
        noiseBandRaw = noiseEnd > noiseStart ? noiseSum / ((noiseEnd - noiseStart) * 255) : 0;

        gotSpectrum = bassRaw > 0.004 || midRaw > 0.004 || highRaw > 0.004 || noiseBandRaw > 0.004;
      } catch {
        gotSpectrum = false;
      }
    }

    if (gotSpectrum) {
      // Gently compensate for lower volume slider so reactivity stays crisp at quiet listening levels
      const isMp3 = Boolean(this.audioEl && !this.audioEl.paused);
      const gainComp = isMp3
        ? 1 / Math.max(0.28, this.audioEl?.volume ?? 0.9)
        : 1 / Math.max(0.32, (this.musicVolume / 100) * 1.25);
      const clampedComp = Math.min(2.6, gainComp);

      // Compute broadband spectral density (wall of sound) AND upper-spectrum noise spread (8-bit "пшык" drums)
      let noiseSpread = 0;
      if (this.freqData) {
        const len = this.freqData.length;
        const densEnd = Math.min(68, len);
        // Stricter threshold so soft melodies in calm verses don't look like a "wall of sound"
        const binThresh = Math.max(24, Math.round(84 / clampedComp));
        let activeBins = 0;
        for (let i = 2; i < densEnd; i++) {
          if (this.freqData[i] >= binThresh) activeBins += 1;
        }
        densityRaw = densEnd > 2 ? activeBins / (densEnd - 2) : 0;

        const nStart = Math.min(52, len);
        const nEnd = Math.min(165, len);
        const nThresh = Math.max(8, Math.round(24 / clampedComp));
        let nActive = 0;
        for (let i = nStart; i < nEnd; i++) {
          if (this.freqData[i] >= nThresh) nActive += 1;
        }
        noiseSpread = nEnd > nStart ? nActive / (nEnd - nStart) : 0;
      }

      const bNorm = Math.min(1, bassRaw * clampedComp);
      const mNorm = Math.min(1, midRaw * clampedComp * 1.28);
      const hNorm = Math.min(1, highRaw * clampedComp * 1.7);
      const fullNorm = bNorm * 0.42 + mNorm * 0.4 + hNorm * 0.18;

      // Keep floor envelopes anchored to GENUINE quiet levels so a long loud "шквал" never becomes the new "silence"
      const bassFloorRate = bNorm < this.neonBassFloor ? lerpRate(0.25) : lerpRate(32.0);
      const bassPeakRate = bNorm > this.neonBassPeak ? lerpRate(0.12) : lerpRate(12.0);
      this.neonBassFloor = Math.min(0.26, this.neonBassFloor + (bNorm - this.neonBassFloor) * bassFloorRate);
      this.neonBassPeak = Math.max(0.42, this.neonBassPeak + (bNorm - this.neonBassPeak) * bassPeakRate);

      const fullFloorRate = fullNorm < this.neonFullFloor ? lerpRate(0.3) : lerpRate(34.0);
      const fullPeakRate = fullNorm > this.neonFullPeak ? lerpRate(0.15) : lerpRate(14.0);
      this.neonFullFloor = Math.min(0.24, this.neonFullFloor + (fullNorm - this.neonFullFloor) * fullFloorRate);
      this.neonFullPeak = Math.max(0.42, this.neonFullPeak + (fullNorm - this.neonFullPeak) * fullPeakRate);

      // Relative level against true song quiet floor -> stays HIGH for the entire duration of a loud chorus!
      const bassRange = Math.max(0.22, this.neonBassPeak - this.neonBassFloor);
      const fullRange = Math.max(0.22, this.neonFullPeak - this.neonFullFloor);
      const bRel = Math.max(0, Math.min(1, (bNorm - this.neonBassFloor) / bassRange));
      const fRel = Math.max(0, Math.min(1, (fullNorm - this.neonFullFloor) / fullRange));

      const bassFlux = Math.max(0, bNorm - this.neonPrevBass);
      const fullFlux = Math.max(0, fullNorm - this.neonPrevFull);
      this.neonPrevBass = bNorm;
      this.neonPrevFull = fullNorm;

      // Fast moving average ONLY for subtle extra punch on sudden new hits (never used to kill sustained loudness)
      this.neonBassAvg += (bNorm - this.neonBassAvg) * lerpRate(0.5);
      this.neonFullAvg += (fullNorm - this.neonFullAvg) * lerpRate(0.6);

      const bassHit = Math.max(
        0,
        Math.min(1, Math.pow(bRel, 1.1) * 0.85 + bassFlux * 3.8 + Math.max(0, bNorm - this.neonBassAvg) * 1.1),
      );
      const energyRaw = Math.max(
        0,
        Math.min(1, Math.pow(fRel, 1.12) * 0.84 + fullFlux * 2.8 + Math.max(0, fullNorm - this.neonFullAvg) * 0.9),
      );

      // Responsive sustained "wall of sound" / "шквал" power (never self-cancels over time!)
      const densityBoost = Math.min(1, densityRaw * 1.32);
      const rawHeavy = fullNorm * 0.52 + densityBoost * 0.34 + bNorm * 0.14;
      const driveTau = rawHeavy > this.neonDriveFast ? 0.16 : 0.36;
      this.neonDriveFast += (rawHeavy - this.neonDriveFast) * lerpRate(driveTau);

      // Update song peak quickly on new louder sections; decay very slowly so quiet verses stay accurately low
      const highRate = this.neonDriveFast > this.neonDriveHigh ? lerpRate(0.45) : lerpRate(32.0);
      this.neonDriveHigh = Math.max(0.46, this.neonDriveHigh + (this.neonDriveFast - this.neonDriveHigh) * highRate);

      // Update calm baseline whenever the track drops down to a quieter section,
      // AND freeze it while near peak loudness so a long loud "шквал" NEVER fades out after a few seconds!
      if (this.neonDriveFast < this.neonDriveLow) {
        this.neonDriveLow += (this.neonDriveFast - this.neonDriveLow) * lerpRate(0.8);
      } else if (this.neonDriveFast < this.neonDriveHigh * 0.72) {
        this.neonDriveLow = Math.min(
          0.44,
          this.neonDriveLow + (this.neonDriveFast - this.neonDriveLow) * lerpRate(6.5),
        );
      }

      const driveSpan = Math.max(0.2, this.neonDriveHigh - this.neonDriveLow);
      const relDrive = Math.max(0, Math.min(1, (this.neonDriveFast - this.neonDriveLow) / driveSpan));
      // Mild absolute floor gate + power curve so calm/moderate verses stay cleanly BLUE,
      // energetic riffs glow ORANGE, and full loud choruses blaze RED
      const absGate = Math.max(0, Math.min(1, (this.neonDriveFast - 0.22) / 0.3));
      const sustainedMood = Math.max(
        0,
        Math.min(1, Math.pow(relDrive, 1.38) * absGate * 0.96 + Math.max(0, this.neonDriveFast - 0.64) * 0.9),
      );
      this.neonMood = sustainedMood;

      // Surge stays elevated for the ENTIRE duration of a heavy section, plus an instant boost on sudden new swells
      const onsetBoost = Math.max(0, (fullNorm - this.neonFullAvg * 0.94) * 1.8);
      const surgeRaw = Math.max(0, Math.min(1, sustainedMood * 0.92 + onsetBoost * 0.45));

      // Punchy attack, crisp release so beats visibly flash and settle while sustained power holds firm
      this.neonBass += (bassHit - this.neonBass) * (bassHit > this.neonBass ? lerpRate(0.022) : lerpRate(0.14));
      this.neonEnergy += (energyRaw - this.neonEnergy) * (energyRaw > this.neonEnergy ? lerpRate(0.035) : lerpRate(0.18));
      this.neonSurge += (surgeRaw - this.neonSurge) * (surgeRaw > this.neonSurge ? lerpRate(0.09) : lerpRate(0.28));

      // Dedicated drum detector tuned for 8-bit white-noise drums ("пшыки") + kick/snare punch:
      // 8-bit noise bursts flood 4.5–14.2kHz uniformly (high noiseSpread + sudden noise jump),
      // clearly separating them from tonal square-wave guitar/melody lines.
      const sNorm = Math.min(1, snareBandRaw * clampedComp * 1.35);
      const noiseNorm = Math.min(1, noiseBandRaw * clampedComp * 2.4);
      const pshhScore = Math.min(1, noiseNorm * (0.42 + noiseSpread * 1.05));
      const pshhFlux = Math.max(0, pshhScore - this.neonPrevNoise);
      this.neonPrevNoise = pshhScore;

      // Track baseline slowly downward / moderately upward so every "пшык" burst stands out cleanly
      this.neonKickAvg += (bNorm - this.neonKickAvg) * lerpRate(0.14);
      this.neonSnareAvg += (sNorm - this.neonSnareAvg) * lerpRate(0.13);
      const noiseAvgTau = pshhScore < this.neonNoiseAvg ? 0.14 : 0.32;
      this.neonNoiseAvg += (pshhScore - this.neonNoiseAvg) * lerpRate(noiseAvgTau);

      const pshhSpike = Math.max(
        0,
        (pshhScore - this.neonNoiseAvg * 1.03) / Math.max(0.06, this.neonNoiseAvg + 0.045),
      );
      const pshhBurst = Math.max(0, (pshhScore - 0.065) * 3.1);
      const pshhHit = Math.max(pshhSpike * 1.35, pshhFlux * 5.2, pshhBurst * 0.85);

      const kickSpike = Math.max(0, (bNorm - this.neonKickAvg * 1.06) / Math.max(0.14, this.neonKickAvg + 0.08));
      const snareSpike = Math.max(0, (sNorm - this.neonSnareAvg * 1.08) / Math.max(0.14, this.neonSnareAvg + 0.08));
      const drumRaw = Math.max(
        0,
        Math.min(1, Math.max(pshhHit, kickSpike * 1.25, snareSpike * 1.15) + bassFlux * 2.2),
      );
      // Ultra-snappy attack (~8ms) and crisp ~95ms decay so every individual "пшык" hits cleanly
      this.neonDrum += (drumRaw - this.neonDrum) * (drumRaw > this.neonDrum ? lerpRate(0.008) : lerpRate(0.095));
    } else {
      // Punchy fallback beat pulse when browser blocks spectrum capture; keep Drive cool blue instead of fake red
      const t = performance.now() / 1000;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.15), 3.6);
      const offBeat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 4.3 + 0.8), 4.0) * 0.45;
      const wave = 0.5 + 0.5 * Math.sin(t * 0.42);
      const targetEnergy = Math.min(1, 0.1 + beat * 0.62 + offBeat * 0.32 + wave * 0.2);
      const targetSurge = Math.max(0, wave - 0.5) * 1.0;
      const targetDrum = Math.min(1, Math.pow(beat, 1.5) * 0.95 + offBeat * 0.65);
      this.neonBass += (Math.min(1, beat + offBeat * 0.5) - this.neonBass) * lerpRate(0.045);
      this.neonDrum += (targetDrum - this.neonDrum) * lerpRate(0.025);
      this.neonEnergy += (targetEnergy - this.neonEnergy) * lerpRate(0.07);
      this.neonSurge += (targetSurge - this.neonSurge) * lerpRate(0.18);
      this.neonMood += (0.14 - this.neonMood) * lerpRate(0.6);
    }

    return {
      energy: this.neonEnergy,
      bass: this.neonBass,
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
    this.freqData = null;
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

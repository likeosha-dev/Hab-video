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

export class TetrisChiptunePlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private audioSyncTimerId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private activeOscs = new Set<OscillatorNode>();
  private playing = false;
  private trackId: SynthTrackId = 'theme_a';
  private leadIndex = 0;
  private bassIndex = 0;
  private nextLeadTime = 0;
  private nextBassTime = 0;
  private musicVolume = loadSavedTetrisVolume();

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

  private ensureAudioElement(url: string): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      this.audioEl = audio;
    }
    if (this.currentAudioUrl !== url) {
      this.audioEl.pause();
      this.audioEl.src = url;
      this.currentAudioUrl = url;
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

  public start(track: TetrisTrackId): void {
    this.stopSynth();
    this.clearAudioSyncTimer();

    if (track === 'off') {
      this.audioEl?.pause();
      return;
    }

    const meta = TRACK_BY_ID.get(track);
    if (meta?.audioUrl) {
      const audio = this.ensureAudioElement(meta.audioUrl);
      if (!audio) return;
      this.syncAudioVolume();
      if (this.isAudioAllowed() && audio.paused) {
        void audio.play().catch(() => {});
      } else if (!this.isAudioAllowed()) {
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

    this.trackId = track as SynthTrackId;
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
    this.stopSynth();
    this.clearAudioSyncTimer();
    this.audioEl?.pause();
  }

  public resetAudio(): void {
    if (!this.audioEl) return;
    try {
      this.audioEl.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }
  }

  public destroy(): void {
    this.stop();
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

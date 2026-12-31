import { useSyncExternalStore } from 'react';
import {
  DSP_EQ_FREQS,
  registerSpeakerDspAudioSink,
  type SpeakerDspState,
} from './speakerDsp';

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
  | 'dig'
  | 'sin'
  | 'freak_on_a_leash'
  | 'knights_of_cydonia'
  | 'dragula'
  | 'james_dean'
  | 'got_the_life';

export type CustomTrackId =
  | 'custom_1'
  | 'custom_2'
  | 'custom_3'
  | 'custom_4'
  | 'custom_5'
  | 'custom_6'
  | 'custom_7'
  | 'custom_8'
  | 'custom_9'
  | 'custom_10'
  | 'custom_11'
  | 'custom_12'
  | 'custom_13'
  | 'custom_14'
  | 'custom_15';

export const MAX_CUSTOM_TRACKS = 15;

export const CUSTOM_TRACK_IDS: readonly CustomTrackId[] = [
  'custom_1',
  'custom_2',
  'custom_3',
  'custom_4',
  'custom_5',
  'custom_6',
  'custom_7',
  'custom_8',
  'custom_9',
  'custom_10',
  'custom_11',
  'custom_12',
  'custom_13',
  'custom_14',
  'custom_15',
];

const CUSTOM_TRACK_ID_SET = new Set<string>(CUSTOM_TRACK_IDS);

export type TetrisTrackId = SynthTrackId | AudioTrackId | CustomTrackId | 'off';

export interface TetrisTrackMeta {
  id: TetrisTrackId;
  label: string;
  shortLabel: string;
  artist?: string;
  group: 'classic' | 'covers' | 'custom' | 'none';
  audioUrl?: string;
}

export interface CustomTrackEntry extends TetrisTrackMeta {
  id: CustomTrackId;
  slot: number;
  group: 'custom';
  audioUrl: string;
  fileName: string;
  fileSize: number;
}

export function isCustomTrackId(id: string): id is CustomTrackId {
  return CUSTOM_TRACK_ID_SET.has(id);
}

export const TETRIS_TRACKS: TetrisTrackMeta[] = [
  { id: 'theme_a', label: 'Тема A (Коробейники)', shortLabel: 'Коробейники', artist: 'Tetris Classic', group: 'classic' },
  { id: 'theme_b', label: 'Тема B (Аркада)', shortLabel: 'Тема B', artist: 'Arcade Edition', group: 'classic' },
  { id: 'theme_c', label: 'Тема C (Бах)', shortLabel: 'Тема C (Бах)', artist: 'Иоганн Себастьян Бах', group: 'classic' },
  {
    id: 'revenga',
    label: 'SOAD — Revenga (8-bit)',
    shortLabel: 'Revenga',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-revenga.mp3',
  },
  {
    id: 'question',
    label: 'SOAD — Question! (8-bit)',
    shortLabel: 'Question!',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-question.mp3',
  },
  {
    id: 'radio_video',
    label: 'SOAD — Radio/Video (8-bit)',
    shortLabel: 'Radio/Video',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-radio-video.mp3',
  },
  {
    id: 'toxicity',
    label: 'SOAD — Toxicity (8-bit)',
    shortLabel: 'Toxicity',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-toxicity.mp3',
  },
  {
    id: 'innervision',
    label: 'SOAD — Innervision (8-bit)',
    shortLabel: 'Innervision',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-innervision.mp3',
  },
  {
    id: 'faint',
    label: 'Linkin Park — Faint (8-bit)',
    shortLabel: 'Faint',
    artist: 'Linkin Park',
    group: 'covers',
    audioUrl: '/audio/tetris-faint.mp3',
  },
  {
    id: 'american_idiot',
    label: 'Green Day — American Idiot (8-bit)',
    shortLabel: 'American Idiot',
    artist: 'Green Day',
    group: 'covers',
    audioUrl: '/audio/tetris-american-idiot.mp3',
  },
  {
    id: 'whatsername',
    label: 'Green Day — Whatsername (8-bit)',
    shortLabel: 'Whatsername',
    artist: 'Green Day',
    group: 'covers',
    audioUrl: '/audio/tetris-whatsername.mp3',
  },
  {
    id: 'blow_out',
    label: 'Radiohead — Blow Out (8-bit)',
    shortLabel: 'Blow Out',
    artist: 'Radiohead',
    group: 'covers',
    audioUrl: '/audio/tetris-blow-out.mp3',
  },
  {
    id: 'chop_suey',
    label: 'SOAD — Chop Suey! (8-bit)',
    shortLabel: 'Chop Suey!',
    artist: 'System Of A Down',
    group: 'covers',
    audioUrl: '/audio/tetris-chop-suey.mp3',
  },
  {
    id: 'symphony_of_destruction',
    label: 'Megadeth — Symphony of Destruction (8-bit)',
    shortLabel: 'Symphony of Destruction',
    artist: 'Megadeth',
    group: 'covers',
    audioUrl: '/audio/tetris-symphony-of-destruction.mp3',
  },
  {
    id: 'dig',
    label: 'Mudvayne — Dig (8-bit)',
    shortLabel: 'Dig',
    artist: 'Mudvayne',
    group: 'covers',
    audioUrl: '/audio/tetris-dig.mp3',
  },
  {
    id: 'sin',
    label: 'Nine Inch Nails — Sin (8-bit)',
    shortLabel: 'Sin',
    artist: 'Nine Inch Nails',
    group: 'covers',
    audioUrl: '/audio/tetris-sin.mp3',
  },
  {
    id: 'freak_on_a_leash',
    label: 'Korn — Freak On A Leash (8-bit)',
    shortLabel: 'Freak On A Leash',
    artist: 'Korn',
    group: 'covers',
    audioUrl: '/audio/tetris-freak-on-a-leash.mp3',
  },
  {
    id: 'knights_of_cydonia',
    label: 'Muse — Knights Of Cydonia (8-bit)',
    shortLabel: 'Knights Of Cydonia',
    artist: 'Muse',
    group: 'covers',
    audioUrl: '/audio/tetris-knights-of-cydonia.mp3',
  },
  {
    id: 'dragula',
    label: 'Rob Zombie — Dragula (8-bit)',
    shortLabel: 'Dragula',
    artist: 'Rob Zombie',
    group: 'covers',
    audioUrl: '/audio/tetris-dragula.mp3',
  },
  {
    id: 'james_dean',
    label: "Sleeping With Sirens — If I'm James Dean, You're Audrey Hepburn (8-bit)",
    shortLabel: "If I'm James Dean",
    artist: 'Sleeping With Sirens',
    group: 'covers',
    audioUrl: '/audio/tetris-if-im-james-dean.mp3',
  },
  {
    id: 'got_the_life',
    label: 'Korn — Got The Life (8-bit)',
    shortLabel: 'Got The Life',
    artist: 'Korn',
    group: 'covers',
    audioUrl: '/audio/tetris-got-the-life.mp3',
  },
  { id: 'off', label: 'Без музыки', shortLabel: 'Выкл', group: 'none' },
];

const TRACK_BY_ID = new Map<TetrisTrackId, TetrisTrackMeta>(
  TETRIS_TRACKS.map((track) => [track.id, track]),
);

export function getTetrisTrackMeta(id: TetrisTrackId): TetrisTrackMeta {
  if (isCustomTrackId(id)) {
    const found = customTracks.find((t) => t.id === id);
    if (found) return found;
  }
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
  sin: {
    labelBg: 'radial-gradient(circle at 35% 30%, #475569 0%, #1e293b 68%, #020617 100%)',
    labelAccent: '#7dd3fc',
    labelText: '#f1f5f9',
    subText: 'NINE INCH NAILS',
    edition: 'LP · 8-BIT',
  },
  freak_on_a_leash: {
    labelBg: 'radial-gradient(circle at 35% 30%, #d97706 0%, #92400e 68%, #451a03 100%)',
    labelAccent: '#fcd34d',
    labelText: '#fffbeb',
    subText: 'KORN · 8-BIT',
    edition: 'NU-METAL',
  },
  knights_of_cydonia: {
    labelBg: 'radial-gradient(circle at 35% 30%, #ea580c 0%, #9a3412 68%, #431407 100%)',
    labelAccent: '#fdba74',
    labelText: '#fff7ed',
    subText: 'MUSE · 8-BIT',
    edition: '33 RPM',
  },
  dragula: {
    labelBg: 'radial-gradient(circle at 35% 30%, #0f766e 0%, #14532d 68%, #052e16 100%)',
    labelAccent: '#fb923c',
    labelText: '#f0fdf4',
    subText: 'ROB ZOMBIE',
    edition: 'LP · 8-BIT',
  },
  james_dean: {
    labelBg: 'radial-gradient(circle at 35% 30%, #dc2626 0%, #7f1d1d 68%, #111827 100%)',
    labelAccent: '#f8fafc',
    labelText: '#fef2f2',
    subText: 'SLEEPING W/ SIRENS',
    edition: '8-BIT MIX',
  },
  got_the_life: {
    labelBg: 'radial-gradient(circle at 35% 30%, #a16207 0%, #44403c 68%, #1c1917 100%)',
    labelAccent: '#fde68a',
    labelText: '#fefce8',
    subText: 'KORN · 8-BIT',
    edition: 'NU-METAL',
  },
  custom_1: {
    labelBg: 'radial-gradient(circle at 35% 30%, #ec4899 0%, #9d174d 68%, #500724 100%)',
    labelAccent: '#fbcfe8',
    labelText: '#fdf2f8',
    subText: 'МОЯ ПЛАСТИНКА · 1',
    edition: 'USER LP',
  },
  custom_2: {
    labelBg: 'radial-gradient(circle at 35% 30%, #8b5cf6 0%, #5b21b6 68%, #2e1065 100%)',
    labelAccent: '#ddd6fe',
    labelText: '#f5f3ff',
    subText: 'МОЯ ПЛАСТИНКА · 2',
    edition: 'USER LP',
  },
  custom_3: {
    labelBg: 'radial-gradient(circle at 35% 30%, #06b6d4 0%, #0e7490 68%, #083344 100%)',
    labelAccent: '#a5f3fc',
    labelText: '#ecfeff',
    subText: 'МОЯ ПЛАСТИНКА · 3',
    edition: 'USER LP',
  },
  custom_4: {
    labelBg: 'radial-gradient(circle at 35% 30%, #22c55e 0%, #15803d 68%, #052e16 100%)',
    labelAccent: '#bbf7d0',
    labelText: '#f0fdf4',
    subText: 'МОЯ ПЛАСТИНКА · 4',
    edition: 'USER LP',
  },
  custom_5: {
    labelBg: 'radial-gradient(circle at 35% 30%, #f59e0b 0%, #b45309 68%, #451a03 100%)',
    labelAccent: '#fde68a',
    labelText: '#fffbeb',
    subText: 'МОЯ ПЛАСТИНКА · 5',
    edition: 'USER LP',
  },
  custom_6: {
    labelBg: 'radial-gradient(circle at 35% 30%, #3b82f6 0%, #1d4ed8 68%, #172554 100%)',
    labelAccent: '#bfdbfe',
    labelText: '#eff6ff',
    subText: 'МОЯ ПЛАСТИНКА · 6',
    edition: 'USER LP',
  },
  custom_7: {
    labelBg: 'radial-gradient(circle at 35% 30%, #f43f5e 0%, #be123c 68%, #4c0519 100%)',
    labelAccent: '#fecdd3',
    labelText: '#fff1f2',
    subText: 'МОЯ ПЛАСТИНКА · 7',
    edition: 'USER LP',
  },
  custom_8: {
    labelBg: 'radial-gradient(circle at 35% 30%, #14b8a6 0%, #0f766e 68%, #042f2e 100%)',
    labelAccent: '#99f6e4',
    labelText: '#f0fdfa',
    subText: 'МОЯ ПЛАСТИНКА · 8',
    edition: 'USER LP',
  },
  custom_9: {
    labelBg: 'radial-gradient(circle at 35% 30%, #a855f7 0%, #7e22ce 68%, #3b0764 100%)',
    labelAccent: '#e9d5ff',
    labelText: '#faf5ff',
    subText: 'МОЯ ПЛАСТИНКА · 9',
    edition: 'USER LP',
  },
  custom_10: {
    labelBg: 'radial-gradient(circle at 35% 30%, #f97316 0%, #c2410c 68%, #431407 100%)',
    labelAccent: '#fed7aa',
    labelText: '#fff7ed',
    subText: 'МОЯ ПЛАСТИНКА · 10',
    edition: 'USER LP',
  },
  custom_11: {
    labelBg: 'radial-gradient(circle at 35% 30%, #6366f1 0%, #4338ca 68%, #1e1b4b 100%)',
    labelAccent: '#c7d2fe',
    labelText: '#eef2ff',
    subText: 'МОЯ ПЛАСТИНКА · 11',
    edition: 'USER LP',
  },
  custom_12: {
    labelBg: 'radial-gradient(circle at 35% 30%, #10b981 0%, #047857 68%, #022c22 100%)',
    labelAccent: '#a7f3d0',
    labelText: '#ecfdf5',
    subText: 'МОЯ ПЛАСТИНКА · 12',
    edition: 'USER LP',
  },
  custom_13: {
    labelBg: 'radial-gradient(circle at 35% 30%, #eab308 0%, #a16207 68%, #422006 100%)',
    labelAccent: '#fef08a',
    labelText: '#fefce8',
    subText: 'МОЯ ПЛАСТИНКА · 13',
    edition: 'USER LP',
  },
  custom_14: {
    labelBg: 'radial-gradient(circle at 35% 30%, #0ea5e9 0%, #0369a1 68%, #082f49 100%)',
    labelAccent: '#bae6fd',
    labelText: '#f0f9ff',
    subText: 'МОЯ ПЛАСТИНКА · 14',
    edition: 'USER LP',
  },
  custom_15: {
    labelBg: 'radial-gradient(circle at 35% 30%, #d946ef 0%, #a21caf 68%, #4a044e 100%)',
    labelAccent: '#f5d0fe',
    labelText: '#fdf4ff',
    subText: 'МОЯ ПЛАСТИНКА · 15',
    edition: 'USER LP',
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
  if (isCustomTrackId(track)) return;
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

export type NeonAudioProfile = 'chiptune' | 'regular';

export interface StereoBandLevels {
  bass: number; // 0..1 low end / kick body on this channel
  mid: number; // 0..1 mids / vocals / guitars on this channel
  high: number; // 0..1 highs / cymbals / hi-hats on this channel
  energy: number; // 0..1 overall energy on this channel
  drum: number; // 0..1 drum transient emphasis on this channel
  guitar: number; // 0..1 distinct guitar / mid-frequency riff burst on this channel
  sustain: number; // 0..1 steady held-note level on this channel
}

export interface AudioEnergySample {
  energy: number; // 0..1 crisp overall rhythmic brightness drive
  bass: number; // 0..1 punchy kick/bass hit pulse
  mid: number; // 0..1 midrange melody / guitar / synth / vocal body
  high: number; // 0..1 crisp hi-hats / cymbals / 8-bit high transients
  drum: number; // 0..1 sharp multi-band drum transient (kick + snare + hats)
  guitar: number; // 0..1 second neon burst reacting to guitar / lead mid-range attacks (~400Hz–3.5kHz)
  surge: number; // 0..1 "шквал" intensity spike above moving baseline
  mood: number; // 0..1 responsive sustained intensity ("wall of sound")
  sustain: number; // 0..1 steady sustained note / chord presence (low on silence or sharp hits)
  stereoWidth: number; // 0..1 real measured L/R separation (0 = mono)
  stereoPan: number; // -1 (left) .. 0 (center) .. +1 (right) real sound direction
  left: StereoBandLevels; // real left-channel reactive levels
  right: StereoBandLevels; // real right-channel reactive levels
  active: boolean; // whether music is actively playing aloud
  profile: NeonAudioProfile; // auto-selected tuning: 8-bit chiptune vs regular mastered music
}

export class TetrisChiptunePlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private stereoTapGain: GainNode | null = null;
  private channelSplitter: ChannelSplitterNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private pshhFilter: BiquadFilterNode | null = null;
  private pshhAnalyser: AnalyserNode | null = null;
  private kickFilter: BiquadFilterNode | null = null;
  private kickAnalyser: AnalyserNode | null = null;
  private pshhSilentGain: GainNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  // Poweramp-style DSP processing graph (placed before analysers so speaker motion mirrors processed audio)
  private dspInputGain: GainNode | null = null;
  private dspPreamp: GainNode | null = null;
  private dspEqBands: BiquadFilterNode[] = [];
  private dspBassFilter: BiquadFilterNode | null = null;
  private dspTrebleFilter: BiquadFilterNode | null = null;
  private dspMsSplitter: ChannelSplitterNode | null = null;
  private dspMidSum: GainNode | null = null;
  private dspSideL: GainNode | null = null;
  private dspSideR: GainNode | null = null;
  private dspSideGain: GainNode | null = null;
  private dspSideNeg: GainNode | null = null;
  private dspOutL: GainNode | null = null;
  private dspOutR: GainNode | null = null;
  private dspMsMerger: ChannelMergerNode | null = null;
  private dspLimiter: DynamicsCompressorNode | null = null;
  private dspOutputGain: GainNode | null = null;
  private dspUnsubscribe: (() => void) | null = null;
  private floatFreqData: Float32Array<ArrayBuffer> | null = null;
  private floatFreqDataL: Float32Array<ArrayBuffer> | null = null;
  private floatFreqDataR: Float32Array<ArrayBuffer> | null = null;
  private timeData: Float32Array<ArrayBuffer> | null = null;
  private timeDataL: Float32Array<ArrayBuffer> | null = null;
  private timeDataR: Float32Array<ArrayBuffer> | null = null;
  private pshhTimeData: Float32Array<ArrayBuffer> | null = null;
  private kickTimeData: Float32Array<ArrayBuffer> | null = null;
  private timerId: number | null = null;
  private audioSyncTimerId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private activeOscs = new Set<OscillatorNode>();
  private playing = false;
  private trackId: SynthTrackId = 'theme_a';
  private activeTrackId: TetrisTrackId = 'theme_a';
  private lastSynthTrackId: SynthTrackId | null = null;
  private leadIndex = 0;
  private bassIndex = 0;
  private leadLoops = 0;
  private endedFired = false;
  private desiredActive = false;
  private pendingMp3Play = false;
  private audioPlaySeq = 0;
  private unlockBound = false;
  private boundGestureUnlock: (() => void) | null = null;
  private boundVisibilityUnlock: (() => void) | null = null;
  private onCtxStateChange: (() => void) | null = null;
  private nextLeadTime = 0;
  private nextBassTime = 0;
  private synthScheduledSec = 0;
  private synthPausedAtSec = 0;
  private musicVolume = loadSavedTetrisVolume();
  private onTrackEnded: (() => void) | null = null;
  private audioProfile: NeonAudioProfile = 'chiptune';
  private customNeonProfile: NeonAudioProfile = 'regular';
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
  private neonGuitar = 0;
  private neonGuitarCooldownSec = 0;
  private neonGuitarFast = 0;
  private neonGuitarAvg = 4.0;
  private neonPrevGuitar = 0;
  private regGuitarFluxAvg = 0.08;
  private neonSurge = 0;
  private neonMood = 0;
  private neonSustain = 0;
  private prevSustainEnergy = 0;
  private neonStereoWidth = 0;
  private neonPanRms = 0;
  private neonPanBass = 0;
  private neonPanMid = 0;
  private neonPanHigh = 0;
  private neonSustainL = 0;
  private neonSustainR = 0;
  private prevEnergyL = 0;
  private prevEnergyR = 0;
  // Continuous AGC & guitar-aware multi-band spectral flux state for regular (non-8-bit) tracks
  private regRmsPeak = 40;
  private regRmsFloor = 8;
  private regChugPeak = 62;
  private regChugFloor = 14;
  private regCrunchPeak = 18;
  private regCrunchFloor = 3.2;
  private regBitePeak = 7.5;
  private regBiteFloor = 1.2;
  private regPshhPeak = 9;
  private regKickPeak = 34;
  private regKickAvg = 16;
  private regKickFast = 0;
  private regPrevKick = 0;
  private regPshhAvg = 2.2;
  private regPshhFast = 0;
  private regPrevSpec: Float32Array | null = null;
  private regHasPrevSpec = false;
  private regFluxHist = new Float32Array(30);
  private regHistIdx = 0;
  private regHistCount = 0;

  private resetRegularBaselines(): void {
    this.regRmsPeak = 40;
    this.regRmsFloor = 8;
    this.regChugPeak = 62;
    this.regChugFloor = 14;
    this.regCrunchPeak = 18;
    this.regCrunchFloor = 3.2;
    this.regBitePeak = 7.5;
    this.regBiteFloor = 1.2;
    this.regPshhPeak = 9;
    this.regKickPeak = 34;
    this.regKickAvg = 16;
    this.regKickFast = 0;
    this.regPrevKick = 0;
    this.regPshhAvg = 2.2;
    this.regPshhFast = 0;
    this.regGuitarFluxAvg = 0.08;
    this.neonGuitarFast = 0;
    this.neonGuitarAvg = 4.0;
    this.neonPrevGuitar = 0;
    this.neonGuitarCooldownSec = 0;
    this.regHasPrevSpec = false;
    this.regPrevSpec?.fill(0);
    this.regFluxHist.fill(0);
    this.regHistIdx = 0;
    this.regHistCount = 0;
  }

  public setCustomNeonProfile(profile: NeonAudioProfile): void {
    if (this.customNeonProfile === profile) return;
    this.customNeonProfile = profile;
    if (isCustomTrackId(this.activeTrackId)) {
      this.audioProfile = profile;
      this.resetRegularBaselines();
      this.neonPrevBass = 0;
      this.neonPrevPshh = 0;
      this.neonDrumCooldownSec = 0;
    }
  }

  public getAudioProfile(): NeonAudioProfile {
    return this.audioProfile;
  }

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
        try {
          this.ctx = new Ctor({ latencyHint: 'playback' });
        } catch {
          this.ctx = new Ctor();
        }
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
        // Silent parallel low-pass side-chain (115Hz) isolates real kick drums from guitars/vocals on regular tracks
        this.kickFilter = this.ctx.createBiquadFilter();
        this.kickFilter.type = 'lowpass';
        this.kickFilter.frequency.value = 115;
        this.kickFilter.Q.value = 0.707;
        this.kickAnalyser = this.ctx.createAnalyser();
        this.kickAnalyser.fftSize = 256;
        this.kickAnalyser.smoothingTimeConstant = 0.05;
        this.kickTimeData = new Float32Array(this.kickAnalyser.fftSize) as Float32Array<ArrayBuffer>;

        // True stereo L/R side-chain: stereoTapGain safely upmixes mono sources to identical L=R
        // while preserving true discrete stereo panning & 5.1 downmixes before splitting.
        this.stereoTapGain = this.ctx.createGain();
        this.stereoTapGain.channelCount = 2;
        this.stereoTapGain.channelCountMode = 'explicit';
        this.stereoTapGain.channelInterpretation = 'speakers';
        this.channelSplitter = this.ctx.createChannelSplitter(2);
        this.analyserL = this.ctx.createAnalyser();
        this.analyserL.fftSize = 512;
        this.analyserL.smoothingTimeConstant = 0.16;
        this.analyserR = this.ctx.createAnalyser();
        this.analyserR.fftSize = 512;
        this.analyserR.smoothingTimeConstant = 0.16;
        this.floatFreqDataL = new Float32Array(this.analyserL.frequencyBinCount) as Float32Array<ArrayBuffer>;
        this.floatFreqDataR = new Float32Array(this.analyserR.frequencyBinCount) as Float32Array<ArrayBuffer>;
        this.timeDataL = new Float32Array(this.analyserL.fftSize) as Float32Array<ArrayBuffer>;
        this.timeDataR = new Float32Array(this.analyserR.fftSize) as Float32Array<ArrayBuffer>;

        // Zero-gain sink keeps all parallel branches actively pulled on Safari/iOS and Chromium
        this.pshhSilentGain = this.ctx.createGain();
        this.pshhSilentGain.gain.value = 0;

        // Build Poweramp-style DSP chain: Input -> Preamp -> 10-band EQ -> Bass/Treble shelves -> M/S Stereo Expand -> Soft Limiter -> Output
        this.dspInputGain = this.ctx.createGain();
        this.dspInputGain.channelCount = 2;
        this.dspInputGain.channelCountMode = 'explicit';
        this.dspInputGain.channelInterpretation = 'speakers';

        this.dspPreamp = this.ctx.createGain();
        this.dspPreamp.gain.value = 1;

        this.dspEqBands = DSP_EQ_FREQS.map((freq) => {
          const band = this.ctx!.createBiquadFilter();
          band.type = 'peaking';
          band.frequency.value = freq;
          band.Q.value = 1.41;
          band.gain.value = 0;
          return band;
        });

        this.dspBassFilter = this.ctx.createBiquadFilter();
        this.dspBassFilter.type = 'lowshelf';
        this.dspBassFilter.frequency.value = 110;
        this.dspBassFilter.Q.value = 0.707;
        this.dspBassFilter.gain.value = 0;

        this.dspTrebleFilter = this.ctx.createBiquadFilter();
        this.dspTrebleFilter.type = 'highshelf';
        this.dspTrebleFilter.frequency.value = 8000;
        this.dspTrebleFilter.Q.value = 0.707;
        this.dspTrebleFilter.gain.value = 0;

        // Mid/Side stereo expand matrix:
        // L' = 0.5*(L+R) + s*0.5*(L-R), R' = 0.5*(L+R) - s*0.5*(L-R)
        // s = 1 is exact unity pass-through; s = 0 is mono; s = 2 is wide stereo expand.
        this.dspMsSplitter = this.ctx.createChannelSplitter(2);
        this.dspMidSum = this.ctx.createGain();
        this.dspMidSum.gain.value = 0.5;
        this.dspSideL = this.ctx.createGain();
        this.dspSideL.gain.value = 0.5;
        this.dspSideR = this.ctx.createGain();
        this.dspSideR.gain.value = -0.5;
        this.dspSideGain = this.ctx.createGain();
        this.dspSideGain.gain.value = 1;
        this.dspSideNeg = this.ctx.createGain();
        this.dspSideNeg.gain.value = -1;
        this.dspOutL = this.ctx.createGain();
        this.dspOutL.gain.value = 1;
        this.dspOutR = this.ctx.createGain();
        this.dspOutR.gain.value = 1;
        this.dspMsMerger = this.ctx.createChannelMerger(2);

        this.dspLimiter = this.ctx.createDynamicsCompressor();
        this.dspLimiter.threshold.value = 0;
        this.dspLimiter.knee.value = 0;
        this.dspLimiter.ratio.value = 1;
        this.dspLimiter.attack.value = 0.002;
        this.dspLimiter.release.value = 0.14;

        this.dspOutputGain = this.ctx.createGain();
        this.dspOutputGain.gain.value = 1;

        this.dspInputGain.connect(this.dspPreamp);
        let chainNode: AudioNode = this.dspPreamp;
        for (const band of this.dspEqBands) {
          chainNode.connect(band);
          chainNode = band;
        }
        chainNode.connect(this.dspBassFilter);
        this.dspBassFilter.connect(this.dspTrebleFilter);
        this.dspTrebleFilter.connect(this.dspMsSplitter);

        this.dspMsSplitter.connect(this.dspMidSum, 0);
        this.dspMsSplitter.connect(this.dspMidSum, 1);
        this.dspMsSplitter.connect(this.dspSideL, 0);
        this.dspMsSplitter.connect(this.dspSideR, 1);
        this.dspSideL.connect(this.dspSideGain);
        this.dspSideR.connect(this.dspSideGain);
        this.dspSideGain.connect(this.dspSideNeg);

        this.dspMidSum.connect(this.dspOutL);
        this.dspSideGain.connect(this.dspOutL);
        this.dspMidSum.connect(this.dspOutR);
        this.dspSideNeg.connect(this.dspOutR);

        this.dspOutL.connect(this.dspMsMerger, 0, 0);
        this.dspOutR.connect(this.dspMsMerger, 0, 1);
        this.dspMsMerger.connect(this.dspLimiter);
        this.dspLimiter.connect(this.dspOutputGain);

        // Route synth bus into DSP input, and feed analysers + destination from DSP output
        this.masterGain.connect(this.dspInputGain);
        this.dspOutputGain.connect(this.analyser);
        this.dspOutputGain.connect(this.stereoTapGain);
        this.stereoTapGain.connect(this.channelSplitter);
        this.channelSplitter.connect(this.analyserL, 0);
        this.channelSplitter.connect(this.analyserR, 1);
        this.analyserL.connect(this.pshhSilentGain);
        this.analyserR.connect(this.pshhSilentGain);
        this.dspOutputGain.connect(this.pshhFilter);
        this.pshhFilter.connect(this.pshhAnalyser);
        this.pshhAnalyser.connect(this.pshhSilentGain);
        this.dspOutputGain.connect(this.kickFilter);
        this.kickFilter.connect(this.kickAnalyser);
        this.kickAnalyser.connect(this.pshhSilentGain);
        this.pshhSilentGain.connect(this.ctx.destination);
        this.analyser.connect(this.ctx.destination);

        this.dspUnsubscribe?.();
        this.dspUnsubscribe = registerSpeakerDspAudioSink((state) => {
          this.applyDspState(state);
        });

        this.onCtxStateChange = () => {
          if (this.ctx?.state === 'running') {
            this.onContextRunning();
          }
        };
        this.ctx.addEventListener('statechange', this.onCtxStateChange);
      } catch {
        return null;
      }
    }
    this.bindUnlockListeners();
    if (this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') {
            this.onContextRunning();
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  private bindUnlockListeners(): void {
    if (this.unlockBound || typeof document === 'undefined') return;
    this.unlockBound = true;
    const onGesture = () => {
      this.unlock();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        this.unlock();
      }
    };
    this.boundGestureUnlock = onGesture;
    this.boundVisibilityUnlock = onVisibility;
    document.addEventListener('pointerdown', onGesture, { passive: true, capture: true });
    document.addEventListener('touchstart', onGesture, { passive: true, capture: true });
    document.addEventListener('keydown', onGesture, { passive: true, capture: true });
    document.addEventListener('click', onGesture, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility, { passive: true });
  }

  private unbindUnlockListeners(): void {
    if (!this.unlockBound || typeof document === 'undefined') return;
    this.unlockBound = false;
    if (this.boundGestureUnlock) {
      document.removeEventListener('pointerdown', this.boundGestureUnlock, true);
      document.removeEventListener('touchstart', this.boundGestureUnlock, true);
      document.removeEventListener('keydown', this.boundGestureUnlock, true);
      document.removeEventListener('click', this.boundGestureUnlock, true);
      this.boundGestureUnlock = null;
    }
    if (this.boundVisibilityUnlock) {
      document.removeEventListener('visibilitychange', this.boundVisibilityUnlock);
      this.boundVisibilityUnlock = null;
    }
  }

  private shouldPlayMp3(): boolean {
    if (!this.desiredActive || this.playing || !this.isAudioAllowed()) return false;
    if (this.activeTrackId === 'off') return false;
    return Boolean(getTetrisTrackMeta(this.activeTrackId)?.audioUrl);
  }

  private safePlayAudio(audio: HTMLAudioElement): void {
    const seq = ++this.audioPlaySeq;
    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (seq === this.audioPlaySeq) {
              this.pendingMp3Play = false;
            }
          })
          .catch((err: unknown) => {
            if (seq !== this.audioPlaySeq) return;
            const errName = err instanceof DOMException ? err.name : '';
            if (errName === 'AbortError') return;
            this.pendingMp3Play = true;
          });
      } else {
        this.pendingMp3Play = false;
      }
    } catch {
      this.pendingMp3Play = true;
    }
  }

  private onContextRunning(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.playing && !this.endedFired) {
      if (this.nextLeadTime < ctx.currentTime - 0.12 || this.nextBassTime < ctx.currentTime - 0.12) {
        const anchor = ctx.currentTime + 0.03;
        const leadGap = this.nextBassTime - this.nextLeadTime;
        this.nextLeadTime = anchor;
        this.nextBassTime = anchor + Math.max(-0.25, Math.min(0.25, leadGap));
      }
      this.scheduleLoop();
    }
    if (this.shouldPlayMp3() && this.audioEl && this.audioEl.paused && !this.endedFired) {
      this.syncAudioVolume();
      this.safePlayAudio(this.audioEl);
    }
  }

  public unlock(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') {
            this.onContextRunning();
          }
        })
        .catch(() => {});
    }
    if ((this.pendingMp3Play || (this.desiredActive && this.audioEl?.paused)) && this.shouldPlayMp3()) {
      const audio = this.audioEl;
      if (audio && audio.paused && !this.endedFired) {
        this.ensureAudioAnalyserConnected(audio);
        this.syncAudioVolume();
        this.safePlayAudio(audio);
      }
    }
  }

  private applyDspState(state: SpeakerDspState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const tau = 0.025;
    const active = state.enabled;

    if (this.dspPreamp) {
      const targetPreamp = active ? Math.pow(10, state.preampDb / 20) : 1;
      this.dspPreamp.gain.setTargetAtTime(targetPreamp, now, tau);
    }

    for (let i = 0; i < this.dspEqBands.length; i++) {
      const targetDb = active ? (state.bands[i] ?? 0) : 0;
      this.dspEqBands[i].gain.setTargetAtTime(targetDb, now, tau);
    }

    if (this.dspBassFilter) {
      this.dspBassFilter.gain.setTargetAtTime(active ? state.bassDb : 0, now, tau);
    }

    if (this.dspTrebleFilter) {
      this.dspTrebleFilter.gain.setTargetAtTime(active ? state.trebleDb : 0, now, tau);
    }

    if (this.dspSideGain) {
      const targetSide = active ? Math.max(0, Math.min(2, 1 + state.stereoExpand / 100)) : 1;
      this.dspSideGain.gain.setTargetAtTime(targetSide, now, tau);
    }

    if (this.dspLimiter) {
      const useLimiter = active && state.limiter;
      this.dspLimiter.threshold.setTargetAtTime(useLimiter ? -1.5 : 0, now, tau);
      this.dspLimiter.knee.setTargetAtTime(useLimiter ? 6 : 0, now, tau);
      this.dspLimiter.ratio.setTargetAtTime(useLimiter ? 16 : 1, now, tau);
      this.dspLimiter.attack.setTargetAtTime(0.002, now, tau);
      this.dspLimiter.release.setTargetAtTime(0.14, now, tau);
    }
  }

  private ensureAudioAnalyserConnected(audio: HTMLAudioElement): void {
    if (this.mediaSource) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.analyser) return;
    try {
      this.mediaSource = ctx.createMediaElementSource(audio);
      if (this.dspInputGain) {
        this.mediaSource.connect(this.dspInputGain);
      } else {
        this.mediaSource.connect(this.analyser);
        if (this.stereoTapGain) {
          this.mediaSource.connect(this.stereoTapGain);
        }
        if (this.pshhFilter) {
          this.mediaSource.connect(this.pshhFilter);
        }
        if (this.kickFilter) {
          this.mediaSource.connect(this.kickFilter);
        }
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
      audio.addEventListener('canplay', () => {
        if (this.shouldPlayMp3() && audio.paused && !this.endedFired) {
          this.syncAudioVolume();
          this.safePlayAudio(audio);
        }
      });
      audio.addEventListener('ended', () => {
        if (this.endedFired) return;
        this.endedFired = true;
        this.pendingMp3Play = false;
        this.clearAudioSyncTimer();
        this.onTrackEnded?.();
      });
      this.audioEl = audio;
    }
    if (this.currentAudioUrl !== url) {
      this.audioPlaySeq += 1;
      this.audioEl.pause();
      this.audioEl.src = url;
      this.audioEl.load();
      this.currentAudioUrl = url;
      this.endedFired = false;
    }
    return this.audioEl;
  }

  private isAudioAllowed(): boolean {
    return this.musicVolume > 0;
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
    if (Math.abs(audio.volume - vol) > 0.002) {
      audio.volume = vol;
    }
    const shouldMute = vol <= 0;
    if (audio.muted !== shouldMute) {
      audio.muted = shouldMute;
    }
  }

  public isPlaying(): boolean {
    if (this.playing) return true;
    return Boolean(this.audioEl && !this.audioEl.paused && !this.audioEl.ended);
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(100, Math.round(volume)));
    this.syncAudioVolume();
  }

  private getSynthTotalDuration(id: SynthTrackId): number {
    const data = TRACK_DATA[id];
    const maxLoops = id === 'theme_c' ? 3 : 2;
    const secPerBeat = 60 / data.bpm;
    const loopBeats = data.lead.reduce((sum, [, beats]) => sum + beats, 0);
    return loopBeats * secPerBeat * maxLoops;
  }

  private stopSynth(): void {
    if (this.playing && this.ctx) {
      const totalDur = this.getSynthTotalDuration(this.trackId);
      const heard = Math.max(
        this.synthPausedAtSec,
        Math.min(totalDur, this.synthScheduledSec - Math.max(0, this.nextLeadTime - this.ctx.currentTime)),
      );
      this.synthPausedAtSec = heard;
      this.synthScheduledSec = heard;
    }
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
    const meta = getTetrisTrackMeta(track);
    const trackChanged = this.activeTrackId !== track;
    this.activeTrackId = track;
    if (trackChanged || options?.restart) {
      // Built-in chiptune themes & 8-bit covers ALWAYS stay on exact chiptune tuning;
      // only custom user songs from "Мои песни" use the manual Regular / 8-bit toggle.
      this.audioProfile = isCustomTrackId(track) ? this.customNeonProfile : 'chiptune';
      this.resetRegularBaselines();
    }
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
      this.neonGuitar = 0;
      this.neonGuitarCooldownSec = 0;
      this.neonGuitarFast = 0;
      this.neonGuitarAvg = 4.0;
      this.neonPrevGuitar = 0;
      this.neonMood = 0;
      this.neonSustain = 0;
      this.prevSustainEnergy = 0;
      this.neonStereoWidth = 0;
      this.neonPanRms = 0;
      this.neonPanBass = 0;
      this.neonPanMid = 0;
      this.neonPanHigh = 0;
      this.neonSustainL = 0;
      this.neonSustainR = 0;
      this.prevEnergyL = 0;
      this.prevEnergyR = 0;
      this.resetRegularBaselines();
    }

    if (track === 'off') {
      this.desiredActive = false;
      this.pendingMp3Play = false;
      this.synthScheduledSec = 0;
      this.synthPausedAtSec = 0;
      this.audioPlaySeq += 1;
      this.audioEl?.pause();
      return;
    }
    this.desiredActive = true;
    if (meta?.audioUrl) {
      this.synthScheduledSec = 0;
      this.synthPausedAtSec = 0;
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
          this.safePlayAudio(audio);
        }
      } else {
        this.pendingMp3Play = false;
        audio.pause();
      }
      this.audioSyncTimerId = window.setInterval(() => this.syncAudioVolume(), 750);
      return;
    }

    if (!this.isAudioAllowed()) {
      this.pendingMp3Play = false;
      this.audioEl?.pause();
      return;
    }

    // Switching to a synthesized chiptune track pauses and rewinds any MP3 track
    if (this.audioEl) {
      this.pendingMp3Play = false;
      this.audioPlaySeq += 1;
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
      this.synthScheduledSec = 0;
      this.synthPausedAtSec = 0;
    }
    const startAt = ctx.currentTime + 0.05;
    this.nextLeadTime = startAt;
    this.nextBassTime = startAt;

    if (ctx.state === 'running') {
      this.scheduleLoop();
    }
    this.timerId = window.setInterval(() => this.scheduleLoop(), 80);
  }

  public prepareTrack(track: TetrisTrackId): void {
    this.activeTrackId = track;
    if (track === 'off') return;
    const meta = getTetrisTrackMeta(track);
    if (meta.audioUrl) {
      this.ensureAudioElement(meta.audioUrl);
    }
  }

  public getPlaybackProgress(trackIdOverride?: TetrisTrackId): {
    currentTime: number;
    duration: number;
    ready: boolean;
  } {
    const targetId = trackIdOverride ?? this.activeTrackId;
    if (targetId === 'off') {
      return { currentTime: 0, duration: 0, ready: false };
    }
    const meta = getTetrisTrackMeta(targetId);
    if (meta.audioUrl) {
      const audio =
        this.currentAudioUrl === meta.audioUrl
          ? this.audioEl
          : this.ensureAudioElement(meta.audioUrl);
      if (!audio) {
        return { currentTime: 0, duration: 0, ready: false };
      }
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const currentTime = Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : 0;
      return {
        currentTime: duration > 0 ? Math.min(duration, currentTime) : currentTime,
        duration,
        ready: duration > 0,
      };
    }

    const synthId: SynthTrackId =
      targetId === 'theme_b' || targetId === 'theme_c' ? targetId : 'theme_a';
    const duration = this.getSynthTotalDuration(synthId);
    if (this.lastSynthTrackId !== synthId) {
      return { currentTime: 0, duration, ready: true };
    }
    if (this.playing && this.ctx) {
      const heard = Math.max(
        this.synthPausedAtSec,
        Math.min(duration, this.synthScheduledSec - Math.max(0, this.nextLeadTime - this.ctx.currentTime)),
      );
      this.synthPausedAtSec = heard;
      return { currentTime: heard, duration, ready: true };
    }
    return {
      currentTime: Math.min(duration, Math.max(0, this.synthPausedAtSec)),
      duration,
      ready: true,
    };
  }

  public stop(): void {
    this.desiredActive = false;
    this.pendingMp3Play = false;
    this.audioPlaySeq += 1;
    this.stopSynth();
    this.clearAudioSyncTimer();
    this.audioEl?.pause();
  }

  public resetAudio(): void {
    this.leadIndex = 0;
    this.bassIndex = 0;
    this.leadLoops = 0;
    this.lastSynthTrackId = null;
    this.synthScheduledSec = 0;
    this.synthPausedAtSec = 0;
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

    const returnSilentSample = () => {
      const decayFast = Math.exp(-dt / 0.14);
      const decayDrum = Math.exp(-dt / 0.085);
      const decaySlow = Math.exp(-dt / 0.4);
      this.neonEnergy *= decayFast;
      this.neonBass *= decayFast;
      this.neonMid *= decayFast;
      this.neonHigh *= decayDrum;
      this.neonDrum *= decayDrum;
      this.neonGuitar *= decayDrum;
      this.neonSurge *= decayFast;
      this.neonDriveFast *= decaySlow;
      this.neonMood *= decaySlow;
      this.neonSustain *= decayFast;
      this.neonSustainL *= decayFast;
      this.neonSustainR *= decayFast;
      this.neonStereoWidth *= decaySlow;
      this.neonPanRms *= decayFast;
      this.neonPanBass *= decayFast;
      this.neonPanMid *= decayFast;
      this.neonPanHigh *= decayFast;
      if (this.neonEnergy < 0.001) this.neonEnergy = 0;
      if (this.neonBass < 0.001) this.neonBass = 0;
      if (this.neonMid < 0.001) this.neonMid = 0;
      if (this.neonHigh < 0.001) this.neonHigh = 0;
      if (this.neonDrum < 0.001) this.neonDrum = 0;
      if (this.neonGuitar < 0.001) this.neonGuitar = 0;
      if (this.neonSustain < 0.001) this.neonSustain = 0;
      this.prevSustainEnergy = this.neonEnergy;
      this.prevEnergyL = this.neonEnergy;
      this.prevEnergyR = this.neonEnergy;
      this.neonPrevBass = 0;
      this.neonPrevPshh = 0;
      this.neonPrevGuitar = 0;
      this.neonDrumCooldownSec = 0;
      this.neonGuitarCooldownSec = 0;
      const idleSide: StereoBandLevels = {
        bass: this.neonBass,
        mid: this.neonMid,
        high: this.neonHigh,
        energy: this.neonEnergy,
        drum: this.neonDrum,
        guitar: this.neonGuitar,
        sustain: this.neonSustain,
      };
      return {
        energy: this.neonEnergy,
        bass: this.neonBass,
        mid: this.neonMid,
        high: this.neonHigh,
        drum: this.neonDrum,
        guitar: this.neonGuitar,
        surge: this.neonSurge,
        mood: this.neonMood,
        sustain: this.neonSustain,
        stereoWidth: this.neonStereoWidth,
        stereoPan: 0,
        left: idleSide,
        right: idleSide,
        active: false,
        profile: this.audioProfile,
      };
    };

    const active = this.isPlaying() && this.isAudioAllowed();
    if (!active) {
      return returnSilentSample();
    }

    let rmsLin = 0;
    let bassLin = 0;
    let midLin = 0;
    let hiHarmsLin = 0;
    let kickLin = 0;
    let pshhLin = 0;
    let gotAudio = false;
    const isMp3 = Boolean(
      this.audioEl &&
        !this.audioEl.paused &&
        !this.audioEl.ended &&
        this.audioEl.readyState >= 2 &&
        !this.audioEl.seeking,
    );
    const hasLiveSpectrumCapture = Boolean(
      this.analyser &&
        this.floatFreqData &&
        this.timeData &&
        this.ctx?.state === 'running' &&
        (!isMp3 || this.mediaSource !== null),
    );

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

        // Upper-harmonic chiptune high band: bins 24..64 (~2.1..5.5kHz) captures crisp square-wave highs
        let hiSq = 0;
        const hStart = Math.min(24, fLen);
        const hEnd = Math.min(64, fLen);
        for (let i = hStart; i < hEnd; i++) {
          const m = toLin(this.floatFreqData[i]);
          hiSq += m * m;
        }
        const rawHiHarms = hEnd > hStart ? Math.sqrt(hiSq / (hEnd - hStart)) : 0;

        // 3) Instant 4.8kHz+ high-pass side-chain RMS for hi-hats, cymbals, snares & 8-bit noise drums ("пшыки")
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

        // 4) Low-pass 115Hz side-chain RMS for clean kick-drum isolation on regular music
        let rawKick = 0;
        if (this.kickAnalyser && this.kickTimeData) {
          this.kickAnalyser.getFloatTimeDomainData(this.kickTimeData);
          let kSq = 0;
          const kLen = this.kickTimeData.length;
          for (let i = 0; i < kLen; i++) {
            const v = this.kickTimeData[i];
            kSq += v * v;
          }
          rawKick = Math.sqrt(kSq / kLen);
        }

        // Normalize for slider volume so reactivity matches real loudness at quiet OR loud volume
        const volNorm = isMp3
          ? Math.max(0.008, this.audioEl?.volume ?? 0.9)
          : Math.max(0.012, this.getVolumeScale() * 3.8);

        rmsLin = (rawRms / volNorm) * 100; // 8-bit: ~5..24, regular mastered: ~12..65
        bassLin = (rawBass / volNorm) * 1000; // 8-bit: ~2..58, regular: ~20..120
        midLin = (rawMid / volNorm) * 1000; // 8-bit: ~2..13, regular: ~4..35
        hiHarmsLin = (rawHiHarms / volNorm) * 1000; // upper 2.1..5.5kHz harmonics for chiptune highs
        kickLin = (rawKick / volNorm) * 100; // isolated <=115Hz kick thump
        pshhLin = (rawPshh / volNorm) * 100;

        gotAudio = rmsLin > 0.45;

        // 5) Real stereo L/R balance per band (preserves exact mono when L == R)
        if (
          gotAudio &&
          this.analyserL &&
          this.analyserR &&
          this.floatFreqDataL &&
          this.floatFreqDataR &&
          this.timeDataL &&
          this.timeDataR
        ) {
          this.analyserL.getFloatTimeDomainData(this.timeDataL);
          this.analyserR.getFloatTimeDomainData(this.timeDataR);
          let sumSqL = 0;
          let sumSqR = 0;
          const stLen = Math.min(this.timeDataL.length, this.timeDataR.length);
          for (let i = 0; i < stLen; i++) {
            const vl = this.timeDataL[i];
            const vr = this.timeDataR[i];
            sumSqL += vl * vl;
            sumSqR += vr * vr;
          }
          const rmsL = Math.sqrt(sumSqL / Math.max(1, stLen));
          const rmsR = Math.sqrt(sumSqR / Math.max(1, stLen));

          this.analyserL.getFloatFrequencyData(this.floatFreqDataL);
          this.analyserR.getFloatFrequencyData(this.floatFreqDataR);
          const sfLen = Math.min(this.floatFreqDataL.length, this.floatFreqDataR.length);

          let bSqL = 0;
          let bSqR = 0;
          const sbEnd = Math.min(5, sfLen);
          for (let i = 1; i < sbEnd; i++) {
            const ml = toLin(this.floatFreqDataL[i]);
            const mr = toLin(this.floatFreqDataR[i]);
            bSqL += ml * ml;
            bSqR += mr * mr;
          }
          const bL = sbEnd > 1 ? Math.sqrt(bSqL / (sbEnd - 1)) : 0;
          const bR = sbEnd > 1 ? Math.sqrt(bSqR / (sbEnd - 1)) : 0;

          let mSqL = 0;
          let mSqR = 0;
          const smStart = Math.min(5, sfLen);
          const smEnd = Math.min(28, sfLen);
          for (let i = smStart; i < smEnd; i++) {
            const ml = toLin(this.floatFreqDataL[i]);
            const mr = toLin(this.floatFreqDataR[i]);
            mSqL += ml * ml;
            mSqR += mr * mr;
          }
          const mL = smEnd > smStart ? Math.sqrt(mSqL / (smEnd - smStart)) : 0;
          const mR = smEnd > smStart ? Math.sqrt(mSqR / (smEnd - smStart)) : 0;

          let hSqL = 0;
          let hSqR = 0;
          const shStart = Math.min(28, sfLen);
          const shEnd = Math.min(96, sfLen);
          for (let i = shStart; i < shEnd; i++) {
            const ml = toLin(this.floatFreqDataL[i]);
            const mr = toLin(this.floatFreqDataR[i]);
            hSqL += ml * ml;
            hSqR += mr * mr;
          }
          const hL = shEnd > shStart ? Math.sqrt(hSqL / (shEnd - shStart)) : 0;
          const hR = shEnd > shStart ? Math.sqrt(hSqR / (shEnd - shStart)) : 0;

          const computePan = (lVal: number, rVal: number, eps: number) => {
            const sum = lVal + rVal;
            if (sum < eps) return 0;
            const raw = (lVal - rVal) / sum; // +1 = hard Left, -1 = hard Right
            const absRaw = Math.abs(raw);
            if (absRaw < 0.04) return 0; // clean center dead-zone ignores tiny codec asymmetry
            return Math.sign(raw) * Math.min(1, (absRaw - 0.04) / 0.62);
          };

          const rawPanRms = computePan(rmsL, rmsR, 1e-4);
          const rawPanBass = computePan(bL, bR, 5e-5);
          const rawPanMid = computePan(mL, mR, 2e-5);
          const rawPanHigh = computePan(hL, hR, 1e-5);

          const panRate = lerpRate(0.032);
          this.neonPanRms += (rawPanRms - this.neonPanRms) * panRate;
          this.neonPanBass += (rawPanBass - this.neonPanBass) * panRate;
          this.neonPanMid += (rawPanMid - this.neonPanMid) * panRate;
          this.neonPanHigh += (rawPanHigh - this.neonPanHigh) * lerpRate(0.022);

          const rawWidth = Math.min(
            1,
            Math.max(
              Math.abs(rawPanRms),
              Math.abs(rawPanBass) * 0.9,
              Math.abs(rawPanMid),
              Math.abs(rawPanHigh) * 0.95,
            ),
          );
          const wTau = rawWidth > this.neonStereoWidth ? 0.12 : 0.42;
          this.neonStereoWidth += (rawWidth - this.neonStereoWidth) * lerpRate(wTau);
        }
      } catch {
        gotAudio = false;
      }
    }

    if (gotAudio) {
      // Strictly manual toggle ONLY for custom songs ("Мои песни");
      // all built-in tracks (classic themes & 8-bit covers) ALWAYS use 'chiptune' tuning.
      this.audioProfile = isCustomTrackId(this.activeTrackId) ? this.customNeonProfile : 'chiptune';

      if (this.audioProfile === 'regular') {
        // --- REGULAR ROCK/POP/GUITAR MUSIC: FULL-SPECTRUM AGC + PEAK-SENSITIVE GUITAR/DRUM FLUX ---
        // Splits the mix into guitar/rock bands:
        // - chugLin   (bins  1..4  ~86..344Hz): palm-muted riffs, power-chord body & bass
        // - crunchLin (bins  4..23 ~344..2000Hz): guitar fundamentals, riffs & vocals
        // - biteLin   (bins 24..64 ~2000..5600Hz): guitar distortion harmonics, solos & snare crack
        // - kickLin   (<=115Hz LP side-chain) + pshhLin (>=4.8kHz HP side-chain)
        const fLen = this.floatFreqData ? this.floatFreqData.length : 0;
        const toLin = (db: number) => (Number.isFinite(db) && db > -110 ? Math.pow(10, db / 20) : 0);
        const volNorm = isMp3
          ? Math.max(0.008, this.audioEl?.volume ?? 0.9)
          : Math.max(0.012, this.getVolumeScale() * 3.8);

        let crunchLin = midLin;
        let biteLin = pshhLin * 0.7;
        let lowMax = 0;
        let crunchMax = 0;
        let biteMax = 0;
        let highMax = 0;
        let lowAvg = 0;
        let crunchAvg = 0;
        let biteAvg = 0;
        let highAvg = 0;

        if (this.floatFreqData && fLen > 65) {
          let crSq = 0;
          const crEnd = Math.min(24, fLen);
          for (let i = 4; i < crEnd; i++) {
            const m = toLin(this.floatFreqData[i]);
            crSq += m * m;
          }
          crunchLin = crEnd > 4 ? (Math.sqrt(crSq / (crEnd - 4)) / volNorm) * 1000 : midLin;

          let biSq = 0;
          const biEnd = Math.min(65, fLen);
          for (let i = 24; i < biEnd; i++) {
            const m = toLin(this.floatFreqData[i]);
            biSq += m * m;
          }
          biteLin = biEnd > 24 ? (Math.sqrt(biSq / (biEnd - 24)) / volNorm) * 1000 : pshhLin * 0.7;

          if (!this.regPrevSpec || this.regPrevSpec.length !== fLen) {
            this.regPrevSpec = new Float32Array(fLen);
            this.regHasPrevSpec = false;
          }
          const hiEnd = Math.min(128, fLen);
          for (let i = 1; i < hiEnd; i++) {
            const mag = toLin(this.floatFreqData[i]);
            const comp = Math.log1p((mag / volNorm) * 450);
            if (this.regHasPrevSpec) {
              const d = comp - this.regPrevSpec[i];
              if (d > 0) {
                if (i < 5) {
                  lowAvg += d;
                  if (d > lowMax) lowMax = d;
                } else if (i < 24) {
                  crunchAvg += d;
                  if (d > crunchMax) crunchMax = d;
                } else if (i < 65) {
                  biteAvg += d;
                  if (d > biteMax) biteMax = d;
                } else {
                  highAvg += d;
                  if (d > highMax) highMax = d;
                }
              }
            }
            this.regPrevSpec[i] = comp;
          }
          this.regHasPrevSpec = true;
        }

        const chugLin = bassLin;
        // Blend band average + peak bin so single guitar notes, solos & pick attacks NEVER get diluted
        const lowF = (lowAvg / 4) * 0.6 + lowMax * 0.4;
        const crunchF = (crunchAvg / 19) * 0.45 + crunchMax * 0.55;
        const biteF = (biteAvg / 41) * 0.45 + biteMax * 0.55;
        const highF = (highAvg / 63) * 0.55 + highMax * 0.45;
        const totalFlux = lowF * 0.3 + crunchF * 0.32 + biteF * 0.26 + highF * 0.12;

        // Fast-attack, gentle-decay AGC ceilings & floors across every band (reacts even in clean guitar intros!)
        if (rmsLin > 2.0) {
          this.regRmsPeak = Math.max(22, this.regRmsPeak + (rmsLin - this.regRmsPeak) * lerpRate(rmsLin > this.regRmsPeak ? 0.22 : 12.0));
          this.regChugPeak = Math.max(36, this.regChugPeak + (chugLin - this.regChugPeak) * lerpRate(chugLin > this.regChugPeak ? 0.2 : 12.0));
          this.regCrunchPeak = Math.max(9.5, this.regCrunchPeak + (crunchLin - this.regCrunchPeak) * lerpRate(crunchLin > this.regCrunchPeak ? 0.2 : 12.0));
          this.regBitePeak = Math.max(4.0, this.regBitePeak + (biteLin - this.regBitePeak) * lerpRate(biteLin > this.regBitePeak ? 0.18 : 11.0));
          this.regPshhPeak = Math.max(5.5, this.regPshhPeak + (pshhLin - this.regPshhPeak) * lerpRate(pshhLin > this.regPshhPeak ? 0.2 : 12.0));
          this.regKickPeak = Math.max(24, this.regKickPeak + (kickLin - this.regKickPeak) * lerpRate(kickLin > this.regKickPeak ? 0.18 : 10.0));

          this.regRmsFloor = Math.max(4, Math.min(this.regRmsPeak * 0.3, this.regRmsFloor + (rmsLin - this.regRmsFloor) * lerpRate(rmsLin < this.regRmsFloor ? 0.45 : 14.0)));
          this.regChugFloor = Math.max(8, Math.min(this.regChugPeak * 0.3, this.regChugFloor + (chugLin - this.regChugFloor) * lerpRate(chugLin < this.regChugFloor ? 0.45 : 14.0)));
          this.regCrunchFloor = Math.max(1.8, Math.min(this.regCrunchPeak * 0.28, this.regCrunchFloor + (crunchLin - this.regCrunchFloor) * lerpRate(crunchLin < this.regCrunchFloor ? 0.45 : 14.0)));
          this.regBiteFloor = Math.max(0.6, Math.min(this.regBitePeak * 0.25, this.regBiteFloor + (biteLin - this.regBiteFloor) * lerpRate(biteLin < this.regBiteFloor ? 0.45 : 14.0)));
        }

        // Kick & snare envelopes + rolling spectral flux mean/std
        this.regKickFast += (kickLin - this.regKickFast) * lerpRate(kickLin > this.regKickFast ? 0.008 : 0.055);
        this.regKickAvg += (kickLin - this.regKickAvg) * lerpRate(kickLin < this.regKickAvg ? 0.12 : 0.26);
        const kickJump = Math.max(0, (this.regKickFast - this.regKickAvg * 1.14) / Math.max(7, this.regKickAvg * 0.56));
        const kickDiff = Math.max(0, this.regKickFast - this.regPrevKick);
        this.regPrevKick = this.regKickFast;

        this.regPshhFast += (pshhLin - this.regPshhFast) * lerpRate(pshhLin > this.regPshhFast ? 0.008 : 0.045);
        this.regPshhAvg += (pshhLin - this.regPshhAvg) * lerpRate(pshhLin < this.regPshhAvg ? 0.1 : 0.24);
        const pshhJump = Math.max(0, (this.regPshhFast - this.regPshhAvg * 1.2) / Math.max(1.5, this.regPshhAvg * 0.62));

        this.regFluxHist[this.regHistIdx] = totalFlux;
        this.regHistIdx = (this.regHistIdx + 1) % this.regFluxHist.length;
        if (this.regHistCount < this.regFluxHist.length) this.regHistCount++;

        let fSum = 0;
        let fSq = 0;
        for (let i = 0; i < this.regHistCount; i++) {
          const v = this.regFluxHist[i];
          fSum += v;
          fSq += v * v;
        }
        const invN = 1 / Math.max(1, this.regHistCount);
        const fMean = fSum * invN;
        const fStd = Math.sqrt(Math.max(0, fSq * invN - fMean * fMean));

        // Guitar pick attacks + riffs + drums ALL fire the lively accent envelope (matching 8-bit energy!)
        const fluxAccent = Math.max(
          0,
          Math.min(1, (totalFlux - (fMean + fStd * 0.85)) / Math.max(0.08, fStd * 1.55 + fMean * 0.35)),
        );
        const kickAccent = Math.max(0, Math.min(1, kickJump * 0.92 + (kickDiff / Math.max(6, this.regKickAvg * 0.36)) * 0.42));
        const snareAccent = Math.max(0, Math.min(1, pshhJump * 0.85));
        const accent = Math.max(0, Math.min(1, Math.max(fluxAccent * 0.96, kickAccent * 0.95, snareAccent * 0.88)));

        this.neonDrumCooldownSec = Math.max(0, this.neonDrumCooldownSec - dt);
        if (accent > 0.3 && (this.neonDrumCooldownSec <= 0 || accent > this.neonDrum + 0.28)) {
          this.neonDrum = Math.max(this.neonDrum, accent);
          this.neonDrumCooldownSec = 0.1;
        } else {
          this.neonDrum += (accent * 0.4 - this.neonDrum) * lerpRate(0.09);
        }

        // Dedicated second neon burst: electric guitar / lead riff attacks (~344Hz–5.6kHz, distinct from kick/hats)
        const guitarLin = crunchLin * 0.58 + biteLin * 0.42;
        const guitarFlux = crunchF * 0.56 + biteF * 0.44;
        this.regGuitarFluxAvg += (guitarFlux - this.regGuitarFluxAvg) * lerpRate(guitarFlux < this.regGuitarFluxAvg ? 0.14 : 0.32);
        this.neonGuitarFast += (guitarLin - this.neonGuitarFast) * lerpRate(guitarLin > this.neonGuitarFast ? 0.01 : 0.056);
        this.neonGuitarAvg += (guitarLin - this.neonGuitarAvg) * lerpRate(guitarLin < this.neonGuitarAvg ? 0.12 : 0.28);
        const gEnvJump = Math.max(0, (this.neonGuitarFast - this.neonGuitarAvg * 1.1) / Math.max(2.0, this.neonGuitarAvg * 0.44));
        const gFluxJump = Math.max(0, (guitarFlux - this.regGuitarFluxAvg * 1.16) / Math.max(0.12, this.regGuitarFluxAvg * 0.82));
        const kickSuppress = kickAccent > 0.65 && gFluxJump < 0.28 ? 0.42 : 1;
        const guitarCand = Math.max(0, Math.min(1, Math.max(gFluxJump * 0.96, gEnvJump * 0.9) * kickSuppress));
        this.neonGuitarCooldownSec = Math.max(0, this.neonGuitarCooldownSec - dt);
        if (guitarCand > 0.26 && (this.neonGuitarCooldownSec <= 0 || guitarCand > this.neonGuitar + 0.24)) {
          this.neonGuitar = Math.max(this.neonGuitar, guitarCand);
          this.neonGuitarCooldownSec = 0.105;
        } else {
          this.neonGuitar *= Math.exp(-dt / 0.095);
        }

        // Full-song perceptual Drive (Blue -> Orange -> Red): 42% power + 40% GUITAR (crunch+bite) + 18% chug
        const rmsLo = Math.sqrt(Math.max(14, this.regRmsPeak * 0.36));
        const rmsHi = Math.sqrt(Math.max(26, this.regRmsPeak * 0.85));
        const chLo = Math.sqrt(Math.max(14, this.regChugPeak * 0.3));
        const chHi = Math.sqrt(Math.max(28, this.regChugPeak * 0.86));
        const crLo = Math.sqrt(Math.max(4.5, this.regCrunchPeak * 0.24));
        const crHi = Math.sqrt(Math.max(10, this.regCrunchPeak * 0.82));
        const biLo = Math.sqrt(Math.max(1.8, this.regBitePeak * 0.2));
        const biHi = Math.sqrt(Math.max(4.5, this.regBitePeak * 0.8));

        const powerScore = Math.max(0, Math.min(1, (Math.sqrt(rmsLin) - rmsLo) / (rmsHi - rmsLo)));
        const chugScore = Math.max(0, Math.min(1, (Math.sqrt(chugLin) - chLo) / (chHi - chLo)));
        const crunchScore = Math.max(0, Math.min(1, (Math.sqrt(crunchLin) - crLo) / (crHi - crLo)));
        const biteScore = Math.max(0, Math.min(1, (Math.sqrt(biteLin) - biLo) / (biHi - biLo)));
        const guitarWall = Math.max(0, Math.min(1, crunchScore * 0.58 + biteScore * 0.42));

        const rawHeavy = Math.max(0, Math.min(1, powerScore * 0.42 + guitarWall * 0.4 + chugScore * 0.18));
        const driveTau = rawHeavy > this.neonDriveFast ? 0.16 : 0.3;
        this.neonDriveFast += (rawHeavy - this.neonDriveFast) * lerpRate(driveTau);
        this.neonMood = Math.max(0, Math.min(1, this.neonDriveFast));

        // Continuous AGC bands reacting to guitars, bass & drums across the ENTIRE song (even quiet clean intros!)
        const bassRaw = Math.max(
          0,
          Math.min(
            1,
            ((chugLin - this.regChugFloor) / Math.max(18, this.regChugPeak * 0.82 - this.regChugFloor)) * 0.72 +
              kickJump * 0.45,
          ),
        );
        const crFloorSqrt = Math.sqrt(this.regCrunchFloor);
        const crPeakSqrt = Math.sqrt(Math.max(this.regCrunchFloor + 0.5, this.regCrunchPeak * 0.86));
        const crunchNorm = Math.max(0, Math.min(1, (Math.sqrt(crunchLin) - crFloorSqrt) / Math.max(0.6, crPeakSqrt - crFloorSqrt)));

        const biFloorSqrt = Math.sqrt(this.regBiteFloor);
        const biPeakSqrt = Math.sqrt(Math.max(this.regBiteFloor + 0.3, this.regBitePeak * 0.82));
        const biteNorm = Math.max(0, Math.min(1, (Math.sqrt(biteLin) - biFloorSqrt) / Math.max(0.5, biPeakSqrt - biFloorSqrt)));

        const midRaw = Math.max(0, Math.min(1, crunchNorm * 0.58 + biteNorm * 0.42 + fluxAccent * 0.24));
        const highRaw = Math.max(
          0,
          Math.min(
            1,
            biteNorm * 0.55 + Math.min(1, pshhLin / Math.max(3.5, this.regPshhPeak * 0.8)) * 0.35 + snareAccent * 0.42,
          ),
        );
        const energyRaw = Math.max(0, Math.min(1, this.neonMood * 0.42 + midRaw * 0.34 + bassRaw * 0.24));
        const surgeRaw = Math.max(
          0,
          Math.min(1, this.neonMood * 0.88 + Math.max(0, rawHeavy - this.neonMood) * 0.38 + this.neonDrum * 0.2),
        );

        this.neonBass += (bassRaw - this.neonBass) * (bassRaw > this.neonBass ? lerpRate(0.016) : lerpRate(0.1));
        this.neonMid += (midRaw - this.neonMid) * (midRaw > this.neonMid ? lerpRate(0.018) : lerpRate(0.1));
        this.neonHigh += (highRaw - this.neonHigh) * (highRaw > this.neonHigh ? lerpRate(0.014) : lerpRate(0.075));
        this.neonEnergy += (energyRaw - this.neonEnergy) * (energyRaw > this.neonEnergy ? lerpRate(0.022) : lerpRate(0.12));
        this.neonSurge += (surgeRaw - this.neonSurge) * (surgeRaw > this.neonSurge ? lerpRate(0.08) : lerpRate(0.24));
      } else {
        // --- 1. Sustained multi-instrument power ("шквал" & Drive color: Blue -> Orange -> Red) ---
        // Calibrated to exact Web Audio Blackman-windowed FFT + time-domain RMS measurements across 8-bit tracks.
        // Never uses a rising floor that would cancel out long choruses after 3 seconds!
        const powerScore = Math.max(0, Math.min(1, (rmsLin - 4.0) / 13.5)); // <=4 quiet/blue, ~11 mid, >=17.5 full
        const richnessScore = Math.max(0, Math.min(1, (midLin - 2.4) / 4.8)); // <=2.4 sparse intro, >=7.2 dense wall of sound
        const bassDrive = Math.max(0, Math.min(1, (bassLin - 6.0) / 18.0)); // <=6 light, >=24 heavy low-end
        const rawHeavy = Math.max(0, Math.min(1, powerScore * 0.45 + richnessScore * 0.4 + bassDrive * 0.15));

        const driveTau = rawHeavy > this.neonDriveFast ? 0.14 : 0.28;
        this.neonDriveFast += (rawHeavy - this.neonDriveFast) * lerpRate(driveTau);
        this.neonMood = Math.max(0, Math.min(1, this.neonDriveFast));

        // --- 2. Crisp 8-bit "пшык" noise drum + kick transient detector (with short cooldown) ---
        const chiptuneHighLin = Math.max(pshhLin, hiHarmsLin * 1.35);
        this.neonDrumCooldownSec = Math.max(0, this.neonDrumCooldownSec - dt);
        const pshhTau = pshhLin < this.neonPshhAvg ? 0.08 : 0.22;
        this.neonPshhAvg += (pshhLin - this.neonPshhAvg) * lerpRate(pshhTau);
        const kickTau = bassLin < this.neonKickAvg ? 0.09 : 0.24;
        this.neonKickAvg += (bassLin - this.neonKickAvg) * lerpRate(kickTau);

        const pshhJump = Math.max(
          0,
          (pshhLin - this.neonPshhAvg * 1.12) / Math.max(0.45, this.neonPshhAvg * 0.52),
        );
        const pshhFlux = Math.max(
          0,
          (pshhLin - this.neonPrevPshh) / Math.max(0.6, this.neonPrevPshh * 0.42),
        );
        const kickJump = Math.max(
          0,
          (bassLin - this.neonKickAvg * 1.18) / Math.max(10, this.neonKickAvg * 0.55),
        );
        const kickFlux = Math.max(
          0,
          (bassLin - this.neonPrevBass) / Math.max(12, this.neonPrevBass * 0.5),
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

        // Dedicated second neon burst for 8-bit lead melody / guitar riff notes (~430–2410Hz, distinct from kick & "пшык")
        this.neonGuitarFast += (midLin - this.neonGuitarFast) * lerpRate(midLin > this.neonGuitarFast ? 0.012 : 0.055);
        this.neonGuitarAvg += (midLin - this.neonGuitarAvg) * lerpRate(midLin < this.neonGuitarAvg ? 0.12 : 0.28);
        const gJump = Math.max(0, (this.neonGuitarFast - this.neonGuitarAvg * 1.1) / Math.max(1.2, this.neonGuitarAvg * 0.44));
        const gFlux = Math.max(0, (midLin - this.neonPrevGuitar) / Math.max(1.4, this.neonPrevGuitar * 0.4));
        this.neonPrevGuitar = midLin;
        const gDrumSuppress = drumCandidate > 0.7 && gFlux < 0.22 ? 0.45 : 1;
        const guitarCand = Math.max(0, Math.min(1, Math.max(gJump * 0.94, gFlux * 0.88) * gDrumSuppress));
        this.neonGuitarCooldownSec = Math.max(0, this.neonGuitarCooldownSec - dt);
        if (guitarCand > 0.28 && (this.neonGuitarCooldownSec <= 0 || guitarCand > this.neonGuitar + 0.24)) {
          this.neonGuitar = Math.max(this.neonGuitar, guitarCand);
          this.neonGuitarCooldownSec = 0.1;
        } else {
          this.neonGuitar *= Math.exp(-dt / 0.095);
        }

        // --- 3. Bass, mid, high & sustained surge (holds bright for the ENTIRE duration of a heavy section!) ---
        const bassRaw = Math.max(0, Math.min(1, (bassLin - 3.5) / 22.0 + kickJump * 0.58));
        const midRaw = Math.max(0, Math.min(1, (midLin - 1.4) / 7.5 + gJump * 0.22));
        const highRaw = Math.max(0, Math.min(1, pshhJump * 0.65 + Math.min(1, chiptuneHighLin / 5.5) * 0.52));
        const energyRaw = Math.max(0, Math.min(1, this.neonMood * 0.62 + bassRaw * 0.38));
        const surgeRaw = Math.max(0, Math.min(1, this.neonMood * 0.95 + Math.max(0, rawHeavy - this.neonMood) * 0.35));

        this.neonBass += (bassRaw - this.neonBass) * (bassRaw > this.neonBass ? lerpRate(0.018) : lerpRate(0.12));
        this.neonMid += (midRaw - this.neonMid) * (midRaw > this.neonMid ? lerpRate(0.024) : lerpRate(0.11));
        this.neonHigh += (highRaw - this.neonHigh) * (highRaw > this.neonHigh ? lerpRate(0.012) : lerpRate(0.075));
        this.neonEnergy += (energyRaw - this.neonEnergy) * (energyRaw > this.neonEnergy ? lerpRate(0.03) : lerpRate(0.16));
        this.neonSurge += (surgeRaw - this.neonSurge) * (surgeRaw > this.neonSurge ? lerpRate(0.09) : lerpRate(0.26));
      }
    } else {
      // If spectrum capture works and measured silence, OR audio is buffering/suspended, decay cleanly to 0 (never animate in silence!)
      const canUseFallbackBeat =
        !hasLiveSpectrumCapture &&
        isMp3 &&
        Boolean(this.audioEl && !this.audioEl.paused && this.audioEl.readyState >= 2 && !this.audioEl.seeking) &&
        this.ctx?.state === 'running' &&
        this.mediaSource === null;

      if (!canUseFallbackBeat) {
        return returnSilentSample();
      }

      // Fallback beat pulse ONLY when browser strictly blocks MediaElement spectrum capture on an actively playing <audio>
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
      this.neonGuitar += (Math.min(1, offBeat * 0.9) - this.neonGuitar) * lerpRate(0.03);
      this.neonEnergy += (targetEnergy - this.neonEnergy) * lerpRate(0.07);
      this.neonSurge += (targetSurge - this.neonSurge) * lerpRate(0.18);
      this.neonMood += (0.14 - this.neonMood) * lerpRate(0.6);
      this.neonStereoWidth += (0 - this.neonStereoWidth) * lerpRate(0.3);
      this.neonPanRms += (0 - this.neonPanRms) * lerpRate(0.15);
      this.neonPanBass += (0 - this.neonPanBass) * lerpRate(0.15);
      this.neonPanMid += (0 - this.neonPanMid) * lerpRate(0.15);
      this.neonPanHigh += (0 - this.neonPanHigh) * lerpRate(0.15);
    }

    // Derive true L/R band levels by tilting calibrated mono bands with real measured panning.
    // On mono audio (pan = 0), both sides match identically; on stereo mixes each driver follows its real side.
    const stereoSplit = (val: number, pan: number): [number, number] => {
      if (Math.abs(pan) < 0.005) return [val, val];
      const lGain = pan >= 0 ? 1 + pan * 0.28 : Math.max(0.08, 1 + pan * 0.92);
      const rGain = pan <= 0 ? 1 - pan * 0.28 : Math.max(0.08, 1 - pan * 0.92);
      return [Math.min(1, val * lGain), Math.min(1, val * rGain)];
    };

    const [bassL, bassR] = stereoSplit(this.neonBass, this.neonPanBass);
    const [midL, midR] = stereoSplit(this.neonMid, this.neonPanMid);
    const [highL, highR] = stereoSplit(this.neonHigh, this.neonPanHigh);
    const [energyL, energyR] = stereoSplit(this.neonEnergy, this.neonPanRms);
    const drumPan = this.neonPanBass * 0.45 + this.neonPanHigh * 0.4 + this.neonPanMid * 0.15;
    const [drumL, drumR] = stereoSplit(this.neonDrum, drumPan);
    const [guitarL, guitarR] = stereoSplit(this.neonGuitar, this.neonPanMid);

    // Measure true sustained held notes (active steady energy without sharp drum/transient spikes)
    const calcSustain = (curE: number, prevE: number, curDrum: number, curSus: number) => {
      const slope = Math.abs(curE - prevE) / Math.max(0.008, dt);
      const steadyMask = Math.max(0, 1 - slope * 0.48) * Math.max(0, 1 - curDrum * 0.85);
      const rawSus =
        curE > 0.18
          ? Math.min(1, ((curE - 0.16) / 0.5) * (0.42 + 0.58 * steadyMask))
          : 0;
      const tau = rawSus > curSus ? 0.22 : 0.16;
      return Math.max(0, Math.min(1, curSus + (rawSus - curSus) * lerpRate(tau)));
    };

    this.neonSustain = calcSustain(this.neonEnergy, this.prevSustainEnergy, this.neonDrum, this.neonSustain);
    this.prevSustainEnergy = this.neonEnergy;
    this.neonSustainL = calcSustain(energyL, this.prevEnergyL, drumL, this.neonSustainL);
    this.prevEnergyL = energyL;
    this.neonSustainR = calcSustain(energyR, this.prevEnergyR, drumR, this.neonSustainR);
    this.prevEnergyR = energyR;

    // Convert internal pan (+1 left, -1 right) to screen left-to-right (-1 left, 0 center, +1 right)
    const stereoPan = Math.max(
      -1,
      Math.min(1, -(this.neonPanRms * 0.45 + this.neonPanMid * 0.3 + this.neonPanHigh * 0.25)),
    );

    return {
      energy: this.neonEnergy,
      bass: this.neonBass,
      mid: this.neonMid,
      high: this.neonHigh,
      drum: this.neonDrum,
      guitar: this.neonGuitar,
      surge: this.neonSurge,
      mood: this.neonMood,
      sustain: this.neonSustain,
      stereoWidth: this.neonStereoWidth,
      stereoPan,
      left: {
        bass: bassL,
        mid: midL,
        high: highL,
        energy: energyL,
        drum: drumL,
        guitar: guitarL,
        sustain: this.neonSustainL,
      },
      right: {
        bass: bassR,
        mid: midR,
        high: highR,
        energy: energyR,
        drum: drumR,
        guitar: guitarR,
        sustain: this.neonSustainR,
      },
      active: true,
      profile: this.audioProfile,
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
    if (this.kickAnalyser) {
      try {
        this.kickAnalyser.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.kickAnalyser = null;
    }
    if (this.kickFilter) {
      try {
        this.kickFilter.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.kickFilter = null;
    }
    if (this.analyserL) {
      try {
        this.analyserL.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.analyserL = null;
    }
    if (this.analyserR) {
      try {
        this.analyserR.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.analyserR = null;
    }
    if (this.channelSplitter) {
      try {
        this.channelSplitter.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.channelSplitter = null;
    }
    if (this.stereoTapGain) {
      try {
        this.stereoTapGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.stereoTapGain = null;
    }
    if (this.pshhSilentGain) {
      try {
        this.pshhSilentGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.pshhSilentGain = null;
    }
    if (this.dspUnsubscribe) {
      this.dspUnsubscribe();
      this.dspUnsubscribe = null;
    }
    const dspNodes: (AudioNode | null)[] = [
      this.dspInputGain,
      this.dspPreamp,
      ...this.dspEqBands,
      this.dspBassFilter,
      this.dspTrebleFilter,
      this.dspMsSplitter,
      this.dspMidSum,
      this.dspSideL,
      this.dspSideR,
      this.dspSideGain,
      this.dspSideNeg,
      this.dspOutL,
      this.dspOutR,
      this.dspMsMerger,
      this.dspLimiter,
      this.dspOutputGain,
    ];
    for (const node of dspNodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.dspInputGain = null;
    this.dspPreamp = null;
    this.dspEqBands = [];
    this.dspBassFilter = null;
    this.dspTrebleFilter = null;
    this.dspMsSplitter = null;
    this.dspMidSum = null;
    this.dspSideL = null;
    this.dspSideR = null;
    this.dspSideGain = null;
    this.dspSideNeg = null;
    this.dspOutL = null;
    this.dspOutR = null;
    this.dspMsMerger = null;
    this.dspLimiter = null;
    this.dspOutputGain = null;
    this.floatFreqData = null;
    this.floatFreqDataL = null;
    this.floatFreqDataR = null;
    this.timeData = null;
    this.timeDataL = null;
    this.timeDataR = null;
    this.pshhTimeData = null;
    this.kickTimeData = null;
    this.regPrevSpec = null;
    this.regHasPrevSpec = false;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
      this.audioEl = null;
      this.currentAudioUrl = null;
    }
    this.unbindUnlockListeners();
    if (this.ctx && this.onCtxStateChange) {
      this.ctx.removeEventListener('statechange', this.onCtxStateChange);
      this.onCtxStateChange = null;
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
    if (this.ctx.state !== 'running') return;
    const data = TRACK_DATA[this.trackId];
    const secPerBeat = 60 / data.bpm;
    const horizon = this.ctx.currentTime + 0.45;
    const maxLoops = this.trackId === 'theme_c' ? 3 : 2;

    while (this.nextLeadTime < horizon) {
      const [midi, beats] = data.lead[this.leadIndex];
      const dur = beats * secPerBeat;
      this.scheduleNote(midi, this.nextLeadTime, dur, 'square', 0.55);
      this.nextLeadTime += dur;
      this.synthScheduledSec += dur;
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
  customTracks: readonly CustomTrackEntry[];
  customNeonProfile: NeonAudioProfile;
}

const ACCEPTED_AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus|mp4)$/i;

let customTracks: CustomTrackEntry[] = [];
let customUnloadBound = false;

function revokeCustomTrackUrls(): void {
  for (const entry of customTracks) {
    try {
      URL.revokeObjectURL(entry.audioUrl);
    } catch {
      // Ignore revoke failures
    }
  }
  customTracks = [];
}

function ensureCustomUnloadCleanup(): void {
  if (customUnloadBound || typeof window === 'undefined') return;
  customUnloadBound = true;
  window.addEventListener('pagehide', revokeCustomTrackUrls);
}

function formatCustomTrackNames(
  fileName: string,
  slot: number,
): { label: string; shortLabel: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^./\\]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const base = withoutExt || `Моя песня ${slot}`;
  const label = base.length > 160 ? `${base.slice(0, 157).trimEnd()}…` : base;
  const shortLabel = base.length > 26 ? `${base.slice(0, 23).trimEnd()}…` : base;
  const sepMatch = base.match(/^(.+?)\s+[—–-]\s+(.+)$/);
  let artist = 'Моя музыка';
  if (sepMatch) {
    const candidate = sepMatch[1].trim();
    if (candidate && !/^\d{1,3}$/.test(candidate)) {
      artist = candidate.length > 160 ? `${candidate.slice(0, 157).trimEnd()}…` : candidate;
    }
  }
  return { label, shortLabel, artist };
}

function decodeTextBytes(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 1) {
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      }
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
      }
      return new TextDecoder('utf-16le').decode(bytes);
    }
    if (encoding === 2) return new TextDecoder('utf-16be').decode(bytes);
    if (encoding === 3) return new TextDecoder('utf-8').decode(bytes);
    return new TextDecoder('iso-8859-1').decode(bytes);
  } catch {
    return '';
  }
}

function parseEmbeddedArtistFromBuffer(buf: ArrayBuffer): string | null {
  const u8 = new Uint8Array(buf);
  const view = new DataView(buf);
  if (u8.length < 16) return null;

  // 1) ID3v2 (MP3 / WAV / some FLAC)
  if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
    const ver = u8[3];
    const tagSize =
      ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
    const limit = Math.min(u8.length, 10 + tagSize);
    let pos = 10;
    let fallbackArtist = '';
    while (pos + 10 <= limit) {
      const id = String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
      if (id === '\0\0\0\0') break;
      const frameSize =
        ver === 4
          ? ((u8[pos + 4] & 0x7f) << 21) |
            ((u8[pos + 5] & 0x7f) << 14) |
            ((u8[pos + 6] & 0x7f) << 7) |
            (u8[pos + 7] & 0x7f)
          : view.getUint32(pos + 4, false);
      if (frameSize <= 0 || pos + 10 + frameSize > limit) break;
      if (id === 'TPE1' || id === 'TPE2') {
        const encoding = u8[pos + 10];
        const raw = decodeTextBytes(u8.subarray(pos + 11, pos + 10 + frameSize), encoding)
          .replace(/\0/g, '')
          .trim();
        if (raw) {
          if (id === 'TPE1') return raw.length > 160 ? `${raw.slice(0, 157).trimEnd()}…` : raw;
          if (!fallbackArtist) fallbackArtist = raw;
        }
      }
      pos += 10 + frameSize;
    }
    if (fallbackArtist) {
      return fallbackArtist.length > 160 ? `${fallbackArtist.slice(0, 157).trimEnd()}…` : fallbackArtist;
    }
  }

  // 2) FLAC Vorbis comment block (type 4)
  if (u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) {
    let pos = 4;
    const utf8 = new TextDecoder('utf-8');
    while (pos + 4 <= u8.length) {
      const header = u8[pos];
      const isLast = (header & 0x80) !== 0;
      const blockType = header & 0x7f;
      const blockLen = (u8[pos + 1] << 16) | (u8[pos + 2] << 8) | u8[pos + 3];
      const bodyStart = pos + 4;
      const bodyEnd = bodyStart + blockLen;
      if (blockType === 4 && bodyEnd <= u8.length && blockLen >= 8) {
        let p = bodyStart;
        const vendorLen = view.getUint32(p, true);
        p += 4 + vendorLen;
        if (p + 4 <= bodyEnd) {
          const count = view.getUint32(p, true);
          p += 4;
          let fallbackArtist = '';
          for (let i = 0; i < count && p + 4 <= bodyEnd; i++) {
            const len = view.getUint32(p, true);
            p += 4;
            if (p + len > bodyEnd) break;
            const entry = utf8.decode(u8.subarray(p, p + len));
            p += len;
            const eq = entry.indexOf('=');
            if (eq > 0) {
              const key = entry.slice(0, eq).toUpperCase();
              const val = entry.slice(eq + 1).trim();
              if (val) {
                if (key === 'ARTIST') return val.length > 160 ? `${val.slice(0, 157).trimEnd()}…` : val;
                if (key === 'ALBUMARTIST' && !fallbackArtist) fallbackArtist = val;
              }
            }
          }
          if (fallbackArtist) {
            return fallbackArtist.length > 160 ? `${fallbackArtist.slice(0, 157).trimEnd()}…` : fallbackArtist;
          }
        }
        break;
      }
      if (isLast || bodyEnd > u8.length) break;
      pos = bodyEnd;
    }
  }

  // 3) Lightweight MP4/M4A ©ART atom scan
  for (let i = 0; i + 24 < u8.length; i++) {
    if (u8[i] === 0xa9 && u8[i + 1] === 0x41 && u8[i + 2] === 0x52 && u8[i + 3] === 0x54) {
      const dataPos = i + 4;
      if (
        dataPos + 16 < u8.length &&
        u8[dataPos + 4] === 0x64 &&
        u8[dataPos + 5] === 0x61 &&
        u8[dataPos + 6] === 0x74 &&
        u8[dataPos + 7] === 0x61
      ) {
        const size = view.getUint32(dataPos, false);
        if (size > 16 && dataPos + size <= u8.length) {
          const val = new TextDecoder('utf-8').decode(u8.subarray(dataPos + 16, dataPos + size)).trim();
          if (val) return val.length > 160 ? `${val.slice(0, 157).trimEnd()}…` : val;
        }
      }
    }
  }

  return null;
}

function hydrateCustomTrackArtist(file: File, targetId: CustomTrackId, expectedUrl: string): void {
  try {
    void file
      .slice(0, 262144)
      .arrayBuffer()
      .then((buf) => {
        const parsedArtist = parseEmbeddedArtistFromBuffer(buf);
        if (!parsedArtist) return;
        const idx = customTracks.findIndex((t) => t.id === targetId && t.audioUrl === expectedUrl);
        if (idx === -1 || customTracks[idx].artist === parsedArtist) return;
        const nextTracks = [...customTracks];
        nextTracks[idx] = { ...nextTracks[idx], artist: parsedArtist };
        customTracks = nextTracks;
        updateMusicState({ customTracks }, { restart: false });
      })
      .catch(() => {
        // Ignore unreadable metadata headers
      });
  } catch {
    // Ignore slice errors
  }
}

function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return ACCEPTED_AUDIO_EXT_RE.test(file.name);
}

const initialBuiltInTrack = loadSavedTetrisTrack();
let lastBuiltInTrackId: TetrisTrackId = initialBuiltInTrack === 'off' ? 'theme_a' : initialBuiltInTrack;
const initialVol = loadSavedTetrisVolume();
let lastNonZeroVolume = initialVol > 0 ? initialVol : 65;

let musicState: TetrisMusicState = {
  trackId: initialBuiltInTrack,
  musicVolume: initialVol,
  musicPaused: false,
  speakersMode: false,
  tetrisMounted: false,
  tetrisPlaying: false,
  isPlayingNow: false,
  customTracks: [],
  customNeonProfile: 'regular',
};

let sharedPlayer: TetrisChiptunePlayer | null = null;
const musicListeners = new Set<() => void>();

function getPlayableTracks(st: TetrisMusicState): TetrisTrackMeta[] {
  const builtIn = TETRIS_TRACKS.filter((t) => t.id !== 'off');
  if (st.speakersMode && st.customTracks.length > 0) {
    return [...builtIn, ...st.customTracks];
  }
  return builtIn;
}

function computePlayingNow(st: TetrisMusicState): boolean {
  if (st.trackId === 'off' || st.musicPaused || st.musicVolume <= 0) return false;
  if (isCustomTrackId(st.trackId)) {
    return st.speakersMode && st.customTracks.some((t) => t.id === st.trackId);
  }
  return st.tetrisPlaying || st.speakersMode;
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
  player.setCustomNeonProfile(musicState.customNeonProfile);
  if (musicState.isPlayingNow) {
    player.start(musicState.trackId, { restart: options?.restart });
    player.unlock();
  } else {
    player.stop();
    if (options?.restart) {
      player.resetAudio();
    }
    player.prepareTrack(musicState.trackId);
  }
}

export function formatTrackDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const hrs = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (hrs > 0) {
    return `${hrs}:${pad2(mins)}:${pad2(secs)}`;
  }
  return `${mins}:${pad2(secs)}`;
}

export function getTetrisPlaybackProgress(): {
  currentTime: number;
  duration: number;
  ready: boolean;
} {
  return getSharedTetrisPlayer().getPlaybackProgress(musicState.trackId);
}

export function setTetrisCustomNeonProfile(profile: NeonAudioProfile): void {
  if (musicState.customNeonProfile === profile) return;
  updateMusicState({ customNeonProfile: profile }, { restart: false });
}

export function getSharedTetrisPlayer(): TetrisChiptunePlayer {
  if (!sharedPlayer) {
    sharedPlayer = new TetrisChiptunePlayer();
    sharedPlayer.setMusicVolume(musicState.musicVolume);
    sharedPlayer.setOnTrackEnded(() => {
      if (!musicState.isPlayingNow) return;
      const playable = getPlayableTracks(musicState);
      if (playable.length === 0) return;
      const curIdx = playable.findIndex((t) => t.id === musicState.trackId);
      const nextTrack = playable[(curIdx + 1) % playable.length].id;
      if (!isCustomTrackId(nextTrack)) {
        lastBuiltInTrackId = nextTrack;
        saveTetrisTrack(nextTrack);
      }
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
  if (isCustomTrackId(nextTrack)) {
    if (!musicState.speakersMode) return;
    if (!customTracks.some((t) => t.id === nextTrack)) return;
  } else {
    if (nextTrack !== 'off') {
      lastBuiltInTrackId = nextTrack;
    }
    saveTetrisTrack(nextTrack);
  }
  updateMusicState(
    {
      trackId: nextTrack,
      musicPaused: nextTrack !== 'off' ? false : musicState.musicPaused,
    },
    { restart: true },
  );
}

export function addOrReplaceCustomTrack(
  file: File,
  replaceId?: CustomTrackId,
): { ok: true; track: CustomTrackEntry } | { ok: false; error: string } {
  if (!musicState.speakersMode) {
    return { ok: false, error: 'Свои песни можно добавлять только в режиме колонок.' };
  }
  if (!file || file.size <= 0) {
    return { ok: false, error: 'Файл пустой или не удалось его прочитать.' };
  }
  if (!isSupportedAudioFile(file)) {
    return { ok: false, error: 'Выберите аудиофайл (MP3, WAV, M4A, OGG, FLAC).' };
  }

  ensureCustomUnloadCleanup();

  let targetId: CustomTrackId;
  let targetSlot: number;
  let existingIndex = -1;

  if (replaceId) {
    existingIndex = customTracks.findIndex((t) => t.id === replaceId);
    if (existingIndex === -1) {
      return { ok: false, error: 'Слот для замены не найден.' };
    }
    targetId = replaceId;
    targetSlot = customTracks[existingIndex].slot;
  } else {
    if (customTracks.length >= MAX_CUSTOM_TRACKS) {
      return {
        ok: false,
        error: `Добавлено максимум ${MAX_CUSTOM_TRACKS} треков. Замените или удалите любой из существующих.`,
      };
    }
    const usedIds = new Set(customTracks.map((t) => t.id));
    const freeIdx = CUSTOM_TRACK_IDS.findIndex((id) => !usedIds.has(id));
    if (freeIdx === -1) {
      return {
        ok: false,
        error: `Добавлено максимум ${MAX_CUSTOM_TRACKS} треков. Замените или удалите любой из существующих.`,
      };
    }
    targetId = CUSTOM_TRACK_IDS[freeIdx];
    targetSlot = freeIdx + 1;
  }

  let objectUrl: string;
  try {
    objectUrl = URL.createObjectURL(file);
  } catch {
    return { ok: false, error: 'Не удалось открыть выбранный аудиофайл.' };
  }

  const { label, shortLabel, artist } = formatCustomTrackNames(file.name, targetSlot);
  const entry: CustomTrackEntry = {
    id: targetId,
    slot: targetSlot,
    label,
    shortLabel,
    artist,
    group: 'custom',
    audioUrl: objectUrl,
    fileName: file.name,
    fileSize: file.size,
  };

  const nextTracks = [...customTracks];
  let urlToRevoke: string | null = null;
  if (existingIndex >= 0) {
    urlToRevoke = nextTracks[existingIndex].audioUrl;
    nextTracks[existingIndex] = entry;
    customTracks = nextTracks;
  } else {
    nextTracks.push(entry);
    nextTracks.sort((a, b) => a.slot - b.slot);
    customTracks = nextTracks;
  }

  const restoredVol = musicState.musicVolume === 0 ? lastNonZeroVolume || 65 : musicState.musicVolume;
  if (musicState.musicVolume === 0) {
    saveTetrisVolume(restoredVol);
  }

  updateMusicState(
    {
      customTracks,
      trackId: entry.id,
      musicPaused: false,
      musicVolume: restoredVol,
    },
    { restart: true },
  );

  hydrateCustomTrackArtist(file, targetId, objectUrl);

  if (urlToRevoke) {
    try {
      URL.revokeObjectURL(urlToRevoke);
    } catch {
      // Ignore revoke failures
    }
  }

  return { ok: true, track: entry };
}

export function addCustomTracksBatch(files: readonly File[]): {
  added: CustomTrackEntry[];
  error?: string;
} {
  if (!musicState.speakersMode) {
    return { added: [], error: 'Свои песни можно добавлять только в режиме колонок.' };
  }
  if (!files || files.length === 0) {
    return { added: [] };
  }

  ensureCustomUnloadCleanup();

  const usedIds = new Set(customTracks.map((t) => t.id));
  const nextTracks = [...customTracks];
  const added: CustomTrackEntry[] = [];
  const pendingTags: Array<{ file: File; entry: CustomTrackEntry }> = [];
  let firstError: string | undefined;
  let overflowCount = 0;

  for (const file of files) {
    if (!file || file.size <= 0) {
      if (!firstError) firstError = 'Некоторый файл пустой или не удалось его прочитать.';
      continue;
    }
    if (!isSupportedAudioFile(file)) {
      if (!firstError) firstError = 'Часть файлов пропущена — выберите аудиофайлы (MP3, WAV, M4A, OGG, FLAC).';
      continue;
    }

    const freeIdx = CUSTOM_TRACK_IDS.findIndex((id) => !usedIds.has(id));
    if (freeIdx === -1) {
      overflowCount += 1;
      continue;
    }

    const targetId = CUSTOM_TRACK_IDS[freeIdx];
    const targetSlot = freeIdx + 1;
    let objectUrl: string;
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      if (!firstError) firstError = 'Не удалось открыть один из выбранных аудиофайлов.';
      continue;
    }

    usedIds.add(targetId);
    const { label, shortLabel, artist } = formatCustomTrackNames(file.name, targetSlot);
    const entry: CustomTrackEntry = {
      id: targetId,
      slot: targetSlot,
      label,
      shortLabel,
      artist,
      group: 'custom',
      audioUrl: objectUrl,
      fileName: file.name,
      fileSize: file.size,
    };

    nextTracks.push(entry);
    added.push(entry);
    pendingTags.push({ file, entry });
  }

  if (overflowCount > 0) {
    firstError = `Добавлено до лимита ${MAX_CUSTOM_TRACKS} треков (не вошло: ${overflowCount}).`;
  }

  if (added.length === 0) {
    return {
      added: [],
      error: firstError ?? `Добавлено максимум ${MAX_CUSTOM_TRACKS} треков.`,
    };
  }

  nextTracks.sort((a, b) => a.slot - b.slot);
  customTracks = nextTracks;

  const restoredVol = musicState.musicVolume === 0 ? lastNonZeroVolume || 65 : musicState.musicVolume;
  if (musicState.musicVolume === 0) {
    saveTetrisVolume(restoredVol);
  }

  updateMusicState(
    {
      customTracks,
      trackId: added[0].id,
      musicPaused: false,
      musicVolume: restoredVol,
    },
    { restart: true },
  );

  for (const item of pendingTags) {
    hydrateCustomTrackArtist(item.file, item.entry.id, item.entry.audioUrl);
  }

  return { added, error: firstError };
}

export function removeCustomTrack(id: CustomTrackId): void {
  const idx = customTracks.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const nextTracks = [...customTracks];
  const [removed] = nextTracks.splice(idx, 1);
  customTracks = nextTracks;

  if (musicState.trackId === id) {
    const fallback: TetrisTrackId = isCustomTrackId(lastBuiltInTrackId)
      ? 'theme_a'
      : lastBuiltInTrackId;
    saveTetrisTrack(fallback);
    updateMusicState(
      {
        customTracks,
        trackId: fallback,
      },
      { restart: true },
    );
  } else {
    updateMusicState({ customTracks }, { restart: false });
  }

  try {
    URL.revokeObjectURL(removed.audioUrl);
  } catch {
    // Ignore revoke failures
  }
}

export function stepTetrisMusicTrack(delta: -1 | 1): void {
  const playable = getPlayableTracks(musicState);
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
    lastBuiltInTrackId = 'theme_a';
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
  getSharedTetrisPlayer().unlock();
  if (musicState.trackId === 'off') {
    lastBuiltInTrackId = 'theme_a';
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
  if (!musicState.musicPaused && musicState.musicVolume === 0) {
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
    if (musicState.trackId === 'off') {
      lastBuiltInTrackId = 'theme_a';
      saveTetrisTrack('theme_a');
    }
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
    const mustRevertCustom = isCustomTrackId(musicState.trackId);
    const nextTrack = mustRevertCustom
      ? (isCustomTrackId(lastBuiltInTrackId) ? 'theme_a' : lastBuiltInTrackId)
      : musicState.trackId;
    updateMusicState(
      {
        speakersMode: false,
        trackId: nextTrack,
      },
      { restart: mustRevertCustom },
    );
  }
}

export function stopBackgroundListening(): void {
  const mustRevertCustom = isCustomTrackId(musicState.trackId);
  const nextTrack = mustRevertCustom
    ? (isCustomTrackId(lastBuiltInTrackId) ? 'theme_a' : lastBuiltInTrackId)
    : musicState.trackId;
  updateMusicState(
    { speakersMode: false, musicPaused: true, trackId: nextTrack },
    { restart: false },
  );
}

export function setTetrisLifecycle(patch: { mounted?: boolean; playing?: boolean }): void {
  const nextMounted = patch.mounted ?? musicState.tetrisMounted;
  const nextPlaying = patch.playing ?? musicState.tetrisPlaying;
  // If exiting Tetris while listening mode is ON and music is actively playing, keep it playing in background!
  // Otherwise, if paused/muted/off upon exit, clear speakersMode cleanly so nothing lingers silently.
  let nextSpeakersMode = musicState.speakersMode;
  let nextTrack = musicState.trackId;
  if (!nextMounted && nextSpeakersMode) {
    const activeListening =
      musicState.trackId !== 'off' && !musicState.musicPaused && musicState.musicVolume > 0;
    if (!activeListening) {
      nextSpeakersMode = false;
      if (isCustomTrackId(nextTrack)) {
        nextTrack = isCustomTrackId(lastBuiltInTrackId) ? 'theme_a' : lastBuiltInTrackId;
      }
    }
  }
  updateMusicState(
    {
      tetrisMounted: nextMounted,
      tetrisPlaying: nextPlaying,
      speakersMode: nextSpeakersMode,
      trackId: nextTrack,
    },
    { restart: false },
  );
}


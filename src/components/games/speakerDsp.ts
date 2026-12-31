import { useSyncExternalStore } from 'react';

export const DSP_EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const DSP_EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const;

export type EqBands = [number, number, number, number, number, number, number, number, number, number];

export type SpeakerDspPresetId =
  | 'flat'
  | 'bass'
  | 'rock'
  | 'pop'
  | 'electronic'
  | 'vocal'
  | 'chiptune'
  | 'loudness'
  | 'club'
  | 'custom';

export interface SpeakerDspPreset {
  id: Exclude<SpeakerDspPresetId, 'custom'>;
  label: string;
  preampDb: number;
  bassDb: number;
  trebleDb: number;
  stereoExpand: number; // -100 (mono) .. 0 (normal) .. +100 (wide)
  bands: EqBands;
}

export const SPEAKER_DSP_PRESETS: readonly SpeakerDspPreset[] = [
  {
    id: 'flat',
    label: 'Ровный',
    preampDb: 0,
    bassDb: 0,
    trebleDb: 0,
    stereoExpand: 0,
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'bass',
    label: 'Бас',
    preampDb: -2.5,
    bassDb: 5.5,
    trebleDb: 1.5,
    stereoExpand: 15,
    bands: [6, 5.5, 4, 2, 0, -0.5, 0, 1, 2, 2],
  },
  {
    id: 'rock',
    label: 'Рок',
    preampDb: -2,
    bassDb: 2.5,
    trebleDb: 2.5,
    stereoExpand: 20,
    bands: [4.5, 3.5, 2, 0.5, -1, 0, 1.5, 3, 4, 3.5],
  },
  {
    id: 'pop',
    label: 'Поп',
    preampDb: -1.5,
    bassDb: 1.5,
    trebleDb: 2,
    stereoExpand: 15,
    bands: [-1, 1.5, 3.5, 4, 2, 0, -1, 1, 2.5, 3],
  },
  {
    id: 'electronic',
    label: 'Электро',
    preampDb: -2.5,
    bassDb: 4,
    trebleDb: 3,
    stereoExpand: 35,
    bands: [5.5, 4.5, 2.5, 0, -2, 0, 1.5, 3.5, 5, 4.5],
  },
  {
    id: 'vocal',
    label: 'Вокал',
    preampDb: -1.5,
    bassDb: -1,
    trebleDb: 1,
    stereoExpand: 10,
    bands: [-2, -1.5, 0, 1.5, 3.5, 4, 3.5, 2, 0.5, -0.5],
  },
  {
    id: 'chiptune',
    label: '8-бит',
    preampDb: -1.5,
    bassDb: 2,
    trebleDb: 1.5,
    stereoExpand: 25,
    bands: [3, 2, 1, 0, 0.5, 1, 2.5, 3, 2, 1.5],
  },
  {
    id: 'loudness',
    label: 'Тонкомп.',
    preampDb: -2,
    bassDb: 3.5,
    trebleDb: 3,
    stereoExpand: 20,
    bands: [5, 4, 2, 0, -1, -0.5, 0.5, 2.5, 4, 4.5],
  },
  {
    id: 'club',
    label: 'Клуб',
    preampDb: -3,
    bassDb: 5,
    trebleDb: 2.5,
    stereoExpand: 45,
    bands: [6.5, 5.5, 3.5, 1, -1.5, -1, 1, 3, 4.5, 4],
  },
] as const;

export interface SpeakerDspState {
  enabled: boolean;
  presetId: SpeakerDspPresetId;
  preampDb: number; // -12 .. +12
  bassDb: number; // -6 .. +12
  trebleDb: number; // -6 .. +12
  stereoExpand: number; // -100 .. +100
  limiter: boolean;
  bands: EqBands; // -15 .. +15
}

const DSP_STORAGE_KEY = 'kadr_speaker_dsp_v1';

const DEFAULT_DSP_STATE: SpeakerDspState = {
  enabled: false,
  presetId: 'flat',
  preampDb: 0,
  bassDb: 0,
  trebleDb: 0,
  stereoExpand: 0,
  limiter: true,
  bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

function normalizeDspState(raw: Partial<SpeakerDspState> | null | undefined): SpeakerDspState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DSP_STATE, bands: [...DEFAULT_DSP_STATE.bands] as EqBands };
  }
  const rawBands = Array.isArray(raw.bands) ? raw.bands : DEFAULT_DSP_STATE.bands;
  const bands = DSP_EQ_FREQS.map((_, idx) => roundHalf(clamp(Number(rawBands[idx] ?? 0), -15, 15))) as EqBands;
  const validPresets = new Set<string>([...SPEAKER_DSP_PRESETS.map((p) => p.id), 'custom']);
  const presetId: SpeakerDspPresetId =
    typeof raw.presetId === 'string' && validPresets.has(raw.presetId)
      ? (raw.presetId as SpeakerDspPresetId)
      : 'custom';
  return {
    enabled: Boolean(raw.enabled),
    presetId,
    preampDb: roundHalf(clamp(Number(raw.preampDb ?? 0), -12, 12)),
    bassDb: roundHalf(clamp(Number(raw.bassDb ?? 0), -6, 12)),
    trebleDb: roundHalf(clamp(Number(raw.trebleDb ?? 0), -6, 12)),
    stereoExpand: Math.round(clamp(Number(raw.stereoExpand ?? 0), -100, 100)),
    limiter: raw.limiter !== undefined ? Boolean(raw.limiter) : true,
    bands,
  };
}

export function loadSpeakerDspState(): SpeakerDspState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_DSP_STATE, bands: [...DEFAULT_DSP_STATE.bands] as EqBands };
  }
  try {
    const raw = window.localStorage.getItem(DSP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DSP_STATE, bands: [...DEFAULT_DSP_STATE.bands] as EqBands };
    return normalizeDspState(JSON.parse(raw) as Partial<SpeakerDspState>);
  } catch {
    return { ...DEFAULT_DSP_STATE, bands: [...DEFAULT_DSP_STATE.bands] as EqBands };
  }
}

function saveSpeakerDspState(state: SpeakerDspState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DSP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

let dspState: SpeakerDspState = loadSpeakerDspState();
const dspListeners = new Set<() => void>();
const dspAudioCallbacks = new Set<(state: SpeakerDspState) => void>();

function emitDsp(): void {
  saveSpeakerDspState(dspState);
  for (const cb of dspAudioCallbacks) {
    cb(dspState);
  }
  for (const listener of dspListeners) {
    listener();
  }
}

export function getSpeakerDspSnapshot(): SpeakerDspState {
  return dspState;
}

export function subscribeSpeakerDsp(listener: () => void): () => void {
  dspListeners.add(listener);
  return () => {
    dspListeners.delete(listener);
  };
}

export function registerSpeakerDspAudioSink(cb: (state: SpeakerDspState) => void): () => void {
  dspAudioCallbacks.add(cb);
  cb(dspState);
  return () => {
    dspAudioCallbacks.delete(cb);
  };
}

export function useSpeakerDspStore(): SpeakerDspState {
  return useSyncExternalStore(subscribeSpeakerDsp, getSpeakerDspSnapshot, getSpeakerDspSnapshot);
}

export function setSpeakerDspEnabled(enabled: boolean): void {
  if (dspState.enabled === enabled) return;
  dspState = { ...dspState, enabled };
  emitDsp();
}

export function setSpeakerDspLimiter(limiter: boolean): void {
  if (dspState.limiter === limiter) return;
  dspState = { ...dspState, limiter };
  emitDsp();
}

export function applySpeakerDspPreset(presetId: Exclude<SpeakerDspPresetId, 'custom'>): void {
  const preset = SPEAKER_DSP_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  dspState = {
    ...dspState,
    enabled: presetId === 'flat' ? dspState.enabled : true,
    presetId: preset.id,
    preampDb: preset.preampDb,
    bassDb: preset.bassDb,
    trebleDb: preset.trebleDb,
    stereoExpand: preset.stereoExpand,
    bands: [...preset.bands] as EqBands,
  };
  emitDsp();
}

export function setSpeakerDspParam(
  key: 'preampDb' | 'bassDb' | 'trebleDb' | 'stereoExpand',
  value: number,
): void {
  const next: SpeakerDspState = {
    ...dspState,
    enabled: true,
    presetId: 'custom',
    bands: [...dspState.bands] as EqBands,
  };
  if (key === 'preampDb') next.preampDb = roundHalf(clamp(value, -12, 12));
  if (key === 'bassDb') next.bassDb = roundHalf(clamp(value, -6, 12));
  if (key === 'trebleDb') next.trebleDb = roundHalf(clamp(value, -6, 12));
  if (key === 'stereoExpand') next.stereoExpand = Math.round(clamp(value, -100, 100));
  dspState = next;
  emitDsp();
}

export function setSpeakerDspBand(index: number, dbValue: number): void {
  if (index < 0 || index >= DSP_EQ_FREQS.length) return;
  const nextBands = [...dspState.bands] as EqBands;
  nextBands[index] = roundHalf(clamp(dbValue, -15, 15));
  dspState = {
    ...dspState,
    enabled: true,
    presetId: 'custom',
    bands: nextBands,
  };
  emitDsp();
}

export function resetSpeakerDsp(): void {
  dspState = {
    enabled: dspState.enabled,
    presetId: 'flat',
    preampDb: 0,
    bassDb: 0,
    trebleDb: 0,
    stereoExpand: 0,
    limiter: true,
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
  emitDsp();
}

export function formatDb(db: number): string {
  const rounded = roundHalf(db);
  if (Math.abs(rounded) < 0.01) return '0 dB';
  return `${rounded > 0 ? '+' : ''}${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)} dB`;
}

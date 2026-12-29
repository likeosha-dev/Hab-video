import { getFeedbackPreferences } from '../../utils/feedback';

export type MiniGameId = 'flappy' | 'tetris' | 'minesweeper' | 'doodle';
export type MinesweeperDifficulty = 'easy' | 'medium' | 'hard';

export interface MiniGameStats {
  flappyBest: number;
  tetrisBest: number;
  tetrisBestLines: number;
  doodleBest: number;
  minesweeperWins: number;
  minesweeperBestTime: Partial<Record<MinesweeperDifficulty, number>>;
}

export interface SavedGameRecord {
  id: string;
  gameId: MiniGameId;
  score: number;
  lines?: number;
  difficulty?: MinesweeperDifficulty;
  elapsedSec?: number;
  note: string;
  recordedAt: string;
  synced?: boolean;
}

export interface SaveGameRecordInput {
  gameId: MiniGameId;
  score: number;
  lines?: number;
  difficulty?: MinesweeperDifficulty;
  elapsedSec?: number;
  note?: string;
}

const STORAGE_KEY = 'kadr_minigame_stats_v1';
const SAVED_RECORDS_KEY = 'kadr_saved_game_records_v1';
const MAX_LOCAL_SAVED_RECORDS = 60;

const DEFAULT_STATS: MiniGameStats = {
  flappyBest: 0,
  tetrisBest: 0,
  tetrisBestLines: 0,
  doodleBest: 0,
  minesweeperWins: 0,
  minesweeperBestTime: {},
};

export function createEmptyMiniGameStats(): MiniGameStats {
  return { ...DEFAULT_STATS, minesweeperBestTime: {} };
}

export function sanitizeMiniGameStats(parsed: Partial<MiniGameStats> | null | undefined): MiniGameStats {
  if (!parsed || typeof parsed !== 'object') return createEmptyMiniGameStats();
  const times: Partial<Record<MinesweeperDifficulty, number>> = {};
  if (parsed.minesweeperBestTime && typeof parsed.minesweeperBestTime === 'object') {
    for (const diff of ['easy', 'medium', 'hard'] as MinesweeperDifficulty[]) {
      const val = parsed.minesweeperBestTime[diff];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        times[diff] = Math.min(99999, Math.floor(val));
      }
    }
  }
  return {
    flappyBest:
      typeof parsed.flappyBest === 'number' && Number.isFinite(parsed.flappyBest)
        ? Math.min(1_000_000, Math.max(0, Math.floor(parsed.flappyBest)))
        : 0,
    tetrisBest:
      typeof parsed.tetrisBest === 'number' && Number.isFinite(parsed.tetrisBest)
        ? Math.min(10_000_000, Math.max(0, Math.floor(parsed.tetrisBest)))
        : 0,
    tetrisBestLines:
      typeof parsed.tetrisBestLines === 'number' && Number.isFinite(parsed.tetrisBestLines)
        ? Math.min(100_000, Math.max(0, Math.floor(parsed.tetrisBestLines)))
        : 0,
    doodleBest:
      typeof parsed.doodleBest === 'number' && Number.isFinite(parsed.doodleBest)
        ? Math.min(10_000_000, Math.max(0, Math.floor(parsed.doodleBest)))
        : 0,
    minesweeperWins:
      typeof parsed.minesweeperWins === 'number' && Number.isFinite(parsed.minesweeperWins)
        ? Math.min(100_000, Math.max(0, Math.floor(parsed.minesweeperWins)))
        : 0,
    minesweeperBestTime: times,
  };
}

export function mergeMiniGameStats(a: MiniGameStats, b: MiniGameStats): MiniGameStats {
  const pickMin = (x?: number, y?: number): number | undefined => {
    if (typeof x === 'number' && typeof y === 'number') return Math.min(x, y);
    return typeof x === 'number' ? x : typeof y === 'number' ? y : undefined;
  };
  const easy = pickMin(a.minesweeperBestTime.easy, b.minesweeperBestTime.easy);
  const medium = pickMin(a.minesweeperBestTime.medium, b.minesweeperBestTime.medium);
  const hard = pickMin(a.minesweeperBestTime.hard, b.minesweeperBestTime.hard);
  const minesweeperBestTime: Partial<Record<MinesweeperDifficulty, number>> = {};
  if (easy !== undefined) minesweeperBestTime.easy = easy;
  if (medium !== undefined) minesweeperBestTime.medium = medium;
  if (hard !== undefined) minesweeperBestTime.hard = hard;

  return {
    flappyBest: Math.max(a.flappyBest, b.flappyBest),
    tetrisBest: Math.max(a.tetrisBest, b.tetrisBest),
    tetrisBestLines: Math.max(a.tetrisBestLines, b.tetrisBestLines),
    doodleBest: Math.max(a.doodleBest, b.doodleBest),
    minesweeperWins: Math.max(a.minesweeperWins, b.minesweeperWins),
    minesweeperBestTime,
  };
}

export function areMiniGameStatsEqual(a: MiniGameStats, b: MiniGameStats): boolean {
  return (
    a.flappyBest === b.flappyBest &&
    a.tetrisBest === b.tetrisBest &&
    a.tetrisBestLines === b.tetrisBestLines &&
    a.doodleBest === b.doodleBest &&
    a.minesweeperWins === b.minesweeperWins &&
    a.minesweeperBestTime.easy === b.minesweeperBestTime.easy &&
    a.minesweeperBestTime.medium === b.minesweeperBestTime.medium &&
    a.minesweeperBestTime.hard === b.minesweeperBestTime.hard
  );
}

export function loadMiniGameStats(): MiniGameStats {
  if (typeof window === 'undefined') return createEmptyMiniGameStats();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyMiniGameStats();
    return sanitizeMiniGameStats(JSON.parse(raw) as Partial<MiniGameStats>);
  } catch {
    return createEmptyMiniGameStats();
  }
}

export function saveMiniGameStats(next: MiniGameStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeMiniGameStats(next)));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateFlappyBest(score: number): MiniGameStats {
  const cur = loadMiniGameStats();
  const cleanScore = Math.min(1_000_000, Math.max(0, Math.floor(score)));
  if (cleanScore > cur.flappyBest) {
    const next = { ...cur, flappyBest: cleanScore };
    saveMiniGameStats(next);
    return next;
  }
  return cur;
}

export function updateTetrisBest(score: number, lines: number): MiniGameStats {
  const cur = loadMiniGameStats();
  const nextScore = Math.max(cur.tetrisBest, Math.min(10_000_000, Math.max(0, Math.floor(score))));
  const nextLines = Math.max(cur.tetrisBestLines, Math.min(100_000, Math.max(0, Math.floor(lines))));
  if (nextScore !== cur.tetrisBest || nextLines !== cur.tetrisBestLines) {
    const next = { ...cur, tetrisBest: nextScore, tetrisBestLines: nextLines };
    saveMiniGameStats(next);
    return next;
  }
  return cur;
}

export function updateDoodleBest(score: number): MiniGameStats {
  const cur = loadMiniGameStats();
  const cleanScore = Math.min(10_000_000, Math.max(0, Math.floor(score)));
  if (cleanScore > cur.doodleBest) {
    const next = { ...cur, doodleBest: cleanScore };
    saveMiniGameStats(next);
    return next;
  }
  return cur;
}

export function recordMinesweeperWin(
  difficulty: MinesweeperDifficulty | 'custom',
  elapsedSec: number,
): MiniGameStats {
  const cur = loadMiniGameStats();
  const sec = Math.min(99999, Math.max(1, Math.floor(elapsedSec)));
  const nextTimes = { ...cur.minesweeperBestTime };
  if (difficulty !== 'custom') {
    const prevBest = cur.minesweeperBestTime[difficulty];
    nextTimes[difficulty] = prevBest === undefined ? sec : Math.min(prevBest, sec);
  }
  const next: MiniGameStats = {
    ...cur,
    minesweeperWins: Math.min(100_000, cur.minesweeperWins + 1),
    minesweeperBestTime: nextTimes,
  };
  saveMiniGameStats(next);
  return next;
}

function generateRecordId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `rec_${Date.now()}_${rand}`;
}

function isValidGameId(val: unknown): val is MiniGameId {
  return val === 'flappy' || val === 'tetris' || val === 'minesweeper' || val === 'doodle';
}

function isValidDifficulty(val: unknown): val is MinesweeperDifficulty {
  return val === 'easy' || val === 'medium' || val === 'hard';
}

export function loadSavedGameRecords(): SavedGameRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: SavedGameRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Partial<SavedGameRecord>;
      if (typeof r.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(r.id)) continue;
      if (!isValidGameId(r.gameId)) continue;
      if (typeof r.score !== 'number' || !Number.isFinite(r.score)) continue;
      const rec: SavedGameRecord = {
        id: r.id,
        gameId: r.gameId,
        score: Math.min(10_000_000, Math.max(0, Math.floor(r.score))),
        note: typeof r.note === 'string' ? r.note.trim().slice(0, 80) : '',
        recordedAt:
          typeof r.recordedAt === 'string' && r.recordedAt.length >= 10
            ? r.recordedAt.slice(0, 40)
            : new Date().toISOString(),
        synced: Boolean(r.synced),
      };
      if (typeof r.lines === 'number' && Number.isFinite(r.lines) && r.lines >= 0) {
        rec.lines = Math.min(100_000, Math.floor(r.lines));
      }
      if (isValidDifficulty(r.difficulty)) {
        rec.difficulty = r.difficulty;
      }
      if (typeof r.elapsedSec === 'number' && Number.isFinite(r.elapsedSec) && r.elapsedSec >= 1) {
        rec.elapsedSec = Math.min(99999, Math.floor(r.elapsedSec));
      }
      out.push(rec);
    }
    return out
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .slice(0, MAX_LOCAL_SAVED_RECORDS);
  } catch {
    return [];
  }
}

export function saveSavedGameRecords(records: SavedGameRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = [...records]
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .slice(0, MAX_LOCAL_SAVED_RECORDS);
    window.localStorage.setItem(SAVED_RECORDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function createSavedGameRecordEntry(input: SaveGameRecordInput): SavedGameRecord {
  const entry: SavedGameRecord = {
    id: generateRecordId(),
    gameId: input.gameId,
    score: Math.min(10_000_000, Math.max(0, Math.floor(input.score))),
    note: typeof input.note === 'string' ? input.note.trim().slice(0, 80) : '',
    recordedAt: new Date().toISOString(),
    synced: false,
  };
  if (typeof input.lines === 'number' && Number.isFinite(input.lines) && input.lines >= 0) {
    entry.lines = Math.min(100_000, Math.floor(input.lines));
  }
  if (isValidDifficulty(input.difficulty)) {
    entry.difficulty = input.difficulty;
  }
  if (typeof input.elapsedSec === 'number' && Number.isFinite(input.elapsedSec) && input.elapsedSec >= 1) {
    entry.elapsedSec = Math.min(99999, Math.floor(input.elapsedSec));
  }
  return entry;
}

export function addLocalSavedGameRecord(entry: SavedGameRecord): SavedGameRecord[] {
  const cur = loadSavedGameRecords().filter((r) => r.id !== entry.id);
  const next = [entry, ...cur].slice(0, MAX_LOCAL_SAVED_RECORDS);
  saveSavedGameRecords(next);
  return next;
}

export function removeLocalSavedGameRecord(id: string): SavedGameRecord[] {
  const next = loadSavedGameRecords().filter((r) => r.id !== id);
  saveSavedGameRecords(next);
  return next;
}

let gameAudioCtx: AudioContext | null = null;

function getGameAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (gameAudioCtx && gameAudioCtx.state !== 'closed') return gameAudioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    gameAudioCtx = new Ctor();
    return gameAudioCtx;
  } catch {
    return null;
  }
}

export type GameSfxKind =
  | 'flap'
  | 'score'
  | 'bounce'
  | 'spring'
  | 'shoot'
  | 'hit_enemy'
  | 'move'
  | 'rotate'
  | 'drop'
  | 'line'
  | 'flag'
  | 'reveal'
  | 'win'
  | 'gameover';

export function playGameSfx(kind: GameSfxKind): void {
  const { soundEnabled, soundVolume } = getFeedbackPreferences();
  if (!soundEnabled || soundVolume <= 0) return;

  const ctx = getGameAudioCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const vol = Math.max(0.02, Math.min(0.28, (soundVolume / 100) * 0.22));
  const now = ctx.currentTime;

  const beep = (
    offset: number,
    dur: number,
    f1: number,
    f2: number,
    type: OscillatorType = 'triangle',
    gainMult = 1,
  ) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + offset);
      if (f2 !== f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + offset + dur);
      }
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(vol * gainMult, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    } catch {
      // Ignore transient Web Audio error
    }
  };

  switch (kind) {
    case 'flap':
      beep(0, 0.08, 340, 560, 'sine', 0.85);
      break;
    case 'score':
      beep(0, 0.07, 660, 660, 'sine', 0.8);
      beep(0.06, 0.11, 880, 990, 'sine', 0.9);
      break;
    case 'bounce':
      beep(0, 0.065, 290, 480, 'sine', 0.7);
      break;
    case 'spring':
      beep(0, 0.14, 340, 920, 'triangle', 0.9);
      break;
    case 'shoot':
      beep(0, 0.06, 720, 320, 'square', 0.5);
      break;
    case 'hit_enemy':
      beep(0, 0.07, 420, 760, 'triangle', 0.85);
      beep(0.05, 0.08, 680, 980, 'sine', 0.8);
      break;
    case 'move':
      beep(0, 0.028, 320, 260, 'triangle', 0.45);
      break;
    case 'rotate':
      beep(0, 0.045, 480, 640, 'sine', 0.6);
      break;
    case 'drop':
      beep(0, 0.055, 200, 120, 'triangle', 0.75);
      break;
    case 'line':
      beep(0, 0.07, 523.25, 523.25, 'triangle', 0.9);
      beep(0.06, 0.08, 659.25, 659.25, 'triangle', 0.9);
      beep(0.12, 0.13, 783.99, 1046.5, 'triangle', 1);
      break;
    case 'flag':
      beep(0, 0.05, 580, 740, 'sine', 0.65);
      break;
    case 'reveal':
      beep(0, 0.035, 440, 510, 'sine', 0.45);
      break;
    case 'win':
      beep(0, 0.09, 523.25, 523.25, 'sine', 0.9);
      beep(0.08, 0.09, 659.25, 659.25, 'sine', 0.9);
      beep(0.16, 0.1, 783.99, 783.99, 'sine', 0.95);
      beep(0.24, 0.22, 1046.5, 1046.5, 'triangle', 1);
      break;
    case 'gameover':
      beep(0, 0.11, 260, 180, 'sawtooth', 0.65);
      beep(0.11, 0.18, 175, 95, 'triangle', 0.8);
      break;
  }
}

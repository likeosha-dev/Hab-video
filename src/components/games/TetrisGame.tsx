import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  FolderOpen,
  Gamepad2,
  Lightbulb,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Speaker,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { NewYearGarland, type NewYearGarlandHandle } from '../NewYearGarland';
import { TetrisSpeakers, type SpeakerRgbColor, type TetrisSpeakersHandle } from './TetrisSpeakers';
import { ScrollingTrackText } from './ScrollingTrackText';
import { MusicFolderLibraryPanel } from './MusicFolderLibraryPanel';
import { useLandscapeMode } from '../../hooks/useLandscapeMode';
import {
  playGameSfx,
  updateTetrisBest,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';
import {
  addCustomTracksBatch,
  addOrReplaceCustomTrack,
  connectMusicFolderFiles,
  disconnectMusicFolder,
  formatTrackDuration,
  getSharedTetrisPlayer,
  getTetrisPlaybackProgress,
  getTetrisTrackMeta,
  isUserAudioTrackId,
  MAX_CUSTOM_TRACKS,
  removeCustomTrack,
  selectTetrisMusicTrack,
  setTetrisCustomNeonProfile,
  setTetrisLifecycle,
  setTetrisMusicVolumeLevel,
  setTetrisSpeakersMode,
  stepTetrisMusicTrack,
  TETRIS_TRACKS,
  toggleTetrisMusicMute,
  toggleTetrisMusicPause,
  useTetrisMusicStore,
  type CustomTrackId,
  type TetrisTrackId,
} from './tetrisMusic';
import { triggerCustomHaptic } from '../../utils/feedback';

type DropImpact = 'normal' | 'soft' | 'hard';
type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
type HoldDir = 'left' | 'right' | 'down';

const DAS_HORIZONTAL_MS = 145;
const ARR_HORIZONTAL_MS = 48;
const DAS_SOFT_DROP_MS = 85;
const ARR_SOFT_DROP_MS = 42;

interface TetrisGameProps {
  bestScore: number;
  bestLines: number;
  onStatsUpdated: (next: MiniGameStats) => void;
  onSaveRecord?: (input: SaveGameRecordInput) => Promise<void> | void;
  onSpeakersModeChange?: (active: boolean) => void;
  launchFromVinylKey?: number;
}

const COLS = 10;
const ROWS = 20;
const CELL = 28;
const BOARD_W = COLS * CELL; // 280
const BOARD_H = ROWS * CELL; // 560
const CLEAR_ANIM_TOTAL_MS = 280;
const NEON_STORAGE_KEY = 'kadr_tetris_neon_v1';
const GARLAND_STORAGE_KEY = 'kadr_tetris_garland_v1';

function loadGarlandEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(GARLAND_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function saveGarlandEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GARLAND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

type NeonMode = 'theme' | 'custom' | 'dynamic' | 'rgb';

const DEFAULT_NEON_INTENSITY = 45;
const DEFAULT_GUITAR_NEON_COLOR = '#facc15';
const DEFAULT_GUITAR_NEON_INTENSITY = 75;

const NEON_SWATCHES = [
  { hex: '#38bdf8', label: 'Голубой' },
  { hex: '#6366f1', label: 'Индиго' },
  { hex: '#a855f7', label: 'Фиолетовый' },
  { hex: '#ec4899', label: 'Розовый' },
  { hex: '#22c55e', label: 'Изумрудный' },
  { hex: '#f97316', label: 'Оранжевый' },
  { hex: '#ef4444', label: 'Красный' },
] as const;

const GUITAR_NEON_SWATCHES = [
  { hex: '#facc15', label: 'Жёлтый' },
  { hex: '#f97316', label: 'Оранжевый' },
  { hex: '#ef4444', label: 'Красный' },
  { hex: '#ec4899', label: 'Розовый' },
  { hex: '#a855f7', label: 'Фиолетовый' },
  { hex: '#22d3ee', label: 'Бирюзовый' },
  { hex: '#4ade80', label: 'Салатовый' },
] as const;

type GuitarNeonMode = 'drive' | 'custom';

interface NeonPrefs {
  enabled: boolean;
  mode: NeonMode;
  color: string;
  intensity: number; // 0..100
  guitarMode: GuitarNeonMode;
  guitarColor: string;
  guitarIntensity: number; // 0..100
}

function clampIntensity(v: unknown, fallback = DEFAULT_NEON_INTENSITY): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function loadNeonPrefs(): NeonPrefs {
  const defaults: NeonPrefs = {
    enabled: true,
    mode: 'theme',
    color: '#38bdf8',
    intensity: DEFAULT_NEON_INTENSITY,
    guitarMode: 'drive',
    guitarColor: DEFAULT_GUITAR_NEON_COLOR,
    guitarIntensity: DEFAULT_GUITAR_NEON_INTENSITY,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(NEON_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NeonPrefs>;
      const enabled = parsed.enabled !== false;
      const mode: NeonMode =
        parsed.mode === 'custom'
          ? 'custom'
          : parsed.mode === 'dynamic'
            ? 'dynamic'
            : parsed.mode === 'rgb'
              ? 'rgb'
              : 'theme';
      const color = isHexColor(parsed.color) ? parsed.color : '#38bdf8';
      const intensity = clampIntensity(parsed.intensity, DEFAULT_NEON_INTENSITY);
      const guitarMode: GuitarNeonMode = parsed.guitarMode === 'custom' ? 'custom' : 'drive';
      const guitarColor = isHexColor(parsed.guitarColor) ? parsed.guitarColor : DEFAULT_GUITAR_NEON_COLOR;
      const guitarIntensity = clampIntensity(parsed.guitarIntensity, DEFAULT_GUITAR_NEON_INTENSITY);
      return { enabled, mode, color, intensity, guitarMode, guitarColor, guitarIntensity };
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

function hueToNeonRgb(hueDeg: number): { r: number; g: number; b: number } {
  const h = ((hueDeg % 360) + 360) % 360;
  const c = 0.88; // vivid arcade saturation without harsh clipping
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = 0.12;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function dynamicRockColor(heat: number): { r: number; g: number; b: number } {
  const h = Math.max(0, Math.min(1, heat));
  // Smooth, accurate rock progression:
  // 0.00..0.42: calm electric blue (stays blue on quiet/intros & breaks)
  // 0.42..0.64: gradual warm shift blue -> amber -> vivid orange
  // 0.64..1.00: fiery orange -> deep rock crimson red
  if (h <= 0.42) {
    const s = h / 0.42;
    return {
      r: Math.round(38 + 24 * s),
      g: Math.round(126 + 50 * s),
      b: 255,
    };
  }
  if (h < 0.64) {
    const raw = (h - 0.42) / 0.22;
    const s = raw * raw * (3 - 2 * raw);
    // Gentle warm coral bridge avoids muddy gray in the middle of blue -> orange
    const warmBridge = Math.sin(s * Math.PI);
    return {
      r: Math.min(255, Math.round(62 + (255 - 62) * s + warmBridge * 24)),
      g: Math.max(92, Math.min(255, Math.round(176 + (134 - 176) * s - warmBridge * 14))),
      b: Math.max(18, Math.min(255, Math.round(255 + (18 - 255) * s - warmBridge * 24))),
    };
  }
  const raw = (h - 0.64) / 0.36;
  const s = raw * raw * (3 - 2 * raw);
  return {
    r: Math.round(255 - 10 * s),
    g: Math.round(134 + (32 - 134) * s),
    b: Math.round(18 + (36 - 18) * s),
  };
}

function dynamicGuitarColor(heat: number): { r: number; g: number; b: number } {
  const h = Math.max(0, Math.min(1, heat));
  // Same Drive colors (blue -> orange -> red) in a distinctly brighter/different shade:
  // 0.00..0.42: bright icy sky-cyan blue (vs deep electric blue main strip)
  // 0.42..0.64: luminous golden-tangerine orange (vs deeper burnt orange main strip)
  // 0.64..1.00: bright glowing coral-red (vs deep crimson red main strip)
  if (h <= 0.42) {
    const s = h / 0.42;
    return {
      r: Math.round(112 + 28 * s),
      g: Math.round(220 + 26 * s),
      b: 255,
    };
  }
  if (h < 0.64) {
    const raw = (h - 0.42) / 0.22;
    const s = raw * raw * (3 - 2 * raw);
    const warmBridge = Math.sin(s * Math.PI);
    return {
      r: Math.min(255, Math.round(140 + (255 - 140) * s + warmBridge * 20)),
      g: Math.max(120, Math.min(255, Math.round(246 + (192 - 246) * s - warmBridge * 12))),
      b: Math.max(36, Math.min(255, Math.round(255 + (52 - 255) * s - warmBridge * 18))),
    };
  }
  const raw = (h - 0.64) / 0.36;
  const s = raw * raw * (3 - 2 * raw);
  return {
    r: 255,
    g: Math.round(192 + (98 - 192) * s),
    b: Math.round(52 + (104 - 52) * s),
  };
}

function saveNeonPrefs(prefs: NeonPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NEON_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return { r, g, b };
  }
  return { r: 59, g: 130, b: 246 };
}

function resolveThemeAccentHex(): string {
  if (typeof window === 'undefined') return '#3b82f6';
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue('--kadr-accent')
    .trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  }
  const rgbMatch = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return document.documentElement.classList.contains('dark') ? '#3b82f6' : '#2563eb';
}

const PIECE_COLORS: Record<PieceKey, string> = {
  I: '#06b6d4',
  O: '#eab308',
  T: '#a855f7',
  S: '#22c55e',
  Z: '#ef4444',
  J: '#3b82f6',
  L: '#f97316',
};

const PIECE_SHAPES: Record<PieceKey, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

interface ActivePiece {
  key: PieceKey;
  matrix: number[][];
  x: number;
  y: number;
}

interface ClearParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  gravity?: number;
  fadeRate?: number;
}

interface DropTrail {
  x: number; // column index
  yStart: number; // starting row (may be fractional or < 0)
  yEnd: number; // ending row
  color: string;
  life: number; // 1 -> 0
  fadeRate: number;
  strong: boolean; // true for hard drop, false for soft drop echo
}

interface ImpactFlash {
  x: number;
  y: number;
  color: string;
  life: number; // 1 -> 0
}

interface ImpactRing {
  x: number;
  y: number; // bottom pixel edge
  width: number;
  color: string;
  life: number; // 1 -> 0
}

function createEmptyBoard(): (PieceKey | null)[][] {
  return Array.from({ length: ROWS }, () => Array<PieceKey | null>(COLS).fill(null));
}

function rotateMatrixCW(mat: number[][]): number[][] {
  const n = mat.length;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = mat[r][c];
    }
  }
  return out;
}

function shuffledBag(): PieceKey[] {
  const keys: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  return keys;
}

function collides(
  board: (PieceKey | null)[][],
  matrix: number[][],
  px: number,
  py: number,
): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nx = px + c;
      const ny = py + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== null) return true;
    }
  }
  return false;
}

export function TetrisGame({
  bestScore,
  bestLines,
  onStatsUpdated,
  onSaveRecord,
  onSpeakersModeChange,
  launchFromVinylKey = 0,
}: TetrisGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainRowRef = useRef<HTMLDivElement | null>(null);
  const leftNeonBarRef = useRef<HTMLDivElement | null>(null);
  const leftNeonHaloRef = useRef<HTMLDivElement | null>(null);
  const rightNeonBarRef = useRef<HTMLDivElement | null>(null);
  const rightNeonHaloRef = useRef<HTMLDivElement | null>(null);
  const leftBoardGlowRef = useRef<HTMLDivElement | null>(null);
  const rightBoardGlowRef = useRef<HTMLDivElement | null>(null);
  const leftGuitarFlareRef = useRef<HTMLDivElement | null>(null);
  const rightGuitarFlareRef = useRef<HTMLDivElement | null>(null);
  const leftGuitarCoreRef = useRef<HTMLDivElement | null>(null);
  const rightGuitarCoreRef = useRef<HTMLDivElement | null>(null);
  const topPanTrackRef = useRef<HTMLDivElement | null>(null);
  const topPanMoverRef = useRef<HTMLDivElement | null>(null);
  const topPanSparkRef = useRef<HTMLDivElement | null>(null);
  const boardFrameRef = useRef<HTMLDivElement | null>(null);
  const { isCompactLandscape } = useLandscapeMode();
  const garlandRef = useRef<NewYearGarlandHandle | null>(null);
  const speakersRef = useRef<TetrisSpeakersHandle | null>(null);

  const musicStore = useTetrisMusicStore();
  const {
    trackId,
    musicVolume,
    musicPaused,
    speakersMode,
    customTracks,
    folderName,
    folderTracks,
    customNeonProfile,
  } = musicStore;
  const isPlayingCustom = speakersMode && isUserAudioTrackId(trackId);
  const activeTrackMeta = getTetrisTrackMeta(trackId);

  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 200, h: 400 });
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [neonPrefs, setNeonPrefs] = useState<NeonPrefs>(() => loadNeonPrefs());
  const [garlandEnabled, setGarlandEnabled] = useState<boolean>(() => loadGarlandEnabled());
  const [neonSettingsOpen, setNeonSettingsOpen] = useState(false);
  const [customSongsOpen, setCustomSongsOpen] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const customFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingReplaceSlotRef = useRef<CustomTrackId | undefined>(undefined);
  const [folderLibraryOpen, setFolderLibraryOpen] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const setFolderInputRef = useCallback((el: HTMLInputElement | null) => {
    folderInputRef.current = el;
    if (el) {
      el.webkitdirectory = true;
      el.setAttribute('webkitdirectory', '');
      el.setAttribute('directory', '');
    }
  }, []);
  const [themeAccentHex, setThemeAccentHex] = useState<string>(() => resolveThemeAccentHex());
  const [localBest, setLocalBest] = useState(bestScore);
  const [localBestLines, setLocalBestLines] = useState(bestLines);
  const [activeHold, setActiveHold] = useState<HoldDir | null>(null);
  const [savedThisRun, setSavedThisRun] = useState(false);

  const activeNeonHex = neonPrefs.mode === 'theme' ? themeAccentHex : neonPrefs.color;
  const neonRgbRef = useRef(hexToRgb(activeNeonHex));
  neonRgbRef.current = hexToRgb(activeNeonHex);
  const neonModeRef = useRef<NeonMode>(neonPrefs.mode);
  neonModeRef.current = neonPrefs.mode;
  const neonEnabledRef = useRef(neonPrefs.enabled);
  neonEnabledRef.current = neonPrefs.enabled;
  const neonIntensityRef = useRef(neonPrefs.intensity);
  neonIntensityRef.current = neonPrefs.intensity;
  const guitarModeRef = useRef<GuitarNeonMode>(neonPrefs.guitarMode);
  guitarModeRef.current = neonPrefs.guitarMode;
  const guitarNeonRgbRef = useRef(hexToRgb(neonPrefs.guitarColor));
  guitarNeonRgbRef.current = hexToRgb(neonPrefs.guitarColor);
  const guitarIntensityRef = useRef(neonPrefs.guitarIntensity);
  guitarIntensityRef.current = neonPrefs.guitarIntensity;
  const neonHeatRef = useRef(0);
  const neonRgbHueRef = useRef(200);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const speakersModeRef = useRef(speakersMode);
  speakersModeRef.current = speakersMode;
  const trackRef = useRef<TetrisTrackId>(trackId);
  trackRef.current = trackId;
  const trackTimeRef = useRef<HTMLSpanElement | null>(null);
  const topTrackTimeRef = useRef<HTMLSpanElement | null>(null);
  const trackTimeCacheRef = useRef('');
  const musicPausedRef = useRef(musicPaused);
  musicPausedRef.current = musicPaused;
  const holdRef = useRef<{
    dir: HoldDir | null;
    elapsedMs: number;
    arrAccMs: number;
  }>({
    dir: null,
    elapsedMs: 0,
    arrAccMs: 0,
  });

  const gameRef = useRef<{
    board: (PieceKey | null)[][];
    bag: PieceKey[];
    current: ActivePiece | null;
    nextKey: PieceKey;
    score: number;
    lines: number;
    level: number;
    dropAccMs: number;
    clearingRows: number[];
    clearAnimMs: number;
    particles: ClearParticle[];
    dropTrails: DropTrail[];
    impactFlashes: ImpactFlash[];
    impactRings: ImpactRing[];
    shakeMs: number;
    shakeTotalMs: number;
    shakeAmp: number;
  }>({
    board: createEmptyBoard(),
    bag: shuffledBag(),
    current: null,
    nextKey: 'T',
    score: 0,
    lines: 0,
    level: 1,
    dropAccMs: 0,
    clearingRows: [],
    clearAnimMs: 0,
    particles: [],
    dropTrails: [],
    impactFlashes: [],
    impactRings: [],
    shakeMs: 0,
    shakeTotalMs: 130,
    shakeAmp: 0,
  });

  const savedThisRunRef = useRef(false);
  const localBestRef = useRef(bestScore);
  localBestRef.current = localBest;

  useEffect(() => {
    setLocalBest((prev) => {
      const next = Math.max(prev, bestScore);
      localBestRef.current = next;
      return next;
    });
    setLocalBestLines((prev) => Math.max(prev, bestLines));
  }, [bestScore, bestLines]);

  useEffect(() => {
    onSpeakersModeChange?.(speakersMode);
    if (!speakersMode) {
      setCustomSongsOpen(false);
      setCustomError(null);
      pendingReplaceSlotRef.current = undefined;
    }
  }, [onSpeakersModeChange, speakersMode]);

  useEffect(() => {
    return () => {
      onSpeakersModeChange?.(false);
    };
  }, [onSpeakersModeChange]);

  useEffect(() => {
    const syncThemeColor = () => {
      setThemeAccentHex(resolveThemeAccentHex());
    };
    syncThemeColor();
    const mo = new MutationObserver(syncThemeColor);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const el = mainRowRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sideW = isCompactLandscape
        ? rect.width < 580
          ? 226
          : 268
        : rect.width < 360
          ? 84
          : rect.width < 430
            ? 96
            : 118;
      const gap = isCompactLandscape ? 12 : rect.width < 360 ? 6 : 10;
      const availW = Math.max(80, rect.width - sideW - gap - 4);
      const availH = Math.max(150, rect.height - 4);
      const w = Math.floor(Math.min(availW, availH / 2));
      const h = w * 2;
      setBoardSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isCompactLandscape, speakersMode]);

  useEffect(() => {
    setTetrisLifecycle({ mounted: true, playing: phaseRef.current === 'PLAYING' });
    return () => {
      setTetrisLifecycle({ mounted: false, playing: false });
    };
  }, []);

  useEffect(() => {
    if (launchFromVinylKey > 0) {
      setTetrisSpeakersMode(true);
    }
  }, [launchFromVinylKey]);

  const stopHold = useCallback((dir?: HoldDir) => {
    if (!dir || holdRef.current.dir === dir) {
      holdRef.current.dir = null;
      holdRef.current.elapsedMs = 0;
      holdRef.current.arrAccMs = 0;
      setActiveHold(null);
    }
  }, []);

  const setSyncedPhase = useCallback(
    (next: GamePhase) => {
      phaseRef.current = next;
      setPhase(next);
      setTetrisLifecycle({ playing: next === 'PLAYING' });
      if (next !== 'PLAYING') {
        stopHold();
      }
    },
    [stopHold],
  );

  const pullKey = useCallback((): PieceKey => {
    const g = gameRef.current;
    if (g.bag.length === 0) g.bag = shuffledBag();
    return g.bag.pop()!;
  }, []);

  const drawPreview = useCallback((key: PieceKey) => {
    const canvas = nextCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 76;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const mat = PIECE_SHAPES[key];
    const color = PIECE_COLORS[key];
    const cellSize = 15;
    let minR = 99;
    let maxR = -1;
    let minC = 99;
    let maxC = -1;
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (mat[r][c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }
    const w = (maxC - minC + 1) * cellSize;
    const h = (maxR - minR + 1) * cellSize;
    const ox = (size - w) / 2 - minC * cellSize;
    const oy = (size - h) / 2 - minR * cellSize;

    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const x = ox + c * cellSize;
        const y = oy + r * cellSize;
        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 1, y + 1, cellSize - 2, 3);
      }
    }
    ctx.restore();
  }, []);

  const spawnNextPiece = useCallback((): boolean => {
    const g = gameRef.current;
    const key = g.nextKey;
    g.nextKey = pullKey();
    drawPreview(g.nextKey);
    const mat = PIECE_SHAPES[key].map((row) => [...row]);
    const x = Math.floor((COLS - mat[0].length) / 2);
    const y = key === 'I' ? -1 : 0;
    if (collides(g.board, mat, x, y)) {
      return false;
    }
    g.current = { key, matrix: mat, x, y };
    return true;
  }, [drawPreview, pullKey]);

  const finishGame = useCallback(() => {
    if (phaseRef.current === 'GAME_OVER') return;
    playGameSfx('gameover');
    const g = gameRef.current;
    const prevBest = localBestRef.current;
    const nextStats = updateTetrisBest(g.score, g.lines);
    setLocalBest(nextStats.tetrisBest);
    localBestRef.current = nextStats.tetrisBest;
    setLocalBestLines(nextStats.tetrisBestLines);
    onStatsUpdated(nextStats);
    if (g.score > 0 && g.score > prevBest && !savedThisRunRef.current) {
      savedThisRunRef.current = true;
      setSavedThisRun(true);
      void onSaveRecord?.({ gameId: 'tetris', score: g.score, lines: g.lines });
    }
    setSyncedPhase('GAME_OVER');
  }, [onSaveRecord, onStatsUpdated, setSyncedPhase]);

  const lockPiece = useCallback((impact: DropImpact = 'normal', dropDistance = 0) => {
    const g = gameRef.current;
    const cur = g.current;
    if (!cur) return;

    for (let r = 0; r < cur.matrix.length; r++) {
      for (let c = 0; c < cur.matrix[r].length; c++) {
        if (!cur.matrix[r][c]) continue;
        const ny = cur.y + r;
        const nx = cur.x + c;
        if (ny < 0) {
          finishGame();
          return;
        }
        g.board[ny][nx] = cur.key;
      }
    }

    // Distinct tactile feedback based on drop speed:
    // - normal gravity: soft passive touch
    // - soft drop (holding down): noticeably firmer landing
    // - hard drop (instant slam): quick fly pulse + solid impact thud scaled to fall distance
    if (impact === 'hard' && dropDistance > 0) {
      const leadMs = dropDistance >= 8 ? 12 : 9;
      const thudMs = Math.min(54, 28 + Math.round(dropDistance * 1.6));
      triggerCustomHaptic([leadMs, 16, thudMs]);
    } else if (impact === 'soft') {
      triggerCustomHaptic(22);
    } else {
      triggerCustomHaptic(9);
    }

    const fullRows: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      if (g.board[r].every((cell) => cell !== null)) {
        fullRows.push(r);
      }
    }

    if (fullRows.length > 0) {
      const lineScores = [0, 100, 300, 500, 800];
      g.score += (lineScores[fullRows.length] ?? 800) * g.level;
      g.lines += fullRows.length;
      g.level = 1 + Math.floor(g.lines / 10);
      setScore(g.score);
      setLines(g.lines);
      setLevel(g.level);
      playGameSfx('line');

      // Spawn crisp dissolve burst particles across cleared blocks
      for (const r of fullRows) {
        for (let c = 0; c < COLS; c++) {
          const cellKey = g.board[r][c];
          const color = cellKey ? PIECE_COLORS[cellKey] : '#ffffff';
          const cx = c * CELL + CELL / 2;
          const cy = r * CELL + CELL / 2;
          for (let p = 0; p < 3; p++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 45 + Math.random() * 115;
            g.particles.push({
              x: cx + (Math.random() - 0.5) * 8,
              y: cy + (Math.random() - 0.5) * 8,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 40,
              size: 3 + Math.random() * 3.5,
              color: p === 0 ? '#ffffff' : color,
              life: 1,
            });
          }
        }
      }

      g.clearingRows = fullRows;
      g.clearAnimMs = CLEAR_ANIM_TOTAL_MS;
      g.current = null;
      return;
    }

    playGameSfx('drop');
    if (!spawnNextPiece()) {
      finishGame();
    }
  }, [finishGame, spawnNextPiece]);

  const moveHorizontal = useCallback((dx: number) => {
    if (phaseRef.current !== 'PLAYING') return;
    const g = gameRef.current;
    if (!g.current || g.clearingRows.length > 0) return;
    if (!collides(g.board, g.current.matrix, g.current.x + dx, g.current.y)) {
      g.current.x += dx;
      playGameSfx('move');
    }
  }, []);

  const rotatePiece = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const g = gameRef.current;
    const cur = g.current;
    if (!cur || cur.key === 'O' || g.clearingRows.length > 0) return;
    const rotated = rotateMatrixCW(cur.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const dx of kicks) {
      if (!collides(g.board, rotated, cur.x + dx, cur.y)) {
        cur.matrix = rotated;
        cur.x += dx;
        playGameSfx('rotate');
        return;
      }
    }
  }, []);

  const softDrop = useCallback((): boolean => {
    if (phaseRef.current !== 'PLAYING') return false;
    const g = gameRef.current;
    if (!g.current || g.clearingRows.length > 0) return false;
    if (!collides(g.board, g.current.matrix, g.current.x, g.current.y + 1)) {
      const cur = g.current;
      const color = PIECE_COLORS[cur.key];
      const topByCol = new Map<number, number>();
      for (let r = 0; r < cur.matrix.length; r++) {
        for (let c = 0; c < cur.matrix[r].length; c++) {
          if (!cur.matrix[r][c]) continue;
          const col = cur.x + c;
          const row = cur.y + r;
          const prev = topByCol.get(col);
          if (prev === undefined || row < prev) {
            topByCol.set(col, row);
          }
        }
      }
      for (const [col, row] of topByCol) {
        if (row >= 0) {
          g.dropTrails.push({
            x: col,
            yStart: row,
            yEnd: row + 1,
            color,
            life: 0.42,
            fadeRate: 3.8,
            strong: false,
          });
        }
      }
      cur.y += 1;
      g.score += 1;
      setScore(g.score);
      g.dropAccMs = 0;
      return false;
    }
    lockPiece('soft');
    return true;
  }, [lockPiece]);

  const startHold = useCallback(
    (dir: HoldDir) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (dir === 'left') {
        moveHorizontal(-1);
      } else if (dir === 'right') {
        moveHorizontal(1);
      } else {
        const locked = softDrop();
        if (locked) {
          stopHold('down');
          return;
        }
      }
      holdRef.current = {
        dir,
        elapsedMs: 0,
        arrAccMs: 0,
      };
      setActiveHold(dir);
    },
    [moveHorizontal, softDrop, stopHold],
  );

  const hardDrop = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const g = gameRef.current;
    const cur = g.current;
    if (!cur || g.clearingRows.length > 0) return;

    const startY = cur.y;
    let dropped = 0;
    while (!collides(g.board, cur.matrix, cur.x, cur.y + 1)) {
      cur.y += 1;
      dropped += 1;
    }

    if (dropped > 0) {
      const color = PIECE_COLORS[cur.key];
      // Find topmost and bottommost cell per occupied column for crisp motion streaks & landing impacts
      const colBounds = new Map<number, { top: number; bottom: number }>();
      let minCol = COLS;
      let maxCol = -1;
      let maxBottomRow = -1;

      for (let r = 0; r < cur.matrix.length; r++) {
        for (let c = 0; c < cur.matrix[r].length; c++) {
          if (!cur.matrix[r][c]) continue;
          const col = cur.x + c;
          const finalRow = cur.y + r;
          minCol = Math.min(minCol, col);
          maxCol = Math.max(maxCol, col);
          maxBottomRow = Math.max(maxBottomRow, finalRow);

          const startRow = startY + r;
          const prev = colBounds.get(col);
          if (!prev) {
            colBounds.set(col, { top: startRow, bottom: finalRow });
          } else {
            prev.top = Math.min(prev.top, startRow);
            prev.bottom = Math.max(prev.bottom, finalRow);
          }

          if (finalRow >= 0) {
            g.impactFlashes.push({
              x: col,
              y: finalRow,
              color,
              life: 1,
            });
          }
        }
      }

      for (const [col, bounds] of colBounds) {
        g.dropTrails.push({
          x: col,
          yStart: Math.max(0, bounds.top),
          yEnd: bounds.bottom,
          color,
          life: 1,
          fadeRate: 4.1,
          strong: true,
        });

        // Subtle landing sparks along the contact edge
        if (bounds.bottom >= 0) {
          const baseX = col * CELL + CELL / 2;
          const baseY = (bounds.bottom + 1) * CELL;
          const sparkCount = dropped >= 4 ? 2 : 1;
          for (let s = 0; s < sparkCount; s++) {
            const spread = (Math.random() - 0.5) * 90;
            g.particles.push({
              x: baseX + (Math.random() - 0.5) * 14,
              y: baseY - 2,
              vx: spread,
              vy: -(32 + Math.random() * 68),
              size: 2 + Math.random() * 2.2,
              color: s === 0 ? '#ffffff' : color,
              life: 0.72 + Math.random() * 0.25,
              gravity: 260,
              fadeRate: 3.4,
            });
          }
        }
      }

      if (minCol <= maxCol && maxBottomRow >= 0) {
        g.impactRings.push({
          x: minCol * CELL,
          y: (maxBottomRow + 1) * CELL,
          width: (maxCol - minCol + 1) * CELL,
          color,
          life: 1,
        });
      }

      // Micro vertical board bounce scaled to drop distance
      const amp = Math.min(4.5, 1.4 + dropped * 0.22);
      g.shakeAmp = Math.max(g.shakeAmp * 0.4, amp);
      g.shakeTotalMs = 135;
      g.shakeMs = g.shakeTotalMs;

      g.score += dropped * 2;
      setScore(g.score);
    }

    g.dropAccMs = 0;
    lockPiece(dropped > 0 ? 'hard' : 'soft', dropped);
  }, [lockPiece]);

  const startGame = useCallback(() => {
    const g = gameRef.current;
    g.board = createEmptyBoard();
    g.bag = shuffledBag();
    g.nextKey = pullKey();
    g.score = 0;
    g.lines = 0;
    g.level = 1;
    g.dropAccMs = 0;
    g.clearingRows = [];
    g.clearAnimMs = 0;
    g.particles = [];
    g.dropTrails = [];
    g.impactFlashes = [];
    g.impactRings = [];
    g.shakeMs = 0;
    g.shakeAmp = 0;
    setScore(0);
    setLines(0);
    setLevel(1);
    savedThisRunRef.current = false;
    setSavedThisRun(false);
    setTetrisSpeakersMode(false);
    spawnNextPiece();
    const player = getSharedTetrisPlayer();
    player.resetAudio();
    setSyncedPhase('PLAYING');
    if (trackRef.current !== 'off' && !musicPausedRef.current) {
      player.start(trackRef.current, { restart: true });
    }
  }, [pullKey, setSyncedPhase, spawnNextPiece]);

  const handleSaveCurrent = useCallback(() => {
    const g = gameRef.current;
    if (g.score <= 0 || savedThisRunRef.current) return;
    savedThisRunRef.current = true;
    const nextStats = updateTetrisBest(g.score, g.lines);
    setLocalBest(nextStats.tetrisBest);
    setLocalBestLines(nextStats.tetrisBestLines);
    onStatsUpdated(nextStats);
    void onSaveRecord?.({ gameId: 'tetris', score: g.score, lines: g.lines });
    setSavedThisRun(true);
    playGameSfx('score');
  }, [onSaveRecord, onStatsUpdated]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') setSyncedPhase('PAUSED');
    else if (phaseRef.current === 'PAUSED') setSyncedPhase('PLAYING');
  }, [setSyncedPhase]);

  const handleSelectTrack = (nextTrack: TetrisTrackId) => {
    selectTetrisMusicTrack(nextTrack);
  };

  const handleStepTrack = (delta: -1 | 1) => {
    stepTetrisMusicTrack(delta);
  };

  const handleToggleMusicPause = () => {
    toggleTetrisMusicPause();
  };

  const handleVolumeChange = (nextVol: number) => {
    setTetrisMusicVolumeLevel(nextVol);
  };

  const handleToggleMute = () => {
    toggleTetrisMusicMute();
  };

  const handleOpenCustomPicker = (replaceId?: CustomTrackId) => {
    setCustomError(null);
    pendingReplaceSlotRef.current = replaceId;
    if (customFileInputRef.current) {
      customFileInputRef.current.multiple = !replaceId;
      customFileInputRef.current.value = '';
      customFileInputRef.current.click();
    }
  };

  const handleCustomFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    const replaceId = pendingReplaceSlotRef.current;
    pendingReplaceSlotRef.current = undefined;
    e.target.value = '';
    if (fileList.length === 0) return;

    if (replaceId) {
      const result = addOrReplaceCustomTrack(fileList[0], replaceId);
      if (!result.ok) {
        setCustomError(result.error);
      } else {
        setCustomError(null);
      }
      return;
    }

    const batch = addCustomTracksBatch(fileList);
    setCustomError(batch.error ?? null);
  };

  const handleRemoveCustomTrack = (id: CustomTrackId) => {
    removeCustomTrack(id);
    setCustomError(null);
  };

  const handleOpenFolderPicker = () => {
    setFolderError(null);
    if (folderInputRef.current) {
      folderInputRef.current.value = '';
      folderInputRef.current.click();
    }
  };

  const handleFolderInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;
    const result = connectMusicFolderFiles(fileList);
    setFolderError(result.error ?? null);
    if (result.tracks.length > 0) {
      setFolderLibraryOpen(true);
      setCustomSongsOpen(false);
      setNeonSettingsOpen(false);
    }
  };

  const handleDisconnectFolder = () => {
    disconnectMusicFolder();
    setFolderError(null);
  };

  const updateNeonPrefs = (patch: Partial<NeonPrefs>) => {
    setNeonPrefs((prev) => {
      const next: NeonPrefs = {
        enabled: patch.enabled ?? prev.enabled,
        mode: patch.mode ?? prev.mode,
        color: patch.color && isHexColor(patch.color) ? patch.color : prev.color,
        intensity: patch.intensity !== undefined ? clampIntensity(patch.intensity, DEFAULT_NEON_INTENSITY) : prev.intensity,
        guitarMode: patch.guitarMode ?? prev.guitarMode,
        guitarColor: patch.guitarColor && isHexColor(patch.guitarColor) ? patch.guitarColor : prev.guitarColor,
        guitarIntensity:
          patch.guitarIntensity !== undefined
            ? clampIntensity(patch.guitarIntensity, DEFAULT_GUITAR_NEON_INTENSITY)
            : prev.guitarIntensity,
      };
      saveNeonPrefs(next);
      return next;
    });
  };

  const handleToggleNeonEnabled = () => {
    setNeonPrefs((prev) => {
      const nextEnabled = !prev.enabled;
      const next: NeonPrefs = {
        ...prev,
        enabled: nextEnabled,
        intensity: nextEnabled && prev.intensity === 0 ? DEFAULT_NEON_INTENSITY : prev.intensity,
      };
      saveNeonPrefs(next);
      return next;
    });
  };

  const handlePickNeonColor = (hex: string) => {
    if (!isHexColor(hex)) return;
    updateNeonPrefs({ enabled: true, mode: 'custom', color: hex });
  };

  const handleSetNeonMode = (mode: NeonMode) => {
    updateNeonPrefs({ enabled: true, mode });
  };

  const handleNeonIntensityChange = (val: number) => {
    updateNeonPrefs({ enabled: val > 0, intensity: val });
  };

  const handlePickGuitarColor = (hex: string) => {
    if (!isHexColor(hex)) return;
    updateNeonPrefs({
      enabled: true,
      guitarMode: 'custom',
      guitarColor: hex,
      guitarIntensity: neonPrefs.guitarIntensity === 0 ? DEFAULT_GUITAR_NEON_INTENSITY : neonPrefs.guitarIntensity,
    });
  };

  const handleSetGuitarDriveMode = () => {
    updateNeonPrefs({
      enabled: true,
      guitarMode: 'drive',
      guitarIntensity: neonPrefs.guitarIntensity === 0 ? DEFAULT_GUITAR_NEON_INTENSITY : neonPrefs.guitarIntensity,
    });
  };

  const handleGuitarIntensityChange = (val: number) => {
    updateNeonPrefs({ guitarIntensity: val });
  };

  const handleToggleGarland = () => {
    setGarlandEnabled((prev) => {
      const next = !prev;
      saveGarlandEnabled(next);
      return next;
    });
  };

  const handleToggleSpeakersMode = useCallback(() => {
    const next = !speakersModeRef.current;
    if (next && phaseRef.current === 'PLAYING') {
      setSyncedPhase('PAUSED');
    }
    setTetrisSpeakersMode(next);
  }, [setSyncedPhase]);

  useEffect(() => {
    drawPreview(gameRef.current.nextKey);
  }, [drawPreview]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (speakersModeRef.current) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setTetrisSpeakersMode(false);
        } else if (e.code === 'Space') {
          e.preventDefault();
          toggleTetrisMusicPause();
        }
        return;
      }
      if (phaseRef.current === 'TITLE_MENU' && e.code === 'Space') {
        e.preventDefault();
        startGame();
        return;
      }
      if (phaseRef.current === 'GAME_OVER' && e.code === 'Space') {
        e.preventDefault();
        startGame();
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        if (!e.repeat) startHold('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        if (!e.repeat) startHold('right');
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) rotatePiece();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (!e.repeat) startHold('down');
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) hardDrop();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        stopHold('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        stopHold('right');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        stopHold('down');
      }
    };

    const clearAllHolds = () => stopHold();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllHolds);
    window.addEventListener('pointerup', clearAllHolds);
    window.addEventListener('pointercancel', clearAllHolds);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllHolds);
      window.removeEventListener('pointerup', clearAllHolds);
      window.removeEventListener('pointercancel', clearAllHolds);
    };
  }, [hardDrop, rotatePiece, startGame, startHold, stopHold, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BOARD_W * dpr;
    canvas.height = BOARD_H * dpr;

    let rafId = 0;
    let lastTs = performance.now();

    const drawBlock = (
      x: number,
      y: number,
      color: string,
      alpha = 1,
      scale = 1,
      flashMix = 0,
    ) => {
      if (y < 0 || scale <= 0.02 || alpha <= 0.01) return;
      const inner = CELL - 2;
      // Fast path for static locked blocks: zero save/translate/scale/restore overhead
      if (scale === 1 && flashMix === 0) {
        const px = x * CELL + 1;
        const py = y * CELL + 1;
        if (alpha !== 1) ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(px, py, inner, inner);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.fillRect(px, py, inner, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(px, py + inner - 3, inner, 3);
        if (alpha !== 1) ctx.globalAlpha = 1;
        return;
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      const cx = x * CELL + CELL / 2;
      const cy = y * CELL + CELL / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const half = CELL / 2;
      ctx.fillStyle = color;
      ctx.fillRect(-half + 1, -half + 1, inner, inner);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(-half + 1, -half + 1, inner, 3);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(-half + 1, half - 4, inner, 3);

      if (flashMix > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, flashMix)})`;
        ctx.fillRect(-half + 1, -half + 1, inner, inner);
      }

      ctx.restore();
    };

    const neonCache = {
      mode: '' as NeonMode | '',
      r: -1,
      g: -1,
      b: -1,
      hueBucket: -1,
      hidden: false,
      lastColorUpdateTs: 0,
      coreOpL: -1,
      coreOpR: -1,
      coreScaleL: -1,
      coreScaleR: -1,
      haloOpL: -1,
      haloOpR: -1,
      haloScaleL: -1,
      haloScaleR: -1,
      edgeOpL: -1,
      edgeOpR: -1,
      smoothBrightL: 0.18,
      smoothBrightR: 0.18,
      smoothSurgeL: 0,
      smoothSurgeR: 0,
      guitarColorKey: '',
      guitarR: -1,
      guitarG: -1,
      guitarB: -1,
      lastGuitarColorUpdateTs: 0,
      guitarOpL: -1,
      guitarOpR: -1,
      guitarScaleL: -1,
      guitarScaleR: -1,
      guitarValL: 0,
      guitarValR: 0,
      panPos: 0,
      topPanColorKey: '',
      topPanOp: -1,
      topPanX: 999,
    };

    const tick = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTs));
      const dtSec = dtMs / 1000;
      lastTs = now;
      const g = gameRef.current;

      // Update clearing & landing particles smoothly
      if (g.particles.length > 0) {
        for (const p of g.particles) {
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.vy += (p.gravity ?? 320) * dtSec;
          p.life -= dtSec * (p.fadeRate ?? 2.8);
        }
        g.particles = g.particles.filter((p) => p.life > 0);
      }

      // Update drop trails, impact flashes, rings & micro-bounce
      if (g.dropTrails.length > 0) {
        for (const t of g.dropTrails) {
          t.life -= dtSec * t.fadeRate;
        }
        g.dropTrails = g.dropTrails.filter((t) => t.life > 0);
      }
      if (g.impactFlashes.length > 0) {
        for (const f of g.impactFlashes) {
          f.life -= dtSec * 5.8;
        }
        g.impactFlashes = g.impactFlashes.filter((f) => f.life > 0);
      }
      if (g.impactRings.length > 0) {
        for (const ring of g.impactRings) {
          ring.life -= dtSec * 4.8;
        }
        g.impactRings = g.impactRings.filter((ring) => ring.life > 0);
      }
      if (g.shakeMs > 0) {
        g.shakeMs = Math.max(0, g.shakeMs - dtMs);
        if (g.shakeMs === 0) g.shakeAmp = 0;
      }

      if (!speakersModeRef.current) {
        if (phaseRef.current === 'PLAYING') {
          if (g.clearingRows.length > 0) {
            g.clearAnimMs = Math.max(0, g.clearAnimMs - dtMs);
            if (g.clearAnimMs <= 0) {
              const clearedSet = new Set(g.clearingRows);
              const nextBoard: (PieceKey | null)[][] = [];
              for (let r = 0; r < ROWS; r++) {
                if (!clearedSet.has(r)) {
                  nextBoard.push(g.board[r]);
                }
              }
              while (nextBoard.length < ROWS) {
                nextBoard.unshift(Array<PieceKey | null>(COLS).fill(null));
              }
              g.board = nextBoard;
              g.clearingRows = [];
              if (!spawnNextPiece()) {
                finishGame();
              }
            }
          } else if (g.current) {
            // DAS + ARR hold-to-move auto-repeat
            const hold = holdRef.current;
            if (hold.dir) {
              const dasMs = hold.dir === 'down' ? DAS_SOFT_DROP_MS : DAS_HORIZONTAL_MS;
              const arrMs = hold.dir === 'down' ? ARR_SOFT_DROP_MS : ARR_HORIZONTAL_MS;
              hold.elapsedMs += dtMs;
              if (hold.elapsedMs >= dasMs) {
                hold.arrAccMs += dtMs;
                while (
                  hold.arrAccMs >= arrMs &&
                  g.current &&
                  g.clearingRows.length === 0 &&
                  phaseRef.current === 'PLAYING'
                ) {
                  hold.arrAccMs -= arrMs;
                  if (hold.dir === 'left') {
                    moveHorizontal(-1);
                  } else if (hold.dir === 'right') {
                    moveHorizontal(1);
                  } else if (hold.dir === 'down') {
                    const locked = softDrop();
                    if (locked) {
                      stopHold('down');
                      break;
                    }
                  }
                }
              }
            }

            if (g.current && g.clearingRows.length === 0 && phaseRef.current === 'PLAYING') {
              const dropIntervalMs = Math.max(95, 760 - (g.level - 1) * 65);
              g.dropAccMs += dtMs;
              if (g.dropAccMs >= dropIntervalMs) {
                g.dropAccMs -= dropIntervalMs;
                if (!collides(g.board, g.current.matrix, g.current.x, g.current.y + 1)) {
                  g.current.y += 1;
                } else {
                  lockPiece(holdRef.current.dir === 'down' ? 'soft' : 'normal');
                }
              }
            }
          }
        }

        ctx.save();
        ctx.scale(dpr, dpr);

        // Dark slate arcade board
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, BOARD_W, BOARD_H);

        // Subtle damped vertical thud on hard drop
        let shakeOffsetY = 0;
        if (g.shakeMs > 0 && g.shakeTotalMs > 0) {
          const p = g.shakeMs / g.shakeTotalMs; // 1 -> 0
          shakeOffsetY = Math.sin(p * Math.PI) * p * g.shakeAmp;
        }
        ctx.save();
        ctx.translate(0, shakeOffsetY);

        // Batched subtle grid (single stroke call instead of 29 separate paths)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let c = 1; c < COLS; c++) {
          const x = c * CELL;
          ctx.moveTo(x, 0);
          ctx.lineTo(x, BOARD_H);
        }
        for (let r = 1; r < ROWS; r++) {
          const y = r * CELL;
          ctx.moveTo(0, y);
          ctx.lineTo(BOARD_W, y);
        }
        ctx.stroke();

        const clearingSet = g.clearingRows.length > 0 ? new Set(g.clearingRows) : null;
        const animProgress =
          clearingSet !== null ? Math.min(1, Math.max(0, 1 - g.clearAnimMs / CLEAR_ANIM_TOTAL_MS)) : 0;

        // Fast-drop light beam trails behind falling/landed piece
        for (const trail of g.dropTrails) {
          const x = trail.x * CELL + 1;
          const w = CELL - 2;
          const yTop = Math.max(0, trail.yStart * CELL);
          const yBottom = (trail.yEnd + 1) * CELL;
          const h = Math.max(CELL, yBottom - yTop);
          const eased = Math.max(0, Math.min(1, trail.life));

          ctx.save();
          if (trail.strong) {
            const grad = ctx.createLinearGradient(0, yTop, 0, yBottom);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            grad.addColorStop(0.55, trail.color);
            grad.addColorStop(1, '#ffffff');
            ctx.globalAlpha = eased * eased * 0.42;
            ctx.fillStyle = grad;
            ctx.fillRect(x, yTop, w, h);

            // Crisp inner white streak at the very start of the drop
            if (eased > 0.45) {
              const coreAlpha = (eased - 0.45) / 0.55;
              ctx.globalAlpha = coreAlpha * 0.34;
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(x + w * 0.34, yTop + h * 0.15, w * 0.32, h * 0.85);
            }
          } else {
            ctx.globalAlpha = eased * 0.22;
            ctx.fillStyle = trail.color;
            ctx.fillRect(x, yTop, w, h);
          }
          ctx.restore();
        }

        // Locked cells + animated clearing rows
        for (let r = 0; r < ROWS; r++) {
          const isClearing = clearingSet?.has(r) ?? false;

          if (isClearing) {
            // Luminous horizontal sweep highlight behind shrinking blocks
            const glowAlpha = animProgress < 0.35 ? 0.65 : Math.max(0, (1 - animProgress) * 0.7);
            ctx.fillStyle = `rgba(255, 255, 255, ${glowAlpha * 0.35})`;
            ctx.fillRect(0, r * CELL, BOARD_W, CELL);
          }

          for (let c = 0; c < COLS; c++) {
            const cell = g.board[r][c];
            if (!cell) continue;
            if (isClearing) {
              // Stagger shrink slightly from center outward for satisfying ripple
              const distNorm = Math.abs(c - 4.5) / 5;
              const localP = Math.max(0, Math.min(1, (animProgress - distNorm * 0.16) / 0.84));
              if (localP < 0.28) {
                const flash = Math.sin((localP / 0.28) * Math.PI) * 0.9;
                drawBlock(c, r, PIECE_COLORS[cell], 1, 1 + flash * 0.08, flash);
              } else {
                const shrinkP = (localP - 0.28) / 0.72;
                const eased = 1 - shrinkP * shrinkP;
                drawBlock(c, r, PIECE_COLORS[cell], eased, eased, 0.4 * (1 - shrinkP));
              }
            } else {
              drawBlock(c, r, PIECE_COLORS[cell]);
            }
          }
        }

        // Hard-drop landing flash overlay on just-locked cells
        for (const flash of g.impactFlashes) {
          const alpha = Math.max(0, Math.min(1, flash.life));
          drawBlock(
            flash.x,
            flash.y,
            flash.color,
            alpha * 0.88,
            1 + alpha * 0.06,
            alpha * 0.85,
          );
        }

        // Crisp horizontal shockwave line beneath landed hard-dropped piece
        for (const ring of g.impactRings) {
          const progress = 1 - Math.max(0, Math.min(1, ring.life));
          const expand = progress * 14;
          ctx.save();
          ctx.globalAlpha = Math.max(0, ring.life) * 0.75;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(
            ring.x - expand / 2,
            ring.y - 2,
            ring.width + expand,
            2.5,
          );
          ctx.globalAlpha = Math.max(0, ring.life) * 0.5;
          ctx.fillStyle = ring.color;
          ctx.fillRect(
            ring.x - expand,
            ring.y - 4,
            ring.width + expand * 2,
            6,
          );
          ctx.restore();
        }

        // Ghost & active piece
        if (g.current && phaseRef.current !== 'TITLE_MENU') {
          let ghostY = g.current.y;
          while (!collides(g.board, g.current.matrix, g.current.x, ghostY + 1)) {
            ghostY += 1;
          }
          const color = PIECE_COLORS[g.current.key];
          for (let r = 0; r < g.current.matrix.length; r++) {
            for (let c = 0; c < g.current.matrix[r].length; c++) {
              if (!g.current.matrix[r][c]) continue;
              if (ghostY !== g.current.y) {
                drawBlock(g.current.x + c, ghostY + r, color, 0.22);
              }
              drawBlock(g.current.x + c, g.current.y + r, color, 1);
            }
          }
        }

        // Clear & landing spark particles on top
        for (const p of g.particles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          ctx.restore();
        }

        ctx.restore(); // shake transform
        ctx.restore();
      }

      // GPU-composited audio-reactive neon side lighting, top New Year garland & speakers (zero layout reflow)
      const sample = getSharedTetrisPlayer().sampleAudioEnergy(dtSec);
      garlandRef.current?.update(sample, dtSec, now);
      const targetHeat = sample?.active ? sample.mood : 0;
      const isRegularHeat = sample?.profile === 'regular';
      const heatTau = isRegularHeat
        ? targetHeat > neonHeatRef.current
          ? 0.14
          : 0.32
        : targetHeat > neonHeatRef.current
          ? 0.22
          : 0.45;
      neonHeatRef.current += (targetHeat - neonHeatRef.current) * (1 - Math.exp(-dtSec / heatTau));

      const s = neonIntensityRef.current / 100;
      const lBar = leftNeonBarRef.current;
      const rBar = rightNeonBarRef.current;
      const lHalo = leftNeonHaloRef.current;
      const rHalo = rightNeonHaloRef.current;
      const lEdge = leftBoardGlowRef.current;
      const rEdge = rightBoardGlowRef.current;
      const lGuitarFlare = leftGuitarFlareRef.current;
      const rGuitarFlare = rightGuitarFlareRef.current;
      const lGuitarCore = leftGuitarCoreRef.current;
      const rGuitarCore = rightGuitarCoreRef.current;
      const tPanTrack = topPanTrackRef.current;
      const tPanMover = topPanMoverRef.current;
      const tPanSpark = topPanSparkRef.current;

      if (!neonEnabledRef.current || s <= 0.01) {
        if (!neonCache.hidden) {
          neonCache.hidden = true;
          neonCache.coreOpL = -1;
          neonCache.coreOpR = -1;
          neonCache.coreScaleL = -1;
          neonCache.coreScaleR = -1;
          neonCache.haloOpL = -1;
          neonCache.haloOpR = -1;
          neonCache.haloScaleL = -1;
          neonCache.haloScaleR = -1;
          neonCache.edgeOpL = -1;
          neonCache.edgeOpR = -1;
          neonCache.guitarOpL = -1;
          neonCache.guitarOpR = -1;
          neonCache.guitarScaleL = -1;
          neonCache.guitarScaleR = -1;
          neonCache.topPanOp = -1;
          neonCache.topPanX = 999;
          if (lBar) lBar.style.opacity = '0';
          if (rBar) rBar.style.opacity = '0';
          if (lHalo) lHalo.style.opacity = '0';
          if (rHalo) rHalo.style.opacity = '0';
          if (lEdge) lEdge.style.opacity = '0';
          if (rEdge) rEdge.style.opacity = '0';
          if (lGuitarFlare) lGuitarFlare.style.opacity = '0';
          if (rGuitarFlare) rGuitarFlare.style.opacity = '0';
          if (lGuitarCore) lGuitarCore.style.opacity = '0';
          if (rGuitarCore) rGuitarCore.style.opacity = '0';
          if (tPanTrack) tPanTrack.style.opacity = '0';
          if (tPanMover) tPanMover.style.opacity = '0';
        }
      } else {
        neonCache.hidden = false;
        const mode = neonModeRef.current;
        const isDynamic = mode === 'dynamic';
        const isRgb = mode === 'rgb';
        const modeChanged = neonCache.mode !== mode;

        if (isRgb) {
          // Smooth flowing rainbow speed gently picks up on music beats/energy
          const flowSpeed = sample?.active
            ? 38 + sample.energy * 36 + sample.surge * 32
            : 26;
          neonRgbHueRef.current = (neonRgbHueRef.current + flowSpeed * dtSec) % 360;
          const hue = neonRgbHueRef.current;
          const hueBucket = Math.floor(hue / 3);
          const shouldPaintRgb =
            modeChanged || (hueBucket !== neonCache.hueBucket && now - neonCache.lastColorUpdateTs >= 105);

          if (shouldPaintRgb) {
            neonCache.mode = mode;
            neonCache.hueBucket = hueBucket;
            neonCache.lastColorUpdateTs = now;
            neonCache.r = -1;

            const cTop = hueToNeonRgb(hue);
            const cMid = hueToNeonRgb(hue + 72);
            const cBot = hueToNeonRgb(hue + 144);
            const cOppTop = hueToNeonRgb(hue + 40);
            const cOppMid = hueToNeonRgb(hue + 112);
            const cOppBot = hueToNeonRgb(hue + 184);

            // Flowing vertical rainbow on the neon core strips (opposite side slightly phase-shifted)
            if (lBar) {
              lBar.style.background = `linear-gradient(to bottom, rgba(${cTop.r},${cTop.g},${cTop.b},0.92) 0%, rgba(${cMid.r},${cMid.g},${cMid.b},1) 50%, rgba(${cBot.r},${cBot.g},${cBot.b},0.92) 100%)`;
            }
            if (rBar) {
              rBar.style.background = `linear-gradient(to bottom, rgba(${cOppTop.r},${cOppTop.g},${cOppTop.b},0.92) 0%, rgba(${cOppMid.r},${cOppMid.g},${cOppMid.b},1) 50%, rgba(${cOppBot.r},${cOppBot.g},${cOppBot.b},0.92) 100%)`;
            }

            // Crisp single vertical rainbow gradient faded horizontally by a static mask (set once on mode switch)
            if (lHalo) {
              lHalo.style.background = `linear-gradient(to bottom, rgba(${cTop.r},${cTop.g},${cTop.b},0.68) 0%, rgba(${cMid.r},${cMid.g},${cMid.b},0.74) 50%, rgba(${cBot.r},${cBot.g},${cBot.b},0.68) 100%)`;
            }
            if (rHalo) {
              rHalo.style.background = `linear-gradient(to bottom, rgba(${cOppTop.r},${cOppTop.g},${cOppTop.b},0.68) 0%, rgba(${cOppMid.r},${cOppMid.g},${cOppMid.b},0.74) 50%, rgba(${cOppBot.r},${cOppBot.g},${cOppBot.b},0.68) 100%)`;
            }
            if (lEdge) {
              lEdge.style.background = `linear-gradient(to bottom, rgba(${cTop.r},${cTop.g},${cTop.b},0.72) 0%, rgba(${cMid.r},${cMid.g},${cMid.b},0.75) 50%, rgba(${cBot.r},${cBot.g},${cBot.b},0.72) 100%)`;
            }
            if (rEdge) {
              rEdge.style.background = `linear-gradient(to bottom, rgba(${cOppTop.r},${cOppTop.g},${cOppTop.b},0.72) 0%, rgba(${cOppMid.r},${cOppMid.g},${cOppMid.b},0.75) 50%, rgba(${cOppBot.r},${cOppBot.g},${cOppBot.b},0.72) 100%)`;
            }

            if (modeChanged) {
              if (lHalo) {
                lHalo.style.maskImage = 'linear-gradient(to right, black 0%, rgba(0,0,0,0.42) 40%, transparent 100%)';
                lHalo.style.webkitMaskImage = 'linear-gradient(to right, black 0%, rgba(0,0,0,0.42) 40%, transparent 100%)';
              }
              if (rHalo) {
                rHalo.style.maskImage = 'linear-gradient(to left, black 0%, rgba(0,0,0,0.42) 40%, transparent 100%)';
                rHalo.style.webkitMaskImage = 'linear-gradient(to left, black 0%, rgba(0,0,0,0.42) 40%, transparent 100%)';
              }
              if (lEdge) {
                lEdge.style.maskImage = 'linear-gradient(to right, black 0%, rgba(0,0,0,0.22) 32%, transparent 100%)';
                lEdge.style.webkitMaskImage = 'linear-gradient(to right, black 0%, rgba(0,0,0,0.22) 32%, transparent 100%)';
              }
              if (rEdge) {
                rEdge.style.maskImage = 'linear-gradient(to left, black 0%, rgba(0,0,0,0.22) 32%, transparent 100%)';
                rEdge.style.webkitMaskImage = 'linear-gradient(to left, black 0%, rgba(0,0,0,0.22) 32%, transparent 100%)';
              }
            }
          }
        } else {
          const { r, g: gc, b } = isDynamic
            ? dynamicRockColor(neonHeatRef.current)
            : neonRgbRef.current;

          // Only update CSS backgrounds/gradients when color meaningfully shifts (instant on static/mode change, ~12Hz max in dynamic mode)
          const colorDelta = Math.abs(r - neonCache.r) + Math.abs(gc - neonCache.g) + Math.abs(b - neonCache.b);
          const shouldPaintColor =
            modeChanged ||
            neonCache.r < 0 ||
            (!isDynamic && colorDelta > 0) ||
            (isDynamic && colorDelta >= 10 && now - neonCache.lastColorUpdateTs >= 105);

          if (shouldPaintColor) {
            neonCache.mode = mode;
            neonCache.r = r;
            neonCache.g = gc;
            neonCache.b = b;
            neonCache.hueBucket = -1;
            neonCache.lastColorUpdateTs = now;

            if (lHalo) {
              lHalo.style.maskImage = '';
              lHalo.style.webkitMaskImage = '';
            }
            if (rHalo) {
              rHalo.style.maskImage = '';
              rHalo.style.webkitMaskImage = '';
            }
            if (lEdge) {
              lEdge.style.maskImage = '';
              lEdge.style.webkitMaskImage = '';
            }
            if (rEdge) {
              rEdge.style.maskImage = '';
              rEdge.style.webkitMaskImage = '';
            }

            const coreGrad = `linear-gradient(to bottom, rgba(${r},${gc},${b},0.45) 0%, rgba(${r},${gc},${b},1) 50%, rgba(${r},${gc},${b},0.45) 100%)`;
            if (lBar) lBar.style.background = coreGrad;
            if (rBar) rBar.style.background = coreGrad;

            const leftHaloGrad = `linear-gradient(to right, rgba(${r},${gc},${b},0.74) 0%, rgba(${r},${gc},${b},0.32) 46%, rgba(${r},${gc},${b},0) 100%)`;
            const rightHaloGrad = `linear-gradient(to left, rgba(${r},${gc},${b},0.74) 0%, rgba(${r},${gc},${b},0.32) 46%, rgba(${r},${gc},${b},0) 100%)`;
            if (lHalo) lHalo.style.background = leftHaloGrad;
            if (rHalo) rHalo.style.background = rightHaloGrad;

            const leftEdgeGrad = `linear-gradient(to right, rgba(${r},${gc},${b},0.72) 0%, rgba(${r},${gc},${b},0.16) 28%, rgba(${r},${gc},${b},0) 100%)`;
            const rightEdgeGrad = `linear-gradient(to left, rgba(${r},${gc},${b},0.72) 0%, rgba(${r},${gc},${b},0.16) 28%, rgba(${r},${gc},${b},0) 100%)`;
            if (lEdge) lEdge.style.background = leftEdgeGrad;
            if (rEdge) rEdge.style.background = rightEdgeGrad;
          }
        }

        // Tri-layer brightness per stereo side (identical in mono, independent in real stereo):
        // 1) Steady, even sustained glow during held notes / heavy sections (NO wavy shimmer!)
        // 2) Rhythmic beat/bass pulse
        // 3) Crisp drum transient flash layered on top with headroom so drums ALWAYS pop
        const idleBreath = 0.18 + 0.08 * Math.sin(now * 0.0022);
        const strengthScale = 0.28 + 0.72 * s;
        const haloScaleAmt = 0.18 + 0.82 * s;
        const edgeScaleAmt = 0.2 + 0.8 * s;

        const computeSideNeon = (
          side: { bass: number; mid: number; high: number; energy: number; drum: number; sustain: number } | undefined,
          prevBright: number,
          prevSurge: number,
        ): [number, number] => {
          if (!sample?.active) {
            const k = 1 - Math.exp(-dtSec / 0.22);
            return [prevBright + (idleBreath - prevBright) * k, prevSurge * Math.exp(-dtSec / 0.2)];
          }
          const isRegular = sample.profile === 'regular';
          const sBass = side?.bass ?? sample.bass;
          const sMid = side?.mid ?? sample.mid;
          const sEnergy = side?.energy ?? sample.energy;
          const sDrum = side?.drum ?? sample.drum;
          const sSustain = side?.sustain ?? sample.sustain;

          const beatPunch = Math.min(1, sBass * 0.62 + sEnergy * 0.38);
          const drumHit = Math.min(1, Math.pow(sDrum, isRegular ? 1.12 : 1.02));

          let targetBright: number;
          let targetSurge: number;
          if (isRegular) {
            const wallOfSound = Math.min(1, Math.max(0, neonHeatRef.current * 0.88 + sample.surge * 0.34));
            const sustainLevel = Math.max(wallOfSound * 0.6, sSustain * 0.56);
            const fullWave = Math.min(1, sMid * 0.42 + sBass * 0.36 + sEnergy * 0.22);
            const beatLevel = Math.pow(fullWave, 1.15) * 0.64;
            const baseGlow = Math.max(sustainLevel, beatLevel);
            targetBright = Math.min(1, baseGlow + drumHit * (0.58 - baseGlow * 0.22));
            targetSurge = Math.min(1, Math.max(sample.surge * 0.9, wallOfSound * 0.58, sSustain * 0.46, drumHit * 0.94));
          } else {
            const wallOfSound = Math.min(1, Math.max(0, neonHeatRef.current * 0.92 + sample.surge * 0.4));
            // Steady even sustained glow so held notes don't flicker or pulse in waves
            const sustainLevel = Math.max(wallOfSound * 0.66, sSustain * 0.6);
            const beatLevel = Math.pow(beatPunch, 1.2) * 0.64;
            const baseGlow = Math.max(sustainLevel, beatLevel);
            targetBright = Math.min(1, baseGlow + drumHit * (0.6 - baseGlow * 0.2));
            targetSurge = Math.min(1, Math.max(sample.surge * 0.92, wallOfSound * 0.62, sSustain * 0.5, drumHit * 0.96));
          }

          // When a note sustains without a sharp drum hit, smooth the light noticeably for an even steady glow;
          // sharp drum hits still punch upward instantly!
          const steadyFactor = Math.max(0, Math.min(1, sSustain * (1 - drumHit * 0.9)));
          const brightTau =
            drumHit > 0.36 && targetBright > prevBright
              ? 0.018
              : targetBright > prevBright
                ? 0.055 + steadyFactor * 0.14
                : 0.14 + steadyFactor * 0.26;
          const surgeTau =
            drumHit > 0.36 && targetSurge > prevSurge
              ? 0.025
              : 0.16 + steadyFactor * 0.22;

          const nextBright = prevBright + (targetBright - prevBright) * (1 - Math.exp(-dtSec / brightTau));
          const nextSurge = prevSurge + (targetSurge - prevSurge) * (1 - Math.exp(-dtSec / surgeTau));
          return [nextBright, nextSurge];
        };

        const [brightL, surgeL] = computeSideNeon(sample?.left, neonCache.smoothBrightL, neonCache.smoothSurgeL);
        const [brightR, surgeR] = computeSideNeon(sample?.right, neonCache.smoothBrightR, neonCache.smoothSurgeR);
        neonCache.smoothBrightL = brightL;
        neonCache.smoothBrightR = brightR;
        neonCache.smoothSurgeL = surgeL;
        neonCache.smoothSurgeR = surgeR;

        // Scale left/right neon intensity directly by real stereo direction (equal in mono, louder side brighter)
        const targetPan = sample?.active ? (sample.stereoPan ?? 0) : 0; // -1 left .. 0 center .. +1 right
        const panTau = Math.abs(targetPan) > Math.abs(neonCache.panPos) ? 0.045 : 0.14;
        neonCache.panPos += (targetPan - neonCache.panPos) * (1 - Math.exp(-dtSec / panTau));
        const pan = neonCache.panPos;
        const absPan = Math.abs(pan);
        const panWeightL = pan < 0 ? 1 + absPan * 0.24 : Math.max(0.24, 1 - absPan * 0.76);
        const panWeightR = pan > 0 ? 1 + absPan * 0.24 : Math.max(0.24, 1 - absPan * 0.76);

        const coreOpL = Math.min(1, (0.2 + brightL * 0.94) * strengthScale * panWeightL);
        const coreScaleL = (0.76 + brightL * 0.72 + surgeL * 0.36) * (0.78 + 0.32 * panWeightL);
        const haloOpL = Math.min(0.96, (0.06 + brightL * 0.84 + surgeL * 0.24) * haloScaleAmt * panWeightL);
        const haloScaleL = (0.3 + brightL * 0.78 + surgeL * 0.42) * (0.72 + 0.36 * panWeightL);
        const edgeOpL = Math.min(0.92, (0.08 + brightL * 0.82) * edgeScaleAmt * panWeightL);

        const coreOpR = Math.min(1, (0.2 + brightR * 0.94) * strengthScale * panWeightR);
        const coreScaleR = (0.76 + brightR * 0.72 + surgeR * 0.36) * (0.78 + 0.32 * panWeightR);
        const haloOpR = Math.min(0.96, (0.06 + brightR * 0.84 + surgeR * 0.24) * haloScaleAmt * panWeightR);
        const haloScaleR = (0.3 + brightR * 0.78 + surgeR * 0.42) * (0.72 + 0.36 * panWeightR);
        const edgeOpR = Math.min(0.92, (0.08 + brightR * 0.82) * edgeScaleAmt * panWeightR);

        if (Math.abs(coreOpL - neonCache.coreOpL) > 0.008) {
          neonCache.coreOpL = coreOpL;
          if (lBar) lBar.style.opacity = coreOpL.toFixed(3);
        }
        if (Math.abs(coreOpR - neonCache.coreOpR) > 0.008) {
          neonCache.coreOpR = coreOpR;
          if (rBar) rBar.style.opacity = coreOpR.toFixed(3);
        }
        if (Math.abs(coreScaleL - neonCache.coreScaleL) > 0.015) {
          neonCache.coreScaleL = coreScaleL;
          if (lBar) lBar.style.transform = `scaleX(${coreScaleL.toFixed(3)})`;
        }
        if (Math.abs(coreScaleR - neonCache.coreScaleR) > 0.015) {
          neonCache.coreScaleR = coreScaleR;
          if (rBar) rBar.style.transform = `scaleX(${coreScaleR.toFixed(3)})`;
        }
        if (Math.abs(haloOpL - neonCache.haloOpL) > 0.008) {
          neonCache.haloOpL = haloOpL;
          if (lHalo) lHalo.style.opacity = haloOpL.toFixed(3);
        }
        if (Math.abs(haloOpR - neonCache.haloOpR) > 0.008) {
          neonCache.haloOpR = haloOpR;
          if (rHalo) rHalo.style.opacity = haloOpR.toFixed(3);
        }
        if (Math.abs(haloScaleL - neonCache.haloScaleL) > 0.015) {
          neonCache.haloScaleL = haloScaleL;
          if (lHalo) lHalo.style.transform = `scaleX(${haloScaleL.toFixed(3)})`;
        }
        if (Math.abs(haloScaleR - neonCache.haloScaleR) > 0.015) {
          neonCache.haloScaleR = haloScaleR;
          if (rHalo) rHalo.style.transform = `scaleX(${haloScaleR.toFixed(3)})`;
        }
        if (Math.abs(edgeOpL - neonCache.edgeOpL) > 0.008) {
          neonCache.edgeOpL = edgeOpL;
          if (lEdge) lEdge.style.opacity = edgeOpL.toFixed(3);
        }
        if (Math.abs(edgeOpR - neonCache.edgeOpR) > 0.008) {
          neonCache.edgeOpR = edgeOpR;
          if (rEdge) rEdge.style.opacity = edgeOpR.toFixed(3);
        }

        // Independent second neon burst: guitar / mid-frequency riff attacks.
        // In Drive mode with guitarMode === 'drive', follows the same blue/orange/red palette in a distinct brighter shade!
        const gs = guitarIntensityRef.current / 100;
        const followDriveShade = mode === 'dynamic' && guitarModeRef.current === 'drive';
        const gRgb = followDriveShade
          ? dynamicGuitarColor(neonHeatRef.current)
          : guitarNeonRgbRef.current;
        const gKey = followDriveShade ? `d:${gRgb.r},${gRgb.g},${gRgb.b}` : `c:${gRgb.r},${gRgb.g},${gRgb.b}`;
        const gColorDelta =
          Math.abs(gRgb.r - neonCache.guitarR) +
          Math.abs(gRgb.g - neonCache.guitarG) +
          Math.abs(gRgb.b - neonCache.guitarB);
        const shouldPaintGuitarColor =
          neonCache.guitarColorKey === '' ||
          (!followDriveShade && neonCache.guitarColorKey !== gKey) ||
          (followDriveShade &&
            (neonCache.guitarColorKey[0] !== 'd' ||
              (gColorDelta >= 10 && now - neonCache.lastGuitarColorUpdateTs >= 105)));
        if (shouldPaintGuitarColor) {
          neonCache.guitarColorKey = gKey;
          neonCache.guitarR = gRgb.r;
          neonCache.guitarG = gRgb.g;
          neonCache.guitarB = gRgb.b;
          neonCache.lastGuitarColorUpdateTs = now;
          const gCoreGrad = `linear-gradient(to bottom, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0) 0%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},1) 30%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},1) 70%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0) 100%)`;
          if (lGuitarCore) lGuitarCore.style.background = gCoreGrad;
          if (rGuitarCore) rGuitarCore.style.background = gCoreGrad;
          if (lGuitarFlare) {
            lGuitarFlare.style.background = `radial-gradient(ellipse at 0% 50%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0.94) 0%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0.46) 44%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0) 80%)`;
          }
          if (rGuitarFlare) {
            rGuitarFlare.style.background = `radial-gradient(ellipse at 100% 50%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0.94) 0%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0.46) 44%, rgba(${gRgb.r},${gRgb.g},${gRgb.b},0) 80%)`;
          }
        }

        if (gs <= 0.01 || !sample?.active) {
          neonCache.guitarValL *= Math.exp(-dtSec / 0.1);
          neonCache.guitarValR *= Math.exp(-dtSec / 0.1);
        } else {
          const targetGL = sample.left?.guitar ?? sample.guitar;
          const targetGR = sample.right?.guitar ?? sample.guitar;
          const gTauL = targetGL > neonCache.guitarValL ? 0.014 : 0.095;
          const gTauR = targetGR > neonCache.guitarValR ? 0.014 : 0.095;
          neonCache.guitarValL += (targetGL - neonCache.guitarValL) * (1 - Math.exp(-dtSec / gTauL));
          neonCache.guitarValR += (targetGR - neonCache.guitarValR) * (1 - Math.exp(-dtSec / gTauR));
        }

        const gOpL = gs <= 0.01 ? 0 : Math.min(1, Math.pow(neonCache.guitarValL, 1.05) * (0.28 + 0.92 * gs));
        const gOpR = gs <= 0.01 ? 0 : Math.min(1, Math.pow(neonCache.guitarValR, 1.05) * (0.28 + 0.92 * gs));
        const gScaleL = 0.3 + neonCache.guitarValL * (0.78 + 0.56 * gs);
        const gScaleR = 0.3 + neonCache.guitarValR * (0.78 + 0.56 * gs);

        if (Math.abs(gOpL - neonCache.guitarOpL) > 0.008) {
          neonCache.guitarOpL = gOpL;
          const v = gOpL.toFixed(3);
          if (lGuitarFlare) lGuitarFlare.style.opacity = v;
          if (lGuitarCore) lGuitarCore.style.opacity = Math.min(1, gOpL * 1.15).toFixed(3);
        }
        if (Math.abs(gOpR - neonCache.guitarOpR) > 0.008) {
          neonCache.guitarOpR = gOpR;
          const v = gOpR.toFixed(3);
          if (rGuitarFlare) rGuitarFlare.style.opacity = v;
          if (rGuitarCore) rGuitarCore.style.opacity = Math.min(1, gOpR * 1.15).toFixed(3);
        }
        if (Math.abs(gScaleL - neonCache.guitarScaleL) > 0.015) {
          neonCache.guitarScaleL = gScaleL;
          if (lGuitarFlare) lGuitarFlare.style.transform = `scaleX(${gScaleL.toFixed(3)})`;
          if (lGuitarCore) lGuitarCore.style.transform = `scaleX(${(0.8 + neonCache.guitarValL * 1.1).toFixed(3)})`;
        }
        if (Math.abs(gScaleR - neonCache.guitarScaleR) > 0.015) {
          neonCache.guitarScaleR = gScaleR;
          if (rGuitarFlare) rGuitarFlare.style.transform = `scaleX(${gScaleR.toFixed(3)})`;
          if (rGuitarCore) rGuitarCore.style.transform = `scaleX(${(0.8 + neonCache.guitarValR * 1.1).toFixed(3)})`;
        }

        // Top stereo-tracking light ("огонек"): glides left <-> center <-> right following real sound balance
        const topRgb = isRgb
          ? hueToNeonRgb(neonRgbHueRef.current + 92)
          : isDynamic
            ? dynamicRockColor(neonHeatRef.current)
            : neonRgbRef.current;
        const topKey = `${topRgb.r},${topRgb.g},${topRgb.b}`;
        if (neonCache.topPanColorKey !== topKey) {
          neonCache.topPanColorKey = topKey;
          const rgbStr = `${topRgb.r},${topRgb.g},${topRgb.b}`;
          if (tPanTrack) {
            tPanTrack.style.background = `linear-gradient(90deg, rgba(${rgbStr},0.16) 0%, rgba(${rgbStr},0.42) 50%, rgba(${rgbStr},0.16) 100%)`;
          }
          if (tPanSpark) {
            tPanSpark.style.background = `linear-gradient(90deg, rgba(${rgbStr},0) 0%, rgba(${rgbStr},0.95) 28%, rgb(255,255,255) 50%, rgba(${rgbStr},0.95) 72%, rgba(${rgbStr},0) 100%)`;
            tPanSpark.style.boxShadow = `0 0 10px 2px rgba(${rgbStr},0.9), 0 0 4px 0 rgba(255,255,255,0.82)`;
          }
        }

        const avgBright = (brightL + brightR) * 0.5;
        const topOp = Math.min(1, (0.42 + avgBright * 0.58 + absPan * 0.16) * strengthScale);
        const topX = pan * 44; // -44% (left) .. 0% (center) .. +44% (right)
        if (Math.abs(topOp - neonCache.topPanOp) > 0.008) {
          neonCache.topPanOp = topOp;
          if (tPanTrack) tPanTrack.style.opacity = Math.min(0.85, topOp * 0.65).toFixed(3);
          if (tPanMover) tPanMover.style.opacity = topOp.toFixed(3);
        }
        if (Math.abs(topX - neonCache.topPanX) > 0.12) {
          neonCache.topPanX = topX;
          if (tPanMover) tPanMover.style.transform = `translate3d(${topX.toFixed(2)}%, 0, 0)`;
        }
      }

      if (speakersModeRef.current) {
        const mode = neonModeRef.current;
        let speakerLeftRgb: SpeakerRgbColor = neonRgbRef.current;
        let speakerRightRgb: SpeakerRgbColor = neonRgbRef.current;
        if (!neonEnabledRef.current || s <= 0.01) {
          speakerLeftRgb = { r: 148, g: 163, b: 184 };
          speakerRightRgb = { r: 148, g: 163, b: 184 };
        } else if (mode === 'rgb') {
          const hue = neonRgbHueRef.current;
          speakerLeftRgb = hueToNeonRgb(hue + 72);
          speakerRightRgb = hueToNeonRgb(hue + 112);
        } else if (mode === 'dynamic') {
          const dyn = dynamicRockColor(neonHeatRef.current);
          speakerLeftRgb = dyn;
          speakerRightRgb = dyn;
        }
        const speakerNeonStrength = !neonEnabledRef.current || s <= 0.01 ? 0 : 0.28 + 0.72 * s;
        speakersRef.current?.update(sample, dtSec, now, {
          leftColor: speakerLeftRgb,
          rightColor: speakerRightRgb,
          neonStrength: speakerNeonStrength,
        });
      }

      const activeIdForTime = trackRef.current;
      let nextTimeText = '';
      if (activeIdForTime !== 'off') {
        const p = getTetrisPlaybackProgress();
        const cur = formatTrackDuration(p.currentTime);
        nextTimeText =
          p.ready && p.duration > 0 ? `${cur} / ${formatTrackDuration(p.duration)}` : `${cur} / --:--`;
      }
      const timeChanged = nextTimeText !== trackTimeCacheRef.current;
      if (timeChanged) {
        trackTimeCacheRef.current = nextTimeText;
      }
      const bottomTimeEl = trackTimeRef.current;
      if (bottomTimeEl && (timeChanged || bottomTimeEl.textContent !== nextTimeText)) {
        bottomTimeEl.textContent = nextTimeText;
      }
      const topTimeEl = topTrackTimeRef.current;
      if (topTimeEl && (timeChanged || topTimeEl.textContent !== nextTimeText)) {
        topTimeEl.textContent = nextTimeText;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishGame, lockPiece, moveHorizontal, softDrop, spawnNextPiece, stopHold]);

  return (
    <div className="relative -mx-2 flex h-full min-h-0 flex-col items-center gap-1.5 overflow-hidden px-2 sm:-mx-4 sm:gap-2 sm:px-4">
      {garlandEnabled && <NewYearGarland ref={garlandRef} zIndexClass="z-[60]" />}
      {/* GPU-composited audio-reactive full-height neon side strips & bursts */}
      <div
        ref={leftNeonHaloRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-0 w-16 origin-left will-change-[transform,opacity] sm:w-24"
      />
      <div
        ref={leftNeonBarRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[3.5px] origin-left rounded-r-full will-change-[transform,opacity]"
      />
      <div
        ref={rightNeonHaloRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-0 w-16 origin-right will-change-[transform,opacity] sm:w-24"
      />
      <div
        ref={rightNeonBarRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-[3.5px] origin-right rounded-l-full will-change-[transform,opacity]"
      />
      {/* Independent second neon burst layers (guitar / mid-frequency riff attacks) */}
      <div
        ref={leftGuitarFlareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[10%] left-0 z-[5] w-24 origin-left will-change-[transform,opacity] sm:w-32"
        style={{ opacity: 0 }}
      />
      <div
        ref={leftGuitarCoreRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[16%] left-0 z-[11] w-[3.5px] origin-left rounded-r-full will-change-[transform,opacity]"
        style={{ opacity: 0 }}
      />
      <div
        ref={rightGuitarFlareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[10%] right-0 z-[5] w-24 origin-right will-change-[transform,opacity] sm:w-32"
        style={{ opacity: 0 }}
      />
      <div
        ref={rightGuitarCoreRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[16%] right-0 z-[11] w-[3.5px] origin-right rounded-l-full will-change-[transform,opacity]"
        style={{ opacity: 0 }}
      />

      {/* Clean Music Bar + Popover Neon Settings */}
      <div
        className={`kadr-control relative z-30 flex w-full shrink-0 flex-col gap-1.5 rounded-xl border px-2.5 py-1.5 shadow-sm transition-[max-width] duration-300 sm:py-2 min-[620px]:short-landscape:flex-row min-[620px]:short-landscape:items-center min-[620px]:short-landscape:gap-2 short-landscape:py-1 ${
          speakersMode
            ? 'max-w-[720px] short-landscape:max-w-[920px]'
            : isCompactLandscape
              ? 'max-w-[740px]'
              : 'max-w-[440px]'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
          <Music className="kadr-muted-text hidden h-3.5 w-3.5 shrink-0 sm:block" />
          <button
            type="button"
            onClick={() => handleStepTrack(-1)}
            aria-label="Предыдущий трек"
            title="Предыдущий трек"
            className="kadr-control flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleMusicPause}
            aria-label={musicPaused || trackId === 'off' ? 'Включить трек' : 'Пауза трека'}
            title={musicPaused || trackId === 'off' ? 'Продолжить трек' : 'Пауза трека'}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              musicPaused || trackId === 'off'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:border-amber-400/60 dark:text-amber-300'
                : 'kadr-control hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
            }`}
          >
            {musicPaused || trackId === 'off' ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
          </button>
          <select
            aria-label="Выбор трека"
            value={trackId}
            onChange={(e) => handleSelectTrack(e.target.value as TetrisTrackId)}
            className="kadr-input h-7 min-w-0 flex-1 rounded-lg border px-2 text-[11px] font-semibold sm:text-xs"
          >
            <optgroup label="Классика (8-bit)">
              {TETRIS_TRACKS.filter((t) => t.group === 'classic').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Каверы (8-bit)">
              {TETRIS_TRACKS.filter((t) => t.group === 'covers').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            {speakersMode && customTracks.length > 0 && (
              <optgroup label={`Мои песни (${customTracks.length}/${MAX_CUSTOM_TRACKS})`}>
                {customTracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.slot}. {t.label}
                  </option>
                ))}
              </optgroup>
            )}
            {speakersMode && folderTracks.length > 0 && (
              <optgroup label={`Папка: ${folderName || 'Музыка'} (${folderTracks.length})`}>
                {folderTracks
                  .filter((t, idx) => idx < 200 || t.id === trackId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
              </optgroup>
            )}
            {TETRIS_TRACKS.filter((t) => t.group === 'none').map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleStepTrack(1)}
            aria-label="Следующий трек"
            title="Следующий трек"
            className="kadr-control flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleGarland}
            aria-label={garlandEnabled ? 'Убрать гирлянду' : 'Включить гирлянду'}
            aria-pressed={garlandEnabled}
            title={garlandEnabled ? 'Новогодняя гирлянда вкл (убрать)' : 'Включить новогоднюю гирлянду'}
            className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              garlandEnabled
                ? 'border-amber-500/70 bg-amber-500/15 text-amber-600 dark:border-amber-400/70 dark:text-amber-300'
                : 'kadr-control kadr-muted-text hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setNeonSettingsOpen((v) => !v)}
            aria-label="Настройки подсветки"
            aria-expanded={neonSettingsOpen}
            title="Настройки подсветки и гирлянды"
            className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              neonSettingsOpen
                ? 'border-blue-500/70 bg-blue-500/15 text-blue-600 dark:border-blue-400/70 dark:text-blue-300'
                : 'kadr-control hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {neonPrefs.enabled && neonPrefs.intensity > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full"
                style={
                  neonPrefs.mode === 'dynamic'
                    ? {
                        background:
                          'linear-gradient(135deg, #2e8aff 0%, #ff820e 52%, #ff1e2c 100%)',
                      }
                    : neonPrefs.mode === 'rgb'
                      ? {
                          background:
                            'conic-gradient(from 0deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                        }
                      : { backgroundColor: activeNeonHex }
                }
              />
            )}
          </button>
        </div>

        {/* Clean volume slider + quick Speakers mode switch */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={musicVolume === 0 || trackId === 'off' ? 'Включить музыку' : 'Выключить звук'}
            title={musicVolume === 0 || trackId === 'off' ? 'Включить музыку' : 'Выключить звук'}
            className="kadr-muted-text flex h-4 w-5 shrink-0 items-center justify-center rounded hover:text-slate-900 dark:hover:text-white"
          >
            {trackId === 'off' || musicVolume === 0 ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : musicVolume < 50 ? (
              <Volume1 className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={trackId === 'off' ? 0 : musicVolume}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (trackId === 'off' && val > 0) handleSelectTrack('theme_a');
              handleVolumeChange(val);
            }}
            aria-label="Громкость музыки"
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-blue-600 dark:accent-blue-400 min-[620px]:short-landscape:w-20 min-[620px]:short-landscape:flex-none"
          />
          {!speakersMode && trackId !== 'off' && (
            <span
              ref={topTrackTimeRef}
              className="kadr-muted-text hidden shrink-0 font-mono text-[10px] font-medium tabular-nums sm:inline"
            >
              0:00 / 0:00
            </span>
          )}
          <span className="kadr-muted-text w-8 shrink-0 text-right font-mono text-[10px] font-medium tabular-nums">
            {trackId === 'off' ? 0 : musicVolume}%
          </span>
          <button
            type="button"
            onClick={handleToggleSpeakersMode}
            aria-pressed={speakersMode}
            title={speakersMode ? 'Вернуться в игру Тетрис' : 'Слушать музыку с колонками'}
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              speakersMode
                ? 'border-blue-500/70 bg-blue-500/15 text-blue-600 dark:border-blue-400/70 dark:text-blue-300'
                : 'kadr-control hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
            }`}
          >
            {speakersMode ? (
              <>
                <Gamepad2 className="h-3 w-3 shrink-0" />
                <span>Тетрис</span>
              </>
            ) : (
              <>
                <Speaker className="h-3 w-3 shrink-0" />
                <span>Колонки</span>
              </>
            )}
          </button>
        </div>

        {/* Floating Neon Settings Panel */}
        {neonSettingsOpen && (
          <div className="kadr-modal absolute inset-x-0 top-full z-40 mt-1.5 max-h-[calc(100dvh-6.5rem)] space-y-3 overflow-y-auto rounded-xl border p-3.5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles
                  className={`h-3.5 w-3.5 ${
                    neonPrefs.enabled && neonPrefs.intensity > 0
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'kadr-muted-text'
                  }`}
                />
                <span className="text-xs font-semibold">Неоновая подсветка</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={neonPrefs.enabled && neonPrefs.intensity > 0}
                  aria-label={neonPrefs.enabled && neonPrefs.intensity > 0 ? 'Выключить подсветку' : 'Включить подсветку'}
                  onClick={handleToggleNeonEnabled}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                    neonPrefs.enabled && neonPrefs.intensity > 0
                      ? 'border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500'
                      : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                      neonPrefs.enabled && neonPrefs.intensity > 0 ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setNeonSettingsOpen(false)}
                  aria-label="Закрыть настройки подсветки"
                  className="kadr-muted-text flex h-6 w-6 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div
              className={`space-y-3 transition-opacity ${
                neonPrefs.enabled && neonPrefs.intensity > 0 ? 'opacity-100' : 'opacity-45'
              }`}
            >
              {/* 4-Way Segmented Mode Switch */}
              <div className="kadr-subsurface grid grid-cols-4 gap-1 rounded-lg border p-1">
                <button
                  type="button"
                  onClick={() => handleSetNeonMode('theme')}
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-all ${
                    neonPrefs.mode === 'theme'
                      ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200'
                      : 'kadr-muted-text hover:opacity-85'
                  }`}
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Тема</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetNeonMode('dynamic')}
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-all ${
                    neonPrefs.mode === 'dynamic'
                      ? 'bg-gradient-to-r from-blue-500/20 via-orange-500/20 to-red-500/25 text-orange-700 shadow-sm ring-1 ring-orange-500/40 dark:text-orange-200'
                      : 'kadr-muted-text hover:opacity-85'
                  }`}
                >
                  <Flame className="h-3 w-3 shrink-0" />
                  <span>Драйв</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetNeonMode('rgb')}
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-all ${
                    neonPrefs.mode === 'rgb'
                      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-fuchsia-500/45 dark:bg-slate-700 dark:text-white'
                      : 'kadr-muted-text hover:opacity-85'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                    }}
                  />
                  <span>RGB</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetNeonMode('custom')}
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-all ${
                    neonPrefs.mode === 'custom'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'kadr-muted-text hover:opacity-85'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: neonPrefs.color }}
                  />
                  <span>Свой</span>
                </button>
              </div>

              {neonPrefs.mode === 'dynamic' && (
                <p className="kadr-muted-text -mt-1.5 text-[11px] leading-snug">
                  Плавно меняется от <span className="font-semibold text-blue-500">синего</span> на спокойных моментах к{' '}
                  <span className="font-semibold text-orange-500">оранжевому</span> и{' '}
                  <span className="font-semibold text-red-500">красному</span> на мощных припевах.
                </p>
              )}

              {neonPrefs.mode === 'rgb' && (
                <p className="kadr-muted-text -mt-1.5 text-[11px] leading-snug">
                  Плавный перелив всех цветов RGB по краям поля с ускорением на битах.
                </p>
              )}

              {isPlayingCustom && (
                <div className="kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold">Реакция для «Моей музыки»</span>
                    <span className="kadr-muted-text block text-[10px]">
                      {customNeonProfile === 'chiptune'
                        ? 'Сейчас: режим 8-бит'
                        : 'Сейчас: обычная музыка'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`text-[10px] font-semibold ${
                        customNeonProfile === 'regular' ? 'text-blue-600 dark:text-blue-400' : 'kadr-muted-text'
                      }`}
                    >
                      Обычн.
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={customNeonProfile === 'chiptune'}
                      aria-label={
                        customNeonProfile === 'chiptune'
                          ? 'Переключить реакцию неона на обычную музыку'
                          : 'Переключить реакцию неона на 8-бит'
                      }
                      onClick={() =>
                        setTetrisCustomNeonProfile(customNeonProfile === 'chiptune' ? 'regular' : 'chiptune')
                      }
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                        customNeonProfile === 'chiptune'
                          ? 'border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500'
                          : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          customNeonProfile === 'chiptune' ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                    <span
                      className={`text-[10px] font-semibold ${
                        customNeonProfile === 'chiptune' ? 'text-blue-600 dark:text-blue-400' : 'kadr-muted-text'
                      }`}
                    >
                      8-бит
                    </span>
                  </div>
                </div>
              )}

              {/* Curated Swatches + Custom Color Picker */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="kadr-muted-text font-medium">Цвет</span>
                  <span className="kadr-muted-text font-mono text-[10px] uppercase">
                    {neonPrefs.mode === 'dynamic'
                      ? 'Синий / Оранж / Красный'
                      : neonPrefs.mode === 'rgb'
                        ? 'RGB перелив'
                        : neonPrefs.mode === 'theme'
                          ? `Тема (${themeAccentHex})`
                          : neonPrefs.color}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  {NEON_SWATCHES.map((sw) => {
                    const selected =
                      neonPrefs.mode === 'custom' &&
                      neonPrefs.color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => handlePickNeonColor(sw.hex)}
                        aria-label={`Цвет неона: ${sw.label}`}
                        title={sw.label}
                        className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                          selected
                            ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-slate-900'
                            : 'border border-white/25'
                        }`}
                        style={{
                          backgroundColor: sw.hex,
                          boxShadow: selected ? `0 0 10px ${sw.hex}` : undefined,
                        }}
                      />
                    );
                  })}
                  <label
                    title="Выбрать любой свой цвет"
                    className="relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/40 transition-transform hover:scale-110"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Свой цвет из палитры"
                      value={activeNeonHex}
                      onChange={(e) => handlePickNeonColor(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>

              {/* Neon Intensity Slider */}
              <div className="kadr-divider space-y-1.5 border-t pt-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="kadr-muted-text font-medium">Сила свечения</span>
                  <span className="kadr-subsurface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
                    {!neonPrefs.enabled || neonPrefs.intensity === 0 ? 'Выкл' : `${neonPrefs.intensity}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={neonPrefs.enabled ? neonPrefs.intensity : 0}
                  onChange={(e) => handleNeonIntensityChange(Number(e.target.value))}
                  aria-label="Сила неоновой подсветки"
                  className="h-1.5 w-full cursor-pointer accent-blue-600 dark:accent-blue-400"
                />
              </div>

              {/* Independent Second Burst (Guitar / Mid-Range) Color & Intensity */}
              <div className="kadr-divider space-y-2 border-t pt-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold">Второй всплеск (гитара / СЧ)</span>
                  <span className="kadr-muted-text font-mono text-[10px] uppercase">
                    {neonPrefs.guitarIntensity === 0
                      ? 'Выкл'
                      : neonPrefs.mode === 'dynamic' && neonPrefs.guitarMode === 'drive'
                        ? 'Оттенок Драйва'
                        : neonPrefs.guitarColor}
                  </span>
                </div>
                {neonPrefs.mode === 'dynamic' && (
                  <button
                    type="button"
                    onClick={handleSetGuitarDriveMode}
                    aria-pressed={neonPrefs.guitarMode === 'drive'}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
                      neonPrefs.guitarMode === 'drive'
                        ? 'border-blue-500/70 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                        : 'kadr-subsurface kadr-muted-text hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        background: 'linear-gradient(135deg, #70dcff 0%, #ffc034 52%, #ff6268 100%)',
                      }}
                    />
                    В тон Драйва (другой оттенок)
                  </button>
                )}
                <div className="flex items-center justify-between gap-1.5">
                  {GUITAR_NEON_SWATCHES.map((sw) => {
                    const selected =
                      !(neonPrefs.mode === 'dynamic' && neonPrefs.guitarMode === 'drive') &&
                      neonPrefs.guitarColor.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => handlePickGuitarColor(sw.hex)}
                        aria-label={`Цвет второго всплеска: ${sw.label}`}
                        title={sw.label}
                        className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                          selected
                            ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-slate-900'
                            : 'border border-white/25'
                        }`}
                        style={{
                          backgroundColor: sw.hex,
                          boxShadow: selected ? `0 0 10px ${sw.hex}` : undefined,
                        }}
                      />
                    );
                  })}
                  <label
                    title="Выбрать свой цвет для второго всплеска"
                    className="relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/40 transition-transform hover:scale-110"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Свой цвет второго всплеска"
                      value={neonPrefs.guitarColor}
                      onChange={(e) => handlePickGuitarColor(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="kadr-muted-text font-medium">Сила всплеска</span>
                    <span className="kadr-subsurface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
                      {!neonPrefs.enabled || neonPrefs.guitarIntensity === 0
                        ? 'Выкл'
                        : `${neonPrefs.guitarIntensity}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={neonPrefs.enabled ? neonPrefs.guitarIntensity : 0}
                    onChange={(e) => handleGuitarIntensityChange(Number(e.target.value))}
                    aria-label="Сила второго всплеска неона"
                    className="h-1.5 w-full cursor-pointer accent-amber-500 dark:accent-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Independent New Year Garland Toggle */}
            <div className="kadr-divider flex items-center justify-between gap-2 border-t pt-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Lightbulb
                    className={`h-3.5 w-3.5 shrink-0 ${
                      garlandEnabled ? 'text-amber-500 dark:text-amber-400' : 'kadr-muted-text'
                    }`}
                  />
                  <span className="text-xs font-semibold">Новогодняя гирлянда</span>
                </div>
                <p className="kadr-muted-text mt-0.5 text-[10px] leading-snug">
                  Лампочки сверху экрана в такт музыке
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={garlandEnabled}
                aria-label={garlandEnabled ? 'Убрать гирлянду' : 'Включить гирлянду'}
                onClick={handleToggleGarland}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                  garlandEnabled
                    ? 'border-amber-500 bg-amber-500 dark:border-amber-400 dark:bg-amber-500'
                    : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    garlandEnabled ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Visible Stereo-Tracking Light Rail ("огонек"): glides cleanly left <-> center <-> right below music bar */}
      <div
        aria-hidden="true"
        className={`pointer-events-none relative z-20 flex h-2.5 w-full shrink-0 items-center overflow-hidden rounded-full transition-[max-width] duration-300 ${
          speakersMode
            ? 'max-w-[720px] short-landscape:max-w-[920px]'
            : isCompactLandscape
              ? 'max-w-[740px]'
              : 'max-w-[440px]'
        }`}
      >
        <div
          ref={topPanTrackRef}
          className="absolute inset-x-1 top-1/2 h-[2px] -translate-y-1/2 rounded-full will-change-[opacity]"
          style={{ opacity: 0 }}
        />
        <div
          ref={topPanMoverRef}
          className="absolute inset-0 flex items-center justify-center will-change-[transform,opacity]"
          style={{ opacity: 0, transform: 'translate3d(0%, 0, 0)' }}
        >
          <div
            ref={topPanSparkRef}
            className="h-[4px] w-14 rounded-full sm:w-20"
          />
        </div>
      </div>

      {/* Tap-outside backdrop to close neon settings popover without closing modal */}
      {neonSettingsOpen && (
        <div
          aria-hidden="true"
          onClick={() => setNeonSettingsOpen(false)}
          className="absolute inset-0 z-[25] bg-black/20 backdrop-blur-[1px]"
        />
      )}

      {/* Speakers Stage (music-only visualizer mode without playing Tetris) */}
      {speakersMode && (
        <div
          key={`speakers-${launchFromVinylKey}`}
          className="relative z-20 flex min-h-0 w-full max-w-[720px] flex-1 items-center justify-center overflow-hidden py-1 animate-[kadrSpeakersLaunch_360ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none short-landscape:max-w-[920px] short-landscape:py-0.5"
        >
          <TetrisSpeakers
            ref={speakersRef}
            trackId={trackId}
            trackLabel={activeTrackMeta.label}
            trackShortLabel={activeTrackMeta.shortLabel}
            isPlaying={!musicPaused && trackId !== 'off' && musicVolume > 0}
            musicVolume={trackId === 'off' ? 0 : musicVolume}
            onTogglePlayPause={handleToggleMusicPause}
            onStepTrack={handleStepTrack}
            onVolumeChange={(nextVol) => {
              if (trackId === 'off' && nextVol > 0) handleSelectTrack('theme_a');
              handleVolumeChange(nextVol);
            }}
          />
        </div>
      )}

      {/* Main Area: Auto-Maximized Board (exact 10×20 grid) + Telemetry (+ Side Keypad in Compact Landscape) */}
      <div
        ref={mainRowRef}
        className={
          speakersMode
            ? 'hidden'
            : isCompactLandscape
              ? 'relative z-20 flex min-h-0 w-full max-w-[740px] flex-1 items-center justify-center gap-3 overflow-hidden'
              : 'relative z-20 flex min-h-0 w-full max-w-[440px] flex-1 items-center justify-center gap-1.5 overflow-hidden sm:gap-2.5'
        }
      >
        {/* Game Canvas */}
        <div
          ref={boardFrameRef}
          className="relative shrink-0 overflow-hidden rounded-xl border-2 border-slate-700 bg-slate-900 shadow-md"
        >
          <canvas
            ref={canvasRef}
            data-no-feedback
            style={{ width: boardSize.w, height: boardSize.h }}
            className="block touch-none select-none"
          />
          <div
            ref={leftBoardGlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-4 will-change-[opacity]"
          />
          <div
            ref={rightBoardGlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-4 will-change-[opacity]"
          />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-slate-950/75 p-3 text-center text-white backdrop-blur-xs">
              <h3 className="text-base font-bold sm:text-lg">Тетрис</h3>
              <p className="text-[11px] leading-snug text-slate-300 sm:text-xs">
                Собирайте линии под 8-битные мелодии
              </p>
              <button
                type="button"
                onClick={startGame}
                className="kadr-btn-primary inline-flex h-9 w-full max-w-[164px] items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold sm:h-10 sm:text-sm"
              >
                <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Старт
              </button>
              <button
                type="button"
                onClick={handleToggleSpeakersMode}
                className="inline-flex h-8 w-full max-w-[164px] items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-white/20 sm:text-xs"
              >
                <Speaker className="h-3.5 w-3.5 shrink-0" />
                Слушать музыку
              </button>
            </div>
          )}

          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 p-3 text-center text-white backdrop-blur-xs">
              <h3 className="text-base font-bold sm:text-lg">Пауза</h3>
              <button
                type="button"
                onClick={() => setSyncedPhase('PLAYING')}
                className="kadr-btn-primary inline-flex h-9 w-full max-w-[144px] items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Продолжить
              </button>
              {score > 0 && onSaveRecord && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  disabled={savedThisRun}
                  className="inline-flex h-8 w-full max-w-[144px] items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
                >
                  {savedThisRun ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  {savedThisRun ? 'Сохранено' : 'Сохранить'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="inline-flex h-8 w-full max-w-[144px] items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Заново
              </button>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/80 p-3 text-center text-white backdrop-blur-xs">
              <p className="text-[11px] font-medium text-slate-300">Игра окончена</p>
              <p className="font-mono text-xl font-bold tabular-nums sm:text-2xl">{score}</p>
              <p className="text-[11px] text-slate-300 tabular-nums sm:text-xs">
                Рекорд: <strong className="text-amber-400">{localBest}</strong>
              </p>
              {score > 0 && onSaveRecord && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  disabled={savedThisRun}
                  className="inline-flex h-8 w-full max-w-[144px] items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
                >
                  {savedThisRun ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  {savedThisRun ? 'Сохранено' : 'Сохранить'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="kadr-btn-primary inline-flex h-9 w-full max-w-[144px] items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Снова
              </button>
            </div>
          )}
        </div>

        {/* Side Info Panel (+ Keypad beside board in compact landscape) */}
        <div
          className={
            isCompactLandscape
              ? 'flex h-full max-h-[340px] w-[226px] shrink-0 flex-col justify-between gap-2 sm:w-[268px]'
              : 'flex w-[84px] shrink-0 flex-col gap-1.5 sm:w-[116px] sm:gap-2'
          }
        >
          <div className={isCompactLandscape ? 'grid grid-cols-[auto_minmax(0,1fr)] items-stretch gap-2' : 'contents'}>
            <div className="kadr-subsurface flex flex-col items-center justify-center rounded-xl border p-1.5 sm:p-2">
              <span className="kadr-muted-text text-[10px] font-medium">Следующая</span>
              <canvas
                ref={nextCanvasRef}
                className={
                  isCompactLandscape
                    ? 'mt-0.5 h-[48px] w-[48px]'
                    : 'mt-0.5 h-[48px] w-[48px] sm:h-[68px] sm:w-[68px]'
                }
              />
            </div>

            <div className="kadr-subsurface flex flex-col justify-between space-y-1.5 rounded-xl border p-2 text-xs sm:p-2.5 short-landscape:space-y-1 short-landscape:p-2">
              <div className={isCompactLandscape ? 'flex items-baseline justify-between gap-2' : ''}>
                <span className="kadr-muted-text block text-[10px]">Счёт</span>
                <span className="font-mono text-sm font-bold tabular-nums sm:text-base">{score}</span>
              </div>
              <div className={isCompactLandscape ? 'flex items-baseline justify-between gap-2' : ''}>
                <span className="kadr-muted-text block text-[10px]">Линии · Ур.</span>
                <span className="font-mono text-xs font-semibold tabular-nums sm:text-sm">
                  {lines} · {level}
                </span>
              </div>
              <div className={`kadr-divider border-t pt-1 ${isCompactLandscape ? 'flex items-baseline justify-between gap-2' : ''}`}>
                <span className="kadr-muted-text block text-[10px]">Рекорд</span>
                <span className="font-mono text-xs font-bold tabular-nums sm:text-sm">
                  {Math.max(localBest, score)}
                </span>
                {!isCompactLandscape && localBestLines > 0 && (
                  <span className="kadr-muted-text block text-[10px] tabular-nums">
                    {Math.max(localBestLines, lines)} л.
                  </span>
                )}
              </div>
            </div>
          </div>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="kadr-control inline-flex h-9 w-full shrink-0 items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold sm:h-10 sm:text-xs short-landscape:h-8"
            >
              {phase === 'PAUSED' ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Дальше</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Пауза</span>
                </>
              )}
            </button>
          )}

          {isCompactLandscape && (
            <div className="relative z-20 flex w-full shrink-0 flex-col">
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  data-no-feedback
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    e.preventDefault();
                    startHold('left');
                  }}
                  onPointerUp={() => stopHold('left')}
                  onPointerCancel={() => stopHold('left')}
                  onPointerLeave={() => stopHold('left')}
                  onBlur={() => stopHold('left')}
                  onContextMenu={(e) => e.preventDefault()}
                  disabled={phase !== 'PLAYING'}
                  aria-label="Влево (можно удерживать)"
                  className={`flex h-[40px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 ${
                    activeHold === 'left'
                      ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                      : 'kadr-control'
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  data-no-feedback
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    e.preventDefault();
                    startHold('down');
                  }}
                  onPointerUp={() => stopHold('down')}
                  onPointerCancel={() => stopHold('down')}
                  onPointerLeave={() => stopHold('down')}
                  onBlur={() => stopHold('down')}
                  onContextMenu={(e) => e.preventDefault()}
                  disabled={phase !== 'PLAYING'}
                  aria-label="Вниз (можно удерживать)"
                  className={`flex h-[40px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 ${
                    activeHold === 'down'
                      ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                      : 'kadr-control'
                  }`}
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  data-no-feedback
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    e.preventDefault();
                    startHold('right');
                  }}
                  onPointerUp={() => stopHold('right')}
                  onPointerCancel={() => stopHold('right')}
                  onPointerLeave={() => stopHold('right')}
                  onBlur={() => stopHold('right')}
                  onContextMenu={(e) => e.preventDefault()}
                  disabled={phase !== 'PLAYING'}
                  aria-label="Вправо (можно удерживать)"
                  className={`flex h-[40px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 ${
                    activeHold === 'right'
                      ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                      : 'kadr-control'
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  data-no-feedback
                  onClick={rotatePiece}
                  disabled={phase !== 'PLAYING'}
                  aria-label="Повернуть"
                  className="kadr-control flex h-[40px] touch-manipulation select-none items-center justify-center rounded-lg border transition-transform active:scale-95 disabled:opacity-45"
                >
                  <RotateCw className="h-5 w-5" />
                </button>
              </div>
              <div className="kadr-divider mt-2 border-t pt-1.5">
                <button
                  type="button"
                  data-no-feedback
                  onClick={hardDrop}
                  disabled={phase !== 'PLAYING'}
                  aria-label="Сбросить вниз"
                  className="flex h-[32px] w-full touch-manipulation select-none items-center justify-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/15 text-[11px] font-semibold tracking-wide text-blue-700 transition-all hover:bg-blue-600/25 active:scale-[0.99] disabled:opacity-45 dark:border-blue-400/40 dark:bg-blue-500/20 dark:text-blue-200 dark:hover:bg-blue-500/30"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                  <span>Сброс</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Bar in Speakers Mode OR Main Tetris Keypad (portrait / tall viewports) */}
      {speakersMode ? (
        <div className="relative z-30 flex w-full max-w-[720px] shrink-0 items-center justify-between gap-2 rounded-xl border kadr-subsurface px-3 py-2 short-landscape:max-w-[920px] short-landscape:py-1.5">
          <input
            ref={customFileInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus"
            onChange={handleCustomFileChange}
            className="hidden"
          />
          <input
            ref={setFolderInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus"
            onChange={handleFolderInputChange}
            className="hidden"
          />

          {/* Popover: Connected Music Folder Library (Nested folders, Artists, Albums) */}
          {folderLibraryOpen && (
            <MusicFolderLibraryPanel
              folderName={folderName}
              folderTracks={folderTracks}
              activeTrackId={trackId}
              musicPaused={musicPaused}
              error={folderError}
              onPickFolder={handleOpenFolderPicker}
              onDisconnectFolder={handleDisconnectFolder}
              onSelectTrack={handleSelectTrack}
              onClose={() => setFolderLibraryOpen(false)}
            />
          )}

          {/* Popover: Ephemeral Custom Songs (max 15 slots, speakers mode only) */}
          {customSongsOpen && (
            <div className="kadr-modal absolute inset-x-0 bottom-full z-40 mb-2 flex max-h-[calc(100dvh-7.5rem)] flex-col overflow-hidden rounded-xl border p-3 shadow-2xl backdrop-blur-md">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Music className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-semibold">
                      Мои песни ({customTracks.length}/{MAX_CUSTOM_TRACKS})
                    </span>
                  </div>
                  <p className="kadr-muted-text mt-0.5 text-[10px] leading-snug">
                    Только в режиме колонок · без сервера · сбросятся при выходе
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomSongsOpen(false)}
                  aria-label="Закрыть мои песни"
                  className="kadr-muted-text flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {customTracks.length > 0 && (
                <div className="mt-2.5 min-h-0 flex-1 max-h-[210px] space-y-1.5 overflow-y-auto pr-0.5 short-landscape:max-h-none">
                  {customTracks.map((song) => {
                    const isCurrent = trackId === song.id;
                    return (
                      <div
                        key={song.id}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                          isCurrent
                            ? 'border-blue-500/60 bg-blue-500/10 dark:border-blue-400/60 dark:bg-blue-500/15'
                            : 'kadr-control'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectTrack(song.id)}
                          aria-label={`Включить ${song.label}`}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${
                              isCurrent
                                ? 'bg-blue-600 text-white dark:bg-blue-500'
                                : 'kadr-subsurface border kadr-muted-text'
                            }`}
                          >
                            {isCurrent && !musicPaused ? (
                              <Pause className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                          </span>
                          <ScrollingTrackText
                            text={`${song.slot}. ${song.label}`}
                            className="min-w-0 flex-1 text-[11px] font-semibold"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenCustomPicker(song.id)}
                          aria-label={`Заменить песню ${song.slot}`}
                          title="Заменить песню"
                          className="kadr-control inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold hover:border-blue-500/50 dark:hover:border-blue-400/50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span className="hidden sm:inline">Заменить</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomTrack(song.id)}
                          aria-label={`Удалить песню ${song.slot}`}
                          title="Удалить"
                          className="kadr-muted-text flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-transparent hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {customError && (
                <p className="mt-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                  {customError}
                </p>
              )}

              {customTracks.length > 0 && (
                <div className="kadr-subsurface mt-2.5 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold">Реакция неона</span>
                    <span className="kadr-muted-text block text-[10px]">
                      {customNeonProfile === 'chiptune'
                        ? 'Для своих песен: 8-бит'
                        : 'Для своих песен: обычная музыка'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`text-[10px] font-semibold ${
                        customNeonProfile === 'regular' ? 'text-blue-600 dark:text-blue-400' : 'kadr-muted-text'
                      }`}
                    >
                      Обычн.
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={customNeonProfile === 'chiptune'}
                      aria-label={
                        customNeonProfile === 'chiptune'
                          ? 'Переключить реакцию неона на обычную музыку'
                          : 'Переключить реакцию неона на 8-бит'
                      }
                      onClick={() =>
                        setTetrisCustomNeonProfile(customNeonProfile === 'chiptune' ? 'regular' : 'chiptune')
                      }
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                        customNeonProfile === 'chiptune'
                          ? 'border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500'
                          : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          customNeonProfile === 'chiptune' ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                    <span
                      className={`text-[10px] font-semibold ${
                        customNeonProfile === 'chiptune' ? 'text-blue-600 dark:text-blue-400' : 'kadr-muted-text'
                      }`}
                    >
                      8-бит
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2">
                {customTracks.length < MAX_CUSTOM_TRACKS ? (
                  <button
                    type="button"
                    onClick={() => handleOpenCustomPicker()}
                    className="kadr-btn-primary inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      Добавить треки ({customTracks.length}/{MAX_CUSTOM_TRACKS})
                    </span>
                  </button>
                ) : (
                  <p className="kadr-subsurface kadr-muted-text w-full rounded-lg border px-2.5 py-1.5 text-center text-[11px]">
                    Лимит {MAX_CUSTOM_TRACKS}/{MAX_CUSTOM_TRACKS} — можно заменить или удалить любой трек выше
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <ScrollingTrackText
              text={activeTrackMeta.label}
              className="text-xs font-semibold"
            />
            <div className="mt-0.5 flex min-w-0 items-center gap-2">
              <ScrollingTrackText
                text={(() => {
                  if (trackId === 'off') return 'Выберите пластинку';
                  const baseArtist = activeTrackMeta.artist || (isPlayingCustom ? 'Моя музыка' : '8-bit');
                  const withAlbum =
                    activeTrackMeta.album && activeTrackMeta.album !== 'Без альбома'
                      ? `${baseArtist} · ${activeTrackMeta.album}`
                      : baseArtist;
                  return musicPaused || musicVolume === 0 ? `${withAlbum} · пауза` : withAlbum;
                })()}
                className="kadr-muted-text min-w-0 flex-1 text-[10px]"
              />
              {trackId !== 'off' && (
                <span
                  ref={trackTimeRef}
                  className="kadr-muted-text shrink-0 font-mono text-[10px] font-medium tabular-nums"
                >
                  0:00 / 0:00
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {isPlayingCustom && (
              <div
                className="kadr-control flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2"
                title="Переключить реакцию неона для своей музыки: обычная или 8-бит"
              >
                <span className="text-[10px] font-semibold whitespace-nowrap">
                  {customNeonProfile === 'chiptune' ? '8-бит' : 'Обычн.'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={customNeonProfile === 'chiptune'}
                  aria-label={
                    customNeonProfile === 'chiptune'
                      ? 'Реакция неона 8-бит — переключить на обычную'
                      : 'Реакция неона обычная — переключить на 8-бит'
                  }
                  onClick={() =>
                    setTetrisCustomNeonProfile(customNeonProfile === 'chiptune' ? 'regular' : 'chiptune')
                  }
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
                    customNeonProfile === 'chiptune'
                      ? 'border-blue-600 bg-blue-600 dark:border-blue-500 dark:bg-blue-500'
                      : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow transition-transform ${
                      customNeonProfile === 'chiptune' ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setFolderLibraryOpen((v) => {
                  const next = !v;
                  if (next) {
                    setCustomSongsOpen(false);
                    setNeonSettingsOpen(false);
                  }
                  return next;
                });
              }}
              aria-expanded={folderLibraryOpen}
              title={
                folderTracks.length > 0
                  ? `Музыкальная папка: ${folderName || 'подключена'} (${folderTracks.length} тр.)`
                  : 'Подключить папку с музыкой (вложенные папки, исполнители, альбомы)'
              }
              className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                folderLibraryOpen || folderTracks.length > 0
                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-600 dark:border-blue-400/60 dark:text-blue-300'
                  : 'kadr-control hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {folderTracks.length > 0 ? `Папка (${folderTracks.length})` : 'Папка'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomSongsOpen((v) => {
                  const next = !v;
                  if (next) {
                    setFolderLibraryOpen(false);
                    setNeonSettingsOpen(false);
                  }
                  return next;
                });
              }}
              aria-expanded={customSongsOpen}
              title={`Добавить или заменить свои песни (до ${MAX_CUSTOM_TRACKS} шт.)`}
              className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                customSongsOpen || customTracks.length > 0
                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-600 dark:border-blue-400/60 dark:text-blue-300'
                  : 'kadr-control hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Мои ({customTracks.length}/{MAX_CUSTOM_TRACKS})</span>
              <span className="sm:hidden">Мои</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSpeakersMode}
              className="kadr-btn-primary inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Вернуться в игру</span>
              <span className="sm:hidden">Игра</span>
            </button>
          </div>
        </div>
      ) : !isCompactLandscape ? (
        <>
          {/* Main 4-button row (← ↓ → ↻) + separated slim full-width Hard Drop bar */}
          <div className="relative z-20 flex w-full max-w-[440px] shrink-0 flex-col">
            <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
              <button
                type="button"
                data-no-feedback
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  startHold('left');
                }}
                onPointerUp={() => stopHold('left')}
                onPointerCancel={() => stopHold('left')}
                onPointerLeave={() => stopHold('left')}
                onBlur={() => stopHold('left')}
                onContextMenu={(e) => e.preventDefault()}
                disabled={phase !== 'PLAYING'}
                aria-label="Влево (можно удерживать)"
                className={`flex h-[42px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 sm:h-[44px] ${
                  activeHold === 'left'
                    ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                    : 'kadr-control'
                }`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-no-feedback
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  startHold('down');
                }}
                onPointerUp={() => stopHold('down')}
                onPointerCancel={() => stopHold('down')}
                onPointerLeave={() => stopHold('down')}
                onBlur={() => stopHold('down')}
                onContextMenu={(e) => e.preventDefault()}
                disabled={phase !== 'PLAYING'}
                aria-label="Вниз (можно удерживать)"
                className={`flex h-[42px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 sm:h-[44px] ${
                  activeHold === 'down'
                    ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                    : 'kadr-control'
                }`}
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-no-feedback
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  startHold('right');
                }}
                onPointerUp={() => stopHold('right')}
                onPointerCancel={() => stopHold('right')}
                onPointerLeave={() => stopHold('right')}
                onBlur={() => stopHold('right')}
                onContextMenu={(e) => e.preventDefault()}
                disabled={phase !== 'PLAYING'}
                aria-label="Вправо (можно удерживать)"
                className={`flex h-[42px] touch-none select-none items-center justify-center rounded-lg border transition-all active:scale-95 disabled:opacity-45 sm:h-[44px] ${
                  activeHold === 'right'
                    ? 'border-blue-500/80 bg-blue-500/15 text-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.3)] dark:border-blue-400/80 dark:text-blue-300'
                    : 'kadr-control'
                }`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-no-feedback
                onClick={rotatePiece}
                disabled={phase !== 'PLAYING'}
                aria-label="Повернуть"
                className="kadr-control flex h-[42px] touch-manipulation select-none items-center justify-center rounded-lg border transition-transform active:scale-95 disabled:opacity-45 sm:h-[44px]"
              >
                <RotateCw className="h-5 w-5" />
              </button>
            </div>

            {/* Separated slim full-width Drop bar to prevent accidental thumb hits */}
            <div className="kadr-divider mt-2.5 border-t pt-2 sm:mt-3 sm:pt-2.5">
              <button
                type="button"
                data-no-feedback
                onClick={hardDrop}
                disabled={phase !== 'PLAYING'}
                aria-label="Сбросить вниз"
                className="flex h-[30px] w-full touch-manipulation select-none items-center justify-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/15 text-[11px] font-semibold tracking-wide text-blue-700 transition-all hover:bg-blue-600/25 active:scale-[0.99] disabled:opacity-45 sm:h-[32px] dark:border-blue-400/40 dark:bg-blue-500/20 dark:text-blue-200 dark:hover:bg-blue-500/30"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>Сброс</span>
              </button>
            </div>
          </div>

          <p className="kadr-muted-text hidden shrink-0 text-center text-[11px] sm:block">
            Клавиши: ← → двигать · ↑ поворот · ↓ ускорить · Пробел сброс
          </p>
        </>
      ) : null}
    </div>
  );
}

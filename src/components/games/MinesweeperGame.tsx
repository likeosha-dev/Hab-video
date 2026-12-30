import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bomb,
  Bookmark,
  BookmarkCheck,
  Clock,
  Flag,
  Minus,
  MousePointerClick,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import {
  playGameSfx,
  recordMinesweeperWin,
  type MinesweeperDifficulty,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'WON' | 'GAME_OVER';
type DifficultySelection = MinesweeperDifficulty | 'custom';

interface MinesweeperGameProps {
  bestTimes: Partial<Record<MinesweeperDifficulty, number>>;
  totalWins: number;
  onStatsUpdated: (next: MiniGameStats) => void;
  onSaveRecord?: (input: SaveGameRecordInput) => Promise<void> | void;
}

interface Cell {
  row: number;
  col: number;
  isMine: boolean;
  isOpen: boolean;
  isFlagged: boolean;
  exploded?: boolean;
  adjacent: number;
}

interface BoardPreset {
  id: string;
  label: string;
  hint: string;
  rows: number;
  cols: number;
}

const BOARD_PRESETS: BoardPreset[] = [
  { id: '7x7', label: '7×7', hint: 'Мини', rows: 7, cols: 7 },
  { id: '9x9', label: '9×9', hint: 'Классика', rows: 9, cols: 9 },
  { id: '12x12', label: '12×12', hint: 'Стандарт', rows: 12, cols: 12 },
  { id: '14x10', label: '10×14', hint: 'Удобное', rows: 14, cols: 10 },
  { id: '16x16', label: '16×16', hint: 'Большое', rows: 16, cols: 16 },
  { id: '14x20', label: '20×14', hint: 'Широкое', rows: 14, cols: 20 },
  { id: '16x24', label: '24×16', hint: 'Марафон', rows: 16, cols: 24 },
];

const DIFFICULTY_META: Record<
  MinesweeperDifficulty,
  { label: string; density: number }
> = {
  easy: { label: 'Лёгкая', density: 0.123 },
  medium: { label: 'Средняя', density: 0.162 },
  hard: { label: 'Сложная', density: 0.215 },
};

const NUMBER_TEXT_CLASS: Record<number, string> = {
  1: 'text-[#2563EB] dark:text-sky-400',
  2: 'text-[#15803D] dark:text-emerald-400',
  3: 'text-[#DC2626] dark:text-rose-400',
  4: 'text-[#4338CA] dark:text-indigo-300',
  5: 'text-[#B45309] dark:text-amber-400',
  6: 'text-[#0F766E] dark:text-teal-300',
  7: 'text-[#1E293B] dark:text-slate-200',
  8: 'text-[#64748B] dark:text-slate-400',
};

const MIN_GRID_DIM = 5;
const MAX_GRID_DIM = 30;
const CUSTOM_PREFS_KEY = 'kadr_minesweeper_prefs_v1';

interface SavedMinesweeperPrefs {
  difficulty: DifficultySelection;
  presetId: string;
  customRows: number;
  customCols: number;
  customMines: number;
}

function clampDim(value: number): number {
  if (!Number.isFinite(value)) return 12;
  return Math.max(MIN_GRID_DIM, Math.min(MAX_GRID_DIM, Math.round(value)));
}

function maxMinesFor(rows: number, cols: number): number {
  return Math.max(1, rows * cols - 9);
}

function computePresetMines(rows: number, cols: number, diff: MinesweeperDifficulty): number {
  const raw = Math.round(rows * cols * DIFFICULTY_META[diff].density);
  return Math.max(1, Math.min(maxMinesFor(rows, cols), raw));
}

function loadSavedPrefs(): SavedMinesweeperPrefs {
  const fallback: SavedMinesweeperPrefs = {
    difficulty: 'easy',
    presetId: '9x9',
    customRows: 14,
    customCols: 16,
    customMines: 36,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(CUSTOM_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedMinesweeperPrefs>;
    const diff: DifficultySelection =
      parsed.difficulty === 'easy' ||
      parsed.difficulty === 'medium' ||
      parsed.difficulty === 'hard' ||
      parsed.difficulty === 'custom'
        ? parsed.difficulty
        : fallback.difficulty;
    const presetId = BOARD_PRESETS.some((p) => p.id === parsed.presetId)
      ? (parsed.presetId as string)
      : fallback.presetId;
    const customRows = clampDim(Number(parsed.customRows ?? fallback.customRows));
    const customCols = clampDim(Number(parsed.customCols ?? fallback.customCols));
    const customMines = Math.max(
      1,
      Math.min(maxMinesFor(customRows, customCols), Math.round(Number(parsed.customMines ?? fallback.customMines))),
    );
    return { difficulty: diff, presetId, customRows, customCols, customMines };
  } catch {
    return fallback;
  }
}

function savePrefs(prefs: SavedMinesweeperPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isOpen: false,
      isFlagged: false,
      adjacent: 0,
    })),
  );
}

function getNeighbors(rows: number, cols: number, r: number, c: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push([nr, nc]);
    }
  }
  return out;
}

function plantMines(
  grid: Cell[][],
  rows: number,
  cols: number,
  mineCount: number,
  safeRow: number,
  safeCol: number,
): Cell[][] {
  const next = grid.map((r) => r.map((cell) => ({ ...cell })));
  const candidates: [number, number][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) continue;
      candidates.push([r, c]);
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(mineCount, candidates.length); i++) {
    const [mr, mc] = candidates[i];
    next[mr][mc].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (const [nr, nc] of getNeighbors(rows, cols, r, c)) {
        if (next[nr][nc].isMine) count += 1;
      }
      next[r][c].adjacent = count;
    }
  }

  return next;
}

export function MinesweeperGame({
  bestTimes,
  totalWins,
  onStatsUpdated,
  onSaveRecord,
}: MinesweeperGameProps) {
  const initialPrefs = useMemo(() => loadSavedPrefs(), []);
  const [difficulty, setDifficulty] = useState<DifficultySelection>(initialPrefs.difficulty);
  const [presetId, setPresetId] = useState<string>(initialPrefs.presetId);
  const [customRows, setCustomRows] = useState<number>(initialPrefs.customRows);
  const [customCols, setCustomCols] = useState<number>(initialPrefs.customCols);
  const [customMines, setCustomMines] = useState<number>(initialPrefs.customMines);

  const activePreset = useMemo(
    () => BOARD_PRESETS.find((p) => p.id === presetId) ?? BOARD_PRESETS[1],
    [presetId],
  );

  const cfg = useMemo(() => {
    if (difficulty === 'custom') {
      const r = clampDim(customRows);
      const c = clampDim(customCols);
      const m = Math.max(1, Math.min(maxMinesFor(r, c), customMines));
      return { rows: r, cols: c, mines: m };
    }
    return {
      rows: activePreset.rows,
      cols: activePreset.cols,
      mines: computePresetMines(activePreset.rows, activePreset.cols, difficulty),
    };
  }, [difficulty, activePreset, customRows, customCols, customMines]);

  const [board, setBoard] = useState<Cell[][]>(() => createEmptyGrid(cfg.rows, cfg.cols));
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [minesPlanted, setMinesPlanted] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedThisWin, setSavedThisWin] = useState(false);
  const [activeChordCenter, setActiveChordCenter] = useState<{ row: number; col: number } | null>(
    null,
  );
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const elapsedSecRef = useRef(0);
  const savedThisWinRef = useRef(false);

  useEffect(() => {
    savePrefs({
      difficulty,
      presetId,
      customRows,
      customCols,
      customMines,
    });
  }, [difficulty, presetId, customRows, customCols, customMines]);

  const resetWithSize = useCallback((rows: number, cols: number) => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setBoard(createEmptyGrid(rows, cols));
    setMinesPlanted(false);
    setElapsedSec(0);
    elapsedSecRef.current = 0;
    setSavedThisWin(false);
    savedThisWinRef.current = false;
    setActiveChordCenter(null);
    setPhase('TITLE_MENU');
  }, []);

  const handleSelectDifficulty = (nextDiff: DifficultySelection) => {
    setDifficulty(nextDiff);
    if (nextDiff === 'custom') {
      resetWithSize(clampDim(customRows), clampDim(customCols));
    } else {
      resetWithSize(activePreset.rows, activePreset.cols);
    }
  };

  const handleSelectPreset = (nextPreset: BoardPreset) => {
    setPresetId(nextPreset.id);
    if (difficulty === 'custom') {
      setDifficulty('medium');
    }
    resetWithSize(nextPreset.rows, nextPreset.cols);
  };

  const applyCustomChange = (nextRows: number, nextCols: number, nextMines: number) => {
    const r = clampDim(nextRows);
    const c = clampDim(nextCols);
    const m = Math.max(1, Math.min(maxMinesFor(r, c), Math.round(nextMines)));
    setCustomRows(r);
    setCustomCols(c);
    setCustomMines(m);
    resetWithSize(r, c);
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = Math.min(9999, prev + 1);
        elapsedSecRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const flaggedCount = board.reduce(
    (acc, row) => acc + row.filter((c) => c.isFlagged).length,
    0,
  );
  const remainingMines = cfg.mines - flaggedCount;

  const checkWin = (grid: Cell[][]): boolean => {
    for (const row of grid) {
      for (const cell of row) {
        if (!cell.isMine && !cell.isOpen) return false;
      }
    }
    return true;
  };

  const handleWinComplete = () => {
    playGameSfx('win');
    setPhase('WON');
    const finalSec = Math.max(1, elapsedSecRef.current);
    const prevBest = difficulty === 'custom' ? undefined : bestTimes[difficulty];
    onStatsUpdated(recordMinesweeperWin(difficulty, finalSec));

    const recordNote =
      difficulty === 'custom'
        ? `Своё · ${cfg.cols}×${cfg.rows} (${cfg.mines} мин)`
        : `${DIFFICULTY_META[difficulty].label} · ${cfg.cols}×${cfg.rows} (${cfg.mines} мин)`;

    if (
      difficulty !== 'custom' &&
      (prevBest === undefined || finalSec < prevBest) &&
      !savedThisWinRef.current
    ) {
      savedThisWinRef.current = true;
      setSavedThisWin(true);
      void onSaveRecord?.({
        gameId: 'minesweeper',
        score: finalSec,
        difficulty,
        elapsedSec: finalSec,
        note: recordNote,
      });
    }
  };

  const revealFlood = (startGrid: Cell[][], startR: number, startC: number): {
    next: Cell[][];
    hitMine: boolean;
  } => {
    const next = startGrid.map((row) => row.map((cell) => ({ ...cell })));
    const target = next[startR][startC];
    if (target.isFlagged || target.isOpen) return { next, hitMine: false };

    if (target.isMine) {
      target.isOpen = true;
      target.exploded = true;
      for (const row of next) {
        for (const c of row) {
          if (c.isMine && !c.isFlagged) c.isOpen = true;
        }
      }
      return { next, hitMine: true };
    }

    const queue: [number, number][] = [[startR, startC]];
    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      const cur = next[r][c];
      if (cur.isOpen || cur.isFlagged || cur.isMine) continue;
      cur.isOpen = true;
      if (cur.adjacent === 0) {
        for (const [nr, nc] of getNeighbors(cfg.rows, cfg.cols, r, c)) {
          if (!next[nr][nc].isOpen && !next[nr][nc].isFlagged) {
            queue.push([nr, nc]);
          }
        }
      }
    }
    return { next, hitMine: false };
  };

  const toggleFlag = (row: number, col: number) => {
    if (phase === 'WON' || phase === 'GAME_OVER') return;
    if (board[row][col].isOpen) return;
    setBoard((prev) =>
      prev.map((r, ri) =>
        r.map((cell, ci) =>
          ri === row && ci === col ? { ...cell, isFlagged: !cell.isFlagged } : cell,
        ),
      ),
    );
    playGameSfx('flag');
  };

  const handleCellActivate = (row: number, col: number) => {
    if (phase === 'WON' || phase === 'GAME_OVER') return;
    const cell = board[row][col];

    if (flagMode && !cell.isOpen) {
      toggleFlag(row, col);
      return;
    }

    // Chording on already open numbered cell
    if (cell.isOpen && cell.adjacent > 0) {
      const neighbors = getNeighbors(cfg.rows, cfg.cols, row, col);
      const flagsAround = neighbors.filter(([nr, nc]) => board[nr][nc].isFlagged).length;
      if (flagsAround !== cell.adjacent) return;

      let working = board.map((r) => r.map((c) => ({ ...c })));
      let hit = false;
      for (const [nr, nc] of neighbors) {
        if (!working[nr][nc].isOpen && !working[nr][nc].isFlagged) {
          const res = revealFlood(working, nr, nc);
          working = res.next;
          if (res.hitMine) hit = true;
        }
      }
      setBoard(working);
      if (hit) {
        playGameSfx('gameover');
        setPhase('GAME_OVER');
      } else if (checkWin(working)) {
        handleWinComplete();
      } else {
        playGameSfx('reveal');
      }
      return;
    }

    if (cell.isFlagged || cell.isOpen) return;

    let working = board;
    if (!minesPlanted) {
      working = plantMines(board, cfg.rows, cfg.cols, cfg.mines, row, col);
      setMinesPlanted(true);
      setPhase('PLAYING');
    }

    const { next, hitMine } = revealFlood(working, row, col);
    setBoard(next);

    if (hitMine) {
      playGameSfx('gameover');
      setPhase('GAME_OVER');
    } else if (checkWin(next)) {
      handleWinComplete();
    } else {
      playGameSfx('reveal');
    }
  };

  const bestForDiff = difficulty === 'custom' ? undefined : bestTimes[difficulty];
  const customMaxMines = maxMinesFor(customRows, customCols);
  const customDensityPct = Math.round((cfg.mines / (cfg.rows * cfg.cols)) * 100);

  // Clean proportional cell sizing: compact boards stay chunky (~38-42px),
  // 16×16 and larger boards look crisp and balanced with proportional fonts & spacing.
  const gapPx = cfg.cols >= 16 ? 2 : 3;
  const maxCellPx = cfg.cols <= 9 ? 42 : cfg.cols <= 12 ? 36 : cfg.cols <= 16 ? 32 : 28;
  const minCellPx = cfg.cols <= 16 ? 20 : 22;
  const targetBoardWidth = cfg.cols * maxCellPx + (cfg.cols - 1) * gapPx;
  const minBoardWidth = cfg.cols * minCellPx + (cfg.cols - 1) * gapPx;
  const numberSizeClass =
    cfg.cols <= 9
      ? 'text-sm sm:text-base'
      : cfg.cols <= 12
        ? 'text-xs sm:text-sm'
        : cfg.cols <= 16
          ? 'text-[11px] sm:text-xs'
          : 'text-[10px] sm:text-[11px]';

  const currentRecordNote =
    difficulty === 'custom'
      ? `Своё · ${cfg.cols}×${cfg.rows} (${cfg.mines} мин)`
      : `${DIFFICULTY_META[difficulty].label} · ${cfg.cols}×${cfg.rows} (${cfg.mines} мин)`;

  return (
    <div className="flex flex-col items-center gap-3 short-landscape:mx-auto short-landscape:grid short-landscape:w-full short-landscape:max-w-[880px] short-landscape:grid-cols-[minmax(225px,285px)_minmax(0,1fr)] short-landscape:items-start short-landscape:gap-x-4 short-landscape:gap-y-2">
      {/* 1. Difficulty selector (Mine Density / Custom) */}
      <div className="flex w-full max-w-[640px] flex-col items-center gap-2 short-landscape:col-start-1 short-landscape:items-stretch">
        <div className="kadr-segmented inline-flex flex-wrap justify-center gap-1 rounded-lg border p-1 short-landscape:w-full">
          {(['easy', 'medium', 'hard'] as MinesweeperDifficulty[]).map((diff) => {
            const active = difficulty === diff;
            return (
              <button
                key={diff}
                type="button"
                onClick={() => handleSelectDifficulty(diff)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'kadr-btn-primary shadow-sm'
                    : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`}
              >
                {DIFFICULTY_META[diff].label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleSelectDifficulty('custom')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              difficulty === 'custom'
                ? 'kadr-btn-primary shadow-sm'
                : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Свой</span>
          </button>
        </div>

        {/* 2. Board Size Presets (when not in Custom mode) OR Custom Board Builder */}
        {difficulty !== 'custom' ? (
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5 short-landscape:justify-start">
            {BOARD_PRESETS.map((preset) => {
              const active = preset.id === activePreset.id;
              const minesForPreset = computePresetMines(preset.rows, preset.cols, difficulty);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all whitespace-nowrap shrink-0 short-landscape:px-2 short-landscape:py-1 ${
                    active
                      ? 'kadr-selected bg-[var(--kadr-accent-soft)] font-semibold text-[#0F172A] dark:text-white'
                      : 'kadr-control kadr-muted-text hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <span className="font-mono font-semibold tabular-nums">{preset.label}</span>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className="tabular-nums opacity-80">{minesForPreset}м</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="kadr-subsurface w-full max-w-[540px] rounded-xl border p-3 sm:p-3.5 short-landscape:p-2.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                Настройка своего поля
              </span>
              <span className="kadr-muted-text font-mono tabular-nums">
                {cfg.cols}×{cfg.rows} ({cfg.rows * cfg.cols} кл.) · {cfg.mines} мин ({customDensityPct}%)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 short-landscape:grid-cols-1 short-landscape:gap-2">
              {/* Columns (Width) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="kadr-muted-text">Ширина</span>
                  <span className="font-mono font-semibold tabular-nums">{customCols}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Уменьшить ширину"
                    disabled={customCols <= MIN_GRID_DIM}
                    onClick={() => applyCustomChange(customRows, customCols - 1, customMines)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="range"
                    min={MIN_GRID_DIM}
                    max={MAX_GRID_DIM}
                    value={customCols}
                    aria-label="Ширина поля"
                    onChange={(e) => applyCustomChange(customRows, Number(e.target.value), customMines)}
                    className="kadr-range w-full min-w-0 bg-black/10 rounded-full h-2 dark:bg-white/10"
                  />
                  <button
                    type="button"
                    aria-label="Увеличить ширину"
                    disabled={customCols >= MAX_GRID_DIM}
                    onClick={() => applyCustomChange(customRows, customCols + 1, customMines)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Rows (Height) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="kadr-muted-text">Высота</span>
                  <span className="font-mono font-semibold tabular-nums">{customRows}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Уменьшить высоту"
                    disabled={customRows <= MIN_GRID_DIM}
                    onClick={() => applyCustomChange(customRows - 1, customCols, customMines)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="range"
                    min={MIN_GRID_DIM}
                    max={MAX_GRID_DIM}
                    value={customRows}
                    aria-label="Высота поля"
                    onChange={(e) => applyCustomChange(Number(e.target.value), customCols, customMines)}
                    className="kadr-range w-full min-w-0 bg-black/10 rounded-full h-2 dark:bg-white/10"
                  />
                  <button
                    type="button"
                    aria-label="Увеличить высоту"
                    disabled={customRows >= MAX_GRID_DIM}
                    onClick={() => applyCustomChange(customRows + 1, customCols, customMines)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Mines */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="kadr-muted-text">Мины</span>
                  <span className="font-mono font-semibold tabular-nums">{cfg.mines}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Уменьшить количество мин"
                    disabled={cfg.mines <= 1}
                    onClick={() => applyCustomChange(customRows, customCols, cfg.mines - 1)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={customMaxMines}
                    value={cfg.mines}
                    aria-label="Количество мин"
                    onChange={(e) => applyCustomChange(customRows, customCols, Number(e.target.value))}
                    className="kadr-range w-full min-w-0 bg-black/10 rounded-full h-2 dark:bg-white/10"
                  />
                  <button
                    type="button"
                    aria-label="Увеличить количество мин"
                    disabled={cfg.mines >= customMaxMines}
                    onClick={() => applyCustomChange(customRows, customCols, cfg.mines + 1)}
                    className="kadr-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. HUD & Mode Switch */}
      <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 px-1 short-landscape:col-start-1 short-landscape:rounded-xl short-landscape:border short-landscape:border-[var(--kadr-border)] short-landscape:bg-[var(--kadr-surface-alt)] short-landscape:px-2.5 short-landscape:py-2">
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <Bomb className="h-3.5 w-3.5 text-[#DC2626] dark:text-red-400" />
            {remainingMines}
          </span>
          <span className="kadr-muted-text inline-flex items-center gap-1 font-mono tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {elapsedSec}с
          </span>
          {bestForDiff !== undefined && (
            <span className="kadr-muted-text text-[11px] tabular-nums">
              Рекорд: <strong className="font-mono">{bestForDiff}с</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="kadr-segmented inline-flex gap-1 rounded-md border p-0.5">
            <button
              type="button"
              onClick={() => setFlagMode(false)}
              className={`inline-flex h-8 items-center gap-1 rounded px-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
                !flagMode
                  ? 'kadr-btn-primary shadow-sm'
                  : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              Открыть
            </button>
            <button
              type="button"
              onClick={() => setFlagMode(true)}
              className={`inline-flex h-8 items-center gap-1 rounded px-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
                flagMode
                  ? 'bg-[#DC2626] text-white shadow-sm dark:bg-red-600'
                  : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              Флаг
            </button>
          </div>

          <button
            type="button"
            onClick={() => resetWithSize(cfg.rows, cfg.cols)}
            aria-label="Новая игра"
            className="kadr-control inline-flex h-9 w-9 items-center justify-center rounded-md border transition-transform active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4. End-state summary banner */}
      {(phase === 'WON' || phase === 'GAME_OVER') && (
        <div
          className={`flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold short-landscape:col-start-1 short-landscape:px-2.5 short-landscape:py-2 ${
            phase === 'WON'
              ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-500/40 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {phase === 'WON' ? (
              <>
                <Trophy className="h-4 w-4 shrink-0" />
                Поле {cfg.cols}×{cfg.rows} разминировано за {elapsedSec}с! (Побед: {totalWins})
              </>
            ) : (
              <>
                <Bomb className="h-4 w-4 shrink-0" />
                Мина! Попробуйте ещё раз
              </>
            )}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {phase === 'WON' && onSaveRecord && (
              <button
                type="button"
                onClick={() => {
                  if (savedThisWinRef.current) return;
                  savedThisWinRef.current = true;
                  const finalSec = Math.max(1, elapsedSecRef.current || elapsedSec);
                  void onSaveRecord({
                    gameId: 'minesweeper',
                    score: finalSec,
                    difficulty: difficulty === 'custom' ? undefined : difficulty,
                    elapsedSec: finalSec,
                    note: currentRecordNote,
                  });
                  setSavedThisWin(true);
                  playGameSfx('score');
                }}
                disabled={savedThisWin}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-emerald-600/35 bg-emerald-600/15 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600/25 disabled:opacity-80 dark:border-emerald-400/35 dark:text-emerald-200"
              >
                {savedThisWin ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                {savedThisWin ? 'Сохранено' : 'Сохранить'}
              </button>
            )}
            <button
              type="button"
              onClick={() => resetWithSize(cfg.rows, cfg.cols)}
              className="kadr-btn-primary inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-3 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Заново
            </button>
          </div>
        </div>
      )}

      {/* 5. Redesigned Responsive Tactile Minefield */}
      <div className="w-full max-w-full overflow-x-auto pb-1 short-landscape:col-start-2 short-landscape:row-start-1 short-landscape:row-span-5 short-landscape:self-center short-landscape:pb-0">
        <div
          className="mx-auto rounded-2xl border border-[#CBD5E1] bg-slate-200/80 p-2 shadow-sm dark:border-slate-700/90 dark:bg-slate-900/90 sm:p-2.5"
          style={{
            width: '100%',
            maxWidth: `${targetBoardWidth + 22}px`,
            minWidth: `${Math.min(targetBoardWidth + 22, minBoardWidth + 18)}px`,
          }}
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
              gap: `${gapPx}px`,
            }}
            onMouseLeave={() => setActiveChordCenter(null)}
          >
            {board.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                const isChordNeighbor =
                  activeChordCenter !== null &&
                  !cell.isOpen &&
                  !cell.isFlagged &&
                  Math.abs(activeChordCenter.row - rIdx) <= 1 &&
                  Math.abs(activeChordCenter.col - cIdx) <= 1;

                const isWrongFlag = phase === 'GAME_OVER' && cell.isFlagged && !cell.isMine;

                let cls = flagMode
                  ? 'border-[#CBD5E1] bg-gradient-to-b from-white to-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_0_rgba(15,23,42,0.12)] hover:border-red-400 hover:to-red-50 active:scale-95 dark:border-slate-600/90 dark:from-slate-700 dark:to-slate-800 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_0_rgba(0,0,0,0.35)] dark:hover:border-red-400'
                  : 'border-[#CBD5E1] bg-gradient-to-b from-white to-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_0_rgba(15,23,42,0.12)] hover:border-blue-400 hover:to-blue-50 active:scale-95 dark:border-slate-600/90 dark:from-slate-700 dark:to-slate-800 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_0_rgba(0,0,0,0.35)] dark:hover:border-blue-400';

                if (isWrongFlag) {
                  cls =
                    'border-rose-400 bg-rose-100 text-rose-700 dark:border-rose-500/60 dark:bg-rose-950/60 dark:text-rose-300';
                } else if (isChordNeighbor) {
                  cls =
                    'border-blue-500 bg-blue-100 ring-1 ring-blue-400/70 dark:border-blue-400 dark:bg-blue-900/60';
                } else if (cell.isOpen) {
                  if (cell.exploded) {
                    cls = 'border-red-600 bg-red-500 text-white shadow-inner';
                  } else if (cell.isMine) {
                    cls =
                      'border-red-300 bg-red-100 text-red-700 dark:border-red-800/80 dark:bg-red-950/65 dark:text-red-300';
                  } else if (cell.adjacent > 0) {
                    cls =
                      'border-slate-300/60 bg-slate-50/90 hover:border-blue-300 hover:bg-blue-50/70 dark:border-slate-800/90 dark:bg-slate-950/75 dark:hover:border-blue-500/50 dark:hover:bg-slate-900';
                  } else {
                    cls =
                      'border-slate-300/45 bg-slate-100/70 dark:border-slate-800/65 dark:bg-slate-950/55';
                  }
                } else if (cell.isFlagged) {
                  cls =
                    'border-amber-400 bg-gradient-to-b from-amber-50 to-amber-100/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-2px_0_rgba(180,83,9,0.16)] dark:border-amber-500/70 dark:from-amber-900/45 dark:to-amber-950/70';
                }

                const radiusClass = cfg.cols >= 16 ? 'rounded-[4px]' : 'rounded-md';

                return (
                  <button
                    key={`${rIdx}-${cIdx}`}
                    type="button"
                    data-no-feedback
                    onMouseEnter={() => {
                      if (cell.isOpen && cell.adjacent > 0 && phase === 'PLAYING') {
                        setActiveChordCenter({ row: rIdx, col: cIdx });
                      } else {
                        setActiveChordCenter(null);
                      }
                    }}
                    onPointerDown={() => {
                      if (cell.isOpen && cell.adjacent > 0 && phase === 'PLAYING') {
                        setActiveChordCenter({ row: rIdx, col: cIdx });
                      }
                    }}
                    onPointerUp={() => setActiveChordCenter(null)}
                    onPointerCancel={() => setActiveChordCenter(null)}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      handleCellActivate(rIdx, cIdx);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      toggleFlag(rIdx, cIdx);
                    }}
                    onTouchStart={() => {
                      longPressTriggeredRef.current = false;
                      if (cell.isOpen) {
                        if (cell.adjacent > 0 && phase === 'PLAYING') {
                          setActiveChordCenter({ row: rIdx, col: cIdx });
                        }
                        return;
                      }
                      longPressTimerRef.current = window.setTimeout(() => {
                        longPressTriggeredRef.current = true;
                        toggleFlag(rIdx, cIdx);
                      }, 380);
                    }}
                    onTouchEnd={() => {
                      setActiveChordCenter(null);
                      if (longPressTimerRef.current !== null) {
                        window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onTouchMove={() => {
                      setActiveChordCenter(null);
                      if (longPressTimerRef.current !== null) {
                        window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    aria-label={`Клетка ${rIdx + 1}:${cIdx + 1}`}
                    className={`aspect-square w-full ${radiusClass} ${numberSizeClass} inline-flex touch-manipulation items-center justify-center border font-mono font-bold leading-none transition-transform duration-100 select-none ${cls}`}
                  >
                    {isWrongFlag ? (
                      <X className="h-[58%] w-[58%]" strokeWidth={2.75} />
                    ) : cell.isOpen ? (
                      cell.isMine ? (
                        <Bomb className="h-[56%] w-[56%]" />
                      ) : cell.adjacent > 0 ? (
                        <span className={NUMBER_TEXT_CLASS[cell.adjacent]}>{cell.adjacent}</span>
                      ) : null
                    ) : cell.isFlagged ? (
                      <Flag className="h-[52%] w-[52%] text-[#DC2626] dark:text-red-400" />
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      <p className="kadr-muted-text text-center text-xs short-landscape:col-start-1 short-landscape:text-left short-landscape:text-[11px]">
        {cfg.cols}×{cfg.rows} ({cfg.mines} мин) · Первый ход безопасный · ПК: ПКМ — флаг · Телефон: удержание или «Флаг»
      </p>
    </div>
  );
}

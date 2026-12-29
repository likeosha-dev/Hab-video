import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Bookmark, BookmarkCheck, Flag, MousePointerClick, RotateCcw, Trophy } from 'lucide-react';
import {
  playGameSfx,
  recordMinesweeperWin,
  type MinesweeperDifficulty,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'WON' | 'GAME_OVER';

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

const DIFF_CONFIG: Record<
  MinesweeperDifficulty,
  { label: string; rows: number; cols: number; mines: number }
> = {
  easy: { label: '9×9 · 10 мин', rows: 9, cols: 9, mines: 10 },
  medium: { label: '12×12 · 22 мины', rows: 12, cols: 12, mines: 22 },
  hard: { label: '16×16 · 40 мин', rows: 16, cols: 16, mines: 40 },
};

const NUMBER_TEXT_CLASS: Record<number, string> = {
  1: 'text-blue-600 dark:text-blue-400',
  2: 'text-emerald-600 dark:text-emerald-400',
  3: 'text-red-600 dark:text-red-400',
  4: 'text-indigo-700 dark:text-indigo-300',
  5: 'text-amber-700 dark:text-amber-400',
  6: 'text-teal-600 dark:text-teal-400',
  7: 'text-slate-800 dark:text-slate-200',
  8: 'text-slate-600 dark:text-slate-400',
};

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
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>('easy');
  const cfg = DIFF_CONFIG[difficulty];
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

  const resetBoard = useCallback((nextDiff: MinesweeperDifficulty) => {
    const nextCfg = DIFF_CONFIG[nextDiff];
    setBoard(createEmptyGrid(nextCfg.rows, nextCfg.cols));
    setMinesPlanted(false);
    setElapsedSec(0);
    elapsedSecRef.current = 0;
    setSavedThisWin(false);
    savedThisWinRef.current = false;
    setActiveChordCenter(null);
    setPhase('TITLE_MENU');
  }, []);

  const handleSelectDifficulty = (nextDiff: MinesweeperDifficulty) => {
    setDifficulty(nextDiff);
    resetBoard(nextDiff);
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = Math.min(999, prev + 1);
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
          if (c.isMine) c.isOpen = true;
        }
      }
      return { next, hitMine: true };
    }

    const queue: [number, number][] = [[startR, startC]];
    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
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
        playGameSfx('win');
        setPhase('WON');
        const finalSec = Math.max(1, elapsedSecRef.current);
        const prevBest = bestTimes[difficulty];
        onStatsUpdated(recordMinesweeperWin(difficulty, finalSec));
        if ((prevBest === undefined || finalSec < prevBest) && !savedThisWinRef.current) {
          savedThisWinRef.current = true;
          setSavedThisWin(true);
          void onSaveRecord?.({
            gameId: 'minesweeper',
            score: finalSec,
            difficulty,
            elapsedSec: finalSec,
          });
        }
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
      playGameSfx('win');
      setPhase('WON');
      const finalSec = Math.max(1, elapsedSecRef.current);
      const prevBest = bestTimes[difficulty];
      onStatsUpdated(recordMinesweeperWin(difficulty, finalSec));
      if ((prevBest === undefined || finalSec < prevBest) && !savedThisWinRef.current) {
        savedThisWinRef.current = true;
        setSavedThisWin(true);
        void onSaveRecord?.({
          gameId: 'minesweeper',
          score: finalSec,
          difficulty,
          elapsedSec: finalSec,
        });
      }
    } else {
      playGameSfx('reveal');
    }
  };

  const bestForDiff = bestTimes[difficulty];
  const cellSizeClass =
    difficulty === 'easy'
      ? 'h-9 w-9 text-sm sm:h-10 sm:w-10'
      : difficulty === 'medium'
        ? 'h-8 w-8 text-xs sm:h-9 sm:w-9 sm:text-sm'
        : 'h-7 w-7 text-[11px] sm:h-8 sm:w-8 sm:text-xs';

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Difficulty Segmented Bar with glowing active highlight */}
      <div className="kadr-segmented inline-flex flex-wrap justify-center gap-1 rounded-lg border p-1">
        {(['easy', 'medium', 'hard'] as MinesweeperDifficulty[]).map((diff) => {
          const active = difficulty === diff;
          return (
            <button
              key={diff}
              type="button"
              onClick={() => handleSelectDifficulty(diff)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#1D4ED8] text-white shadow-[0_0_12px_rgba(37,99,235,0.45)] dark:bg-blue-600 dark:shadow-[0_0_14px_rgba(59,130,246,0.5)]'
                  : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              {DIFF_CONFIG[diff].label}
            </button>
          );
        })}
      </div>

      {/* HUD + Luminous Mode Switch */}
      <div className="flex w-full max-w-[440px] flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Bomb className="h-3.5 w-3.5 text-[#DC2626] dark:text-red-400" />
            {remainingMines}
          </span>
          <span className="kadr-muted-text font-mono tabular-nums">{elapsedSec}с</span>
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
              className={`inline-flex h-8 items-center gap-1 rounded px-2.5 text-xs font-semibold transition-all ${
                !flagMode
                  ? 'bg-[#1D4ED8] text-white shadow-[0_0_12px_rgba(37,99,235,0.45)] dark:bg-blue-600 dark:shadow-[0_0_14px_rgba(59,130,246,0.5)]'
                  : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              Открыть
            </button>
            <button
              type="button"
              onClick={() => setFlagMode(true)}
              className={`inline-flex h-8 items-center gap-1 rounded px-2.5 text-xs font-semibold transition-all ${
                flagMode
                  ? 'bg-[#DC2626] text-white shadow-[0_0_12px_rgba(220,38,38,0.45)] dark:bg-red-600 dark:shadow-[0_0_14px_rgba(239,68,68,0.5)]'
                  : 'kadr-muted-text hover:bg-white/60 hover:text-[#0F172A] dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              Флаг
            </button>
          </div>

          <button
            type="button"
            onClick={() => resetBoard(difficulty)}
            aria-label="Новая игра"
            className="kadr-control inline-flex h-9 w-9 items-center justify-center rounded-md border transition-all hover:border-blue-400 hover:shadow-[0_0_10px_rgba(59,130,246,0.35)] active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* End-state summary banner */}
      {(phase === 'WON' || phase === 'GAME_OVER') && (
        <div
          className={`flex w-full max-w-[440px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            phase === 'WON'
              ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-500/40 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {phase === 'WON' ? (
              <>
                <Trophy className="h-4 w-4 shrink-0" />
                Поле разминировано за {elapsedSec}с! (Побед: {totalWins})
              </>
            ) : (
              <>
                <Bomb className="h-4 w-4 shrink-0" />
                Мина! Попробуйте ещё раз
              </>
            )}
          </span>
          <div className="ml-2 flex shrink-0 items-center gap-1.5">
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
                    difficulty,
                    elapsedSec: finalSec,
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
              onClick={() => resetBoard(difficulty)}
              className="kadr-btn-primary inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-3 text-xs font-semibold shadow-[0_0_12px_rgba(37,99,235,0.4)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Заново
            </button>
          </div>
        </div>
      )}

      {/* Minefield Grid with luminous hover / press / chord-neighbor highlights */}
      <div className="max-w-full overflow-x-auto rounded-xl border border-[#CBD5E1] bg-slate-200/70 p-2 shadow-inner dark:border-slate-700 dark:bg-slate-900/80">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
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

              let cls = flagMode
                ? 'bg-white border-[#CBD5E1] shadow-xs hover:border-red-400 hover:bg-red-50 hover:shadow-[0_0_10px_rgba(239,68,68,0.45)] active:scale-95 active:bg-red-100 dark:bg-slate-800 dark:border-slate-600 dark:hover:border-red-400 dark:hover:bg-red-950/50 dark:hover:shadow-[0_0_10px_rgba(248,113,113,0.45)]'
                : 'bg-white border-[#CBD5E1] shadow-xs hover:border-blue-400 hover:bg-blue-50 hover:shadow-[0_0_10px_rgba(59,130,246,0.45)] active:scale-95 active:bg-blue-100 dark:bg-slate-800 dark:border-slate-600 dark:hover:border-blue-400 dark:hover:bg-blue-950/50 dark:hover:shadow-[0_0_10px_rgba(96,165,250,0.45)]';

              if (isChordNeighbor) {
                cls =
                  'bg-blue-100 border-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.65)] ring-1 ring-blue-400 dark:bg-blue-900/60 dark:border-blue-400 dark:shadow-[0_0_12px_rgba(96,165,250,0.6)]';
              } else if (cell.isOpen) {
                if (cell.exploded) {
                  cls = 'bg-red-500 text-white border-red-600 shadow-[0_0_12px_rgba(239,68,68,0.6)]';
                } else if (cell.isMine) {
                  cls =
                    'bg-red-100 text-red-700 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';
                } else if (cell.adjacent > 0) {
                  cls =
                    'bg-slate-100/90 border-slate-300/70 hover:bg-blue-50/70 hover:border-blue-300 dark:bg-slate-950/75 dark:border-slate-800 dark:hover:border-blue-500/60 dark:hover:bg-slate-900';
                } else {
                  cls =
                    'bg-slate-100/90 border-slate-300/70 dark:bg-slate-950/75 dark:border-slate-800';
                }
              } else if (cell.isFlagged) {
                cls =
                  'bg-amber-50 border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.3)] hover:bg-amber-100 dark:bg-amber-950/40 dark:border-amber-500/70 dark:hover:bg-amber-900/50';
              }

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
                  className={`${cellSizeClass} inline-flex touch-manipulation items-center justify-center rounded border font-mono font-bold transition-all duration-100 select-none ${cls}`}
                >
                  {cell.isOpen ? (
                    cell.isMine ? (
                      <Bomb className="h-4 w-4" />
                    ) : cell.adjacent > 0 ? (
                      <span className={NUMBER_TEXT_CLASS[cell.adjacent]}>{cell.adjacent}</span>
                    ) : null
                  ) : cell.isFlagged ? (
                    <Flag className="h-3.5 w-3.5 text-[#DC2626] dark:text-red-400" />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <p className="kadr-muted-text text-center text-xs">
        Первый ход всегда безопасный · ПК: ПКМ — флаг · Телефон: удержание или кнопка «Флаг»
      </p>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  playGameSfx,
  updateTetrisBest,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';
import {
  loadSavedTetrisTrack,
  loadSavedTetrisVolume,
  saveTetrisTrack,
  saveTetrisVolume,
  TETRIS_TRACKS,
  TetrisChiptunePlayer,
  type TetrisTrackId,
} from './tetrisMusic';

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
}

const COLS = 10;
const ROWS = 20;
const CELL = 22;
const BOARD_W = COLS * CELL; // 220
const BOARD_H = ROWS * CELL; // 440
const CLEAR_ANIM_TOTAL_MS = 280;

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

export function TetrisGame({ bestScore, bestLines, onStatsUpdated, onSaveRecord }: TetrisGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const musicRef = useRef<TetrisChiptunePlayer | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [trackId, setTrackId] = useState<TetrisTrackId>(() => loadSavedTetrisTrack());
  const [musicVolume, setMusicVolume] = useState<number>(() => loadSavedTetrisVolume());
  const [localBest, setLocalBest] = useState(bestScore);
  const [localBestLines, setLocalBestLines] = useState(bestLines);
  const [activeHold, setActiveHold] = useState<HoldDir | null>(null);
  const [savedThisRun, setSavedThisRun] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const trackRef = useRef<TetrisTrackId>(trackId);
  trackRef.current = trackId;
  const lastNonZeroVolumeRef = useRef<number>(musicVolume > 0 ? musicVolume : 65);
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
    const player = new TetrisChiptunePlayer();
    musicRef.current = player;
    return () => {
      player.destroy();
      musicRef.current = null;
    };
  }, []);

  useEffect(() => {
    const player = musicRef.current;
    if (!player) return;
    player.setMusicVolume(musicVolume);
    if (musicVolume === 0) {
      player.stop();
    } else if (phaseRef.current === 'PLAYING' && trackRef.current !== 'off' && !player.isPlaying()) {
      player.start(trackRef.current);
    }
  }, [musicVolume]);

  useEffect(() => {
    const player = musicRef.current;
    if (!player) return;
    if (phase === 'PLAYING' && trackId !== 'off') {
      player.start(trackId);
    } else {
      player.stop();
    }
  }, [phase, trackId]);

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
    musicRef.current?.stop();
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

  const lockPiece = useCallback(() => {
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
      g.current.y += 1;
      g.score += 1;
      setScore(g.score);
      g.dropAccMs = 0;
      return false;
    }
    lockPiece();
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
    if (!g.current || g.clearingRows.length > 0) return;
    let dropped = 0;
    while (!collides(g.board, g.current.matrix, g.current.x, g.current.y + 1)) {
      g.current.y += 1;
      dropped += 1;
    }
    if (dropped > 0) {
      g.score += dropped * 2;
      setScore(g.score);
    }
    g.dropAccMs = 0;
    lockPiece();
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
    setScore(0);
    setLines(0);
    setLevel(1);
    savedThisRunRef.current = false;
    setSavedThisRun(false);
    spawnNextPiece();
    setSyncedPhase('PLAYING');
    musicRef.current?.resetAudio();
    if (trackRef.current !== 'off') {
      musicRef.current?.start(trackRef.current);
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
    setTrackId(nextTrack);
    saveTetrisTrack(nextTrack);
  };

  const handleStepTrack = (delta: -1 | 1) => {
    const playable = TETRIS_TRACKS.filter((t) => t.id !== 'off');
    const curIdx = playable.findIndex((t) => t.id === trackId);
    const nextIdx =
      curIdx === -1 ? 0 : (curIdx + delta + playable.length) % playable.length;
    handleSelectTrack(playable[nextIdx].id);
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    if (clamped > 0) lastNonZeroVolumeRef.current = clamped;
    setMusicVolume(clamped);
    saveTetrisVolume(clamped);
    musicRef.current?.setMusicVolume(clamped);
  };

  const handleToggleMute = () => {
    if (trackId === 'off') {
      handleSelectTrack('theme_a');
      if (musicVolume === 0) handleVolumeChange(lastNonZeroVolumeRef.current);
      return;
    }
    if (musicVolume > 0) {
      lastNonZeroVolumeRef.current = musicVolume;
      handleVolumeChange(0);
    } else {
      handleVolumeChange(lastNonZeroVolumeRef.current || 65);
    }
  };

  useEffect(() => {
    drawPreview(gameRef.current.nextKey);
  }, [drawPreview]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
      ctx.save();
      ctx.globalAlpha = alpha;
      const cx = x * CELL + CELL / 2;
      const cy = y * CELL + CELL / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const half = CELL / 2;
      const inner = CELL - 2;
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

    const tick = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTs));
      const dtSec = dtMs / 1000;
      lastTs = now;
      const g = gameRef.current;

      // Update clearing particles smoothly
      if (g.particles.length > 0) {
        for (const p of g.particles) {
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.vy += 320 * dtSec;
          p.life -= dtSec * 2.8;
        }
        g.particles = g.particles.filter((p) => p.life > 0);
      }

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
                lockPiece();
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

      // Subtle grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, BOARD_H);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(BOARD_W, r * CELL);
        ctx.stroke();
      }

      const clearingSet = g.clearingRows.length > 0 ? new Set(g.clearingRows) : null;
      const animProgress =
        clearingSet !== null ? Math.min(1, Math.max(0, 1 - g.clearAnimMs / CLEAR_ANIM_TOTAL_MS)) : 0;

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

      // Clear spark particles on top
      for (const p of g.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishGame, lockPiece, moveHorizontal, softDrop, spawnNextPiece, stopHold]);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Scalable Tetris Music Selector + Volume Slider */}
      <div className="kadr-control flex w-full max-w-[380px] flex-col gap-1.5 rounded-lg border px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          <Music className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
          <button
            type="button"
            onClick={() => handleStepTrack(-1)}
            aria-label="Предыдущий трек"
            title="Предыдущий трек"
            className="kadr-control flex h-7 w-7 shrink-0 items-center justify-center rounded-md border hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <select
            aria-label="Выбор трека"
            value={trackId}
            onChange={(e) => handleSelectTrack(e.target.value as TetrisTrackId)}
            className="kadr-input h-7 min-w-0 flex-1 rounded-md border px-2 text-[11px] font-semibold"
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
            className="kadr-control flex h-7 w-7 shrink-0 items-center justify-center rounded-md border hover:border-[#1D4ED8]/50 dark:hover:border-blue-400/50"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={musicVolume === 0 || trackId === 'off' ? 'Включить музыку' : 'Выключить звук'}
            title={musicVolume === 0 || trackId === 'off' ? 'Включить музыку' : 'Выключить звук'}
            className="kadr-muted-text flex h-6 w-6 shrink-0 items-center justify-center rounded hover:text-slate-900 dark:hover:text-white"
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
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-blue-600 dark:accent-blue-400"
          />
          <span className="kadr-muted-text w-8 shrink-0 text-right font-mono text-[11px] tabular-nums">
            {trackId === 'off' ? 0 : musicVolume}%
          </span>
        </div>
      </div>

      {/* Main Area: Board + Compact Side Telemetry */}
      <div className="flex w-full max-w-[380px] items-start justify-center gap-3">
        {/* Game Canvas */}
        <div className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-md">
          <canvas
            ref={canvasRef}
            data-no-feedback
            className="block h-[350px] w-[175px] touch-none select-none sm:h-[420px] sm:w-[210px]"
          />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/75 p-4 text-center text-white backdrop-blur-xs">
              <h3 className="text-lg font-bold">Тетрис</h3>
              <p className="text-xs text-slate-300">
                Собирайте полные линии под культовые 8-битные мелодии
              </p>
              <button
                type="button"
                onClick={startGame}
                className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-5 text-sm font-semibold"
              >
                <Play className="h-4 w-4" />
                Старт
              </button>
            </div>
          )}

          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-slate-950/75 p-4 text-center text-white backdrop-blur-xs">
              <h3 className="text-lg font-bold">Пауза</h3>
              <button
                type="button"
                onClick={() => setSyncedPhase('PLAYING')}
                className="kadr-btn-primary inline-flex h-10 w-full max-w-[156px] items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Продолжить
              </button>
              {score > 0 && onSaveRecord && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  disabled={savedThisRun}
                  className="inline-flex h-9 w-full max-w-[156px] items-center justify-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/20 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
                >
                  {savedThisRun ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  {savedThisRun ? 'Сохранено' : 'Сохранить рекорд'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="inline-flex h-9 w-full max-w-[156px] items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Заново
              </button>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-slate-950/80 p-4 text-center text-white backdrop-blur-xs">
              <p className="text-xs font-medium text-slate-300">Игра окончена</p>
              <p className="font-mono text-2xl font-bold tabular-nums">{score}</p>
              <p className="text-xs text-slate-300 tabular-nums">
                Рекорд: <strong className="text-amber-400">{localBest}</strong>
              </p>
              {score > 0 && onSaveRecord && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  disabled={savedThisRun}
                  className="inline-flex h-9 w-full max-w-[156px] items-center justify-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/20 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
                >
                  {savedThisRun ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  {savedThisRun ? 'Рекорд сохранён' : 'Сохранить рекорд'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="kadr-btn-primary inline-flex h-10 w-full max-w-[156px] items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Играть снова
              </button>
            </div>
          )}
        </div>

        {/* Side Info Panel */}
        <div className="flex w-[116px] shrink-0 flex-col gap-2.5 sm:w-[132px]">
          <div className="kadr-subsurface flex flex-col items-center rounded-xl border p-2.5">
            <span className="kadr-muted-text text-[11px] font-medium">Следующая</span>
            <canvas ref={nextCanvasRef} className="mt-1 h-[64px] w-[64px] sm:h-[76px] sm:w-[76px]" />
          </div>

          <div className="kadr-subsurface space-y-2 rounded-xl border p-3 text-xs">
            <div>
              <span className="kadr-muted-text block text-[11px]">Счёт</span>
              <span className="font-mono text-base font-bold tabular-nums">{score}</span>
            </div>
            <div>
              <span className="kadr-muted-text block text-[11px]">Линии · Ур.</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {lines} · {level}
              </span>
            </div>
            <div className="kadr-divider border-t pt-2">
              <span className="kadr-muted-text block text-[11px]">Рекорд</span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {Math.max(localBest, score)}
              </span>
              {localBestLines > 0 && (
                <span className="kadr-muted-text block text-[10px] tabular-nums">
                  {Math.max(localBestLines, lines)} линий
                </span>
              )}
            </div>
          </div>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="kadr-control inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold"
            >
              {phase === 'PAUSED' ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Дальше
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Пауза
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Tactile Arcade Touch Controls (supports both tap and hold) */}
      <div className="grid w-full max-w-[340px] grid-cols-5 gap-1.5">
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
          className={`flex h-12 touch-none select-none items-center justify-center rounded-xl border transition-all active:scale-95 disabled:opacity-45 ${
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
          className={`flex h-12 touch-none select-none items-center justify-center rounded-xl border transition-all active:scale-95 disabled:opacity-45 ${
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
          className={`flex h-12 touch-none select-none items-center justify-center rounded-xl border transition-all active:scale-95 disabled:opacity-45 ${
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
          className="kadr-control flex h-12 touch-manipulation select-none items-center justify-center rounded-xl border transition-transform active:scale-95 disabled:opacity-45"
        >
          <RotateCw className="h-5 w-5" />
        </button>
        <button
          type="button"
          data-no-feedback
          onClick={hardDrop}
          disabled={phase !== 'PLAYING'}
          aria-label="Сбросить вниз"
          className="kadr-btn-primary flex h-12 touch-manipulation select-none items-center justify-center rounded-xl transition-transform active:scale-95 disabled:opacity-45"
        >
          <ArrowDownToLine className="h-5 w-5" />
        </button>
      </div>

      <p className="kadr-muted-text text-center text-xs">
        Клавиши и кнопки (нажатие или зажатие): ← → двигать · ↑ поворот · ↓ ускорить · Пробел сброс
      </p>
    </div>
  );
}

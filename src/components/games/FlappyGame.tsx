import { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Pause, Play, RotateCcw } from 'lucide-react';
import { useLandscapeMode } from '../../hooks/useLandscapeMode';
import {
  playGameSfx,
  updateFlappyBest,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface FlappyGameProps {
  bestScore: number;
  onStatsUpdated: (next: MiniGameStats) => void;
  onSaveRecord?: (input: SaveGameRecordInput) => Promise<void> | void;
}

interface Pipe {
  x: number;
  gapY: number;
  gapH: number;
  passed: boolean;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

const LOGICAL_W = 360;
const LOGICAL_H = 480;
const GROUND_H = 56;
const PLAY_H = LOGICAL_H - GROUND_H;
const BIRD_X = 96;
const BIRD_R = 14;
const PIPE_W = 54;
const GRAVITY = 1280; // px/s^2
const FLAP_VEL = -385; // px/s
const BASE_PIPE_SPEED = 152; // px/s
const PIPE_SPAWN_DIST = 212;

function buildSkyAndCityLayer(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = LOGICAL_W;
  off.height = PLAY_H;
  const octx = off.getContext('2d');
  if (!octx) return off;

  const skyGrad = octx.createLinearGradient(0, 0, 0, PLAY_H);
  skyGrad.addColorStop(0, '#38bdf8');
  skyGrad.addColorStop(0.7, '#bae6fd');
  skyGrad.addColorStop(1, '#e0f2fe');
  octx.fillStyle = skyGrad;
  octx.fillRect(0, 0, LOGICAL_W, PLAY_H);

  octx.fillStyle = 'rgba(14, 116, 144, 0.14)';
  for (let i = 0; i < 9; i++) {
    const bh = 28 + ((i * 23) % 36);
    octx.fillRect(i * 42, PLAY_H - bh, 34, bh);
  }
  return off;
}

function buildGrassTile(): HTMLCanvasElement {
  const tile = document.createElement('canvas');
  tile.width = 24;
  tile.height = 14;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  tctx.fillStyle = '#22c55e';
  tctx.fillRect(0, 0, 24, 14);
  tctx.fillStyle = '#16a34a';
  tctx.beginPath();
  tctx.moveTo(0, 14);
  tctx.lineTo(10, 0);
  tctx.lineTo(18, 0);
  tctx.lineTo(8, 14);
  tctx.closePath();
  tctx.fill();
  return tile;
}

function buildCloudSprite(): HTMLCanvasElement {
  const spr = document.createElement('canvas');
  spr.width = 88;
  spr.height = 56;
  const sctx = spr.getContext('2d');
  if (!sctx) return spr;

  sctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  sctx.beginPath();
  sctx.arc(20, 30, 16, 0, Math.PI * 2);
  sctx.arc(36, 24, 20, 0, Math.PI * 2);
  sctx.arc(54, 30, 15, 0, Math.PI * 2);
  sctx.arc(37, 36, 16, 0, Math.PI * 2);
  sctx.fill();
  return spr;
}

export function FlappyGame({ bestScore, onStatsUpdated, onSaveRecord }: FlappyGameProps) {
  const { isCompactLandscape } = useLandscapeMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scoreSpanRef = useRef<HTMLSpanElement | null>(null);
  const bestSpanRef = useRef<HTMLElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [localBest, setLocalBest] = useState(bestScore);
  const [savedThisRun, setSavedThisRun] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const bestRef = useRef(bestScore);
  bestRef.current = localBest;
  const savedThisRunRef = useRef(false);

  const stateRef = useRef<{
    birdY: number;
    birdVy: number;
    birdAngle: number;
    wingTimer: number;
    pipes: Pipe[];
    clouds: Cloud[];
    groundOffset: number;
    score: number;
    flashAlpha: number;
    lastGapY: number;
  }>({
    birdY: PLAY_H * 0.46,
    birdVy: 0,
    birdAngle: 0,
    wingTimer: 0,
    pipes: [],
    clouds: [
      { x: 45, y: 74, scale: 0.9, speed: 14 },
      { x: 185, y: 122, scale: 1.1, speed: 19 },
      { x: 310, y: 64, scale: 0.78, speed: 12 },
    ],
    groundOffset: 0,
    score: 0,
    flashAlpha: 0,
    lastGapY: PLAY_H * 0.48,
  });

  const syncHudDom = useCallback((curScore: number) => {
    if (scoreSpanRef.current) {
      scoreSpanRef.current.textContent = String(curScore);
    }
    if (bestSpanRef.current) {
      bestSpanRef.current.textContent = String(Math.max(bestRef.current, curScore));
    }
  }, []);

  useEffect(() => {
    setLocalBest((prev) => {
      const next = Math.max(prev, bestScore);
      bestRef.current = next;
      if (bestSpanRef.current) {
        bestSpanRef.current.textContent = String(Math.max(next, stateRef.current.score));
      }
      return next;
    });
  }, [bestScore]);

  const setSyncedPhase = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const resetWorld = useCallback(() => {
    stateRef.current.birdY = PLAY_H * 0.46;
    stateRef.current.birdVy = 0;
    stateRef.current.birdAngle = 0;
    stateRef.current.wingTimer = 0;
    stateRef.current.pipes = [];
    stateRef.current.groundOffset = 0;
    stateRef.current.score = 0;
    stateRef.current.flashAlpha = 0;
    stateRef.current.lastGapY = PLAY_H * 0.48;
    setScore(0);
    syncHudDom(0);
    savedThisRunRef.current = false;
    setSavedThisRun(false);
  }, [syncHudDom]);

  const handleSaveCurrent = useCallback(() => {
    const val = stateRef.current.score;
    if (val <= 0 || savedThisRunRef.current) return;
    savedThisRunRef.current = true;
    const nextStats = updateFlappyBest(val);
    setLocalBest(nextStats.flappyBest);
    bestRef.current = nextStats.flappyBest;
    syncHudDom(val);
    onStatsUpdated(nextStats);
    void onSaveRecord?.({ gameId: 'flappy', score: val });
    setSavedThisRun(true);
    playGameSfx('score');
  }, [onSaveRecord, onStatsUpdated, syncHudDom]);

  const spawnPipe = useCallback((xPos: number) => {
    const s = stateRef.current;
    const gapH = Math.max(108, 134 - Math.floor(s.score / 5) * 3);
    const minCenter = 74 + gapH / 2;
    const maxCenter = PLAY_H - 74 - gapH / 2;
    const delta = (Math.random() - 0.5) * 170;
    const gapY = Math.max(minCenter, Math.min(maxCenter, s.lastGapY + delta));
    s.lastGapY = gapY;
    s.pipes.push({
      x: xPos,
      gapY,
      gapH,
      passed: false,
    });
  }, []);

  const handleGameOver = useCallback(() => {
    if (phaseRef.current === 'GAME_OVER') return;
    stateRef.current.flashAlpha = 0.55;
    playGameSfx('gameover');
    const finalScore = stateRef.current.score;
    const prevBest = bestRef.current;
    setScore(finalScore);
    const nextStats = updateFlappyBest(finalScore);
    setLocalBest(nextStats.flappyBest);
    bestRef.current = nextStats.flappyBest;
    syncHudDom(finalScore);
    onStatsUpdated(nextStats);
    if (finalScore > 0 && finalScore > prevBest && !savedThisRunRef.current) {
      savedThisRunRef.current = true;
      setSavedThisRun(true);
      void onSaveRecord?.({ gameId: 'flappy', score: finalScore });
    }
    setSyncedPhase('GAME_OVER');
  }, [onSaveRecord, onStatsUpdated, setSyncedPhase, syncHudDom]);

  const flap = useCallback(() => {
    const cur = phaseRef.current;
    if (cur === 'TITLE_MENU') {
      resetWorld();
      spawnPipe(LOGICAL_W + 70);
      stateRef.current.birdVy = FLAP_VEL;
      stateRef.current.wingTimer = 0.25;
      playGameSfx('flap');
      setSyncedPhase('PLAYING');
      return;
    }
    if (cur === 'PLAYING') {
      stateRef.current.birdVy = FLAP_VEL;
      stateRef.current.wingTimer = 0.24;
      playGameSfx('flap');
      return;
    }
    if (cur === 'GAME_OVER') {
      resetWorld();
      spawnPipe(LOGICAL_W + 70);
      stateRef.current.birdVy = FLAP_VEL;
      stateRef.current.wingTimer = 0.25;
      playGameSfx('flap');
      setSyncedPhase('PLAYING');
    }
  }, [resetWorld, setSyncedPhase, spawnPipe]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setScore(stateRef.current.score);
      setSyncedPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setSyncedPhase('PLAYING');
    }
  }, [setSyncedPhase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (phaseRef.current === 'PAUSED') {
          setSyncedPhase('PLAYING');
        } else {
          flap();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flap, setSyncedPhase, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Cap DPR at 1.5 for smooth 60-120fps on high-density mobile screens
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    // Pre-rendered layers & gradients (zero per-frame gradient/path allocations)
    const skyAndCityLayer = buildSkyAndCityLayer();
    const cloudSprite = buildCloudSprite();
    const grassPattern = ctx.createPattern(buildGrassTile(), 'repeat');

    const pipeGrad = ctx.createLinearGradient(0, 0, PIPE_W, 0);
    pipeGrad.addColorStop(0, '#15803d');
    pipeGrad.addColorStop(0.28, '#4ade80');
    pipeGrad.addColorStop(0.58, '#22c55e');
    pipeGrad.addColorStop(1, '#14532d');

    let rafId = 0;
    let lastTs = performance.now();

    const drawPipe = (pipe: Pipe) => {
      const topH = pipe.gapY - pipe.gapH / 2;
      const bottomY = pipe.gapY + pipe.gapH / 2;
      const bottomH = PLAY_H - bottomY;

      ctx.save();
      ctx.translate(pipe.x, 0);
      ctx.fillStyle = pipeGrad;
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;

      if (topH > 0) {
        ctx.fillRect(2, 0, PIPE_W - 4, topH);
        ctx.strokeRect(2, 0, PIPE_W - 4, topH);
        ctx.fillRect(-3, topH - 22, PIPE_W + 6, 22);
        ctx.strokeRect(-3, topH - 22, PIPE_W + 6, 22);
      }

      if (bottomH > 0) {
        ctx.fillRect(2, bottomY, PIPE_W - 4, bottomH);
        ctx.strokeRect(2, bottomY, PIPE_W - 4, bottomH);
        ctx.fillRect(-3, bottomY, PIPE_W + 6, 22);
        ctx.strokeRect(-3, bottomY, PIPE_W + 6, 22);
      }

      ctx.restore();
    };

    const drawBird = (y: number, angle: number, wingTimer: number, isTitle: boolean, t: number) => {
      ctx.save();
      const bobY = isTitle ? y + Math.sin(t * 0.005) * 7 : y;
      ctx.translate(BIRD_X, bobY);
      ctx.rotate(angle);

      // Body
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Belly highlight
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(2, 4, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wing
      const wingTilt = wingTimer > 0 ? Math.sin(wingTimer * 38) * 0.55 : isTitle ? Math.sin(t * 0.014) * 0.25 : 0.12;
      ctx.save();
      ctx.translate(-4, 1);
      ctx.rotate(wingTilt);
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 5.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(7, -4, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(8.6, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(12, -1);
      ctx.lineTo(23, 2);
      ctx.lineTo(12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const curPhase = phaseRef.current;

      // Update clouds gently in title & play
      if (curPhase === 'PLAYING' || curPhase === 'TITLE_MENU') {
        for (let i = 0; i < s.clouds.length; i++) {
          const c = s.clouds[i];
          c.x -= c.speed * dt;
          if (c.x < -70) c.x = LOGICAL_W + 50;
        }
      }

      if (curPhase === 'PLAYING') {
        const pipeSpeed = BASE_PIPE_SPEED + Math.min(68, s.score * 1.8);
        s.groundOffset = (s.groundOffset + pipeSpeed * dt) % 24;
        s.birdVy += GRAVITY * dt;
        s.birdY += s.birdVy * dt;
        s.wingTimer = Math.max(0, s.wingTimer - dt);

        const targetAngle = Math.max(-0.48, Math.min(1.25, s.birdVy / 420));
        s.birdAngle += (targetAngle - s.birdAngle) * Math.min(1, dt * 12);

        // Spawn next pipe
        const lastPipe = s.pipes[s.pipes.length - 1];
        if (!lastPipe || LOGICAL_W - lastPipe.x >= PIPE_SPAWN_DIST) {
          spawnPipe(LOGICAL_W + 24);
        }

        // Move pipes & collisions
        for (let i = 0; i < s.pipes.length; i++) {
          const pipe = s.pipes[i];
          pipe.x -= pipeSpeed * dt;

          if (!pipe.passed && pipe.x + PIPE_W < BIRD_X) {
            pipe.passed = true;
            s.score += 1;
            // Direct DOM update avoids React re-render hiccup mid-flight
            syncHudDom(s.score);
            playGameSfx('score');
          }

          // Forgiving circle-rect hitbox
          const hitX = BIRD_X + BIRD_R - 3 > pipe.x && BIRD_X - BIRD_R + 3 < pipe.x + PIPE_W;
          if (hitX) {
            const topEdge = pipe.gapY - pipe.gapH / 2;
            const bottomEdge = pipe.gapY + pipe.gapH / 2;
            if (s.birdY - BIRD_R + 3 < topEdge || s.birdY + BIRD_R - 3 > bottomEdge) {
              handleGameOver();
              break;
            }
          }
        }

        // Remove off-screen pipes in place without allocating a new array
        while (s.pipes.length > 0 && s.pipes[0].x + PIPE_W <= -20) {
          s.pipes.shift();
        }

        if (phaseRef.current === 'PLAYING') {
          if (s.birdY - BIRD_R < 0) {
            s.birdY = BIRD_R;
            s.birdVy = 0;
          }
          if (s.birdY + BIRD_R >= PLAY_H) {
            s.birdY = PLAY_H - BIRD_R;
            handleGameOver();
          }
        }
      } else if (curPhase === 'TITLE_MENU') {
        s.groundOffset = (s.groundOffset + BASE_PIPE_SPEED * 0.45 * dt) % 24;
      }

      if (s.flashAlpha > 0) {
        s.flashAlpha = Math.max(0, s.flashAlpha - dt * 2.5);
      }

      // Render using cached offscreen layers
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sky + distant city silhouette (single blit)
      ctx.drawImage(skyAndCityLayer, 0, 0, LOGICAL_W, PLAY_H);

      // Cached cloud sprites
      for (let i = 0; i < s.clouds.length; i++) {
        const c = s.clouds[i];
        ctx.drawImage(cloudSprite, c.x - 20 * c.scale, c.y - 30 * c.scale, 88 * c.scale, 56 * c.scale);
      }

      // Pipes
      for (let i = 0; i < s.pipes.length; i++) {
        drawPipe(s.pipes[i]);
      }

      // Ground
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, PLAY_H + 14, LOGICAL_W, GROUND_H - 14);
      if (grassPattern) {
        ctx.save();
        ctx.translate(-s.groundOffset, PLAY_H);
        ctx.fillStyle = grassPattern;
        ctx.fillRect(s.groundOffset, 0, LOGICAL_W, 14);
        ctx.restore();
      } else {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(0, PLAY_H, LOGICAL_W, 14);
      }
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, PLAY_H);
      ctx.lineTo(LOGICAL_W, PLAY_H);
      ctx.stroke();

      drawBird(s.birdY, s.birdAngle, s.wingTimer, curPhase === 'TITLE_MENU', now);

      if (s.flashAlpha > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${s.flashAlpha})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [handleGameOver, spawnPipe, syncHudDom]);

  const hudBlock = (
    <div
      className={
        isCompactLandscape
          ? 'kadr-subsurface flex w-full flex-col gap-2.5 rounded-xl border p-3'
          : 'flex w-full max-w-[360px] items-center justify-between px-1'
      }
    >
      <div className={isCompactLandscape ? 'flex flex-col gap-1.5' : 'flex items-baseline gap-3'}>
        <div className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
          Счёт:{' '}
          <span ref={scoreSpanRef} className="font-mono text-base font-bold tabular-nums">
            0
          </span>
        </div>
        <span className="kadr-muted-text text-xs tabular-nums">
          Рекорд:{' '}
          <strong ref={bestSpanRef} className="font-mono">
            {localBest}
          </strong>
        </span>
      </div>

      {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <button
          type="button"
          onClick={togglePause}
          className={`kadr-control inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold ${
            isCompactLandscape ? 'w-full' : ''
          }`}
        >
          {phase === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          {phase === 'PAUSED' ? 'Дальше' : 'Пауза'}
        </button>
      )}
    </div>
  );

  return (
    <div
      className={
        isCompactLandscape
          ? 'mx-auto flex h-[calc(100dvh-5rem)] min-h-[240px] max-w-[680px] items-stretch justify-center gap-4'
          : 'flex flex-col items-center gap-3'
      }
    >
      {!isCompactLandscape && hudBlock}

      {/* Interactive Game Canvas */}
      <div
        className={
          isCompactLandscape
            ? 'relative aspect-[3/4] h-full max-h-[440px] w-auto shrink-0 overflow-hidden rounded-xl border border-[#CBD5E1] shadow-md dark:border-slate-700'
            : 'relative w-full max-w-[360px] overflow-hidden rounded-xl border border-[#CBD5E1] shadow-md dark:border-slate-700'
        }
      >
        <canvas
          ref={canvasRef}
          data-no-feedback
          onPointerDown={(e) => {
            e.preventDefault();
            if (phase === 'PAUSED') {
              setSyncedPhase('PLAYING');
            } else if (phase !== 'GAME_OVER') {
              flap();
            }
          }}
          className={
            isCompactLandscape
              ? 'block h-full w-full cursor-pointer touch-none select-none'
              : 'block aspect-[3/4] w-full cursor-pointer touch-none select-none'
          }
        />

        {phase === 'TITLE_MENU' && (
          <div
            data-no-feedback
            onPointerDown={(e) => {
              e.preventDefault();
              flap();
            }}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-between py-10 text-center select-none"
          >
            <div className="rounded-xl bg-slate-900/70 px-5 py-3 text-white backdrop-blur-xs">
              <h3 className="text-lg font-bold tracking-tight">Флеппи Бёрдс</h3>
              <p className="mt-1 text-xs text-slate-200">
                Нажимайте на экран или Пробел, чтобы взлетать
              </p>
            </div>
            <span className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-lg">
              Коснитесь для старта
            </span>
          </div>
        )}

        {phase === 'PAUSED' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/60 p-4 text-center text-white backdrop-blur-xs">
            <h3 className="text-xl font-bold">Пауза</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSyncedPhase('PLAYING')}
                className="kadr-btn-primary inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-sm font-semibold"
              >
                <Play className="h-4 w-4" />
                Продолжить
              </button>
              <button
                type="button"
                onClick={() => {
                  resetWorld();
                  setSyncedPhase('TITLE_MENU');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" />
                Заново
              </button>
            </div>
            {score > 0 && onSaveRecord && (
              <button
                type="button"
                onClick={handleSaveCurrent}
                disabled={savedThisRun}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-4 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
              >
                {savedThisRun ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                {savedThisRun ? 'Рекорд сохранён' : 'Сохранить рекорд'}
              </button>
            )}
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/65 p-5 text-center text-white backdrop-blur-xs">
            <div className="w-full max-w-[240px] rounded-xl border border-white/15 bg-slate-900/90 p-4 shadow-xl">
              <p className="text-xs font-medium text-slate-300">Игра окончена</p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums">{score}</p>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                Лучший результат: <strong className="text-amber-400">{localBest}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {score > 0 && onSaveRecord && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  disabled={savedThisRun}
                  className="inline-flex h-11 items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/20 px-4 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
                >
                  {savedThisRun ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  {savedThisRun ? 'Сохранено' : 'Сохранить'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetWorld();
                  spawnPipe(LOGICAL_W + 70);
                  stateRef.current.birdVy = FLAP_VEL;
                  playGameSfx('flap');
                  setSyncedPhase('PLAYING');
                }}
                className="kadr-btn-primary inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-semibold shadow-lg"
              >
                <RotateCcw className="h-4 w-4" />
                Играть снова
              </button>
            </div>
          </div>
        )}
      </div>

      {isCompactLandscape ? (
        <div className="flex w-[190px] shrink-0 flex-col justify-between gap-2 py-0.5 sm:w-[220px]">
          {hudBlock}
          {phase !== 'GAME_OVER' && phase !== 'PAUSED' && (
            <button
              type="button"
              data-no-feedback
              onPointerDown={(e) => {
                e.preventDefault();
                flap();
              }}
              className="kadr-btn-primary flex h-12 w-full touch-manipulation select-none items-center justify-center rounded-xl text-sm font-semibold shadow-sm active:scale-95"
            >
              Взлёт
            </button>
          )}
          <p className="kadr-muted-text text-[11px] leading-snug">
            Касание экрана, Пробел или ↑ · Пауза: P
          </p>
        </div>
      ) : (
        <p className="kadr-muted-text text-center text-xs">
          Управление: касание экрана, клик мыши, Пробел или ↑ · Пауза: P
        </p>
      )}
    </div>
  );
}

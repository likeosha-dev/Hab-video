import { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Crosshair, Pause, Play, RotateCcw } from 'lucide-react';
import { useLandscapeMode } from '../../hooks/useLandscapeMode';
import {
  playGameSfx,
  updateDoodleBest,
  type MiniGameStats,
  type SaveGameRecordInput,
} from './gameScores';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type PlatformKind = 'normal' | 'moving' | 'breakable';
type EnemyKind = 'monster' | 'chomper' | 'ufo';

interface DoodleJumpGameProps {
  bestScore: number;
  onStatsUpdated: (next: MiniGameStats) => void;
  onSaveRecord?: (input: SaveGameRecordInput) => Promise<void> | void;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  vx: number;
  hasSpring: boolean;
  broken: boolean;
  breakTimer: number;
}

interface Enemy {
  x: number;
  y: number;
  baseY: number;
  w: number;
  h: number;
  vx: number;
  kind: EnemyKind;
  phaseOffset: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

const LOGICAL_W = 360;
const LOGICAL_H = 480;
const PLAYER_W = 34;
const PLAYER_H = 38;
const GRAVITY = 1020;
const JUMP_VEL = -560;
const SPRING_VEL = -860;
const STOMP_VEL = -600;
const MOVE_SPEED = 290;
const BULLET_SPEED = 690;
const SHOOT_COOLDOWN_MS = 160;
const GRID_SIZE = 24;
const PLAT_W = 64;
const PLAT_H = 12;
// Max theoretical jump apex = 560^2 / (2 * 1020) ~= 153.7 px; keep guaranteed solid gaps <= 112 px.
const MAX_GUARANTEED_GAP = 112;

function buildGridTile(isDark: boolean): HTMLCanvasElement {
  const tile = document.createElement('canvas');
  tile.width = GRID_SIZE;
  tile.height = GRID_SIZE;
  const tctx = tile.getContext('2d');
  if (tctx) {
    tctx.fillStyle = isDark ? '#0b1324' : '#fbfaf3';
    tctx.fillRect(0, 0, GRID_SIZE, GRID_SIZE);
    tctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(14, 116, 144, 0.11)';
    tctx.lineWidth = 1;
    tctx.beginPath();
    tctx.moveTo(0.5, 0);
    tctx.lineTo(0.5, GRID_SIZE);
    tctx.moveTo(0, 0.5);
    tctx.lineTo(GRID_SIZE, 0.5);
    tctx.stroke();
  }
  return tile;
}

export function DoodleJumpGame({ bestScore, onStatsUpdated, onSaveRecord }: DoodleJumpGameProps) {
  const { isCompactLandscape } = useLandscapeMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scoreSpanRef = useRef<HTMLSpanElement | null>(null);
  const bestSpanRef = useRef<HTMLElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [finalScore, setFinalScore] = useState(0);
  const [localBest, setLocalBest] = useState(bestScore);
  const [savedThisRun, setSavedThisRun] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const bestRef = useRef<number>(bestScore);
  bestRef.current = localBest;
  const savedThisRunRef = useRef<boolean>(false);

  useEffect(() => {
    setLocalBest((prev) => {
      const next = Math.max(prev, bestScore);
      bestRef.current = next;
      if (bestSpanRef.current) {
        bestSpanRef.current.textContent = String(Math.max(next, worldRef.current.score));
      }
      return next;
    });
  }, [bestScore]);

  const isDarkRef = useRef<boolean>(
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const touchSteerRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    movedDist: number;
  }>({ active: false, startX: 0, startY: 0, lastX: 0, movedDist: 0 });
  const lastShotAtRef = useRef<number>(0);

  const worldRef = useRef<{
    playerX: number;
    playerY: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    shootAnim: number;
    cameraY: number;
    bonusScore: number;
    score: number;
    highestSolidY: number;
    lastEnemySpawnCamY: number;
    platforms: Platform[];
    enemies: Enemy[];
    bullets: Bullet[];
    particles: PopParticle[];
  }>({
    playerX: LOGICAL_W / 2 - PLAYER_W / 2,
    playerY: LOGICAL_H - 96,
    vx: 0,
    vy: JUMP_VEL,
    facing: 1,
    shootAnim: 0,
    cameraY: 0,
    bonusScore: 0,
    score: 0,
    highestSolidY: LOGICAL_H - 42,
    lastEnemySpawnCamY: 0,
    platforms: [],
    enemies: [],
    bullets: [],
    particles: [],
  });

  useEffect(() => {
    setLocalBest((prev) => Math.max(prev, bestScore));
  }, [bestScore]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const checkDark = () => {
      isDarkRef.current = document.documentElement.classList.contains('dark');
    };
    checkDark();
    const obs = new MutationObserver(checkDark);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const syncHudDom = useCallback((curScore: number) => {
    if (scoreSpanRef.current) {
      scoreSpanRef.current.textContent = String(curScore);
    }
    if (bestSpanRef.current) {
      bestSpanRef.current.textContent = String(Math.max(bestRef.current, curScore));
    }
  }, []);

  const setSyncedPhase = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const maybeSpawnEnemy = useCallback((yPos: number, solidCenterX: number, scoreHint: number) => {
    const w = worldRef.current;
    if (scoreHint < 90) return;
    if (w.enemies.length >= 3) return;
    if (w.lastEnemySpawnCamY - yPos < 250) return;

    const chance = Math.min(0.32, 0.14 + scoreHint * 0.00012);
    if (Math.random() > chance) return;

    const roll = Math.random();
    const kind: EnemyKind = roll < 0.42 ? 'monster' : roll < 0.76 ? 'chomper' : 'ufo';
    const ew = kind === 'ufo' ? 46 : 36;
    const eh = kind === 'ufo' ? 28 : 32;

    // Keep stationary chompers offset from the guaranteed solid landing pad so pathing stays fair
    let ex = 16 + Math.random() * (LOGICAL_W - ew - 32);
    if (kind === 'chomper' && Math.abs(ex + ew / 2 - solidCenterX) < 74) {
      ex = solidCenterX > LOGICAL_W / 2 ? 16 + Math.random() * 90 : LOGICAL_W - ew - 16 - Math.random() * 90;
    }

    const speed =
      kind === 'ufo'
        ? (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 44)
        : kind === 'monster'
          ? (Math.random() < 0.5 ? -1 : 1) * (46 + Math.random() * 36)
          : 0;

    w.lastEnemySpawnCamY = yPos;
    const enemyY = yPos - (kind === 'chomper' ? 26 : 38);
    w.enemies.push({
      x: ex,
      y: enemyY,
      baseY: enemyY,
      w: ew,
      h: eh,
      vx: speed,
      kind,
      phaseOffset: Math.random() * Math.PI * 2,
    });
  }, []);

  const spawnNextBand = useCallback(
    (allowHazards: boolean) => {
      const w = worldRef.current;
      const progress = allowHazards ? Math.min(1, w.score / 2400) : 0;
      const minStep = 48 + progress * 24; // 48 -> 72
      const maxStep = Math.min(MAX_GUARANTEED_GAP, minStep + 26 + progress * 14); // 74 -> 112 (always < 153.7 apex)
      const step = minStep + Math.random() * (maxStep - minStep);
      const nextY = w.highestSolidY - step;

      // Guaranteed reachable SOLID platform ('normal' or 'moving')
      const solidX = 10 + Math.random() * (LOGICAL_W - PLAT_W - 20);
      const movingChance = allowHazards ? Math.min(0.42, 0.08 + progress * 0.34) : 0;
      const solidKind: PlatformKind = Math.random() < movingChance ? 'moving' : 'normal';
      const vx =
        solidKind === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (54 + Math.random() * 52) : 0;
      const springChance = solidKind === 'normal' ? 0.11 : 0.05;

      w.platforms.push({
        x: solidX,
        y: nextY,
        w: PLAT_W,
        h: PLAT_H,
        kind: solidKind,
        vx,
        hasSpring: Math.random() < springChance,
        broken: false,
        breakTimer: 0,
      });

      const solidCenterX = solidX + PLAT_W / 2;

      // Breakable platforms ONLY spawn as side decoys off the main path (never replacing solid steps!)
      if (allowHazards) {
        const breakChance = Math.min(0.34, 0.12 + progress * 0.22);
        if (Math.random() < breakChance) {
          const offset = (Math.random() < 0.5 ? -1 : 1) * (88 + Math.random() * 90);
          const decX = Math.max(
            10,
            Math.min(LOGICAL_W - PLAT_W - 10, solidX + offset),
          );
          if (Math.abs(decX - solidX) >= 72) {
            const decY = nextY + step * (0.28 + Math.random() * 0.42);
            w.platforms.push({
              x: decX,
              y: decY,
              w: PLAT_W,
              h: PLAT_H,
              kind: 'breakable',
              vx: 0,
              hasSpring: false,
              broken: false,
              breakTimer: 0,
            });
          }
        }

        maybeSpawnEnemy(nextY, solidCenterX, w.score);
      } else if (Math.random() < 0.28) {
        // Gentle extra helper platform at the very start
        const helperX = solidCenterX > LOGICAL_W / 2 ? 14 + Math.random() * 95 : LOGICAL_W - PLAT_W - 14 - Math.random() * 95;
        w.platforms.push({
          x: helperX,
          y: nextY + step * 0.45,
          w: PLAT_W,
          h: PLAT_H,
          kind: 'normal',
          vx: 0,
          hasSpring: false,
          broken: false,
          breakTimer: 0,
        });
      }

      w.highestSolidY = nextY;
    },
    [maybeSpawnEnemy],
  );

  const initWorld = useCallback(() => {
    const w = worldRef.current;
    w.playerX = LOGICAL_W / 2 - PLAYER_W / 2;
    w.playerY = LOGICAL_H - 86;
    w.vx = 0;
    w.vy = JUMP_VEL;
    w.facing = 1;
    w.shootAnim = 0;
    w.cameraY = 0;
    w.bonusScore = 0;
    w.score = 0;
    w.highestSolidY = LOGICAL_H - 42;
    w.lastEnemySpawnCamY = 0;
    w.platforms = [
      {
        x: LOGICAL_W / 2 - 42,
        y: LOGICAL_H - 42,
        w: 84,
        h: PLAT_H,
        kind: 'normal',
        vx: 0,
        hasSpring: false,
        broken: false,
        breakTimer: 0,
      },
    ];
    w.enemies = [];
    w.bullets = [];
    w.particles = [];

    while (w.highestSolidY > -140) {
      spawnNextBand(w.highestSolidY < LOGICAL_H - 220);
    }

    setFinalScore(0);
    syncHudDom(0);
  }, [spawnNextBand, syncHudDom]);

  useEffect(() => {
    initWorld();
  }, [initWorld]);

  const fireShot = useCallback((aimCanvasX?: number, aimCanvasY?: number) => {
    if (phaseRef.current !== 'PLAYING') return;
    const now = performance.now();
    if (now - lastShotAtRef.current < SHOOT_COOLDOWN_MS) return;
    lastShotAtRef.current = now;

    const w = worldRef.current;
    const originX = w.playerX + PLAYER_W / 2;
    const originScreenY = w.playerY - w.cameraY + 6;

    let vx = 0;
    let vy = -BULLET_SPEED;

    if (typeof aimCanvasX === 'number' && typeof aimCanvasY === 'number') {
      const dx = aimCanvasX - originX;
      // Ensure shots always travel predominantly upward just like classic Doodle Jump
      const rawDy = aimCanvasY - originScreenY;
      const dy = Math.min(-60, rawDy);
      const len = Math.hypot(dx, dy) || 1;
      // Clamp horizontal spread to +/- 55 deg so sideways taps still shoot upward
      const maxRatio = 0.72;
      const clampedNx = Math.max(-maxRatio, Math.min(maxRatio, dx / len));
      const ny = -Math.sqrt(Math.max(0.01, 1 - clampedNx * clampedNx));
      vx = clampedNx * BULLET_SPEED;
      vy = ny * BULLET_SPEED;
    }

    w.shootAnim = 0.18;
    w.bullets.push({
      x: originX,
      y: w.playerY + 4,
      vx,
      vy,
    });
    playGameSfx('shoot');
  }, []);

  const startGame = useCallback(() => {
    initWorld();
    savedThisRunRef.current = false;
    setSavedThisRun(false);
    playGameSfx('bounce');
    setSyncedPhase('PLAYING');
  }, [initWorld, setSyncedPhase]);

  const handleSaveCurrent = useCallback(() => {
    const val = worldRef.current.score;
    if (val <= 0 || savedThisRunRef.current) return;
    savedThisRunRef.current = true;
    const nextStats = updateDoodleBest(val);
    setLocalBest(nextStats.doodleBest);
    bestRef.current = nextStats.doodleBest;
    syncHudDom(val);
    onStatsUpdated(nextStats);
    void onSaveRecord?.({ gameId: 'doodle', score: val });
    setSavedThisRun(true);
    playGameSfx('score');
  }, [onSaveRecord, onStatsUpdated, syncHudDom]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setFinalScore(worldRef.current.score);
      setSyncedPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setSyncedPhase('PLAYING');
    }
  }, [setSyncedPhase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (phaseRef.current === 'TITLE_MENU' || phaseRef.current === 'GAME_OVER') {
          if (e.code === 'Space') startGame();
        } else if (phaseRef.current === 'PLAYING') {
          fireShot();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fireShot, startGame, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Cap DPR at 1.5 for smooth 60-120fps on high-res mobile screens
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    // Pre-build offscreen tiled grid patterns (avoids stroking 35+ lines per frame)
    const lightPattern = ctx.createPattern(buildGridTile(false), 'repeat');
    const darkPattern = ctx.createPattern(buildGridTile(true), 'repeat');

    let rafId = 0;
    let lastTs = performance.now();

    const finishGame = () => {
      if (phaseRef.current === 'GAME_OVER') return;
      playGameSfx('gameover');
      const finalVal = worldRef.current.score;
      const prevBest = bestRef.current;
      setFinalScore(finalVal);
      const nextStats = updateDoodleBest(finalVal);
      setLocalBest(nextStats.doodleBest);
      bestRef.current = nextStats.doodleBest;
      syncHudDom(finalVal);
      onStatsUpdated(nextStats);
      if (finalVal > 0 && finalVal > prevBest && !savedThisRunRef.current) {
        savedThisRunRef.current = true;
        setSavedThisRun(true);
        void onSaveRecord?.({ gameId: 'doodle', score: finalVal });
      }
      setSyncedPhase('GAME_OVER');
    };

    const spawnEnemyPop = (ex: number, ey: number, ew: number, eh: number, color: string) => {
      const w = worldRef.current;
      const cx = ex + ew / 2;
      const cy = ey + eh / 2;
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const spd = 70 + Math.random() * 140;
        w.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 4 + Math.random() * 4,
          color: i % 3 === 0 ? '#fde047' : color,
          life: 1,
        });
      }
    };

    const drawEnemy = (e: Enemy, sy: number, nowSec: number) => {
      const cx = e.x + e.w / 2;
      const cy = sy + e.h / 2;

      if (e.kind === 'monster') {
        // Winged purple/magenta monster
        const wingFlap = Math.sin(nowSec * 16 + e.phaseOffset) * 5;
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#581c87';
        ctx.lineWidth = 1.6;
        // Left & right wings
        ctx.beginPath();
        ctx.ellipse(e.x + 2, cy + wingFlap * 0.4, 8, 5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(e.x + e.w - 2, cy + wingFlap * 0.4, 8, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Body
        ctx.fillStyle = '#9333ea';
        ctx.beginPath();
        ctx.roundRect(e.x + 3, sy + 2, e.w - 6, e.h - 4, 10);
        ctx.fill();
        ctx.stroke();

        // Eyes & angry brow
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 5, cy - 3, 4.2, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy - 3, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx - 4.5, cy - 2.5, 2, 0, Math.PI * 2);
        ctx.arc(cx + 4.5, cy - 2.5, 2, 0, Math.PI * 2);
        ctx.fill();

        // Little teeth
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 6, cy + 5, 4, 4);
        ctx.fillRect(cx + 2, cy + 5, 4, 4);
      } else if (e.kind === 'chomper') {
        // Red/orange spiky bug
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(e.x + 2, sy + 4, e.w - 4, e.h - 6, 9);
        ctx.fill();
        ctx.stroke();

        // Horns
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(e.x + 7, sy + 5);
        ctx.lineTo(e.x + 11, sy - 2);
        ctx.lineTo(e.x + 15, sy + 5);
        ctx.moveTo(e.x + e.w - 15, sy + 5);
        ctx.lineTo(e.x + e.w - 11, sy - 2);
        ctx.lineTo(e.x + e.w - 7, sy + 5);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx - 6, cy - 1, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + 6, cy - 1, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx - 6, cy - 1, 1.5, 0, Math.PI * 2);
        ctx.arc(cx + 6, cy - 1, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic Alien UFO saucer
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 11, Math.PI, 0);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#064e3b';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 3, e.w / 2 - 2, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Blinking rim lights
        const pulse = Math.floor(nowSec * 6) % 3;
        for (let i = -1; i <= 1; i++) {
          ctx.fillStyle = i + 1 === pulse ? '#fde047' : '#d1fae5';
          ctx.beginPath();
          ctx.arc(cx + i * 11, cy + 3, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const drawJumper = (
      x: number,
      screenY: number,
      facing: 1 | -1,
      vy: number,
      shootAnim: number,
    ) => {
      ctx.save();
      ctx.translate(x + PLAYER_W / 2, screenY + PLAYER_H / 2);

      const isShooting = shootAnim > 0;
      if (!isShooting && facing === -1) {
        ctx.scale(-1, 1);
      }

      // Legs
      const legY = vy < 0 ? 15 : 18;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, 10);
      ctx.lineTo(-7, legY);
      ctx.moveTo(0, 10);
      ctx.lineTo(0, legY);
      ctx.moveTo(7, 10);
      ctx.lineTo(7, legY);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#84cc16';
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 25, 11);
      ctx.fill();
      ctx.stroke();

      // Stripes
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(-11, 2, 22, 4);
      ctx.fillRect(-10, 7, 20, 3);

      if (isShooting) {
        // Cannon snout pointed straight up!
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-4.5, -24, 9, 13, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-5, -6, 2.2, 0, Math.PI * 2);
        ctx.arc(5, -6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Normal side snout
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(8, -7, 11, 7, 3.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(3, -6, 2.2, 0, Math.PI * 2);
        ctx.arc(10, -6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.03, Math.max(0.001, (now - lastTs) / 1000));
      const nowSec = now * 0.001;
      lastTs = now;
      const w = worldRef.current;
      const curPhase = phaseRef.current;

      if (curPhase === 'PLAYING') {
        w.shootAnim = Math.max(0, w.shootAnim - dt);

        const dir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        if (dir !== 0) {
          w.vx += (dir * MOVE_SPEED - w.vx) * Math.min(1, dt * 16);
          w.facing = dir > 0 ? 1 : -1;
        } else if (!touchSteerRef.current.active) {
          w.vx *= Math.pow(0.001, dt);
        }

        const prevBottom = w.playerY + PLAYER_H;
        w.playerX += w.vx * dt;
        w.vy += GRAVITY * dt;
        w.playerY += w.vy * dt;

        if (w.playerX + PLAYER_W < 0) w.playerX = LOGICAL_W;
        else if (w.playerX > LOGICAL_W) w.playerX = -PLAYER_W;

        // Update bullets & enemy collisions
        for (let bi = w.bullets.length - 1; bi >= 0; bi--) {
          const b = w.bullets[bi];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.y - w.cameraY < -20 || b.x < -20 || b.x > LOGICAL_W + 20) {
            w.bullets.splice(bi, 1);
            continue;
          }

          let hit = false;
          for (let ei = w.enemies.length - 1; ei >= 0; ei--) {
            const e = w.enemies[ei];
            if (b.x >= e.x - 5 && b.x <= e.x + e.w + 5 && b.y >= e.y - 5 && b.y <= e.y + e.h + 5) {
              const burstColor =
                e.kind === 'monster' ? '#a855f7' : e.kind === 'chomper' ? '#ef4444' : '#10b981';
              spawnEnemyPop(e.x, e.y, e.w, e.h, burstColor);
              w.enemies.splice(ei, 1);
              w.bonusScore += 35;
              const nextScore = Math.round(Math.max(0, -w.cameraY) / 4) + w.bonusScore;
              if (nextScore > w.score) {
                w.score = nextScore;
                syncHudDom(nextScore);
              }
              playGameSfx('hit_enemy');
              hit = true;
              break;
            }
          }
          if (hit) w.bullets.splice(bi, 1);
        }

        // Update platforms
        for (const p of w.platforms) {
          if (p.kind === 'moving') {
            p.x += p.vx * dt;
            if (p.x <= 6) {
              p.x = 6;
              p.vx = Math.abs(p.vx);
            } else if (p.x + p.w >= LOGICAL_W - 6) {
              p.x = LOGICAL_W - 6 - p.w;
              p.vx = -Math.abs(p.vx);
            }
          }
          if (p.broken) {
            p.breakTimer += dt;
            p.y += 220 * dt;
          }
        }

        // Update enemies & check player-enemy collision
        for (let ei = w.enemies.length - 1; ei >= 0; ei--) {
          const e = w.enemies[ei];
          if (e.vx !== 0) {
            e.x += e.vx * dt;
            if (e.x <= 8) {
              e.x = 8;
              e.vx = Math.abs(e.vx);
            } else if (e.x + e.w >= LOGICAL_W - 8) {
              e.x = LOGICAL_W - 8 - e.w;
              e.vx = -Math.abs(e.vx);
            }
          }
          if (e.kind === 'ufo') {
            e.y = e.baseY + Math.sin(nowSec * 3.5 + e.phaseOffset) * 7;
          }

          // Forgiving AABB check against player
          const px1 = w.playerX + 6;
          const px2 = w.playerX + PLAYER_W - 6;
          const py1 = w.playerY + 6;
          const py2 = w.playerY + PLAYER_H - 3;

          if (px2 > e.x + 3 && px1 < e.x + e.w - 3 && py2 > e.y + 3 && py1 < e.y + e.h - 3) {
            // Stomp from above kills the enemy and bounces player up!
            if (w.vy > 0 && prevBottom <= e.y + e.h * 0.55) {
              const burstColor =
                e.kind === 'monster' ? '#a855f7' : e.kind === 'chomper' ? '#ef4444' : '#10b981';
              spawnEnemyPop(e.x, e.y, e.w, e.h, burstColor);
              w.enemies.splice(ei, 1);
              w.vy = STOMP_VEL;
              w.bonusScore += 50;
              const nextScore = Math.round(Math.max(0, -w.cameraY) / 4) + w.bonusScore;
              if (nextScore > w.score) {
                w.score = nextScore;
                syncHudDom(nextScore);
              }
              playGameSfx('hit_enemy');
            } else {
              finishGame();
              break;
            }
          }
        }

        // Platform landing (only while falling)
        if (w.vy > 0 && phaseRef.current === 'PLAYING') {
          const curBottom = w.playerY + PLAYER_H;
          const footLeft = w.playerX + 7;
          const footRight = w.playerX + PLAYER_W - 7;

          for (const p of w.platforms) {
            if (p.broken) continue;
            if (footRight >= p.x && footLeft <= p.x + p.w) {
              if (prevBottom <= p.y + 8 && curBottom >= p.y) {
                if (p.kind === 'breakable') {
                  p.broken = true;
                  playGameSfx('move');
                } else {
                  w.playerY = p.y - PLAYER_H;
                  if (p.hasSpring) {
                    w.vy = SPRING_VEL;
                    playGameSfx('spring');
                  } else {
                    w.vy = JUMP_VEL;
                    playGameSfx('bounce');
                  }
                  break;
                }
              }
            }
          }
        }

        // Scroll camera upward
        const targetCam = w.playerY - LOGICAL_H * 0.42;
        if (targetCam < w.cameraY) {
          w.cameraY = targetCam;
          const nextScore = Math.round(Math.max(0, -w.cameraY) / 4) + w.bonusScore;
          if (nextScore > w.score) {
            w.score = nextScore;
            syncHudDom(nextScore);
          }
        }

        // Cleanup below screen
        w.platforms = w.platforms.filter((p) => p.y - w.cameraY < LOGICAL_H + 50);
        w.enemies = w.enemies.filter((e) => e.y - w.cameraY < LOGICAL_H + 60);

        while (w.highestSolidY > w.cameraY - 140) {
          spawnNextBand(true);
        }

        if (w.playerY - w.cameraY > LOGICAL_H + 24) {
          finishGame();
        }
      } else if (curPhase === 'TITLE_MENU') {
        w.playerY = LOGICAL_H - 94 - Math.abs(Math.sin(nowSec * 4)) * 34;
      }

      // Update particles even after stomp/hit
      if (w.particles.length > 0) {
        for (const pt of w.particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 420 * dt;
          pt.life -= dt * 2.6;
        }
        w.particles = w.particles.filter((pt) => pt.life > 0);
      }

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);

      // Single pattern-blit background (zero line-by-line stroke overhead!)
      const activePat = isDarkRef.current ? darkPattern : lightPattern;
      if (activePat) {
        const offsetY = ((-w.cameraY % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;
        ctx.save();
        ctx.translate(0, offsetY);
        ctx.fillStyle = activePat;
        ctx.fillRect(0, -offsetY, LOGICAL_W, LOGICAL_H + GRID_SIZE);
        ctx.restore();
      } else {
        ctx.fillStyle = isDarkRef.current ? '#0b1324' : '#fbfaf3';
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // Platforms
      for (const p of w.platforms) {
        const sy = p.y - w.cameraY;
        if (sy < -20 || sy > LOGICAL_H + 20) continue;

        if (p.broken) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p.breakTimer * 3);
        }

        if (p.kind === 'normal') {
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = '#14532d';
        } else if (p.kind === 'moving') {
          ctx.fillStyle = '#0ea5e9';
          ctx.strokeStyle = '#0c4a6e';
        } else {
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#451a03';
        }

        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(p.x, sy, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();

        if (p.kind === 'breakable') {
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x + p.w * 0.45, sy + 1);
          ctx.lineTo(p.x + p.w * 0.52, sy + 6);
          ctx.lineTo(p.x + p.w * 0.47, sy + p.h - 1);
          ctx.stroke();
        }

        if (p.hasSpring) {
          const sx = p.x + p.w * 0.5 - 8;
          ctx.fillStyle = '#e2e8f0';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.4;
          ctx.fillRect(sx, sy - 6, 16, 6);
          ctx.strokeRect(sx, sy - 6, 16, 6);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 1, sy - 9, 18, 3);
        }

        if (p.broken) ctx.restore();
      }

      // Enemies
      for (const e of w.enemies) {
        const sy = e.y - w.cameraY;
        if (sy < -50 || sy > LOGICAL_H + 50) continue;
        drawEnemy(e, sy, nowSec);
      }

      // Bullets
      for (const b of w.bullets) {
        const sy = b.y - w.cameraY;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, sy, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Pop particles
      for (const pt of w.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        const sy = pt.y - w.cameraY;
        ctx.fillRect(pt.x - pt.size / 2, sy - pt.size / 2, pt.size, pt.size);
        ctx.restore();
      }

      drawJumper(w.playerX, w.playerY - w.cameraY, w.facing, w.vy, w.shootAnim);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onStatsUpdated, setSyncedPhase, spawnNextBand, syncHudDom]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    touchSteerRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      movedDist: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!touchSteerRef.current.active || phaseRef.current !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const scaleX = LOGICAL_W / rect.width;
    const dx = (e.clientX - touchSteerRef.current.lastX) * scaleX;
    touchSteerRef.current.movedDist += Math.hypot(
      e.clientX - touchSteerRef.current.lastX,
      e.clientY - touchSteerRef.current.startY,
    );
    touchSteerRef.current.lastX = e.clientX;
    worldRef.current.playerX += dx * 1.18;
    if (Math.abs(dx) > 0.3) {
      worldRef.current.facing = dx > 0 ? 1 : -1;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!touchSteerRef.current.active) return;
    const tapDist = Math.hypot(
      e.clientX - touchSteerRef.current.startX,
      e.clientY - touchSteerRef.current.startY,
    );
    touchSteerRef.current.active = false;

    // Quick tap/click aims & fires a shot toward where the user tapped (just like Doodle Jump!)
    if (phaseRef.current === 'PLAYING' && tapDist < 12) {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const aimX = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
          const aimY = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
          fireShot(aimX, aimY);
          return;
        }
      }
      fireShot();
    }
  };

  const hudBlock = (
    <div
      className={
        isCompactLandscape
          ? 'kadr-subsurface flex w-full flex-col gap-2 rounded-xl border p-2.5'
          : 'flex w-full max-w-[360px] items-center justify-between px-1'
      }
    >
      <div className={isCompactLandscape ? 'flex flex-col gap-1' : 'flex items-baseline gap-3'}>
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

  const canvasBox = (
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
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={() => {
          touchSteerRef.current.active = false;
        }}
        className={
          isCompactLandscape
            ? 'block h-full w-full cursor-crosshair touch-none select-none'
            : 'block aspect-[3/4] w-full cursor-crosshair touch-none select-none'
        }
      />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-between py-10 text-center">
            <div className="rounded-xl bg-slate-900/75 px-5 py-3 text-white backdrop-blur-xs">
              <h3 className="text-lg font-bold tracking-tight">Дудл Джамп</h3>
              <p className="mt-1 text-xs text-slate-200">
                Прыгайте по платформам, сбивайте монстров и тарелки выстрелами или прыжком сверху
              </p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="kadr-btn-primary inline-flex h-11 items-center gap-2 rounded-md px-6 text-sm font-semibold shadow-lg"
            >
              <Play className="h-4 w-4" />
              Начать игру
            </button>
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
                onClick={startGame}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" />
                Заново
              </button>
            </div>
            {finalScore > 0 && onSaveRecord && (
              <button
                type="button"
                onClick={handleSaveCurrent}
                disabled={savedThisRun}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/20 px-4 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-80"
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
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums">{finalScore}</p>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                Лучший результат: <strong className="text-amber-400">{localBest}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {finalScore > 0 && onSaveRecord && (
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
                onClick={startGame}
                className="kadr-btn-primary inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-semibold shadow-lg"
              >
                <RotateCcw className="h-4 w-4" />
                Играть снова
              </button>
            </div>
          </div>
        )}
      </div>
  );

  if (isCompactLandscape) {
    return (
      <div className="mx-auto flex h-[calc(100dvh-5rem)] min-h-[240px] max-w-[740px] items-stretch justify-center gap-3">
        {/* Left handheld wing: HUD + Left steer */}
        <div className="flex w-[145px] shrink-0 flex-col justify-between gap-2 py-0.5 sm:w-[175px]">
          {hudBlock}
          <button
            type="button"
            data-no-feedback
            onPointerDown={(e) => {
              e.preventDefault();
              keysRef.current.left = true;
            }}
            onPointerUp={() => {
              keysRef.current.left = false;
            }}
            onPointerLeave={() => {
              keysRef.current.left = false;
            }}
            onPointerCancel={() => {
              keysRef.current.left = false;
            }}
            className="kadr-control flex h-14 touch-manipulation items-center justify-center gap-1 rounded-xl border text-sm font-semibold active:scale-95 active:opacity-80 select-none"
          >
            <ChevronLeft className="h-5 w-5" />
            Влево
          </button>
        </div>

        {/* Center vertical playfield */}
        {canvasBox}

        {/* Right handheld wing: Fire + Tip + Right steer */}
        <div className="flex w-[145px] shrink-0 flex-col justify-between gap-2 py-0.5 sm:w-[175px]">
          <div className="space-y-2">
            <button
              type="button"
              data-no-feedback
              onPointerDown={(e) => {
                e.preventDefault();
                fireShot();
              }}
              className="kadr-btn-primary flex h-12 w-full touch-manipulation items-center justify-center gap-1.5 rounded-xl text-sm font-semibold shadow-sm active:scale-95 select-none"
            >
              <Crosshair className="h-4 w-4" />
              Огонь
            </button>
            <p className="kadr-muted-text text-[10px] leading-snug">
              ← / → или свайп · Тап по врагу / ↑ / Пробел — выстрел
            </p>
          </div>
          <button
            type="button"
            data-no-feedback
            onPointerDown={(e) => {
              e.preventDefault();
              keysRef.current.right = true;
            }}
            onPointerUp={() => {
              keysRef.current.right = false;
            }}
            onPointerLeave={() => {
              keysRef.current.right = false;
            }}
            onPointerCancel={() => {
              keysRef.current.right = false;
            }}
            className="kadr-control flex h-14 touch-manipulation items-center justify-center gap-1 rounded-xl border text-sm font-semibold active:scale-95 active:opacity-80 select-none"
          >
            Вправо
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {hudBlock}
      {canvasBox}

      {/* Mobile Touch Steering + Fire Controls */}
      <div className="grid w-full max-w-[360px] grid-cols-3 gap-2 sm:hidden">
        <button
          type="button"
          data-no-feedback
          onPointerDown={(e) => {
            e.preventDefault();
            keysRef.current.left = true;
          }}
          onPointerUp={() => {
            keysRef.current.left = false;
          }}
          onPointerLeave={() => {
            keysRef.current.left = false;
          }}
          onPointerCancel={() => {
            keysRef.current.left = false;
          }}
          className="kadr-control flex h-12 touch-manipulation items-center justify-center gap-1 rounded-xl border text-sm font-semibold active:scale-95 active:opacity-80 select-none"
        >
          <ChevronLeft className="h-5 w-5" />
          Влево
        </button>

        <button
          type="button"
          data-no-feedback
          onPointerDown={(e) => {
            e.preventDefault();
            fireShot();
          }}
          className="kadr-btn-primary flex h-12 touch-manipulation items-center justify-center gap-1.5 rounded-xl text-sm font-semibold shadow-sm active:scale-95 select-none"
        >
          <Crosshair className="h-4 w-4" />
          Огонь
        </button>

        <button
          type="button"
          data-no-feedback
          onPointerDown={(e) => {
            e.preventDefault();
            keysRef.current.right = true;
          }}
          onPointerUp={() => {
            keysRef.current.right = false;
          }}
          onPointerLeave={() => {
            keysRef.current.right = false;
          }}
          onPointerCancel={() => {
            keysRef.current.right = false;
          }}
          className="kadr-control flex h-12 touch-manipulation items-center justify-center gap-1 rounded-xl border text-sm font-semibold active:scale-95 active:opacity-80 select-none"
        >
          Вправо
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <p className="kadr-muted-text text-center text-xs">
        ← / → (или свайп) движение · Клик / тап по врагу, ↑ или Пробел — выстрел
      </p>
    </div>
  );
}

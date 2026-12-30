import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Cloud,
  CloudOff,
  Gamepad2,
  Play,
  RefreshCw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useFirebase } from '../../contexts/FirebaseContext';
import {
  deleteGameRecordFromCloud,
  pushMiniGameStatsToCloud,
  saveGameRecordToCloud,
  syncMiniGameStatsWithCloud,
  syncSavedGameRecordsWithCloud,
} from '../../lib/gameCloudSync';
import { DoodleJumpGame } from './DoodleJumpGame';
import { FlappyGame } from './FlappyGame';
import {
  addLocalSavedGameRecord,
  createSavedGameRecordEntry,
  loadMiniGameStats,
  loadSavedGameRecords,
  removeLocalSavedGameRecord,
  saveSavedGameRecords,
  type MinesweeperDifficulty,
  type MiniGameId,
  type MiniGameStats,
  type SavedGameRecord,
  type SaveGameRecordInput,
} from './gameScores';
import { MinesweeperGame } from './MinesweeperGame';
import { TetrisGame } from './TetrisGame';
import { setTetrisSpeakersMode } from './tetrisMusic';

interface MiniGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  openTetrisSpeakersSignal?: number;
}

interface GameCatalogItem {
  id: MiniGameId;
  title: string;
  subtitle: string;
  getStatLine: (stats: MiniGameStats) => string;
  illustration: ReactNode;
}

const GAME_TITLES: Record<MiniGameId, string> = {
  flappy: 'Флеппи Бёрдс',
  tetris: 'Тетрис',
  minesweeper: 'Сапёр',
  doodle: 'Дудл Джамп',
};

const MINESWEEPER_DIFF_LABELS: Record<MinesweeperDifficulty, string> = {
  easy: 'Лёгкая',
  medium: 'Средняя',
  hard: 'Сложная',
};

function formatRecordDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'flappy',
    title: 'Флеппи Бёрдс',
    subtitle: 'Пролетайте между зелёными трубами одним касанием',
    getStatLine: (s) => (s.flappyBest > 0 ? `Рекорд: ${s.flappyBest}` : 'Рекорда ещё нет'),
    illustration: (
      <svg viewBox="0 0 180 96" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="flappy-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#bae6fd" />
          </linearGradient>
        </defs>
        <rect width="180" height="96" fill="url(#flappy-sky)" />
        <rect x="0" y="80" width="180" height="16" fill="#22c55e" />
        <rect x="108" y="0" width="22" height="32" fill="#16a34a" stroke="#14532d" strokeWidth="1.5" />
        <rect x="105" y="25" width="28" height="8" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
        <rect x="108" y="60" width="22" height="20" fill="#16a34a" stroke="#14532d" strokeWidth="1.5" />
        <rect x="105" y="56" width="28" height="8" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
        <circle cx="58" cy="44" r="11" fill="#facc15" stroke="#713f12" strokeWidth="1.8" />
        <circle cx="63" cy="41" r="3.5" fill="#ffffff" />
        <circle cx="64" cy="41" r="1.5" fill="#0f172a" />
        <polygon points="68,43 77,46 68,49" fill="#f97316" />
      </svg>
    ),
  },
  {
    id: 'tetris',
    title: 'Тетрис',
    subtitle: 'Собирайте горизонтальные линии из падающих блоков',
    getStatLine: (s) =>
      s.tetrisBest > 0 ? `Рекорд: ${s.tetrisBest} · ${s.tetrisBestLines} линий` : 'Рекорда ещё нет',
    illustration: (
      <svg viewBox="0 0 180 96" className="h-full w-full" aria-hidden="true">
        <rect width="180" height="96" fill="#0f172a" />
        <g opacity="0.16" stroke="#94a3b8" strokeWidth="1">
          <line x1="36" y1="0" x2="36" y2="96" />
          <line x1="72" y1="0" x2="72" y2="96" />
          <line x1="108" y1="0" x2="108" y2="96" />
          <line x1="144" y1="0" x2="144" y2="96" />
          <line x1="0" y1="32" x2="180" y2="32" />
          <line x1="0" y1="64" x2="180" y2="64" />
        </g>
        {/* Falling T-piece */}
        <rect x="74" y="16" width="14" height="14" rx="2" fill="#a855f7" />
        <rect x="60" y="30" width="14" height="14" rx="2" fill="#a855f7" />
        <rect x="74" y="30" width="14" height="14" rx="2" fill="#a855f7" />
        <rect x="88" y="30" width="14" height="14" rx="2" fill="#a855f7" />
        {/* Bottom stack */}
        <rect x="32" y="76" width="14" height="14" rx="2" fill="#06b6d4" />
        <rect x="46" y="76" width="14" height="14" rx="2" fill="#06b6d4" />
        <rect x="60" y="76" width="14" height="14" rx="2" fill="#06b6d4" />
        <rect x="74" y="76" width="14" height="14" rx="2" fill="#06b6d4" />
        <rect x="102" y="76" width="14" height="14" rx="2" fill="#eab308" />
        <rect x="116" y="76" width="14" height="14" rx="2" fill="#eab308" />
        <rect x="102" y="62" width="14" height="14" rx="2" fill="#eab308" />
        <rect x="116" y="62" width="14" height="14" rx="2" fill="#eab308" />
        <rect x="130" y="76" width="14" height="14" rx="2" fill="#ef4444" />
        <rect x="130" y="62" width="14" height="14" rx="2" fill="#22c55e" />
      </svg>
    ),
  },
  {
    id: 'minesweeper',
    title: 'Сапёр',
    subtitle: 'Открывайте безопасные клетки и отмечайте мины',
    getStatLine: (s) => {
      if (s.minesweeperBestTime.easy !== undefined) {
        return `Лучшее: ${s.minesweeperBestTime.easy}с · Побед: ${s.minesweeperWins}`;
      }
      return s.minesweeperWins > 0 ? `Побед: ${s.minesweeperWins}` : 'Побед ещё нет';
    },
    illustration: (
      <svg viewBox="0 0 180 96" className="h-full w-full" aria-hidden="true">
        <rect width="180" height="96" fill="#e2e8f0" />
        <g transform="translate(26 10)">
          {[0, 1, 2, 3, 4].map((c) =>
            [0, 1, 2].map((r) => {
              const x = c * 26;
              const y = r * 26;
              const open = (r === 0 && c < 3) || (r === 1 && c === 0);
              return (
                <rect
                  key={`${r}-${c}`}
                  x={x}
                  y={y}
                  width="23"
                  height="23"
                  rx="4"
                  fill={open ? '#f8fafc' : '#cbd5e1'}
                  stroke="#94a3b8"
                  strokeWidth="1.2"
                />
              );
            }),
          )}
          <text x="11" y="16" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2563eb">
            1
          </text>
          <text x="37" y="16" textAnchor="middle" fontSize="13" fontWeight="700" fill="#16a34a">
            2
          </text>
          <text x="63" y="16" textAnchor="middle" fontSize="13" fontWeight="700" fill="#dc2626">
            1
          </text>
          <text x="11" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2563eb">
            1
          </text>
          {/* Flag */}
          <line x1="35" y1="32" x2="35" y2="45" stroke="#334155" strokeWidth="2" />
          <polygon points="36,32 46,36 36,40" fill="#dc2626" />
          {/* Bomb */}
          <circle cx="90" cy="38" r="6" fill="#0f172a" />
          <line x1="90" y1="29" x2="90" y2="47" stroke="#0f172a" strokeWidth="2" />
          <line x1="81" y1="38" x2="99" y2="38" stroke="#0f172a" strokeWidth="2" />
        </g>
      </svg>
    ),
  },
  {
    id: 'doodle',
    title: 'Дудл Джамп',
    subtitle: 'Прыгайте по платформам и пружинам вверх',
    getStatLine: (s) => (s.doodleBest > 0 ? `Рекорд: ${s.doodleBest}` : 'Рекорда ещё нет'),
    illustration: (
      <svg viewBox="0 0 180 96" className="h-full w-full" aria-hidden="true">
        <rect width="180" height="96" fill="#fbfaf3" />
        <g stroke="#0e7490" strokeOpacity="0.14" strokeWidth="1">
          <line x1="30" y1="0" x2="30" y2="96" />
          <line x1="60" y1="0" x2="60" y2="96" />
          <line x1="90" y1="0" x2="90" y2="96" />
          <line x1="120" y1="0" x2="120" y2="96" />
          <line x1="150" y1="0" x2="150" y2="96" />
          <line x1="0" y1="24" x2="180" y2="24" />
          <line x1="0" y1="48" x2="180" y2="48" />
          <line x1="0" y1="72" x2="180" y2="72" />
        </g>
        <rect x="26" y="72" width="44" height="9" rx="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
        <rect x="108" y="54" width="44" height="9" rx="4.5" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.2" />
        <rect x="52" y="24" width="44" height="9" rx="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
        <rect x="44" y="42" width="18" height="17" rx="7" fill="#84cc16" stroke="#365314" strokeWidth="1.5" />
        <circle cx="51" cy="48" r="1.5" fill="#0f172a" />
        <circle cx="57" cy="48" r="1.5" fill="#0f172a" />
        <line x1="48" y1="59" x2="48" y2="65" stroke="#1e293b" strokeWidth="2" />
        <line x1="56" y1="59" x2="56" y2="65" stroke="#1e293b" strokeWidth="2" />
      </svg>
    ),
  },
];

export function MiniGamesModal({
  isOpen,
  onClose,
  openTetrisSpeakersSignal = 0,
}: MiniGamesModalProps) {
  const { user, profileReady } = useFirebase();
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [tetrisSpeakersActive, setTetrisSpeakersActive] = useState(false);
  const [launchFromVinylKey, setLaunchFromVinylKey] = useState(0);
  const [showRecords, setShowRecords] = useState(false);
  const [stats, setStats] = useState<MiniGameStats>(() => loadMiniGameStats());
  const [savedRecords, setSavedRecords] = useState<SavedGameRecord[]>(() => loadSavedGameRecords());
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || activeGame !== 'tetris') {
      setTetrisSpeakersActive(false);
    }
    if (!isOpen) {
      setLaunchFromVinylKey(0);
    }
  }, [activeGame, isOpen]);

  useEffect(() => {
    if (openTetrisSpeakersSignal <= 0) return;
    setShowRecords(false);
    setActiveGame('tetris');
    setTetrisSpeakersMode(true);
    setTetrisSpeakersActive(true);
    setLaunchFromVinylKey(openTetrisSpeakersSignal);
  }, [openTetrisSpeakersSignal]);

  const cloudReady = Boolean(user && profileReady);

  const runCloudSync = useCallback(async () => {
    if (!user || !profileReady) return;
    setSyncingCloud(true);
    setSyncError(null);
    try {
      const [statsRes, recordsRes] = await Promise.allSettled([
        syncMiniGameStatsWithCloud(user.uid, loadMiniGameStats()),
        syncSavedGameRecordsWithCloud(user.uid, loadSavedGameRecords()),
      ]);
      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value);
      }
      if (recordsRes.status === 'fulfilled') {
        setSavedRecords(recordsRes.value);
      }
      if (statsRes.status === 'rejected' || recordsRes.status === 'rejected') {
        setSyncError('Не удалось синхронизировать часть рекордов с облаком. Изменения сохранены локально.');
      }
    } finally {
      setSyncingCloud(false);
    }
  }, [profileReady, user]);

  useEffect(() => {
    if (!isOpen) return;
    setStats(loadMiniGameStats());
    setSavedRecords(loadSavedGameRecords());
    if (cloudReady) {
      void runCloudSync();
    }
  }, [cloudReady, isOpen, runCloudSync]);

  const handleStatsUpdated = useCallback(
    (next: MiniGameStats) => {
      setStats(next);
      if (user && profileReady) {
        void pushMiniGameStatsToCloud(user.uid, next)
          .then((merged) => {
            setStats(merged);
          })
          .catch(() => {
            setSyncError('Рекорд сохранён локально; облако обновится при подключении.');
          });
      }
    },
    [profileReady, user],
  );

  const handleSaveRecord = useCallback(
    async (input: SaveGameRecordInput) => {
      const entry = createSavedGameRecordEntry(input);
      const afterLocal = addLocalSavedGameRecord(entry);
      setSavedRecords(afterLocal);
      setSyncError(null);

      if (user && profileReady) {
        try {
          await saveGameRecordToCloud(user.uid, entry);
          const latest = loadSavedGameRecords().map((r) =>
            r.id === entry.id ? { ...r, synced: true } : r,
          );
          saveSavedGameRecords(latest);
          setSavedRecords(latest);
        } catch {
          setSyncError('Запись сохранена локально; синхронизация с облаком не удалась.');
        }
      }
    },
    [profileReady, user],
  );

  const handleDeleteRecord = useCallback(
    async (recordId: string) => {
      const next = removeLocalSavedGameRecord(recordId);
      setSavedRecords(next);
      if (user && profileReady) {
        try {
          await deleteGameRecordFromCloud(user.uid, recordId);
        } catch {
          setSyncError('Удалено локально; не удалось удалить запись в облаке.');
        }
      }
    },
    [profileReady, user],
  );

  if (!isOpen) return null;

  const activeMeta = activeGame
    ? GAME_CATALOG.find((item) => item.id === activeGame) ?? null
    : null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 ${
        activeGame === 'tetris'
          ? 'px-1.5 py-1 sm:px-4 sm:py-3 short-landscape:p-1.5'
          : 'px-3 pt-3 pb-4 sm:px-4 sm:py-6 short-landscape:p-1.5'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigames-modal-title"
      onClick={onClose}
    >
      <div
        className={`kadr-modal flex w-full flex-col overflow-hidden rounded-xl border shadow-2xl transition-[max-width] duration-300 ease-out ${
          activeGame === 'tetris'
            ? `h-[calc(100dvh-0.5rem)] max-h-[calc(100dvh-0.5rem)] sm:h-[min(calc(100dvh-1.5rem),820px)] short-landscape:h-[calc(100dvh-0.75rem)] short-landscape:max-h-[calc(100dvh-0.75rem)] ${
                tetrisSpeakersActive
                  ? 'max-w-[780px] short-landscape:max-w-[min(97vw,950px)]'
                  : 'max-w-lg short-landscape:max-w-[min(97vw,780px)]'
              } ${
                launchFromVinylKey > 0 && tetrisSpeakersActive
                  ? 'animate-[kadrSpeakersLaunch_360ms_cubic-bezier(0.16,1,0.3,1)_both]'
                  : ''
              }`
            : activeGame === 'minesweeper'
              ? 'max-h-[calc(100dvh-1.5rem)] max-w-3xl short-landscape:max-h-[calc(100dvh-0.75rem)] short-landscape:max-w-[min(96vw,920px)]'
              : activeGame
                ? 'max-h-[calc(100dvh-1.5rem)] max-w-2xl short-landscape:max-h-[calc(100dvh-0.75rem)] short-landscape:max-w-[min(96vw,800px)]'
                : 'max-h-[calc(100dvh-1.5rem)] max-w-2xl short-landscape:max-h-[calc(100dvh-0.75rem)] short-landscape:max-w-[min(96vw,880px)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`kadr-divider flex shrink-0 items-center justify-between gap-2 border-b ${
            activeGame === 'tetris'
              ? 'px-2.5 py-1.5 sm:px-4 sm:py-2.5 short-landscape:px-3 short-landscape:py-1'
              : 'px-4 py-3.5 sm:px-6 short-landscape:px-3.5 short-landscape:py-2'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {activeGame || showRecords ? (
              <button
                type="button"
                onClick={() => {
                  setLaunchFromVinylKey(0);
                  setActiveGame(null);
                  setShowRecords(false);
                }}
                aria-label="Назад к списку игр"
                className={`kadr-control inline-flex shrink-0 items-center gap-1 rounded-md border px-2 text-xs font-semibold ${
                  activeGame === 'tetris' ? 'h-8' : 'h-9 px-2.5 gap-1.5'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Игры</span>
              </button>
            ) : (
              <Gamepad2 className="kadr-accent-text h-5 w-5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
            )}

            <div className="min-w-0">
              <h2
                id="minigames-modal-title"
                className="truncate text-base font-semibold text-[#0F172A] sm:text-lg dark:text-slate-100"
              >
                {showRecords ? 'Рекорды' : activeMeta ? activeMeta.title : 'Мини-игры'}
              </h2>
              {!activeMeta && !showRecords && (
                <p className="kadr-muted-text truncate text-xs">
                  Четыре классические игры — рекорды сохраняются
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!showRecords && (
              <button
                type="button"
                onClick={() => {
                  setActiveGame(null);
                  setShowRecords(true);
                }}
                className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                <span>Рекорды</span>
                {savedRecords.length > 0 && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {savedRecords.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть мини-игры"
              className="kadr-muted-text rounded-md p-2 transition-colors hover:opacity-80"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className={`flex-1 min-h-0 ${
            activeGame === 'tetris'
              ? 'flex flex-col overflow-hidden px-2 py-1.5 sm:px-4 sm:py-2.5 short-landscape:px-2.5 short-landscape:py-1'
              : 'overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 short-landscape:px-3.5 short-landscape:py-2.5'
          }`}
        >
          {showRecords ? (
            <div className="space-y-4">
              {/* Cloud sync status banner */}
              <div className="kadr-subsurface flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  {cloudReady ? (
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <CloudOff className="kadr-muted-text h-4 w-4 shrink-0" />
                  )}
                  <span className="text-[#0F172A] dark:text-slate-200">
                    {cloudReady
                      ? 'Рекорды сохраняются локально и в облаке аккаунта'
                      : 'Рекорды сохраняются в браузере. Войдите в Google для облачного сохранения.'}
                  </span>
                </div>
                {cloudReady && (
                  <button
                    type="button"
                    onClick={() => void runCloudSync()}
                    disabled={syncingCloud}
                    className="kadr-control inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
                    {syncingCloud ? 'Синхронизация…' : 'Синхронизировать'}
                  </button>
                )}
              </div>

              {syncError && (
                <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  {syncError}
                </p>
              )}

              {/* Best Scores Summary Cards */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                  Лучшие результаты
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 min-[520px]:landscape:grid-cols-2">
                  <div className="kadr-surface rounded-xl border p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Флеппи Бёрдс
                      </span>
                      <span className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums dark:text-blue-400">
                        {stats.flappyBest}
                      </span>
                    </div>
                    <p className="kadr-muted-text mt-1 text-xs">Лучший счёт за вылет</p>
                  </div>

                  <div className="kadr-surface rounded-xl border p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Тетрис
                      </span>
                      <span className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums dark:text-blue-400">
                        {stats.tetrisBest}
                      </span>
                    </div>
                    <p className="kadr-muted-text mt-1 text-xs tabular-nums">
                      Максимум линий: {stats.tetrisBestLines}
                    </p>
                  </div>

                  <div className="kadr-surface rounded-xl border p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Сапёр
                      </span>
                      <span className="font-mono text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                        Побед: {stats.minesweeperWins}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-xs tabular-nums">
                      <span className="kadr-subsurface rounded border px-2 py-0.5">
                        Лёгкая:{' '}
                        <strong>
                          {stats.minesweeperBestTime.easy !== undefined
                            ? `${stats.minesweeperBestTime.easy}с`
                            : '—'}
                        </strong>
                      </span>
                      <span className="kadr-subsurface rounded border px-2 py-0.5">
                        Средняя:{' '}
                        <strong>
                          {stats.minesweeperBestTime.medium !== undefined
                            ? `${stats.minesweeperBestTime.medium}с`
                            : '—'}
                        </strong>
                      </span>
                      <span className="kadr-subsurface rounded border px-2 py-0.5">
                        Сложная:{' '}
                        <strong>
                          {stats.minesweeperBestTime.hard !== undefined
                            ? `${stats.minesweeperBestTime.hard}с`
                            : '—'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="kadr-surface rounded-xl border p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Дудл Джамп
                      </span>
                      <span className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums dark:text-blue-400">
                        {stats.doodleBest}
                      </span>
                    </div>
                    <p className="kadr-muted-text mt-1 text-xs">Рекорд высоты и побеждённых врагов</p>
                  </div>
                </div>
              </div>

              {/* Saved Record Entries List */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                  Сохранённые записи ({savedRecords.length})
                </h3>
                {savedRecords.length === 0 ? (
                  <div className="kadr-subsurface rounded-xl border px-4 py-6 text-center text-xs">
                    <p className="kadr-muted-text">
                      Сохранённых записей пока нет. После игры или на паузе нажмите «Сохранить рекорд», чтобы закрепить результат в таблице.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="kadr-surface flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                              {GAME_TITLES[rec.gameId]}
                            </span>
                            <span className="font-mono text-sm font-bold text-[#1D4ED8] tabular-nums dark:text-blue-400">
                              {rec.gameId === 'minesweeper'
                                ? `${rec.elapsedSec ?? rec.score}с`
                                : `${rec.score} очк.`}
                            </span>
                            {rec.gameId === 'tetris' && typeof rec.lines === 'number' && (
                              <span className="kadr-muted-text text-xs tabular-nums">
                                · {rec.lines} линий
                              </span>
                            )}
                            {rec.gameId === 'minesweeper' && (rec.note || rec.difficulty) && (
                              <span className="kadr-muted-text text-xs">
                                · {rec.note || (rec.difficulty ? MINESWEEPER_DIFF_LABELS[rec.difficulty] : '')}
                              </span>
                            )}
                          </div>
                          <div className="kadr-muted-text mt-0.5 flex items-center gap-2 text-[11px]">
                            <span>{formatRecordDate(rec.recordedAt)}</span>
                            {cloudReady && rec.synced && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                                · <Cloud className="h-3 w-3" /> в облаке
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDeleteRecord(rec.id)}
                          aria-label="Удалить сохранённый рекорд"
                          className="kadr-muted-text rounded-md p-1.5 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : !activeGame ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 min-[520px]:landscape:grid-cols-2 short-landscape:gap-2.5">
              {GAME_CATALOG.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => {
                    setLaunchFromVinylKey(0);
                    setActiveGame(game.id);
                  }}
                  className="kadr-surface group flex flex-col overflow-hidden rounded-xl border text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                >
                  <div className="h-28 w-full overflow-hidden border-b border-black/5 dark:border-white/5 short-landscape:h-20">
                    {game.illustration}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5 short-landscape:gap-1.5 short-landscape:p-2.5">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        {game.title}
                      </h3>
                      <p className="kadr-muted-text mt-1 text-xs leading-snug">
                        {game.subtitle}
                      </p>
                    </div>
                    <div className="kadr-divider flex items-center justify-between border-t pt-2.5">
                      <span className="kadr-muted-text text-xs font-medium tabular-nums">
                        {game.getStatLine(stats)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                        <Play className="h-3.5 w-3.5" />
                        Играть
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : activeGame === 'flappy' ? (
            <FlappyGame
              bestScore={stats.flappyBest}
              onStatsUpdated={handleStatsUpdated}
              onSaveRecord={handleSaveRecord}
            />
          ) : activeGame === 'tetris' ? (
            <TetrisGame
              bestScore={stats.tetrisBest}
              bestLines={stats.tetrisBestLines}
              onStatsUpdated={handleStatsUpdated}
              onSaveRecord={handleSaveRecord}
              onSpeakersModeChange={setTetrisSpeakersActive}
              launchFromVinylKey={launchFromVinylKey}
            />
          ) : activeGame === 'minesweeper' ? (
            <MinesweeperGame
              bestTimes={stats.minesweeperBestTime}
              totalWins={stats.minesweeperWins}
              onStatsUpdated={handleStatsUpdated}
              onSaveRecord={handleSaveRecord}
            />
          ) : (
            <DoodleJumpGame
              bestScore={stats.doodleBest}
              onStatsUpdated={handleStatsUpdated}
              onSaveRecord={handleSaveRecord}
            />
          )}
        </div>
      </div>
    </div>
  );
}

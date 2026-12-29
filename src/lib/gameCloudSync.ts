import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  areMiniGameStatsEqual,
  createEmptyMiniGameStats,
  mergeMiniGameStats,
  sanitizeMiniGameStats,
  saveMiniGameStats,
  saveSavedGameRecords,
  type MinesweeperDifficulty,
  type MiniGameId,
  type MiniGameStats,
  type SavedGameRecord,
} from '../components/games/gameScores';
import { db, handleFirestoreError, OperationType } from './firebase';

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_NOTE_LEN = 80;
const MAX_DATE_ISO = 40;
const MAX_RECORDS_SYNC = 100;

function isValidDocId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function clampIsoDate(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (s.length >= 10 && s.length <= MAX_DATE_ISO) return s;
  return new Date().toISOString();
}

function clampInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return Math.min(max, Math.max(min, Math.floor(raw)));
}

function buildSummaryFields(stats: MiniGameStats) {
  const clean = sanitizeMiniGameStats(stats);
  return {
    flappyBest: clean.flappyBest,
    tetrisBest: clean.tetrisBest,
    tetrisBestLines: clean.tetrisBestLines,
    doodleBest: clean.doodleBest,
    minesweeperWins: clean.minesweeperWins,
    minesweeperBestEasy:
      typeof clean.minesweeperBestTime.easy === 'number'
        ? Math.min(99999, Math.max(1, Math.floor(clean.minesweeperBestTime.easy)))
        : null,
    minesweeperBestMedium:
      typeof clean.minesweeperBestTime.medium === 'number'
        ? Math.min(99999, Math.max(1, Math.floor(clean.minesweeperBestTime.medium)))
        : null,
    minesweeperBestHard:
      typeof clean.minesweeperBestTime.hard === 'number'
        ? Math.min(99999, Math.max(1, Math.floor(clean.minesweeperBestTime.hard)))
        : null,
    updatedAt: serverTimestamp(),
  };
}

function parseCloudSummary(data: Record<string, unknown> | undefined): MiniGameStats {
  if (!data) return createEmptyMiniGameStats();
  const times: Partial<Record<MinesweeperDifficulty, number>> = {};
  const easy = clampInt(data.minesweeperBestEasy, 1, 99999);
  const medium = clampInt(data.minesweeperBestMedium, 1, 99999);
  const hard = clampInt(data.minesweeperBestHard, 1, 99999);
  if (easy !== null) times.easy = easy;
  if (medium !== undefined && medium !== null) times.medium = medium;
  if (hard !== undefined && hard !== null) times.hard = hard;

  return sanitizeMiniGameStats({
    flappyBest: clampInt(data.flappyBest, 0, 1_000_000) ?? 0,
    tetrisBest: clampInt(data.tetrisBest, 0, 10_000_000) ?? 0,
    tetrisBestLines: clampInt(data.tetrisBestLines, 0, 100_000) ?? 0,
    doodleBest: clampInt(data.doodleBest, 0, 10_000_000) ?? 0,
    minesweeperWins: clampInt(data.minesweeperWins, 0, 100_000) ?? 0,
    minesweeperBestTime: times,
  });
}

export async function pushMiniGameStatsToCloud(
  uid: string,
  stats: MiniGameStats,
): Promise<MiniGameStats> {
  const cleanLocal = sanitizeMiniGameStats(stats);
  if (!isValidDocId(uid)) return cleanLocal;
  const path = `users/${uid}/gameStats/summary`;
  const ref = doc(db, 'users', uid, 'gameStats', 'summary');
  const fields = buildSummaryFields(cleanLocal);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { ownerId: uid, ...fields });
      return cleanLocal;
    } else {
      const cloudStats = parseCloudSummary(snap.data() as Record<string, unknown>);
      const merged = mergeMiniGameStats(cleanLocal, cloudStats);
      if (!areMiniGameStatsEqual(merged, cloudStats)) {
        await updateDoc(ref, buildSummaryFields(merged));
      }
      saveMiniGameStats(merged);
      return merged;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncMiniGameStatsWithCloud(
  uid: string,
  localStats: MiniGameStats,
): Promise<MiniGameStats> {
  if (!isValidDocId(uid)) return localStats;
  const path = `users/${uid}/gameStats/summary`;
  const ref = doc(db, 'users', uid, 'gameStats', 'summary');

  try {
    const snap = await getDoc(ref);
    const cleanLocal = sanitizeMiniGameStats(localStats);
    if (!snap.exists()) {
      const hasAnyStat =
        cleanLocal.flappyBest > 0 ||
        cleanLocal.tetrisBest > 0 ||
        cleanLocal.doodleBest > 0 ||
        cleanLocal.minesweeperWins > 0;
      if (hasAnyStat) {
        await setDoc(ref, { ownerId: uid, ...buildSummaryFields(cleanLocal) });
      }
      return cleanLocal;
    }

    const cloudStats = parseCloudSummary(snap.data() as Record<string, unknown>);
    const merged = mergeMiniGameStats(cleanLocal, cloudStats);
    saveMiniGameStats(merged);
    if (!areMiniGameStatsEqual(merged, cloudStats)) {
      await updateDoc(ref, buildSummaryFields(merged));
    }
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function buildRecordPayload(uid: string, rec: SavedGameRecord): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    gameId: rec.gameId,
    score: Math.min(10_000_000, Math.max(0, Math.floor(rec.score))),
    note: (rec.note || '').trim().slice(0, MAX_NOTE_LEN),
    recordedAt: clampIsoDate(rec.recordedAt),
    createdAt: serverTimestamp(),
  };
  if (typeof rec.lines === 'number' && Number.isFinite(rec.lines) && rec.lines >= 0) {
    payload.lines = Math.min(100_000, Math.floor(rec.lines));
  }
  if (rec.difficulty === 'easy' || rec.difficulty === 'medium' || rec.difficulty === 'hard') {
    payload.difficulty = rec.difficulty;
  }
  if (typeof rec.elapsedSec === 'number' && Number.isFinite(rec.elapsedSec) && rec.elapsedSec >= 1) {
    payload.elapsedSec = Math.min(99999, Math.floor(rec.elapsedSec));
  }
  return payload;
}

function isValidGameId(val: unknown): val is MiniGameId {
  return val === 'flappy' || val === 'tetris' || val === 'minesweeper' || val === 'doodle';
}

export async function saveGameRecordToCloud(
  uid: string,
  record: SavedGameRecord,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(record.id)) return;
  const path = `users/${uid}/gameRecords/${record.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'gameRecords', record.id), buildRecordPayload(uid, record));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGameRecordFromCloud(
  uid: string,
  recordId: string,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(recordId)) return;
  const path = `users/${uid}/gameRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'gameRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSavedGameRecordsWithCloud(
  uid: string,
  localRecords: SavedGameRecord[],
): Promise<SavedGameRecord[]> {
  if (!isValidDocId(uid)) return localRecords;
  const path = `users/${uid}/gameRecords`;
  try {
    const q = query(
      collection(db, 'users', uid, 'gameRecords'),
      where('ownerId', '==', uid),
      limit(MAX_RECORDS_SYNC),
    );
    const snap = await getDocs(q);
    const cloudMap = new Map<string, SavedGameRecord>();

    for (const d of snap.docs) {
      const data = d.data();
      if (!isValidGameId(data.gameId)) continue;
      const score = clampInt(data.score, 0, 10_000_000);
      if (score === null) continue;

      const entry: SavedGameRecord = {
        id: d.id,
        gameId: data.gameId,
        score,
        note: typeof data.note === 'string' ? data.note.trim().slice(0, MAX_NOTE_LEN) : '',
        recordedAt: clampIsoDate(data.recordedAt),
        synced: true,
      };
      const lines = clampInt(data.lines, 0, 100_000);
      if (lines !== null) entry.lines = lines;
      if (data.difficulty === 'easy' || data.difficulty === 'medium' || data.difficulty === 'hard') {
        entry.difficulty = data.difficulty;
      }
      const elapsedSec = clampInt(data.elapsedSec, 1, 99999);
      if (elapsedSec !== null) entry.elapsedSec = elapsedSec;
      cloudMap.set(d.id, entry);
    }

    // Never wipe local records if Firestore returned an empty offline cache snapshot
    if (snap.empty && snap.metadata.fromCache && localRecords.length > 0) {
      return localRecords;
    }

    // Keep all unsynced local entries created offline and upload in batches of up to 20
    const unsyncedLocal = localRecords.filter(
      (r) => !r.synced && isValidDocId(r.id) && !cloudMap.has(r.id),
    );
    if (unsyncedLocal.length > 0) {
      for (let i = 0; i < unsyncedLocal.length; i += 20) {
        const chunk = unsyncedLocal.slice(i, i + 20);
        const batch = writeBatch(db);
        for (const rec of chunk) {
          batch.set(doc(db, 'users', uid, 'gameRecords', rec.id), buildRecordPayload(uid, rec));
        }
        await batch.commit();
        for (const rec of chunk) {
          cloudMap.set(rec.id, { ...rec, synced: true });
        }
      }
    }

    // If the cloud query hit the cap, retain any synced local entries missing from the partial page
    if (snap.docs.length >= MAX_RECORDS_SYNC) {
      for (const local of localRecords) {
        if (!cloudMap.has(local.id)) {
          cloudMap.set(local.id, local);
        }
      }
    }

    const merged = Array.from(cloudMap.values())
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .slice(0, MAX_RECORDS_SYNC);
    saveSavedGameRecords(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

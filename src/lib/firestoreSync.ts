import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  HubSettings,
  PlatformPublishMap,
  PublishedHistoryItem,
  SocialNetwork,
  ThemeMode,
  VideoItem,
  VideoPlatform,
} from '../types/video';
import { DEFAULT_SOCIAL_NETWORKS, MAX_SOCIAL_NETWORKS } from '../types/video';
import { normalizeSocialNetworks } from '../utils/storage';
import { saveVideoBlob } from '../utils/videoDb';
import { getPublishedPlatforms, isSafeHttpUrl } from '../utils/videoHelpers';
import { db, handleFirestoreError, OperationType } from './firebase';

export const PERSONAL_MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB (~205 chunks)
export const PERSONAL_CHUNK_SIZE = 500 * 1024; // 500 KB per Firestore chunk
const MAX_CHUNKS = 220;

// Blueprint-synced constants (verbatim from firebase-blueprint.json)
const MAX_DISPLAY_NAME = 100;
const MAX_CHANNEL_NAME = 100;
const MAX_CHANNEL_URL = 300;
const MAX_TITLE = 140;
const MAX_CAPTION = 2000;
const MAX_VIDEO_URL = 1000;
const MAX_FILE_NAME = 255;
const MAX_MIME_TYPE = 100;
const MAX_FILE_SIZE = 5_000_000_000;
const MAX_DURATION_SEC = 86_400;
const MAX_CONTENT_HASH = 128;
const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 40;
const MAX_DATE_ISO = 40;
const MAX_PLATFORM_ID = 32;
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const PLATFORM_ID_PATTERN = /^[a-zA-Z0-9_-]{1,32}$/;

function isValidDocId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function clampString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeFileName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, MAX_FILE_NAME);
  return cleaned || undefined;
}

function sanitizeMimeType(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const normalized = raw.split(';')[0].trim().toLowerCase();
  if (/^video\/(mp4|webm|ogg|quicktime|x-m4v|x-matroska)$/.test(normalized)) {
    return normalized;
  }
  return undefined;
}

function clampIsoDate(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (s.length >= 10 && s.length <= MAX_DATE_ISO) return s;
  return new Date().toISOString();
}

function clampTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((t) => t.trim().slice(0, MAX_TAG_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_TAGS);
}

function clampTheme(raw: unknown): ThemeMode {
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  return 'light';
}

function clampPlatformId(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().slice(0, MAX_PLATFORM_ID) : '';
  return PLATFORM_ID_PATTERN.test(s) ? s : 'telegram';
}

function clampPlatformMap(raw: Record<string, string | null | undefined>): PlatformPublishMap {
  const out: PlatformPublishMap = {};
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    const cleanKey = key.trim().slice(0, MAX_PLATFORM_ID);
    if (!PLATFORM_ID_PATTERN.test(cleanKey)) continue;
    if (count >= MAX_SOCIAL_NETWORKS) break;
    out[cleanKey] = typeof value === 'string' && value.length > 0 ? clampIsoDate(value) : null;
    count += 1;
  }
  return out;
}

function clampPublishedPlatforms(item: VideoItem): PlatformPublishMap {
  return clampPlatformMap(getPublishedPlatforms(item));
}

function buildVideoCreatePayload(ownerId: string, item: VideoItem): Record<string, unknown> {
  const title = clampString(item.title, MAX_TITLE) || 'Видео';
  const publishedPlatforms = clampPublishedPlatforms(item);
  const payload: Record<string, unknown> = {
    ownerId,
    title,
    caption: clampString(item.caption, MAX_CAPTION),
    sourceType: item.sourceType === 'url' ? 'url' : 'file',
    platform: clampPlatformId(item.platform),
    tags: clampTags(item.tags),
    status: item.status === 'published' ? 'published' : 'draft',
    addedAt: clampIsoDate(item.addedAt),
    publishedAt: item.status === 'published' ? clampIsoDate(item.publishedAt) : null,
    publishedPlatforms,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (item.sourceType === 'url' && item.videoUrl && isSafeHttpUrl(item.videoUrl)) {
    payload.videoUrl = clampString(item.videoUrl, MAX_VIDEO_URL);
  }
  if (item.sourceType === 'file') {
    if (item.fileName) payload.fileName = clampString(item.fileName, MAX_FILE_NAME);
    if (typeof item.fileSize === 'number' && item.fileSize >= 0 && item.fileSize <= MAX_FILE_SIZE) {
      payload.fileSize = Math.round(item.fileSize);
    }
    if (item.mimeType) payload.mimeType = clampString(item.mimeType, MAX_MIME_TYPE);
  }
  if (
    typeof item.durationSec === 'number' &&
    Number.isFinite(item.durationSec) &&
    item.durationSec >= 0 &&
    item.durationSec <= MAX_DURATION_SEC
  ) {
    payload.durationSec = item.durationSec;
  }
  if (item.contentHash) {
    payload.contentHash = clampString(item.contentHash, MAX_CONTENT_HASH);
  }
  if (item.publicUrl && isSafeHttpUrl(item.publicUrl)) {
    payload.publicUrl = clampString(item.publicUrl, MAX_VIDEO_URL);
  }
  if (
    typeof item.chunkCount === 'number' &&
    Number.isInteger(item.chunkCount) &&
    item.chunkCount >= 0 &&
    item.chunkCount <= MAX_CHUNKS
  ) {
    payload.chunkCount = item.chunkCount;
  }

  return payload;
}

function buildVideoEditPayload(item: VideoItem): Record<string, unknown | FieldValue> {
  const title = clampString(item.title, MAX_TITLE) || 'Видео';
  const payload: Record<string, unknown | FieldValue> = {
    title,
    caption: clampString(item.caption, MAX_CAPTION),
    sourceType: item.sourceType === 'url' ? 'url' : 'file',
    platform: clampPlatformId(item.platform),
    tags: clampTags(item.tags),
    status: item.status === 'published' ? 'published' : 'draft',
    addedAt: clampIsoDate(item.addedAt),
    publishedAt: item.status === 'published' ? clampIsoDate(item.publishedAt) : null,
    publishedPlatforms: clampPublishedPlatforms(item),
    updatedAt: serverTimestamp(),
    videoUrl:
      item.sourceType === 'url' && item.videoUrl && isSafeHttpUrl(item.videoUrl)
        ? clampString(item.videoUrl, MAX_VIDEO_URL)
        : deleteField(),
    fileName:
      item.sourceType === 'file' && item.fileName
        ? clampString(item.fileName, MAX_FILE_NAME)
        : deleteField(),
    fileSize:
      item.sourceType === 'file' &&
      typeof item.fileSize === 'number' &&
      item.fileSize >= 0 &&
      item.fileSize <= MAX_FILE_SIZE
        ? Math.round(item.fileSize)
        : deleteField(),
    mimeType:
      item.sourceType === 'file' && item.mimeType
        ? clampString(item.mimeType, MAX_MIME_TYPE)
        : deleteField(),
    durationSec:
      typeof item.durationSec === 'number' &&
      Number.isFinite(item.durationSec) &&
      item.durationSec >= 0 &&
      item.durationSec <= MAX_DURATION_SEC
        ? item.durationSec
        : deleteField(),
    contentHash: item.contentHash ? clampString(item.contentHash, MAX_CONTENT_HASH) : deleteField(),
    publicUrl:
      item.publicUrl && isSafeHttpUrl(item.publicUrl)
        ? clampString(item.publicUrl, MAX_VIDEO_URL)
        : deleteField(),
    chunkCount:
      typeof item.chunkCount === 'number' &&
      Number.isInteger(item.chunkCount) &&
      item.chunkCount >= 0 &&
      item.chunkCount <= MAX_CHUNKS
        ? item.chunkCount
        : deleteField(),
  };

  return payload;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!isValidDocId(user.uid)) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampString(user.displayName || 'Автор', MAX_DISPLAY_NAME) || 'Автор';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== displayName) {
      await updateDoc(ref, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudSettings(
  uid: string,
): Promise<
  Partial<
    Pick<
      HubSettings,
      'publicChannelName' | 'publicChannelUrl' | 'telegramChannelUrl' | 'theme' | 'socialNetworks'
    >
  > | null
> {
  if (!isValidDocId(uid)) return null;
  const path = `users/${uid}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const out: Partial<
      Pick<
        HubSettings,
        'publicChannelName' | 'publicChannelUrl' | 'telegramChannelUrl' | 'theme' | 'socialNetworks'
      >
    > = {
      publicChannelName: clampString(data?.publicChannelName, MAX_CHANNEL_NAME),
      publicChannelUrl: clampString(data?.publicChannelUrl, MAX_CHANNEL_URL),
      telegramChannelUrl: clampString(data?.telegramChannelUrl, MAX_CHANNEL_URL),
      theme: clampTheme(data?.theme),
    };
    if (Array.isArray(data?.socialNetworks)) {
      out.socialNetworks = normalizeSocialNetworks(data.socialNetworks);
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudSettings(uid: string, settings: HubSettings): Promise<void> {
  if (!isValidDocId(uid)) return;
  const path = `users/${uid}/settings/preferences`;
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  const cleanNetworks: SocialNetwork[] = normalizeSocialNetworks(
    settings.socialNetworks ?? DEFAULT_SOCIAL_NETWORKS,
  );
  const payload = {
    publicChannelName: clampString(settings.publicChannelName, MAX_CHANNEL_NAME),
    publicChannelUrl: clampString(settings.publicChannelUrl, MAX_CHANNEL_URL),
    telegramChannelUrl: clampString(settings.telegramChannelUrl, MAX_CHANNEL_URL),
    theme: clampTheme(settings.theme),
    socialNetworks: cleanNetworks,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { ownerId: uid, ...payload });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCloudVideos(
  uid: string,
  onChange: (items: VideoItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/videos`;
  const q = query(
    collection(db, 'users', uid, 'videos'),
    where('ownerId', '==', uid),
    limit(1000),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: VideoItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        const status: 'draft' | 'published' = data.status === 'published' ? 'published' : 'draft';
        const platform: VideoPlatform = clampPlatformId(data.platform);
        const addedAt = typeof data.addedAt === 'string' ? data.addedAt : new Date().toISOString();
        const publishedAt = typeof data.publishedAt === 'string' ? data.publishedAt : null;
        const rawMap =
          data.publishedPlatforms && typeof data.publishedPlatforms === 'object'
            ? (data.publishedPlatforms as Record<string, string | null | undefined>)
            : undefined;
        const publishedPlatforms = getPublishedPlatforms({
          status,
          platform,
          publishedAt,
          addedAt,
          publishedPlatforms: rawMap,
        });

        return {
          id: d.id,
          title: clampString(data.title, MAX_TITLE) || 'Видео',
          caption: clampString(data.caption, MAX_CAPTION),
          sourceType: data.sourceType === 'url' ? 'url' : 'file',
          videoUrl:
            data.sourceType === 'url' && typeof data.videoUrl === 'string' && isSafeHttpUrl(data.videoUrl)
              ? clampString(data.videoUrl, MAX_VIDEO_URL)
              : undefined,
          fileName: sanitizeFileName(data.fileName),
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
          mimeType: sanitizeMimeType(data.mimeType),
          durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
          contentHash: typeof data.contentHash === 'string' ? clampString(data.contentHash, MAX_CONTENT_HASH) : undefined,
          platform,
          tags: clampTags(data.tags),
          status,
          addedAt,
          publishedAt,
          publishedPlatforms,
          publicUrl:
            typeof data.publicUrl === 'string' && isSafeHttpUrl(data.publicUrl)
              ? clampString(data.publicUrl, MAX_VIDEO_URL)
              : undefined,
          chunkCount:
            typeof data.chunkCount === 'number' && Number.isInteger(data.chunkCount)
              ? data.chunkCount
              : undefined,
        };
      });
      onChange(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createCloudVideo(uid: string, item: VideoItem): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(item.id)) return;
  const path = `users/${uid}/videos/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'videos', item.id), buildVideoCreatePayload(uid, item));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCloudVideosBatch(uid: string, items: VideoItem[]): Promise<void> {
  if (!isValidDocId(uid) || items.length === 0) return;
  const path = `users/${uid}/videos`;
  try {
    // Firestore writeBatch limit is 500 ops
    for (let i = 0; i < items.length; i += 400) {
      const batch = writeBatch(db);
      const slice = items.slice(i, i + 400);
      for (const item of slice) {
        if (!isValidDocId(item.id)) continue;
        batch.set(doc(db, 'users', uid, 'videos', item.id), buildVideoCreatePayload(uid, item));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudVideo(uid: string, item: VideoItem): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(item.id)) return;
  const path = `users/${uid}/videos/${item.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'videos', item.id), buildVideoEditPayload(item));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudVideoStatus(
  uid: string,
  videoId: string,
  status: 'draft' | 'published',
  publishedAt: string | null,
  publishedPlatforms: PlatformPublishMap,
  platform?: VideoPlatform,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(videoId)) return;
  const path = `users/${uid}/videos/${videoId}`;
  const patch: Record<string, unknown> = {
    status,
    publishedAt: status === 'published' ? clampIsoDate(publishedAt) : null,
    publishedPlatforms: clampPlatformMap(publishedPlatforms),
    updatedAt: serverTimestamp(),
  };
  if (platform) {
    patch.platform = clampPlatformId(platform);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'videos', videoId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudVideosStatusBatch(
  uid: string,
  updates: Array<{
    videoId: string;
    status: 'draft' | 'published';
    publishedAt: string | null;
    publishedPlatforms: PlatformPublishMap;
    platform?: VideoPlatform;
  }>,
): Promise<void> {
  if (!isValidDocId(uid) || updates.length === 0) return;
  const path = `users/${uid}/videos`;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      const slice = updates.slice(i, i + 400);
      for (const entry of slice) {
        if (!isValidDocId(entry.videoId)) continue;
        const patch: Record<string, unknown> = {
          status: entry.status,
          publishedAt: entry.status === 'published' ? clampIsoDate(entry.publishedAt) : null,
          publishedPlatforms: clampPlatformMap(entry.publishedPlatforms),
          updatedAt: serverTimestamp(),
        };
        if (entry.platform) {
          patch.platform = clampPlatformId(entry.platform);
        }
        batch.update(doc(db, 'users', uid, 'videos', entry.videoId), patch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function bytesToBase64Chunk(bytes: Uint8Array): string {
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function base64ChunkToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function deletePersonalVideoChunks(
  uid: string,
  videoId: string,
  chunkCount = 0,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(videoId)) return;
  if (chunkCount <= 0) return;

  const chunksPath = `users/${uid}/videos/${videoId}/chunks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'videos', videoId, 'chunks'),
      where('ownerId', '==', uid),
      where('videoId', '==', videoId),
      limit(MAX_CHUNKS),
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }
}

function isTransientUploadError(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'resource-exhausted' ||
    code === 'aborted' ||
    code === 'internal' ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('failed to fetch') ||
    msg.includes('timeout') ||
    msg.includes('deadline')
  );
}

async function commitWithRetry(commitFn: () => Promise<void>, maxAttempts = 3): Promise<void> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await commitFn();
      return;
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientUploadError(error)) {
        throw error;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

export async function uploadPersonalVideoChunks(params: {
  uid: string;
  videoId: string;
  fileBlob: Blob;
  oldChunkCount?: number;
  onProgress?: (pct: number) => void;
}): Promise<number> {
  const { uid, videoId, fileBlob, oldChunkCount = 0, onProgress } = params;
  if (!isValidDocId(uid) || !isValidDocId(videoId)) return 0;

  if (fileBlob.size > PERSONAL_MAX_FILE_BYTES) {
    throw new Error('Максимальный размер файла для облака — 100 МБ.');
  }

  const chunkCount = Math.max(1, Math.ceil(fileBlob.size / PERSONAL_CHUNK_SIZE));
  if (chunkCount > MAX_CHUNKS) {
    throw new Error('Файл слишком большой для сохранения в облако.');
  }

  if (oldChunkCount > 0) {
    await deletePersonalVideoChunks(uid, videoId, oldChunkCount).catch(() => {});
  }

  const videoPath = `users/${uid}/videos/${videoId}`;
  const videoRef = doc(db, 'users', uid, 'videos', videoId);
  try {
    await commitWithRetry(
      () =>
        updateDoc(videoRef, {
          chunkCount,
          updatedAt: serverTimestamp(),
        }),
      3,
    );
    onProgress?.(5);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, videoPath);
  }

  const uploadedIndices: number[] = [];
  let completedCount = 0;
  let firstError: unknown = null;
  let nextIdx = 0;
  const UPLOAD_CONCURRENCY = Math.min(4, chunkCount);

  try {
    // Upload up to 4 single chunks (~680 KB base64 each) in parallel:
    // stays small enough for mobile networks while cutting total upload time ~3-4x.
    const uploadWorker = async () => {
      while (firstError === null) {
        const idx = nextIdx++;
        if (idx >= chunkCount) return;

        const start = idx * PERSONAL_CHUNK_SIZE;
        const end = Math.min(fileBlob.size, start + PERSONAL_CHUNK_SIZE);
        const buffer = await fileBlob.slice(start, end).arrayBuffer();
        const data = bytesToBase64Chunk(new Uint8Array(buffer));

        try {
          await commitWithRetry(async () => {
            const batch = writeBatch(db);
            batch.set(doc(db, 'users', uid, 'videos', videoId, 'chunks', String(idx)), {
              ownerId: uid,
              videoId,
              chunkIndex: idx,
              data,
              createdAt: serverTimestamp(),
            });
            await batch.commit();
          }, 3);
        } catch (err) {
          if (firstError === null) firstError = err;
          return;
        }

        uploadedIndices.push(idx);
        completedCount += 1;
        onProgress?.(Math.min(100, Math.round((completedCount / chunkCount) * 95) + 5));
      }
    };

    await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, () => uploadWorker()));
    if (firstError !== null) {
      throw firstError;
    }

    return chunkCount;
  } catch (error) {
    // Roll back partial chunks and reset chunkCount so video never looks half-uploaded
    try {
      const ROLLBACK_BATCH = 40;
      for (let i = 0; i < uploadedIndices.length; i += ROLLBACK_BATCH) {
        const rollback = writeBatch(db);
        for (const idx of uploadedIndices.slice(i, i + ROLLBACK_BATCH)) {
          rollback.delete(doc(db, 'users', uid, 'videos', videoId, 'chunks', String(idx)));
        }
        await rollback.commit();
      }
      await updateDoc(videoRef, {
        chunkCount: 0,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore rollback errors
    }
    handleFirestoreError(error, OperationType.WRITE, `${videoPath}/chunks`);
  }
}

function parseSortedPersonalChunks(
  docs: Array<{ data: () => Record<string, unknown> }>,
): Array<{ chunkIndex: number; data: string }> {
  return docs
    .map((d) => {
      const docData = d.data();
      return {
        chunkIndex: typeof docData.chunkIndex === 'number' ? docData.chunkIndex : -1,
        data: typeof docData.data === 'string' ? docData.data : '',
      };
    })
    .filter((c) => c.chunkIndex >= 0 && c.data.length > 0)
    .sort((a, b) => a.chunkIndex - b.chunkIndex);
}

export async function downloadPersonalVideoBlob(params: {
  uid: string;
  videoId: string;
  mimeType?: string;
  expectedChunkCount?: number;
  onProgress?: (pct: number) => void;
}): Promise<Blob | null> {
  const { uid, videoId, mimeType, expectedChunkCount, onProgress } = params;
  if (!isValidDocId(uid) || !isValidDocId(videoId)) return null;

  const chunksPath = `users/${uid}/videos/${videoId}/chunks`;
  const q = query(
    collection(db, 'users', uid, 'videos', videoId, 'chunks'),
    where('ownerId', '==', uid),
    where('videoId', '==', videoId),
    limit(MAX_CHUNKS),
  );

  let snap;
  try {
    onProgress?.(5);
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }

  let sorted = parseSortedPersonalChunks(snap.docs as Array<{ data: () => Record<string, unknown> }>);

  // If Firestore returned an empty or partial offline cache snapshot, re-fetch directly from server
  const needsServerRefetch =
    snap.metadata.fromCache &&
    (sorted.length === 0 ||
      (expectedChunkCount !== undefined && expectedChunkCount > 0 && sorted.length < expectedChunkCount));

  if (needsServerRefetch) {
    try {
      const serverSnap = await getDocsFromServer(q);
      sorted = parseSortedPersonalChunks(
        serverSnap.docs as Array<{ data: () => Record<string, unknown> }>,
      );
    } catch {
      // Fall back to the cached result check below
    }
  }

  if (sorted.length === 0) return null;

  // Throw clean Russian domain error OUTSIDE handleFirestoreError so raw JSON never leaks to UI
  if (expectedChunkCount && expectedChunkCount > 0 && sorted.length < expectedChunkCount) {
    throw new Error(
      `В облаке сохранена только часть видео (${sorted.length} из ${expectedChunkCount} частей). Нажмите «Открыть файл с устройства», чтобы посмотреть и дозагрузить его.`,
    );
  }

  const parts: BlobPart[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const bytes = base64ChunkToBytes(sorted[i].data);
    parts.push(bytes as unknown as BlobPart);
    onProgress?.(Math.min(100, Math.round(((i + 1) / sorted.length) * 90) + 10));
  }

  const safeMime = sanitizeMimeType(mimeType) || 'video/mp4';
  const blob = new Blob(parts, { type: safeMime });
  await saveVideoBlob(videoId, blob).catch(() => {});
  return blob;
}

export async function deleteCloudVideo(
  uid: string,
  videoId: string,
  chunkCount = 0,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(videoId)) return;
  const path = `users/${uid}/videos/${videoId}`;
  try {
    if (chunkCount > 0) {
      await deletePersonalVideoChunks(uid, videoId, chunkCount).catch(() => {});
    }
    await deleteDoc(doc(db, 'users', uid, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToPublishedHistory(
  uid: string,
  onChange: (items: PublishedHistoryItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/publishedHistory`;
  const q = query(
    collection(db, 'users', uid, 'publishedHistory'),
    where('ownerId', '==', uid),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PublishedHistoryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawMap =
          data.publishedPlatforms && typeof data.publishedPlatforms === 'object'
            ? (data.publishedPlatforms as Record<string, unknown>)
            : {};
        const cleanMap: PlatformPublishMap = {};
        for (const [k, v] of Object.entries(rawMap)) {
          if (typeof v === 'string' && v.length > 0) cleanMap[k] = v;
        }
        const deletedAt =
          typeof data.deletedAt === 'string' ? data.deletedAt : new Date().toISOString();
        const publishedAt =
          typeof data.publishedAt === 'string' ? data.publishedAt : deletedAt;

        return {
          id: d.id,
          title: clampString(data.title, MAX_TITLE) || 'Видео',
          sourceType: data.sourceType === 'url' ? 'url' : 'file',
          videoUrl:
            data.sourceType === 'url' && typeof data.videoUrl === 'string' && isSafeHttpUrl(data.videoUrl)
              ? clampString(data.videoUrl, MAX_VIDEO_URL)
              : undefined,
          fileName: sanitizeFileName(data.fileName),
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
          durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
          contentHash: typeof data.contentHash === 'string' ? clampString(data.contentHash, MAX_CONTENT_HASH) : undefined,
          publishedPlatforms: cleanMap,
          publishedAt,
          deletedAt,
        };
      });
      onChange(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function addPublishedHistoryEntry(
  uid: string,
  entry: PublishedHistoryItem,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(entry.id)) return;
  const path = `users/${uid}/publishedHistory/${entry.id}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: clampString(entry.title, MAX_TITLE) || 'Видео',
    sourceType: entry.sourceType === 'url' ? 'url' : 'file',
    publishedPlatforms: clampPlatformMap(entry.publishedPlatforms),
    publishedAt: clampIsoDate(entry.publishedAt),
    deletedAt: clampIsoDate(entry.deletedAt),
    createdAt: serverTimestamp(),
  };

  if (entry.sourceType === 'url' && entry.videoUrl && isSafeHttpUrl(entry.videoUrl)) {
    payload.videoUrl = clampString(entry.videoUrl, MAX_VIDEO_URL);
  }
  if (entry.sourceType === 'file') {
    if (entry.fileName) payload.fileName = clampString(entry.fileName, MAX_FILE_NAME);
    if (typeof entry.fileSize === 'number' && entry.fileSize >= 0 && entry.fileSize <= MAX_FILE_SIZE) {
      payload.fileSize = Math.round(entry.fileSize);
    }
  }
  if (
    typeof entry.durationSec === 'number' &&
    Number.isFinite(entry.durationSec) &&
    entry.durationSec >= 0 &&
    entry.durationSec <= MAX_DURATION_SEC
  ) {
    payload.durationSec = entry.durationSec;
  }
  if (entry.contentHash) {
    payload.contentHash = clampString(entry.contentHash, MAX_CONTENT_HASH);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'publishedHistory', entry.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePublishedHistoryEntry(
  uid: string,
  historyId: string,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(historyId)) return;
  const path = `users/${uid}/publishedHistory/${historyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'publishedHistory', historyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

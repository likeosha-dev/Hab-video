import { inferVideoMimeType } from './videoHelpers';

const DB_NAME = 'kadr_video_hub_db';
const DB_VERSION = 2;
const STORE_NAME = 'video_files';
const THUMB_STORE = 'video_thumbnails';

export const THUMBNAIL_VERSION = 2;

interface StoredThumbnail {
  dataUrl: string;
  v: number;
}

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openVideoDb(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(THUMB_STORE)) {
        db.createObjectStore(THUMB_STORE);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
      };
      db.onclose = () => {
        cachedDbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error ?? new Error('Не удалось открыть локальное хранилище видео'));
    };
  });
  return cachedDbPromise;
}

/**
 * Materializes OS-backed File handles (common on Android content:// pickers) into a standalone
 * in-memory Blob before saving to IndexedDB so revoked picker permissions never break later playback.
 */
async function materializePersistentBlob(blob: Blob, fileName?: string): Promise<Blob> {
  const safeType = inferVideoMimeType(fileName, blob.type);
  const needsCopy =
    (typeof File !== 'undefined' && blob instanceof File) || !blob.type || blob.type !== safeType;
  if (!needsCopy) return blob;

  // Read in 4 MB slices on mobile up to 64 MB so revoked content:// handles stay readable
  // without exhausting RAM on budget Android devices.
  const SLICE_SIZE = 4 * 1024 * 1024;
  if (blob.size <= 64 * 1024 * 1024) {
    try {
      const parts: BlobPart[] = [];
      for (let offset = 0; offset < blob.size; offset += SLICE_SIZE) {
        const end = Math.min(blob.size, offset + SLICE_SIZE);
        const buf = await blob.slice(offset, end).arrayBuffer();
        parts.push(buf);
      }
      return new Blob(parts, { type: safeType });
    } catch {
      return new Blob([blob], { type: safeType });
    }
  }
  return new Blob([blob], { type: safeType });
}

export async function isBlobReadable(blob: Blob | null | undefined): Promise<boolean> {
  if (!blob || blob.size <= 0) return false;
  try {
    const head = await blob.slice(0, Math.min(64, blob.size)).arrayBuffer();
    return head.byteLength > 0;
  } catch {
    return false;
  }
}

export async function saveVideoBlob(id: string, blob: Blob, fileName?: string): Promise<void> {
  const fallbackName =
    fileName ?? (typeof File !== 'undefined' && blob instanceof File ? blob.name : undefined);
  const persistentBlob = await materializePersistentBlob(blob, fallbackName);
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(persistentBlob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Не удалось сохранить видеофайл'));
  });
}

export async function getVideoBlob(id: string): Promise<Blob | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error('Не удалось загрузить видеофайл'));
  });
}

export async function getStoredVideoBlobKeys(): Promise<Set<string>> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAllKeys();
    request.onsuccess = () => {
      const keys = new Set<string>();
      for (const key of request.result) {
        if (typeof key === 'string') keys.add(key);
      }
      resolve(keys);
    };
    request.onerror = () => reject(request.error ?? new Error('Не удалось прочитать список локальных видео'));
  });
}

export async function saveVideoThumbnail(id: string, dataUrl: string): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readwrite');
    const store = tx.objectStore(THUMB_STORE);
    const entry: StoredThumbnail = { dataUrl, v: THUMBNAIL_VERSION };
    store.put(entry, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Не удалось сохранить обложку видео'));
  });
}

export async function getVideoThumbnail(id: string): Promise<StoredThumbnail | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readonly');
    const store = tx.objectStore(THUMB_STORE);
    const request = store.get(id);
    request.onsuccess = () => {
      const val = request.result as StoredThumbnail | string | undefined;
      if (!val) {
        resolve(null);
        return;
      }
      if (typeof val === 'string') {
        resolve({ dataUrl: val, v: 1 });
        return;
      }
      resolve(val);
    };
    request.onerror = () => reject(request.error ?? new Error('Не удалось загрузить обложку видео'));
  });
}

export async function deleteVideoBlob(id: string): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, THUMB_STORE], 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.objectStore(THUMB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Не удалось удалить видеофайл'));
  });
}

export async function purgeGroupVideoCaches(groupId?: string): Promise<void> {
  const prefix = groupId ? `group_${groupId}_` : 'group_';
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, THUMB_STORE], 'readwrite');
    for (const storeName of [STORE_NAME, THUMB_STORE]) {
      const store = tx.objectStore(storeName);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Не удалось очистить кэш группы'));
  });
}

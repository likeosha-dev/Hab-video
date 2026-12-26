const DB_NAME = 'kadr_video_hub_db';
const DB_VERSION = 2;
const STORE_NAME = 'video_files';
const THUMB_STORE = 'video_thumbnails';

export const THUMBNAIL_VERSION = 2;

interface StoredThumbnail {
  dataUrl: string;
  v: number;
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Не удалось открыть локальное хранилище видео'));
  });
}

export async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(blob, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Не удалось сохранить видеофайл'));
    };
  });
}

export async function getVideoBlob(id: string): Promise<Blob | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => {
      db.close();
      resolve((request.result as Blob | undefined) ?? null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Не удалось загрузить видеофайл'));
    };
  });
}

export async function saveVideoThumbnail(id: string, dataUrl: string): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readwrite');
    const store = tx.objectStore(THUMB_STORE);
    const entry: StoredThumbnail = { dataUrl, v: THUMBNAIL_VERSION };
    store.put(entry, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Не удалось сохранить обложку видео'));
    };
  });
}

export async function getVideoThumbnail(id: string): Promise<StoredThumbnail | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readonly');
    const store = tx.objectStore(THUMB_STORE);
    const request = store.get(id);
    request.onsuccess = () => {
      db.close();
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
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Не удалось загрузить обложку видео'));
    };
  });
}

export async function deleteVideoBlob(id: string): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, THUMB_STORE], 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.objectStore(THUMB_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Не удалось удалить видеофайл'));
    };
  });
}

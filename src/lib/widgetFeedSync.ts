import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface WidgetFeedSnapshot {
  totalVideos: number;
  publishedVideos: number;
  unpublishedVideos: number;
  groupsCount: number;
  invitesCount: number;
  totalSizeLabel: string;
  totalDurationLabel: string;
  latestTitle: string;
}

export interface PrivateWidgetConfig {
  token: string;
  includeLatestTitle: boolean;
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

export function isValidWidgetToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

/**
 * Generates a cryptographically random 256-bit base64url token (43 chars).
 */
export function generateWidgetToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function clampInt(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.floor(value));
}

function clampText(value: string, maxLen: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function buildFeedPayload(
  uid: string,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
) {
  return {
    ownerUid: uid,
    totalVideos: clampInt(snapshot.totalVideos, 100_000),
    publishedVideos: clampInt(snapshot.publishedVideos, 100_000),
    unpublishedVideos: clampInt(snapshot.unpublishedVideos, 100_000),
    groupsCount: clampInt(snapshot.groupsCount, 10_000),
    invitesCount: clampInt(snapshot.invitesCount, 10_000),
    totalSizeLabel: clampText(snapshot.totalSizeLabel, 40),
    totalDurationLabel: clampText(snapshot.totalDurationLabel, 40),
    latestTitle: includeLatestTitle ? clampText(snapshot.latestTitle, 140) : '',
    updatedAt: serverTimestamp(),
  };
}

export function serializeWidgetSnapshot(
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): string {
  return JSON.stringify({
    totalVideos: clampInt(snapshot.totalVideos, 100_000),
    publishedVideos: clampInt(snapshot.publishedVideos, 100_000),
    unpublishedVideos: clampInt(snapshot.unpublishedVideos, 100_000),
    groupsCount: clampInt(snapshot.groupsCount, 10_000),
    invitesCount: clampInt(snapshot.invitesCount, 10_000),
    totalSizeLabel: clampText(snapshot.totalSizeLabel, 40),
    totalDurationLabel: clampText(snapshot.totalDurationLabel, 40),
    latestTitle: includeLatestTitle ? clampText(snapshot.latestTitle, 140) : '',
  });
}

export function buildWidgetFeedUrl(token: string): string {
  return `${window.location.origin}/api/widget/${token}`;
}

export async function loadMyWidgetConfig(uid: string): Promise<PrivateWidgetConfig | null> {
  const path = `users/${uid}/privateWidgetConfig/main`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const token = typeof data.token === 'string' ? data.token : '';
    if (!isValidWidgetToken(token)) return null;
    return {
      token,
      includeLatestTitle: data.includeLatestTitle === true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function createOrRotateWidgetFeed(
  uid: string,
  prevToken: string | null,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): Promise<PrivateWidgetConfig> {
  const newToken = generateWidgetToken();
  const feedPath = `widgetFeeds/${newToken}`;
  const configPath = `users/${uid}/privateWidgetConfig/main`;

  try {
    await setDoc(doc(db, 'widgetFeeds', newToken), buildFeedPayload(uid, snapshot, includeLatestTitle));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, feedPath);
    throw error;
  }

  try {
    await setDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'), {
      ownerUid: uid,
      token: newToken,
      includeLatestTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Best-effort cleanup of orphaned feed if config save failed
    try {
      await deleteDoc(doc(db, 'widgetFeeds', newToken));
    } catch {
      // Ignore cleanup errors
    }
    handleFirestoreError(error, OperationType.WRITE, configPath);
    throw error;
  }

  if (prevToken && prevToken !== newToken && isValidWidgetToken(prevToken)) {
    try {
      await deleteDoc(doc(db, 'widgetFeeds', prevToken));
    } catch {
      // Old feed may already be deleted; ignore cleanup errors
    }
  }

  return { token: newToken, includeLatestTitle };
}

export async function updateWidgetFeedTitlePref(
  uid: string,
  token: string,
  includeLatestTitle: boolean,
  snapshot: WidgetFeedSnapshot,
): Promise<void> {
  if (!isValidWidgetToken(token)) return;
  const configPath = `users/${uid}/privateWidgetConfig/main`;
  const feedPath = `widgetFeeds/${token}`;
  try {
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'), {
        ownerUid: uid,
        token,
        includeLatestTitle,
        updatedAt: serverTimestamp(),
      }),
      setDoc(doc(db, 'widgetFeeds', token), buildFeedPayload(uid, snapshot, includeLatestTitle)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${configPath} | ${feedPath}`);
    throw error;
  }
}

export async function updateWidgetFeedSnapshot(
  uid: string,
  token: string,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): Promise<void> {
  if (!isValidWidgetToken(token)) return;
  const feedPath = `widgetFeeds/${token}`;
  try {
    await setDoc(doc(db, 'widgetFeeds', token), buildFeedPayload(uid, snapshot, includeLatestTitle));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, feedPath);
    throw error;
  }
}

export async function disableWidgetFeed(uid: string, token: string): Promise<void> {
  const feedPath = `widgetFeeds/${token}`;
  const configPath = `users/${uid}/privateWidgetConfig/main`;

  if (isValidWidgetToken(token)) {
    try {
      await deleteDoc(doc(db, 'widgetFeeds', token));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, feedPath);
      throw error;
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, configPath);
    throw error;
  }
}

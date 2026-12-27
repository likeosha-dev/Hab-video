import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppNotification, AppNotificationType } from '../types/video';
import {
  getOrCreateDeviceId,
  sendPushToServer,
  type SerializedPushSubscription,
} from '../utils/notifications';
import { generateId } from '../utils/videoHelpers';
import { db, handleFirestoreError, OperationType } from './firebase';

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

function isValidDocId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function clampString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

const VALID_TYPES = new Set<AppNotificationType>([
  'group_upload_started',
  'group_blocked',
  'group_unblocked',
  'group_permissions',
  'group_kicked',
]);

export interface CreateNotificationInput {
  recipientUid: string;
  type: AppNotificationType;
  groupId: string;
  groupName: string;
  fromUid: string;
  fromName: string;
  title: string;
  body: string;
  details?: string;
  reason?: string;
  videoTitle?: string;
}

export function buildNotificationDocData(input: CreateNotificationInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    recipientUid: input.recipientUid,
    type: input.type,
    groupId: input.groupId,
    groupName: clampString(input.groupName, 80) || 'Группа',
    fromUid: input.fromUid,
    fromName: clampString(input.fromName, 100) || 'Участник',
    title: clampString(input.title, 140) || 'Уведомление',
    body: clampString(input.body, 300) || 'Новое событие в группе',
    read: false,
    createdAt: serverTimestamp(),
  };

  const cleanDetails = clampString(input.details, 400);
  if (cleanDetails) payload.details = cleanDetails;

  const cleanReason = clampString(input.reason, 500);
  if (cleanReason) payload.reason = cleanReason;

  const cleanVideoTitle = clampString(input.videoTitle, 140);
  if (cleanVideoTitle) payload.videoTitle = cleanVideoTitle;

  return payload;
}

export async function sendUserNotification(input: CreateNotificationInput): Promise<void> {
  if (
    !isValidDocId(input.recipientUid) ||
    !isValidDocId(input.groupId) ||
    !isValidDocId(input.fromUid) ||
    input.recipientUid === input.fromUid
  ) {
    return;
  }
  const notifId = generateId();
  const path = `users/${input.recipientUid}/notifications/${notifId}`;
  try {
    await setDoc(
      doc(db, 'users', input.recipientUid, 'notifications', notifId),
      buildNotificationDocData(input),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ===== Per-Group Web Push Subscriptions (for closed-app push notifications) =====

function getCoarseDeviceLabel(): string {
  if (typeof navigator === 'undefined' || typeof navigator.userAgent !== 'string') {
    return 'Browser';
  }
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Browser';
}

export async function syncPushSubscriptionToGroups(
  uid: string,
  groupIds: string[],
  sub: SerializedPushSubscription,
): Promise<void> {
  if (!isValidDocId(uid) || groupIds.length === 0) return;
  const deviceId = getOrCreateDeviceId();
  const subId = `${uid}_${deviceId}`;
  if (!isValidDocId(subId)) return;

  const deviceLabel = getCoarseDeviceLabel();
  const validGroupIds = Array.from(new Set(groupIds.filter(isValidDocId)));
  await Promise.all(
    validGroupIds.map(async (groupId) => {
      try {
        await setDoc(doc(db, 'groups', groupId, 'pushSubscriptions', subId), {
          uid,
          groupId,
          deviceId,
          endpoint: sub.endpoint.slice(0, 2000),
          p256dh: sub.keys.p256dh.slice(0, 300),
          auth: sub.keys.auth.slice(0, 150),
          userAgent: deviceLabel,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if user was removed/blocked from a group
      }
    }),
  );
}

export async function removePushSubscriptionFromGroup(
  groupId: string,
  uid: string,
): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(uid)) return;
  const deviceId = getOrCreateDeviceId();
  const subId = `${uid}_${deviceId}`;
  if (!isValidDocId(subId)) return;
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'pushSubscriptions', subId));
  } catch {
    // Non-fatal cleanup
  }
}

export async function removeMemberPushSubscriptions(
  groupId: string,
  memberUid: string,
): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(memberUid)) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'groups', groupId, 'pushSubscriptions'),
        where('groupId', '==', groupId),
        where('uid', '==', memberUid),
        limit(50),
      ),
    );
    if (snap.empty) return;
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
  } catch {
    // Non-fatal cleanup (owner-only in Firestore rules)
  }
}

export async function sendWebPushToGroupRecipients(params: {
  groupId: string;
  eventType: AppNotificationType;
  groupName: string;
  actorName: string;
  targetUids?: string[];
  excludeUid?: string;
  videoTitle?: string;
  videoCount?: number;
  source?: 'group' | 'personal_hub';
  details?: string;
  reason?: string;
}): Promise<number> {
  const {
    groupId,
    eventType,
    groupName,
    actorName,
    targetUids,
    excludeUid,
    videoTitle,
    videoCount,
    source,
    details,
    reason,
  } = params;
  if (!isValidDocId(groupId)) return 0;

  try {
    const snap = await getDocs(
      query(
        collection(db, 'groups', groupId, 'pushSubscriptions'),
        where('groupId', '==', groupId),
        limit(100),
      ),
    );
    if (snap.empty) return 0;

    const targetSet = targetUids ? new Set(targetUids) : null;
    const matchedDocs: Array<{
      id: string;
      endpoint: string;
      sub: SerializedPushSubscription;
    }> = [];

    for (const d of snap.docs) {
      const data = d.data();
      const subUid = typeof data.uid === 'string' ? data.uid : '';
      if (!subUid || subUid === excludeUid) continue;
      if (targetSet && !targetSet.has(subUid)) continue;

      const endpoint = typeof data.endpoint === 'string' ? data.endpoint.trim() : '';
      const p256dh = typeof data.p256dh === 'string' ? data.p256dh.trim() : '';
      const auth = typeof data.auth === 'string' ? data.auth.trim() : '';
      if (!endpoint.startsWith('https://') || !p256dh || !auth) continue;

      matchedDocs.push({
        id: d.id,
        endpoint,
        sub: { endpoint, keys: { p256dh, auth } },
      });
    }

    if (matchedDocs.length === 0) return 0;

    const result = await sendPushToServer({
      subscriptions: matchedDocs.map((m) => m.sub),
      groupId,
      eventType,
      groupName,
      actorName,
      videoTitle,
      videoCount,
      source,
      details,
      reason,
    });

    // Best-effort cleanup for expired endpoints (rules allow owner or self to delete)
    if (result.expiredEndpoints.length > 0) {
      const expiredSet = new Set(result.expiredEndpoints);
      const stale = matchedDocs.filter((m) => expiredSet.has(m.endpoint));
      await Promise.all(
        stale.map((m) =>
          deleteDoc(doc(db, 'groups', groupId, 'pushSubscriptions', m.id)).catch(() => {}),
        ),
      );
    }

    return result.sent;
  } catch {
    return 0;
  }
}

export async function notifyGroupUploadStarted(params: {
  groupId: string;
  groupName: string;
  fromUid: string;
  fromName: string;
  videoTitle: string;
  videoCount?: number;
  source?: 'group' | 'personal_hub';
  knownMemberUids?: string[];
}): Promise<number> {
  const {
    groupId,
    groupName,
    fromUid,
    fromName,
    videoTitle,
    videoCount = 1,
    source = 'group',
    knownMemberUids,
  } = params;
  if (!isValidDocId(groupId) || !isValidDocId(fromUid)) return 0;

  let recipients: string[] = [];
  if (knownMemberUids && knownMemberUids.length > 0) {
    recipients = knownMemberUids.filter((uid) => isValidDocId(uid) && uid !== fromUid);
  } else {
    try {
      const snap = await getDocs(
        query(collection(db, 'groups', groupId, 'members'), where('groupId', '==', groupId), limit(100)),
      );
      recipients = snap.docs
        .map((d) => ({ uid: d.id, blocked: d.data()?.isBlocked === true }))
        .filter((m) => isValidDocId(m.uid) && m.uid !== fromUid && !m.blocked)
        .map((m) => m.uid);
    } catch {
      return 0;
    }
  }

  const uniqueRecipients = Array.from(new Set(recipients));
  if (uniqueRecipients.length === 0) return 0;

  const safeGroupName = clampString(groupName, 80) || 'Группа';
  const safeFromName = clampString(fromName, 100) || 'Участник';
  const safeVideoTitle = clampString(videoTitle, 140) || 'Видео';
  const isFromHub = source === 'personal_hub';

  const title =
    videoCount > 1
      ? `Загрузка ${videoCount} видео в «${safeGroupName}»`
      : `Загрузка видео в «${safeGroupName}»`;

  const body =
    videoCount > 1
      ? `${safeFromName} начал(а) загрузку ${videoCount} видео ${isFromHub ? 'из личного хаба' : 'в группу'}.`
      : `${safeFromName} начал(а) загрузку «${safeVideoTitle}» ${isFromHub ? 'из личного хаба' : 'в группу'}.`;

  // Dispatch closed-app Web Push in parallel without blocking Firestore inbox writes
  void sendWebPushToGroupRecipients({
    groupId,
    eventType: 'group_upload_started',
    groupName: safeGroupName,
    actorName: safeFromName,
    targetUids: uniqueRecipients,
    excludeUid: fromUid,
    videoTitle: safeVideoTitle,
    videoCount,
    source,
  });

  try {
    let sent = 0;
    for (let i = 0; i < uniqueRecipients.length; i += 200) {
      const batch = writeBatch(db);
      for (const recipientUid of uniqueRecipients.slice(i, i + 200)) {
        const notifId = generateId();
        batch.set(
          doc(db, 'users', recipientUid, 'notifications', notifId),
          buildNotificationDocData({
            recipientUid,
            type: 'group_upload_started',
            groupId,
            groupName: safeGroupName,
            fromUid,
            fromName: safeFromName,
            title,
            body,
            videoTitle: safeVideoTitle,
          }),
        );
        sent += 1;
      }
      await batch.commit();
    }
    return sent;
  } catch {
    return 0;
  }
}

export function subscribeToMyNotifications(
  uid: string,
  onChange: (items: AppNotification[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    where('recipientUid', '==', uid),
    limit(100),
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: AppNotification[] = snap.docs
        .map((d): AppNotification | null => {
          const data = d.data();
          const rawType = typeof data.type === 'string' ? (data.type as AppNotificationType) : null;
          if (!rawType || !VALID_TYPES.has(rawType)) return null;

          const createdAtMs =
            data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : Date.now();
          const acknowledgedAtMs =
            data.acknowledgedAt && typeof data.acknowledgedAt.toMillis === 'function'
              ? data.acknowledgedAt.toMillis()
              : null;

          return {
            id: d.id,
            recipientUid: typeof data.recipientUid === 'string' ? data.recipientUid : uid,
            type: rawType,
            groupId: typeof data.groupId === 'string' ? data.groupId : '',
            groupName: clampString(data.groupName, 80) || 'Группа',
            fromUid: typeof data.fromUid === 'string' ? data.fromUid : '',
            fromName: clampString(data.fromName, 100) || 'Участник',
            title: clampString(data.title, 140) || 'Уведомление',
            body: clampString(data.body, 300),
            details: typeof data.details === 'string' && data.details.trim() ? data.details.trim() : undefined,
            reason: typeof data.reason === 'string' && data.reason.trim() ? data.reason.trim() : undefined,
            videoTitle:
              typeof data.videoTitle === 'string' && data.videoTitle.trim()
                ? data.videoTitle.trim()
                : undefined,
            read: data.read === true,
            createdAtMs,
            acknowledgedAtMs,
          };
        })
        .filter((item): item is AppNotification => item !== null)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      onChange(list);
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

export async function markNotificationRead(
  uid: string,
  notificationId: string,
  acknowledge = false,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(notificationId)) return;
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    const patch: Record<string, unknown> = { read: true };
    if (acknowledge) {
      patch.acknowledgedAt = serverTimestamp();
    }
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  notificationIds: string[],
): Promise<void> {
  if (!isValidDocId(uid) || notificationIds.length === 0) return;
  const validIds = notificationIds.filter(isValidDocId);
  const path = `users/${uid}/notifications`;
  try {
    for (let i = 0; i < validIds.length; i += 350) {
      const batch = writeBatch(db);
      for (const id of validIds.slice(i, i + 350)) {
        batch.update(doc(db, 'users', uid, 'notifications', id), {
          read: true,
          acknowledgedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserNotification(
  uid: string,
  notificationId: string,
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(notificationId)) return;
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserNotifications(
  uid: string,
  notificationIds: string[],
): Promise<void> {
  if (!isValidDocId(uid) || notificationIds.length === 0) return;
  const validIds = notificationIds.filter(isValidDocId);
  const path = `users/${uid}/notifications`;
  try {
    for (let i = 0; i < validIds.length; i += 350) {
      const batch = writeBatch(db);
      for (const id of validIds.slice(i, i + 350)) {
        batch.delete(doc(db, 'users', uid, 'notifications', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

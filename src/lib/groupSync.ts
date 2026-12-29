import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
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
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  EncryptedGroupPublishState,
  EncryptedGroupVideoMeta,
  GroupInvite,
  GroupMember,
  GroupPermissions,
  GroupRef,
  PlatformPublishMap,
  UserHandleProfile,
  VideoGroup,
  VideoItem,
  VideoPlatform,
} from '../types/video';
import {
  FULL_OWNER_PERMISSIONS,
  getVideoStorageKey,
} from '../types/video';
import {
  createGroupKeyCheck,
  decryptBytesWithKey,
  decryptJsonWithKey,
  deriveGroupKey,
  encryptBytesWithKey,
  encryptJsonWithKey,
  generateSaltBase64,
  validateStrongPassword,
  verifyGroupPassword,
} from '../utils/groupCrypto';
import {
  deleteVideoBlob,
  getVideoBlob,
  purgeGroupVideoCaches,
  saveVideoBlob,
  saveVideoThumbnail,
} from '../utils/videoDb';
import {
  compactThumbnailDataUrl,
  deriveStatusFromPlatforms,
  generateId,
  getPublishedPlatforms,
  isSafeHttpUrl,
} from '../utils/videoHelpers';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildNotificationDocData,
  removeMemberPushSubscriptions,
  removePushSubscriptionFromGroup,
  sendWebPushToGroupRecipients,
} from './notificationsSync';

export const GROUP_MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB (~205 encrypted chunks)
export const GROUP_CHUNK_SIZE = 500 * 1024; // 500 KB per encrypted Firestore chunk
const GROUP_MAX_CHUNKS = 220;
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const HANDLE_PATTERN = /^[a-zA-Z0-9._-]{3,40}$/;

function isValidDocId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function clampString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeGroupThumbnailDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function sanitizeVideoMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return 'video/mp4';
  const normalized = raw.split(';')[0].trim().toLowerCase();
  if (/^video\/(mp4|webm|ogg|quicktime|x-m4v|x-matroska)$/.test(normalized)) {
    return normalized;
  }
  return 'video/mp4';
}

function sanitizeFileName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .trim()
    .slice(0, 200);
  return cleaned || undefined;
}

export function normalizeHandleInput(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned.slice(0, 40);
}

export function isValidHandleFormat(raw: string): boolean {
  const clean = normalizeHandleInput(raw);
  return HANDLE_PATTERN.test(clean);
}

function buildDefaultHandleCandidate(user: User): string {
  const emailPrefix = (user.email?.split('@')[0] ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 16);
  const namePrefix = (user.displayName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 14);
  const base = emailPrefix.length >= 2 ? emailPrefix : namePrefix.length >= 2 ? namePrefix : 'kadr';
  const suffix = user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toLowerCase() || '0001';
  const combined = `${base}-${suffix}`.slice(0, 40);
  return combined.length >= 3 ? combined : `kadr-${suffix}`;
}

export async function ensureUserHandle(user: User): Promise<UserHandleProfile> {
  const displayName = clampString(user.displayName || 'Автор', 100) || 'Автор';
  const userRef = doc(db, 'users', user.uid);
  const userPath = `users/${user.uid}`;

  let existingHandle = '';
  try {
    const userSnap = await getDoc(userRef);
    const rawHandle = userSnap.data()?.handle;
    if (typeof rawHandle === 'string' && isValidHandleFormat(rawHandle)) {
      existingHandle = normalizeHandleInput(rawHandle);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingHandle) {
    const lower = existingHandle.toLowerCase();
    const handlePath = `handles/${lower}`;
    const handleRef = doc(db, 'handles', lower);
    try {
      const handleSnap = await getDoc(handleRef);
      if (!handleSnap.exists()) {
        await setDoc(handleRef, {
          uid: user.uid,
          handle: existingHandle,
          handleLower: lower,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
      return { uid: user.uid, handle: existingHandle, handleLower: lower, displayName };
    } catch {
      return { uid: user.uid, handle: existingHandle, handleLower: lower, displayName };
    }
  }

  const candidate = buildDefaultHandleCandidate(user);
  const fallback = `kadr-${user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toLowerCase()}`;
  const candidates = [candidate, fallback];

  for (const cand of candidates) {
    const lower = cand.toLowerCase();
    const handleRef = doc(db, 'handles', lower);
    try {
      const snap = await getDoc(handleRef);
      if (snap.exists() && snap.data()?.uid !== user.uid) {
        continue;
      }
      const batch = writeBatch(db);
      batch.set(handleRef, {
        uid: user.uid,
        handle: cand,
        handleLower: lower,
        displayName,
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        handle: cand,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { uid: user.uid, handle: cand, handleLower: lower, displayName };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `handles/${lower}`);
    }
  }

  const emergency = `kadr-${user.uid.slice(0, 12).toLowerCase()}`;
  return {
    uid: user.uid,
    handle: emergency,
    handleLower: emergency,
    displayName,
  };
}

export async function updateUserHandle(
  user: User,
  previousHandleLower: string | null,
  rawNextHandle: string,
): Promise<UserHandleProfile> {
  const clean = normalizeHandleInput(rawNextHandle);
  if (!HANDLE_PATTERN.test(clean)) {
    throw new Error('Кадр ID должен быть от 3 до 40 символов (латиница, цифры, ., _, -).');
  }

  const nextLower = clean.toLowerCase();
  const nextRef = doc(db, 'handles', nextLower);
  const displayName = clampString(user.displayName || 'Автор', 100) || 'Автор';

  try {
    const existingSnap = await getDoc(nextRef);
    if (existingSnap.exists() && existingSnap.data()?.uid !== user.uid) {
      throw new Error('Этот Кадр ID уже занят другим аккаунтом.');
    }

    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(nextRef, {
        handle: clean,
        displayName,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(nextRef, {
        uid: user.uid,
        handle: clean,
        handleLower: nextLower,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }

    if (previousHandleLower && previousHandleLower !== nextLower && HANDLE_PATTERN.test(previousHandleLower)) {
      const prevRef = doc(db, 'handles', previousHandleLower);
      const prevSnap = await getDoc(prevRef);
      if (prevSnap.exists() && prevSnap.data()?.uid === user.uid) {
        batch.delete(prevRef);
      }
    }

    batch.update(doc(db, 'users', user.uid), {
      handle: clean,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: user.uid,
      handle: clean,
      handleLower: nextLower,
      displayName,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Кадр ID')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `handles/${nextLower}`);
  }
}

export async function findUserByHandle(rawQuery: string): Promise<UserHandleProfile | null> {
  const clean = normalizeHandleInput(rawQuery);
  if (!HANDLE_PATTERN.test(clean)) return null;
  const lower = clean.toLowerCase();
  const path = `handles/${lower}`;
  try {
    const snap = await getDoc(doc(db, 'handles', lower));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (typeof data?.uid !== 'string' || typeof data?.handle !== 'string') return null;
    return {
      uid: data.uid,
      handle: data.handle,
      handleLower: lower,
      displayName: typeof data.displayName === 'string' ? data.displayName : data.handle,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToUserGroupRefs(
  uid: string,
  onChange: (refs: GroupRef[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/groupRefs`;
  const q = query(
    collection(db, 'users', uid, 'groupRefs'),
    where('uid', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const refs: GroupRef[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          groupId: typeof data.groupId === 'string' ? data.groupId : d.id,
          name: typeof data.name === 'string' ? data.name : 'Группа',
          role: data.role === 'owner' ? 'owner' : 'member',
          ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
        };
      });
      onChange(refs);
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

export async function loadGroupHeader(groupId: string): Promise<VideoGroup | null> {
  if (!isValidDocId(groupId)) return null;
  const path = `groups/${groupId}`;
  try {
    const snap = await getDoc(doc(db, 'groups', groupId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const createdAtMs =
      data.createdAt && typeof data.createdAt.toMillis === 'function'
        ? data.createdAt.toMillis()
        : Date.now();
    return {
      id: snap.id,
      name: typeof data.name === 'string' ? data.name : 'Группа',
      ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
      ownerName: typeof data.ownerName === 'string' ? data.ownerName : 'Создатель',
      kdfSalt: typeof data.kdfSalt === 'string' ? data.kdfSalt : '',
      keyCheck: typeof data.keyCheck === 'string' ? data.keyCheck : '',
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadMyGroupMemberPermissions(
  groupId: string,
  uid: string,
): Promise<GroupPermissions | null> {
  if (!isValidDocId(groupId) || !isValidDocId(uid)) return null;
  const path = `groups/${groupId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'groups', groupId, 'members', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.isBlocked === true) return null;
    if (data.role === 'owner') return FULL_OWNER_PERMISSIONS;
    const perms = (data.permissions ?? {}) as Partial<GroupPermissions>;
    return {
      canUpload: Boolean(perms.canUpload),
      canDownload: Boolean(perms.canDownload),
      canMarkStatus: Boolean(perms.canMarkStatus),
      canEdit: Boolean(perms.canEdit),
      canDelete: Boolean(perms.canDelete),
      canInvite: Boolean(perms.canInvite),
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      return null;
    }
    return null;
  }
}

export async function createEncryptedGroup(params: {
  user: User;
  myHandle: string;
  name: string;
  password: string;
}): Promise<{ group: VideoGroup; key: CryptoKey }> {
  const cleanName = clampString(params.name, 80);
  if (!cleanName) {
    throw new Error('Введите название группы.');
  }
  const strength = validateStrongPassword(params.password);
  if (!strength.valid) {
    throw new Error(
      'Пароль не соответствует требованиям безопасности (от 10 символов, заглавные, строчные, цифры и спецсимвол).',
    );
  }

  const groupId = generateId();
  const kdfSalt = generateSaltBase64();
  const key = await deriveGroupKey(params.password, kdfSalt);
  const keyCheck = await createGroupKeyCheck(key, groupId);
  const ownerName = clampString(params.user.displayName || 'Создатель', 100) || 'Создатель';
  const fallbackUid = params.user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase() || 'member';
  const cleanHandle = normalizeHandleInput(params.myHandle) || `kadr-${fallbackUid}`;

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId), {
    groupId,
    name: cleanName,
    ownerId: params.user.uid,
    ownerName,
    kdfSalt,
    keyCheck,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'groups', groupId, 'members', params.user.uid), {
    uid: params.user.uid,
    groupId,
    displayName: ownerName,
    handle: cleanHandle,
    role: 'owner',
    permissions: FULL_OWNER_PERMISSIONS,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.user.uid, 'groupRefs', groupId), {
    uid: params.user.uid,
    groupId,
    name: cleanName,
    role: 'owner',
    ownerId: params.user.uid,
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      group: {
        id: groupId,
        name: cleanName,
        ownerId: params.user.uid,
        ownerName,
        kdfSalt,
        keyCheck,
        createdAtMs: Date.now(),
      },
      key,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
  }
}

export async function unlockEncryptedGroup(
  group: VideoGroup,
  password: string,
): Promise<CryptoKey | null> {
  return verifyGroupPassword(password, group.kdfSalt, group.keyCheck, group.id);
}

export function subscribeToGroupMembers(
  groupId: string,
  onChange: (members: GroupMember[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `groups/${groupId}/members`;
  const q = query(
    collection(db, 'groups', groupId, 'members'),
    where('groupId', '==', groupId),
    limit(100),
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: GroupMember[] = snap.docs.map((d) => {
        const data = d.data();
        const perms = (data.permissions ?? {}) as Partial<GroupPermissions>;
        return {
          uid: typeof data.uid === 'string' ? data.uid : d.id,
          displayName: typeof data.displayName === 'string' ? data.displayName : 'Участник',
          handle: typeof data.handle === 'string' ? data.handle : '',
          role: data.role === 'owner' ? 'owner' : 'member',
          permissions: {
            canUpload: Boolean(perms.canUpload),
            canDownload: Boolean(perms.canDownload),
            canMarkStatus: Boolean(perms.canMarkStatus),
            canEdit: Boolean(perms.canEdit),
            canDelete: Boolean(perms.canDelete),
            canInvite: Boolean(perms.canInvite),
          },
          inviteId: typeof data.inviteId === 'string' ? data.inviteId : undefined,
          isBlocked: data.isBlocked === true,
          blockReason: typeof data.blockReason === 'string' && data.blockReason.trim() ? data.blockReason.trim() : undefined,
          blockedAt: typeof data.blockedAt === 'string' ? data.blockedAt : null,
        };
      });
      list.sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName, 'ru') : a.role === 'owner' ? -1 : 1));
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

export function subscribeToMyGroupMember(
  groupId: string,
  uid: string,
  onChange: (member: GroupMember | null) => void,
): Unsubscribe {
  if (!isValidDocId(groupId) || !isValidDocId(uid)) {
    onChange(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'groups', groupId, 'members', uid),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data();
      const perms = (data.permissions ?? {}) as Partial<GroupPermissions>;
      onChange({
        uid: typeof data.uid === 'string' ? data.uid : snap.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Участник',
        handle: typeof data.handle === 'string' ? data.handle : '',
        role: data.role === 'owner' ? 'owner' : 'member',
        permissions: {
          canUpload: Boolean(perms.canUpload),
          canDownload: Boolean(perms.canDownload),
          canMarkStatus: Boolean(perms.canMarkStatus),
          canEdit: Boolean(perms.canEdit),
          canDelete: Boolean(perms.canDelete),
          canInvite: Boolean(perms.canInvite),
        },
        inviteId: typeof data.inviteId === 'string' ? data.inviteId : undefined,
        isBlocked: data.isBlocked === true,
        blockReason: typeof data.blockReason === 'string' && data.blockReason.trim() ? data.blockReason.trim() : undefined,
        blockedAt: typeof data.blockedAt === 'string' ? data.blockedAt : null,
      });
    },
    () => {
      onChange(null);
    },
  );
}

const PERMISSION_LABELS_RU: Record<keyof GroupPermissions, string> = {
  canUpload: 'Добавлять видео',
  canDownload: 'Скачивать',
  canMarkStatus: 'Ставить пометки',
  canEdit: 'Редактировать',
  canDelete: 'Удалять',
  canInvite: 'Приглашать',
};

export function describePermissionChanges(
  prev: GroupPermissions,
  next: GroupPermissions,
): { granted: string[]; revoked: string[]; summary: string } {
  const granted: string[] = [];
  const revoked: string[] = [];
  (Object.keys(PERMISSION_LABELS_RU) as Array<keyof GroupPermissions>).forEach((key) => {
    if (!prev[key] && next[key]) granted.push(PERMISSION_LABELS_RU[key]);
    if (prev[key] && !next[key]) revoked.push(PERMISSION_LABELS_RU[key]);
  });
  const parts: string[] = [];
  if (granted.length > 0) parts.push(`Выдано: ${granted.join(', ')}`);
  if (revoked.length > 0) parts.push(`Забрано: ${revoked.join(', ')}`);
  return { granted, revoked, summary: parts.join('. ') };
}

export async function updateMemberPermissions(
  groupId: string,
  memberUid: string,
  permissions: GroupPermissions,
  notify?: {
    groupName: string;
    actorUid: string;
    actorName: string;
    previousPermissions: GroupPermissions;
    reason?: string;
  },
): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(memberUid)) return;
  const path = `groups/${groupId}/members/${memberUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'groups', groupId, 'members', memberUid), {
      permissions,
      updatedAt: serverTimestamp(),
    });

    let pushPayload: {
      groupName: string;
      actorName: string;
      details?: string;
      reason?: string;
    } | null = null;
    if (notify && isValidDocId(notify.actorUid) && notify.actorUid !== memberUid) {
      const diff = describePermissionChanges(notify.previousPermissions, permissions);
      if (diff.granted.length > 0 || diff.revoked.length > 0 || notify.reason?.trim()) {
        const safeGroupName = clampString(notify.groupName, 80) || 'Группа';
        const safeActorName = clampString(notify.actorName, 100) || 'Администратор';
        const title = `Изменены привилегии в «${safeGroupName}»`;
        const body =
          diff.granted.length > 0 && diff.revoked.length === 0
            ? `${safeActorName} выдал(а) вам новые привилегии в группе «${safeGroupName}».`
            : diff.revoked.length > 0 && diff.granted.length === 0
              ? `${safeActorName} забрал(а) у вас часть привилегий в группе «${safeGroupName}».`
              : `${safeActorName} изменил(а) ваши привилегии в группе «${safeGroupName}».`;
        const notifId = generateId();
        batch.set(
          doc(db, 'users', memberUid, 'notifications', notifId),
          buildNotificationDocData({
            recipientUid: memberUid,
            type: 'group_permissions',
            groupId,
            groupName: safeGroupName,
            fromUid: notify.actorUid,
            fromName: safeActorName,
            title,
            body,
            details: diff.summary || undefined,
            reason: notify.reason,
          }),
        );
        pushPayload = {
          groupName: safeGroupName,
          actorName: safeActorName,
          details: diff.summary || undefined,
          reason: notify.reason,
        };
      }
    }

    await batch.commit();

    if (pushPayload && notify) {
      void sendWebPushToGroupRecipients({
        groupId,
        eventType: 'group_permissions',
        groupName: pushPayload.groupName,
        actorName: pushPayload.actorName,
        targetUids: [memberUid],
        excludeUid: notify.actorUid,
        details: pushPayload.details,
        reason: pushPayload.reason,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGroupMemberBlocked(params: {
  groupId: string;
  groupName: string;
  memberUid: string;
  blocked: boolean;
  reason?: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const { groupId, groupName, memberUid, blocked, reason, actorUid, actorName } = params;
  if (!isValidDocId(groupId) || !isValidDocId(memberUid) || !isValidDocId(actorUid)) return;
  const path = `groups/${groupId}/members/${memberUid}`;
  const cleanReason = clampString(reason, 500);
  const safeGroupName = clampString(groupName, 80) || 'Группа';
  const safeActorName = clampString(actorName, 100) || 'Администратор';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'groups', groupId, 'members', memberUid), {
      isBlocked: blocked,
      blockReason: blocked && cleanReason ? cleanReason : null,
      blockedAt: blocked ? new Date().toISOString() : null,
      updatedAt: serverTimestamp(),
    });

    const title = blocked
      ? `Доступ к «${safeGroupName}» заблокирован`
      : `Доступ к «${safeGroupName}» восстановлен`;
    const body = blocked
      ? `${safeActorName} заблокировал(а) вас в группе «${safeGroupName}».`
      : `${safeActorName} снял(а) блокировку в группе «${safeGroupName}».`;

    if (actorUid !== memberUid) {
      const notifId = generateId();
      batch.set(
        doc(db, 'users', memberUid, 'notifications', notifId),
        buildNotificationDocData({
          recipientUid: memberUid,
          type: blocked ? 'group_blocked' : 'group_unblocked',
          groupId,
          groupName: safeGroupName,
          fromUid: actorUid,
          fromName: safeActorName,
          title,
          body,
          reason: cleanReason || undefined,
        }),
      );
    }

    await batch.commit();

    if (actorUid !== memberUid) {
      void sendWebPushToGroupRecipients({
        groupId,
        eventType: blocked ? 'group_blocked' : 'group_unblocked',
        groupName: safeGroupName,
        actorName: safeActorName,
        targetUids: [memberUid],
        excludeUid: actorUid,
        reason: cleanReason || undefined,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function kickGroupMember(
  groupId: string,
  memberUid: string,
  ownerUid?: string,
  notify?: {
    groupName: string;
    actorUid: string;
    actorName: string;
    reason?: string;
  },
): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(memberUid)) return;
  const path = `groups/${groupId}/members/${memberUid}`;
  try {
    const batch = writeBatch(db);
    if (notify && isValidDocId(notify.actorUid) && notify.actorUid !== memberUid) {
      const safeGroupName = clampString(notify.groupName, 80) || 'Группа';
      const safeActorName = clampString(notify.actorName, 100) || 'Администратор';
      const title = `Исключение из «${safeGroupName}»`;
      const body = `${safeActorName} исключил(а) вас из группы «${safeGroupName}».`;
      const notifId = generateId();
      batch.set(
        doc(db, 'users', memberUid, 'notifications', notifId),
        buildNotificationDocData({
          recipientUid: memberUid,
          type: 'group_kicked',
          groupId,
          groupName: safeGroupName,
          fromUid: notify.actorUid,
          fromName: safeActorName,
          title,
          body,
          reason: notify.reason,
        }),
      );
      // Dispatch push BEFORE deleting membership & push subscription doc
      void sendWebPushToGroupRecipients({
        groupId,
        eventType: 'group_kicked',
        groupName: safeGroupName,
        actorName: safeActorName,
        targetUids: [memberUid],
        excludeUid: notify.actorUid,
        reason: notify.reason,
      }).finally(() => {
        void removeMemberPushSubscriptions(groupId, memberUid);
      });
    }
    batch.delete(doc(db, 'groups', groupId, 'members', memberUid));
    batch.delete(doc(db, 'users', memberUid, 'groupRefs', groupId));
    await batch.commit();

    if (!notify || notify.actorUid === memberUid) {
      void removeMemberPushSubscriptions(groupId, memberUid);
    }

    if (ownerUid && isValidDocId(ownerUid)) {
      const inviteSnap = await getDocs(
        query(
          collection(db, 'invites'),
          where('groupId', '==', groupId),
          where('groupOwnerId', '==', ownerUid),
          where('toUid', '==', memberUid),
          limit(50),
        ),
      );
      if (!inviteSnap.empty) {
        const invBatch = writeBatch(db);
        for (const invDoc of inviteSnap.docs) {
          invBatch.delete(invDoc.ref);
        }
        await invBatch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function leaveEncryptedGroup(groupId: string, uid: string): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(uid)) return;
  const path = `groups/${groupId}/members/${uid}`;
  await removePushSubscriptionFromGroup(groupId, uid);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', uid));
    batch.delete(doc(db, 'users', uid, 'groupRefs', groupId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  await purgeGroupVideoCaches(groupId).catch(() => {});
}

export async function deleteEncryptedGroup(
  groupId: string,
  members: GroupMember[],
  videos: VideoItem[],
  ownerUid?: string,
): Promise<void> {
  if (!isValidDocId(groupId)) return;
  const path = `groups/${groupId}`;
  try {
    for (const video of videos) {
      await deleteGroupVideo(groupId, video.id, video.chunkCount ?? 0);
    }

    // Delete any remaining invites tied to this group so they cannot be redeemed later
    const effectiveOwnerUid = ownerUid || members.find((m) => m.role === 'owner')?.uid;
    if (effectiveOwnerUid && isValidDocId(effectiveOwnerUid)) {
      const inviteSnap = await getDocs(
        query(
          collection(db, 'invites'),
          where('groupId', '==', groupId),
          where('groupOwnerId', '==', effectiveOwnerUid),
          limit(100),
        ),
      );
      for (let i = 0; i < inviteSnap.docs.length; i += 350) {
        const invBatch = writeBatch(db);
        for (const d of inviteSnap.docs.slice(i, i + 350)) {
          invBatch.delete(d.ref);
        }
        await invBatch.commit();
      }
    }

    const ownerMember = members.find((m) => m.role === 'owner');
    const effectiveOwnerMemberUid =
      ownerMember?.uid ??
      (effectiveOwnerUid && isValidDocId(effectiveOwnerUid) ? effectiveOwnerUid : undefined);

    const refsToDelete = [
      ...members
        .filter((m) => m.role !== 'owner')
        .map((m) => doc(db, 'users', m.uid, 'groupRefs', groupId)),
      ...members
        .filter((m) => m.role !== 'owner')
        .map((m) => doc(db, 'groups', groupId, 'members', m.uid)),
    ];

    for (let i = 0; i < refsToDelete.length; i += 350) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 350)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    const finalBatch = writeBatch(db);
    if (effectiveOwnerMemberUid) {
      finalBatch.delete(doc(db, 'users', effectiveOwnerMemberUid, 'groupRefs', groupId));
      finalBatch.delete(doc(db, 'groups', groupId, 'members', effectiveOwnerMemberUid));
    }
    finalBatch.delete(doc(db, 'groups', groupId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  await purgeGroupVideoCaches(groupId).catch(() => {});
}

export function subscribeToIncomingInvites(
  uid: string,
  onChange: (invites: GroupInvite[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'invites';
  const q = query(collection(db, 'invites'), where('toUid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: GroupInvite[] = snap.docs
        .map((d) => {
          const data = d.data();
          const perms = (data.permissions ?? {}) as Partial<GroupPermissions>;
          return {
            id: d.id,
            groupId: String(data.groupId ?? ''),
            groupName: String(data.groupName ?? 'Группа'),
            groupOwnerId: String(data.groupOwnerId ?? ''),
            fromUid: String(data.fromUid ?? ''),
            fromName: String(data.fromName ?? 'Пользователь'),
            fromHandle: String(data.fromHandle ?? ''),
            toUid: String(data.toUid ?? ''),
            toHandle: String(data.toHandle ?? ''),
            kdfSalt: String(data.kdfSalt ?? ''),
            keyCheck: String(data.keyCheck ?? ''),
            permissions: {
              canUpload: Boolean(perms.canUpload),
              canDownload: Boolean(perms.canDownload),
              canMarkStatus: Boolean(perms.canMarkStatus),
              canEdit: Boolean(perms.canEdit),
              canDelete: Boolean(perms.canDelete),
              canInvite: Boolean(perms.canInvite),
            },
            status:
              data.status === 'accepted'
                ? ('accepted' as const)
                : data.status === 'declined'
                  ? ('declined' as const)
                  : ('pending' as const),
          };
        })
        .filter((inv) => inv.status === 'pending');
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

export function subscribeToGroupInvites(
  groupId: string,
  uid: string,
  isOwner: boolean,
  onChange: (invites: GroupInvite[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'invites';
  const q = isOwner
    ? query(
        collection(db, 'invites'),
        where('groupId', '==', groupId),
        where('groupOwnerId', '==', uid),
        limit(50),
      )
    : query(
        collection(db, 'invites'),
        where('groupId', '==', groupId),
        where('fromUid', '==', uid),
        limit(50),
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: GroupInvite[] = snap.docs
        .map((d) => {
          const data = d.data();
          const perms = (data.permissions ?? {}) as Partial<GroupPermissions>;
          return {
            id: d.id,
            groupId: String(data.groupId ?? ''),
            groupName: String(data.groupName ?? 'Группа'),
            groupOwnerId: String(data.groupOwnerId ?? ''),
            fromUid: String(data.fromUid ?? ''),
            fromName: String(data.fromName ?? 'Пользователь'),
            fromHandle: String(data.fromHandle ?? ''),
            toUid: String(data.toUid ?? ''),
            toHandle: String(data.toHandle ?? ''),
            kdfSalt: String(data.kdfSalt ?? ''),
            keyCheck: String(data.keyCheck ?? ''),
            permissions: {
              canUpload: Boolean(perms.canUpload),
              canDownload: Boolean(perms.canDownload),
              canMarkStatus: Boolean(perms.canMarkStatus),
              canEdit: Boolean(perms.canEdit),
              canDelete: Boolean(perms.canDelete),
              canInvite: Boolean(perms.canInvite),
            },
            status:
              data.status === 'accepted'
                ? ('accepted' as const)
                : data.status === 'declined'
                  ? ('declined' as const)
                  : ('pending' as const),
          };
        })
        .filter((inv) => inv.status === 'pending');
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

export async function sendGroupInvite(params: {
  group: VideoGroup;
  fromUser: User;
  fromHandle: string;
  toUser: UserHandleProfile;
  permissions: GroupPermissions;
}): Promise<GroupInvite> {
  if (params.toUser.uid === params.fromUser.uid) {
    throw new Error('Нельзя пригласить самого себя.');
  }
  const inviteId = generateId();
  const path = `invites/${inviteId}`;
  const fromName = clampString(params.fromUser.displayName || 'Участник', 100) || 'Участник';
  const fallbackFrom = params.fromUser.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase() || 'member';
  const fromHandle = normalizeHandleInput(params.fromHandle) || `kadr-${fallbackFrom}`;

  try {
    await setDoc(doc(db, 'invites', inviteId), {
      groupId: params.group.id,
      groupName: clampString(params.group.name, 80) || 'Группа',
      groupOwnerId: params.group.ownerId,
      fromUid: params.fromUser.uid,
      fromName,
      fromHandle,
      toUid: params.toUser.uid,
      toHandle: params.toUser.handle,
      kdfSalt: params.group.kdfSalt,
      keyCheck: params.group.keyCheck,
      permissions: params.permissions,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: inviteId,
      groupId: params.group.id,
      groupName: params.group.name,
      groupOwnerId: params.group.ownerId,
      fromUid: params.fromUser.uid,
      fromName,
      fromHandle,
      toUid: params.toUser.uid,
      toHandle: params.toUser.handle,
      kdfSalt: params.group.kdfSalt,
      keyCheck: params.group.keyCheck,
      permissions: params.permissions,
      status: 'pending',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptGroupInvite(params: {
  invite: GroupInvite;
  password: string;
  user: User;
  myHandle: string;
}): Promise<CryptoKey> {
  const key = await verifyGroupPassword(
    params.password,
    params.invite.kdfSalt,
    params.invite.keyCheck,
    params.invite.groupId,
  );
  if (!key) {
    throw new Error('Неверный пароль группы — проверьте пароль у создателя.');
  }

  const displayName = clampString(params.user.displayName || 'Участник', 100) || 'Участник';
  const fallbackAccept = params.user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase() || 'member';
  const cleanHandle = normalizeHandleInput(params.myHandle) || `kadr-${fallbackAccept}`;
  const path = `invites/${params.invite.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'invites', params.invite.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'groups', params.invite.groupId, 'members', params.user.uid), {
      uid: params.user.uid,
      groupId: params.invite.groupId,
      displayName,
      handle: cleanHandle,
      role: 'member',
      permissions: params.invite.permissions,
      inviteId: params.invite.id,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.user.uid, 'groupRefs', params.invite.groupId), {
      uid: params.user.uid,
      groupId: params.invite.groupId,
      name: clampString(params.invite.groupName, 80) || 'Группа',
      role: 'member',
      ownerId: params.invite.groupOwnerId,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return key;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function declineGroupInvite(inviteId: string): Promise<void> {
  if (!isValidDocId(inviteId)) return;
  const path = `invites/${inviteId}`;
  try {
    // Delete declined invite so kdfSalt / keyCheck are purged immediately
    await deleteDoc(doc(db, 'invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cancelGroupInvite(inviteId: string): Promise<void> {
  if (!isValidDocId(inviteId)) return;
  const path = `invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToGroupVideos(
  groupId: string,
  key: CryptoKey,
  onChange: (items: VideoItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `groups/${groupId}/videos`;
  const q = query(
    collection(db, 'groups', groupId, 'videos'),
    where('groupId', '==', groupId),
    limit(1000),
  );

  let latestSnapshotToken = 0;

  return onSnapshot(
    q,
    (snapshot) => {
      const token = ++latestSnapshotToken;
      void (async () => {
        const items = await Promise.all(
          snapshot.docs.map(async (d): Promise<VideoItem | null> => {
            const data = d.data();
            if (typeof data.encryptedMeta !== 'string' || typeof data.encryptedStatus !== 'string') {
              return null;
            }
            try {
              const [meta, state] = await Promise.all([
                decryptJsonWithKey<EncryptedGroupVideoMeta>(key, data.encryptedMeta),
                decryptJsonWithKey<EncryptedGroupPublishState>(key, data.encryptedStatus).catch(
                  (): EncryptedGroupPublishState => ({
                    status: 'draft',
                    publishedAt: null,
                    publishedPlatforms: {},
                  }),
                ),
              ]);
              const status = state.status === 'published' ? 'published' : 'draft';
              const rawPlatform = typeof meta.platform === 'string' ? meta.platform.trim().slice(0, 32) : '';
              const platform: VideoPlatform = /^[a-zA-Z0-9_-]{1,32}$/.test(rawPlatform)
                ? rawPlatform
                : 'telegram';
              const addedAt =
                typeof meta.addedAt === 'string' && meta.addedAt.length >= 10 && meta.addedAt.length <= 40
                  ? meta.addedAt
                  : new Date().toISOString();
              const publishedPlatforms = getPublishedPlatforms({
                status,
                platform,
                publishedAt: state.publishedAt ?? null,
                addedAt,
                publishedPlatforms: state.publishedPlatforms,
              });

              const safeThumb = sanitizeGroupThumbnailDataUrl(meta.thumbnailDataUrl);
              const safeVideoUrl =
                meta.sourceType === 'url' && typeof meta.videoUrl === 'string' && isSafeHttpUrl(meta.videoUrl)
                  ? clampString(meta.videoUrl, 1000)
                  : undefined;
              const safeMime = meta.sourceType === 'file' ? sanitizeVideoMimeType(meta.mimeType) : undefined;
              const safeName = meta.sourceType === 'file' ? sanitizeFileName(meta.fileName) : undefined;

              if (safeThumb) {
                void saveVideoThumbnail(getVideoStorageKey(d.id, groupId), safeThumb).catch(
                  () => {},
                );
              }

              return {
                id: d.id,
                title: clampString(meta.title, 140) || 'Видео',
                caption: clampString(meta.caption, 2000),
                sourceType: meta.sourceType === 'url' ? 'url' : 'file',
                videoUrl: safeVideoUrl,
                fileName: safeName,
                fileSize: typeof meta.fileSize === 'number' ? meta.fileSize : undefined,
                mimeType: safeMime,
                durationSec: typeof meta.durationSec === 'number' ? meta.durationSec : undefined,
                contentHash: typeof meta.contentHash === 'string' ? clampString(meta.contentHash, 128) : undefined,
                thumbnailDataUrl: safeThumb,
                platform,
                tags: Array.isArray(meta.tags)
                  ? meta.tags
                      .filter((t): t is string => typeof t === 'string')
                      .map((t) => t.trim().slice(0, 40))
                      .filter(Boolean)
                      .slice(0, 8)
                  : [],
                status,
                addedAt,
                publishedAt: state.publishedAt ?? null,
                publishedPlatforms,
                uploaderName: clampString(meta.uploaderName, 100) || undefined,
                chunkCount: typeof data.chunkCount === 'number' ? data.chunkCount : meta.chunkCount ?? 0,
              };
            } catch {
              return null;
            }
          }),
        );
        const decrypted = items.filter((item): item is VideoItem => item !== null);
        if (token === latestSnapshotToken) {
          onChange(decrypted);
        }
      })();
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

async function buildEncryptedPayloads(
  key: CryptoKey,
  item: VideoItem,
  uploaderName: string,
  chunkCount: number,
): Promise<{ encryptedMeta: string; encryptedStatus: string }> {
  const compactThumb = await compactThumbnailDataUrl(item.thumbnailDataUrl);
  const meta: EncryptedGroupVideoMeta = {
    title: clampString(item.title, 140) || 'Видео',
    caption: clampString(item.caption, 2000),
    sourceType: item.sourceType === 'url' ? 'url' : 'file',
    videoUrl: item.sourceType === 'url' ? item.videoUrl : undefined,
    fileName: item.sourceType === 'file' ? item.fileName : undefined,
    fileSize: item.sourceType === 'file' ? item.fileSize : undefined,
    mimeType: item.sourceType === 'file' ? item.mimeType : undefined,
    durationSec: item.durationSec,
    contentHash: item.contentHash,
    thumbnailDataUrl: compactThumb,
    platform: item.platform || 'telegram',
    tags: item.tags.slice(0, 8),
    addedAt: item.addedAt || new Date().toISOString(),
    chunkCount,
    uploaderName: clampString(uploaderName, 100),
  };

  const state: EncryptedGroupPublishState = {
    status: item.status === 'published' ? 'published' : 'draft',
    publishedAt: item.publishedAt ?? null,
    publishedPlatforms: getPublishedPlatforms(item),
  };

  const [encryptedMeta, encryptedStatus] = await Promise.all([
    encryptJsonWithKey(key, meta),
    encryptJsonWithKey(key, state),
  ]);

  return { encryptedMeta, encryptedStatus };
}

export async function uploadEncryptedGroupVideo(params: {
  groupId: string;
  key: CryptoKey;
  item: VideoItem;
  uid: string;
  uploaderName: string;
  fileBlob?: Blob | null;
  cacheLocally?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<void> {
  const { groupId, key, item, uid, uploaderName, fileBlob, cacheLocally = true, onProgress } = params;
  if (!isValidDocId(groupId) || !isValidDocId(item.id)) return;

  if (fileBlob && fileBlob.size > GROUP_MAX_FILE_BYTES) {
    throw new Error('Для зашифрованного облака группы максимальный размер файла — 100 МБ.');
  }

  const chunkCount =
    item.sourceType === 'file' && fileBlob ? Math.max(1, Math.ceil(fileBlob.size / GROUP_CHUNK_SIZE)) : 0;

  const { encryptedMeta, encryptedStatus } = await buildEncryptedPayloads(
    key,
    item,
    uploaderName,
    chunkCount,
  );

  const videoPath = `groups/${groupId}/videos/${item.id}`;
  try {
    await setDoc(doc(db, 'groups', groupId, 'videos', item.id), {
      groupId,
      uploaderId: uid,
      updatedBy: uid,
      encryptedMeta,
      encryptedStatus,
      chunkCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    onProgress?.(chunkCount === 0 ? 100 : 5);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, videoPath);
  }

  if (item.sourceType === 'file' && fileBlob && chunkCount > 0) {
    const uploadedChunkIndices: number[] = [];
    let completed = 0;
    let firstError: unknown = null;
    let nextIdx = 0;
    const concurrency = Math.min(4, chunkCount);

    const uploadWorker = async () => {
      while (firstError === null) {
        const idx = nextIdx++;
        if (idx >= chunkCount) return;

        const start = idx * GROUP_CHUNK_SIZE;
        const end = Math.min(fileBlob.size, start + GROUP_CHUNK_SIZE);
        const sliceBuffer = await fileBlob.slice(start, end).arrayBuffer();
        const cipher = await encryptBytesWithKey(key, sliceBuffer);

        let lastErr: unknown = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const batch = writeBatch(db);
            batch.set(doc(db, 'groups', groupId, 'videos', item.id, 'chunks', String(idx)), {
              groupId,
              videoId: item.id,
              chunkIndex: idx,
              uploaderId: uid,
              cipher,
              createdAt: serverTimestamp(),
            });
            await batch.commit();
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            if (attempt < 3) {
              await new Promise((resolve) => window.setTimeout(resolve, 500 * attempt));
            }
          }
        }
        if (lastErr !== null) {
          if (firstError === null) firstError = lastErr;
          return;
        }

        uploadedChunkIndices.push(idx);
        completed += 1;
        onProgress?.(Math.min(100, Math.round((completed / chunkCount) * 95) + 5));
      }
    };

    try {
      await Promise.all(Array.from({ length: concurrency }, () => uploadWorker()));
      if (firstError !== null) {
        throw firstError;
      }

      // Cache locally immediately so the uploader doesn't need to re-download when permitted
      if (cacheLocally) {
        await saveVideoBlob(getVideoStorageKey(item.id, groupId), fileBlob).catch(() => {});
      }
    } catch (error) {
      // Roll back partial upload cleanly
      try {
        for (let i = 0; i < uploadedChunkIndices.length; i += 350) {
          const rollback = writeBatch(db);
          for (const idx of uploadedChunkIndices.slice(i, i + 350)) {
            rollback.delete(doc(db, 'groups', groupId, 'videos', item.id, 'chunks', String(idx)));
          }
          await rollback.commit();
        }
        await deleteDoc(doc(db, 'groups', groupId, 'videos', item.id));
      } catch {
        // Ignore rollback failure
      }
      handleFirestoreError(error, OperationType.WRITE, `${videoPath}/chunks`);
    }
  }
}

export async function updateEncryptedGroupVideoMeta(params: {
  groupId: string;
  key: CryptoKey;
  uid: string;
  item: VideoItem;
  uploaderName: string;
  replacementBlob?: Blob | null;
  oldChunkCount?: number;
  cacheLocally?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<void> {
  const {
    groupId,
    key,
    uid,
    item,
    uploaderName,
    replacementBlob,
    oldChunkCount = 0,
    cacheLocally = true,
    onProgress,
  } = params;
  if (!isValidDocId(groupId) || !isValidDocId(item.id)) return;

  if (replacementBlob && replacementBlob.size > GROUP_MAX_FILE_BYTES) {
    throw new Error('Для зашифрованного облака группы максимальный размер файла — 100 МБ.');
  }

  let chunkCount = item.chunkCount ?? oldChunkCount;
  if (replacementBlob) {
    chunkCount = Math.max(1, Math.ceil(replacementBlob.size / GROUP_CHUNK_SIZE));
    await deleteGroupVideoChunks(groupId, item.id, oldChunkCount);

    let completed = 0;
    let firstError: unknown = null;
    let nextIdx = 0;
    const concurrency = Math.min(4, chunkCount);

    const uploadWorker = async () => {
      while (firstError === null) {
        const idx = nextIdx++;
        if (idx >= chunkCount) return;

        const start = idx * GROUP_CHUNK_SIZE;
        const end = Math.min(replacementBlob.size, start + GROUP_CHUNK_SIZE);
        const buf = await replacementBlob.slice(start, end).arrayBuffer();
        const cipher = await encryptBytesWithKey(key, buf);

        let lastErr: unknown = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const batch = writeBatch(db);
            batch.set(doc(db, 'groups', groupId, 'videos', item.id, 'chunks', String(idx)), {
              groupId,
              videoId: item.id,
              chunkIndex: idx,
              uploaderId: uid,
              cipher,
              createdAt: serverTimestamp(),
            });
            await batch.commit();
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            if (attempt < 3) {
              await new Promise((resolve) => window.setTimeout(resolve, 500 * attempt));
            }
          }
        }
        if (lastErr !== null) {
          if (firstError === null) firstError = lastErr;
          return;
        }
        completed += 1;
        onProgress?.(Math.min(95, Math.round((completed / chunkCount) * 90)));
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => uploadWorker()));
    if (firstError !== null) {
      throw firstError;
    }

    if (cacheLocally) {
      await saveVideoBlob(getVideoStorageKey(item.id, groupId), replacementBlob).catch(() => {});
    }
  } else if (item.sourceType === 'url') {
    chunkCount = 0;
  }

  const { encryptedMeta, encryptedStatus } = await buildEncryptedPayloads(
    key,
    item,
    uploaderName,
    chunkCount,
  );

  const path = `groups/${groupId}/videos/${item.id}`;
  try {
    await updateDoc(doc(db, 'groups', groupId, 'videos', item.id), {
      encryptedMeta,
      encryptedStatus,
      chunkCount,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    onProgress?.(100);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEncryptedGroupVideoStatus(params: {
  groupId: string;
  key: CryptoKey;
  uid: string;
  videoId: string;
  status: 'draft' | 'published';
  publishedAt: string | null;
  publishedPlatforms: PlatformPublishMap;
}): Promise<void> {
  const { groupId, key, uid, videoId, status, publishedAt, publishedPlatforms } = params;
  if (!isValidDocId(groupId) || !isValidDocId(videoId)) return;

  const state: EncryptedGroupPublishState = {
    status,
    publishedAt: status === 'published' ? publishedAt : null,
    publishedPlatforms,
  };
  const encryptedStatus = await encryptJsonWithKey(key, state);
  const path = `groups/${groupId}/videos/${videoId}`;
  try {
    await updateDoc(doc(db, 'groups', groupId, 'videos', videoId), {
      encryptedStatus,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEncryptedGroupVideosStatusBatch(params: {
  groupId: string;
  key: CryptoKey;
  uid: string;
  updates: Array<{
    videoId: string;
    status: 'draft' | 'published';
    publishedAt: string | null;
    publishedPlatforms: PlatformPublishMap;
  }>;
}): Promise<void> {
  const { groupId, key, uid, updates } = params;
  if (!isValidDocId(groupId) || updates.length === 0) return;

  const prepared = await Promise.all(
    updates.map(async (u) => {
      const state: EncryptedGroupPublishState = {
        status: u.status,
        publishedAt: u.status === 'published' ? u.publishedAt : null,
        publishedPlatforms: u.publishedPlatforms,
      };
      return {
        videoId: u.videoId,
        encryptedStatus: await encryptJsonWithKey(key, state),
      };
    }),
  );

  const path = `groups/${groupId}/videos`;
  try {
    for (let i = 0; i < prepared.length; i += 350) {
      const batch = writeBatch(db);
      for (const entry of prepared.slice(i, i + 350)) {
        if (!isValidDocId(entry.videoId)) continue;
        batch.update(doc(db, 'groups', groupId, 'videos', entry.videoId), {
          encryptedStatus: entry.encryptedStatus,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function deleteGroupVideoChunks(
  groupId: string,
  videoId: string,
  expectedChunkCount = 0,
): Promise<void> {
  const path = `groups/${groupId}/videos/${videoId}/chunks`;
  try {
    const q = query(
      collection(db, 'groups', groupId, 'videos', videoId, 'chunks'),
      where('groupId', '==', groupId),
      where('videoId', '==', videoId),
      limit(GROUP_MAX_CHUNKS),
    );
    const snap = await getDocs(q);
    const refs = snap.docs.map((d) => d.ref);
    if (refs.length === 0 && expectedChunkCount > 0) {
      for (let i = 0; i < expectedChunkCount; i++) {
        refs.push(doc(db, 'groups', groupId, 'videos', videoId, 'chunks', String(i)));
      }
    }
    for (let i = 0; i < refs.length; i += 350) {
      const batch = writeBatch(db);
      for (const r of refs.slice(i, i + 350)) {
        batch.delete(r);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteGroupVideo(
  groupId: string,
  videoId: string,
  chunkCount = 0,
): Promise<void> {
  if (!isValidDocId(groupId) || !isValidDocId(videoId)) return;
  const path = `groups/${groupId}/videos/${videoId}`;
  await deleteGroupVideoChunks(groupId, videoId, chunkCount);
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  await deleteVideoBlob(getVideoStorageKey(videoId, groupId)).catch(() => {});
}

export async function downloadGroupVideoBlob(params: {
  groupId: string;
  videoId: string;
  key: CryptoKey;
  mimeType?: string;
  expectedChunkCount?: number;
  cacheLocally?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<Blob> {
  const {
    groupId,
    videoId,
    key,
    mimeType,
    expectedChunkCount,
    cacheLocally = true,
    onProgress,
  } = params;
  const storageKey = getVideoStorageKey(videoId, groupId);
  if (cacheLocally) {
    const cached = await getVideoBlob(storageKey);
    if (cached) {
      onProgress?.(100);
      return cached;
    }
  }

  const path = `groups/${groupId}/videos/${videoId}/chunks`;
  const q = query(
    collection(db, 'groups', groupId, 'videos', videoId, 'chunks'),
    where('groupId', '==', groupId),
    where('videoId', '==', videoId),
    limit(GROUP_MAX_CHUNKS),
  );
  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  let ordered = snap.docs
    .map((d) => {
      const data = d.data();
      return {
        chunkIndex: typeof data.chunkIndex === 'number' ? data.chunkIndex : Number(d.id) || 0,
        cipher: typeof data.cipher === 'string' ? data.cipher : '',
      };
    })
    .sort((a, b) => a.chunkIndex - b.chunkIndex);

  if (
    snap.metadata.fromCache &&
    (ordered.length === 0 ||
      (typeof expectedChunkCount === 'number' &&
        expectedChunkCount > 0 &&
        ordered.length !== expectedChunkCount))
  ) {
    try {
      const serverSnap = await getDocsFromServer(q);
      ordered = serverSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            chunkIndex: typeof data.chunkIndex === 'number' ? data.chunkIndex : Number(d.id) || 0,
            cipher: typeof data.cipher === 'string' ? data.cipher : '',
          };
        })
        .sort((a, b) => a.chunkIndex - b.chunkIndex);
    } catch {
      // Keep cached result for error check below
    }
  }

  if (ordered.length === 0) {
    throw new Error('Зашифрованные фрагменты видео не найдены в группе.');
  }

  if (typeof expectedChunkCount === 'number' && expectedChunkCount > 0 && ordered.length !== expectedChunkCount) {
    throw new Error(
      `В облаке группы есть только часть видео (${ordered.length} из ${expectedChunkCount} фрагментов).`,
    );
  }

  const buffers: ArrayBuffer[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i];
    if (entry.chunkIndex !== i || !entry.cipher) {
      throw new Error('Повреждён или нарушен порядок фрагмента видеофайла.');
    }
    const plain = await decryptBytesWithKey(key, entry.cipher);
    buffers.push(plain);
    onProgress?.(Math.round(((i + 1) / ordered.length) * 100));
  }

  const blob = new Blob(buffers, { type: sanitizeVideoMimeType(mimeType) });
  if (cacheLocally) {
    await saveVideoBlob(storageKey, blob).catch(() => {});
  }
  return blob;
}

export function deriveUpdatedGroupPublishState(
  video: VideoItem,
  platform: VideoPlatform,
  isPublished: boolean,
): EncryptedGroupPublishState {
  const currentMap = getPublishedPlatforms(video);
  const nextMap: PlatformPublishMap = {
    ...currentMap,
    [platform]: isPublished ? currentMap[platform] ?? new Date().toISOString() : null,
  };
  const { status, publishedAt } = deriveStatusFromPlatforms(nextMap);
  return { status, publishedAt, publishedPlatforms: nextMap };
}

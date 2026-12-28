import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FolderLock,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MailPlus,
  Pencil,
  Plus,
  Search,
  ShieldBan,
  ShieldCheck,
  Trash2,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  acceptGroupInvite,
  cancelGroupInvite,
  createEncryptedGroup,
  declineGroupInvite,
  deleteEncryptedGroup,
  describePermissionChanges,
  findUserByHandle,
  kickGroupMember,
  leaveEncryptedGroup,
  sendGroupInvite,
  setGroupMemberBlocked,
  updateMemberPermissions,
  updateUserHandle,
} from '../lib/groupSync';
import type {
  GroupInvite,
  GroupMember,
  GroupPermissions,
  GroupRef,
  UserHandleProfile,
  VideoGroup,
  VideoItem,
} from '../types/video';
import { DEFAULT_MEMBER_PERMISSIONS } from '../types/video';
import { validateStrongPassword, verifyGroupPassword } from '../utils/groupCrypto';
import { copyToClipboard } from '../utils/videoHelpers';
import { triggerFeedback } from '../utils/feedback';

interface GroupsModalProps {
  isOpen: boolean;
  user: User | null;
  myProfile: UserHandleProfile | null;
  groupRefs: GroupRef[];
  activeGroupId: string | null;
  activeGroupHeader: VideoGroup | null;
  activeGroupUnlocked: boolean;
  activeGroupMembers: GroupMember[];
  activeGroupVideos: VideoItem[];
  outgoingInvites: GroupInvite[];
  incomingInvites: GroupInvite[];
  myPermissions: GroupPermissions | null;
  signingIn: boolean;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onUpdateMyProfile: (next: UserHandleProfile) => void;
  onSelectWorkspace: (groupId: string | null) => void;
  onUnlockSuccess: (groupId: string, key: CryptoKey) => void;
  onLockGroup: (groupId: string) => void;
  onNotify: (msg: string) => void;
}

type ModalTab = 'groups' | 'invites' | 'create';

const PERMISSION_META: Array<{
  key: keyof GroupPermissions;
  shortLabel: string;
  hint: string;
}> = [
  { key: 'canUpload', shortLabel: 'Добавлять', hint: 'Загружать видео в группу' },
  { key: 'canDownload', shortLabel: 'Скачивать', hint: 'Скачивать и сохранять файлы' },
  { key: 'canMarkStatus', shortLabel: 'Пометки', hint: 'Помечать выложенным в соцсети' },
  { key: 'canEdit', shortLabel: 'Редактировать', hint: 'Менять названия, теги и посты' },
  { key: 'canDelete', shortLabel: 'Удалять', hint: 'Удалять видео из группы' },
  { key: 'canInvite', shortLabel: 'Приглашать', hint: 'Приглашать новых участников' },
];

export function GroupsModal({
  isOpen,
  user,
  myProfile,
  groupRefs,
  activeGroupId,
  activeGroupHeader,
  activeGroupUnlocked,
  activeGroupMembers,
  activeGroupVideos,
  outgoingInvites,
  incomingInvites,
  myPermissions,
  signingIn,
  onSignIn,
  onClose,
  onUpdateMyProfile,
  onSelectWorkspace,
  onUnlockSuccess,
  onLockGroup,
  onNotify,
}: GroupsModalProps) {
  const [tab, setTab] = useState<ModalTab>('groups');

  // Handle editing
  const [editingHandle, setEditingHandle] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [savingHandle, setSavingHandle] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Create group state
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [creating, setCreating] = useState(false);

  // Invite search state
  const [searchHandleQuery, setSearchHandleQuery] = useState('');
  const [searchingUser, setSearchingUser] = useState(false);
  const [foundUser, setFoundUser] = useState<UserHandleProfile | null>(null);
  const [searchEmptyMessage, setSearchEmptyMessage] = useState<string | null>(null);
  const [invitePermissions, setInvitePermissions] = useState<GroupPermissions>({
    ...DEFAULT_MEMBER_PERMISSIONS,
  });
  const [sendingInvite, setSendingInvite] = useState(false);

  // Incoming invite accept password prompt
  const [acceptingInviteId, setAcceptingInviteId] = useState<string | null>(null);
  const [invitePassword, setInvitePassword] = useState('');
  const [showInvitePwd, setShowInvitePwd] = useState(false);
  const [joiningInvite, setJoiningInvite] = useState(false);
  const [inviteFailedAttempts, setInviteFailedAttempts] = useState(0);
  const [inviteLockedUntil, setInviteLockedUntil] = useState(0);

  // Confirm & admin reason actions
  const [unlockGroupPassword, setUnlockGroupPassword] = useState('');
  const [showUnlockGroupPwd, setShowUnlockGroupPwd] = useState(false);
  const [unlockGroupError, setUnlockGroupError] = useState<string | null>(null);
  const [unlockGroupBusy, setUnlockGroupBusy] = useState(false);
  const [unlockFailedAttempts, setUnlockFailedAttempts] = useState(0);
  const [unlockLockedUntil, setUnlockLockedUntil] = useState(0);
  const [unlockLockTick, setUnlockLockTick] = useState(0);

  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);
  const [deleteGroupPassword, setDeleteGroupPassword] = useState('');
  const [showDeleteGroupPwd, setShowDeleteGroupPwd] = useState(false);
  const [deleteGroupError, setDeleteGroupError] = useState<string | null>(null);
  const [deleteGroupFailedAttempts, setDeleteGroupFailedAttempts] = useState(0);
  const [deleteGroupLockedUntil, setDeleteGroupLockedUntil] = useState(0);
  const [deleteLockTick, setDeleteLockTick] = useState(0);
  const [pendingAdminAction, setPendingAdminAction] = useState<{
    kind: 'block' | 'unblock' | 'kick' | 'permissions';
    member: GroupMember;
    draftPermissions?: GroupPermissions;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (error || deleteGroupError || unlockGroupError) {
      triggerFeedback('error');
    }
  }, [error, deleteGroupError, unlockGroupError]);

  useEffect(() => {
    if (unlockLockedUntil <= Date.now()) return;
    setUnlockLockTick(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setUnlockLockTick(now);
      if (now >= unlockLockedUntil) {
        window.clearInterval(id);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [unlockLockedUntil]);

  useEffect(() => {
    if (deleteGroupLockedUntil <= Date.now()) return;
    setDeleteLockTick(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setDeleteLockTick(now);
      if (now >= deleteGroupLockedUntil) {
        window.clearInterval(id);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [deleteGroupLockedUntil]);

  useEffect(() => {
    setInvitePermissions({ ...DEFAULT_MEMBER_PERMISSIONS });
    setUnlockGroupPassword('');
    setShowUnlockGroupPwd(false);
    setUnlockGroupError(null);
    setConfirmDeleteGroup(false);
    setDeleteGroupPassword('');
    setShowDeleteGroupPwd(false);
    setDeleteGroupError(null);
  }, [activeGroupId]);

  useEffect(() => {
    if (!activeGroupUnlocked) {
      setPendingAdminAction(null);
      setActionReason('');
      setFoundUser(null);
      setSearchEmptyMessage(null);
    }
  }, [activeGroupUnlocked]);

  useEffect(() => {
    if (!isOpen) {
      setNewPassword('');
      setConfirmPassword('');
      setInvitePassword('');
      setAcceptingInviteId(null);
      setShowNewPwd(false);
      setShowInvitePwd(false);
      setUnlockGroupPassword('');
      setShowUnlockGroupPwd(false);
      setUnlockGroupError(null);
      setConfirmDeleteGroup(false);
      setDeleteGroupPassword('');
      setShowDeleteGroupPwd(false);
      setDeleteGroupError(null);
      setPendingAdminAction(null);
      setActionReason('');
      return;
    }
    setError(null);
    setUnlockGroupPassword('');
    setShowUnlockGroupPwd(false);
    setUnlockGroupError(null);
    setConfirmDeleteGroup(false);
    setDeleteGroupPassword('');
    setShowDeleteGroupPwd(false);
    setDeleteGroupError(null);
    setPendingAdminAction(null);
    setActionReason('');
    setFoundUser(null);
    setSearchEmptyMessage(null);
    setEditingHandle(false);
    if (incomingInvites.length > 0 && !activeGroupId) {
      setTab('invites');
    } else {
      setTab('groups');
    }
  }, [isOpen, incomingInvites.length, activeGroupId]);

  if (!isOpen) return null;

  const isCreator = Boolean(user && activeGroupHeader && activeGroupHeader.ownerId === user.uid);
  const canInviteHere = Boolean(activeGroupUnlocked && (isCreator || myPermissions?.canInvite));
  const passwordStrength = validateStrongPassword(newPassword);
  const unlockGroupLockRemainingSec =
    unlockLockedUntil > Math.max(unlockLockTick, Date.now())
      ? Math.ceil((unlockLockedUntil - Math.max(unlockLockTick, Date.now())) / 1000)
      : 0;

  const handleCopyMyHandle = async () => {
    if (!myProfile?.handle) return;
    const ok = await copyToClipboard(myProfile.handle);
    if (ok) {
      triggerFeedback('success');
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } else {
      triggerFeedback('error');
    }
  };

  const handleSaveHandle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !myProfile) return;
    setError(null);
    setSavingHandle(true);
    try {
      const updated = await updateUserHandle(user, myProfile.handleLower, handleInput);
      onUpdateMyProfile(updated);
      setEditingHandle(false);
      onNotify(`Ваш Кадр ID обновлён: ${updated.handle}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось обновить Кадр ID.');
    } finally {
      setSavingHandle(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !myProfile) return;
    setError(null);

    if (!newName.trim()) {
      setError('Укажите название группы.');
      return;
    }
    if (!passwordStrength.valid) {
      setError('Пароль ещё недостаточно надёжный — выполните все 5 условий ниже.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setCreating(true);
    try {
      const { group, key } = await createEncryptedGroup({
        user,
        myHandle: myProfile.handle,
        name: newName,
        password: newPassword,
      });
      onUnlockSuccess(group.id, key);
      onSelectWorkspace(group.id);
      setNewName('');
      setNewPassword('');
      setConfirmPassword('');
      setTab('groups');
      onNotify(`Группа «${group.name}» создана и зашифрована.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать группу.');
    } finally {
      setCreating(false);
    }
  };

  const handleUnlockActiveGroupInModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId || !activeGroupHeader) return;
    const now = Date.now();
    if (unlockLockedUntil > now) {
      const waitSec = Math.ceil((unlockLockedUntil - now) / 1000);
      setUnlockGroupError(`Слишком много неверных попыток. Повторите через ${waitSec} сек.`);
      return;
    }
    if (!unlockGroupPassword) {
      setUnlockGroupError('Введите пароль группы.');
      return;
    }

    setUnlockGroupBusy(true);
    setUnlockGroupError(null);
    try {
      const key = await verifyGroupPassword(
        unlockGroupPassword,
        activeGroupHeader.kdfSalt,
        activeGroupHeader.keyCheck,
        activeGroupId,
      );
      if (!key) {
        const nextAttempts = unlockFailedAttempts + 1;
        setUnlockFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
          setUnlockLockedUntil(Date.now() + delayMs);
          setUnlockLockTick(Date.now());
          setUnlockGroupError(
            `Неверный пароль группы. Повторите через ${Math.ceil(delayMs / 1000)} сек.`,
          );
        } else {
          setUnlockGroupError('Неверный пароль группы.');
        }
        return;
      }

      setUnlockFailedAttempts(0);
      setUnlockLockedUntil(0);
      setUnlockGroupPassword('');
      setShowUnlockGroupPwd(false);
      onUnlockSuccess(activeGroupId, key);
      onNotify(`Группа «${activeGroupHeader.name}» расшифрована.`);
    } catch {
      setUnlockGroupError('Не удалось проверить пароль группы.');
    } finally {
      setUnlockGroupBusy(false);
    }
  };

  const handleSearchAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupUnlocked) {
      setError('Сначала войдите в группу с паролем.');
      return;
    }
    setError(null);
    setFoundUser(null);
    setSearchEmptyMessage(null);
    if (!searchHandleQuery.trim()) return;

    setSearchingUser(true);
    try {
      const result = await findUserByHandle(searchHandleQuery);
      if (!result) {
        setSearchEmptyMessage(
          'Аккаунт не найден. Проверьте точный Кадр ID (пользователь должен хотя бы раз войти в Кадр).',
        );
      } else if (user && result.uid === user.uid) {
        setSearchEmptyMessage('Это ваш собственный Кадр ID.');
      } else if (activeGroupMembers.some((m) => m.uid === result.uid)) {
        setSearchEmptyMessage(`Пользователь ${result.displayName} уже состоит в этой группе.`);
      } else if (outgoingInvites.some((inv) => inv.toUid === result.uid && inv.status === 'pending')) {
        setSearchEmptyMessage(`Пользователю ${result.displayName} уже отправлено активное приглашение.`);
      } else {
        setFoundUser(result);
      }
    } catch {
      setError('Не удалось выполнить поиск аккаунта.');
    } finally {
      setSearchingUser(false);
    }
  };

  const handleSendInvite = async () => {
    if (!activeGroupUnlocked) {
      setError('Сначала войдите в группу с паролем.');
      return;
    }
    if (!user || !myProfile || !activeGroupHeader || !foundUser) return;
    setError(null);
    setSendingInvite(true);
    const effectivePerms: GroupPermissions = isCreator
      ? invitePermissions
      : {
          canUpload: Boolean(invitePermissions.canUpload && myPermissions?.canUpload),
          canDownload: Boolean(invitePermissions.canDownload && myPermissions?.canDownload),
          canMarkStatus: Boolean(invitePermissions.canMarkStatus && myPermissions?.canMarkStatus),
          canEdit: Boolean(invitePermissions.canEdit && myPermissions?.canEdit),
          canDelete: Boolean(invitePermissions.canDelete && myPermissions?.canDelete),
          canInvite: Boolean(invitePermissions.canInvite && myPermissions?.canInvite),
        };
    try {
      await sendGroupInvite({
        group: activeGroupHeader,
        fromUser: user,
        fromHandle: myProfile.handle,
        toUser: foundUser,
        permissions: effectivePerms,
      });
      onNotify(`Приглашение отправлено пользователю ${foundUser.handle}.`);
      setFoundUser(null);
      setSearchHandleQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить приглашение.');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAcceptInviteSubmit = async (e: React.FormEvent, invite: GroupInvite) => {
    e.preventDefault();
    if (!user || !myProfile) return;
    setError(null);
    const now = Date.now();
    if (inviteLockedUntil > now) {
      setError(`Слишком много неверных попыток. Подождите ${Math.ceil((inviteLockedUntil - now) / 1000)} сек.`);
      return;
    }
    if (!invitePassword) {
      setError('Введите пароль группы, который сообщил создатель.');
      return;
    }
    setJoiningInvite(true);
    try {
      const key = await acceptGroupInvite({
        invite,
        password: invitePassword,
        user,
        myHandle: myProfile.handle,
      });
      setInviteFailedAttempts(0);
      setInviteLockedUntil(0);
      onUnlockSuccess(invite.groupId, key);
      onSelectWorkspace(invite.groupId);
      setAcceptingInviteId(null);
      setInvitePassword('');
      onNotify(`Вы вошли в зашифрованную группу «${invite.groupName}».`);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось войти в группу.';
      if (msg.includes('Неверный пароль')) {
        const nextAttempts = inviteFailedAttempts + 1;
        setInviteFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
          setInviteLockedUntil(Date.now() + delayMs);
          setError(`Неверный пароль группы. Повторите через ${Math.ceil(delayMs / 1000)} сек.`);
          return;
        }
      }
      setError(msg);
    } finally {
      setJoiningInvite(false);
    }
  };

  const handleDeclineInvite = async (inviteId: string) => {
    setError(null);
    try {
      await declineGroupInvite(inviteId);
      onNotify('Приглашение отклонено.');
    } catch {
      setError('Не удалось отклонить приглашение.');
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    if (!activeGroupUnlocked) {
      setError('Сначала войдите в группу с паролем.');
      return;
    }
    setError(null);
    try {
      await cancelGroupInvite(inviteId);
      onNotify('Приглашение отозвано.');
    } catch {
      setError('Не удалось отозвать приглашение.');
    }
  };

  const openAdminAction = (
    kind: 'block' | 'unblock' | 'kick' | 'permissions',
    member: GroupMember,
    togglePermKey?: keyof GroupPermissions,
  ) => {
    if (!activeGroupUnlocked || !isCreator || member.role === 'owner') return;
    setError(null);
    setActionReason('');
    if (kind === 'permissions') {
      const nextDraft: GroupPermissions = {
        ...member.permissions,
        ...(togglePermKey ? { [togglePermKey]: !member.permissions[togglePermKey] } : {}),
      };
      setPendingAdminAction({ kind, member, draftPermissions: nextDraft });
      return;
    }
    setPendingAdminAction({ kind, member });
  };

  const handleConfirmAdminAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupUnlocked || !pendingAdminAction || !activeGroupId || !activeGroupHeader || !user || !isCreator) return;
    const { kind, member, draftPermissions } = pendingAdminAction;
    if (member.role === 'owner') return;

    const actorName =
      myProfile?.handle || user.displayName || user.email?.split('@')[0] || 'Администратор';
    const cleanReason = actionReason.trim().slice(0, 500);

    setBusyAction(true);
    setError(null);
    try {
      if (kind === 'permissions' && draftPermissions) {
        await updateMemberPermissions(activeGroupId, member.uid, draftPermissions, {
          groupName: activeGroupHeader.name,
          actorUid: user.uid,
          actorName,
          previousPermissions: member.permissions,
          reason: cleanReason || undefined,
        });
        onNotify(`Привилегии ${member.displayName} обновлены, уведомление отправлено.`);
      } else if (kind === 'block') {
        await setGroupMemberBlocked({
          groupId: activeGroupId,
          groupName: activeGroupHeader.name,
          memberUid: member.uid,
          blocked: true,
          reason: cleanReason || undefined,
          actorUid: user.uid,
          actorName,
        });
        onNotify(`Участник ${member.displayName} заблокирован.`);
      } else if (kind === 'unblock') {
        await setGroupMemberBlocked({
          groupId: activeGroupId,
          groupName: activeGroupHeader.name,
          memberUid: member.uid,
          blocked: false,
          reason: cleanReason || undefined,
          actorUid: user.uid,
          actorName,
        });
        onNotify(`Участник ${member.displayName} разблокирован.`);
      } else if (kind === 'kick') {
        await kickGroupMember(activeGroupId, member.uid, activeGroupHeader.ownerId, {
          groupName: activeGroupHeader.name,
          actorUid: user.uid,
          actorName,
          reason: cleanReason || undefined,
        });
        onNotify(`Участник ${member.displayName} исключён из группы.`);
      }
      setPendingAdminAction(null);
      setActionReason('');
    } catch {
      const errMap = {
        permissions: 'Не удалось обновить привилегии участника.',
        block: 'Не удалось заблокировать участника.',
        unblock: 'Не удалось разблокировать участника.',
        kick: 'Не удалось исключить участника.',
      };
      setError(errMap[kind]);
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!activeGroupId || !user || isCreator) return;
    setBusyAction(true);
    setError(null);
    try {
      await leaveEncryptedGroup(activeGroupId, user.uid);
      onLockGroup(activeGroupId);
      onSelectWorkspace(null);
      onNotify('Вы вышли из группы.');
    } catch {
      setError('Не удалось покинуть группу.');
    } finally {
      setBusyAction(false);
    }
  };

  const deleteGroupLockRemainingSec =
    deleteGroupLockedUntil > Math.max(deleteLockTick, Date.now())
      ? Math.ceil((deleteGroupLockedUntil - Math.max(deleteLockTick, Date.now())) / 1000)
      : 0;

  const handleDeleteGroup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeGroupId || !isCreator || !activeGroupHeader) return;

    const now = Date.now();
    if (deleteGroupLockedUntil > now) {
      const waitSec = Math.ceil((deleteGroupLockedUntil - now) / 1000);
      setDeleteGroupError(`Слишком много неверных попыток. Повторите через ${waitSec} сек.`);
      return;
    }

    if (!deleteGroupPassword) {
      setDeleteGroupError('Введите пароль группы, чтобы подтвердить удаление.');
      return;
    }

    setBusyAction(true);
    setError(null);
    setDeleteGroupError(null);
    try {
      const verifiedKey = await verifyGroupPassword(
        deleteGroupPassword,
        activeGroupHeader.kdfSalt,
        activeGroupHeader.keyCheck,
        activeGroupId,
      );
      if (!verifiedKey) {
        const nextAttempts = deleteGroupFailedAttempts + 1;
        setDeleteGroupFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
          const until = Date.now() + delayMs;
          setDeleteGroupLockedUntil(until);
          setDeleteLockTick(Date.now());
          setDeleteGroupError(
            `Неверный пароль группы. Повторите через ${Math.ceil(delayMs / 1000)} сек.`,
          );
        } else {
          setDeleteGroupError('Неверный пароль группы. Группа не удалена.');
        }
        return;
      }

      setDeleteGroupFailedAttempts(0);
      setDeleteGroupLockedUntil(0);
      const deletedName = activeGroupHeader.name ?? 'Группа';
      await deleteEncryptedGroup(
        activeGroupId,
        activeGroupMembers,
        activeGroupVideos,
        activeGroupHeader.ownerId,
      );
      onLockGroup(activeGroupId);
      onSelectWorkspace(null);
      setConfirmDeleteGroup(false);
      setDeleteGroupPassword('');
      setShowDeleteGroupPwd(false);
      onNotify(`Группа «${deletedName}» удалена.`);
    } catch {
      setDeleteGroupError('Не удалось удалить группу. Попробуйте ещё раз.');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="groups-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Users className="kadr-accent-text h-5 w-5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
            <div>
              <h2 id="groups-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                Общие группы и доступ
              </h2>
              <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                Совместная загрузка видео со сквозным шифрованием по паролю
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!user ? (
          <div className="flex flex-col items-center justify-center px-5 py-12 text-center sm:px-6">
            <ShieldCheck className="kadr-accent-text h-10 w-10 text-[#1D4ED8] dark:text-blue-400" />
            <h3 className="mt-4 text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Войдите через Google для работы с группами
            </h3>
            <p className="kadr-muted-text mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400">
              После входа вы получите личный Кадр ID, сможете создавать зашифрованные группы, приглашать людей и синхронизировать видео.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void onSignIn()}
              className="kadr-btn-primary mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-[#1D4ED8] px-5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {signingIn ? 'Входим...' : 'Войти через Google'}
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-6">
            {/* My Account Handle Card */}
            {myProfile && (
              <div className="kadr-subsurface rounded-lg border p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="kadr-muted-text text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                      Ваш Кадр ID для поиска и приглашений
                    </p>
                    {!editingHandle ? (
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#0F172A] dark:text-slate-100">
                          {myProfile.handle}
                        </span>
                        <span className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                          ({myProfile.displayName})
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveHandle} className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={handleInput}
                          onChange={(e) => setHandleInput(e.target.value)}
                          placeholder="ivan-kadr"
                          maxLength={40}
                          className="kadr-control h-8 min-w-0 flex-1 rounded border px-2.5 font-mono text-xs focus:border-[#1D4ED8] focus:outline-none sm:w-44 sm:flex-none"
                        />
                        <button
                          type="submit"
                          disabled={savingHandle}
                          className="kadr-btn-primary h-8 rounded bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                        >
                          {savingHandle ? '...' : 'Сохранить'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHandle(false)}
                          className="kadr-control h-8 rounded border px-3 text-xs font-medium"
                        >
                          Отмена
                        </button>
                      </form>
                    )}
                  </div>

                  {!editingHandle && (
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyMyHandle()}
                        className="kadr-control inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors sm:w-auto"
                      >
                        {copiedId ? (
                          <>
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" />
                            <span>Скопировано</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 shrink-0" />
                            <span>Копировать</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHandleInput(myProfile.handle);
                          setEditingHandle(true);
                          setError(null);
                        }}
                        className="kadr-control inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors sm:w-auto"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" />
                        <span>Изменить ID</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Inner Navigation */}
            <div className="kadr-segmented mt-4 grid grid-cols-3 gap-1.5 rounded-lg border p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('groups');
                  setError(null);
                }}
                className={`inline-flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-2.5 py-2 text-[11px] font-semibold leading-tight transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-xs ${
                  tab === 'groups'
                    ? 'kadr-segmented-active'
                    : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                }`}
              >
                <FolderLock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Группы ({groupRefs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('invites');
                  setError(null);
                }}
                className={`inline-flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-2.5 py-2 text-[11px] font-semibold leading-tight transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-xs ${
                  tab === 'invites'
                    ? 'kadr-segmented-active'
                    : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <MailPlus className="h-3.5 w-3.5 shrink-0" />
                  {incomingInvites.length > 0 && (
                    <span className="rounded bg-[#DC2626] px-1.5 py-0.2 font-mono text-[10px] text-white sm:hidden">
                      {incomingInvites.length}
                    </span>
                  )}
                </span>
                <span className="truncate">Приглашения</span>
                {incomingInvites.length > 0 && (
                  <span className="hidden rounded bg-[#DC2626] px-1.5 py-0.2 font-mono text-[10px] text-white sm:inline">
                    {incomingInvites.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
                className={`inline-flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-2.5 py-2 text-[11px] font-semibold leading-tight transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-xs ${
                  tab === 'create'
                    ? 'kadr-segmented-active'
                    : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Создать</span>
              </button>
            </div>

            {error && (
              <p className="mt-4 rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300">
                {error}
              </p>
            )}

            {/* TAB: GROUPS & SELECTED GROUP MANAGEMENT */}
            {tab === 'groups' && (
              <div className="mt-4 space-y-5">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace(null);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      activeGroupId === null
                        ? 'kadr-selected kadr-row-selected'
                        : 'kadr-control'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Личный хаб
                      </p>
                      <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                        Ваша личная очередь публикаций
                      </p>
                    </div>
                    {activeGroupId === null ? (
                      <span className="kadr-accent-pill shrink-0 rounded px-2.5 py-0.5 text-[11px] font-semibold">
                        Открыт
                      </span>
                    ) : (
                      <span className="kadr-accent-text shrink-0 text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                        Переключиться
                      </span>
                    )}
                  </button>

                  {groupRefs.length === 0 ? (
                    <div className="kadr-subsurface rounded-lg border border-dashed px-4 py-6 text-center">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                        У вас пока нет общих групп
                      </p>
                      <p className="kadr-muted-text mt-1 text-xs text-[#64748B] dark:text-slate-400">
                        Создайте свою зашифрованную группу или примите приглашение во вкладке «Приглашения».
                      </p>
                    </div>
                  ) : (
                    groupRefs.map((ref) => {
                      const isCurrent = activeGroupId === ref.groupId;
                      return (
                        <div
                          key={ref.groupId}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                            isCurrent
                              ? 'kadr-selected kadr-row-selected'
                              : 'kadr-subsurface'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                                {ref.name}
                              </span>
                              <span className="kadr-badge-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                                {ref.role === 'owner' ? (
                                  <>
                                    <Crown className="h-3 w-3 text-[#B45309] dark:text-amber-400" />
                                    Создатель
                                  </>
                                ) : (
                                  'Участник'
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isCurrent && activeGroupUnlocked && (
                              <button
                                type="button"
                                onClick={() => onLockGroup(ref.groupId)}
                                className="kadr-control inline-flex h-8 items-center gap-1 rounded border px-2.5 text-xs font-medium transition-colors"
                              >
                                <Lock className="h-3.5 w-3.5" />
                                Заблокировать
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onSelectWorkspace(ref.groupId);
                                if (!isCurrent) setConfirmDeleteGroup(false);
                              }}
                              className={`inline-flex h-8 items-center gap-1 rounded px-3 text-xs font-semibold transition-colors ${
                                isCurrent
                                  ? 'kadr-btn-primary'
                                  : 'kadr-control border'
                              }`}
                            >
                              {isCurrent ? 'Выбрана' : 'Открыть'}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Selected Group Details & RBAC Management */}
                {activeGroupId && activeGroupHeader && (
                  <div className="kadr-divider space-y-4 border-t pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          Управление группой «{activeGroupHeader.name}»
                        </h3>
                        <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                          {activeGroupUnlocked ? (
                            <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-emerald-400">
                              <Unlock className="h-3 w-3" /> Расшифровано для текущей сессии
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-amber-400">
                              <Lock className="h-3 w-3" /> Заблокирована — введите пароль ниже для доступа
                            </span>
                          )}
                        </p>
                      </div>

                      {isCreator ? (
                        !confirmDeleteGroup ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteGroup(true);
                              setDeleteGroupPassword('');
                              setShowDeleteGroupPwd(false);
                              setDeleteGroupError(null);
                            }}
                            className="kadr-control inline-flex h-8 items-center gap-1.5 rounded border border-[#FECACA]/80 px-2.5 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Удалить группу
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteGroup(false);
                              setDeleteGroupPassword('');
                              setShowDeleteGroupPwd(false);
                              setDeleteGroupError(null);
                            }}
                            className="kadr-control h-8 rounded border px-2.5 text-xs font-medium"
                          >
                            Отмена
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleLeaveGroup()}
                          className="kadr-control inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium hover:text-[#DC2626]"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Покинуть группу
                        </button>
                      )}
                    </div>

                    {isCreator && confirmDeleteGroup && (
                      <form
                        onSubmit={(e) => void handleDeleteGroup(e)}
                        className="kadr-subsurface space-y-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2]/60 p-3.5 dark:border-red-900/70 dark:bg-red-950/25"
                      >
                        <div className="flex items-start gap-2">
                          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-red-400" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#991B1B] dark:text-red-300">
                              Подтвердите удаление паролем группы
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[#7F1D1D]/90 dark:text-red-200/80">
                              Группа «{activeGroupHeader.name}» и все её видео будут удалены безвозвратно.
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <div className="relative flex-1">
                            <input
                              type={showDeleteGroupPwd ? 'text' : 'password'}
                              value={deleteGroupPassword}
                              onChange={(e) => {
                                setDeleteGroupPassword(e.target.value);
                                if (deleteGroupError) setDeleteGroupError(null);
                              }}
                              placeholder="Введите пароль группы..."
                              autoComplete="off"
                              autoFocus
                              className="kadr-control h-9 w-full rounded-md border pr-9 pl-3 text-xs placeholder:text-[#94A3B8] focus:border-[#DC2626] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/15"
                            />
                            <button
                              type="button"
                              onClick={() => setShowDeleteGroupPwd((prev) => !prev)}
                              aria-label={showDeleteGroupPwd ? 'Скрыть пароль' : 'Показать пароль'}
                              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-current dark:text-slate-400"
                            >
                              {showDeleteGroupPwd ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          <button
                            type="submit"
                            disabled={busyAction || !deleteGroupPassword || deleteGroupLockRemainingSec > 0}
                            className="h-9 shrink-0 rounded-md bg-[#DC2626] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-60"
                          >
                            {busyAction
                              ? 'Проверка и удаление...'
                              : deleteGroupLockRemainingSec > 0
                                ? `Подождите ${deleteGroupLockRemainingSec} с`
                                : 'Удалить навсегда'}
                          </button>
                        </div>

                        {deleteGroupError && (
                          <p className="text-xs font-medium text-[#B91C1C] dark:text-red-300">
                            {deleteGroupLockRemainingSec > 0
                              ? `Слишком много неверных попыток. Повторите через ${deleteGroupLockRemainingSec} сек.`
                              : deleteGroupError}
                          </p>
                        )}
                      </form>
                    )}

                    {!activeGroupUnlocked ? (
                      <form
                        onSubmit={(e) => void handleUnlockActiveGroupInModal(e)}
                        className="kadr-subsurface space-y-3 rounded-lg border p-4"
                      >
                        <div className="flex items-start gap-2.5">
                          <Lock className="kadr-accent-text mt-0.5 h-4 w-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                              Добавление и управление участниками закрыто
                            </p>
                            <p className="kadr-muted-text mt-0.5 text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                              Сначала войдите в группу «{activeGroupHeader.name}» с паролем, чтобы приглашать пользователей, менять права или работать с участниками.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <div className="relative flex-1">
                            <input
                              type={showUnlockGroupPwd ? 'text' : 'password'}
                              value={unlockGroupPassword}
                              onChange={(e) => {
                                setUnlockGroupPassword(e.target.value);
                                if (unlockGroupError) setUnlockGroupError(null);
                              }}
                              placeholder="Пароль группы..."
                              autoComplete="off"
                              className="kadr-control h-9 w-full rounded-md border pr-9 pl-3 text-xs placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                            />
                            <button
                              type="button"
                              onClick={() => setShowUnlockGroupPwd((prev) => !prev)}
                              aria-label={showUnlockGroupPwd ? 'Скрыть пароль' : 'Показать пароль'}
                              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-current dark:text-slate-400"
                            >
                              {showUnlockGroupPwd ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          <button
                            type="submit"
                            disabled={unlockGroupBusy || !unlockGroupPassword || unlockGroupLockRemainingSec > 0}
                            className="kadr-btn-primary h-9 shrink-0 rounded-md px-3.5 text-xs font-semibold disabled:opacity-60"
                          >
                            {unlockGroupBusy
                              ? 'Проверка...'
                              : unlockGroupLockRemainingSec > 0
                                ? `Подождите ${unlockGroupLockRemainingSec} с`
                                : 'Войти с паролем'}
                          </button>
                        </div>
                        {unlockGroupError && (
                          <p className="text-xs font-medium text-[#B91C1C] dark:text-red-300">
                            {unlockGroupLockRemainingSec > 0
                              ? `Слишком много неверных попыток. Повторите через ${unlockGroupLockRemainingSec} сек.`
                              : unlockGroupError}
                          </p>
                        )}
                      </form>
                    ) : (
                      <>
                        {/* Search & Invite by Кадр ID */}
                        {canInviteHere && (
                          <div className="kadr-subsurface rounded-lg border p-3.5">
                            <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                              Найти аккаунт по Кадр ID и пригласить
                            </p>
                        <form onSubmit={handleSearchAccount} className="mt-2 flex gap-2">
                          <div className="relative flex-1">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                            <input
                              type="text"
                              value={searchHandleQuery}
                              onChange={(e) => setSearchHandleQuery(e.target.value)}
                              placeholder="Введите точный Кадр ID, например alex-9f3b"
                              className="kadr-control h-9 w-full rounded-md border pr-3 pl-8 font-mono text-xs placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={searchingUser || !searchHandleQuery.trim()}
                            className="kadr-btn-primary h-9 shrink-0 rounded-md px-3.5 text-xs font-semibold disabled:opacity-50"
                          >
                            {searchingUser ? 'Ищем...' : 'Найти'}
                          </button>
                        </form>

                        {searchEmptyMessage && (
                          <p className="kadr-muted-text mt-2 text-xs text-[#64748B] dark:text-slate-400">
                            {searchEmptyMessage}
                          </p>
                        )}

                        {foundUser && (
                          <div className="kadr-subsurface mt-3 rounded-lg border p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                                  {foundUser.displayName}
                                </p>
                                <p className="kadr-muted-text font-mono text-xs text-[#64748B] dark:text-slate-400">
                                  {foundUser.handle}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={sendingInvite}
                                onClick={() => void handleSendInvite()}
                                className="kadr-btn-primary inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-60"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                {sendingInvite ? 'Отправка...' : 'Пригласить'}
                              </button>
                            </div>

                            <div className="kadr-divider mt-2.5 border-t pt-2.5">
                              <p className="kadr-muted-text mb-1.5 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                                Начальные права для этого участника:
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {PERMISSION_META.map((p) => {
                                  const allowedToGrant = isCreator || Boolean(myPermissions?.[p.key]);
                                  const on = allowedToGrant && invitePermissions[p.key];
                                  return (
                                    <button
                                      key={p.key}
                                      type="button"
                                      disabled={!allowedToGrant}
                                      onClick={() =>
                                        setInvitePermissions((prev) => ({
                                          ...prev,
                                          [p.key]: !prev[p.key],
                                        }))
                                      }
                                      title={
                                        allowedToGrant
                                          ? p.hint
                                          : 'Вы не можете выдать право, которого нет у вас'
                                      }
                                      className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                        !allowedToGrant
                                          ? 'kadr-badge-muted cursor-not-allowed border-transparent opacity-60'
                                          : on
                                            ? 'kadr-selected kadr-row-selected font-semibold'
                                            : 'kadr-control'
                                      }`}
                                    >
                                      {p.shortLabel}: {on ? 'да' : 'нет'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        {outgoingInvites.length > 0 && (
                          <div className="mt-3 space-y-1.5">
                            <p className="kadr-muted-text text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                              Ожидают ответа ({outgoingInvites.length}):
                            </p>
                            {outgoingInvites.map((inv) => (
                              <div
                                key={inv.id}
                                className="kadr-control flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs"
                              >
                                <span className="font-mono">
                                  {inv.toHandle}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCancelInvite(inv.id)}
                                  className="text-[11px] font-medium text-[#DC2626] hover:underline dark:text-red-400"
                                >
                                  Отозвать
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Members & Granular Creator Permissions */}
                    <div className="space-y-2">
                      <p className="kadr-muted-text text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                        Участники ({activeGroupMembers.length})
                      </p>
                      {activeGroupMembers.map((member) => {
                        const isSelf = user?.uid === member.uid;
                        const isOwnerRow = member.role === 'owner';
                        return (
                          <div
                            key={member.uid}
                            className={`rounded-lg border p-3 ${
                              member.isBlocked
                                ? 'border-[#FECACA] bg-[#FEF2F2]/60 dark:border-red-900/70 dark:bg-red-950/25'
                                : 'kadr-subsurface'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                                    {member.displayName}
                                    {isSelf ? ' (вы)' : ''}
                                  </span>
                                  {isOwnerRow && (
                                    <span className="inline-flex items-center gap-1 rounded bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
                                      <Crown className="h-3 w-3" />
                                      Создатель · Главный
                                    </span>
                                  )}
                                  {member.isBlocked && (
                                    <span className="inline-flex items-center gap-1 rounded bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C] dark:bg-red-950/80 dark:text-red-300">
                                      <ShieldBan className="h-3 w-3" />
                                      Заблокирован
                                    </span>
                                  )}
                                </div>
                                <p className="kadr-muted-text font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                                  {member.handle}
                                </p>
                              </div>

                              {isCreator && !isOwnerRow && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openAdminAction(
                                        member.isBlocked ? 'unblock' : 'block',
                                        member,
                                      )
                                    }
                                    className={`inline-flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-medium transition-colors ${
                                      member.isBlocked
                                        ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'kadr-control border-[#FDE68A] text-[#B45309] hover:bg-[#FFFBEB] dark:border-amber-800/70 dark:text-amber-300 dark:hover:bg-amber-950/40'
                                    }`}
                                  >
                                    {member.isBlocked ? (
                                      <>
                                        <ShieldCheck className="h-3 w-3" />
                                        Разблокировать
                                      </>
                                    ) : (
                                      <>
                                        <ShieldBan className="h-3 w-3" />
                                        Заблокировать
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openAdminAction('kick', member)}
                                    className="kadr-control inline-flex h-7 items-center gap-1 rounded border border-[#FECACA]/80 px-2.5 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                                  >
                                    <UserMinus className="h-3 w-3" />
                                    Исключить
                                  </button>
                                </div>
                              )}
                            </div>

                            {member.isBlocked && member.blockReason && (
                              <p className="mt-2 rounded border border-[#FECACA]/70 bg-white/70 px-2.5 py-1.5 text-[11px] text-[#991B1B] dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                                <span className="font-semibold">Причина блокировки: </span>
                                {member.blockReason}
                              </p>
                            )}

                            {!isOwnerRow && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {PERMISSION_META.map((p) => {
                                  const granted = member.permissions[p.key];
                                  if (!isCreator) {
                                    return (
                                      <span
                                        key={p.key}
                                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                                          granted
                                            ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/40 dark:text-emerald-400'
                                            : 'kadr-badge-muted line-through'
                                        }`}
                                      >
                                        {p.shortLabel}
                                      </span>
                                    );
                                  }
                                  return (
                                    <button
                                      key={p.key}
                                      type="button"
                                      onClick={() => openAdminAction('permissions', member, p.key)}
                                      title={`${p.hint} — нажмите, чтобы изменить и указать причину`}
                                      className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                        granted
                                          ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                          : 'kadr-control'
                                      }`}
                                    >
                                      {p.shortLabel}: {granted ? 'да' : 'нет'}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB: INCOMING INVITES */}
            {tab === 'invites' && (
              <div className="mt-4 space-y-3">
                {incomingInvites.length === 0 ? (
                  <div className="kadr-subsurface rounded-lg border border-dashed px-4 py-10 text-center">
                    <MailPlus className="kadr-muted-text mx-auto h-7 w-7 text-[#94A3B8]" />
                    <p className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-100">
                      Входящих приглашений нет
                    </p>
                    <p className="kadr-muted-text mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      Отправьте свой Кадр ID ({myProfile?.handle}) создателю группы, чтобы получить приглашение.
                    </p>
                  </div>
                ) : (
                  incomingInvites.map((invite) => {
                    const isPrompting = acceptingInviteId === invite.id;
                    return (
                      <div
                        key={invite.id}
                        className="kadr-subsurface rounded-lg border p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                              Группа «{invite.groupName}»
                            </h3>
                            <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                              Пригласил: {invite.fromName} (<span className="font-mono">{invite.fromHandle}</span>)
                            </p>
                          </div>
                          {!isPrompting && (
                            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                              <button
                                type="button"
                                onClick={() => void handleDeclineInvite(invite.id)}
                                className="kadr-control h-8 w-full rounded-md border px-3 text-xs font-medium sm:w-auto"
                              >
                                Отклонить
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAcceptingInviteId(invite.id);
                                  setInvitePassword('');
                                  setError(null);
                                }}
                                className="kadr-btn-primary h-8 w-full rounded-md px-3.5 text-xs font-semibold sm:w-auto"
                              >
                                Принять
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {PERMISSION_META.map((p) => (
                            <span
                              key={p.key}
                              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                                invite.permissions[p.key]
                                  ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'kadr-badge-muted line-through'
                              }`}
                            >
                              {p.shortLabel}
                            </span>
                          ))}
                        </div>

                        {isPrompting && (
                          <form
                            onSubmit={(e) => void handleAcceptInviteSubmit(e, invite)}
                            className="kadr-divider mt-3 space-y-2.5 border-t pt-3"
                          >
                            <label className="block text-xs font-medium text-[#334155] dark:text-slate-300">
                              Введите пароль группы для проверки и расшифровки:
                            </label>
                            <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                              <div className="relative min-w-0 flex-1">
                                <input
                                  type={showInvitePwd ? 'text' : 'password'}
                                  value={invitePassword}
                                  onChange={(e) => setInvitePassword(e.target.value)}
                                  placeholder="Пароль группы..."
                                  autoFocus
                                  className="kadr-control h-9 w-full rounded-md border pr-9 pl-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowInvitePwd((v) => !v)}
                                  className="absolute top-1/2 right-2 -translate-y-1/2 text-[#64748B]"
                                  aria-label="Показать пароль"
                                >
                                  {showInvitePwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                              <button
                                type="submit"
                                disabled={joiningInvite}
                                className="kadr-btn-primary h-9 shrink-0 rounded-md px-3.5 text-xs font-semibold disabled:opacity-60"
                              >
                                {joiningInvite ? 'Проверка...' : 'Войти'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setAcceptingInviteId(null)}
                                className="kadr-control h-9 rounded-md border px-2.5 text-xs"
                              >
                                Отмена
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB: CREATE ENCRYPTED GROUP */}
            {tab === 'create' && (
              <form onSubmit={(e) => void handleCreateGroup(e)} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="new-group-name" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Название группы *
                  </label>
                  <input
                    id="new-group-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Например: Общий монтаж канала"
                    maxLength={80}
                    className="kadr-control h-10 w-full rounded-md border px-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="new-group-pwd" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Сложный пароль группы *
                    </label>
                    <div className="relative">
                      <input
                        id="new-group-pwd"
                        type={showNewPwd ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Минимум 10 символов"
                        className="kadr-control h-10 w-full rounded-md border pr-9 pl-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B]"
                        aria-label="Показать пароль"
                      >
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="new-group-pwd-confirm" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Повторите пароль *
                    </label>
                    <input
                      id="new-group-pwd-confirm"
                      type={showNewPwd ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Повтор пароля"
                      className="kadr-control h-10 w-full rounded-md border px-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Strong password criteria */}
                <div className="kadr-subsurface rounded-lg border p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                      Требования к паролю шифрования
                    </span>
                    <span className="font-mono font-semibold text-[#475569] dark:text-slate-300">
                      {passwordStrength.score}/5
                    </span>
                  </div>
                  <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                    {[
                      { ok: passwordStrength.minLength, text: 'От 10 символов' },
                      { ok: passwordStrength.hasUpper, text: 'Заглавная буква' },
                      { ok: passwordStrength.hasLower, text: 'Строчная буква' },
                      { ok: passwordStrength.hasDigit, text: 'Минимум одна цифра' },
                      { ok: passwordStrength.hasSpecial, text: 'Спецсимвол (!@#$%...)' },
                    ].map((rule) => (
                      <li
                        key={rule.text}
                        className={`flex items-center gap-1.5 ${
                          rule.ok
                            ? 'font-medium text-[#15803D] dark:text-emerald-400'
                            : 'kadr-muted-text text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        <Check className={`h-3.5 w-3.5 ${rule.ok ? 'opacity-100' : 'opacity-30'}`} />
                        {rule.text}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/90 p-3 text-xs text-[#1E3A8A] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                  <p className="leading-relaxed">
                    Пароль не отправляется и не хранится на сервере — видеофайлы, обложки, названия и статусы шифруются на устройстве. Если забыть пароль, расшифровать группу будет невозможно.
                  </p>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={creating}
                    className="kadr-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold disabled:opacity-60 sm:w-auto"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {creating ? 'Шифрование...' : 'Создать группу'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {pendingAdminAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            if (!busyAction) setPendingAdminAction(null);
          }}
        >
          <form
            onSubmit={(e) => void handleConfirmAdminAction(e)}
            onClick={(e) => e.stopPropagation()}
            className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-2xl"
          >
            <div className="kadr-divider flex items-center justify-between border-b px-5 py-4">
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                {pendingAdminAction.kind === 'block' && `Заблокировать ${pendingAdminAction.member.displayName}`}
                {pendingAdminAction.kind === 'unblock' && `Разблокировать ${pendingAdminAction.member.displayName}`}
                {pendingAdminAction.kind === 'kick' && `Исключить ${pendingAdminAction.member.displayName}`}
                {pendingAdminAction.kind === 'permissions' && `Привилегии: ${pendingAdminAction.member.displayName}`}
              </h3>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setPendingAdminAction(null)}
                aria-label="Закрыть"
                className="rounded p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 overflow-y-auto px-5 py-4">
              {pendingAdminAction.kind === 'block' && (
                <p className="kadr-muted-text text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  Участник потеряет доступ к просмотру, загрузке и изменению видео группы, пока вы его не разблокируете. Указанная причина появится у него при входе в приложение.
                </p>
              )}
              {pendingAdminAction.kind === 'unblock' && (
                <p className="kadr-muted-text text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  Участнику снова откроется доступ к группе со всеми прежними привилегиями.
                </p>
              )}
              {pendingAdminAction.kind === 'kick' && (
                <p className="kadr-muted-text text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  Участник будет удалён из группы и увидит уведомление с причиной, когда откроет приложение.
                </p>
              )}

              {pendingAdminAction.kind === 'permissions' && pendingAdminAction.draftPermissions && (() => {
                const draft = pendingAdminAction.draftPermissions;
                const diff = describePermissionChanges(pendingAdminAction.member.permissions, draft);
                return (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {PERMISSION_META.map((p) => {
                        const on = draft[p.key];
                        return (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() =>
                              setPendingAdminAction((prev) =>
                                prev && prev.draftPermissions
                                  ? {
                                      ...prev,
                                      draftPermissions: {
                                        ...prev.draftPermissions,
                                        [p.key]: !prev.draftPermissions[p.key],
                                      },
                                    }
                                  : prev,
                              )
                            }
                            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              on
                                ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'kadr-control'
                            }`}
                          >
                            {p.shortLabel}: {on ? 'да' : 'нет'}
                          </button>
                        );
                      })}
                    </div>
                    {diff.summary ? (
                      <p className="rounded-md bg-[#EFF6FF] px-3 py-2 text-xs font-medium text-[#1E3A8A] dark:bg-blue-950/40 dark:text-blue-200">
                        {diff.summary}
                      </p>
                    ) : (
                      <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                        Переключите нужные права выше.
                      </p>
                    )}
                  </div>
                );
              })()}

              <div>
                <label
                  htmlFor="admin-action-reason"
                  className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300"
                >
                  Причина / комментарий (необязательно — увидит участник)
                </label>
                <textarea
                  id="admin-action-reason"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder={
                    pendingAdminAction.kind === 'block'
                      ? 'Например: временная блокировка до проверки роликов...'
                      : pendingAdminAction.kind === 'kick'
                        ? 'Например: работа над проектом завершена...'
                        : 'Например: выдал доступ на загрузку клипов...'
                  }
                  className="kadr-control w-full resize-none rounded-md border px-3 py-2 text-xs leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                />
                <p className="kadr-muted-text mt-1 text-right text-[10px] text-[#94A3B8]">
                  {actionReason.length}/500
                </p>
              </div>
            </div>

            <div className="kadr-divider flex items-center justify-end gap-2 border-t px-5 py-3.5">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setPendingAdminAction(null)}
                className="kadr-control h-9 rounded-md border px-3.5 text-xs font-medium"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className={`h-9 rounded-md px-4 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
                  pendingAdminAction.kind === 'block' || pendingAdminAction.kind === 'kick'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'kadr-btn-primary bg-[#1D4ED8] hover:bg-[#1E40AF]'
                }`}
              >
                {busyAction
                  ? 'Сохранение...'
                  : pendingAdminAction.kind === 'block'
                    ? 'Заблокировать'
                    : pendingAdminAction.kind === 'unblock'
                      ? 'Разблокировать'
                      : pendingAdminAction.kind === 'kick'
                        ? 'Исключить'
                        : 'Сохранить и уведомить'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FolderInput,
  KeyRound,
  Loader2,
  Lock,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  GROUP_MAX_FILE_BYTES,
  loadGroupHeader,
  loadMyGroupMemberPermissions,
  unlockEncryptedGroup,
} from '../lib/groupSync';
import type {
  GroupPermissions,
  GroupRef,
  VideoGroup,
  VideoItem,
} from '../types/video';
import { FULL_OWNER_PERMISSIONS } from '../types/video';
import { getStoredVideoBlobKeys } from '../utils/videoDb';
import { formatFileSize } from '../utils/videoHelpers';
import { triggerFeedback } from '../utils/feedback';

interface TransferToGroupModalProps {
  isOpen: boolean;
  videos: VideoItem[];
  userUid: string | null;
  groupRefs: GroupRef[];
  groupKeys: Record<string, CryptoKey>;
  onClose: () => void;
  onUnlockSuccess: (groupId: string, key: CryptoKey) => void;
  onTransfer: (params: {
    groupId: string;
    groupName: string;
    key: CryptoKey;
    canDownload: boolean;
    videos: VideoItem[];
    removeFromPersonal: boolean;
    onProgress: (info: { current: number; total: number; title: string; pct: number }) => void;
  }) => Promise<{ transferredIds: string[]; skippedCount: number }>;
}

interface EligibleGroup {
  ref: GroupRef;
  permissions: GroupPermissions;
}

export function TransferToGroupModal({
  isOpen,
  videos,
  userUid,
  groupRefs,
  groupKeys,
  onClose,
  onUnlockSuccess,
  onTransfer,
}: TransferToGroupModalProps) {
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [eligibleGroups, setEligibleGroups] = useState<EligibleGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [removeFromPersonal, setRemoveFromPersonal] = useState(true);

  const [storedBlobKeys, setStoredBlobKeys] = useState<Set<string> | null>(null);
  const [loadingHeader, setLoadingHeader] = useState(false);
  const [selectedHeader, setSelectedHeader] = useState<VideoGroup | null>(null);
  const [password, setPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockAttempts, setUnlockAttempts] = useState(0);
  const [unlockLockedUntil, setUnlockLockedUntil] = useState(0);

  const [transferring, setTransferring] = useState(false);
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    title: string;
    pct: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (error || unlockError) {
      triggerFeedback('error');
    }
  }, [error, unlockError]);

  useEffect(() => {
    if (!isOpen || !userUid) return;

    let active = true;
    setLoadingGroups(true);
    setError(null);
    setUnlockError(null);
    setPassword('');
    setProgress(null);

    Promise.all([
      Promise.all(
        groupRefs.map(async (ref): Promise<EligibleGroup | null> => {
          if (ref.role === 'owner') {
            return { ref, permissions: FULL_OWNER_PERMISSIONS };
          }
          const perms = await loadMyGroupMemberPermissions(ref.groupId, userUid);
          if (!perms || !perms.canUpload) return null;
          return { ref, permissions: perms };
        }),
      ),
      getStoredVideoBlobKeys().catch(() => null),
    ])
      .then(([results, keys]) => {
        if (!active) return;
        const allowed = results.filter((x): x is EligibleGroup => Boolean(x));
        setEligibleGroups(allowed);
        setStoredBlobKeys(keys);
        setSelectedGroupId((prev) =>
          allowed.some((g) => g.ref.groupId === prev)
            ? prev
            : allowed[0]?.ref.groupId ?? '',
        );
      })
      .finally(() => {
        if (active) setLoadingGroups(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, userUid, groupRefs]);

  const selectedGroup = useMemo(
    () => eligibleGroups.find((g) => g.ref.groupId === selectedGroupId) ?? null,
    [eligibleGroups, selectedGroupId],
  );

  const activeKey = selectedGroupId ? groupKeys[selectedGroupId] ?? null : null;

  useEffect(() => {
    if (!isOpen || !selectedGroupId || activeKey) {
      setSelectedHeader(null);
      setLoadingHeader(false);
      return;
    }

    let active = true;
    setLoadingHeader(true);
    setUnlockError(null);
    setPassword('');
    setUnlockAttempts(0);
    setUnlockLockedUntil(0);

    loadGroupHeader(selectedGroupId)
      .then((header) => {
        if (active) setSelectedHeader(header);
      })
      .catch(() => {
        if (active) setUnlockError('Не удалось загрузить данные группы.');
      })
      .finally(() => {
        if (active) setLoadingHeader(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, selectedGroupId, activeKey]);

  const videoAnalysis = useMemo(() => {
    const transferable: VideoItem[] = [];
    const missingLocal: VideoItem[] = [];
    const tooLarge: VideoItem[] = [];
    let cloudOnlyCount = 0;

    for (const v of videos) {
      if (v.sourceType === 'file') {
        if (typeof v.fileSize === 'number' && v.fileSize > GROUP_MAX_FILE_BYTES) {
          tooLarge.push(v);
          continue;
        }
        const hasLocal = storedBlobKeys ? storedBlobKeys.has(v.id) : true;
        const hasCloud = (v.chunkCount ?? 0) > 0;
        if (!hasLocal && !hasCloud) {
          missingLocal.push(v);
          continue;
        }
        if (!hasLocal && hasCloud) {
          cloudOnlyCount += 1;
        }
      }
      transferable.push(v);
    }

    return { transferable, missingLocal, tooLarge, cloudOnlyCount };
  }, [videos, storedBlobKeys]);

  if (!isOpen || videos.length === 0) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHeader || !password) return;

    const now = Date.now();
    if (unlockLockedUntil > now) {
      setUnlockError(
        `Слишком много неверных попыток. Подождите ${Math.ceil((unlockLockedUntil - now) / 1000)} сек.`,
      );
      return;
    }

    setUnlocking(true);
    setUnlockError(null);
    try {
      const key = await unlockEncryptedGroup(selectedHeader, password);
      if (!key) {
        const nextAttempts = unlockAttempts + 1;
        setUnlockAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const delayMs = Math.min(60_000, 15_000 * Math.pow(2, nextAttempts - 5));
          setUnlockLockedUntil(Date.now() + delayMs);
          setUnlockError(`Неверный пароль группы. Повторите через ${Math.ceil(delayMs / 1000)} сек.`);
        } else {
          setUnlockError('Неверный пароль группы.');
        }
        return;
      }
      setPassword('');
      setUnlockAttempts(0);
      setUnlockLockedUntil(0);
      triggerFeedback('success');
      onUnlockSuccess(selectedHeader.id, key);
    } catch {
      setUnlockError('Не удалось проверить пароль группы.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!selectedGroup || !activeKey || videoAnalysis.transferable.length === 0) return;

    setTransferring(true);
    setError(null);
    setProgress({
      current: 1,
      total: videoAnalysis.transferable.length,
      title: videoAnalysis.transferable[0].title,
      pct: 0,
    });

    try {
      const res = await onTransfer({
        groupId: selectedGroup.ref.groupId,
        groupName: selectedGroup.ref.name,
        key: activeKey,
        canDownload: selectedGroup.permissions.canDownload,
        videos: videoAnalysis.transferable,
        removeFromPersonal,
        onProgress: (info) => setProgress(info),
      });
      if (res.transferredIds.length === 0) {
        setError('Не удалось перенести выбранные видео. Проверьте файлы и размер (до 100 МБ).');
        return;
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось перенести видео в группу.',
      );
    } finally {
      setTransferring(false);
      setProgress(null);
    }
  };

  const singleVideo = videos.length === 1 ? videos[0] : null;
  const canStartTransfer =
    Boolean(selectedGroup && activeKey) &&
    videoAnalysis.transferable.length > 0 &&
    !transferring &&
    !loadingGroups;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-group-title"
      onClick={() => {
        if (!transferring) onClose();
      }}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex shrink-0 items-center justify-between border-b px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <FolderInput className="kadr-accent-text h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <h2 id="transfer-group-title" className="truncate text-base font-semibold">
                {singleVideo ? 'Перенести в общую группу' : `Перенести видео в группу (${videos.length})`}
              </h2>
              <p className="kadr-muted-text truncate text-[11px] text-[#64748B] dark:text-slate-400">
                {singleVideo
                  ? `«${singleVideo.title}»`
                  : `Будет зашифровано и отправлено в выбранную группу`}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={transferring}
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] disabled:opacity-40 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {loadingGroups ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#64748B] dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Проверка доступных групп и прав...</span>
            </div>
          ) : eligibleGroups.length === 0 ? (
            <div className="kadr-subsurface rounded-xl border border-dashed p-5 text-center">
              <Users className="mx-auto h-7 w-7 text-[#94A3B8]" />
              <p className="mt-2.5 text-sm font-semibold">
                Нет групп с правом добавления видео
              </p>
              <p className="kadr-muted-text mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                Попросите создателя группы включить для вас привилегию «Добавление видео» или создайте собственную общую группу.
              </p>
            </div>
          ) : (
            <>
              <div>
                <p className="mb-2 text-xs font-semibold">Выберите группу</p>
                <div className="space-y-1.5">
                  {eligibleGroups.map(({ ref }) => {
                    const isSelected = ref.groupId === selectedGroupId;
                    const isUnlocked = Boolean(groupKeys[ref.groupId]);
                    return (
                      <button
                        key={ref.groupId}
                        type="button"
                        disabled={transferring}
                        onClick={() => setSelectedGroupId(ref.groupId)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'kadr-selected kadr-row-selected'
                            : 'kadr-subsurface hover:opacity-90'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Users className="kadr-accent-text h-4 w-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold">{ref.name}</p>
                            <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                              {ref.role === 'owner' ? 'Вы создатель' : 'Разрешено добавлять видео'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                            isUnlocked
                              ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'kadr-badge-muted'
                          }`}
                        >
                          {isUnlocked ? (
                            <>
                              <Unlock className="h-3 w-3" />
                              Открыта
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              Пароль
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedGroup && !activeKey && (
                <form
                  onSubmit={handleUnlock}
                  className="kadr-subsurface space-y-2.5 rounded-lg border p-3.5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <KeyRound className="kadr-accent-text h-4 w-4 shrink-0" />
                    <span>Введите пароль группы «{selectedGroup.ref.name}»</span>
                  </div>
                  <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                    Нужен для шифрования видео перед отправкой в облако группы.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loadingHeader || unlocking}
                      placeholder="Пароль группы..."
                      autoComplete="off"
                      className="kadr-control h-9 min-w-0 flex-1 rounded-md border px-3 text-xs placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={loadingHeader || unlocking || !selectedHeader || !password}
                      className="kadr-btn-primary inline-flex h-9 shrink-0 items-center justify-center rounded-md px-3.5 text-xs font-semibold text-white disabled:opacity-55"
                    >
                      {unlocking ? 'Проверка...' : 'Открыть'}
                    </button>
                  </div>
                  {unlockError && (
                    <p className="text-[11px] font-medium text-[#B91C1C] dark:text-red-300">
                      {unlockError}
                    </p>
                  )}
                </form>
              )}

              {(videoAnalysis.cloudOnlyCount > 0 ||
                videoAnalysis.missingLocal.length > 0 ||
                videoAnalysis.tooLarge.length > 0) && (
                <div className="space-y-2 rounded-lg border border-amber-300/80 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                  {videoAnalysis.cloudOnlyCount > 0 && (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        {videoAnalysis.cloudOnlyCount === 1
                          ? 'Видео не хранится на этом устройстве — оно будет автоматически скачано из вашего облака и зашифровано для группы.'
                          : `Часть видео (${videoAnalysis.cloudOnlyCount}) будет автоматически скачана из вашего облака и зашифрована для группы.`}
                      </span>
                    </div>
                  )}
                  {videoAnalysis.missingLocal.length > 0 && (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        {videoAnalysis.missingLocal.length === 1
                          ? `Файл «${videoAnalysis.missingLocal[0].title}» не найден ни на этом устройстве, ни в облаке.`
                          : `Файлы не найдены ни на этом устройстве, ни в облаке: ${videoAnalysis.missingLocal.length}.`}{' '}
                        Перенос возможен с устройства, где есть файл, или после синхронизации с облаком.
                      </span>
                    </div>
                  )}
                  {videoAnalysis.tooLarge.length > 0 && (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        {videoAnalysis.tooLarge.length === 1
                          ? `Видео «${videoAnalysis.tooLarge[0].title}» (${formatFileSize(videoAnalysis.tooLarge[0].fileSize)}) превышает лимит 100 МБ для облака группы.`
                          : `Превышают лимит 100 МБ для облака группы: ${videoAnalysis.tooLarge.length} видео.`}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                role="checkbox"
                aria-checked={removeFromPersonal}
                disabled={transferring}
                data-no-feedback
                onClick={() => {
                  triggerFeedback('toggle');
                  setRemoveFromPersonal((prev) => !prev);
                }}
                className="kadr-subsurface flex w-full cursor-pointer touch-manipulation items-start gap-3 rounded-lg border p-3 text-left transition-colors select-none hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                    removeFromPersonal
                      ? 'kadr-accent-pill border-transparent'
                      : 'kadr-control'
                  }`}
                >
                  {removeFromPersonal && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold">
                    Удалить из личного хаба после переноса
                  </span>
                  <span className="kadr-muted-text mt-0.5 block text-[11px] text-[#64748B] dark:text-slate-400">
                    {removeFromPersonal
                      ? 'Если снять галочку, видео скопируется в группу и останется у вас.'
                      : 'Галочка снята — видео скопируется в группу и останется у вас.'}
                  </span>
                </span>
              </button>

              {progress && (
                <div className="kadr-subsurface space-y-2 rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">
                      Перенос {progress.current}/{progress.total}: {progress.title}
                    </span>
                    <span className="shrink-0 font-mono font-semibold tabular-nums">
                      {progress.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className="kadr-accent-indicator h-full rounded-full transition-all duration-150"
                      style={{ width: `${progress.pct}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {error && (
            <p className="rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        <div className="kadr-modal-band kadr-divider flex shrink-0 items-center justify-end gap-2.5 border-t px-4 py-3.5 sm:px-5">
          <button
            type="button"
            disabled={transferring}
            onClick={onClose}
            className="kadr-control h-9 rounded-md border px-3.5 text-xs font-medium transition-colors disabled:opacity-50"
          >
            Отмена
          </button>
          <button
            type="button"
            disabled={!canStartTransfer}
            onClick={() => void handleConfirmTransfer()}
            className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-55"
          >
            {transferring ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Перенос...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {removeFromPersonal
                    ? videoAnalysis.transferable.length > 1
                      ? `Перенести (${videoAnalysis.transferable.length})`
                      : 'Перенести'
                    : videoAnalysis.transferable.length > 1
                      ? `Скопировать (${videoAnalysis.transferable.length})`
                      : 'Скопировать'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

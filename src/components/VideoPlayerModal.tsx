import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  FolderInput,
  FolderOpen,
  Lock,
  Pencil,
  Send,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { downloadPersonalVideoBlob } from '../lib/firestoreSync';
import { downloadGroupVideoBlob } from '../lib/groupSync';
import type { SocialNetwork, VideoItem, VideoPlatform } from '../types/video';
import {
  getVideoBlob,
  isBlobReadable,
  saveVideoBlob,
  saveVideoThumbnail,
} from '../utils/videoDb';
import {
  copyToClipboard,
  extractVideoMetadata,
  formatDateRu,
  formatFileSize,
  getPublishedPlatforms,
  isPublishedAnywhere,
  isSafeHttpUrl,
  normalizePlayableVideoBlob,
  parseVideoUrl,
  triggerBlobDownload,
} from '../utils/videoHelpers';

interface VideoPlayerModalProps {
  video: VideoItem | null;
  networks: SocialNetwork[];
  canEdit: boolean;
  canMarkStatus?: boolean;
  canEditMeta?: boolean;
  canDeleteVideo?: boolean;
  canDownload?: boolean;
  storageKey?: string;
  ownerUid?: string | null;
  groupId?: string | null;
  groupKey?: CryptoKey | null;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
  onTogglePlatform: (video: VideoItem, platform: VideoPlatform) => void;
  onPickRandomUnpublished?: () => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
  onTransferToGroup?: (video: VideoItem) => void;
  onAttachLocalFile?: (video: VideoItem, file: File) => void;
}

export function VideoPlayerModal({
  video,
  networks,
  canEdit,
  canMarkStatus,
  canEditMeta,
  canDeleteVideo,
  canDownload = true,
  storageKey,
  ownerUid,
  groupId,
  groupKey,
  onClose,
  onPublish,
  onTogglePlatform,
  onPickRandomUnpublished,
  onEdit,
  onDelete,
  onTransferToGroup,
  onAttachLocalFile,
}: VideoPlayerModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadedBlob, setLoadedBlob] = useState<Blob | null>(null);
  const [isLoadingBlob, setIsLoadingBlob] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [blobError, setBlobError] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const mp4FallbackTriedRef = useRef(false);
  const fallbackObjectUrlRef = useRef<string | null>(null);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const manualObjectUrlRef = useRef<string | null>(null);

  const canMark = canMarkStatus ?? canEdit;
  const canModify = canEditMeta ?? canEdit;
  const canRemove = canDeleteVideo ?? canEdit;
  const effectiveStorageKey = storageKey || video?.id || '';

  const videoId = video?.id ?? '';
  const videoSourceType = video?.sourceType;
  const videoChunkCount = video?.chunkCount ?? 0;
  const videoMimeType = video?.mimeType;
  const videoFileName = video?.fileName;
  const videoThumbUrl = video?.thumbnailDataUrl;

  useEffect(() => {
    if (fallbackObjectUrlRef.current) {
      URL.revokeObjectURL(fallbackObjectUrlRef.current);
      fallbackObjectUrlRef.current = null;
    }
    if (manualObjectUrlRef.current) {
      URL.revokeObjectURL(manualObjectUrlRef.current);
      manualObjectUrlRef.current = null;
    }
    mp4FallbackTriedRef.current = false;
    setPlaybackError(null);

    if (!videoId || videoSourceType !== 'file') {
      setBlobUrl(null);
      setLoadedBlob(null);
      setBlobError(null);
      setDownloadProgress(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setBlobUrl(null);
    setLoadedBlob(null);
    setIsLoadingBlob(true);
    setBlobError(null);
    setDownloadProgress(null);

    const loadMedia = async () => {
      if (!groupId || canDownload) {
        const localBlob = await getVideoBlob(effectiveStorageKey).catch(() => null);
        if (localBlob && (await isBlobReadable(localBlob))) {
          return normalizePlayableVideoBlob(localBlob, videoFileName, videoMimeType);
        }
        if (videoId && videoId !== effectiveStorageKey) {
          const fallbackLocal = await getVideoBlob(videoId).catch(() => null);
          if (fallbackLocal && (await isBlobReadable(fallbackLocal))) {
            return normalizePlayableVideoBlob(fallbackLocal, videoFileName, videoMimeType);
          }
        }
      }

      if (groupId && groupKey && videoChunkCount > 0) {
        const groupBlob = await downloadGroupVideoBlob({
          groupId,
          videoId,
          key: groupKey,
          mimeType: videoMimeType,
          expectedChunkCount: videoChunkCount,
          cacheLocally: canDownload,
          onProgress: (pct) => {
            if (active) setDownloadProgress(pct);
          },
        });
        return normalizePlayableVideoBlob(groupBlob, videoFileName, videoMimeType);
      }

      if (!groupId && ownerUid && videoChunkCount > 0) {
        const cloudBlob = await downloadPersonalVideoBlob({
          uid: ownerUid,
          videoId,
          mimeType: videoMimeType,
          expectedChunkCount: videoChunkCount,
          onProgress: (pct) => {
            if (active) setDownloadProgress(pct);
          },
        });
        if (cloudBlob && !videoThumbUrl) {
          void extractVideoMetadata(cloudBlob)
            .then((meta) => {
              if (meta.thumbnailDataUrl) {
                return saveVideoThumbnail(effectiveStorageKey, meta.thumbnailDataUrl);
              }
              return undefined;
            })
            .catch(() => {});
        }
        return cloudBlob ? normalizePlayableVideoBlob(cloudBlob, videoFileName, videoMimeType) : null;
      }

      return null;
    };

    const formatPlayerErrorMessage = (err: unknown, fallback: string): string => {
      const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      if (!raw) return fallback;
      const trimmed = raw.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed) as { error?: unknown };
          if (typeof parsed.error === 'string' && parsed.error.trim()) {
            const inner = parsed.error.trim();
            if (/permission[- ]denied|missing or insufficient permissions/i.test(inner)) {
              return 'Нет доступа к файлу в облаке. Проверьте вход в Google-аккаунт.';
            }
            if (/offline|unavailable|network|deadline/i.test(inner)) {
              return 'Не удалось загрузить видео из облака из-за слабого соединения. Попробуйте ещё раз или выберите файл с устройства.';
            }
            return inner;
          }
        } catch {
          return fallback;
        }
      }
      return raw;
    };

    loadMedia()
      .then((blob) => {
        if (!active) return;
        if (!blob) {
          setBlobError(
            groupId
              ? 'Файл видео не найден в этой группе.'
              : 'Этот файл ещё не загружен в облако и не найден на этом устройстве. Нажмите «Открыть файл с устройства», чтобы посмотреть его сейчас и загрузить в облако.',
          );
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setLoadedBlob(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (active) {
          setBlobError(formatPlayerErrorMessage(err, 'Не удалось загрузить видеофайл.'));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingBlob(false);
          setDownloadProgress(null);
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (fallbackObjectUrlRef.current) {
        URL.revokeObjectURL(fallbackObjectUrlRef.current);
        fallbackObjectUrlRef.current = null;
      }
      if (manualObjectUrlRef.current) {
        URL.revokeObjectURL(manualObjectUrlRef.current);
        manualObjectUrlRef.current = null;
      }
    };
  }, [
    videoId,
    videoSourceType,
    videoChunkCount,
    videoMimeType,
    videoFileName,
    videoThumbUrl,
    effectiveStorageKey,
    ownerUid,
    groupId,
    groupKey,
    canDownload,
  ]);

  if (!video) return null;

  const platformMap = getPublishedPlatforms(video);
  const allPublished = networks.length > 0 && networks.every((n) => Boolean(platformMap[n.id]));
  const anyPublished = isPublishedAnywhere(platformMap);
  const parsed = video.sourceType === 'url' ? parseVideoUrl(video.videoUrl) : null;
  const postText = [video.title, video.caption].filter(Boolean).join('\n\n');

  const handleCopy = async () => {
    const ok = await copyToClipboard(postText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePickLocalFile = (file: File | null | undefined) => {
    if (!file) return;
    if (manualObjectUrlRef.current) {
      URL.revokeObjectURL(manualObjectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    manualObjectUrlRef.current = nextUrl;
    mp4FallbackTriedRef.current = false;
    setBlobError(null);
    setPlaybackError(null);
    setLoadedBlob(file);
    setBlobUrl(nextUrl);

    if (!groupId || canDownload) {
      void saveVideoBlob(effectiveStorageKey, file, file.name).catch(() => {});
    }
    onAttachLocalFile?.(video, file);
  };

  const handleDownloadFile = async () => {
    if (!canDownload) return;
    let blob: Blob | null = loadedBlob;
    if (!blob || !(await isBlobReadable(blob))) {
      const local = await getVideoBlob(effectiveStorageKey).catch(() => null);
      blob = local && (await isBlobReadable(local)) ? local : null;
    }
    if (!blob && groupId && groupKey && (video.chunkCount ?? 0) > 0) {
      setIsLoadingBlob(true);
      try {
        blob = await downloadGroupVideoBlob({
          groupId,
          videoId: video.id,
          key: groupKey,
          mimeType: video.mimeType,
          expectedChunkCount: video.chunkCount,
          cacheLocally: canDownload,
          onProgress: setDownloadProgress,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.trim().startsWith('{')) {
          try {
            const parsedErr = JSON.parse(msg) as { error?: unknown };
            setBlobError(
              typeof parsedErr.error === 'string' && parsedErr.error.trim()
                ? parsedErr.error.trim()
                : 'Не удалось скачать видео из группы.',
            );
          } catch {
            setBlobError('Не удалось скачать видео из группы.');
          }
        } else {
          setBlobError(msg || 'Не удалось скачать видео из группы.');
        }
        return;
      } finally {
        setIsLoadingBlob(false);
        setDownloadProgress(null);
      }
    } else if (!blob && !groupId && ownerUid && (video.chunkCount ?? 0) > 0) {
      setIsLoadingBlob(true);
      try {
        blob = await downloadPersonalVideoBlob({
          uid: ownerUid,
          videoId: video.id,
          mimeType: video.mimeType,
          expectedChunkCount: video.chunkCount,
          onProgress: setDownloadProgress,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.trim().startsWith('{')) {
          try {
            const parsedErr = JSON.parse(msg) as { error?: unknown };
            setBlobError(
              typeof parsedErr.error === 'string' && parsedErr.error.trim()
                ? parsedErr.error.trim()
                : 'Не удалось скачать видео из облака.',
            );
          } catch {
            setBlobError('Не удалось скачать видео из облака.');
          }
        } else {
          setBlobError(msg || 'Не удалось скачать видео из облака.');
        }
        return;
      } finally {
        setIsLoadingBlob(false);
        setDownloadProgress(null);
      }
    }
    if (!blob) {
      setBlobError('Файл видео не найден.');
      return;
    }
    const safeDownloadName = (video.fileName || `${video.title}.mp4`).replace(
      /[\\/:*?"<>|\u0000-\u001f]/g,
      '_',
    );
    triggerBlobDownload(blob, safeDownloadName || 'video.mp4');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 short-landscape:p-2 dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border shadow-2xl short-landscape:max-h-[calc(100dvh-1rem)] short-landscape:max-w-[min(96vw,960px)] short-landscape:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-video max-h-[48dvh] w-full shrink-0 overflow-hidden bg-[#0B1120] sm:max-h-[56dvh] short-landscape:aspect-auto short-landscape:h-auto short-landscape:max-h-none short-landscape:min-h-[250px] short-landscape:w-[56%]">
          {video.sourceType === 'file' ? (
            isLoadingBlob ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-sm text-slate-300">
                <span>
                  {downloadProgress !== null
                    ? groupId
                      ? `Расшифровка и загрузка из группы... ${downloadProgress}%`
                      : `Загрузка видео из облака... ${downloadProgress}%`
                    : 'Загрузка видео...'}
                </span>
                {downloadProgress !== null && (
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-blue-500 transition-all duration-150"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                )}
              </div>
            ) : playbackError ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-slate-200">
                <p className="max-w-md leading-relaxed text-slate-300">{playbackError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {canDownload && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadFile()}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                    >
                      <Download className="h-4 w-4" />
                      Скачать и открыть на телефоне
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => localFileInputRef.current?.click()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Открыть файл с устройства
                  </button>
                </div>
              </div>
            ) : blobUrl ? (
              <video
                key={blobUrl}
                src={blobUrl}
                poster={video.thumbnailDataUrl || undefined}
                controls
                preload="metadata"
                controlsList={canDownload ? undefined : 'nodownload noplaybackrate'}
                disablePictureInPicture={!canDownload}
                onContextMenu={(e) => {
                  if (!canDownload) e.preventDefault();
                }}
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  void el.play().catch(() => {
                    // Mobile browsers often block autoplay with sound; user can press Play manually
                  });
                }}
                onError={() => {
                  if (!mp4FallbackTriedRef.current && loadedBlob && loadedBlob.type !== 'video/mp4') {
                    mp4FallbackTriedRef.current = true;
                    const mp4Blob = new Blob([loadedBlob], { type: 'video/mp4' });
                    const nextUrl = URL.createObjectURL(mp4Blob);
                    if (fallbackObjectUrlRef.current) {
                      URL.revokeObjectURL(fallbackObjectUrlRef.current);
                    }
                    fallbackObjectUrlRef.current = nextUrl;
                    setBlobUrl(nextUrl);
                    return;
                  }
                  setPlaybackError(
                    'Браузер на этом устройстве не поддерживает видеокодек этого файла (например, HEVC/MKV). Вы можете скачать файл или выбрать другой локальный файл с устройства.',
                  );
                }}
                playsInline
                className="absolute inset-0 h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-slate-300">
                <p className="max-w-md leading-relaxed">
                  {blobError || 'Видеофайл недоступен.'}
                </p>
                <button
                  type="button"
                  onClick={() => localFileInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                >
                  <FolderOpen className="h-4 w-4" />
                  Открыть файл с устройства
                </button>
              </div>
            )
          ) : parsed?.kind === 'direct-video' && parsed.embedUrl ? (
            <video
              src={parsed.embedUrl}
              controls
              controlsList={canDownload ? undefined : 'nodownload noplaybackrate'}
              disablePictureInPicture={!canDownload}
              onContextMenu={(e) => {
                if (!canDownload) e.preventDefault();
              }}
              autoPlay
              playsInline
              className="absolute inset-0 h-full w-full bg-black object-contain"
            />
          ) : parsed?.embedUrl ? (
            <iframe
              src={parsed.embedUrl}
              title={video.title}
              className="absolute inset-0 h-full w-full border-0"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-slate-200">
              <p className="text-sm text-slate-300">
                Эту ссылку нельзя встроить напрямую, но её можно открыть в новой вкладке.
              </p>
              {video.videoUrl && isSafeHttpUrl(video.videoUrl) && (
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                >
                  <ExternalLink className="h-4 w-4" />
                  Открыть видео
                </a>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть плеер"
            className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
          <input
            ref={localFileInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.webm,.m4v,.mkv,.avi,.3gp"
            className="hidden"
            onChange={(e) => {
              handlePickLocalFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 short-landscape:px-4 short-landscape:py-3.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="kadr-muted-text text-[#64748B] tabular-nums dark:text-slate-400">
              Добавлено:{' '}
              <span className="font-mono text-[#334155] dark:text-slate-200">
                {formatDateRu(video.addedAt)}
              </span>
            </span>
            {video.uploaderName && (
              <>
                <span className="text-[#CBD5E1] dark:text-slate-600" aria-hidden="true">·</span>
                <span className="kadr-muted-text text-[#64748B] dark:text-slate-400">
                  От: <span className="font-medium text-[#334155] dark:text-slate-200">{video.uploaderName}</span>
                </span>
              </>
            )}
            {video.fileSize ? (
              <>
                <span className="text-[#CBD5E1] dark:text-slate-600" aria-hidden="true">·</span>
                <span className="kadr-muted-text font-mono text-[#64748B] tabular-nums dark:text-slate-400">
                  {formatFileSize(video.fileSize)}
                </span>
              </>
            ) : null}
          </div>

          <h2 id="player-modal-title" className="mt-2 text-xl font-semibold text-[#0F172A] dark:text-slate-100">
            {video.title}
          </h2>

          {networks.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {networks.map((net) => {
                const date = platformMap[net.id];
                const done = Boolean(date);
                return (
                  <button
                    key={net.id}
                    type="button"
                    disabled={!canMark}
                    onClick={() => onTogglePlatform(video, net.id)}
                    title={
                      canMark
                        ? done
                          ? `Снять отметку для ${net.label}`
                          : `Отметить выложенным в ${net.label}`
                        : undefined
                    }
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      done
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-300'
                        : 'kadr-control'
                    } ${canMark ? 'hover:opacity-90' : 'cursor-default'}`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-slate-500" />
                      )}
                      <span className="truncate">
                        {net.label}: {done ? 'выложено' : 'не выложено'}
                      </span>
                    </span>
                    {date && (
                      <span className="shrink-0 font-mono text-[11px] opacity-80 tabular-nums">
                        {formatDateRu(date)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {video.caption && (
            <div className="kadr-subsurface mt-4 rounded-lg border p-3.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="kadr-muted-text text-xs font-medium text-[#64748B] dark:text-slate-400">Текст поста</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="kadr-accent-text inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] dark:text-blue-400 dark:hover:text-blue-300"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Скопировать
                    </>
                  )}
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                {video.caption}
              </p>
            </div>
          )}

          {video.tags.length > 0 && (
            <p className="kadr-muted-text mt-3 text-xs text-[#64748B] dark:text-slate-400">{video.tags.join(' · ')}</p>
          )}

          <div className="kadr-divider mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {video.sourceType === 'file' && canDownload && !blobError && (
                <button
                  type="button"
                  onClick={() => void handleDownloadFile()}
                  disabled={isLoadingBlob}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать
                </button>
              )}
              {video.sourceType === 'file' && !groupId && (
                <button
                  type="button"
                  onClick={() => localFileInputRef.current?.click()}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                  title="Выбрать локальный видеофайл с этого устройства для просмотра"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  С устройства
                </button>
              )}
              {video.sourceType === 'file' && !canDownload && (
                <span className="kadr-subsurface inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs text-[#64748B] dark:text-slate-400">
                  <Lock className="h-3.5 w-3.5" />
                  Скачивание отключено создателем
                </span>
              )}
              {video.sourceType === 'url' &&
                video.videoUrl &&
                isSafeHttpUrl(video.videoUrl) &&
                (canDownload || parsed?.kind !== 'direct-video') && (
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={canDownload && parsed?.kind === 'direct-video' ? true : undefined}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                >
                  {canDownload && parsed?.kind === 'direct-video' ? (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      Скачать
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" />
                      Открыть ссылку
                    </>
                  )}
                </a>
              )}
              {onPickRandomUnpublished && (
                <button
                  type="button"
                  onClick={onPickRandomUnpublished}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Другой
                </button>
              )}
              {onTransferToGroup && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTransferToGroup(video);
                  }}
                  className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                >
                  <FolderInput className="h-3.5 w-3.5" />
                  В группу
                </button>
              )}
            </div>

            {(canMark || canModify || canRemove) && (
              <div className="flex flex-wrap items-center gap-2">
                {canMark && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPublish(video);
                    }}
                    className="kadr-btn-primary inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {allPublished ? 'Статус' : anyPublished ? 'Довыложить' : 'Выложить'}
                  </button>
                )}

                {canModify && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEdit(video);
                    }}
                    className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Изменить
                  </button>
                )}

                {canRemove && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDelete(video);
                    }}
                    className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border border-[#FECACA]/80 px-3 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Удалить
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


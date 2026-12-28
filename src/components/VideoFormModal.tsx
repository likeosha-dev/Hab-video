import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Film, Link2, Upload, X } from 'lucide-react';
import type {
  PlatformPublishMap,
  PublishedHistoryItem,
  SocialNetwork,
  VideoItem,
  VideoPlatform,
  VideoSourceType,
  VideoStatus,
} from '../types/video';
import { getNetworkLabel } from '../types/video';
import {
  computeFileFingerprint,
  deriveStatusFromPlatforms,
  type DuplicateMatch,
  extractVideoMetadata,
  findDuplicateMatch,
  formatDateRu,
  formatFileSize,
  formatPlatformSummaryRu,
  fromDateTimeLocalValue,
  generateId,
  getPublishedPlatforms,
  inferVideoMimeType,
  isSafeHttpUrl,
  isVideoFileLike,
  toDateTimeLocalValue,
} from '../utils/videoHelpers';
import { GROUP_MAX_FILE_BYTES } from '../lib/groupSync';
import { saveVideoBlob } from '../utils/videoDb';
import { triggerFeedback } from '../utils/feedback';

interface VideoFormModalProps {
  isOpen: boolean;
  editingVideo: VideoItem | null;
  networks: SocialNetwork[];
  existingVideos: VideoItem[];
  publishedHistory: PublishedHistoryItem[];
  isGroupMode?: boolean;
  onClose: () => void;
  onSaved: (video: VideoItem, isEdit: boolean, fileBlob?: Blob | null) => void;
  onSavedBatch: (videos: VideoItem[], fileBlobs?: Array<{ id: string; file: Blob }>) => void;
  onSavedGroupVideo?: (
    video: VideoItem,
    isEdit: boolean,
    fileBlob: Blob | null,
    onProgress?: (pct: number) => void,
  ) => Promise<void>;
  onSavedGroupBatch?: (
    entries: Array<{ video: VideoItem; file: Blob }>,
    onFileProgress?: (index: number, pct: number) => void,
  ) => Promise<void>;
}

interface PendingFile {
  id: string;
  file: File;
  title: string;
  contentHash?: string;
}

function titleFromFileName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Видео';
}

export function VideoFormModal({
  isOpen,
  editingVideo,
  networks,
  existingVideos,
  publishedHistory,
  isGroupMode = false,
  onClose,
  onSaved,
  onSavedBatch,
  onSavedGroupVideo,
  onSavedGroupBatch,
}: VideoFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sourceType, setSourceType] = useState<VideoSourceType>('file');
  const [selectedFiles, setSelectedFiles] = useState<PendingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [platform, setPlatform] = useState<VideoPlatform>(networks[0]?.id ?? 'telegram');
  const [selectedPublishIds, setSelectedPublishIds] = useState<string[]>(() =>
    networks.map((n) => n.id),
  );
  const [tagsText, setTagsText] = useState('');
  const [status, setStatus] = useState<VideoStatus>('draft');
  const [addedAtInput, setAddedAtInput] = useState('');
  const [publishedAtInput, setPublishedAtInput] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{ current: number; total: number } | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const isBatchMode = !editingVideo && sourceType === 'file' && selectedFiles.length > 1;

  useEffect(() => {
    if (error) {
      triggerFeedback('error');
    }
  }, [error]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSelectedFiles([]);
    setIsSaving(false);
    setSaveProgress(null);
    setUploadPct(null);

    const defaultPlatform = networks[0]?.id ?? 'telegram';
    const allIds = networks.map((n) => n.id);

    if (editingVideo) {
      const existingMap = getPublishedPlatforms(editingVideo);
      const publishedActiveIds = allIds.filter((id) => Boolean(existingMap[id]));
      setSourceType(editingVideo.sourceType);
      setTitle(editingVideo.title);
      setCaption(editingVideo.caption);
      setVideoUrl(editingVideo.videoUrl ?? '');
      setPlatform(editingVideo.platform || defaultPlatform);
      setSelectedPublishIds(
        publishedActiveIds.length > 0
          ? publishedActiveIds
          : allIds.includes(editingVideo.platform)
            ? [editingVideo.platform]
            : allIds,
      );
      setTagsText(editingVideo.tags.join(', '));
      setStatus(editingVideo.status);
      setAddedAtInput(toDateTimeLocalValue(editingVideo.addedAt));
      setPublishedAtInput(toDateTimeLocalValue(editingVideo.publishedAt));
    } else {
      setSourceType('file');
      setTitle('');
      setCaption('');
      setVideoUrl('');
      setPlatform(defaultPlatform);
      setSelectedPublishIds(allIds);
      setTagsText('');
      setStatus('draft');
      setAddedAtInput(toDateTimeLocalValue(new Date().toISOString()));
      setPublishedAtInput('');
    }
  }, [isOpen, editingVideo, networks]);

  const pendingMatches = useMemo(() => {
    const map = new Map<string, DuplicateMatch | 'batch_dup'>();
    const seenHashes = new Set<string>();
    const seenNameSizes = new Set<string>();

    for (const entry of selectedFiles) {
      const match = findDuplicateMatch(
        {
          sourceType: 'file',
          title: isBatchMode ? entry.title : title || entry.title,
          fileName: entry.file.name,
          fileSize: entry.file.size,
          contentHash: entry.contentHash,
        },
        existingVideos,
        publishedHistory,
        editingVideo?.id,
      );

      if (match && match.isStrong) {
        map.set(entry.id, match);
        continue;
      }

      const hashKey = entry.contentHash;
      const nameSizeKey = `${entry.file.name.trim().toLowerCase()}::${entry.file.size}`;
      if ((hashKey && seenHashes.has(hashKey)) || (!hashKey && seenNameSizes.has(nameSizeKey))) {
        map.set(entry.id, 'batch_dup');
        continue;
      }
      if (hashKey) seenHashes.add(hashKey);
      seenNameSizes.add(nameSizeKey);

      if (match) {
        map.set(entry.id, match);
      }
    }

    return map;
  }, [selectedFiles, existingVideos, publishedHistory, editingVideo?.id, isBatchMode, title]);

  const urlOrTitleMatch = useMemo((): DuplicateMatch | null => {
    if (isBatchMode) return null;
    if (sourceType === 'url') {
      return findDuplicateMatch(
        {
          sourceType: 'url',
          title,
          videoUrl,
        },
        existingVideos,
        publishedHistory,
        editingVideo?.id,
      );
    }
    if (selectedFiles.length === 1) {
      const single = pendingMatches.get(selectedFiles[0].id);
      return single && single !== 'batch_dup' ? single : null;
    }
    if (title.trim().length >= 3) {
      return findDuplicateMatch(
        {
          sourceType: 'file',
          title,
          fileName: editingVideo?.fileName,
          fileSize: editingVideo?.fileSize,
          contentHash: editingVideo?.contentHash,
        },
        existingVideos,
        publishedHistory,
        editingVideo?.id,
      );
    }
    return null;
  }, [
    isBatchMode,
    sourceType,
    title,
    videoUrl,
    existingVideos,
    publishedHistory,
    editingVideo,
    selectedFiles,
    pendingMatches,
  ]);

  const duplicateBatchCount = useMemo(() => {
    if (!isBatchMode) return 0;
    let count = 0;
    for (const val of pendingMatches.values()) {
      if (val === 'batch_dup' || val.isStrong) count += 1;
    }
    return count;
  }, [isBatchMode, pendingMatches]);

  const hasStrongDuplicateWarning = isBatchMode
    ? duplicateBatchCount > 0
    : Boolean(urlOrTitleMatch?.isStrong);

  if (!isOpen) return null;

  const handleFilesChosen = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const validVideos = incoming.filter((f) => isVideoFileLike(f));

    if (validVideos.length === 0) {
      setError('Пожалуйста, выберите видеофайлы (MP4, WebM, MOV и т. п.).');
      return;
    }

    const allowedVideos = isGroupMode
      ? validVideos.filter((f) => f.size <= GROUP_MAX_FILE_BYTES)
      : validVideos;
    const oversizedCount = validVideos.length - allowedVideos.length;

    if (allowedVideos.length === 0 && oversizedCount > 0) {
      setError(
        'Файлы больше 100 МБ нельзя загрузить в зашифрованное облако группы — сожмите видео или добавьте по ссылке.',
      );
      return;
    }

    if (oversizedCount > 0) {
      setError(
        `Пропущено файлов больше 100 МБ: ${oversizedCount} (лимит для зашифрованного облака группы).`,
      );
    } else if (validVideos.length < incoming.length) {
      setError('Часть файлов пропущена — поддерживаются только видеофайлы.');
    } else {
      setError(null);
    }

    if (editingVideo) {
      const first = allowedVideos[0];
      const entryId = editingVideo.id;
      setSelectedFiles([{ id: entryId, file: first, title: title || titleFromFileName(first.name) }]);
      if (!title.trim()) {
        setTitle(titleFromFileName(first.name));
      }
      void computeFileFingerprint(first)
        .then((hash) => {
          setSelectedFiles((prev) =>
            prev.map((item) => (item.id === entryId ? { ...item, contentHash: hash } : item)),
          );
        })
        .catch(() => {
          // Non-fatal fallback
        });
      return;
    }

    const mapped: PendingFile[] = allowedVideos.map((file) => ({
      id: generateId(),
      file,
      title: titleFromFileName(file.name),
    }));

    setSelectedFiles((prev) => {
      const next = [...prev, ...mapped];
      if (next.length === 1 && !title.trim()) {
        setTitle(next[0].title);
      }
      return next;
    });

    // Compute fast SHA-256 content fingerprints in background for accurate duplicate detection
    for (const entry of mapped) {
      void computeFileFingerprint(entry.file)
        .then((hash) => {
          setSelectedFiles((prev) =>
            prev.map((item) => (item.id === entry.id ? { ...item, contentHash: hash } : item)),
          );
        })
        .catch(() => {
          // Fallback matching by name + size still works
        });
    }
  };

  const handleRemovePendingFile = (id: string) => {
    setSelectedFiles((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 1 && !title.trim()) {
        setTitle(next[0].title);
      }
      return next;
    });
  };

  const handleRemoveDuplicates = () => {
    setSelectedFiles((prev) =>
      prev.filter((item) => {
        const match = pendingMatches.get(item.id);
        return !(match === 'batch_dup' || (match && match.isStrong));
      }),
    );
  };

  const handlePendingTitleChange = (id: string, nextTitle: string) => {
    setSelectedFiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title: nextTitle } : item)),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const addedAtIso = fromDateTimeLocalValue(addedAtInput) ?? new Date().toISOString();
    const publishedAtIso =
      status === 'published'
        ? fromDateTimeLocalValue(publishedAtInput) ?? new Date().toISOString()
        : null;

    const tags = tagsText
      .split(',')
      .map((t) => t.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 8);

    // Batch mode: save multiple local video files at once
    if (isBatchMode) {
      setIsSaving(true);
      setSaveProgress({ current: 0, total: selectedFiles.length });
      setUploadPct(isGroupMode ? 0 : null);
      const created: VideoItem[] = [];
      const batchEntries: Array<{ video: VideoItem; file: Blob }> = [];
      try {
        for (let i = 0; i < selectedFiles.length; i++) {
          const entry = selectedFiles[i];
          setSaveProgress({ current: i + 1, total: selectedFiles.length });
          if (!isGroupMode) {
            await saveVideoBlob(entry.id, entry.file, entry.file.name);
          }
          const meta = await extractVideoMetadata(entry.file);
          const contentHash =
            entry.contentHash ?? (await computeFileFingerprint(entry.file).catch(() => undefined));
          const initialMap: PlatformPublishMap = {};
          if (status === 'published' && publishedAtIso) {
            for (const netId of selectedPublishIds) {
              initialMap[netId] = publishedAtIso;
            }
          }
          const derived = deriveStatusFromPlatforms(initialMap);
          const resolvedMime = inferVideoMimeType(entry.file.name, entry.file.type);
          const videoItem: VideoItem = {
            id: entry.id,
            title: (entry.title.trim() || titleFromFileName(entry.file.name)).slice(0, 140),
            caption: caption.trim().slice(0, 2000),
            sourceType: 'file',
            fileName: entry.file.name,
            fileSize: entry.file.size,
            mimeType: resolvedMime,
            durationSec: meta.durationSec,
            contentHash,
            thumbnailDataUrl: meta.thumbnailDataUrl,
            platform,
            tags,
            status: derived.status,
            addedAt: addedAtIso,
            publishedAt: derived.publishedAt,
            publishedPlatforms: initialMap,
          };
          created.push(videoItem);
          batchEntries.push({ video: videoItem, file: entry.file });
        }

        if (isGroupMode && onSavedGroupBatch) {
          await onSavedGroupBatch(batchEntries, (idx, pct) => {
            setSaveProgress({ current: idx + 1, total: batchEntries.length });
            setUploadPct(pct);
          });
        } else {
          onSavedBatch(
            created,
            batchEntries.map((entry) => ({ id: entry.video.id, file: entry.file })),
          );
        }
        onClose();
      } catch (err) {
        if (isGroupMode) {
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось зашифровать и загрузить видео в группу.',
          );
        } else {
          setError('Не удалось сохранить часть видео. Проверьте свободное место в браузере.');
          if (created.length > 0) {
            onSavedBatch(
              created,
              batchEntries.map((entry) => ({ id: entry.video.id, file: entry.file })),
            );
          }
        }
      } finally {
        setIsSaving(false);
        setSaveProgress(null);
        setUploadPct(null);
      }
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Укажите название видео.');
      return;
    }

    if (sourceType === 'url') {
      const trimmedUrl = videoUrl.trim();
      if (!trimmedUrl || !isSafeHttpUrl(trimmedUrl)) {
        setError('Введите корректную ссылку, начинающуюся с https:// или http://.');
        return;
      }
    } else if (!editingVideo && selectedFiles.length === 0) {
      setError('Выберите хотя бы один видеофайл или переключитесь на добавление по ссылке.');
      return;
    } else if (editingVideo && editingVideo.sourceType === 'url' && selectedFiles.length === 0) {
      setError('Чтобы переключить ролик на файл, выберите видеофайл с устройства.');
      return;
    }

    setIsSaving(true);
    setUploadPct(isGroupMode ? 0 : null);
    try {
      const singleFile = selectedFiles[0]?.file ?? null;
      const id = editingVideo?.id ?? selectedFiles[0]?.id ?? generateId();
      let durationSec = editingVideo?.durationSec;
      let thumbnailDataUrl = editingVideo?.thumbnailDataUrl;
      let fileName = editingVideo?.fileName;
      let fileSize = editingVideo?.fileSize;
      let mimeType = editingVideo?.mimeType;
      let contentHash = editingVideo?.contentHash;

      if (sourceType === 'file' && singleFile) {
        if (!isGroupMode) {
          await saveVideoBlob(id, singleFile, singleFile.name);
        }
        const meta = await extractVideoMetadata(singleFile);
        contentHash =
          selectedFiles[0]?.contentHash ??
          (await computeFileFingerprint(singleFile).catch(() => undefined));
        durationSec = meta.durationSec;
        thumbnailDataUrl = meta.thumbnailDataUrl;
        fileName = singleFile.name;
        fileSize = singleFile.size;
        mimeType = inferVideoMimeType(singleFile.name, singleFile.type);
      }

      if (sourceType === 'url' && editingVideo?.videoUrl !== videoUrl.trim()) {
        durationSec = undefined;
        thumbnailDataUrl = undefined;
        contentHash = undefined;
      }

      const existing = editingVideo ? getPublishedPlatforms(editingVideo) : {};
      const nextPublishedPlatforms: PlatformPublishMap = {};
      if (status === 'published' && publishedAtIso) {
        // Keep marks for currently hidden/removed networks intact
        for (const [key, val] of Object.entries(existing)) {
          if (!networks.some((n) => n.id === key) && val) {
            nextPublishedPlatforms[key] = val;
          }
        }
        for (const net of networks) {
          nextPublishedPlatforms[net.id] = selectedPublishIds.includes(net.id)
            ? existing[net.id] ?? publishedAtIso
            : null;
        }
        // If no active networks are configured, store under selected platform
        if (networks.length === 0 && platform) {
          nextPublishedPlatforms[platform] = existing[platform] ?? publishedAtIso;
        }
      }
      const derived = deriveStatusFromPlatforms(nextPublishedPlatforms);

      const item: VideoItem = {
        id,
        title: trimmedTitle,
        caption: caption.trim(),
        sourceType,
        videoUrl: sourceType === 'url' ? videoUrl.trim() : undefined,
        fileName: sourceType === 'file' ? fileName : undefined,
        fileSize: sourceType === 'file' ? fileSize : undefined,
        mimeType: sourceType === 'file' ? mimeType : undefined,
        durationSec,
        contentHash: sourceType === 'file' ? contentHash : undefined,
        thumbnailDataUrl,
        platform,
        tags,
        status: derived.status,
        addedAt: addedAtIso,
        publishedAt: derived.publishedAt,
        publishedPlatforms: nextPublishedPlatforms,
        chunkCount: editingVideo?.chunkCount,
        uploaderName: editingVideo?.uploaderName,
      };

      if (isGroupMode && onSavedGroupVideo) {
        await onSavedGroupVideo(
          item,
          Boolean(editingVideo),
          sourceType === 'file' ? singleFile : null,
          (pct) => setUploadPct(pct),
        );
      } else {
        onSaved(item, Boolean(editingVideo), sourceType === 'file' ? singleFile : null);
      }
      onClose();
    } catch (err) {
      setError(
        isGroupMode && err instanceof Error
          ? err.message
          : 'Не удалось сохранить видео. Проверьте свободное место в браузере.',
      );
    } finally {
      setIsSaving(false);
      setUploadPct(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-form-title"
      onClick={onClose}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-xl flex-col overflow-hidden rounded-xl border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex shrink-0 items-center justify-between border-b px-4 py-4 sm:px-6">
          <h2 id="video-form-title" className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
            {editingVideo
              ? 'Редактировать видео'
              : isBatchMode
                ? `Добавить видео (${selectedFiles.length})`
                : 'Добавить видео'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                Источник видео
              </span>
              <div className="kadr-segmented grid grid-cols-2 gap-1.5 rounded-lg border p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSourceType('file');
                    setError(null);
                  }}
                  className={`inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold leading-tight transition-colors ${
                    sourceType === 'file'
                      ? 'kadr-segmented-active'
                      : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Файлы с устройства</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceType('url');
                    setError(null);
                  }}
                  className={`inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold leading-tight transition-colors ${
                    sourceType === 'url'
                      ? 'kadr-segmented-active'
                      : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Ссылка на видео</span>
                </button>
              </div>
            </div>

            {sourceType === 'file' ? (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi,.3gp"
                  multiple={!editingVideo}
                  className="hidden"
                  onChange={(e) => {
                    handleFilesChosen(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFilesChosen(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors ${
                    isDragging
                      ? 'kadr-selected kadr-row-selected'
                      : 'kadr-subsurface'
                  }`}
                >
                  <Film className="kadr-muted-text h-6 w-6 text-[#64748B] dark:text-slate-400" />
                  {selectedFiles.length === 1 ? (
                    <div className="mt-2">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        {selectedFiles[0].file.name}
                      </p>
                      <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] tabular-nums dark:text-slate-400">
                        {formatFileSize(selectedFiles[0].file.size)}
                        {!editingVideo ? ' · Нажмите, чтобы добавить ещё видео' : ' · Нажмите, чтобы заменить'}
                      </p>
                    </div>
                  ) : selectedFiles.length > 1 ? (
                    <div className="mt-2">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Выбрано файлов: {selectedFiles.length}
                      </p>
                      <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                        Нажмите или перетащите сюда, чтобы добавить ещё
                      </p>
                    </div>
                  ) : editingVideo?.sourceType === 'file' && editingVideo.fileName ? (
                    <div className="mt-2">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                        Текущий файл: {editingVideo.fileName}
                      </p>
                      <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                        Нажмите или перетащите другой файл, если нужно заменить
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                        Выберите одно или несколько видео
                      </p>
                      <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                        {isGroupMode
                          ? 'MP4, WebM, MOV до 100 МБ · сквозное шифрование группы'
                          : 'MP4, WebM, MOV — можно выделить сразу пачку файлов'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Selected batch list with editable per-video titles & duplicate badges */}
                {isBatchMode && (
                  <div className="space-y-2">
                    {duplicateBatchCount > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          Найдены повторы или уже выложенные видео: {duplicateBatchCount}
                        </span>
                        <button
                          type="button"
                          onClick={handleRemoveDuplicates}
                          className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] shadow-xs hover:bg-[#FEE2E2] dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900/70"
                        >
                          Убрать повторы ({duplicateBatchCount})
                        </button>
                      </div>
                    )}

                    <div className="kadr-subsurface kadr-divider max-h-52 divide-y overflow-y-auto rounded-lg border">
                      {selectedFiles.map((item, idx) => {
                        const match = pendingMatches.get(item.id);
                        const isHistory = match && match !== 'batch_dup' && match.source === 'in_history' && match.isStrong;
                        const isHubDup = match && match !== 'batch_dup' && match.source === 'in_hub' && match.isStrong;
                        const isBatchDup = match === 'batch_dup';
                        return (
                          <div
                            key={item.id}
                            className={`kadr-divider flex flex-col gap-1 px-3 py-2 ${
                              isHistory
                                ? 'bg-[#FEF2F2]/70 dark:bg-red-950/25'
                                : isHubDup || isBatchDup
                                  ? 'bg-[#FFFBEB]/70 dark:bg-amber-950/25'
                                  : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="kadr-muted-text w-5 shrink-0 font-mono text-xs text-[#94A3B8] tabular-nums dark:text-slate-500">
                                {idx + 1}.
                              </span>
                              <input
                                type="text"
                                value={item.title}
                                maxLength={140}
                                onChange={(e) => handlePendingTitleChange(item.id, e.target.value)}
                                aria-label={`Название видео ${idx + 1}`}
                                className="h-8 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-xs font-medium text-[#0F172A] hover:border-[#CBD5E1] focus:border-[#1D4ED8] focus:bg-black/5 focus:outline-none dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-white/10"
                              />
                              <span className="kadr-muted-text shrink-0 font-mono text-[11px] text-[#64748B] tabular-nums dark:text-slate-400">
                                {formatFileSize(item.file.size)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemovePendingFile(item.id)}
                                aria-label={`Убрать ${item.file.name}`}
                                className="shrink-0 rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-slate-500 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            {(isHistory || isHubDup || isBatchDup) && (
                              <p
                                className={`pl-7 text-[11px] font-medium ${
                                  isHistory
                                    ? 'text-[#B91C1C] dark:text-red-300'
                                    : 'text-[#B45309] dark:text-amber-300'
                                }`}
                              >
                                {isBatchDup
                                  ? 'Дубликат внутри выбранной пачки файлов'
                                  : isHistory
                                    ? `Уже было выложено${formatPlatformSummaryRu(match.matchedPlatforms, networks) ? ` (${formatPlatformSummaryRu(match.matchedPlatforms, networks)})` : ''}${match.matchedDate ? ` · ${formatDateRu(match.matchedDate)}` : ''} и удалено`
                                    : `Уже в хабе: «${match.matchedTitle}»${formatPlatformSummaryRu(match.matchedPlatforms, networks) ? ` (выложено: ${formatPlatformSummaryRu(match.matchedPlatforms, networks)})` : ' (не выложено)'}`}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="video-url" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Ссылка на видео
                </label>
                <input
                  id="video-url"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                />
              </div>
            )}

            {!isBatchMode && (
              <div>
                <label htmlFor="video-title" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Название ролика *
                </label>
                <input
                  id="video-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Разбор монтажа за 60 секунд"
                  maxLength={140}
                  className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                />
              </div>
            )}

            <div>
              <label htmlFor="video-caption" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                {isBatchMode ? 'Общий текст поста (необязательно)' : 'Текст поста для паблика'}
              </label>
              <textarea
                id="video-caption"
                rows={isBatchMode ? 2 : 3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Описание, которое удобно скопировать в один клик при публикации..."
                maxLength={2000}
                className="kadr-control w-full resize-y rounded-md border px-3 py-2 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Основная соцсеть
                </span>
                {networks.length <= 2 && networks.length > 0 ? (
                  <div
                    className={`kadr-segmented grid gap-1.5 rounded-lg border p-1 ${
                      networks.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {networks.map((net) => (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => setPlatform(net.id)}
                        className={`h-8 min-w-0 truncate rounded-md px-3 text-xs font-semibold transition-colors ${
                          platform === net.id
                            ? 'kadr-segmented-active'
                            : 'text-[#475569] hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-slate-100'
                        }`}
                      >
                        {net.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <select
                    aria-label="Основная соцсеть"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="kadr-control h-10 w-full rounded-md border px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  >
                    {networks.map((net) => (
                      <option key={net.id} value={net.id}>
                        {net.label}
                      </option>
                    ))}
                    {!networks.some((n) => n.id === platform) && (
                      <option value={platform}>{getNetworkLabel(networks, platform)}</option>
                    )}
                  </select>
                )}
              </div>
              <div>
                <label htmlFor="video-tags" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                  Теги (через запятую)
                </label>
                <input
                  id="video-tags"
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="юмор, гайд, клип"
                  className="kadr-control h-10 w-full rounded-md border px-3 text-sm placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="kadr-divider border-t pt-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="video-status" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Статус публикации
                  </label>
                  <select
                    id="video-status"
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as VideoStatus;
                      setStatus(next);
                      if (next === 'published' && !publishedAtInput) {
                        setPublishedAtInput(toDateTimeLocalValue(new Date().toISOString()));
                      }
                    }}
                    className="kadr-control h-10 w-full rounded-md border px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  >
                    <option value="draft">Не выложено</option>
                    <option value="published">Выложено</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="video-added-at" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Дата добавления
                  </label>
                  <input
                    id="video-added-at"
                    type="datetime-local"
                    value={addedAtInput}
                    onChange={(e) => setAddedAtInput(e.target.value)}
                    className="kadr-control h-10 w-full rounded-md border px-3 font-mono text-xs tabular-nums focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              {status === 'published' && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#475569] dark:text-slate-300">
                        Куда выложено
                      </span>
                      {networks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const allSelected = networks.every((n) =>
                              selectedPublishIds.includes(n.id),
                            );
                            setSelectedPublishIds(allSelected ? [] : networks.map((n) => n.id));
                          }}
                          className="kadr-accent-text text-[11px] font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          {networks.every((n) => selectedPublishIds.includes(n.id))
                            ? 'Снять все'
                            : 'Выбрать все'}
                        </button>
                      )}
                    </div>
                    {networks.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {networks.map((net) => {
                          const active = selectedPublishIds.includes(net.id);
                          return (
                            <button
                              key={net.id}
                              type="button"
                              onClick={() => {
                                setSelectedPublishIds((prev) =>
                                  prev.includes(net.id)
                                    ? prev.filter((id) => id !== net.id)
                                    : [...prev, net.id],
                                );
                              }}
                              aria-pressed={active}
                              className={`inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                active
                                  ? 'kadr-selected kadr-row-selected'
                                  : 'kadr-control'
                              }`}
                            >
                              {net.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="kadr-muted-text text-xs text-[#64748B] dark:text-slate-400">
                        Добавьте соцсети в Настройках.
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="video-published-at" className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Дата публикации
                    </label>
                    <input
                      id="video-published-at"
                      type="datetime-local"
                      value={publishedAtInput}
                      onChange={(e) => setPublishedAtInput(e.target.value)}
                      className="kadr-control h-10 w-full rounded-md border px-3 font-mono text-xs tabular-nums focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 dark:[color-scheme:dark]"
                    />
                  </div>
                </div>
              )}
            </div>

            {!isBatchMode && urlOrTitleMatch && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                  urlOrTitleMatch.source === 'in_history'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-0.5 leading-relaxed">
                  {urlOrTitleMatch.source === 'in_history' ? (
                    <>
                      <p className="font-semibold">
                        {urlOrTitleMatch.isStrong
                          ? 'Это видео уже было выложено ранее и удалено из хаба'
                          : `Похожее видео уже выкладывалось: «${urlOrTitleMatch.matchedTitle}»`}
                      </p>
                      <p className="opacity-90">
                        {urlOrTitleMatch.isStrong ? `Название в истории: «${urlOrTitleMatch.matchedTitle}». ` : ''}
                        {formatPlatformSummaryRu(urlOrTitleMatch.matchedPlatforms, networks)
                          ? `Выложено в ${formatPlatformSummaryRu(urlOrTitleMatch.matchedPlatforms, networks)}`
                          : 'Было отмечено как выложенное'}
                        {urlOrTitleMatch.matchedDate
                          ? ` · ${formatDateRu(urlOrTitleMatch.matchedDate)}`
                          : ''}
                        .
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">
                        {urlOrTitleMatch.isStrong
                          ? `Повтор: это видео уже есть в хабе («${urlOrTitleMatch.matchedTitle}»)`
                          : `В хабе уже есть видео с таким же названием: «${urlOrTitleMatch.matchedTitle}»`}
                      </p>
                      <p className="opacity-90">
                        {formatPlatformSummaryRu(urlOrTitleMatch.matchedPlatforms, networks)
                          ? `Уже выложено в ${formatPlatformSummaryRu(urlOrTitleMatch.matchedPlatforms, networks)}`
                          : 'Сейчас находится в очереди «Не выложенные»'}
                        .
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-md bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300">
                {error}
              </p>
            )}
          </div>

          <div className="kadr-modal-band kadr-divider flex shrink-0 items-center justify-end gap-2.5 border-t px-4 py-4 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="kadr-control h-10 rounded-md border px-4 text-sm font-medium transition-colors disabled:opacity-60"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={`h-10 rounded-md px-5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                hasStrongDuplicateWarning
                  ? 'bg-[#B45309] hover:bg-[#92400E] dark:bg-amber-600 dark:hover:bg-amber-500'
                  : 'kadr-btn-primary'
              }`}
            >
              {isSaving && isGroupMode && uploadPct !== null
                ? saveProgress
                  ? `Шифрование ${saveProgress.current}/${saveProgress.total} · ${uploadPct}%`
                  : `Шифрование и загрузка ${uploadPct}%`
                : isSaving && saveProgress
                  ? `Сохранение ${saveProgress.current} из ${saveProgress.total}...`
                  : isSaving
                    ? 'Сохранение...'
                    : editingVideo
                      ? 'Сохранить изменения'
                      : isBatchMode
                        ? hasStrongDuplicateWarning
                          ? `Всё равно добавить (${selectedFiles.length})`
                          : `Добавить ${selectedFiles.length} видео`
                        : hasStrongDuplicateWarning
                          ? 'Всё равно добавить'
                          : isGroupMode
                            ? 'Зашифровать и добавить'
                            : 'Добавить в хаб'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

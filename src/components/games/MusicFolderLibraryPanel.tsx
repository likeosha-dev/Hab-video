import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Disc3,
  Folder,
  FolderOpen,
  Music,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ScrollingTrackText } from './ScrollingTrackText';
import type { FolderTrackEntry, TetrisTrackId } from './tetrisMusic';

type LibraryTab = 'folders' | 'artists' | 'albums';

interface MusicFolderLibraryPanelProps {
  folderName: string | null;
  folderTracks: readonly FolderTrackEntry[];
  activeTrackId: TetrisTrackId;
  musicPaused: boolean;
  error: string | null;
  onPickFolder: () => void;
  onDisconnectFolder: () => void;
  onSelectTrack: (id: TetrisTrackId) => void;
  onClose: () => void;
}

interface SubfolderSummary {
  name: string;
  trackCount: number;
  nestedFoldersCount: number;
  firstTrackId: TetrisTrackId;
}

interface ArtistSummary {
  name: string;
  tracks: FolderTrackEntry[];
  albums: string[];
}

interface AlbumSummary {
  name: string;
  artistLabel: string;
  tracks: FolderTrackEntry[];
}

export function MusicFolderLibraryPanel({
  folderName,
  folderTracks,
  activeTrackId,
  musicPaused,
  error,
  onPickFolder,
  onDisconnectFolder,
  onSelectTrack,
  onClose,
}: MusicFolderLibraryPanelProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('folders');
  const [folderStack, setFolderStack] = useState<string[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setFolderStack([]);
    setSelectedArtist(null);
    setSelectedAlbum(null);
    setSearchQuery('');
  }, [folderName]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Folders & tracks at the current nested path depth
  const { subfolders, directTracks } = useMemo(() => {
    const depth = folderStack.length;
    const subMap = new Map<
      string,
      { name: string; trackCount: number; childDirs: Set<string>; firstTrackId: TetrisTrackId }
    >();
    const direct: FolderTrackEntry[] = [];

    for (const track of folderTracks) {
      if (track.folderSegments.length < depth) continue;
      let matchesPrefix = true;
      for (let i = 0; i < depth; i++) {
        if (track.folderSegments[i] !== folderStack[i]) {
          matchesPrefix = false;
          break;
        }
      }
      if (!matchesPrefix) continue;

      if (track.folderSegments.length === depth) {
        direct.push(track);
      } else {
        const nextSeg = track.folderSegments[depth];
        let entry = subMap.get(nextSeg);
        if (!entry) {
          entry = {
            name: nextSeg,
            trackCount: 0,
            childDirs: new Set<string>(),
            firstTrackId: track.id,
          };
          subMap.set(nextSeg, entry);
        }
        entry.trackCount += 1;
        if (track.folderSegments.length > depth + 1) {
          entry.childDirs.add(track.folderSegments[depth + 1]);
        }
      }
    }

    const sortedFolders: SubfolderSummary[] = Array.from(subMap.values())
      .map((item) => ({
        name: item.name,
        trackCount: item.trackCount,
        nestedFoldersCount: item.childDirs.size,
        firstTrackId: item.firstTrackId,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    return { subfolders: sortedFolders, directTracks: direct };
  }, [folderTracks, folderStack]);

  // Grouped Artists
  const artistsList = useMemo<ArtistSummary[]>(() => {
    const map = new Map<string, { tracks: FolderTrackEntry[]; albumSet: Set<string> }>();
    for (const track of folderTracks) {
      const key = track.artist || 'Неизвестный исполнитель';
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { tracks: [], albumSet: new Set<string>() };
        map.set(key, bucket);
      }
      bucket.tracks.push(track);
      if (track.album && track.album !== 'Без альбома') {
        bucket.albumSet.add(track.album);
      }
    }
    return Array.from(map.entries())
      .map(([name, data]) => ({
        name,
        tracks: data.tracks,
        albums: Array.from(data.albumSet).sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
        ),
      }))
      .sort((a, b) => {
        if (a.name === 'Неизвестный исполнитель') return 1;
        if (b.name === 'Неизвестный исполнитель') return -1;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [folderTracks]);

  // Grouped Albums
  const albumsList = useMemo<AlbumSummary[]>(() => {
    const map = new Map<string, { tracks: FolderTrackEntry[]; artistSet: Set<string> }>();
    for (const track of folderTracks) {
      const key = track.album || 'Без альбома';
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { tracks: [], artistSet: new Set<string>() };
        map.set(key, bucket);
      }
      bucket.tracks.push(track);
      if (track.artist && track.artist !== 'Неизвестный исполнитель') {
        bucket.artistSet.add(track.artist);
      }
    }
    return Array.from(map.entries())
      .map(([name, data]) => {
        const artists = Array.from(data.artistSet);
        const artistLabel =
          artists.length === 0
            ? 'Неизвестный исполнитель'
            : artists.length === 1
              ? artists[0]
              : `${artists[0]} и др. (${artists.length})`;
        return {
          name,
          artistLabel,
          tracks: data.tracks,
        };
      })
      .sort((a, b) => {
        if (a.name === 'Без альбома') return 1;
        if (b.name === 'Без альбома') return -1;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [folderTracks]);

  const activeArtistObj = useMemo(
    () => (selectedArtist ? artistsList.find((a) => a.name === selectedArtist) ?? null : null),
    [artistsList, selectedArtist],
  );

  const activeAlbumObj = useMemo(
    () => (selectedAlbum ? albumsList.find((a) => a.name === selectedAlbum) ?? null : null),
    [albumsList, selectedAlbum],
  );

  // Search results across all folder tracks when typing in search box
  const searchMatchedTracks = useMemo(() => {
    if (!normalizedQuery) return [];
    return folderTracks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(normalizedQuery) ||
          t.artist.toLowerCase().includes(normalizedQuery) ||
          t.album.toLowerCase().includes(normalizedQuery) ||
          t.folderPath.toLowerCase().includes(normalizedQuery),
      )
      .slice(0, 120);
  }, [folderTracks, normalizedQuery]);

  const filteredArtists = useMemo(() => {
    if (!normalizedQuery) return artistsList;
    return artistsList.filter((a) => a.name.toLowerCase().includes(normalizedQuery));
  }, [artistsList, normalizedQuery]);

  const filteredAlbums = useMemo(() => {
    if (!normalizedQuery) return albumsList;
    return albumsList.filter(
      (a) =>
        a.name.toLowerCase().includes(normalizedQuery) ||
        a.artistLabel.toLowerCase().includes(normalizedQuery),
    );
  }, [albumsList, normalizedQuery]);

  const renderTrackRow = (track: FolderTrackEntry, subtitle: string) => {
    const isCurrent = activeTrackId === track.id;
    return (
      <button
        key={track.id}
        type="button"
        onClick={() => onSelectTrack(track.id)}
        className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${
          isCurrent
            ? 'border-blue-500/65 bg-blue-500/12 dark:border-blue-400/65 dark:bg-blue-500/18'
            : 'kadr-control hover:border-blue-500/40 dark:hover:border-blue-400/40'
        }`}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
            isCurrent
              ? 'bg-blue-600 text-white dark:bg-blue-500'
              : 'kadr-subsurface kadr-muted-text border'
          }`}
        >
          {isCurrent && !musicPaused ? (
            <Pause className="h-3 w-3" />
          ) : (
            <Play className="h-3 w-3" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <ScrollingTrackText
            text={track.title}
            className="text-[11px] font-semibold leading-tight"
          />
          <ScrollingTrackText
            text={subtitle}
            className="kadr-muted-text mt-0.5 text-[10px] leading-tight"
          />
        </span>
      </button>
    );
  };

  return (
    <div className="kadr-modal absolute inset-x-0 bottom-full z-40 mb-2 flex max-h-[min(430px,calc(100dvh-7.5rem))] flex-col rounded-xl border p-3 shadow-2xl backdrop-blur-md sm:max-h-[min(480px,calc(100dvh-7.5rem))] short-landscape:p-2.5">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <FolderOpen className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <div className="min-w-0">
            <ScrollingTrackText
              text={folderName ? `Папка: ${folderName}` : 'Музыкальная папка'}
              className="text-xs font-semibold"
            />
            <p className="kadr-muted-text text-[10px] leading-snug">
              {folderTracks.length > 0
                ? `${folderTracks.length} треков · локально в браузере`
                : 'Папки внутри папок · исполнители · альбомы'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onPickFolder}
            title={folderTracks.length > 0 ? 'Выбрать другую папку с музыкой' : 'Подключить папку с музыкой'}
            className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold hover:border-blue-500/50 dark:hover:border-blue-400/50"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{folderTracks.length > 0 ? 'Сменить' : 'Выбрать'}</span>
          </button>
          {folderTracks.length > 0 && (
            <button
              type="button"
              onClick={onDisconnectFolder}
              aria-label="Отключить папку"
              title="Отключить папку"
              className="kadr-muted-text flex h-7 w-7 items-center justify-center rounded-md border border-transparent hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть папку с музыкой"
            className="kadr-muted-text flex h-7 w-7 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-2 shrink-0 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {folderTracks.length === 0 ? (
        <div className="kadr-subsurface mt-2.5 flex flex-col items-center justify-center gap-2.5 rounded-xl border px-4 py-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div className="max-w-xs space-y-1">
            <p className="text-xs font-semibold">Подключите свою папку с музыкой</p>
            <p className="kadr-muted-text text-[11px] leading-relaxed">
              Откроются все вложенные папки (папки в папках) и появятся вкладки по исполнителям и альбомам.
            </p>
          </div>
          <button
            type="button"
            onClick={onPickFolder}
            className="kadr-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Выбрать папку с музыкой</span>
          </button>
        </div>
      ) : (
        <>
          {/* Tabs: Folders / Artists / Albums */}
          <div className="kadr-subsurface mt-2.5 grid shrink-0 grid-cols-3 gap-1 rounded-lg border p-1">
            <button
              type="button"
              onClick={() => setActiveTab('folders')}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeTab === 'folders'
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200'
                  : 'kadr-muted-text hover:opacity-85'
              }`}
            >
              <Folder className="h-3 w-3 shrink-0" />
              <span>Папки</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('artists');
                setSelectedArtist(null);
              }}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeTab === 'artists'
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200'
                  : 'kadr-muted-text hover:opacity-85'
              }`}
            >
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">Исполнители ({artistsList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('albums');
                setSelectedAlbum(null);
              }}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeTab === 'albums'
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200'
                  : 'kadr-muted-text hover:opacity-85'
              }`}
            >
              <Disc3 className="h-3 w-3 shrink-0" />
              <span className="truncate">Альбомы ({albumsList.length})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative mt-2 shrink-0">
            <Search className="kadr-muted-text pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск трека, исполнителя, альбома..."
              className="kadr-input h-7 w-full rounded-lg border pl-8 pr-7 text-[11px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Очистить поиск"
                className="kadr-muted-text absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Content Area */}
          <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {normalizedQuery ? (
              <>
                {activeTab === 'artists' && filteredArtists.length > 0 && (
                  <div className="space-y-1">
                    <p className="kadr-muted-text px-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      Исполнители
                    </p>
                    {filteredArtists.map((artist) => (
                      <button
                        key={artist.name}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedArtist(artist.name);
                        }}
                        className="kadr-control flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left hover:border-blue-500/40 dark:hover:border-blue-400/40"
                      >
                        <User className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="min-w-0 flex-1">
                          <ScrollingTrackText text={artist.name} className="text-[11px] font-semibold" />
                          <span className="kadr-muted-text block text-[10px]">
                            {artist.tracks.length} тр.
                            {artist.albums.length > 0 ? ` · ${artist.albums.length} альб.` : ''}
                          </span>
                        </span>
                        <ChevronRight className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {activeTab === 'albums' && filteredAlbums.length > 0 && (
                  <div className="space-y-1">
                    <p className="kadr-muted-text px-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      Альбомы
                    </p>
                    {filteredAlbums.map((album) => (
                      <button
                        key={album.name}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedAlbum(album.name);
                        }}
                        className="kadr-control flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left hover:border-blue-500/40 dark:hover:border-blue-400/40"
                      >
                        <Disc3 className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="min-w-0 flex-1">
                          <ScrollingTrackText text={album.name} className="text-[11px] font-semibold" />
                          <ScrollingTrackText
                            text={`${album.artistLabel} · ${album.tracks.length} тр.`}
                            className="kadr-muted-text text-[10px]"
                          />
                        </span>
                        <ChevronRight className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <p className="kadr-muted-text px-0.5 text-[10px] font-semibold uppercase tracking-wide">
                    Треки ({searchMatchedTracks.length})
                  </p>
                  {searchMatchedTracks.length === 0 ? (
                    <p className="kadr-muted-text py-4 text-center text-[11px]">
                      Ничего не найдено по запросу «{searchQuery.trim()}»
                    </p>
                  ) : (
                    searchMatchedTracks.map((track) =>
                      renderTrackRow(
                        track,
                        track.album !== 'Без альбома'
                          ? `${track.artist} · ${track.album}`
                          : track.folderPath || track.artist,
                      ),
                    )
                  )}
                </div>
              </>
            ) : activeTab === 'folders' ? (
              <>
                {/* Breadcrumb bar for nested folders */}
                <div className="kadr-subsurface flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-[10px]">
                  {folderStack.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFolderStack((prev) => prev.slice(0, -1))}
                      aria-label="На уровень выше"
                      title="Назад"
                      className="inline-flex h-5 items-center gap-0.5 rounded px-1 font-semibold text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFolderStack([])}
                    className={`rounded px-1 py-0.5 font-semibold transition-colors ${
                      folderStack.length === 0
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'kadr-muted-text hover:underline'
                    }`}
                  >
                    {folderName || 'Корень'}
                  </button>
                  {folderStack.map((seg, idx) => {
                    const isLast = idx === folderStack.length - 1;
                    return (
                      <div key={`${seg}-${idx}`} className="flex items-center gap-1">
                        <span className="kadr-muted-text">/</span>
                        <button
                          type="button"
                          onClick={() => setFolderStack(folderStack.slice(0, idx + 1))}
                          className={`max-w-[140px] truncate rounded px-1 py-0.5 font-semibold ${
                            isLast
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'kadr-muted-text hover:underline'
                          }`}
                          title={seg}
                        >
                          {seg}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Subfolders inside current directory */}
                {subfolders.map((dir) => (
                  <div
                    key={dir.name}
                    className="kadr-control flex items-center gap-1.5 rounded-lg border pr-1.5 transition-colors hover:border-blue-500/45 dark:hover:border-blue-400/45"
                  >
                    <button
                      type="button"
                      onClick={() => setFolderStack((prev) => [...prev, dir.name])}
                      className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left"
                    >
                      <Folder className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
                      <span className="min-w-0 flex-1">
                        <ScrollingTrackText text={dir.name} className="text-[11px] font-semibold" />
                        <span className="kadr-muted-text block text-[10px]">
                          {dir.trackCount} тр.
                          {dir.nestedFoldersCount > 0 ? ` · ${dir.nestedFoldersCount} пап.` : ''}
                        </span>
                      </span>
                      <ChevronRight className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTrack(dir.firstTrackId)}
                      title={`Включить первый трек из папки ${dir.name}`}
                      aria-label={`Включить папку ${dir.name}`}
                      className="kadr-subsurface kadr-muted-text flex h-6 w-6 shrink-0 items-center justify-center rounded-md border hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <Play className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                {/* Direct tracks inside current folder */}
                {directTracks.map((track) =>
                  renderTrackRow(
                    track,
                    track.album !== 'Без альбома' ? `${track.artist} · ${track.album}` : track.artist,
                  ),
                )}

                {subfolders.length === 0 && directTracks.length === 0 && (
                  <p className="kadr-muted-text py-4 text-center text-[11px]">
                    В этой папке нет аудиофайлов
                  </p>
                )}
              </>
            ) : activeTab === 'artists' ? (
              activeArtistObj ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedArtist(null)}
                    className="kadr-subsurface flex w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] font-semibold text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                    <span>Все исполнители</span>
                    <span className="kadr-muted-text">/</span>
                    <ScrollingTrackText text={activeArtistObj.name} className="min-w-0 flex-1" />
                  </button>
                  {activeArtistObj.tracks.map((track) =>
                    renderTrackRow(
                      track,
                      track.album !== 'Без альбома'
                        ? track.album
                        : track.folderPath || 'Без альбома',
                    ),
                  )}
                </>
              ) : (
                artistsList.map((artist) => (
                  <button
                    key={artist.name}
                    type="button"
                    onClick={() => setSelectedArtist(artist.name)}
                    className="kadr-control flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors hover:border-blue-500/45 dark:hover:border-blue-400/45"
                  >
                    <span className="kadr-subsurface flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-blue-600 dark:text-blue-400">
                      <User className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <ScrollingTrackText text={artist.name} className="text-[11px] font-semibold" />
                      <span className="kadr-muted-text block text-[10px]">
                        {artist.tracks.length} тр.
                        {artist.albums.length > 0 ? ` · ${artist.albums.length} альб.` : ''}
                      </span>
                    </span>
                    <ChevronRight className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
                  </button>
                ))
              )
            ) : activeAlbumObj ? (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedAlbum(null)}
                  className="kadr-subsurface flex w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] font-semibold text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Все альбомы</span>
                  <span className="kadr-muted-text">/</span>
                  <ScrollingTrackText text={activeAlbumObj.name} className="min-w-0 flex-1" />
                </button>
                {activeAlbumObj.tracks.map((track) =>
                  renderTrackRow(track, track.artist || 'Неизвестный исполнитель'),
                )}
              </>
            ) : (
              albumsList.map((album) => (
                <button
                  key={album.name}
                  type="button"
                  onClick={() => setSelectedAlbum(album.name)}
                  className="kadr-control flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors hover:border-blue-500/45 dark:hover:border-blue-400/45"
                >
                  <span className="kadr-subsurface flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-blue-600 dark:text-blue-400">
                    {album.tracks.some((t) => t.id === activeTrackId) ? (
                      <Music className="h-3.5 w-3.5" />
                    ) : (
                      <Disc3 className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <ScrollingTrackText text={album.name} className="text-[11px] font-semibold" />
                    <ScrollingTrackText
                      text={`${album.artistLabel} · ${album.tracks.length} тр.`}
                      className="kadr-muted-text text-[10px]"
                    />
                  </span>
                  <ChevronRight className="kadr-muted-text h-3.5 w-3.5 shrink-0" />
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

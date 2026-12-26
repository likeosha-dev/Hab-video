export function formatDateRu(iso: string | null | undefined, includeTime = true): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const dayMonthYear = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  if (!includeTime) return dayMonthYear;

  const time = new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  return `${dayMonthYear}, ${time}`;
}

export function formatRelativeAgeRu(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч назад`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '1 день назад';
  if (diffDays < 5) return `${diffDays} дня назад`;
  if (diffDays < 30) return `${diffDays} дн. назад`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return '1 мес. назад';
  if (diffMonths < 5) return `${diffMonths} мес. назад`;
  if (diffMonths < 12) return `${diffMonths} мес. назад`;
  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} г. назад`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ГБ`;
}

export function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const SAFE_APP_SCHEMES = new Set([
  'https:',
  'http:',
  'tg:',
  'vk:',
  'instagram:',
  'youtube:',
  'vnd.youtube:',
  'snssdk1233:',
  'tiktok:',
]);

export function isSafePublicOrAppUrl(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('@') && trimmed.length > 1) return true;
  try {
    const u = new URL(trimmed);
    return SAFE_APP_SCHEMES.has(u.protocol);
  } catch {
    return false;
  }
}

export interface PlatformLaunchLinks {
  appName: string;
  appSchemeUrl: string | null;
  webUrl: string;
  shareUrl?: string;
}

export function normalizePublicUrl(raw?: string, platform?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('@') && trimmed.length > 1) {
    const handle = trimmed.slice(1).replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!handle) return '';
    if (platform === 'vk') return `https://vk.com/${handle}`;
    if (platform === 'reels') return `https://www.instagram.com/${handle}/`;
    if (platform === 'tiktok') return `https://www.tiktok.com/@${handle}`;
    if (platform === 'youtube') return `https://www.youtube.com/@${handle}`;
    return `https://t.me/${handle}`;
  }
  return trimmed;
}

export function buildPlatformLaunchLinks(
  platform: string,
  rawPublicUrl?: string,
  shareText?: string,
  videoUrl?: string,
): PlatformLaunchLinks {
  const normalized = normalizePublicUrl(rawPublicUrl, platform);
  const safeNormalized = isSafePublicOrAppUrl(normalized) ? normalized : '';
  const isCustomScheme =
    Boolean(safeNormalized) &&
    !safeNormalized.startsWith('http://') &&
    !safeNormalized.startsWith('https://');

  const encodedText = encodeURIComponent(shareText ?? '');
  const encodedVideoUrl = encodeURIComponent(
    videoUrl && isSafeHttpUrl(videoUrl) ? videoUrl : '',
  );

  if (platform === 'telegram') {
    let appSchemeUrl = 'tg://';
    let webUrl = 'https://web.telegram.org/';

    if (isCustomScheme) {
      appSchemeUrl = safeNormalized;
    } else if (safeNormalized) {
      webUrl = safeNormalized;
      try {
        const u = new URL(safeNormalized);
        const host = u.hostname.replace(/^www\./, '').toLowerCase();
        if (host === 't.me' || host === 'telegram.me') {
          const slug = u.pathname.replace(/^\/+/, '').split('/')[0];
          if (slug.startsWith('+')) {
            appSchemeUrl = `tg://join?invite=${encodeURIComponent(slug.slice(1))}`;
          } else if (slug === 'joinchat') {
            const hash = u.pathname.split('/')[2];
            if (hash) appSchemeUrl = `tg://join?invite=${encodeURIComponent(hash)}`;
          } else if (slug && /^[a-zA-Z0-9_]+$/.test(slug)) {
            appSchemeUrl = `tg://resolve?domain=${slug}`;
          }
        }
      } catch {
        // Keep defaults
      }
    }

    const shareUrl =
      encodedVideoUrl || encodedText
        ? `https://t.me/share/url?url=${encodedVideoUrl}&text=${encodedText}`
        : undefined;

    return { appName: 'Telegram', appSchemeUrl, webUrl, shareUrl };
  }

  if (platform === 'vk') {
    let appSchemeUrl = 'vk://';
    let webUrl = 'https://vk.com/clips';

    if (isCustomScheme) {
      appSchemeUrl = safeNormalized;
    } else if (safeNormalized) {
      webUrl = safeNormalized;
      try {
        const u = new URL(safeNormalized);
        const host = u.hostname.replace(/^www\./, '').toLowerCase();
        if (host === 'vk.com' || host === 'm.vk.com') {
          appSchemeUrl = `vk://vk.com${u.pathname}`;
        }
      } catch {
        // Keep defaults
      }
    }

    const shareUrl = encodedVideoUrl
      ? `https://vk.com/share.php?url=${encodedVideoUrl}&title=${encodedText}`
      : undefined;

    return { appName: 'VK', appSchemeUrl, webUrl, shareUrl };
  }

  if (platform === 'youtube') {
    const appSchemeUrl = isCustomScheme ? safeNormalized : 'vnd.youtube://';
    const webUrl = !isCustomScheme && safeNormalized ? safeNormalized : 'https://studio.youtube.com/';
    return { appName: 'YouTube', appSchemeUrl, webUrl };
  }

  if (platform === 'reels') {
    let appSchemeUrl = 'instagram://camera';
    let webUrl = 'https://www.instagram.com/';

    if (isCustomScheme) {
      appSchemeUrl = safeNormalized;
    } else if (safeNormalized) {
      webUrl = safeNormalized;
      try {
        const u = new URL(safeNormalized);
        const host = u.hostname.replace(/^www\./, '').toLowerCase();
        if (host === 'instagram.com') {
          const user = u.pathname.replace(/^\/+/, '').split('/')[0];
          if (user && /^[a-zA-Z0-9_.]+$/.test(user)) {
            appSchemeUrl = `instagram://user?username=${user}`;
          }
        }
      } catch {
        // Keep defaults
      }
    }

    return { appName: 'Instagram', appSchemeUrl, webUrl };
  }

  if (platform === 'tiktok') {
    const appSchemeUrl = isCustomScheme ? safeNormalized : 'snssdk1233://';
    const webUrl = !isCustomScheme && safeNormalized ? safeNormalized : 'https://www.tiktok.com/upload';
    return { appName: 'TikTok', appSchemeUrl, webUrl };
  }

  return {
    appName: 'приложение',
    appSchemeUrl: isCustomScheme ? safeNormalized : null,
    webUrl: !isCustomScheme && safeNormalized ? safeNormalized : '',
  };
}

export interface ParsedEmbed {
  kind: 'direct-video' | 'youtube' | 'vimeo' | 'rutube' | 'external';
  embedUrl?: string;
  thumbnailUrl?: string;
}

export function parseVideoUrl(rawUrl?: string): ParsedEmbed {
  if (!rawUrl || !isSafeHttpUrl(rawUrl)) {
    return { kind: 'external' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { kind: 'external' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const path = parsed.pathname;

  if (/\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(path)) {
    return { kind: 'direct-video', embedUrl: rawUrl };
  }

  // YouTube (standard, youtu.be, shorts)
  let ytId: string | null = null;
  if (host === 'youtu.be') {
    ytId = path.slice(1).split('/')[0] || null;
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (path === '/watch') {
      ytId = parsed.searchParams.get('v');
    } else if (path.startsWith('/shorts/')) {
      ytId = path.split('/')[2] || null;
    } else if (path.startsWith('/embed/')) {
      ytId = path.split('/')[2] || null;
    }
  }
  if (ytId && /^[a-zA-Z0-9_-]{6,20}$/.test(ytId)) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  // Vimeo
  if (host === 'vimeo.com') {
    const vimeoMatch = path.match(/^\/(\d+)/);
    if (vimeoMatch) {
      return {
        kind: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      };
    }
  }

  // Rutube
  if (host === 'rutube.ru') {
    const rtMatch = path.match(/\/video\/([a-zA-Z0-9_-]+)/);
    if (rtMatch) {
      return {
        kind: 'rutube',
        embedUrl: `https://rutube.ru/play/embed/${rtMatch[1]}`,
      };
    }
  }

  return { kind: 'external' };
}

export async function extractVideoMetadata(
  file: File,
): Promise<{ durationSec?: number; thumbnailDataUrl?: string }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve({});
    }, 5000);

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : undefined;
      const targetTime = durationSec ? Math.min(1, durationSec * 0.2) : 0;
      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timer);
        cleanup();
        resolve({ durationSec });
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      const durationSec = Number.isFinite(video.duration) ? video.duration : undefined;
      let thumbnailDataUrl: string | undefined;
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        const maxWidth = 640;
        const scale = vw > maxWidth ? maxWidth / vw : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vw * scale);
        canvas.height = Math.round(vh * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
      } catch {
        thumbnailDataUrl = undefined;
      }
      cleanup();
      resolve({ durationSec, thumbnailDataUrl });
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve({});
    };

    video.src = url;
  });
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vid_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getHostLabel(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function triggerBlobDownload(blob: Blob, fileName?: string): void {
  const safeName = (fileName || 'video.mp4').replace(/[\\/:*?"<>|]/g, '_').trim() || 'video.mp4';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getPublishedPlatforms(video: {
  status: 'draft' | 'published';
  platform: 'telegram' | 'vk';
  publishedAt: string | null;
  addedAt: string;
  publishedPlatforms?: { telegram: string | null; vk: string | null };
}): { telegram: string | null; vk: string | null } {
  if (video.publishedPlatforms && typeof video.publishedPlatforms === 'object') {
    return {
      telegram: typeof video.publishedPlatforms.telegram === 'string' ? video.publishedPlatforms.telegram : null,
      vk: typeof video.publishedPlatforms.vk === 'string' ? video.publishedPlatforms.vk : null,
    };
  }
  if (video.status === 'published') {
    const ts = video.publishedAt ?? video.addedAt;
    return {
      telegram: video.platform === 'vk' ? null : ts,
      vk: video.platform === 'vk' ? ts : null,
    };
  }
  return { telegram: null, vk: null };
}

export function deriveStatusFromPlatforms(map: {
  telegram: string | null;
  vk: string | null;
}): { status: 'draft' | 'published'; publishedAt: string | null } {
  const dates = [map.telegram, map.vk].filter((v): v is string => typeof v === 'string' && v.length > 0);
  if (dates.length === 0) {
    return { status: 'draft', publishedAt: null };
  }
  const latest = dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  return { status: 'published', publishedAt: latest };
}

export function normalizeWebsiteLink(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? trimmed : '';
  }
  if (trimmed.startsWith('@') && trimmed.length > 1) {
    return '';
  }
  const withScheme = `https://${trimmed.replace(/^\/+/, '')}`;
  return isSafeHttpUrl(withScheme) ? withScheme : '';
}

const FINGERPRINT_CHUNK_SIZE = 64 * 1024; // 64 KB per sample (start, middle, end)

/**
 * Computes a fast, deterministic SHA-256 fingerprint from the file size plus
 * up to 192 KB of sampled content bytes (beginning, middle, end).
 * Catches exact duplicate videos even if renamed, without loading huge files into RAM.
 */
export async function computeFileFingerprint(file: File): Promise<string> {
  const size = file.size;
  const parts: ArrayBuffer[] = [];

  const header = new TextEncoder().encode(`kadr-fp-v1:${size}:`);
  parts.push(header.buffer);

  if (size <= FINGERPRINT_CHUNK_SIZE * 3) {
    parts.push(await file.arrayBuffer());
  } else {
    const start = await file.slice(0, FINGERPRINT_CHUNK_SIZE).arrayBuffer();
    const midOffset = Math.max(0, Math.floor(size / 2 - FINGERPRINT_CHUNK_SIZE / 2));
    const middle = await file.slice(midOffset, midOffset + FINGERPRINT_CHUNK_SIZE).arrayBuffer();
    const end = await file.slice(size - FINGERPRINT_CHUNK_SIZE, size).arrayBuffer();
    parts.push(start, middle, end);
  }

  const totalLen = parts.reduce((acc, buf) => acc + buf.byteLength, 0);
  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const buf of parts) {
    combined.set(new Uint8Array(buf), offset);
    offset += buf.byteLength;
  }

  const digest = await crypto.subtle.digest('SHA-256', combined);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'igsh',
  'igshid',
  'si',
  'ref',
]);

export function normalizeUrlForMatch(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const params = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      if (!TRACKING_PARAMS.has(key.toLowerCase())) {
        params.append(key, value);
      }
    });
    const sortedEntries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
    const query = sortedEntries.length
      ? `?${new URLSearchParams(sortedEntries).toString()}`
      : '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol.toLowerCase()}//${host}${pathname}${query}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

export type DuplicateSource = 'in_hub' | 'in_history';
export type DuplicateReason = 'same_content' | 'same_url' | 'same_file' | 'same_title';

export interface DuplicateMatch {
  source: DuplicateSource;
  reason: DuplicateReason;
  matchedTitle: string;
  matchedPlatforms: { telegram: string | null; vk: string | null };
  matchedDate: string | null; // publishedAt (history/published) or addedAt (draft)
  isStrong: boolean;
}

export function formatPlatformSummaryRu(map: { telegram: string | null; vk: string | null }): string {
  const parts: string[] = [];
  if (map.telegram) parts.push('Telegram');
  if (map.vk) parts.push('VK');
  return parts.join(' и ');
}

interface DuplicateCandidate {
  sourceType: 'file' | 'url';
  title?: string;
  videoUrl?: string;
  fileName?: string;
  fileSize?: number;
  contentHash?: string;
}

function matchAgainstCandidate(
  candidate: DuplicateCandidate,
  target: {
    sourceType: 'file' | 'url';
    title?: string;
    videoUrl?: string;
    fileName?: string;
    fileSize?: number;
    contentHash?: string;
  },
): DuplicateReason | null {
  // 1. Exact content hash (strongest — catches renamed copies)
  if (
    candidate.sourceType === 'file' &&
    target.sourceType === 'file' &&
    candidate.contentHash &&
    target.contentHash &&
    candidate.contentHash === target.contentHash
  ) {
    return 'same_content';
  }

  // 2. Normalized URL
  if (candidate.sourceType === 'url' && target.sourceType === 'url') {
    const cUrl = normalizeUrlForMatch(candidate.videoUrl);
    const tUrl = normalizeUrlForMatch(target.videoUrl);
    if (cUrl && tUrl && cUrl === tUrl) {
      return 'same_url';
    }
  }

  // 3. Fallback file name + exact byte size (for older videos without contentHash)
  if (
    candidate.sourceType === 'file' &&
    target.sourceType === 'file' &&
    candidate.fileName &&
    target.fileName &&
    typeof candidate.fileSize === 'number' &&
    typeof target.fileSize === 'number' &&
    candidate.fileSize > 0 &&
    candidate.fileSize === target.fileSize &&
    candidate.fileName.trim().toLowerCase() === target.fileName.trim().toLowerCase()
  ) {
    return 'same_file';
  }

  // 4. Exact title match (weaker hint)
  const cTitle = (candidate.title ?? '').trim().toLowerCase();
  const tTitle = (target.title ?? '').trim().toLowerCase();
  if (cTitle.length >= 3 && tTitle.length >= 3 && cTitle === tTitle) {
    return 'same_title';
  }

  return null;
}

export function findDuplicateMatch(
  candidate: DuplicateCandidate,
  hubVideos: Array<{
    id: string;
    title: string;
    sourceType: 'file' | 'url';
    videoUrl?: string;
    fileName?: string;
    fileSize?: number;
    contentHash?: string;
    status: 'draft' | 'published';
    platform: 'telegram' | 'vk';
    addedAt: string;
    publishedAt: string | null;
    publishedPlatforms?: { telegram: string | null; vk: string | null };
  }>,
  historyItems: Array<{
    id: string;
    title: string;
    sourceType: 'file' | 'url';
    videoUrl?: string;
    fileName?: string;
    fileSize?: number;
    contentHash?: string;
    publishedPlatforms: { telegram: string | null; vk: string | null };
    publishedAt: string;
    deletedAt: string;
  }>,
  excludeVideoId?: string,
): DuplicateMatch | null {
  const rank = (r: DuplicateReason): number => {
    if (r === 'same_content') return 4;
    if (r === 'same_url') return 4;
    if (r === 'same_file') return 3;
    return 1;
  };

  let best: (DuplicateMatch & { score: number }) | null = null;

  const consider = (match: DuplicateMatch, score: number) => {
    if (!best || score > best.score) {
      best = { ...match, score };
    }
  };

  // Check active hub videos
  for (const v of hubVideos) {
    if (excludeVideoId && v.id === excludeVideoId) continue;
    const reason = matchAgainstCandidate(candidate, v);
    if (!reason) continue;
    const map = getPublishedPlatforms(v);
    // Prioritize strong matches; slightly prefer history on equal strong score when hub video is draft
    const score = rank(reason) * 10 + (map.telegram || map.vk ? 2 : 1);
    consider(
      {
        source: 'in_hub',
        reason,
        matchedTitle: v.title,
        matchedPlatforms: map,
        matchedDate: v.publishedAt ?? v.addedAt,
        isStrong: reason !== 'same_title',
      },
      score,
    );
  }

  // Check deleted published history database
  for (const h of historyItems) {
    const reason = matchAgainstCandidate(candidate, h);
    if (!reason) continue;
    const score = rank(reason) * 10 + 3; // Slight priority so "already published & deleted" is loud and clear
    consider(
      {
        source: 'in_history',
        reason,
        matchedTitle: h.title,
        matchedPlatforms: h.publishedPlatforms,
        matchedDate: h.publishedAt || h.deletedAt,
        isStrong: reason !== 'same_title',
      },
      score,
    );
  }

  if (!best) return null;
  const { score: _ignored, ...result } = best as DuplicateMatch & { score: number };
  void _ignored;
  return result;
}


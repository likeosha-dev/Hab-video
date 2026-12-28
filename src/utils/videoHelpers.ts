const RU_DATE_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const RU_TIME_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateRu(iso: string | null | undefined, includeTime = true): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const dayMonthYear = RU_DATE_FORMATTER.format(date);

  if (!includeTime) return dayMonthYear;

  return `${dayMonthYear}, ${RU_TIME_FORMATTER.format(date)}`;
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

const VIDEO_EXT_MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  ogv: 'video/ogg',
  ogg: 'video/ogg',
  '3gp': 'video/3gpp',
  '3g2': 'video/3gpp2',
  avi: 'video/x-msvideo',
  ts: 'video/mp2t',
  mts: 'video/mp2t',
};

export function inferVideoMimeType(fileName?: string, rawMime?: string): string {
  const cleaned = typeof rawMime === 'string' ? rawMime.split(';')[0].trim().toLowerCase() : '';
  if (cleaned.startsWith('video/') && cleaned !== 'video/*') {
    return cleaned;
  }
  if (typeof fileName === 'string') {
    const ext = fileName.trim().toLowerCase().split('.').pop() ?? '';
    if (ext && VIDEO_EXT_MIME_MAP[ext]) {
      return VIDEO_EXT_MIME_MAP[ext];
    }
  }
  return 'video/mp4';
}

export function isVideoFileLike(file: Pick<File, 'name' | 'type'>): boolean {
  if (file.type && file.type.toLowerCase().startsWith('video/')) return true;
  const ext = file.name.trim().toLowerCase().split('.').pop() ?? '';
  return Boolean(ext && VIDEO_EXT_MIME_MAP[ext]);
}

export function normalizePlayableVideoBlob(
  blob: Blob,
  fileName?: string,
  mimeType?: string,
): Blob {
  const targetMime = inferVideoMimeType(fileName, mimeType || blob.type);
  if (blob.type === targetMime) return blob;
  return new Blob([blob], { type: targetMime });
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

function buildThumbnailCandidates(durationSec?: number): number[] {
  if (!durationSec || !Number.isFinite(durationSec) || durationSec <= 0) {
    return [0];
  }
  const safeMax = Math.max(0, durationSec - 0.15);
  let raw: number[];
  if (durationSec > 12) {
    raw = [3.5, 6, durationSec * 0.35];
  } else if (durationSec > 5) {
    raw = [Math.min(3, durationSec * 0.4), durationSec * 0.6];
  } else if (durationSec > 1.5) {
    raw = [Math.min(1.5, durationSec * 0.5), durationSec * 0.72];
  } else {
    raw = [durationSec * 0.5];
  }
  const unique: number[] = [];
  for (const t of raw) {
    const clamped = Math.min(safeMax, Math.max(0, t));
    if (unique.every((prev) => Math.abs(prev - clamped) > 0.25)) {
      unique.push(clamped);
    }
  }
  return unique.length > 0 ? unique : [0];
}

function isMostlyFlatOrDark(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const sampleW = 32;
    const sampleH = 18;
    const probe = document.createElement('canvas');
    probe.width = sampleW;
    probe.height = sampleH;
    const pCtx = probe.getContext('2d');
    if (!pCtx) return false;
    pCtx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, sampleW, sampleH);
    const { data } = pCtx.getImageData(0, 0, sampleW, sampleH);
    const count = sampleW * sampleH;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < data.length; i += 4) {
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += luma;
      sumSq += luma * luma;
    }
    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    const stdDev = Math.sqrt(variance);
    return (mean < 20 && stdDev < 14) || stdDev < 4;
  } catch {
    return false;
  }
}

async function captureFrameFromVideoSource(
  src: string,
  options: { revokeObjectUrl?: boolean; crossOrigin?: boolean },
): Promise<{ durationSec?: number; thumbnailDataUrl?: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    if (options.crossOrigin) {
      video.crossOrigin = 'anonymous';
    }

    let finished = false;
    let durationSec: number | undefined;
    let candidates: number[] = [];
    let attemptIndex = 0;
    let bestDataUrl: string | undefined;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      if (options.revokeObjectUrl) {
        URL.revokeObjectURL(src);
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const finish = () => {
      cleanup();
      resolve({ durationSec, thumbnailDataUrl: bestDataUrl });
    };

    const timer = window.setTimeout(finish, 10000);

    const seekNext = () => {
      if (finished) return;
      if (attemptIndex >= candidates.length) {
        finish();
        return;
      }
      const nextTime = candidates[attemptIndex];
      attemptIndex += 1;
      try {
        video.currentTime = nextTime;
      } catch {
        finish();
      }
    };

    video.onloadedmetadata = () => {
      durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      candidates = buildThumbnailCandidates(durationSec);
    };

    video.onloadeddata = () => {
      if (candidates.length === 0) {
        durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
        candidates = buildThumbnailCandidates(durationSec);
      }
      if (attemptIndex === 0) {
        seekNext();
      }
    };

    video.onseeked = () => {
      if (finished) return;
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (vw > 0 && vh > 0) {
          const maxWidth = 640;
          const scale = vw > maxWidth ? maxWidth / vw : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vw * scale);
          canvas.height = Math.round(vh * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
            const isBad = isMostlyFlatOrDark(ctx, canvas.width, canvas.height);
            if (!bestDataUrl || !isBad) {
              bestDataUrl = dataUrl;
            }
            if (!isBad || attemptIndex >= candidates.length) {
              finish();
              return;
            }
          }
        }
      } catch {
        finish();
        return;
      }
      seekNext();
    };

    video.onerror = finish;
    video.src = src;
  });
}

export async function extractVideoMetadata(
  file: Blob,
): Promise<{ durationSec?: number; thumbnailDataUrl?: string }> {
  const url = URL.createObjectURL(file);
  return captureFrameFromVideoSource(url, { revokeObjectUrl: true });
}

export async function captureThumbnailFromUrl(url: string): Promise<string | undefined> {
  if (!isSafeHttpUrl(url)) return undefined;
  const result = await captureFrameFromVideoSource(url, { crossOrigin: true });
  return result.thumbnailDataUrl;
}

export async function compactThumbnailDataUrl(
  dataUrl?: string,
  maxWidth = 320,
  quality = 0.62,
): Promise<string | undefined> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return undefined;
  if (dataUrl.length <= 36000) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl.slice(0, 48000));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length <= 60000 ? compressed : undefined);
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = dataUrl;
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
  platform: string;
  publishedAt: string | null;
  addedAt: string;
  publishedPlatforms?: Record<string, string | null | undefined>;
}): Record<string, string | null> {
  if (video.publishedPlatforms && typeof video.publishedPlatforms === 'object') {
    const out: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(video.publishedPlatforms)) {
      if (key && typeof key === 'string') {
        out[key] = typeof value === 'string' && value.length > 0 ? value : null;
      }
    }
    return out;
  }
  if (video.status === 'published') {
    const ts = video.publishedAt ?? video.addedAt;
    return {
      [video.platform || 'telegram']: ts,
    };
  }
  return {};
}

export function getPublishedCount(
  map: Record<string, string | null | undefined>,
  networkIds?: string[],
): number {
  if (networkIds && networkIds.length > 0) {
    return networkIds.filter((id) => Boolean(map[id])).length;
  }
  return Object.values(map).filter((v) => typeof v === 'string' && v.length > 0).length;
}

export function isPublishedAnywhere(map: Record<string, string | null | undefined>): boolean {
  return Object.values(map).some((v) => typeof v === 'string' && v.length > 0);
}

export function deriveStatusFromPlatforms(map: Record<string, string | null | undefined>): {
  status: 'draft' | 'published';
  publishedAt: string | null;
} {
  const dates = Object.values(map).filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
  if (dates.length === 0) {
    return { status: 'draft', publishedAt: null };
  }
  const latest = dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  return { status: 'published', publishedAt: latest };
}

export function sanitizeNetworkId(raw: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  const translit = raw
    .trim()
    .toLowerCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('');
  const slug = translit
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return slug || `net_${Date.now().toString(36).slice(-6)}`;
}

export function deriveShortLabel(label: string): string {
  const clean = label.trim();
  if (!clean) return 'SS';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase().slice(0, 3);
  }
  return clean.slice(0, 2).toUpperCase();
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
  matchedPlatforms: Record<string, string | null>;
  matchedDate: string | null; // publishedAt (history/published) or addedAt (draft)
  isStrong: boolean;
}

const KNOWN_PLATFORM_LABELS: Record<string, string> = {
  telegram: 'Telegram',
  vk: 'VK',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  rutube: 'Rutube',
  dzen: 'Дзен',
  ok: 'Одноклассники',
};

export function formatPlatformSummaryRu(
  map: Record<string, string | null | undefined>,
  networks?: Array<{ id: string; label: string }>,
): string {
  const parts: string[] = [];
  for (const [id, date] of Object.entries(map)) {
    if (!date) continue;
    const label =
      networks?.find((n) => n.id === id)?.label ??
      KNOWN_PLATFORM_LABELS[id] ??
      id;
    parts.push(label);
  }
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} и ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} и ${parts[parts.length - 1]}`;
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
    platform: string;
    addedAt: string;
    publishedAt: string | null;
    publishedPlatforms?: Record<string, string | null>;
  }>,
  historyItems: Array<{
    id: string;
    title: string;
    sourceType: 'file' | 'url';
    videoUrl?: string;
    fileName?: string;
    fileSize?: number;
    contentHash?: string;
    publishedPlatforms: Record<string, string | null>;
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
    const score = rank(reason) * 10 + (isPublishedAnywhere(map) ? 2 : 1);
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
    const score = rank(reason) * 10 + 3;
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


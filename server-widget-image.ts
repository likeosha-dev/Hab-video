import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

export type ServerWidgetKind =
  | 'hub_dashboard'
  | 'video_overview'
  | 'publish_progress'
  | 'latest_video'
  | 'groups_overview'
  | 'storage_stats'
  | 'weekly_pulse'
  | 'archive_history';

export type ServerWidgetSize = 'sm' | 'md' | 'lg';
export type ServerWidgetStyle = 'dark' | 'light' | 'glass';

export interface ServerWidgetMetrics {
  total: number;
  published: number;
  unpublished: number;
  archived: number;
  addedToday: number;
  addedWeek: number;
  publishedWeek: number;
  recentOpened: number;
  percent: number;
  groups: number;
  ownerGroups: number;
  memberGroups: number;
  invites: number;
  size: string;
  duration: string;
  queueSize: string;
  queueDuration: string;
  topPlatform: string;
  topPlatformCount: number;
  platformsSummary: string;
  latestTitle: string;
  latestStatus: string;
  nextUpTitle: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FONT_CANDIDATES = [
  path.resolve(__dirname, 'fonts', 'DejaVuSans.ttf'),
  path.resolve(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
  path.resolve(__dirname, 'fonts', 'JetBrainsMono-Bold.ttf'),
];

const RESOLVED_FONT_FILES = FONT_CANDIDATES.filter((p) => fs.existsSync(p));

interface Palette {
  cardBg: string;
  cardBgEnd: string;
  cardOpacity: string;
  border: string;
  borderOpacity: string;
  glow: string;
  glowOpacity: string;
  textPrimary: string;
  textMuted: string;
  tileBg: string;
  tileOpacity: string;
  tileBorder: string;
  tileBorderOpacity: string;
  badgeBg: string;
  badgeOpacity: string;
  badgeText: string;
  trackBg: string;
  trackOpacity: string;
  accent: string;
}

const PALETTES: Record<ServerWidgetStyle, Palette> = {
  dark: {
    cardBg: '#0F172A',
    cardBgEnd: '#1E293B',
    cardOpacity: '0.94',
    border: '#FFFFFF',
    borderOpacity: '0.15',
    glow: '#38BDF8',
    glowOpacity: '0.16',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    tileBg: '#FFFFFF',
    tileOpacity: '0.07',
    tileBorder: '#FFFFFF',
    tileBorderOpacity: '0.12',
    badgeBg: '#38BDF8',
    badgeOpacity: '0.18',
    badgeText: '#7DD3FC',
    trackBg: '#FFFFFF',
    trackOpacity: '0.14',
    accent: '#38BDF8',
  },
  light: {
    cardBg: '#FFFFFF',
    cardBgEnd: '#F8FAFC',
    cardOpacity: '0.97',
    border: '#CBD5E1',
    borderOpacity: '0.90',
    glow: '#1D4ED8',
    glowOpacity: '0.07',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    tileBg: '#F1F5F9',
    tileOpacity: '0.95',
    tileBorder: '#CBD5E1',
    tileBorderOpacity: '0.65',
    badgeBg: '#DBEAFE',
    badgeOpacity: '1.0',
    badgeText: '#1D4ED8',
    trackBg: '#E2E8F0',
    trackOpacity: '1.0',
    accent: '#1D4ED8',
  },
  glass: {
    cardBg: '#0F172A',
    cardBgEnd: '#1E293B',
    cardOpacity: '0.46',
    border: '#FFFFFF',
    borderOpacity: '0.42',
    glow: '#FFFFFF',
    glowOpacity: '0.18',
    textPrimary: '#FFFFFF',
    textMuted: '#E2E8F0',
    tileBg: '#FFFFFF',
    tileOpacity: '0.14',
    tileBorder: '#FFFFFF',
    tileBorderOpacity: '0.24',
    badgeBg: '#FFFFFF',
    badgeOpacity: '0.22',
    badgeText: '#FFFFFF',
    trackBg: '#FFFFFF',
    trackOpacity: '0.28',
    accent: '#FFFFFF',
  },
};

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(raw: string, maxChars: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function getGroupWord(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'группа';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'группы';
  return 'групп';
}

function getVideoWord(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'ролик';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'ролика';
  return 'роликов';
}

interface CardContent {
  kicker: string;
  badge: string;
  hero: string;
  heroMono?: boolean;
  heroUnit?: string;
  heroSubLine?: string;
  smSub: string;
  progressPercent?: number;
  tiles: { label: string; value: string }[];
  footerLeft: string;
  footerRight?: string;
  footerBottom?: string;
}

function buildCardContent(kind: ServerWidgetKind, m: ServerWidgetMetrics): CardContent {
  const groupWord = getGroupWord(m.groups);
  const videoWord = getVideoWord(m.total);

  switch (kind) {
    case 'hub_dashboard':
      return {
        kicker: 'КАДР · СВОДКА ХАБА',
        badge: `${m.percent}% ГОТОВО`,
        hero: String(m.total),
        heroMono: true,
        heroUnit: videoWord,
        smSub: `${m.unpublished} очередь · ${m.percent}% готово`,
        progressPercent: m.percent,
        tiles: [
          { label: 'ОЧЕРЕДЬ', value: String(m.unpublished) },
          { label: 'ВЫЛОЖЕНО', value: `${m.published} (${m.percent}%)` },
          { label: 'ГРУППЫ', value: String(m.groups) },
        ],
        footerLeft: `${m.size} · ${m.duration}`,
        footerRight: `+${m.addedWeek} за 7д`,
        footerBottom: m.latestTitle
          ? `Свежее: ${truncateText(m.latestTitle, 38)}`
          : `${m.groups} ${groupWord} · инвайтов: ${m.invites}`,
      };

    case 'video_overview':
      return {
        kicker: 'КАДР · ВИДЕО',
        badge: `+${m.addedToday} СЕГОДНЯ`,
        hero: String(m.total),
        heroMono: true,
        heroUnit: videoWord,
        smSub: `${m.unpublished} очередь · +${m.addedToday} сегодня`,
        tiles: [
          { label: 'В ОЧЕРЕДИ', value: String(m.unpublished) },
          { label: 'ВЫЛОЖЕНО', value: String(m.published) },
          { label: 'ЗА 7 ДНЕЙ', value: `+${m.addedWeek}` },
        ],
        footerLeft: `Библиотека: ${m.size} (${m.duration})`,
        footerRight: `Очередь: ${m.queueSize}`,
      };

    case 'publish_progress':
      return {
        kicker: 'КАДР · СОЦСЕТИ',
        badge: `${m.published}/${m.total}`,
        hero: `${m.percent}%`,
        heroMono: true,
        smSub: `${m.published} из ${m.total} · топ: ${m.topPlatform || '—'}`,
        progressPercent: m.percent,
        tiles: [
          { label: 'ВЫЛОЖЕНО', value: `${m.published}/${m.total}` },
          {
            label: 'ТОП-СЕТЬ',
            value: m.topPlatform ? `${truncateText(m.topPlatform, 9)} (${m.topPlatformCount})` : 'Нет',
          },
          { label: 'ЗА 7 ДНЕЙ', value: String(m.publishedWeek) },
        ],
        footerLeft: truncateText(m.platformsSummary || 'Отметьте соцсети при публикации', 54),
      };

    case 'latest_video':
      return {
        kicker: 'КАДР · СВЕЖЕЕ',
        badge: (m.latestStatus || 'В ХАБЕ').toUpperCase(),
        hero: truncateText(m.latestTitle || 'Название скрыто', 26),
        heroMono: false,
        smSub: `${m.unpublished} в очереди · ${m.published} выложено`,
        tiles: [
          { label: 'В ОЧЕРЕДИ', value: String(m.unpublished) },
          { label: 'ВЕС ОЧЕРЕДИ', value: m.queueSize },
          { label: 'ВРЕМЯ ОЧ.', value: m.queueDuration },
        ],
        footerLeft: m.nextUpTitle
          ? `Далее: ${truncateText(m.nextUpTitle, 38)}`
          : m.unpublished > 0
            ? `В очереди ${m.unpublished} ${getVideoWord(m.unpublished)}`
            : 'Очередь пуста',
        footerRight: m.size,
      };

    case 'groups_overview':
      return {
        kicker: 'КАДР · ГРУППЫ',
        badge: m.invites > 0 ? `ИНВАЙТЫ: ${m.invites}` : 'E2EE ЗАЩИТА',
        hero: String(m.groups),
        heroMono: true,
        heroUnit: groupWord,
        smSub: `Моих: ${m.ownerGroups} · инвайты: ${m.invites}`,
        tiles: [
          { label: 'СОЗДАНО МНОЙ', value: String(m.ownerGroups) },
          { label: 'УЧАСТНИК', value: String(m.memberGroups) },
          { label: 'ПРИГЛАШЕНИЯ', value: String(m.invites) },
        ],
        footerLeft:
          m.invites > 0
            ? `Новых входящих приглашений: ${m.invites}`
            : 'Новых входящих приглашений нет',
        footerRight: `${m.total} видео`,
      };

    case 'storage_stats':
      return {
        kicker: 'КАДР · ОБЪЁМ',
        badge: `${m.total} ШТ.`,
        hero: m.size,
        heroMono: true,
        smSub: `${m.duration} · ${m.total} шт.`,
        tiles: [
          { label: 'ХРОНОМЕТРАЖ', value: m.duration },
          { label: 'ВЕС ОЧЕРЕДИ', value: m.queueSize },
          { label: 'ВРЕМЯ ОЧ.', value: m.queueDuration },
        ],
        footerLeft: `Всего роликов: ${m.total} · не выложено: ${m.unpublished}`,
      };

    case 'weekly_pulse':
      return {
        kicker: 'КАДР · РИТМ 7 ДНЕЙ',
        badge: `${m.percent}% ГОТОВО`,
        hero: `+${m.addedWeek}`,
        heroMono: true,
        heroUnit: 'за неделю',
        smSub: `Сегодня +${m.addedToday} · выложено ${m.publishedWeek}`,
        tiles: [
          { label: 'СЕГОДНЯ', value: `+${m.addedToday}` },
          { label: 'ВЫЛОЖЕНО 7Д', value: String(m.publishedWeek) },
          { label: 'ОСТАЛОСЬ', value: String(m.unpublished) },
        ],
        footerLeft: m.topPlatform
          ? `Активная сеть: ${truncateText(m.topPlatform, 20)}`
          : 'Соцсети не отмечены',
        footerRight: `${m.percent}% готово`,
      };

    case 'archive_history':
      return {
        kicker: 'КАДР · ИСТОРИЯ',
        badge: `${m.recentOpened} ПРОСМ.`,
        hero: String(m.archived),
        heroMono: true,
        heroUnit: 'в архиве',
        smSub: `Просмотров: ${m.recentOpened} · готово ${m.published}`,
        tiles: [
          { label: 'ПРОСМОТРЫ', value: String(m.recentOpened) },
          { label: 'ВЫЛОЖЕНО', value: String(m.published) },
          { label: 'В ОЧЕРЕДИ', value: String(m.unpublished) },
        ],
        footerLeft: `Всего обработано: ${m.published + m.archived} · в хабе ${m.total}`,
      };
  }
}

export function renderWidgetCardSvg(
  kind: ServerWidgetKind,
  size: ServerWidgetSize,
  style: ServerWidgetStyle,
  metrics: ServerWidgetMetrics,
): { svg: string; width: number; height: number } {
  const p = PALETTES[style];
  const c = buildCardContent(kind, metrics);

  const dims: Record<ServerWidgetSize, { width: number; height: number; rx: number; pad: number }> = {
    sm: { width: 340, height: 220, rx: 32, pad: 22 },
    md: { width: 620, height: 290, rx: 34, pad: 26 },
    lg: { width: 660, height: 390, rx: 36, pad: 28 },
  };
  const { width, height, rx, pad } = dims[size];
  const innerW = width - pad * 2;
  const cardW = width - 4;
  const cardH = height - 4;

  const badgeText = truncateText(c.badge, size === 'sm' ? 12 : 16);
  const badgeW = Math.max(82, Math.min(size === 'sm' ? 132 : 178, badgeText.length * 9 + 24));
  const badgeX = pad + innerW - badgeW;
  const badgeY = pad - 4;

  const hasProgress = typeof c.progressPercent === 'number';
  const heroIsText = !c.heroMono;
  const heroFontSize = heroIsText ? (size === 'sm' ? 22 : 27) : size === 'sm' ? 40 : 48;
  const heroY = pad + (heroIsText ? 58 : 66);

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>`,
    `<linearGradient id="cardGrad" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0%" stop-color="${p.cardBg}" stop-opacity="${p.cardOpacity}"/>`,
    `<stop offset="100%" stop-color="${p.cardBgEnd}" stop-opacity="${p.cardOpacity}"/>`,
    `</linearGradient>`,
    `<radialGradient id="glowGrad" cx="85%" cy="15%" r="65%">`,
    `<stop offset="0%" stop-color="${p.glow}" stop-opacity="${p.glowOpacity}"/>`,
    `<stop offset="100%" stop-color="${p.glow}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<clipPath id="cardClip"><rect x="2" y="2" width="${cardW}" height="${cardH}" rx="${rx}" ry="${rx}"/></clipPath>`,
    `</defs>`,
  );

  // Card background + glow + border
  parts.push(
    `<g clip-path="url(#cardClip)">`,
    `<rect x="2" y="2" width="${cardW}" height="${cardH}" rx="${rx}" ry="${rx}" fill="url(#cardGrad)"/>`,
    `<rect x="2" y="2" width="${cardW}" height="${cardH}" rx="${rx}" ry="${rx}" fill="url(#glowGrad)"/>`,
    `</g>`,
    `<rect x="2.75" y="2.75" width="${cardW - 1.5}" height="${cardH - 1.5}" rx="${rx}" ry="${rx}" fill="none" stroke="${p.border}" stroke-opacity="${p.borderOpacity}" stroke-width="1.8"/>`,
  );

  // Header kicker & badge
  parts.push(
    `<text x="${pad}" y="${pad + 14}" font-family="DejaVu Sans" font-weight="bold" font-size="13" letter-spacing="1.1" fill="${p.textMuted}">${escapeXml(truncateText(c.kicker, size === 'sm' ? 18 : 30))}</text>`,
    `<rect x="${badgeX}" y="${badgeY}" width="${badgeW}" height="28" rx="10" fill="${p.badgeBg}" fill-opacity="${p.badgeOpacity}"/>`,
    `<text x="${badgeX + badgeW / 2}" y="${badgeY + 18}" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="12" fill="${p.badgeText}">${escapeXml(badgeText)}</text>`,
  );

  // Hero metric + optional unit
  const heroTextEsc = escapeXml(truncateText(c.hero, size === 'sm' ? 18 : 26));
  const heroFontFamily = c.heroMono ? 'JetBrains Mono' : 'DejaVu Sans';
  parts.push(
    `<text x="${pad}" y="${heroY}" font-family="${heroFontFamily}" font-weight="bold" font-size="${heroFontSize}" fill="${p.textPrimary}">${heroTextEsc}</text>`,
  );

  if (c.heroUnit) {
    const approxHeroWidth = heroTextEsc.length * (heroFontSize * 0.62) + 12;
    if (approxHeroWidth < innerW - 60) {
      parts.push(
        `<text x="${pad + approxHeroWidth}" y="${heroY - 2}" font-family="DejaVu Sans" font-weight="bold" font-size="17" fill="${p.textMuted}">${escapeXml(c.heroUnit)}</text>`,
      );
    }
  }

  let cursorY = heroY + 22;

  // Progress bar when applicable
  if (hasProgress) {
    const barY = cursorY;
    const barH = 10;
    const fillW = Math.max(0, Math.round((innerW * Math.min(100, Math.max(0, c.progressPercent ?? 0))) / 100));
    parts.push(
      `<rect x="${pad}" y="${barY}" width="${innerW}" height="${barH}" rx="5" fill="${p.trackBg}" fill-opacity="${p.trackOpacity}"/>`,
    );
    if (fillW > 0) {
      parts.push(
        `<rect x="${pad}" y="${barY}" width="${Math.max(10, fillW)}" height="${barH}" rx="5" fill="${p.accent}"/>`,
      );
    }
    cursorY = barY + barH + 18;
  } else {
    cursorY += 6;
  }

  if (size === 'sm') {
    const subY = Math.min(height - pad - 4, cursorY + 18);
    parts.push(
      `<text x="${pad}" y="${subY}" font-family="DejaVu Sans" font-size="15" fill="${p.textMuted}">${escapeXml(truncateText(c.smSub, 28))}</text>`,
    );
  } else {
    // 2 (md) or 3 (lg) stat tiles
    const visibleTiles = size === 'md' ? c.tiles.slice(0, 2) : c.tiles.slice(0, 3);
    const tileGap = 12;
    const tileW = Math.floor((innerW - tileGap * (visibleTiles.length - 1)) / visibleTiles.length);
    const tileH = 74;
    const tileY = cursorY;

    visibleTiles.forEach((tile, idx) => {
      const tx = pad + idx * (tileW + tileGap);
      parts.push(
        `<rect x="${tx}" y="${tileY}" width="${tileW}" height="${tileH}" rx="16" fill="${p.tileBg}" fill-opacity="${p.tileOpacity}" stroke="${p.tileBorder}" stroke-opacity="${p.tileBorderOpacity}" stroke-width="1.2"/>`,
        `<text x="${tx + 14}" y="${tileY + 24}" font-family="DejaVu Sans" font-weight="bold" font-size="11" letter-spacing="0.6" fill="${p.textMuted}">${escapeXml(truncateText(tile.label, 16))}</text>`,
        `<text x="${tx + 14}" y="${tileY + 54}" font-family="JetBrains Mono" font-weight="bold" font-size="22" fill="${p.textPrimary}">${escapeXml(truncateText(tile.value, size === 'md' ? 16 : 12))}</text>`,
      );
    });

    const afterTilesY = tileY + tileH + 16;

    if (size === 'md') {
      const mdFooterY = Math.min(height - pad + 2, afterTilesY + 14);
      parts.push(
        `<text x="${pad}" y="${mdFooterY}" font-family="DejaVu Sans" font-size="14" fill="${p.textMuted}">${escapeXml(truncateText(c.footerLeft, 50))}</text>`,
      );
    } else {
      // Divider + dense footer rows for lg
      parts.push(
        `<line x1="${pad}" y1="${afterTilesY}" x2="${pad + innerW}" y2="${afterTilesY}" stroke="${p.border}" stroke-opacity="0.16" stroke-width="1.2"/>`,
      );
      const row1Y = afterTilesY + 24;
      parts.push(
        `<text x="${pad}" y="${row1Y}" font-family="DejaVu Sans" font-size="14" fill="${p.textMuted}">${escapeXml(truncateText(c.footerLeft, 44))}</text>`,
      );
      if (c.footerRight) {
        parts.push(
          `<text x="${pad + innerW}" y="${row1Y}" text-anchor="end" font-family="JetBrains Mono" font-weight="bold" font-size="14" fill="${p.textPrimary}">${escapeXml(truncateText(c.footerRight, 20))}</text>`,
        );
      }
      if (c.footerBottom) {
        parts.push(
          `<text x="${pad}" y="${row1Y + 24}" font-family="DejaVu Sans" font-weight="bold" font-size="14" fill="${p.textPrimary}">${escapeXml(truncateText(c.footerBottom, 52))}</text>`,
        );
      }
    }
  }

  parts.push(`</svg>`);
  return { svg: parts.join(''), width, height };
}

export function renderWidgetCardPng(
  kind: ServerWidgetKind,
  size: ServerWidgetSize,
  style: ServerWidgetStyle,
  metrics: ServerWidgetMetrics,
): Buffer {
  const { svg, width } = renderWidgetCardSvg(kind, size, style, metrics);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width * 2 },
    background: 'rgba(0,0,0,0)',
    font: {
      fontFiles: RESOLVED_FONT_FILES,
      loadSystemFonts: RESOLVED_FONT_FILES.length === 0,
      defaultFontFamily: 'DejaVu Sans',
    },
  });
  return Buffer.from(resvg.render().asPng());
}

import {
  KWGT_WIDGET_SPECS,
  type KwgtPreviewStyle,
  type KwgtWidgetKind,
  type KwgtWidgetSize,
} from './widgetFeedSync';

interface ThemePalette {
  cardBg: string;
  cardBorder: string;
  tileBg: string;
  tileBorder: string;
  badgeBg: string;
  badgeText: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  trackBg: string;
}

const THEME_PALETTES: Record<KwgtPreviewStyle, ThemePalette> = {
  dark: {
    cardBg: '#EB111827',
    cardBorder: '#26FFFFFF',
    tileBg: '#14FFFFFF',
    tileBorder: '#1FFFFFFF',
    badgeBg: '#1F38BDF8',
    badgeText: '#FF7DD3FC',
    textPrimary: '#FFF8FAFC',
    textMuted: '#FF94A3B8',
    accent: '#FF38BDF8',
    trackBg: '#24FFFFFF',
  },
  light: {
    cardBg: '#F4FFFFFF',
    cardBorder: '#D9E2E8F0',
    tileBg: '#F0F1F5F9',
    tileBorder: '#FFE2E8F0',
    badgeBg: '#FFDBEAFE',
    badgeText: '#FF1D4ED8',
    textPrimary: '#FF0F172A',
    textMuted: '#FF475569',
    accent: '#FF1D4ED8',
    trackBg: '#FFE2E8F0',
  },
  glass: {
    cardBg: '#33FFFFFF',
    cardBorder: '#59FFFFFF',
    tileBg: '#24FFFFFF',
    tileBorder: '#33FFFFFF',
    badgeBg: '#33FFFFFF',
    badgeText: '#FFFFFFFF',
    textPrimary: '#FFFFFFFF',
    textMuted: '#D9FFFFFF',
    accent: '#FFFFFFFF',
    trackBg: '#40FFFFFF',
  },
};

const SIZE_DIMENSIONS: Record<KwgtWidgetSize, { width: number; height: number; corners: number; pad: number }> = {
  sm: { width: 350, height: 300, corners: 38, pad: 26 },
  md: { width: 640, height: 320, corners: 42, pad: 28 },
  lg: { width: 660, height: 430, corners: 44, pad: 30 },
};

function wg(feedUrl: string, field: string): string {
  return `$wg("${feedUrl}", json, ${field})$`;
}

function makeText(opts: {
  title: string;
  expr: string;
  size: number;
  color: string;
  maxWidth: number;
  lines?: number;
  bold?: boolean;
  align?: 'LEFT' | 'CENTER' | 'RIGHT';
}) {
  return {
    internal_type: 'TextModule',
    internal_title: opts.title,
    text_expression: opts.expr,
    text_size: opts.size,
    text_family: opts.bold ? 'kfile://org.kustom.provider/fonts/Roboto-Bold.ttf' : 'Roboto Regular',
    text_type: 'FIXED_WIDTH',
    text_width: opts.maxWidth,
    text_lines: opts.lines ?? 1,
    text_align: opts.align ?? 'LEFT',
    paint_color: opts.color,
  };
}

function makeTile(opts: {
  label: string;
  expr: string;
  width: number;
  height: number;
  palette: ThemePalette;
}) {
  return {
    internal_type: 'OverlapLayerModule',
    internal_title: `Плитка: ${opts.label}`,
    viewgroup_items: [
      {
        internal_type: 'ShapeModule',
        internal_title: 'Фон плитки',
        shape_type: 'RECT',
        shape_width: opts.width,
        shape_height: opts.height,
        shape_corners: 18.0,
        paint_color: opts.palette.tileBg,
      },
      {
        internal_type: 'ShapeModule',
        internal_title: 'Рамка плитки',
        shape_type: 'RECT',
        shape_width: opts.width,
        shape_height: opts.height,
        shape_corners: 18.0,
        paint_style: 'STROKE',
        paint_stroke: 1.5,
        paint_color: opts.palette.tileBorder,
      },
      {
        internal_type: 'StackLayerModule',
        internal_title: 'Текст плитки',
        config_stacking: 'VERTICAL_LEFT',
        config_margin: 4.0,
        position_anchor: 'CENTERLEFT',
        position_padding_left: 14.0,
        viewgroup_items: [
          makeText({
            title: 'Подпись плитки',
            expr: opts.label.toUpperCase(),
            size: 16.0,
            color: opts.palette.textMuted,
            maxWidth: opts.width - 28,
            lines: 1,
          }),
          makeText({
            title: 'Значение плитки',
            expr: opts.expr,
            size: 24.0,
            color: opts.palette.textPrimary,
            maxWidth: opts.width - 28,
            lines: 1,
            bold: true,
          }),
        ],
      },
    ],
  };
}

function makeProgressBar(opts: {
  feedUrl: string;
  width: number;
  palette: ThemePalette;
}) {
  return {
    internal_type: 'OverlapLayerModule',
    internal_title: 'Прогресс-бар',
    viewgroup_items: [
      {
        internal_type: 'ShapeModule',
        internal_title: 'Трек прогресса',
        shape_type: 'RECT',
        shape_width: opts.width,
        shape_height: 12.0,
        shape_corners: 6.0,
        paint_color: opts.palette.trackBg,
      },
      {
        internal_type: 'ProgressModule',
        internal_title: 'Заполнение',
        internal_toggles: {
          progress_progress: 0,
          progress_mode: 0,
          progress_level: 10,
          progress_count: 0,
        },
        internal_formulas: {
          progress_level: wg(opts.feedUrl, '.percent'),
        },
        progress_progress: 'CUSTOM',
        progress_mode: 'FLAT',
        progress_count: 100.0,
        style_size: opts.width,
        style_height: 12.0,
        color_fgcolor: opts.palette.accent,
        color_bgcolor: '#00000000',
      },
    ],
  };
}

interface WidgetBlueprint {
  kicker: string;
  badge: string;
  heroExpr: string;
  heroSize?: number;
  heroLines?: number;
  smSubExpr: string;
  hasProgress?: boolean;
  tiles: { label: string; expr: string }[];
  footerLine1?: string;
  footerLine2?: string;
}

function buildWidgetBlueprint(kind: KwgtWidgetKind, feedUrl: string): WidgetBlueprint {
  switch (kind) {
    case 'hub_dashboard':
      return {
        kicker: 'КАДР · СВОДКА ХАБА',
        badge: `${wg(feedUrl, '.percent')}%`,
        heroExpr: `${wg(feedUrl, '.total')} видео`,
        smSubExpr: `${wg(feedUrl, '.unpublished')} очередь · ${wg(feedUrl, '.percent')}%`,
        hasProgress: true,
        tiles: [
          { label: 'Очередь', expr: wg(feedUrl, '.unpublished') },
          { label: 'Выложено', expr: `${wg(feedUrl, '.published')} (${wg(feedUrl, '.percent')}%)` },
          { label: 'Группы', expr: wg(feedUrl, '.groups') },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
        footerLine2: wg(feedUrl, '.extraLine'),
      };

    case 'video_overview':
      return {
        kicker: 'КАДР · ВИДЕО',
        badge: `+${wg(feedUrl, '.addedToday')}`,
        heroExpr: wg(feedUrl, '.headline'),
        smSubExpr: `${wg(feedUrl, '.unpublished')} очередь · +${wg(feedUrl, '.addedToday')} сегодня`,
        tiles: [
          { label: 'В очереди', expr: wg(feedUrl, '.unpublished') },
          { label: 'Выложено', expr: wg(feedUrl, '.published') },
          { label: 'За 7 дней', expr: `+${wg(feedUrl, '.addedWeek')}` },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
        footerLine2: wg(feedUrl, '.extraLine'),
      };

    case 'publish_progress':
      return {
        kicker: 'КАДР · СОЦСЕТИ',
        badge: `${wg(feedUrl, '.published')}/${wg(feedUrl, '.total')}`,
        heroExpr: `${wg(feedUrl, '.percent')}%`,
        smSubExpr: `${wg(feedUrl, '.published')} из ${wg(feedUrl, '.total')} · топ: ${wg(feedUrl, '.topPlatform')}`,
        hasProgress: true,
        tiles: [
          { label: 'Выложено', expr: `${wg(feedUrl, '.published')}/${wg(feedUrl, '.total')}` },
          { label: 'Топ-сеть', expr: wg(feedUrl, '.topPlatform') },
          { label: 'За 7 дней', expr: wg(feedUrl, '.publishedWeek') },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
        footerLine2: wg(feedUrl, '.extraLine'),
      };

    case 'latest_video':
      return {
        kicker: 'КАДР · СВЕЖЕЕ',
        badge: wg(feedUrl, '.latestStatus'),
        heroExpr: wg(feedUrl, '.headline'),
        heroSize: 28.0,
        heroLines: 2,
        smSubExpr: wg(feedUrl, '.subtitle'),
        tiles: [
          { label: 'В очереди', expr: wg(feedUrl, '.unpublished') },
          { label: 'Вес очереди', expr: wg(feedUrl, '.queueSize') },
          { label: 'Время', expr: wg(feedUrl, '.queueDuration') },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
        footerLine2: wg(feedUrl, '.extraLine'),
      };

    case 'groups_overview':
      return {
        kicker: 'КАДР · ГРУППЫ',
        badge: `ИНВАЙТЫ ${wg(feedUrl, '.invites')}`,
        heroExpr: wg(feedUrl, '.headline'),
        smSubExpr: wg(feedUrl, '.subtitle'),
        tiles: [
          { label: 'Моих групп', expr: wg(feedUrl, '.ownerGroups') },
          { label: 'Участник', expr: wg(feedUrl, '.memberGroups') },
          { label: 'Инвайты', expr: wg(feedUrl, '.invites') },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
        footerLine2: wg(feedUrl, '.extraLine'),
      };

    case 'storage_stats':
      return {
        kicker: 'КАДР · ОБЪЁМ',
        badge: `${wg(feedUrl, '.total')} ШТ.`,
        heroExpr: wg(feedUrl, '.size'),
        heroSize: 38.0,
        smSubExpr: `${wg(feedUrl, '.duration')} · ${wg(feedUrl, '.total')} шт.`,
        tiles: [
          { label: 'Хронометраж', expr: wg(feedUrl, '.duration') },
          { label: 'Вес очереди', expr: wg(feedUrl, '.queueSize') },
          { label: 'Время оч.', expr: wg(feedUrl, '.queueDuration') },
        ],
        footerLine1: wg(feedUrl, '.extraLine'),
      };

    case 'weekly_pulse':
      return {
        kicker: 'КАДР · РИТМ 7 ДНЕЙ',
        badge: `${wg(feedUrl, '.percent')}%`,
        heroExpr: `+${wg(feedUrl, '.addedWeek')} роликов`,
        heroSize: 36.0,
        smSubExpr: wg(feedUrl, '.subtitle'),
        tiles: [
          { label: 'Сегодня', expr: `+${wg(feedUrl, '.addedToday')}` },
          { label: 'Выложено 7д', expr: wg(feedUrl, '.publishedWeek') },
          { label: 'Осталось', expr: wg(feedUrl, '.unpublished') },
        ],
        footerLine1: wg(feedUrl, '.extraLine'),
      };

    case 'archive_history':
      return {
        kicker: 'КАДР · ИСТОРИЯ',
        badge: `АРХИВ`,
        heroExpr: `${wg(feedUrl, '.archived')} в архиве`,
        heroSize: 36.0,
        smSubExpr: wg(feedUrl, '.subtitle'),
        tiles: [
          { label: 'Просмотры', expr: wg(feedUrl, '.recentOpened') },
          { label: 'Выложено', expr: wg(feedUrl, '.published') },
          { label: 'В очереди', expr: wg(feedUrl, '.unpublished') },
        ],
        footerLine1: wg(feedUrl, '.metaLine'),
      };
  }
}

function buildWidgetRootCard(
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
  feedUrl: string,
) {
  const palette = THEME_PALETTES[style];
  const dim = SIZE_DIMENSIONS[size];
  const innerWidth = dim.width - dim.pad * 2;
  const spec = KWGT_WIDGET_SPECS[kind];
  const bp = buildWidgetBlueprint(kind, feedUrl);

  const stackItems: unknown[] = [];

  // Header row (kicker + badge)
  const badgeWidth = size === 'sm' ? 88 : 124;
  stackItems.push({
    internal_type: 'StackLayerModule',
    internal_title: 'Шапка виджета',
    config_stacking: 'HORIZONTAL_CENTER',
    config_margin: 8.0,
    viewgroup_items: [
      makeText({
        title: 'Заголовок раздела',
        expr: bp.kicker,
        size: 17.0,
        color: palette.textMuted,
        maxWidth: innerWidth - badgeWidth - 12,
        lines: 1,
        bold: true,
      }),
      {
        internal_type: 'OverlapLayerModule',
        internal_title: 'Бейдж',
        viewgroup_items: [
          {
            internal_type: 'ShapeModule',
            internal_title: 'Фон бейджа',
            shape_type: 'RECT',
            shape_width: badgeWidth,
            shape_height: 34.0,
            shape_corners: 12.0,
            paint_color: palette.badgeBg,
          },
          makeText({
            title: 'Текст бейджа',
            expr: bp.badge,
            size: 17.0,
            color: palette.badgeText,
            maxWidth: badgeWidth - 12,
            lines: 1,
            bold: true,
            align: 'CENTER',
          }),
        ],
      },
    ],
  });

  // Hero stat
  stackItems.push(
    makeText({
      title: 'Главный показатель',
      expr: bp.heroExpr,
      size: bp.heroSize ?? (size === 'sm' ? 36.0 : 42.0),
      color: palette.textPrimary,
      maxWidth: innerWidth,
      lines: bp.heroLines ?? 1,
      bold: true,
    }),
  );

  if (bp.hasProgress) {
    stackItems.push(makeProgressBar({ feedUrl, width: innerWidth, palette }));
  }

  if (size === 'sm') {
    stackItems.push(
      makeText({
        title: 'Краткая сводка',
        expr: bp.smSubExpr,
        size: 19.0,
        color: palette.textMuted,
        maxWidth: innerWidth,
        lines: 2,
      }),
    );
  } else {
    const visibleTiles = size === 'md' ? bp.tiles.slice(0, 2) : bp.tiles.slice(0, 3);
    const tileGap = 12;
    const tileWidth = Math.floor((innerWidth - tileGap * (visibleTiles.length - 1)) / visibleTiles.length);
    const tileHeight = size === 'md' ? 86 : 82;

    stackItems.push({
      internal_type: 'StackLayerModule',
      internal_title: 'Сетка показателей',
      config_stacking: 'HORIZONTAL_CENTER',
      config_margin: tileGap,
      viewgroup_items: visibleTiles.map((tile) =>
        makeTile({
          label: tile.label,
          expr: tile.expr,
          width: tileWidth,
          height: tileHeight,
          palette,
        }),
      ),
    });

    if (bp.footerLine1) {
      stackItems.push(
        makeText({
          title: 'Детали',
          expr: bp.footerLine1,
          size: 19.0,
          color: palette.textMuted,
          maxWidth: innerWidth,
          lines: 1,
        }),
      );
    }

    if (size === 'lg' && bp.footerLine2) {
      stackItems.push(
        makeText({
          title: 'Дополнительно',
          expr: bp.footerLine2,
          size: 19.0,
          color: palette.textPrimary,
          maxWidth: innerWidth,
          lines: 1,
        }),
      );
    }
  }

  return {
    internal_type: 'OverlapLayerModule',
    internal_title: `Кадр · ${spec.label}`,
    viewgroup_items: [
      {
        internal_type: 'ShapeModule',
        internal_title: 'Фон карточки',
        shape_type: 'RECT',
        shape_width: dim.width,
        shape_height: dim.height,
        shape_corners: dim.corners,
        paint_color: palette.cardBg,
      },
      {
        internal_type: 'ShapeModule',
        internal_title: 'Рамка карточки',
        shape_type: 'RECT',
        shape_width: dim.width,
        shape_height: dim.height,
        shape_corners: dim.corners,
        paint_style: 'STROKE',
        paint_stroke: 2.0,
        paint_color: palette.cardBorder,
      },
      {
        internal_type: 'StackLayerModule',
        internal_title: 'Содержимое карточки',
        config_stacking: 'VERTICAL_LEFT',
        config_margin: size === 'sm' ? 14.0 : 16.0,
        position_anchor: 'TOPLEFT',
        position_padding_left: dim.pad,
        position_padding_top: dim.pad,
        viewgroup_items: stackItems,
      },
    ],
  };
}

export function buildKwgtClipString(
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
  feedUrl: string,
): string {
  const payload = {
    clip_version: 1,
    clip_cut: [],
    clip_modules: [buildWidgetRootCard(kind, size, style, feedUrl)],
  };
  return `##KUSTOMCLIP##\n${JSON.stringify(payload)}\n##KUSTOMCLIP##`;
}

// CRC-32 lookup table for pure TypeScript uncompressed (STORE) .kwgt ZIP archives
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // local file header signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression method: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // central dir signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

export function buildKwgtPresetJson(
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
  feedUrl: string,
): string {
  const spec = KWGT_WIDGET_SPECS[kind];
  const dim = SIZE_DIMENSIONS[size];
  const styleLabel = style === 'light' ? 'Светлый' : style === 'glass' ? 'Стекло' : 'Тёмный';

  const preset = {
    preset_info: {
      version: 13,
      title: `Кадр — ${spec.label}`,
      description: `${spec.description} (${styleLabel}, ${size.toUpperCase()})`,
      author: 'Кадр',
      width: dim.width,
      height: dim.height,
      release: 374240200,
      locked: false,
      pflags: 0,
    },
    preset_root: {
      internal_type: 'RootLayerModule',
      config_scale_value: 100.0,
      viewgroup_items: [buildWidgetRootCard(kind, size, style, feedUrl)],
    },
  };

  return JSON.stringify(preset, null, 2);
}

export function buildKwgtArchiveBlob(
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
  feedUrl: string,
): Blob {
  const presetJson = buildKwgtPresetJson(kind, size, style, feedUrl);
  const encoder = new TextEncoder();
  const zipBytes = buildStoreZip([
    {
      name: 'preset.json',
      data: encoder.encode(presetJson),
    },
  ]);
  return new Blob([zipBytes as unknown as BlobPart], { type: 'application/octet-stream' });
}

export function getKwgtFileName(
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
): string {
  return `kadr-${kind}-${size}-${style}.kwgt`;
}

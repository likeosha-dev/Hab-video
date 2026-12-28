import type {
  AccentColorId,
  CustomBackgroundSettings,
  CustomizationSettings,
  GlassEffectSettings,
  LayoutBlockId,
  PhotoPalette,
  StylePresetId,
  WidgetConfig,
  WidgetKind,
  WidgetSize,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_BLOCK_ORDER,
  DEFAULT_CUSTOM_BACKGROUND,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_GLASS_EFFECT,
  DEFAULT_MATTE_EFFECT,
  DEFAULT_TAB_ORDER,
  DEFAULT_WIDGETS,
  STYLE_PRESETS,
} from '../types/customization';
import type { HubTab } from '../types/video';

const CUSTOMIZATION_KEY = 'kadr_customization_v1';
const CUSTOM_BG_PHOTO_KEY = 'kadr_custom_bg_photo_v1';

const VALID_STYLES = new Set<string>(STYLE_PRESETS.map((s) => s.id));
const VALID_ACCENTS = new Set<string>(ACCENT_COLORS.map((a) => a.id));
const VALID_BLOCKS = new Set<string>(DEFAULT_BLOCK_ORDER);
const VALID_TABS = new Set<string>(DEFAULT_TAB_ORDER);
const VALID_WIDGET_KINDS = new Set<string>(DEFAULT_WIDGETS.map((w) => w.kind));
const VALID_WIDGET_SIZES = new Set<string>(['sm', 'md', 'lg']);

function normalizeWidgets(raw: unknown): WidgetConfig[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_WIDGETS.map((w) => ({ ...w }));
  }
  const seen = new Set<string>();
  const out: WidgetConfig[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<WidgetConfig>;
    if (typeof obj.kind !== 'string' || !VALID_WIDGET_KINDS.has(obj.kind)) continue;
    const kind = obj.kind as WidgetKind;
    if (seen.has(kind)) continue;
    seen.add(kind);
    const fallback = DEFAULT_WIDGETS.find((w) => w.kind === kind)!;
    const size: WidgetSize =
      typeof obj.size === 'string' && VALID_WIDGET_SIZES.has(obj.size)
        ? (obj.size as WidgetSize)
        : fallback.size;
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallback.id,
      kind,
      size,
      visible: typeof obj.visible === 'boolean' ? obj.visible : fallback.visible,
    });
  }
  for (const def of DEFAULT_WIDGETS) {
    if (!seen.has(def.kind)) {
      out.push({ ...def });
    }
  }
  return out;
}

function normalizeOrder<T extends string>(raw: unknown, validSet: Set<string>, fallback: T[]): T[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && validSet.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item as T);
    }
  }
  for (const item of fallback) {
    if (!seen.has(item)) {
      out.push(item);
    }
  }
  return out;
}

function normalizeHidden<T extends string>(raw: unknown, validSet: Set<string>, maxHideAll?: T[]): T[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && validSet.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item as T);
    }
  }
  if (maxHideAll && out.length >= maxHideAll.length) {
    return out.slice(0, maxHideAll.length - 1);
  }
  return out;
}

function normalizeGlassEffect(
  raw: unknown,
  fallback: GlassEffectSettings,
): GlassEffectSettings {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as { transparency?: unknown; blur?: unknown };
  const transparency =
    typeof obj.transparency === 'number' && Number.isFinite(obj.transparency)
      ? Math.min(85, Math.max(10, Math.round(obj.transparency)))
      : fallback.transparency;
  const blur =
    typeof obj.blur === 'number' && Number.isFinite(obj.blur)
      ? Math.min(28, Math.max(0, Math.round(obj.blur)))
      : fallback.blur;
  return { transparency, blur };
}

function isValidPalette(raw: unknown): raw is PhotoPalette {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Partial<PhotoPalette>;
  return (
    typeof p.isDark === 'boolean' &&
    typeof p.dominantHex === 'string' &&
    typeof p.accentHex === 'string' &&
    typeof p.bgHex === 'string' &&
    typeof p.surfaceRgba === 'string' &&
    typeof p.textHex === 'string' &&
    Array.isArray(p.swatches)
  );
}

function normalizeCustomBackground(raw: unknown): CustomBackgroundSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CUSTOM_BACKGROUND };
  }
  const obj = raw as Partial<CustomBackgroundSettings>;
  const palette = isValidPalette(obj.palette) ? obj.palette : null;
  const hasStoredPhoto = Boolean(loadCustomBackgroundPhoto());
  const hasPhoto = Boolean(obj.hasPhoto) && hasStoredPhoto;

  return {
    enabled: Boolean(obj.enabled) && hasPhoto,
    hasPhoto,
    adaptPalette: typeof obj.adaptPalette === 'boolean' ? obj.adaptPalette : true,
    selectedSwatchIndex:
      typeof obj.selectedSwatchIndex === 'number' && Number.isFinite(obj.selectedSwatchIndex)
        ? Math.max(0, Math.floor(obj.selectedSwatchIndex))
        : 0,
    photoBlur:
      typeof obj.photoBlur === 'number' && Number.isFinite(obj.photoBlur)
        ? Math.min(16, Math.max(0, Math.round(obj.photoBlur)))
        : DEFAULT_CUSTOM_BACKGROUND.photoBlur,
    scrimOpacity:
      typeof obj.scrimOpacity === 'number' && Number.isFinite(obj.scrimOpacity)
        ? Math.min(65, Math.max(10, Math.round(obj.scrimOpacity)))
        : DEFAULT_CUSTOM_BACKGROUND.scrimOpacity,
    cardTransparency:
      typeof obj.cardTransparency === 'number' && Number.isFinite(obj.cardTransparency)
        ? Math.min(75, Math.max(15, Math.round(obj.cardTransparency)))
        : DEFAULT_CUSTOM_BACKGROUND.cardTransparency,
    palette,
  };
}

export function loadCustomBackgroundPhoto(): string | null {
  try {
    const val = localStorage.getItem(CUSTOM_BG_PHOTO_KEY);
    if (!val || !val.startsWith('data:image/')) return null;
    return val;
  } catch {
    return null;
  }
}

export function saveCustomBackgroundPhoto(dataUrl: string | null): boolean {
  try {
    if (!dataUrl) {
      localStorage.removeItem(CUSTOM_BG_PHOTO_KEY);
      return true;
    }
    localStorage.setItem(CUSTOM_BG_PHOTO_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function loadCustomization(): CustomizationSettings {
  try {
    const raw = localStorage.getItem(CUSTOMIZATION_KEY);
    if (!raw) return { ...DEFAULT_CUSTOMIZATION };
    const parsed = JSON.parse(raw) as Partial<CustomizationSettings>;

    const stylePreset: StylePresetId =
      typeof parsed.stylePreset === 'string' && VALID_STYLES.has(parsed.stylePreset)
        ? (parsed.stylePreset as StylePresetId)
        : 'classic';

    const accentColor: AccentColorId | null =
      typeof parsed.accentColor === 'string' && VALID_ACCENTS.has(parsed.accentColor)
        ? (parsed.accentColor as AccentColorId)
        : null;

    const blockOrder = normalizeOrder<LayoutBlockId>(
      parsed.blockOrder,
      VALID_BLOCKS,
      DEFAULT_BLOCK_ORDER,
    );
    const hiddenBlocks = normalizeHidden<LayoutBlockId>(parsed.hiddenBlocks, VALID_BLOCKS).filter(
      (b) => b !== 'content',
    );
    const tabOrder = normalizeOrder<HubTab>(parsed.tabOrder, VALID_TABS, DEFAULT_TAB_ORDER);
    const hiddenTabs = normalizeHidden<HubTab>(parsed.hiddenTabs, VALID_TABS, DEFAULT_TAB_ORDER);

    return {
      stylePreset,
      accentColor,
      autoSeasonEnabled: Boolean(parsed.autoSeasonEnabled),
      autoNewYearEnabled: Boolean(parsed.autoNewYearEnabled),
      autoHalloweenEnabled: Boolean(parsed.autoHalloweenEnabled),
      glassEffect: normalizeGlassEffect(parsed.glassEffect, DEFAULT_GLASS_EFFECT),
      matteEffect: normalizeGlassEffect(parsed.matteEffect, DEFAULT_MATTE_EFFECT),
      customBackground: normalizeCustomBackground(parsed.customBackground),
      blockOrder,
      hiddenBlocks,
      tabOrder,
      hiddenTabs,
      compactHeader: Boolean(parsed.compactHeader),
      showNetworkTabs: typeof parsed.showNetworkTabs === 'boolean' ? parsed.showNetworkTabs : true,
      widgets: normalizeWidgets(parsed.widgets),
    };
  } catch {
    return {
      ...DEFAULT_CUSTOMIZATION,
      widgets: DEFAULT_WIDGETS.map((w) => ({ ...w })),
    };
  }
}

export function saveCustomization(settings: CustomizationSettings): void {
  try {
    localStorage.setItem(CUSTOMIZATION_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

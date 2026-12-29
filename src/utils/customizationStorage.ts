import type {
  AccentColorId,
  CustomBackgroundSettings,
  CustomizationSettings,
  GlassEffectSettings,
  LayoutBlockId,
  PhotoPalette,
  StylePresetId,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_BLOCK_ORDER,
  DEFAULT_CUSTOM_BACKGROUND,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_GLASS_EFFECT,
  DEFAULT_MATTE_EFFECT,
  DEFAULT_TAB_ORDER,
  STYLE_PRESETS,
} from '../types/customization';
import type { HubTab } from '../types/video';

const CUSTOMIZATION_KEY = 'kadr_customization_v1';
const CUSTOM_BG_PHOTO_KEY = 'kadr_custom_bg_photo_v1';

const VALID_STYLES = new Set<string>(STYLE_PRESETS.map((s) => s.id));
const VALID_ACCENTS = new Set<string>(ACCENT_COLORS.map((a) => a.id));
const VALID_BLOCKS = new Set<string>(DEFAULT_BLOCK_ORDER);
const VALID_TABS = new Set<string>(DEFAULT_TAB_ORDER);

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

const MAX_CUSTOM_BG_PHOTO_DATA_URL_LEN = 4_500_000;
const SAFE_HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const SAFE_RGBA_COLOR_PATTERN =
  /^rgba\(\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)\s*\)$/;
const SAFE_RASTER_DATA_URL_PATTERN =
  /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeCustomPhotoDataUrl(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    val.length > 0 &&
    val.length <= MAX_CUSTOM_BG_PHOTO_DATA_URL_LEN &&
    SAFE_RASTER_DATA_URL_PATTERN.test(val)
  );
}

function isSafeHexColor(val: unknown): val is string {
  return typeof val === 'string' && SAFE_HEX_COLOR_PATTERN.test(val);
}

function isSafeRgbaColor(val: unknown): val is string {
  return typeof val === 'string' && SAFE_RGBA_COLOR_PATTERN.test(val);
}

function isValidPalette(raw: unknown): raw is PhotoPalette {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Partial<PhotoPalette>;
  return (
    (p.version === undefined || (typeof p.version === 'number' && Number.isFinite(p.version))) &&
    typeof p.isDark === 'boolean' &&
    isSafeHexColor(p.dominantHex) &&
    isSafeHexColor(p.accentHex) &&
    isSafeHexColor(p.accentHoverHex) &&
    (isSafeHexColor(p.accentSoftHex) || isSafeRgbaColor(p.accentSoftHex)) &&
    isSafeHexColor(p.accentTextHex) &&
    isSafeHexColor(p.bgHex) &&
    isSafeHexColor(p.textHex) &&
    isSafeHexColor(p.mutedHex) &&
    isSafeRgbaColor(p.surfaceRgba) &&
    isSafeRgbaColor(p.surfaceAltRgba) &&
    isSafeRgbaColor(p.surfaceTintRgba) &&
    isSafeRgbaColor(p.modalBgRgba) &&
    isSafeRgbaColor(p.controlBgRgba) &&
    isSafeRgbaColor(p.controlHoverRgba) &&
    isSafeRgbaColor(p.headerBgRgba) &&
    isSafeRgbaColor(p.rowHoverRgba) &&
    isSafeRgbaColor(p.selectedBgRgba) &&
    isSafeRgbaColor(p.borderRgba) &&
    isSafeRgbaColor(p.borderStrongRgba) &&
    Array.isArray(p.swatches) &&
    p.swatches.length <= 12 &&
    p.swatches.every((swatch) => isSafeHexColor(swatch))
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
    if (!isSafeCustomPhotoDataUrl(val)) return null;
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
    if (!isSafeCustomPhotoDataUrl(dataUrl)) {
      return false;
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
    };
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

export function saveCustomization(settings: CustomizationSettings): void {
  try {
    localStorage.setItem(CUSTOMIZATION_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

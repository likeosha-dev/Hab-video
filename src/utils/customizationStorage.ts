import type {
  AccentColorId,
  CustomizationSettings,
  GlassEffectSettings,
  LayoutBlockId,
  StylePresetId,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_BLOCK_ORDER,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_GLASS_EFFECT,
  DEFAULT_MATTE_EFFECT,
  DEFAULT_TAB_ORDER,
  STYLE_PRESETS,
} from '../types/customization';
import type { HubTab } from '../types/video';

const CUSTOMIZATION_KEY = 'kadr_customization_v1';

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

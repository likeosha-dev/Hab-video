import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Eye,
  EyeOff,
  LayoutTemplate,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AccentColorId,
  CustomizationSettings,
  GlassEffectSettings,
  LayoutBlockId,
  StylePresetId,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_GLASS_EFFECT,
  DEFAULT_MATTE_EFFECT,
  getCalendarSeason,
  getStylePresetMeta,
  isHalloweenPeriod,
  isNewYearPeriod,
  LAYOUT_BLOCK_LABELS,
  resolveActiveStylePreset,
  STYLE_PRESETS,
} from '../types/customization';
import type { HubTab, SocialNetwork } from '../types/video';
import { TAB_LABELS } from '../types/video';

interface CustomizationModalProps {
  isOpen: boolean;
  customization: CustomizationSettings;
  networks: SocialNetwork[];
  onClose: () => void;
  onChangeCustomization: (next: CustomizationSettings) => void;
  onReorderNetworks: (next: SocialNetwork[]) => void;
}

type ModalTab = 'styles' | 'colors_auto' | 'layout';

const SEASON_RU: Record<'winter' | 'spring' | 'summer' | 'autumn', string> = {
  winter: 'Зима',
  spring: 'Весна',
  summer: 'Лето',
  autumn: 'Осень',
};

const CATEGORY_TITLES = [
  { id: 'base' as const, label: 'Основные и яркие' },
  { id: 'material' as const, label: 'Фактуры и материалы' },
  { id: 'seasonal' as const, label: 'Праздники и времена года' },
];

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

type MaterialPresetId = 'glass' | 'matte';

interface MaterialEffectEditorProps {
  presetId: MaterialPresetId;
  value: GlassEffectSettings;
  defaultValue: GlassEffectSettings;
  onCommit: (next: GlassEffectSettings) => void;
  onBack: () => void;
}

function MaterialEffectEditor({
  presetId,
  value,
  defaultValue,
  onCommit,
  onBack,
}: MaterialEffectEditorProps) {
  const [draft, setDraft] = useState<GlassEffectSettings>(value);
  const draftRef = useRef<GlassEffectSettings>(value);
  const isDraggingRef = useRef(false);
  const commitTimerRef = useRef<number | null>(null);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  useEffect(() => {
    if (!isDraggingRef.current) {
      setDraft(value);
      draftRef.current = value;
    }
  }, [presetId, value]);

  const flushCommit = useCallback((next?: GlassEffectSettings) => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    const target = next ?? draftRef.current;
    onCommitRef.current(target);
  }, []);

  const finishDrag = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    window.removeEventListener('touchend', finishDrag);
    flushCommit(draftRef.current);
  }, [flushCommit]);

  const startDrag = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (!isDraggingRef.current) {
      isDraggingRef.current = true;
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
      window.addEventListener('touchend', finishDrag);
    }
  }, [finishDrag]);

  useEffect(() => {
    return () => {
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchend', finishDrag);
      if (isDraggingRef.current || commitTimerRef.current !== null) {
        isDraggingRef.current = false;
        if (commitTimerRef.current !== null) {
          window.clearTimeout(commitTimerRef.current);
          commitTimerRef.current = null;
        }
        onCommitRef.current(draftRef.current);
      }
    };
  }, [finishDrag]);

  const handleSliderChange = (patch: Partial<GlassEffectSettings>) => {
    const next: GlassEffectSettings = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);

    if (!isDraggingRef.current) {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
      }
      commitTimerRef.current = window.setTimeout(() => {
        commitTimerRef.current = null;
        onCommitRef.current(draftRef.current);
      }, 90);
    }
  };

  const handleReset = () => {
    isDraggingRef.current = false;
    const next = { ...defaultValue };
    draftRef.current = next;
    setDraft(next);
    flushCommit(next);
  };

  const handleBack = () => {
    if (isDraggingRef.current || commitTimerRef.current !== null) {
      isDraggingRef.current = false;
      flushCommit(draftRef.current);
    }
    onBack();
  };

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const surfaceAlpha = Math.min(0.9, Math.max(0.15, 1 - draft.transparency / 100));
  const cardBg =
    presetId === 'glass'
      ? isDark
        ? `rgba(20, 28, 56, ${surfaceAlpha.toFixed(2)})`
        : `rgba(255, 255, 255, ${surfaceAlpha.toFixed(2)})`
      : isDark
        ? `rgba(38, 44, 54, ${surfaceAlpha.toFixed(2)})`
        : `rgba(248, 250, 252, ${surfaceAlpha.toFixed(2)})`;
  const previewBackdrop =
    draft.blur > 0
      ? `blur(${draft.blur}px) saturate(${presetId === 'glass' ? 145 : 110}%)`
      : 'none';
  const stageBg =
    presetId === 'glass'
      ? isDark
        ? 'linear-gradient(135deg, #0b1224 0%, #1e1b4b 48%, #311042 100%)'
        : 'linear-gradient(135deg, #c7d2fe 0%, #e9d5ff 50%, #fbcfe8 100%)'
      : isDark
        ? 'linear-gradient(145deg, #12151b 0%, #1e293b 52%, #141820 100%)'
        : 'linear-gradient(145deg, #e2e8f0 0%, #cbd5e1 52%, #e2e8f0 100%)';

  const title = presetId === 'glass' ? 'Стеклянный' : 'Матовое стекло';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="kadr-control inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Назад к стилям</span>
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="kadr-control inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Сбросить</span>
        </button>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Настройка: {title}</h3>
        <p className="kadr-muted-text mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
          Ползунки плавно меняют предпросмотр и применяются к экрану сразу после отпускания.
        </p>
      </div>

      {/* Lightweight isolated live preview */}
      <div
        className="relative overflow-hidden rounded-xl border p-4 sm:p-5"
        style={{
          background: stageBg,
          borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.35)',
          contain: 'layout paint',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 -left-6 h-24 w-24 rounded-full"
          style={{
            background:
              presetId === 'glass'
                ? 'rgba(99, 102, 241, 0.7)'
                : 'rgba(100, 116, 139, 0.55)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 -bottom-6 h-24 w-24 rounded-full"
          style={{
            background:
              presetId === 'glass'
                ? 'rgba(236, 72, 153, 0.65)'
                : 'rgba(56, 189, 248, 0.45)',
          }}
        />

        <div
          className="relative mx-auto flex max-w-sm flex-col gap-2 rounded-lg border p-3.5 shadow-sm"
          style={{
            backgroundColor: cardBg,
            backdropFilter: previewBackdrop,
            WebkitBackdropFilter: previewBackdrop,
            borderColor:
              presetId === 'glass'
                ? isDark
                  ? 'rgba(255,255,255,0.22)'
                  : 'rgba(255,255,255,0.78)'
                : isDark
                  ? 'rgba(148,163,184,0.28)'
                  : 'rgba(186,198,214,0.75)',
            color: isDark ? '#F8FAFC' : '#0F172A',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Карточка «{title}»</span>
            <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold opacity-80">
              {draft.transparency}% · {draft.blur}px
            </span>
          </div>
          <div className="h-2 w-3/4 rounded-full bg-current opacity-20" />
          <div className="h-2 w-1/2 rounded-full bg-current opacity-15" />
        </div>
      </div>

      {/* Sliders */}
      <div className="kadr-subsurface space-y-4 rounded-xl border p-4">
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Прозрачность</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {draft.transparency}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={85}
            step={1}
            value={draft.transparency}
            onPointerDown={startDrag}
            onTouchStart={startDrag}
            onPointerUp={finishDrag}
            onTouchEnd={finishDrag}
            onBlur={finishDrag}
            onChange={(e) =>
              handleSliderChange({ transparency: Number(e.target.value) })
            }
            aria-label="Сила прозрачности"
            className="h-6 w-full touch-none cursor-pointer accent-[#1D4ED8] dark:accent-blue-500"
          />
          <div className="kadr-muted-text flex justify-between text-[11px] text-[#64748B] dark:text-slate-400">
            <span>Плотнее (10%)</span>
            <span>Прозрачнее (85%)</span>
          </div>
        </label>

        <label className="kadr-divider block space-y-1.5 border-t pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Размытие (блюр)</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {draft.blur === 0 ? 'Выкл (0 px)' : `${draft.blur} px`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={28}
            step={1}
            value={draft.blur}
            onPointerDown={startDrag}
            onTouchStart={startDrag}
            onPointerUp={finishDrag}
            onTouchEnd={finishDrag}
            onBlur={finishDrag}
            onChange={(e) => handleSliderChange({ blur: Number(e.target.value) })}
            aria-label="Сила размытия"
            className="h-6 w-full touch-none cursor-pointer accent-[#1D4ED8] dark:accent-blue-500"
          />
          <div className="kadr-muted-text flex justify-between text-[11px] text-[#64748B] dark:text-slate-400">
            <span>Без нагрузки (0 px)</span>
            <span>Сильное (28 px)</span>
          </div>
        </label>
      </div>

      <button
        type="button"
        onClick={handleBack}
        className="kadr-btn-primary w-full rounded-lg bg-[#1D4ED8] py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
      >
        Применить и вернуться к стилям
      </button>
    </div>
  );
}

export function CustomizationModal({
  isOpen,
  customization,
  networks,
  onClose,
  onChangeCustomization,
  onReorderNetworks,
}: CustomizationModalProps) {
  const [tab, setTab] = useState<ModalTab>('styles');
  const [effectEditorPreset, setEffectEditorPreset] = useState<MaterialPresetId | null>(null);

  if (!isOpen) return null;

  const resolved = resolveActiveStylePreset(customization);
  const activeMeta = getStylePresetMeta(resolved.presetId);
  const calendarSeason = getCalendarSeason();
  const isNYNow = isNewYearPeriod();
  const isHalloweenNow = isHalloweenPeriod();

  const update = (patch: Partial<CustomizationSettings>) => {
    onChangeCustomization({ ...customization, ...patch });
  };

  const handleSelectStyle = (id: StylePresetId) => {
    // If an auto override is currently active and user picks a manual style, let them see it immediately
    const patch: Partial<CustomizationSettings> = { stylePreset: id };
    if (resolved.reason === 'season') patch.autoSeasonEnabled = false;
    if (resolved.reason === 'newyear') patch.autoNewYearEnabled = false;
    if (resolved.reason === 'halloween') patch.autoHalloweenEnabled = false;
    update(patch);
  };

  const handleOpenEffectEditor = (id: MaterialPresetId) => {
    handleSelectStyle(id);
    setEffectEditorPreset(id);
  };

  const handleCommitEffect = (id: MaterialPresetId, next: GlassEffectSettings) => {
    const key = id === 'matte' ? 'matteEffect' : 'glassEffect';
    update({ [key]: next });
  };

  const handleCloseModal = () => {
    setEffectEditorPreset(null);
    onClose();
  };

  const handleToggleBlockVisibility = (blockId: LayoutBlockId) => {
    if (blockId === 'content') return;
    const isHidden = customization.hiddenBlocks.includes(blockId);
    const hiddenBlocks = isHidden
      ? customization.hiddenBlocks.filter((b) => b !== blockId)
      : [...customization.hiddenBlocks, blockId];
    update({ hiddenBlocks });
  };

  const handleToggleTabVisibility = (tabId: HubTab) => {
    const isHidden = customization.hiddenTabs.includes(tabId);
    if (!isHidden && customization.tabOrder.length - customization.hiddenTabs.length <= 1) {
      return; // Keep at least one visible tab
    }
    const hiddenTabs = isHidden
      ? customization.hiddenTabs.filter((t) => t !== tabId)
      : [...customization.hiddenTabs, tabId];
    update({ hiddenTabs });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 pt-3 pb-20 sm:px-4 sm:pt-4 sm:pb-20 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customization-modal-title"
      onClick={handleCloseModal}
    >
      <div
        className="kadr-modal flex max-h-[calc(100dvh-6rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kadr-divider flex items-center justify-between border-b px-4 py-4 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Palette className="kadr-accent-text h-5 w-5" />
            <div>
              <h2
                id="customization-modal-title"
                className="text-base font-semibold"
              >
                Кастомизация и стили
              </h2>
              <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                Сейчас активен: <span className="font-semibold">{activeMeta.label}</span>
                {resolved.reason === 'newyear' && ' (авто: Новый год)'}
                {resolved.reason === 'halloween' && ' (авто: Хэллоуин)'}
                {resolved.reason === 'season' && ' (авто по сезону)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-black/5 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="kadr-modal-band grid grid-cols-3 gap-1 border-b px-4 py-2 sm:flex sm:px-5">
          {(
            [
              { id: 'styles', label: 'Стили', icon: Sparkles },
              { id: 'colors_auto', label: 'Цвета и авто', icon: CalendarDays },
              { id: 'layout', label: 'Расположение', icon: LayoutTemplate },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setEffectEditorPreset(null);
                }}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-md px-2.5 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-0 sm:text-xs ${
                  active
                    ? 'kadr-btn-primary bg-[#1D4ED8] text-white'
                    : 'text-[#475569] hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {tab === 'styles' && effectEditorPreset && (
            <MaterialEffectEditor
              presetId={effectEditorPreset}
              value={
                effectEditorPreset === 'matte'
                  ? (customization.matteEffect ?? DEFAULT_MATTE_EFFECT)
                  : (customization.glassEffect ?? DEFAULT_GLASS_EFFECT)
              }
              defaultValue={
                effectEditorPreset === 'matte' ? DEFAULT_MATTE_EFFECT : DEFAULT_GLASS_EFFECT
              }
              onCommit={(next) => handleCommitEffect(effectEditorPreset, next)}
              onBack={() => setEffectEditorPreset(null)}
            />
          )}

          {tab === 'styles' && !effectEditorPreset && (
            <div className="space-y-5">
              {CATEGORY_TITLES.map((cat) => {
                const items = STYLE_PRESETS.filter((p) => p.category === cat.id);
                return (
                  <div key={cat.id}>
                    <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                      {cat.label}
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                      {items.map((preset) => {
                        const isSelected = resolved.presetId === preset.id;
                        const isConfigurableMaterial =
                          preset.id === 'glass' || preset.id === 'matte';
                        const materialEffect =
                          preset.id === 'glass'
                            ? (customization.glassEffect ?? DEFAULT_GLASS_EFFECT)
                            : preset.id === 'matte'
                              ? (customization.matteEffect ?? DEFAULT_MATTE_EFFECT)
                              : null;
                        const livePreviewCard =
                          preset.id === 'glass' && materialEffect
                            ? `rgba(255, 255, 255, ${Math.max(0.15, Math.min(0.9, 1 - materialEffect.transparency / 100)).toFixed(2)})`
                            : preset.id === 'matte' && materialEffect
                              ? `rgba(248, 250, 252, ${Math.max(0.15, Math.min(0.9, 1 - materialEffect.transparency / 100)).toFixed(2)})`
                              : preset.previewCard;

                        if (isConfigurableMaterial && materialEffect) {
                          const matId = preset.id as MaterialPresetId;
                          return (
                            <div
                              key={preset.id}
                              className={`kadr-subsurface flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                                isSelected
                                  ? 'kadr-selected ring-2 ring-[#1D4ED8]/25'
                                  : 'hover:opacity-95'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectStyle(preset.id)}
                                className="flex flex-1 flex-col text-left"
                              >
                                <div
                                  className="flex h-16 w-full items-end justify-between p-2"
                                  style={{ background: preset.previewBg }}
                                >
                                  <div
                                    className="flex h-8 w-20 flex-col justify-center gap-1 rounded border px-1.5"
                                    style={{
                                      background: livePreviewCard,
                                      borderColor: preset.previewBorder,
                                      backdropFilter:
                                        materialEffect.blur > 0
                                          ? `blur(${Math.min(10, materialEffect.blur)}px)`
                                          : 'none',
                                    }}
                                  >
                                    <span
                                      className="block h-1.5 w-10 rounded-full"
                                      style={{ background: preset.previewText, opacity: 0.75 }}
                                    />
                                    <span
                                      className="block h-1.5 w-6 rounded-full"
                                      style={{ background: preset.previewAccent }}
                                    />
                                  </div>
                                  <span
                                    className="h-4 w-4 rounded-full border border-white/60 shadow-xs"
                                    style={{ background: preset.previewAccent }}
                                  />
                                </div>
                                <div className="flex flex-1 flex-col p-2.5">
                                  <span className="text-xs font-semibold">
                                    {preset.label}
                                  </span>
                                  <span className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                                    {preset.description}
                                  </span>
                                </div>
                              </button>
                              <div className="px-2.5 pb-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEffectEditor(matId)}
                                  aria-label={`Настроить стиль ${preset.label}`}
                                  className="kadr-control inline-flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                                    <span>Настроить</span>
                                  </span>
                                  <span className="kadr-muted-text font-mono text-[10px] tabular-nums">
                                    {materialEffect.transparency}% · {materialEffect.blur}px
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectStyle(preset.id)}
                            className={`kadr-subsurface flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                              isSelected
                                ? 'kadr-selected ring-2 ring-[#1D4ED8]/25'
                                : 'hover:opacity-95'
                            }`}
                          >
                            <div
                              className="flex h-16 items-end justify-between p-2"
                              style={{ background: preset.previewBg }}
                            >
                              <div
                                className="flex h-8 w-20 flex-col justify-center gap-1 rounded border px-1.5"
                                style={{
                                  background: livePreviewCard,
                                  borderColor: preset.previewBorder,
                                }}
                              >
                                <span
                                  className="block h-1.5 w-10 rounded-full"
                                  style={{ background: preset.previewText, opacity: 0.75 }}
                                />
                                <span
                                  className="block h-1.5 w-6 rounded-full"
                                  style={{ background: preset.previewAccent }}
                                />
                              </div>
                              <span
                                className="h-4 w-4 rounded-full border border-white/60 shadow-xs"
                                style={{ background: preset.previewAccent }}
                              />
                            </div>
                            <div className="flex flex-1 flex-col p-2.5">
                              <span className="text-xs font-semibold">
                                {preset.label}
                              </span>
                              <span className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                                {preset.description}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'colors_auto' && (
            <div className="space-y-6">
              {/* Accent colors */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                    Цвет акцента (кнопки и активные вкладки)
                  </span>
                  {customization.accentColor && (
                    <button
                      type="button"
                      onClick={() => update({ accentColor: null })}
                      className="text-[11px] font-medium text-[#64748B] hover:underline dark:text-slate-400"
                    >
                      Цвет стиля по умолчанию
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  <button
                    type="button"
                    onClick={() => update({ accentColor: null })}
                    className={`flex h-11 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors ${
                      customization.accentColor === null
                        ? 'kadr-selected kadr-row-selected'
                        : 'kadr-control'
                    }`}
                  >
                    Авто
                  </button>
                  {ACCENT_COLORS.map((color) => {
                    const active = customization.accentColor === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => update({ accentColor: color.id as AccentColorId })}
                        className={`flex h-11 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          active
                            ? 'kadr-selected kadr-row-selected'
                            : 'kadr-control'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="truncate">
                          {color.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Automatic Season & Holiday Switching */}
              <div className="kadr-divider space-y-3 border-t pt-5">
                <div>
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                    Автоматическая смена по времени года и праздникам
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
                    Сейчас по календарю: <span className="font-semibold">{SEASON_RU[calendarSeason]}</span>
                    {isNYNow && ' · Новогодний период'}
                    {isHalloweenNow && ' · Период Хэллоуина'}
                    . Можно включить или отключить любой пункт.
                  </p>
                </div>

                {(
                  [
                    {
                      key: 'autoSeasonEnabled' as const,
                      title: 'Времена года автоматически',
                      desc: 'Зима (дек–фев), Весна (мар–май), Лето (июн–авг), Осень (сен–ноя)',
                    },
                    {
                      key: 'autoNewYearEnabled' as const,
                      title: 'Новогодний стиль автоматически',
                      desc: 'Включается сам с 15 декабря по 15 января',
                    },
                    {
                      key: 'autoHalloweenEnabled' as const,
                      title: 'Хэллоуин стиль автоматически',
                      desc: 'Включается сам с 24 октября по 2 ноября',
                    },
                  ] as const
                ).map((item) => {
                  const checked = customization[item.key];
                  return (
                    <label
                      key={item.key}
                      className="kadr-subsurface flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">
                          {item.title}
                        </p>
                        <p className="kadr-muted-text mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        onClick={() => update({ [item.key]: !checked })}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                          checked ? 'kadr-btn-primary bg-[#1D4ED8]' : 'bg-[#CBD5E1] dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            checked ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'layout' && (
            <div className="space-y-6">
              {/* Page Blocks order & visibility */}
              <div>
                <h3 className="mb-1 text-xs font-semibold">
                  Порядок плашек на странице
                </h3>
                <p className="kadr-muted-text mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  Меняйте порядок блоков сверху вниз или скрывайте лишние.
                </p>
                <div className="space-y-1.5">
                  {customization.blockOrder.map((blockId, idx) => {
                    const meta = LAYOUT_BLOCK_LABELS[blockId];
                    const isHidden = customization.hiddenBlocks.includes(blockId);
                    const canHide = blockId !== 'content';
                    return (
                      <div
                        key={blockId}
                        className={`kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isHidden ? 'border-dashed opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">
                            {meta.label}
                          </p>
                          <p className="kadr-muted-text truncate text-[11px] text-[#64748B] dark:text-slate-400">
                            {meta.hint}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              update({ blockOrder: moveItem(customization.blockOrder, idx, idx - 1) })
                            }
                            aria-label={`Поднять «${meta.label}»`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customization.blockOrder.length - 1}
                            onClick={() =>
                              update({ blockOrder: moveItem(customization.blockOrder, idx, idx + 1) })
                            }
                            aria-label={`Опустить «${meta.label}»`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {canHide && (
                            <button
                              type="button"
                              onClick={() => handleToggleBlockVisibility(blockId)}
                              title={isHidden ? 'Показать плашку' : 'Скрыть плашку'}
                              aria-label={isHidden ? `Показать «${meta.label}»` : `Скрыть «${meta.label}»`}
                              className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border"
                            >
                              {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Navigation Tabs order & visibility */}
              <div className="kadr-divider border-t pt-5">
                <h3 className="mb-1 text-xs font-semibold">
                  Порядок вкладок разделов
                </h3>
                <p className="kadr-muted-text mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  Переставьте вкладки в шапке и на телефоне как удобно.
                </p>
                <div className="space-y-1.5">
                  {customization.tabOrder.map((tabId, idx) => {
                    const isHidden = customization.hiddenTabs.includes(tabId);
                    const label = TAB_LABELS[tabId];
                    return (
                      <div
                        key={tabId}
                        className={`kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isHidden ? 'border-dashed opacity-60' : ''
                        }`}
                      >
                        <span className="text-xs font-semibold">
                          {label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              update({ tabOrder: moveItem(customization.tabOrder, idx, idx - 1) })
                            }
                            aria-label={`Передвинуть вкладку «${label}» выше`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customization.tabOrder.length - 1}
                            onClick={() =>
                              update({ tabOrder: moveItem(customization.tabOrder, idx, idx + 1) })
                            }
                            aria-label={`Передвинуть вкладку «${label}» ниже`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTabVisibility(tabId)}
                            title={isHidden ? 'Показать вкладку' : 'Скрыть вкладку'}
                            aria-label={isHidden ? `Показать «${label}»` : `Скрыть «${label}»`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border"
                          >
                            {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Social networks order */}
              {networks.length > 1 && (
                <div className="kadr-divider border-t pt-5">
                  <h3 className="mb-1 text-xs font-semibold">
                    Порядок вкладок соцсетей
                  </h3>
                  <p className="kadr-muted-text mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                    Влияет на порядок вкладок, столбцов таблицы и бейджей на карточках.
                  </p>
                  <div className="space-y-1.5">
                    {networks.map((net, idx) => (
                      <div
                        key={net.id}
                        className="kadr-subsurface flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="kadr-badge-muted rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                            {net.shortLabel}
                          </span>
                          <span className="text-xs font-semibold">
                            {net.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderNetworks(moveItem(networks, idx, idx - 1))}
                            aria-label={`Поднять «${net.label}»`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === networks.length - 1}
                            onClick={() => onReorderNetworks(moveItem(networks, idx, idx + 1))}
                            aria-label={`Опустить «${net.label}»`}
                            className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="kadr-modal-band flex items-center justify-between gap-2.5 border-t px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={() => onChangeCustomization({ ...DEFAULT_CUSTOMIZATION })}
            className="kadr-control inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить всё
          </button>
          <button
            type="button"
            onClick={handleCloseModal}
            className="kadr-btn-primary h-9 rounded-md bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutTemplate,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AccentColorId,
  CustomBackgroundSettings,
  CustomizationSettings,
  GlassEffectSettings,
  LayoutBlockId,
  StylePresetId,
  WidgetSize,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_CUSTOM_BACKGROUND,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_GLASS_EFFECT,
  DEFAULT_MATTE_EFFECT,
  DEFAULT_WIDGETS,
  getCalendarSeason,
  getStylePresetMeta,
  isHalloweenPeriod,
  isNewYearPeriod,
  LAYOUT_BLOCK_LABELS,
  resolveActiveStylePreset,
  STYLE_PRESETS,
  WIDGET_META,
  WIDGET_SIZE_LABELS,
} from '../types/customization';
import type { HubTab, SocialNetwork } from '../types/video';
import { TAB_LABELS } from '../types/video';
import { buildPhotoPalette, processCustomBackgroundPhoto } from '../utils/photoTheme';

interface CustomizationModalProps {
  isOpen: boolean;
  customization: CustomizationSettings;
  customBgPhoto: string | null;
  networks: SocialNetwork[];
  onClose: () => void;
  onChangeCustomization: (next: CustomizationSettings) => void;
  onSaveCustomBgPhoto: (dataUrl: string | null) => boolean;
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

interface PhotoBackgroundEditorProps {
  photoUrl: string;
  value: CustomBackgroundSettings;
  onCommit: (next: CustomBackgroundSettings, resetAccent?: boolean) => void;
  onPickPhoto: () => void;
  onDeletePhoto: () => void;
  onBack: () => void;
}

function PhotoBackgroundEditor({
  photoUrl,
  value,
  onCommit,
  onPickPhoto,
  onDeletePhoto,
  onBack,
}: PhotoBackgroundEditorProps) {
  const palette = value.palette;
  const swatches = palette?.swatches ?? [];
  const activeAccent = palette?.accentHex ?? '#1D4ED8';
  const isDarkPhoto = palette ? palette.isDark : true;
  const scrimColor = isDarkPhoto
    ? `rgba(6, 10, 20, ${(value.scrimOpacity / 100).toFixed(2)})`
    : `rgba(248, 250, 252, ${(value.scrimOpacity / 100).toFixed(2)})`;

  const updatePhotoSetting = (patch: Partial<CustomBackgroundSettings>, resetAccent = false) => {
    const next: CustomBackgroundSettings = { ...value, ...patch };
    if (next.palette && (patch.cardTransparency !== undefined || patch.selectedSwatchIndex !== undefined)) {
      next.palette = buildPhotoPalette(
        next.palette.dominantHex,
        next.palette.swatches,
        next.palette.isDark,
        next.selectedSwatchIndex,
        next.cardTransparency,
      );
    }
    onCommit(next, resetAccent);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="kadr-control inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Назад к стилям</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPickPhoto}
            className="kadr-control inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Другое фото</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onDeletePhoto();
              onBack();
            }}
            className="kadr-control inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Удалить</span>
          </button>
        </div>
      </div>

      {/* Live preview card over the uploaded photo */}
      <div className="relative overflow-hidden rounded-xl border border-black/15 p-4 sm:p-5">
        <div
          className="absolute inset-0 scale-105 bg-cover bg-center"
          style={{
            backgroundImage: `url(${photoUrl})`,
            filter: value.photoBlur > 0 ? `blur(${value.photoBlur}px)` : undefined,
          }}
        />
        <div className="absolute inset-0" style={{ backgroundColor: scrimColor }} />
        <div
          className="relative mx-auto flex max-w-sm flex-col gap-2.5 rounded-lg border p-3.5 shadow-sm"
          style={{
            backgroundColor: palette?.surfaceRgba ?? 'rgba(15, 23, 42, 0.78)',
            borderColor: palette?.borderRgba ?? 'rgba(255, 255, 255, 0.25)',
            color: palette?.textHex ?? '#F8FAFC',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Предпросмотр темы по фото</span>
            <span
              className="rounded px-2 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: activeAccent,
                color: palette?.accentTextHex ?? '#FFFFFF',
              }}
            >
              Кнопка
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {swatches.map((hex) => (
              <span
                key={hex}
                className="h-3.5 w-3.5 rounded-full border border-white/50"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Auto palette toggle */}
      <label className="kadr-subsurface flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold">Подстраивать палитру под фото</p>
          <p className="kadr-muted-text mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
            Автоматически меняет оттенки карточек, текста и кнопок под цвета изображения
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value.adaptPalette}
          onClick={() => updatePhotoSetting({ adaptPalette: !value.adaptPalette })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            value.adaptPalette ? 'kadr-btn-primary bg-[#1D4ED8]' : 'bg-[#CBD5E1] dark:bg-slate-700'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              value.adaptPalette ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </label>

      {/* Extracted swatches selector */}
      {value.adaptPalette && swatches.length > 0 && (
        <div className="kadr-subsurface space-y-2 rounded-xl border p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Оттенок акцента из фото</span>
            <span className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
              {isDarkPhoto ? 'Тёмная база' : 'Светлая база'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {swatches.map((hex, index) => {
              const selected = value.selectedSwatchIndex === index;
              return (
                <button
                  key={`${hex}-${index}`}
                  type="button"
                  onClick={() => updatePhotoSetting({ selectedSwatchIndex: index }, true)}
                  aria-label={`Выбрать цвет ${hex} из фото`}
                  className={`inline-flex h-9 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    selected ? 'kadr-selected kadr-row-selected' : 'kadr-control'
                  }`}
                >
                  <span
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-white/50"
                    style={{ backgroundColor: hex }}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white drop-shadow" />}
                  </span>
                  <span className="font-mono text-[11px] uppercase">{hex}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Photo & Surface sliders */}
      <div className="kadr-subsurface space-y-4 rounded-xl border p-4">
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Размытие фото</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {value.photoBlur === 0 ? 'Выкл (0 px)' : `${value.photoBlur} px`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={16}
            step={1}
            value={value.photoBlur}
            onChange={(e) => updatePhotoSetting({ photoBlur: Number(e.target.value) })}
            className="h-6 w-full cursor-pointer accent-[#1D4ED8] dark:accent-blue-500"
          />
        </label>

        <label className="kadr-divider block space-y-1.5 border-t pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Подложка контраста фона</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {value.scrimOpacity}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={65}
            step={1}
            value={value.scrimOpacity}
            onChange={(e) => updatePhotoSetting({ scrimOpacity: Number(e.target.value) })}
            className="h-6 w-full cursor-pointer accent-[#1D4ED8] dark:accent-blue-500"
          />
        </label>

        <label className="kadr-divider block space-y-1.5 border-t pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Прозрачность карточек</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {value.cardTransparency}%
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={75}
            step={1}
            value={value.cardTransparency}
            onChange={(e) => updatePhotoSetting({ cardTransparency: Number(e.target.value) })}
            className="h-6 w-full cursor-pointer accent-[#1D4ED8] dark:accent-blue-500"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={onBack}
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
  customBgPhoto,
  networks,
  onClose,
  onChangeCustomization,
  onSaveCustomBgPhoto,
  onReorderNetworks,
}: CustomizationModalProps) {
  const [tab, setTab] = useState<ModalTab>('styles');
  const [effectEditorPreset, setEffectEditorPreset] = useState<MaterialPresetId | null>(null);
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resolved = resolveActiveStylePreset(customization);
  const activeMeta = getStylePresetMeta(resolved.presetId);
  const customBg = customization.customBackground ?? DEFAULT_CUSTOM_BACKGROUND;
  const hasPhoto = Boolean(customBg.hasPhoto && customBgPhoto);
  const isPhotoActive = Boolean(customBg.enabled && hasPhoto);
  const calendarSeason = getCalendarSeason();
  const isNYNow = isNewYearPeriod();
  const isHalloweenNow = isHalloweenPeriod();

  const update = (patch: Partial<CustomizationSettings>) => {
    onChangeCustomization({ ...customization, ...patch });
  };

  const handleSelectStyle = (id: StylePresetId) => {
    // If an auto override is currently active and user picks a manual style, let them see it immediately
    const patch: Partial<CustomizationSettings> = {
      stylePreset: id,
      customBackground: { ...customBg, enabled: false },
    };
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

  const handlePickPhotoClick = () => {
    setPhotoError(null);
    fileInputRef.current?.click();
  };

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setIsProcessingPhoto(true);
    try {
      const { dataUrl, palette } = await processCustomBackgroundPhoto(
        file,
        customBg.cardTransparency,
      );
      const saved = onSaveCustomBgPhoto(dataUrl);
      if (!saved) {
        setPhotoError('Не удалось сохранить изображение в памяти браузера.');
        return;
      }
      update({
        accentColor: null,
        customBackground: {
          ...customBg,
          enabled: true,
          hasPhoto: true,
          adaptPalette: true,
          selectedSwatchIndex: 0,
          palette,
        },
      });
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Не удалось обработать выбранное изображение.',
      );
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleActivateSavedPhoto = () => {
    if (!hasPhoto) {
      handlePickPhotoClick();
      return;
    }
    update({
      customBackground: {
        ...customBg,
        enabled: true,
      },
    });
  };

  const handleRemovePhoto = () => {
    onSaveCustomBgPhoto(null);
    setIsPhotoEditorOpen(false);
    update({
      customBackground: {
        ...DEFAULT_CUSTOM_BACKGROUND,
      },
    });
  };

  const handleCloseModal = () => {
    setEffectEditorPreset(null);
    setIsPhotoEditorOpen(false);
    setPhotoError(null);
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
                Сейчас активен:{' '}
                <span className="font-semibold">
                  {isPhotoActive ? 'Своё фото' : activeMeta.label}
                </span>
                {isPhotoActive && customBg.adaptPalette && ' (палитра по фото)'}
                {!isPhotoActive && resolved.reason === 'newyear' && ' (авто: Новый год)'}
                {!isPhotoActive && resolved.reason === 'halloween' && ' (авто: Хэллоуин)'}
                {!isPhotoActive && resolved.reason === 'season' && ' (авто по сезону)'}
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

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileChange}
          className="hidden"
        />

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
                  setIsPhotoEditorOpen(false);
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
          {tab === 'styles' && isPhotoEditorOpen && hasPhoto && customBgPhoto && (
            <PhotoBackgroundEditor
              photoUrl={customBgPhoto}
              value={customBg}
              onCommit={(next, resetAccent) =>
                update({
                  ...(resetAccent ? { accentColor: null } : {}),
                  customBackground: { ...next, enabled: true, hasPhoto: true },
                })
              }
              onPickPhoto={handlePickPhotoClick}
              onDeletePhoto={handleRemovePhoto}
              onBack={() => setIsPhotoEditorOpen(false)}
            />
          )}

          {tab === 'styles' && !isPhotoEditorOpen && effectEditorPreset && (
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

          {tab === 'styles' && !isPhotoEditorOpen && !effectEditorPreset && (
            <div className="space-y-5">
              {/* Custom photo background + adaptive palette */}
              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                  Свой фон по фотографии
                </h3>
                <div
                  className={`kadr-subsurface rounded-xl border p-3.5 transition-colors ${
                    isPhotoActive ? 'kadr-selected ring-2 ring-[#1D4ED8]/25' : ''
                  }`}
                >
                  {!hasPhoto || !customBgPhoto ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="kadr-control flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
                          <ImagePlus className="kadr-accent-text h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">Загрузить свою фотографию</p>
                          <p className="kadr-muted-text mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
                            Цвета карточек, кнопок и интерфейса автоматически подстроятся под оттенки фото.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isProcessingPhoto}
                        onClick={handlePickPhotoClick}
                        className="kadr-btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isProcessingPhoto ? 'Обработка...' : 'Выбрать фото'}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                          type="button"
                          onClick={handleActivateSavedPhoto}
                          className="relative h-16 w-full shrink-0 overflow-hidden rounded-lg border border-black/15 text-left sm:w-28"
                        >
                          <img
                            src={customBgPhoto}
                            alt="Загруженный фон"
                            className="h-full w-full object-cover"
                          />
                          {isPhotoActive && (
                            <span className="absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Активен
                            </span>
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold">Фотография фона</p>
                            {customBg.palette && (
                              <div className="flex items-center gap-1">
                                {customBg.palette.swatches.map((hex) => (
                                  <span
                                    key={hex}
                                    title={hex}
                                    className="h-3.5 w-3.5 rounded-full border border-white/50 shadow-2xs"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="kadr-muted-text text-[11px] text-[#64748B] dark:text-slate-400">
                            {customBg.adaptPalette
                              ? 'Адаптивная палитра подстроена под оттенки фото'
                              : 'Используются цвета выбранного стиля'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {!isPhotoActive && (
                              <button
                                type="button"
                                onClick={handleActivateSavedPhoto}
                                className="kadr-btn-primary inline-flex h-7 items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 text-[11px] font-semibold text-white"
                              >
                                Применить фото
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                handleActivateSavedPhoto();
                                setIsPhotoEditorOpen(true);
                              }}
                              className="kadr-control inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium"
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                              <span>Настроить и цвета</span>
                            </button>
                            <button
                              type="button"
                              disabled={isProcessingPhoto}
                              onClick={handlePickPhotoClick}
                              className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium"
                            >
                              <Upload className="h-3 w-3" />
                              <span>{isProcessingPhoto ? '...' : 'Заменить'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleRemovePhoto}
                              aria-label="Удалить фоновую фотографию"
                              className="kadr-control inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {photoError && (
                    <p className="mt-2 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {photoError}
                    </p>
                  )}
                </div>
              </div>

              {CATEGORY_TITLES.map((cat) => {
                const items = STYLE_PRESETS.filter((p) => p.category === cat.id);
                return (
                  <div key={cat.id}>
                    <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                      {cat.label}
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                      {items.map((preset) => {
                        const isSelected = !isPhotoActive && resolved.presetId === preset.id;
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

              {/* Widgets size, order & visibility */}
              <div className="kadr-divider border-t pt-5">
                <h3 className="mb-1 text-xs font-semibold">
                  Виджеты видео и групп
                </h3>
                <p className="kadr-muted-text mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  Выбирайте размер карточек (S — малый, M — средний, L — большой), порядок и видимость.
                </p>
                <div className="space-y-1.5">
                  {(customization.widgets?.length ? customization.widgets : DEFAULT_WIDGETS).map((widget, idx, list) => {
                    const meta = WIDGET_META[widget.kind];
                    return (
                      <div
                        key={widget.id}
                        className={`kadr-subsurface flex flex-col gap-2 rounded-lg border px-3 py-2 sm:flex-row sm:items-center sm:justify-between ${
                          !widget.visible ? 'border-dashed opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">{meta.label}</p>
                          <p className="kadr-muted-text truncate text-[11px] text-[#64748B] dark:text-slate-400">
                            {meta.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-between gap-1.5 sm:justify-end">
                          <div
                            className="kadr-control inline-flex items-center rounded-md border p-0.5"
                            role="group"
                            aria-label={`Размер виджета «${meta.label}»`}
                          >
                            {(['sm', 'md', 'lg'] as WidgetSize[]).map((sz) => {
                              const active = widget.size === sz;
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() =>
                                    update({
                                      widgets: list.map((item) =>
                                        item.id === widget.id ? { ...item, size: sz } : item,
                                      ),
                                    })
                                  }
                                  title={WIDGET_SIZE_LABELS[sz].label}
                                  aria-label={`${meta.label}: ${WIDGET_SIZE_LABELS[sz].label}`}
                                  aria-pressed={active}
                                  className={`h-6 w-6 rounded text-[10px] font-bold transition-colors ${
                                    active
                                      ? 'kadr-btn-primary bg-[#1D4ED8] text-white'
                                      : 'text-[#64748B] hover:text-current dark:text-slate-400'
                                  }`}
                                >
                                  {WIDGET_SIZE_LABELS[sz].short}
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => update({ widgets: moveItem(list, idx, idx - 1) })}
                              aria-label={`Поднять виджет «${meta.label}»`}
                              className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === list.length - 1}
                              onClick={() => update({ widgets: moveItem(list, idx, idx + 1) })}
                              aria-label={`Опустить виджет «${meta.label}»`}
                              className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                update({
                                  widgets: list.map((item) =>
                                    item.id === widget.id
                                      ? { ...item, visible: !item.visible }
                                      : item,
                                  ),
                                })
                              }
                              title={widget.visible ? 'Скрыть виджет' : 'Показать виджет'}
                              aria-label={
                                widget.visible
                                  ? `Скрыть виджет «${meta.label}»`
                                  : `Показать виджет «${meta.label}»`
                              }
                              className="kadr-control inline-flex h-7 w-7 items-center justify-center rounded border"
                            >
                              {widget.visible ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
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
            onClick={() => {
              onSaveCustomBgPhoto(null);
              setIsPhotoEditorOpen(false);
              onChangeCustomization({ ...DEFAULT_CUSTOMIZATION });
            }}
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

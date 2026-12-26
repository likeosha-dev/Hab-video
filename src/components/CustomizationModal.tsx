import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Eye,
  EyeOff,
  LayoutTemplate,
  Palette,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AccentColorId,
  CustomizationSettings,
  LayoutBlockId,
  StylePresetId,
} from '../types/customization';
import {
  ACCENT_COLORS,
  DEFAULT_CUSTOMIZATION,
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

export function CustomizationModal({
  isOpen,
  customization,
  networks,
  onClose,
  onChangeCustomization,
  onReorderNetworks,
}: CustomizationModalProps) {
  const [tab, setTab] = useState<ModalTab>('styles');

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customization-modal-title"
      onClick={onClose}
    >
      <div
        className="kadr-card flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Palette className="kadr-accent-text h-5 w-5" />
            <div>
              <h2
                id="customization-modal-title"
                className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Кастомизация и стили
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Сейчас активен: <span className="font-semibold">{activeMeta.label}</span>
                {resolved.reason === 'newyear' && ' (авто: Новый год)'}
                {resolved.reason === 'halloween' && ' (авто: Хэллоуин)'}
                {resolved.reason === 'season' && ' (авто по сезону)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="flex gap-1 border-b border-[#E4E7EC] bg-[#F8FAFC] px-5 py-2 dark:border-slate-800 dark:bg-slate-950/60">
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
                onClick={() => setTab(item.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'kadr-btn-primary bg-[#1D4ED8] text-white'
                    : 'text-[#475569] hover:bg-[#E2E8F0]/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {tab === 'styles' && (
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
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectStyle(preset.id)}
                            className={`flex flex-col overflow-hidden rounded-lg border text-left transition-all ${
                              isSelected
                                ? 'kadr-selected border-[#1D4ED8] ring-2 ring-[#1D4ED8]/25'
                                : 'border-[#E4E7EC] hover:border-[#94A3B8] dark:border-slate-700 dark:hover:border-slate-500'
                            }`}
                          >
                            <div
                              className="flex h-16 items-end justify-between p-2"
                              style={{ background: preset.previewBg }}
                            >
                              <div
                                className="flex h-8 w-20 flex-col justify-center gap-1 rounded border px-1.5"
                                style={{
                                  background: preset.previewCard,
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
                            <div className="flex flex-1 flex-col bg-white p-2.5 dark:bg-slate-900">
                              <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                                {preset.label}
                              </span>
                              <span className="mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-slate-400">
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
                        ? 'kadr-selected border-[#1D4ED8] bg-[#EFF6FF] text-[#0F172A] dark:bg-slate-800 dark:text-white'
                        : 'border-[#E4E7EC] bg-white text-[#475569] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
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
                            ? 'border-[#0F172A] bg-[#F8FAFC] ring-2 ring-[#0F172A]/15 dark:border-white dark:bg-slate-800'
                            : 'border-[#E4E7EC] bg-white hover:border-[#94A3B8] dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="truncate text-[#0F172A] dark:text-slate-200">
                          {color.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Automatic Season & Holiday Switching */}
              <div className="space-y-3 border-t border-[#E4E7EC] pt-5 dark:border-slate-800">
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
                      className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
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
                <h3 className="mb-1 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                  Порядок плашек на странице
                </h3>
                <p className="mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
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
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isHidden
                            ? 'border-dashed border-[#CBD5E1] opacity-60 dark:border-slate-700'
                            : 'border-[#E4E7EC] bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-950/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                            {meta.label}
                          </p>
                          <p className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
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
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {canHide && (
                            <button
                              type="button"
                              onClick={() => handleToggleBlockVisibility(blockId)}
                              title={isHidden ? 'Показать плашку' : 'Скрыть плашку'}
                              aria-label={isHidden ? `Показать «${meta.label}»` : `Скрыть «${meta.label}»`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
              <div className="border-t border-[#E4E7EC] pt-5 dark:border-slate-800">
                <h3 className="mb-1 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                  Порядок вкладок разделов
                </h3>
                <p className="mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                  Переставьте вкладки в шапке и на телефоне как удобно.
                </p>
                <div className="space-y-1.5">
                  {customization.tabOrder.map((tabId, idx) => {
                    const isHidden = customization.hiddenTabs.includes(tabId);
                    const label = TAB_LABELS[tabId];
                    return (
                      <div
                        key={tabId}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isHidden
                            ? 'border-dashed border-[#CBD5E1] opacity-60 dark:border-slate-700'
                            : 'border-[#E4E7EC] bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-950/60'
                        }`}
                      >
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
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
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTabVisibility(tabId)}
                            title={isHidden ? 'Показать вкладку' : 'Скрыть вкладку'}
                            aria-label={isHidden ? `Показать «${label}»` : `Скрыть «${label}»`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
                <div className="border-t border-[#E4E7EC] pt-5 dark:border-slate-800">
                  <h3 className="mb-1 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                    Порядок вкладок соцсетей
                  </h3>
                  <p className="mb-2.5 text-[11px] text-[#64748B] dark:text-slate-400">
                    Влияет на порядок вкладок, столбцов таблицы и бейджей на карточках.
                  </p>
                  <div className="space-y-1.5">
                    {networks.map((net, idx) => (
                      <div
                        key={net.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#334155] dark:bg-slate-800 dark:text-slate-300">
                            {net.shortLabel}
                          </span>
                          <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                            {net.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderNetworks(moveItem(networks, idx, idx - 1))}
                            aria-label={`Поднять «${net.label}»`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === networks.length - 1}
                            onClick={() => onReorderNetworks(moveItem(networks, idx, idx + 1))}
                            aria-label={`Опустить «${net.label}»`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E4E7EC] bg-white text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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

        <div className="flex items-center justify-between gap-2.5 border-t border-[#E4E7EC] bg-[#F8FAFC] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => onChangeCustomization({ ...DEFAULT_CUSTOMIZATION })}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить всё
          </button>
          <button
            type="button"
            onClick={onClose}
            className="kadr-btn-primary h-9 rounded-md bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

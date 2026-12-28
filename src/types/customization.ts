import type { HubTab } from './video';
import whiteGoldMarbleImg from '../assets/images/white_gold_marble_1798364554455.jpg';

export const WHITE_GOLD_MARBLE_BG_URL = whiteGoldMarbleImg;

export type StylePresetId =
  | 'classic'
  | 'oled'
  | 'neon'
  | 'glass'
  | 'matte'
  | 'plaid'
  | 'marble'
  | 'titanium'
  | 'steel'
  | 'newyear'
  | 'halloween'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter';

export type AccentColorId =
  | 'blue'
  | 'violet'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'cyan'
  | 'indigo'
  | 'crimson';

export type LayoutBlockId = 'summary' | 'widgets' | 'network_tabs' | 'toolbar' | 'content';

export type WidgetSize = 'sm' | 'md' | 'lg';

export type WidgetKind =
  | 'video_overview'
  | 'publish_progress'
  | 'latest_video'
  | 'groups_overview'
  | 'active_group'
  | 'recent_activity';

export interface WidgetConfig {
  id: string;
  kind: WidgetKind;
  size: WidgetSize;
  visible: boolean;
}

export interface WidgetMeta {
  kind: WidgetKind;
  label: string;
  description: string;
  defaultSize: WidgetSize;
}

export const WIDGET_SIZE_LABELS: Record<WidgetSize, { short: string; label: string }> = {
  sm: { short: 'S', label: 'Малый' },
  md: { short: 'M', label: 'Средний' },
  lg: { short: 'L', label: 'Большой' },
};

export const WIDGET_META: Record<WidgetKind, WidgetMeta> = {
  video_overview: {
    kind: 'video_overview',
    label: 'Обзор видео',
    description: 'Количество роликов, статусы, длительность и общий объём',
    defaultSize: 'md',
  },
  groups_overview: {
    kind: 'groups_overview',
    label: 'Общие группы',
    description: 'Список групп, роли, статус ключа и входящие приглашения',
    defaultSize: 'md',
  },
  publish_progress: {
    kind: 'publish_progress',
    label: 'Прогресс по соцсетям',
    description: 'Охват публикаций по каждой подключённой площадке',
    defaultSize: 'lg',
  },
  latest_video: {
    kind: 'latest_video',
    label: 'Последнее видео',
    description: 'Обложка, детали и быстрый переход к свежему ролику',
    defaultSize: 'sm',
  },
  active_group: {
    kind: 'active_group',
    label: 'Текущее пространство',
    description: 'Активная группа, участники, права доступа или личный хаб',
    defaultSize: 'sm',
  },
  recent_activity: {
    kind: 'recent_activity',
    label: 'Недавние просмотры',
    description: 'Последние открытые ролики и архив выложенных видео',
    defaultSize: 'md',
  },
};

export const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'video_overview', kind: 'video_overview', size: 'md', visible: true },
  { id: 'groups_overview', kind: 'groups_overview', size: 'md', visible: true },
  { id: 'publish_progress', kind: 'publish_progress', size: 'lg', visible: true },
  { id: 'latest_video', kind: 'latest_video', size: 'sm', visible: true },
  { id: 'active_group', kind: 'active_group', size: 'sm', visible: true },
  { id: 'recent_activity', kind: 'recent_activity', size: 'md', visible: true },
];

export type StyleCategory = 'base' | 'material' | 'seasonal';

export interface StylePresetMeta {
  id: StylePresetId;
  label: string;
  description: string;
  category: StyleCategory;
  forcesDark?: boolean;
  forcesLight?: boolean;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
  previewText: string;
  previewBorder: string;
}

export const STYLE_PRESETS: StylePresetMeta[] = [
  {
    id: 'classic',
    label: 'Классический',
    description: 'Чистый интерфейс со светлой или тёмной темой',
    category: 'base',
    previewBg: '#F6F7F9',
    previewCard: '#FFFFFF',
    previewAccent: '#1D4ED8',
    previewText: '#0F172A',
    previewBorder: '#E4E7EC',
  },
  {
    id: 'oled',
    label: 'OLED Чёрный',
    description: 'Абсолютный чёрный фон для экономии батареи и контраста',
    category: 'base',
    forcesDark: true,
    previewBg: '#000000',
    previewCard: '#0A0A0A',
    previewAccent: '#3B82F6',
    previewText: '#F8FAFC',
    previewBorder: '#262626',
  },
  {
    id: 'neon',
    label: 'Неон',
    description: 'Глубокая ночь со светящимися неоновыми акцентами',
    category: 'base',
    forcesDark: true,
    previewBg: 'linear-gradient(135deg, #070314 0%, #0D0B28 100%)',
    previewCard: 'rgba(18, 12, 46, 0.92)',
    previewAccent: '#00F5FF',
    previewText: '#F5F3FF',
    previewBorder: '#FF2ED1',
  },
  {
    id: 'glass',
    label: 'Стеклянный',
    description: 'Прозрачное глянцевое стекло с бликами на ярком градиенте',
    category: 'material',
    previewBg: 'linear-gradient(135deg, #A5B4FC 0%, #E0E7FF 45%, #F9A8D4 100%)',
    previewCard: 'rgba(255, 255, 255, 0.44)',
    previewAccent: '#4F46E5',
    previewText: '#1E1B4B',
    previewBorder: 'rgba(255, 255, 255, 0.88)',
  },
  {
    id: 'matte',
    label: 'Матовое стекло',
    description: 'Сатинированное матовое стекло с мягким рассеиванием и глубоким размытием',
    category: 'material',
    previewBg:
      'radial-gradient(circle at 20% 20%, #94A3B855, transparent 60%), linear-gradient(145deg, #E2E8F0 0%, #CBD5E1 100%)',
    previewCard: 'rgba(248, 250, 252, 0.68)',
    previewAccent: '#475569',
    previewText: '#0F172A',
    previewBorder: 'rgba(186, 198, 214, 0.85)',
  },
  {
    id: 'plaid',
    label: 'Плед',
    description: 'Уютная клетчатая ткань в тёплых домашних тонах',
    category: 'material',
    forcesLight: true,
    previewBg:
      'repeating-linear-gradient(90deg, #9B2C2C22 0 12px, transparent 12px 24px), repeating-linear-gradient(0deg, #27674922 0 12px, transparent 12px 24px), #F5ECE1',
    previewCard: '#FFFBF5',
    previewAccent: '#9B2C2C',
    previewText: '#3B1F1B',
    previewBorder: '#D8C2AE',
  },
  {
    id: 'marble',
    label: 'Белый мрамор',
    description: 'Белоснежный мрамор с обильными золотыми и серыми прожилками',
    category: 'material',
    forcesLight: true,
    previewBg: `#FAF9F7 url("${whiteGoldMarbleImg}") center / cover no-repeat`,
    previewCard: 'rgba(255, 255, 255, 0.9)',
    previewAccent: '#B87D08',
    previewText: '#18181B',
    previewBorder: 'rgba(212, 152, 24, 0.5)',
  },
  {
    id: 'titanium',
    label: 'Титан',
    description: 'Сдержанный металлический отлив авиационного титана',
    category: 'material',
    forcesDark: true,
    previewBg: 'linear-gradient(145deg, #1F2227 0%, #2C3038 50%, #191B20 100%)',
    previewCard: '#2B2F36',
    previewAccent: '#B5C0CF',
    previewText: '#EEF2F6',
    previewBorder: '#474E59',
  },
  {
    id: 'steel',
    label: 'Сталь',
    description: 'Холодная шлифованная сталь с чёткими гранями',
    category: 'material',
    previewBg: 'linear-gradient(145deg, #DDE3EA 0%, #C5CFD9 50%, #DCE2E9 100%)',
    previewCard: '#EEF2F6',
    previewAccent: '#334E68',
    previewText: '#102A43',
    previewBorder: '#9FB3C8',
  },
  {
    id: 'newyear',
    label: 'Новогодний',
    description: 'Хвойная ночь, тёплое золото, гирлянды и лёгкий снег',
    category: 'seasonal',
    forcesDark: true,
    previewBg: 'linear-gradient(145deg, #07221B 0%, #0D352B 55%, #19132B 100%)',
    previewCard: 'rgba(13, 42, 34, 0.92)',
    previewAccent: '#F59E0B',
    previewText: '#FEFCE8',
    previewBorder: '#B91C1C',
  },
  {
    id: 'halloween',
    label: 'Хэллоуин',
    description: 'Тёмная слива, тыквенный оранжевый и мистический неон',
    category: 'seasonal',
    forcesDark: true,
    previewBg: 'linear-gradient(145deg, #160A24 0%, #24102E 55%, #1A0E12 100%)',
    previewCard: 'rgba(34, 16, 44, 0.94)',
    previewAccent: '#F97316',
    previewText: '#FFF7ED',
    previewBorder: '#7E22CE',
  },
  {
    id: 'spring',
    label: 'Весна',
    description: 'Свежий цвет сакуры и мягкое весеннее небо',
    category: 'seasonal',
    forcesLight: true,
    previewBg: 'linear-gradient(135deg, #FDF2F8 0%, #ECFDF5 100%)',
    previewCard: 'rgba(255, 255, 255, 0.92)',
    previewAccent: '#DB2777',
    previewText: '#1F2937',
    previewBorder: '#FBCFE8',
  },
  {
    id: 'summer',
    label: 'Лето',
    description: 'Лазурный бриз, тёплый песок и солнечный свет',
    category: 'seasonal',
    forcesLight: true,
    previewBg: 'linear-gradient(135deg, #E0F2FE 0%, #FEF9C3 100%)',
    previewCard: 'rgba(255, 255, 255, 0.94)',
    previewAccent: '#0284C7',
    previewText: '#0C4A6E',
    previewBorder: '#BAE6FD',
  },
  {
    id: 'autumn',
    label: 'Осень',
    description: 'Янтарные листья, корица и уютный тёплый крем',
    category: 'seasonal',
    forcesLight: true,
    previewBg: 'linear-gradient(135deg, #FEF3C7 0%, #FFEDD5 60%, #FDE68A 100%)',
    previewCard: '#FFFBF5',
    previewAccent: '#C2410C',
    previewText: '#431407',
    previewBorder: '#FDBA74',
  },
  {
    id: 'winter',
    label: 'Зима',
    description: 'Морозная лазурь, чистый снег и хрустальный лёд',
    category: 'seasonal',
    forcesLight: true,
    previewBg: 'linear-gradient(135deg, #F0F9FF 0%, #E2E8F0 100%)',
    previewCard: 'rgba(255, 255, 255, 0.92)',
    previewAccent: '#0369A1',
    previewText: '#0F172A',
    previewBorder: '#CBD5E1',
  },
];

export interface AccentColorMeta {
  id: AccentColorId;
  label: string;
  hex: string;
  hoverHex: string;
  softHex: string;
}

export const ACCENT_COLORS: AccentColorMeta[] = [
  { id: 'blue', label: 'Синий', hex: '#1D4ED8', hoverHex: '#1E40AF', softHex: '#EFF6FF' },
  { id: 'violet', label: 'Фиолетовый', hex: '#7C3AED', hoverHex: '#6D28D9', softHex: '#F5F3FF' },
  { id: 'emerald', label: 'Изумрудный', hex: '#059669', hoverHex: '#047857', softHex: '#ECFDF5' },
  { id: 'rose', label: 'Розовый', hex: '#E11D48', hoverHex: '#BE123C', softHex: '#FFF1F2' },
  { id: 'amber', label: 'Янтарный', hex: '#D97706', hoverHex: '#B45309', softHex: '#FFFBEB' },
  { id: 'cyan', label: 'Бирюзовый', hex: '#0891B2', hoverHex: '#0E7490', softHex: '#ECFEFF' },
  { id: 'indigo', label: 'Индиго', hex: '#4F46E5', hoverHex: '#4338CA', softHex: '#EEF2FF' },
  { id: 'crimson', label: 'Рубиновый', hex: '#B91C1C', hoverHex: '#991B1B', softHex: '#FEF2F2' },
];

export interface GlassEffectSettings {
  transparency: number; // 10..85 (%)
  blur: number; // 0..28 (px)
}

export interface PhotoPalette {
  isDark: boolean;
  dominantHex: string;
  accentHex: string;
  accentHoverHex: string;
  accentSoftHex: string;
  accentTextHex: string;
  swatches: string[];
  bgHex: string;
  surfaceRgba: string;
  surfaceAltRgba: string;
  surfaceTintRgba: string;
  modalBgRgba: string;
  controlBgRgba: string;
  controlHoverRgba: string;
  headerBgRgba: string;
  rowHoverRgba: string;
  selectedBgRgba: string;
  borderRgba: string;
  borderStrongRgba: string;
  textHex: string;
  mutedHex: string;
}

export interface CustomBackgroundSettings {
  enabled: boolean;
  hasPhoto: boolean;
  adaptPalette: boolean;
  selectedSwatchIndex: number;
  photoBlur: number; // 0..16 px
  scrimOpacity: number; // 10..65 %
  cardTransparency: number; // 15..75 %
  palette: PhotoPalette | null;
}

export interface CustomizationSettings {
  stylePreset: StylePresetId;
  accentColor: AccentColorId | null; // null = use preset's signature accent
  autoSeasonEnabled: boolean;
  autoNewYearEnabled: boolean;
  autoHalloweenEnabled: boolean;
  glassEffect: GlassEffectSettings;
  matteEffect: GlassEffectSettings;
  customBackground: CustomBackgroundSettings;
  blockOrder: LayoutBlockId[];
  hiddenBlocks: LayoutBlockId[];
  tabOrder: HubTab[];
  hiddenTabs: HubTab[];
  compactHeader: boolean;
  showNetworkTabs: boolean;
  widgets: WidgetConfig[];
}

export const DEFAULT_BLOCK_ORDER: LayoutBlockId[] = [
  'summary',
  'widgets',
  'network_tabs',
  'toolbar',
  'content',
];

export const DEFAULT_TAB_ORDER: HubTab[] = [
  'unpublished',
  'published',
  'recent',
  'oldest',
  'all',
  'views',
  'history',
];

export const LAYOUT_BLOCK_LABELS: Record<LayoutBlockId, { label: string; hint: string }> = {
  summary: { label: 'Заголовок и статистика', hint: 'Название раздела и счётчики видео' },
  widgets: { label: 'Виджеты видео и групп', hint: 'Настраиваемые карточки разных размеров (S, M, L)' },
  network_tabs: { label: 'Вкладки соцсетей', hint: 'Быстрые кнопки фильтрации по сетям' },
  toolbar: { label: 'Поиск и фильтры', hint: 'Строка поиска, сортировка, вид и настройки' },
  content: { label: 'Список видео', hint: 'Карточки, таблица или история публикаций' },
};

export const DEFAULT_GLASS_EFFECT: GlassEffectSettings = {
  transparency: 55,
  blur: 0,
};

export const DEFAULT_MATTE_EFFECT: GlassEffectSettings = {
  transparency: 34,
  blur: 0,
};

export const DEFAULT_CUSTOM_BACKGROUND: CustomBackgroundSettings = {
  enabled: false,
  hasPhoto: false,
  adaptPalette: true,
  selectedSwatchIndex: 0,
  photoBlur: 0,
  scrimOpacity: 28,
  cardTransparency: 22,
  palette: null,
};

export const DEFAULT_CUSTOMIZATION: CustomizationSettings = {
  stylePreset: 'classic',
  accentColor: null,
  autoSeasonEnabled: false,
  autoNewYearEnabled: false,
  autoHalloweenEnabled: false,
  glassEffect: { ...DEFAULT_GLASS_EFFECT },
  matteEffect: { ...DEFAULT_MATTE_EFFECT },
  customBackground: { ...DEFAULT_CUSTOM_BACKGROUND },
  blockOrder: DEFAULT_BLOCK_ORDER,
  hiddenBlocks: [],
  tabOrder: DEFAULT_TAB_ORDER,
  hiddenTabs: [],
  compactHeader: false,
  showNetworkTabs: true,
  widgets: DEFAULT_WIDGETS.map((w) => ({ ...w })),
};

export function getCalendarSeason(date: Date = new Date()): 'winter' | 'spring' | 'summer' | 'autumn' {
  const month = date.getMonth(); // 0..11
  if (month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

export function isNewYearPeriod(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  return (month === 11 && day >= 15) || (month === 0 && day <= 15);
}

export function isHalloweenPeriod(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 9 = Oct, 10 = Nov
  const day = date.getDate();
  return (month === 9 && day >= 24) || (month === 10 && day <= 2);
}

export function resolveActiveStylePreset(
  settings: CustomizationSettings,
  date: Date = new Date(),
): { presetId: StylePresetId; reason: 'manual' | 'season' | 'newyear' | 'halloween' } {
  if (settings.autoHalloweenEnabled && isHalloweenPeriod(date)) {
    return { presetId: 'halloween', reason: 'halloween' };
  }
  if (settings.autoNewYearEnabled && isNewYearPeriod(date)) {
    return { presetId: 'newyear', reason: 'newyear' };
  }
  if (settings.autoSeasonEnabled) {
    return { presetId: getCalendarSeason(date), reason: 'season' };
  }
  return { presetId: settings.stylePreset, reason: 'manual' };
}

export function getStylePresetMeta(id: StylePresetId): StylePresetMeta {
  return STYLE_PRESETS.find((p) => p.id === id) ?? STYLE_PRESETS[0];
}

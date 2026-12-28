export type HomeWidgetSize = 'sm' | 'md' | 'lg';

export type HomeWidgetKind =
  | 'video_overview'
  | 'groups_overview'
  | 'publish_progress'
  | 'latest_video'
  | 'active_group'
  | 'recent_activity';

export interface HomeWidgetMeta {
  kind: HomeWidgetKind;
  label: string;
  shortLabel: string;
  description: string;
  defaultSize: HomeWidgetSize;
}

export const HOME_WIDGET_SIZE_LABELS: Record<HomeWidgetSize, { short: string; label: string }> = {
  sm: { short: 'S', label: 'Малый' },
  md: { short: 'M', label: 'Средний' },
  lg: { short: 'L', label: 'Большой' },
};

export const HOME_WIDGET_LIST: HomeWidgetKind[] = [
  'video_overview',
  'groups_overview',
  'publish_progress',
  'latest_video',
  'active_group',
  'recent_activity',
];

export const HOME_WIDGET_META: Record<HomeWidgetKind, HomeWidgetMeta> = {
  video_overview: {
    kind: 'video_overview',
    label: 'Обзор видео',
    shortLabel: 'Видео',
    description: 'Количество роликов, статусы, длительность и общий объём',
    defaultSize: 'md',
  },
  groups_overview: {
    kind: 'groups_overview',
    label: 'Общие группы',
    shortLabel: 'Группы',
    description: 'Список групп, роли, статус ключа и входящие приглашения',
    defaultSize: 'md',
  },
  publish_progress: {
    kind: 'publish_progress',
    label: 'Прогресс по соцсетям',
    shortLabel: 'Прогресс',
    description: 'Охват публикаций по каждой подключённой площадке',
    defaultSize: 'lg',
  },
  latest_video: {
    kind: 'latest_video',
    label: 'Последнее видео',
    shortLabel: 'Последнее',
    description: 'Обложка, детали и быстрый переход к свежему ролику',
    defaultSize: 'sm',
  },
  active_group: {
    kind: 'active_group',
    label: 'Текущее пространство',
    shortLabel: 'Пространство',
    description: 'Активная группа, участники, права или личный хаб',
    defaultSize: 'sm',
  },
  recent_activity: {
    kind: 'recent_activity',
    label: 'Недавние просмотры',
    shortLabel: 'Недавние',
    description: 'Последние открытые ролики и архив выложенных видео',
    defaultSize: 'md',
  },
};

export function parseHomeWidgetKind(raw: string | null): HomeWidgetKind | null {
  if (!raw) return null;
  return HOME_WIDGET_LIST.includes(raw as HomeWidgetKind) ? (raw as HomeWidgetKind) : null;
}

export function parseHomeWidgetSize(raw: string | null, fallback: HomeWidgetSize = 'md'): HomeWidgetSize {
  if (raw === 'sm' || raw === 'md' || raw === 'lg') return raw;
  return fallback;
}

export function buildHomeWidgetUrl(kind: HomeWidgetKind, size: HomeWidgetSize): string {
  return `/?widget=${encodeURIComponent(kind)}&size=${encodeURIComponent(size)}`;
}

import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface WidgetFeedSnapshot {
  totalVideos: number;
  publishedVideos: number;
  unpublishedVideos: number;
  archivedVideos: number;
  addedTodayCount: number;
  addedWeekCount: number;
  publishedWeekCount: number;
  recentOpenedCount: number;
  groupsCount: number;
  ownerGroupsCount: number;
  invitesCount: number;
  totalSizeLabel: string;
  totalDurationLabel: string;
  queueSizeLabel: string;
  queueDurationLabel: string;
  topPlatformLabel: string;
  topPlatformCount: number;
  platformsSummary: string;
  latestTitle: string;
  latestStatusLabel: string;
  nextUpTitle: string;
}

export interface PrivateWidgetConfig {
  token: string;
  includeLatestTitle: boolean;
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

export function isValidWidgetToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

/**
 * Generates a cryptographically random 256-bit base64url token (43 chars).
 */
export function generateWidgetToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function clampInt(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.floor(value));
}

function clampText(value: string, maxLen: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizeSnapshotFields(snapshot: WidgetFeedSnapshot, includeLatestTitle: boolean) {
  return {
    totalVideos: clampInt(snapshot.totalVideos, 100_000),
    publishedVideos: clampInt(snapshot.publishedVideos, 100_000),
    unpublishedVideos: clampInt(snapshot.unpublishedVideos, 100_000),
    archivedVideos: clampInt(snapshot.archivedVideos, 100_000),
    addedTodayCount: clampInt(snapshot.addedTodayCount, 100_000),
    addedWeekCount: clampInt(snapshot.addedWeekCount, 100_000),
    publishedWeekCount: clampInt(snapshot.publishedWeekCount, 100_000),
    recentOpenedCount: clampInt(snapshot.recentOpenedCount, 10_000),
    groupsCount: clampInt(snapshot.groupsCount, 10_000),
    ownerGroupsCount: clampInt(snapshot.ownerGroupsCount, 10_000),
    invitesCount: clampInt(snapshot.invitesCount, 10_000),
    totalSizeLabel: clampText(snapshot.totalSizeLabel, 40) || '0 КБ',
    totalDurationLabel: clampText(snapshot.totalDurationLabel, 40) || '0:00',
    queueSizeLabel: clampText(snapshot.queueSizeLabel, 40) || '0 КБ',
    queueDurationLabel: clampText(snapshot.queueDurationLabel, 40) || '0:00',
    topPlatformLabel: clampText(snapshot.topPlatformLabel, 40),
    topPlatformCount: clampInt(snapshot.topPlatformCount, 100_000),
    platformsSummary: clampText(snapshot.platformsSummary, 140),
    latestTitle: includeLatestTitle ? clampText(snapshot.latestTitle, 140) : '',
    latestStatusLabel: clampText(snapshot.latestStatusLabel, 40),
    nextUpTitle: includeLatestTitle ? clampText(snapshot.nextUpTitle, 140) : '',
  };
}

function buildFeedPayload(
  uid: string,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
) {
  return {
    ownerUid: uid,
    ...normalizeSnapshotFields(snapshot, includeLatestTitle),
    updatedAt: serverTimestamp(),
  };
}

export function serializeWidgetSnapshot(
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): string {
  return JSON.stringify(normalizeSnapshotFields(snapshot, includeLatestTitle));
}

export type KwgtWidgetKind =
  | 'hub_dashboard'
  | 'video_overview'
  | 'publish_progress'
  | 'latest_video'
  | 'groups_overview'
  | 'storage_stats'
  | 'weekly_pulse'
  | 'archive_history';

export type KwgtWidgetSize = 'sm' | 'md' | 'lg';
export type KwgtPreviewStyle = 'dark' | 'light' | 'glass';

export interface KwgtWidgetField {
  key: string;
  label: string;
}

export interface KwgtWidgetSpec {
  kind: KwgtWidgetKind;
  label: string;
  shortLabel: string;
  description: string;
  primaryField: string;
  fields: KwgtWidgetField[];
  buildFormula: (feedUrl: string, size: KwgtWidgetSize) => string;
}

export const KWGT_WIDGET_LIST: KwgtWidgetKind[] = [
  'hub_dashboard',
  'video_overview',
  'publish_progress',
  'latest_video',
  'groups_overview',
  'storage_stats',
  'weekly_pulse',
  'archive_history',
];

export const KWGT_WIDGET_SPECS: Record<KwgtWidgetKind, KwgtWidgetSpec> = {
  hub_dashboard: {
    kind: 'hub_dashboard',
    label: 'Сводка хаба',
    shortLabel: 'Сводка',
    description: 'Главный дашборд: ролики, очередь, процент публикаций, объём, группы и свежий ролик',
    primaryField: '.headline',
    fields: [
      { key: '.headline', label: 'Заголовок' },
      { key: '.subtitle', label: 'Очередь и %' },
      { key: '.metaLine', label: 'Объём и время' },
      { key: '.extraLine', label: 'Свежее / группы' },
      { key: '.total', label: 'Всего' },
      { key: '.unpublished', label: 'В очереди' },
      { key: '.published', label: 'Выложено' },
      { key: '.percent', label: 'Готово %' },
      { key: '.groups', label: 'Групп' },
      { key: '.invites', label: 'Инвайты' },
      { key: '.platformsSummary', label: 'Соцсети' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') {
        return `$wg("${url}", json, .total)$ роликов · $wg("${url}", json, .percent)$%`;
      }
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$`;
      }
      return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  video_overview: {
    kind: 'video_overview',
    label: 'Обзор видео',
    shortLabel: 'Видео',
    description: 'Всего, в очереди, выложено, добавлено сегодня/за неделю и статистика библиотеки',
    primaryField: '.total',
    fields: [
      { key: '.headline', label: 'Всего' },
      { key: '.subtitle', label: 'Очередь/выложено' },
      { key: '.metaLine', label: 'Новые и размер' },
      { key: '.extraLine', label: 'Очередь по весу' },
      { key: '.total', label: 'Число всего' },
      { key: '.unpublished', label: 'В очереди' },
      { key: '.published', label: 'Выложено' },
      { key: '.addedToday', label: 'За сегодня' },
      { key: '.addedWeek', label: 'За 7 дней' },
      { key: '.size', label: 'Объём' },
      { key: '.duration', label: 'Длительность' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .total)$`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$`;
      }
      return `$wg("${url}", json, .headline)$ · $wg("${url}", json, .percent)$%\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  publish_progress: {
    kind: 'publish_progress',
    label: 'Прогресс по сетям',
    shortLabel: 'Прогресс',
    description: 'Процент публикаций, лидер среди соцсетей, сводка по каналам и остаток очереди',
    primaryField: '.percent',
    fields: [
      { key: '.headline', label: 'Процент' },
      { key: '.subtitle', label: 'Выложено из' },
      { key: '.metaLine', label: 'По соцсетям' },
      { key: '.extraLine', label: 'Лидер и неделя' },
      { key: '.percent', label: 'Число %' },
      { key: '.topPlatform', label: 'Топ-сеть' },
      { key: '.topPlatformCount', label: 'Постов в топе' },
      { key: '.platformsSummary', label: 'Все сети' },
      { key: '.publishedWeek', label: 'За неделю' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .percent)$%`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$ · $wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$`;
      }
      return `$wg("${url}", json, .headline)$ · $wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  latest_video: {
    kind: 'latest_video',
    label: 'Свежее и очередь',
    shortLabel: 'Свежее',
    description: 'Последний ролик, его статус, следующий ролик в очереди на публикацию и объём очереди',
    primaryField: '.latestTitle',
    fields: [
      { key: '.headline', label: 'Свежее видео' },
      { key: '.subtitle', label: 'Статус и очередь' },
      { key: '.metaLine', label: 'Следующее видео' },
      { key: '.extraLine', label: 'Вес и время очереди' },
      { key: '.latestTitle', label: 'Название' },
      { key: '.latestStatus', label: 'Статус' },
      { key: '.nextUpTitle', label: 'В очереди №1' },
      { key: '.unpublished', label: 'В очереди шт.' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .headline)$`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$`;
      }
      return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  groups_overview: {
    kind: 'groups_overview',
    label: 'Группы и инвайты',
    shortLabel: 'Группы',
    description: 'Всего общих групп, созданные вами группы, участие и входящие приглашения',
    primaryField: '.groups',
    fields: [
      { key: '.headline', label: 'Всего групп' },
      { key: '.subtitle', label: 'Роли в группах' },
      { key: '.metaLine', label: 'Приглашения' },
      { key: '.extraLine', label: 'Контекст хаба' },
      { key: '.groups', label: 'Групп' },
      { key: '.ownerGroups', label: 'Моих групп' },
      { key: '.memberGroups', label: 'Участник' },
      { key: '.invites', label: 'Приглашений' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .groups)$`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$ · $wg("${url}", json, .metaLine)$`;
      }
      return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  storage_stats: {
    kind: 'storage_stats',
    label: 'Объём и время',
    shortLabel: 'Объём',
    description: 'Общий вес всех роликов, суммарный хронометраж и отдельно вес/время невыложенной очереди',
    primaryField: '.size',
    fields: [
      { key: '.headline', label: 'Общий объём' },
      { key: '.subtitle', label: 'Общее время' },
      { key: '.metaLine', label: 'Очередь (вес/время)' },
      { key: '.extraLine', label: 'Количество' },
      { key: '.size', label: 'Вес всего' },
      { key: '.duration', label: 'Время всего' },
      { key: '.queueSize', label: 'Вес очереди' },
      { key: '.queueDuration', label: 'Время очереди' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .size)$`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$ · $wg("${url}", json, .duration)$\n$wg("${url}", json, .metaLine)$`;
      }
      return `$wg("${url}", json, .headline)$ · $wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  weekly_pulse: {
    kind: 'weekly_pulse',
    label: 'Ритм недели',
    shortLabel: 'Неделя',
    description: 'Сколько роликов добавлено сегодня и за 7 дней, сколько выложено за неделю и остаток',
    primaryField: '.addedWeek',
    fields: [
      { key: '.headline', label: 'За 7 дней' },
      { key: '.subtitle', label: 'Сегодня / выложено' },
      { key: '.metaLine', label: 'Очередь и %' },
      { key: '.extraLine', label: 'Топ-платформа' },
      { key: '.addedToday', label: 'Сегодня' },
      { key: '.addedWeek', label: 'Добавлено 7д' },
      { key: '.publishedWeek', label: 'Выложено 7д' },
      { key: '.unpublished', label: 'Ждут публикации' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `+$wg("${url}", json, .addedWeek)$ за 7д`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$`;
      }
      return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
  archive_history: {
    kind: 'archive_history',
    label: 'История и просмотры',
    shortLabel: 'История',
    description: 'Архив удалённых после публикации роликов, недавние просмотры и общая выработка',
    primaryField: '.archived',
    fields: [
      { key: '.headline', label: 'В архиве' },
      { key: '.subtitle', label: 'Просмотры и выложено' },
      { key: '.metaLine', label: 'Сводка по архиву' },
      { key: '.extraLine', label: 'Последнее действие' },
      { key: '.archived', label: 'Архив шт.' },
      { key: '.recentOpened', label: 'Просмотров' },
      { key: '.published', label: 'Выложено сейчас' },
      { key: '.total', label: 'Всего в хабе' },
    ],
    buildFormula: (url, size) => {
      if (size === 'sm') return `$wg("${url}", json, .archived)$`;
      if (size === 'md') {
        return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$`;
      }
      return `$wg("${url}", json, .headline)$\n$wg("${url}", json, .subtitle)$\n$wg("${url}", json, .metaLine)$\n$wg("${url}", json, .extraLine)$`;
    },
  },
};

export function buildWidgetFeedUrl(token: string, kind?: KwgtWidgetKind): string {
  const base = `${window.location.origin}/api/widget/${token}`;
  if (!kind) return base;
  return `${base}?type=${encodeURIComponent(kind)}`;
}

export function buildWidgetImageUrl(
  token: string,
  kind: KwgtWidgetKind,
  size: KwgtWidgetSize,
  style: KwgtPreviewStyle,
): string {
  return `${window.location.origin}/api/widget/${token}/image.png?type=${encodeURIComponent(kind)}&size=${encodeURIComponent(size)}&style=${encodeURIComponent(style)}&r=$tu(seq, 5, 1, 999)$`;
}

export async function loadMyWidgetConfig(uid: string): Promise<PrivateWidgetConfig | null> {
  const path = `users/${uid}/privateWidgetConfig/main`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const token = typeof data.token === 'string' ? data.token : '';
    if (!isValidWidgetToken(token)) return null;
    return {
      token,
      includeLatestTitle: data.includeLatestTitle === true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function createOrRotateWidgetFeed(
  uid: string,
  prevToken: string | null,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): Promise<PrivateWidgetConfig> {
  const newToken = generateWidgetToken();
  const feedPath = `widgetFeeds/${newToken}`;
  const configPath = `users/${uid}/privateWidgetConfig/main`;

  try {
    await setDoc(doc(db, 'widgetFeeds', newToken), buildFeedPayload(uid, snapshot, includeLatestTitle));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, feedPath);
    throw error;
  }

  try {
    await setDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'), {
      ownerUid: uid,
      token: newToken,
      includeLatestTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Best-effort cleanup of orphaned feed if config save failed
    try {
      await deleteDoc(doc(db, 'widgetFeeds', newToken));
    } catch {
      // Ignore cleanup errors
    }
    handleFirestoreError(error, OperationType.WRITE, configPath);
    throw error;
  }

  if (prevToken && prevToken !== newToken && isValidWidgetToken(prevToken)) {
    try {
      await deleteDoc(doc(db, 'widgetFeeds', prevToken));
    } catch {
      // Old feed may already be deleted; ignore cleanup errors
    }
  }

  return { token: newToken, includeLatestTitle };
}

export async function updateWidgetFeedTitlePref(
  uid: string,
  token: string,
  includeLatestTitle: boolean,
  snapshot: WidgetFeedSnapshot,
): Promise<void> {
  if (!isValidWidgetToken(token)) return;
  const configPath = `users/${uid}/privateWidgetConfig/main`;
  const feedPath = `widgetFeeds/${token}`;
  try {
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'), {
        ownerUid: uid,
        token,
        includeLatestTitle,
        updatedAt: serverTimestamp(),
      }),
      setDoc(doc(db, 'widgetFeeds', token), buildFeedPayload(uid, snapshot, includeLatestTitle)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${configPath} | ${feedPath}`);
    throw error;
  }
}

export async function updateWidgetFeedSnapshot(
  uid: string,
  token: string,
  snapshot: WidgetFeedSnapshot,
  includeLatestTitle: boolean,
): Promise<void> {
  if (!isValidWidgetToken(token)) return;
  const feedPath = `widgetFeeds/${token}`;
  try {
    await setDoc(doc(db, 'widgetFeeds', token), buildFeedPayload(uid, snapshot, includeLatestTitle));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, feedPath);
    throw error;
  }
}

export async function disableWidgetFeed(uid: string, token: string): Promise<void> {
  const feedPath = `widgetFeeds/${token}`;
  const configPath = `users/${uid}/privateWidgetConfig/main`;

  if (isValidWidgetToken(token)) {
    try {
      await deleteDoc(doc(db, 'widgetFeeds', token));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, feedPath);
      throw error;
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'privateWidgetConfig', 'main'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, configPath);
    throw error;
  }
}

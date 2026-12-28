import {
  Archive,
  BarChart3,
  Film,
  Flame,
  HardDrive,
  LayoutDashboard,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  KwgtPreviewStyle,
  KwgtWidgetKind,
  KwgtWidgetSize,
  WidgetFeedSnapshot,
} from '../lib/widgetFeedSync';

interface KwgtWidgetPreviewProps {
  kind: KwgtWidgetKind;
  size: KwgtWidgetSize;
  style: KwgtPreviewStyle;
  snapshot: WidgetFeedSnapshot;
  includeLatestTitle: boolean;
}

function getGroupWord(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'группа';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'группы';
  return 'групп';
}

function getVideoWord(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'ролик';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'ролика';
  return 'роликов';
}

export function KwgtWidgetPreview({
  kind,
  size,
  style,
  snapshot,
  includeLatestTitle,
}: KwgtWidgetPreviewProps) {
  const percent =
    snapshot.totalVideos > 0
      ? Math.min(100, Math.round((snapshot.publishedVideos / snapshot.totalVideos) * 100))
      : 0;

  const surfaceClass =
    style === 'light'
      ? 'bg-white/95 text-[#0F172A] border-white/80 shadow-xl shadow-black/20'
      : style === 'glass'
        ? 'bg-white/15 text-white border-white/30 backdrop-blur-md shadow-xl shadow-black/25'
        : 'bg-[#111827]/94 text-white border-white/12 shadow-xl shadow-black/40';

  const mutedClass =
    style === 'light'
      ? 'text-[#475569]'
      : style === 'glass'
        ? 'text-white/80'
        : 'text-slate-400';

  const tileClass =
    style === 'light'
      ? 'bg-[#F1F5F9]/90 border-[#E2E8F0]'
      : style === 'glass'
        ? 'bg-white/12 border-white/15'
        : 'bg-white/6 border-white/10';

  const chipBgClass =
    style === 'light'
      ? 'bg-[#F1F5F9] text-[#1D4ED8]'
      : style === 'glass'
        ? 'bg-white/18 text-white'
        : 'bg-white/8 text-sky-300';

  const trackClass =
    style === 'light'
      ? 'bg-[#E2E8F0]'
      : style === 'glass'
        ? 'bg-white/25'
        : 'bg-white/12';

  const barClass =
    style === 'light'
      ? 'bg-[#1D4ED8]'
      : style === 'glass'
        ? 'bg-white'
        : 'bg-sky-400';

  const sizeWidthClass =
    size === 'sm' ? 'w-[172px]' : size === 'md' ? 'w-[276px]' : 'w-full max-w-[336px]';

  const memberGroups = Math.max(0, snapshot.groupsCount - snapshot.ownerGroupsCount);
  const displayLatest = includeLatestTitle
    ? snapshot.latestTitle || 'Видео пока нет'
    : 'Название скрыто';
  const displayNextUp = includeLatestTitle
    ? snapshot.nextUpTitle || 'Очередь пуста'
    : `${snapshot.unpublishedVideos} в очереди`;

  const renderHeader = (label: string, bigValue: string | number, Icon: typeof Film, unit?: string) => (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className={`text-[10px] font-medium uppercase tracking-wider ${mutedClass}`}>
          {label}
        </p>
        <div className="mt-0.5 flex items-baseline gap-1">
          <span
            className={`font-mono font-bold tabular-nums leading-tight ${
              size === 'sm' ? 'text-2xl' : 'text-[26px]'
            }`}
          >
            {bigValue}
          </span>
          {unit && <span className={`text-[11px] font-medium ${mutedClass}`}>{unit}</span>}
        </div>
      </div>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${chipBgClass}`}>
        <Icon className="h-4 w-4" />
      </span>
    </div>
  );

  const renderMiniGrid = (items: { label: string; value: string | number }[]) => (
    <div className={`grid gap-1.5 ${items.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {items.map((item) => (
        <div key={item.label} className={`rounded-lg border px-2 py-1.5 ${tileClass}`}>
          <p className={`truncate text-[9px] font-medium uppercase tracking-wide ${mutedClass}`}>
            {item.label}
          </p>
          <p className="mt-0.5 truncate font-mono text-xs font-bold tabular-nums">{item.value}</p>
        </div>
      ))}
    </div>
  );

  const renderContent = () => {
    switch (kind) {
      case 'hub_dashboard':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · Сводка хаба', snapshot.totalVideos, LayoutDashboard, getVideoWord(snapshot.totalVideos))}

            <div className={`h-1.5 w-full overflow-hidden rounded-full ${trackClass}`}>
              <div
                className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                style={{ width: `${percent}%` }}
              />
            </div>

            {size === 'sm' ? (
              <p className={`text-[10px] font-medium ${mutedClass}`}>
                {snapshot.unpublishedVideos} очередь · {percent}% готово
              </p>
            ) : (
              renderMiniGrid([
                { label: 'Очередь', value: snapshot.unpublishedVideos },
                { label: 'Выложено', value: `${snapshot.publishedVideos} (${percent}%)` },
                ...(size === 'lg'
                  ? [{ label: 'Группы', value: snapshot.groupsCount }]
                  : []),
              ])
            )}

            {size === 'lg' && (
              <div className="space-y-1 border-t border-current/10 pt-2 text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className={mutedClass}>
                    {snapshot.totalSizeLabel} · {snapshot.totalDurationLabel}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    +{snapshot.addedWeekCount} за 7д
                  </span>
                </div>
                <p className="truncate font-medium">
                  Свежее: <span className={mutedClass}>{displayLatest}</span>
                </p>
              </div>
            )}
          </div>
        );

      case 'video_overview':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · Видео', snapshot.totalVideos, Film, getVideoWord(snapshot.totalVideos))}

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                {snapshot.unpublishedVideos} очередь · +{snapshot.addedTodayCount} сегодня
              </p>
            ) : (
              renderMiniGrid([
                { label: 'В очереди', value: snapshot.unpublishedVideos },
                { label: 'Выложено', value: snapshot.publishedVideos },
                ...(size === 'lg'
                  ? [{ label: 'За 7 дней', value: `+${snapshot.addedWeekCount}` }]
                  : []),
              ])
            )}

            {size === 'md' && (
              <p className={`text-[10px] ${mutedClass}`}>
                Сегодня: +{snapshot.addedTodayCount} · {snapshot.totalSizeLabel} · {snapshot.totalDurationLabel}
              </p>
            )}

            {size === 'lg' && (
              <div className="flex items-center justify-between gap-2 border-t border-current/10 pt-2 text-[10px]">
                <span className={mutedClass}>
                  Библиотека: {snapshot.totalSizeLabel} ({snapshot.totalDurationLabel})
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  Очередь: {snapshot.queueSizeLabel}
                </span>
              </div>
            )}
          </div>
        );

      case 'publish_progress':
        return (
          <div className={size === 'sm' ? 'space-y-2' : 'space-y-2.5'}>
            {renderHeader('Кадр · Соцсети', `${percent}%`, BarChart3)}

            <div className={`h-1.5 w-full overflow-hidden rounded-full ${trackClass}`}>
              <div
                className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                style={{ width: `${percent}%` }}
              />
            </div>

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                {snapshot.publishedVideos} из {snapshot.totalVideos} · топ:{' '}
                {snapshot.topPlatformLabel || '—'}
              </p>
            ) : (
              <>
                {renderMiniGrid([
                  { label: 'Выложено', value: `${snapshot.publishedVideos}/${snapshot.totalVideos}` },
                  {
                    label: 'Топ-сеть',
                    value: snapshot.topPlatformLabel
                      ? `${snapshot.topPlatformLabel} (${snapshot.topPlatformCount})`
                      : 'Нет',
                  },
                  ...(size === 'lg'
                    ? [{ label: 'За 7 дней', value: snapshot.publishedWeekCount }]
                    : []),
                ])}
                <p className={`truncate text-[10px] ${mutedClass}`}>
                  {snapshot.platformsSummary || 'Отметьте соцсети при публикации'}
                </p>
              </>
            )}
          </div>
        );

      case 'latest_video':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2'}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <p className={`text-[10px] font-medium uppercase tracking-wider ${mutedClass}`}>
                  Кадр · Свежее
                </p>
                {snapshot.latestStatusLabel && (
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${chipBgClass}`}>
                    {snapshot.latestStatusLabel}
                  </span>
                )}
              </div>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${chipBgClass}`}>
                <Sparkles className="h-3.5 w-3.5" />
              </span>
            </div>

            <p className={`font-semibold leading-snug ${size === 'sm' ? 'line-clamp-2 text-xs' : 'line-clamp-2 text-sm'}`}>
              {displayLatest}
            </p>

            {size !== 'sm' && (
              <div className="space-y-1">
                <p className={`truncate text-[10px] ${mutedClass}`}>
                  Далее в очереди: <span className="font-semibold">{displayNextUp}</span>
                </p>
                {size === 'lg' && (
                  <div className="flex items-center justify-between border-t border-current/10 pt-1.5 text-[10px]">
                    <span className={mutedClass}>
                      В очереди: {snapshot.unpublishedVideos} ({snapshot.queueSizeLabel})
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {snapshot.queueDurationLabel}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 'groups_overview':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · Группы', snapshot.groupsCount, Users, getGroupWord(snapshot.groupsCount))}

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                Моих: {snapshot.ownerGroupsCount} · инвайты: {snapshot.invitesCount}
              </p>
            ) : (
              renderMiniGrid([
                { label: 'Создано мной', value: snapshot.ownerGroupsCount },
                { label: 'Участник', value: memberGroups },
                ...(size === 'lg'
                  ? [{ label: 'Приглашения', value: snapshot.invitesCount }]
                  : []),
              ])
            )}

            {size === 'lg' && (
              <p className={`border-t border-current/10 pt-2 text-[10px] ${mutedClass}`}>
                {snapshot.invitesCount > 0
                  ? `Новых входящих приглашений: ${snapshot.invitesCount}`
                  : 'Новых входящих приглашений нет · E2EE включено'}
              </p>
            )}
          </div>
        );

      case 'storage_stats':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · Объём', snapshot.totalSizeLabel || '0 КБ', HardDrive)}

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                Время: {snapshot.totalDurationLabel} · {snapshot.totalVideos} шт.
              </p>
            ) : (
              renderMiniGrid([
                { label: 'Хронометраж', value: snapshot.totalDurationLabel || '0:00' },
                { label: 'Вес очереди', value: snapshot.queueSizeLabel || '0 КБ' },
                ...(size === 'lg'
                  ? [{ label: 'Время очереди', value: snapshot.queueDurationLabel || '0:00' }]
                  : []),
              ])
            )}

            {size === 'lg' && (
              <p className={`border-t border-current/10 pt-2 text-[10px] ${mutedClass}`}>
                Всего роликов: {snapshot.totalVideos} · не выложено: {snapshot.unpublishedVideos}
              </p>
            )}
          </div>
        );

      case 'weekly_pulse':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · Ритм 7 дней', `+${snapshot.addedWeekCount}`, Flame, 'за неделю')}

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                Сегодня +{snapshot.addedTodayCount} · выложено {snapshot.publishedWeekCount}
              </p>
            ) : (
              renderMiniGrid([
                { label: 'Сегодня', value: `+${snapshot.addedTodayCount}` },
                { label: 'Выложено 7д', value: snapshot.publishedWeekCount },
                ...(size === 'lg'
                  ? [{ label: 'Осталось', value: snapshot.unpublishedVideos }]
                  : []),
              ])
            )}

            {size === 'lg' && (
              <div className="flex items-center justify-between border-t border-current/10 pt-2 text-[10px]">
                <span className={mutedClass}>
                  Активная сеть: {snapshot.topPlatformLabel || 'не выбрана'}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {percent}% готово
                </span>
              </div>
            )}
          </div>
        );

      case 'archive_history':
        return (
          <div className={size === 'sm' ? 'space-y-1.5' : 'space-y-2.5'}>
            {renderHeader('Кадр · История', snapshot.archivedVideos, Archive, 'в архиве')}

            {size === 'sm' ? (
              <p className={`text-[10px] ${mutedClass}`}>
                Просмотров: {snapshot.recentOpenedCount} · готово {snapshot.publishedVideos}
              </p>
            ) : (
              renderMiniGrid([
                { label: 'Просмотры', value: snapshot.recentOpenedCount },
                { label: 'Выложено', value: snapshot.publishedVideos },
                ...(size === 'lg'
                  ? [{ label: 'В очереди', value: snapshot.unpublishedVideos }]
                  : []),
              ])
            )}

            {size === 'lg' && (
              <p className={`border-t border-current/10 pt-2 text-[10px] ${mutedClass}`}>
                Всего обработано: {snapshot.publishedVideos + snapshot.archivedVideos} роликов · в хабе {snapshot.totalVideos}
              </p>
            )}
          </div>
        );
    }
  };

  return (
    <div
      className="relative flex min-h-[168px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 px-3 py-5"
      style={{
        background:
          'radial-gradient(circle at 20% 18%, rgba(56, 189, 248, 0.55), transparent 52%), radial-gradient(circle at 82% 80%, rgba(16, 185, 129, 0.45), transparent 55%), linear-gradient(145deg, #0f172a 0%, #164e63 52%, #064e3b 100%)',
      }}
    >
      {/* Subtle simulated phone desktop grid dots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-1.5 opacity-60"
      >
        <span className="h-1 w-1 rounded-full bg-white/50" />
        <span className="h-1 w-3 rounded-full bg-white/90" />
        <span className="h-1 w-1 rounded-full bg-white/50" />
      </div>

      {/* Simulated KWGT Widget floating on wallpaper */}
      <div
        className={`relative rounded-[22px] border p-3.5 transition-all duration-200 ${sizeWidthClass} ${surfaceClass}`}
      >
        {renderContent()}
      </div>
    </div>
  );
}

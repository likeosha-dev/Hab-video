import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Compass,
  FolderPlus,
  History,
  Layers,
  List,
  Palette,
  Play,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Square,
  Users,
  X,
} from 'lucide-react';
import { triggerFeedback } from '../utils/feedback';

export type TutorialAspectAction =
  | 'focus_tabs'
  | 'tab_unpublished'
  | 'tab_all'
  | 'tab_views'
  | 'tab_history'
  | 'open_add_video'
  | 'focus_filters'
  | 'focus_random_batch'
  | 'open_first_video'
  | 'open_groups'
  | 'open_notifications'
  | 'open_styles'
  | 'open_settings';

export interface TutorialStepAction {
  id: TutorialAspectAction;
  label: string;
  primary?: boolean;
}

export interface TutorialStep {
  id: string;
  shortTitle: string;
  title: string;
  summary: string;
  targetSelector?: string;
  icon: typeof BookOpen;
  tips: string[];
  actions: TutorialStepAction[];
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'tabs',
    shortTitle: 'Вкладки очереди',
    title: 'Вкладки библиотеки и очередь',
    summary:
      'Верхняя панель разделяет ваши ролики по этапам работы: от ещё не выложенных до архива публикаций.',
    targetSelector: 'tabs',
    icon: Layers,
    tips: [
      '«Не выложено» — главная очередь роликов, которые ждут публикации хотя бы в одну из ваших соцсетей.',
      '«Выложено» показывает ролики, которые уже отмечены опубликованными, с датой выхода.',
      '«Новые», «Давно добавленные» и «Все видео» помогают быстро просматривать библиотеку по порядку добавления.',
    ],
    actions: [
      { id: 'focus_tabs', label: 'Показать вкладки', primary: true },
      { id: 'tab_all', label: 'Открыть «Все видео»' },
    ],
  },
  {
    id: 'add_video',
    shortTitle: 'Добавление видео',
    title: 'Загрузка роликов и защита от дубликатов',
    summary:
      'Добавляйте видеофайлы с устройства по одному или сразу пачкой, а также ролики по ссылке.',
    targetSelector: 'add-btn',
    icon: FolderPlus,
    tips: [
      'Нажмите «Добавить» в правом верхнем углу, чтобы загрузить файлы или указать ссылку.',
      'Задайте название, подпись, хештеги и при необходимости сразу отметьте, где ролик уже выходил.',
      'Кадр проверяет загружаемые файлы по содержимому и предупреждает, если такой ролик уже есть или был в «Истории».',
    ],
    actions: [{ id: 'open_add_video', label: 'Открыть добавление видео', primary: true }],
  },
  {
    id: 'search_filter',
    shortTitle: 'Поиск и фильтры',
    title: 'Поиск, соцсети, сортировка и вид',
    summary:
      'Быстро находите нужный клип по тексту, отбирайте ролики по конкретной соцсети и настраивайте отображение карточек.',
    targetSelector: 'toolbar',
    icon: SlidersHorizontal,
    tips: [
      'Быстрые кнопки под заголовком отбирают ролики по конкретной соцсети или показывают «Все сети».',
      'Строка поиска ищет по названию, описанию и хештегам, а рядом можно выбрать сортировку.',
      'Переключатель справа меняет вид списка: крупные карточки «Сетка», «Список» или компактная таблица.',
    ],
    actions: [{ id: 'focus_filters', label: 'Перейти к фильтрам', primary: true }],
  },
  {
    id: 'random_batch',
    shortTitle: 'Случайный и выбор',
    title: 'Случайный клип и массовые действия',
    summary:
      'Экономьте время, когда нужно быстро выложить следующий ролик или отметить сразу несколько видео.',
    targetSelector: 'random-batch',
    icon: Shuffle,
    tips: [
      'Кнопка «Случайный» моментально открывает случайное ещё не выложенное видео, чтобы сразу его опубликовать.',
      'Кнопка «Выбрать» включает массовое выделение: можно отметить публикацию в соцсети сразу для десятков видео.',
      'В режиме выбора также доступны перенос нескольких роликов в группу и быстрое снятие отметок.',
    ],
    actions: [{ id: 'focus_random_batch', label: 'Показать эти кнопки', primary: true }],
  },
  {
    id: 'player_publish',
    shortTitle: 'Просмотр и публикация',
    title: 'Просмотр видео и отметка соцсетей',
    summary:
      'Нажмите на любую карточку видео, чтобы посмотреть ролик, скопировать подпись, скачать файл и отметить публикацию.',
    targetSelector: 'content',
    icon: Play,
    tips: [
      'В плеере можно в один клик скопировать готовый текст и теги для вставки в пост.',
      'Кнопка «Опубликовать» открывает экран отметки соцсетей и позволяет скачать файл на телефон перед загрузкой в паблик.',
      'После отметки всех соцсетей приложение предложит удалить исходник, сохранив запись в «Историю».',
    ],
    actions: [{ id: 'open_first_video', label: 'Открыть карточку видео', primary: true }],
  },
  {
    id: 'views_history',
    shortTitle: 'Просмотры и История',
    title: 'Просмотры и защитный архив «История»',
    summary:
      'Две специальные вкладки: быстрый возврат к недавним роликам и база уже опубликованных видео.',
    targetSelector: 'tabs',
    icon: History,
    tips: [
      '«Просмотры» хранит список последних открытых вами клипов (из личного хаба и групп) для быстрого возврата.',
      '«История» сохраняет метаданные выложенных и удалённых роликов — даже без файла на диске вы не загрузите дубль повторно.',
    ],
    actions: [
      { id: 'tab_views', label: 'Перейти в «Просмотры»', primary: true },
      { id: 'tab_history', label: 'Перейти в «Историю»' },
    ],
  },
  {
    id: 'groups',
    shortTitle: 'Зашифрованные группы',
    title: 'Общие группы и сквозное шифрование',
    summary:
      'Работайте над публикациями вместе с командой: приглашайте участников и управляйте правами доступа.',
    targetSelector: 'groups-btn',
    icon: Users,
    tips: [
      'Создайте группу с паролем — видеофайлы и описания шифруются локально (AES-256) перед отправкой в облако.',
      'Владелец может гибко выдавать права каждому участнику: загрузка, отметка публикаций, удаление и скачивание.',
      'Видео из личного хаба можно перенести в группу через меню карточки или режим массового выбора.',
    ],
    actions: [{ id: 'open_groups', label: 'Открыть «Группы»', primary: true }],
  },
  {
    id: 'notifications',
    shortTitle: 'Уведомления и пуши',
    title: 'Центр уведомлений и фоновые пуши',
    summary:
      'Получайте мгновенные оповещения о новых видео в группах, приглашениях и изменениях прав.',
    targetSelector: 'notifications-btn',
    icon: Bell,
    tips: [
      'Колокольчик в шапке показывает ленту событий и позволяет быстро перейти в нужную группу.',
      'Если разрешить фоновые push-уведомления и установить приложение на телефон, оповещения будут приходить даже при закрытом приложении.',
    ],
    actions: [{ id: 'open_notifications', label: 'Открыть уведомления', primary: true }],
  },
  {
    id: 'customization',
    shortTitle: 'Стили и фон из фото',
    title: 'Внешний вид, своё фото фона и блоки',
    summary:
      'Настраивайте дизайн под себя: от пресетов вроде «Белого мрамора» и «Стекла» до собственного фото с адаптацией цветов.',
    targetSelector: 'styles-btn',
    icon: Palette,
    tips: [
      'В разделе «Стили» можно загрузить своё фото на фон — интерфейс автоматически подстроит палитру и контраст под картинку.',
      'Настраивайте размытие, затемнение фона, цвет акцента и плотность карточек.',
      'Во вкладке структуры можно менять порядок соцсетей и скрывать или переставлять блоки на главной странице.',
    ],
    actions: [{ id: 'open_styles', label: 'Открыть «Стили»', primary: true }],
  },
  {
    id: 'settings',
    shortTitle: 'Настройки и защита',
    title: 'Облако, соцсети, PIN-код и отклик',
    summary:
      'Управляйте синхронизацией Google, своими площадками для публикаций, звуком, вибрацией и защитой входа.',
    targetSelector: 'settings-btn',
    icon: Settings,
    tips: [
      'Войдите через Google, чтобы очередь видео, настройки и история синхронизировались между телефоном и компьютером.',
      'Добавляйте или убирайте любые соцсети и каналы, а также отключайте звук и виброотклик при желании.',
      'Установите PIN-код автора, чтобы переводить хаб в безопасный режим просмотра перед передачей устройства.',
    ],
    actions: [{ id: 'open_settings', label: 'Открыть «Настройки»', primary: true }],
  },
];

interface AppTutorialModalProps {
  isOpen: boolean;
  isMinimized: boolean;
  stepIndex: number;
  onSelectStep: (index: number) => void;
  onSetMinimized: (minimized: boolean) => void;
  onRunAction: (action: TutorialAspectAction, stepIndex: number) => void;
  onStopTutorial: (completed?: boolean) => void;
}

export function AppTutorialModal({
  isOpen,
  isMinimized,
  stepIndex,
  onSelectStep,
  onSetMinimized,
  onRunAction,
  onStopTutorial,
}: AppTutorialModalProps) {
  const [showIndex, setShowIndex] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setShowIndex(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onStopTutorial(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onStopTutorial]);

  if (!isOpen) return null;

  const safeIndex = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[safeIndex];
  const StepIcon = step.icon;
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TUTORIAL_STEPS.length - 1;
  const progressPercent = Math.round(((safeIndex + 1) / TUTORIAL_STEPS.length) * 100);

  if (isMinimized) {
    return (
      <div
        role="region"
        aria-label="Панель активного обучения"
        className="pointer-events-none fixed inset-x-0 bottom-3 z-[65] flex justify-center px-3"
      >
        <div className="kadr-modal pointer-events-auto flex w-full max-w-xl items-center justify-between gap-2 rounded-2xl border px-3 py-2 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              triggerFeedback('open');
              onSetMinimized(false);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
          >
            <span className="kadr-btn-primary inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
              <StepIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="kadr-muted-text block text-[11px] font-medium tabular-nums">
                Обучение · Шаг {safeIndex + 1} из {TUTORIAL_STEPS.length}
              </span>
              <span className="block truncate text-xs font-semibold">
                {step.shortTitle}
              </span>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerFeedback('open');
                onSetMinimized(false);
              }}
              className="kadr-btn-primary inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">К обучению</span>
              <span className="sm:hidden">Вернуться</span>
            </button>
            {!isLast && (
              <button
                type="button"
                onClick={() => {
                  triggerFeedback('tap');
                  onSelectStep(safeIndex + 1);
                  onSetMinimized(false);
                }}
                aria-label="Следующий шаг"
                title="Следующий шаг"
                className="kadr-control inline-flex h-9 w-9 items-center justify-center rounded-lg border"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerFeedback('tap');
                onStopTutorial(false);
              }}
              aria-label="Остановить обучение"
              title="Остановить обучение"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950/80 whitespace-nowrap"
            >
              <Square className="h-3 w-3 fill-current" />
              <span className="hidden sm:inline">Остановить</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-black/45 px-0 pt-6 pb-0 backdrop-blur-[2px] sm:items-center sm:px-4 sm:py-6 dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-modal-title"
      onClick={() => onStopTutorial(false)}
    >
      <div
        className="kadr-modal flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top progress bar */}
        <div className="h-1 w-full bg-slate-200/70 dark:bg-slate-800">
          <div
            className="kadr-accent-indicator h-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Header */}
        <div className="kadr-divider flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="kadr-btn-primary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              <StepIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="kadr-muted-text flex items-center gap-1.5 text-xs font-medium tabular-nums">
                <span>Обучение</span>
                <span aria-hidden="true">·</span>
                <span>
                  Шаг {safeIndex + 1} из {TUTORIAL_STEPS.length}
                </span>
              </div>
              <h2
                id="tutorial-modal-title"
                className="truncate text-base font-bold sm:text-lg"
              >
                {step.title}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerFeedback('toggle');
                setShowIndex((prev) => !prev);
              }}
              aria-pressed={showIndex}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                showIndex ? 'kadr-btn-primary border-transparent' : 'kadr-control'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Все разделы</span>
              <span className="sm:hidden">Разделы</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFeedback('tap');
                onStopTutorial(false);
              }}
              aria-label="Остановить и закрыть обучение"
              className="kadr-control inline-flex h-10 w-10 items-center justify-center rounded-lg border"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {showIndex ? (
            <div className="space-y-2">
              <p className="kadr-muted-text mb-3 text-xs">
                Выберите любой аспект приложения, чтобы сразу изучить его или перейти к нему:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TUTORIAL_STEPS.map((item, idx) => {
                  const ItemIcon = item.icon;
                  const active = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerFeedback('tap');
                        onSelectStep(idx);
                        setShowIndex(false);
                      }}
                      className={`flex min-h-[52px] items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'kadr-btn-primary border-transparent'
                          : 'kadr-subsurface hover:opacity-90'
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'kadr-control border'
                        }`}
                      >
                        <ItemIcon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[11px] font-medium tabular-nums ${
                            active ? 'text-white/80' : 'kadr-muted-text'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="block truncate text-xs font-semibold">
                          {item.shortTitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed">{step.summary}</p>

              <div className="kadr-subsurface space-y-2.5 rounded-xl border p-3.5 sm:p-4">
                <p className="kadr-muted-text text-xs font-semibold">Как пользоваться</p>
                <ul className="space-y-2.5">
                  {step.tips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed sm:text-[13px]">
                      <span className="kadr-accent-text mt-0.5 font-mono text-[11px] font-semibold tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span className="flex-1">{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Jump to live app feature */}
              {step.actions.length > 0 && (
                <div className="space-y-2">
                  <p className="kadr-muted-text text-xs font-medium">
                    Перейти прямо сейчас в этот раздел приложения:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {step.actions.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => {
                          triggerFeedback('open');
                          onRunAction(action.id, safeIndex);
                        }}
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                          action.primary
                            ? 'kadr-btn-primary'
                            : 'kadr-control border'
                        }`}
                      >
                        <Compass className="h-4 w-4 shrink-0" />
                        <span>{action.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="kadr-modal-band kadr-divider flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              triggerFeedback('tap');
              onStopTutorial(false);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950/80 whitespace-nowrap"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Остановить обучение</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => {
                triggerFeedback('tap');
                setShowIndex(false);
                onSelectStep(safeIndex - 1);
              }}
              className="kadr-control inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Назад</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={() => {
                  triggerFeedback('success');
                  onStopTutorial(true);
                }}
                className="kadr-btn-primary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Завершить</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerFeedback('tap');
                  setShowIndex(false);
                  onSelectStep(safeIndex + 1);
                }}
                className="kadr-btn-primary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap"
              >
                <span>Далее</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { AudioLines, Power, RotateCcw, ShieldCheck, X } from 'lucide-react';
import {
  applySpeakerDspPreset,
  DSP_EQ_LABELS,
  formatDb,
  resetSpeakerDsp,
  setSpeakerDspBand,
  setSpeakerDspEnabled,
  setSpeakerDspLimiter,
  setSpeakerDspParam,
  SPEAKER_DSP_PRESETS,
  useSpeakerDspStore,
} from './speakerDsp';

interface SpeakerDspPanelProps {
  onClose: () => void;
  onUserInteract?: () => void;
}

interface EqFaderProps {
  index: number;
  label: string;
  valueDb: number;
  enabled: boolean;
  onChange: (nextDb: number) => void;
}

function EqFader({ index, label, valueDb, enabled, onChange }: EqFaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const valueFromClientY = useCallback((clientY: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return 0;
    const norm = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    return Math.round((norm * 30 - 15) * 2) / 2;
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange(valueFromClientY(e.clientY));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    onChange(valueFromClientY(e.clientY));
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(15, valueDb + 0.5));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(-15, valueDb - 0.5));
    } else if (e.key === 'Home' || e.key === '0') {
      e.preventDefault();
      onChange(0);
    }
  };

  const pct = ((valueDb + 15) / 30) * 100;
  const fillBottom = valueDb >= 0 ? 50 : pct;
  const fillHeight = Math.abs(pct - 50);

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 select-none">
      <span
        className={`font-mono text-[8.5px] leading-none tabular-nums ${
          Math.abs(valueDb) > 0.01 && enabled
            ? 'font-bold text-blue-600 dark:text-blue-400'
            : 'kadr-muted-text'
        }`}
      >
        {valueDb > 0 ? `+${valueDb % 1 === 0 ? valueDb : valueDb.toFixed(1)}` : valueDb % 1 === 0 ? valueDb : valueDb.toFixed(1)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        data-no-feedback
        aria-label={`Полоса ${label} Гц`}
        aria-valuemin={-15}
        aria-valuemax={15}
        aria-valuenow={valueDb}
        aria-valuetext={formatDb(valueDb)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => onChange(0)}
        className="relative flex h-[96px] w-full cursor-pointer touch-none items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70 sm:h-[108px]"
      >
        {/* Rail */}
        <div className="relative h-full w-[5px] overflow-hidden rounded-full bg-slate-300/80 dark:bg-slate-700/90">
          {/* Center 0 dB tick */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-[1px] -translate-y-1/2 bg-slate-500/60 dark:bg-slate-400/50"
          />
          {/* Active fill from 0 dB */}
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 rounded-full transition-colors ${
              enabled
                ? valueDb >= 0
                  ? 'bg-gradient-to-t from-blue-500 to-cyan-400'
                  : 'bg-gradient-to-b from-amber-500 to-orange-500'
                : 'bg-slate-400/70 dark:bg-slate-500/70'
            }`}
            style={{
              bottom: `${fillBottom}%`,
              height: `${Math.max(fillHeight, 0)}%`,
            }}
          />
        </div>

        {/* Thumb */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 h-3.5 w-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border shadow-sm transition-colors ${
            enabled
              ? 'border-blue-600 bg-white dark:border-blue-400 dark:bg-slate-100'
              : 'border-slate-400 bg-slate-200 dark:border-slate-500 dark:bg-slate-600'
          }`}
          style={{
            bottom: `${pct}%`,
            boxShadow: enabled && Math.abs(valueDb) > 0.01 ? '0 0 8px rgba(59,130,246,0.45)' : undefined,
          }}
        />
      </div>

      <button
        type="button"
        title={`Сбросить ${label} Гц в 0 дБ`}
        onClick={() => onChange(0)}
        className="kadr-muted-text rounded px-0.5 font-mono text-[8.5px] font-semibold leading-none hover:text-slate-900 dark:hover:text-white sm:text-[9px]"
        data-eq-band={index}
      >
        {label}
      </button>
    </div>
  );
}

function buildEqCurvePath(bands: readonly number[]): string {
  const width = 100;
  const height = 40;
  const pts = bands.map((db, i) => {
    const x = (i / (bands.length - 1)) * width;
    const y = height / 2 - (db / 15) * (height * 0.42);
    return { x, y };
  });
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const mx = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C ${mx} ${p0.y.toFixed(2)}, ${mx} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export function SpeakerDspPanel({ onClose, onUserInteract }: SpeakerDspPanelProps) {
  const dsp = useSpeakerDspStore();
  const curvePath = buildEqCurvePath(dsp.bands);

  const interact = () => {
    onUserInteract?.();
  };

  return (
    <div className="kadr-modal absolute inset-x-0 top-full z-40 mt-1.5 max-h-[72vh] space-y-2.5 overflow-y-auto rounded-xl border p-3 shadow-2xl backdrop-blur-md sm:p-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <AudioLines
            className={`h-4 w-4 shrink-0 ${
              dsp.enabled ? 'text-blue-600 dark:text-blue-400' : 'kadr-muted-text'
            }`}
          />
          <div className="min-w-0">
            <span className="block truncate text-xs font-bold leading-tight">
              Аудиопроцессор (DSP)
            </span>
            <span className="kadr-muted-text block truncate text-[10px]">
              10-полосный EQ · Тембр · Стерео · Лимитер
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              interact();
              setSpeakerDspEnabled(!dsp.enabled);
            }}
            aria-pressed={dsp.enabled}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              dsp.enabled
                ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                : 'kadr-control kadr-muted-text'
            }`}
          >
            <Power className="h-3 w-3" />
            <span>{dsp.enabled ? 'Вкл' : 'Выкл'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              interact();
              resetSpeakerDsp();
            }}
            title="Сбросить все настройки в ноль"
            aria-label="Сбросить эквалайзер"
            className="kadr-control flex h-7 w-7 items-center justify-center rounded-md border hover:border-blue-500/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть эквалайзер"
            className="kadr-muted-text flex h-7 w-7 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1">
        {SPEAKER_DSP_PRESETS.map((preset) => {
          const active = dsp.presetId === preset.id && dsp.enabled;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                interact();
                applySpeakerDspPreset(preset.id);
              }}
              className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'border-blue-500/70 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500'
                  : 'kadr-control hover:border-blue-500/45'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        {dsp.presetId === 'custom' && (
          <span className="rounded-md border border-amber-500/60 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
            Свой
          </span>
        )}
      </div>

      {/* Tone Controls (Bass, Treble, Stereo Expand) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="kadr-subsurface space-y-1 rounded-lg border p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold">Бас · 110 Гц</span>
            <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {formatDb(dsp.bassDb)}
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={12}
            step={0.5}
            value={dsp.bassDb}
            aria-label="Бас (110 Гц)"
            onChange={(e) => {
              interact();
              setSpeakerDspParam('bassDb', Number(e.target.value));
            }}
            className="kadr-range h-1.5 w-full cursor-pointer rounded-full bg-black/10 accent-blue-600 dark:bg-white/15 dark:accent-blue-400"
          />
        </div>

        <div className="kadr-subsurface space-y-1 rounded-lg border p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold">Верха · 8 кГц</span>
            <span className="font-mono font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
              {formatDb(dsp.trebleDb)}
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={12}
            step={0.5}
            value={dsp.trebleDb}
            aria-label="Высокие частоты (8 кГц)"
            onChange={(e) => {
              interact();
              setSpeakerDspParam('trebleDb', Number(e.target.value));
            }}
            className="kadr-range h-1.5 w-full cursor-pointer rounded-full bg-black/10 accent-cyan-600 dark:bg-white/15 dark:accent-cyan-400"
          />
        </div>

        <div className="kadr-subsurface space-y-1 rounded-lg border p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold">Стерео сцена</span>
            <span className="font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {dsp.stereoExpand === 0
                ? 'Норма'
                : dsp.stereoExpand < 0
                  ? `${dsp.stereoExpand}%`
                  : `+${dsp.stereoExpand}%`}
            </span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            step={5}
            value={dsp.stereoExpand}
            aria-label="Расширение стерео"
            onChange={(e) => {
              interact();
              setSpeakerDspParam('stereoExpand', Number(e.target.value));
            }}
            className="kadr-range h-1.5 w-full cursor-pointer rounded-full bg-black/10 accent-indigo-600 dark:bg-white/15 dark:accent-indigo-400"
          />
        </div>
      </div>

      {/* 10-band Graphic EQ with live curve preview */}
      <div className="kadr-subsurface rounded-lg border p-2 sm:p-2.5">
        <div className="relative mb-1.5 h-8 w-full overflow-hidden rounded bg-slate-950/85 dark:bg-slate-950/90">
          <svg
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <line
              x1="0"
              y1="20"
              x2="100"
              y2="20"
              stroke="rgba(148,163,184,0.35)"
              strokeWidth="0.6"
              strokeDasharray="2 2"
            />
            <path
              d={`${curvePath} L 100 40 L 0 40 Z`}
              fill={dsp.enabled ? 'rgba(59,130,246,0.22)' : 'rgba(148,163,184,0.12)'}
            />
            <path
              d={curvePath}
              fill="none"
              stroke={dsp.enabled ? '#38bdf8' : '#94a3b8'}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
          <span className="pointer-events-none absolute right-1.5 top-1 font-mono text-[8.5px] font-semibold uppercase tracking-wide text-slate-400">
            ±15 дБ
          </span>
        </div>

        <div className="flex items-stretch justify-between gap-0.5 sm:gap-1">
          {DSP_EQ_LABELS.map((freqLabel, idx) => (
            <EqFader
              key={freqLabel}
              index={idx}
              label={freqLabel}
              valueDb={dsp.bands[idx]}
              enabled={dsp.enabled}
              onChange={(val) => {
                interact();
                setSpeakerDspBand(idx, val);
              }}
            />
          ))}
        </div>
      </div>

      {/* Preamp & Anti-clipping Limiter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="kadr-subsurface flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5">
          <span className="shrink-0 text-[10px] font-semibold">Преамп</span>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={dsp.preampDb}
            aria-label="Преамп (усиление)"
            onChange={(e) => {
              interact();
              setSpeakerDspParam('preampDb', Number(e.target.value));
            }}
            className="kadr-range h-1.5 min-w-0 flex-1 cursor-pointer rounded-full bg-black/10 accent-amber-500 dark:bg-white/15 dark:accent-amber-400"
          />
          <span className="w-11 shrink-0 text-right font-mono text-[10px] font-bold tabular-nums">
            {formatDb(dsp.preampDb)}
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={dsp.limiter}
          onClick={() => {
            interact();
            setSpeakerDspLimiter(!dsp.limiter);
          }}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] font-semibold transition-colors ${
            dsp.limiter
              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'kadr-control kadr-muted-text'
          }`}
          title="Мягкий лимитер защищает звук от перегрузки и хрипа при усилении баса и преампа"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Лимитер {dsp.limiter ? 'вкл' : 'выкл'}</span>
        </button>
      </div>
    </div>
  );
}

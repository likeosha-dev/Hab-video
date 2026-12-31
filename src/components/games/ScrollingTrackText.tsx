import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

interface ScrollingTrackTextProps {
  text: string;
  className?: string;
  title?: string;
}

export function ScrollingTrackText({
  text,
  className = '',
  title,
}: ScrollingTrackTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const containerW = container.getBoundingClientRect().width || container.clientWidth;
      const innerW = Math.max(inner.scrollWidth, inner.getBoundingClientRect().width);
      const diff = Math.ceil(innerW - containerW);
      const next = diff > 1 ? diff + 6 : 0;
      setOverflowPx((prev) => (prev === next ? prev : next));
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
      };
    }
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(inner);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [text]);

  const isScrolling = overflowPx > 0;
  const durationSec = isScrolling
    ? Math.max(5.5, Math.min(26, Number((overflowPx / 26 + 3.2).toFixed(2))))
    : 0;

  const marqueeStyle = isScrolling
    ? ({
        '--kadr-marquee-shift': `-${overflowPx}px`,
        '--kadr-marquee-duration': `${durationSec}s`,
      } as CSSProperties)
    : undefined;

  return (
    <span
      ref={containerRef}
      title={title ?? text}
      className={`block min-w-0 overflow-hidden whitespace-nowrap ${className}`}
    >
      <span
        key={isScrolling ? `${text}:${overflowPx}` : 'static'}
        ref={innerRef}
        style={marqueeStyle}
        className={`inline-block whitespace-nowrap ${
          isScrolling ? 'kadr-text-marquee motion-reduce:animate-none' : ''
        }`}
      >
        {text}
      </span>
    </span>
  );
}

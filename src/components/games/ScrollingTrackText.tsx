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

    const measure = () => {
      const diff = Math.ceil(inner.scrollWidth - container.clientWidth);
      const next = diff > 2 ? diff + 4 : 0;
      setOverflowPx((prev) => (prev === next ? prev : next));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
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
          isScrolling
            ? 'animate-[kadrTextMarquee_var(--kadr-marquee-duration,7s)_ease-in-out_infinite] will-change-transform motion-reduce:animate-none'
            : ''
        }`}
      >
        {text}
      </span>
    </span>
  );
}

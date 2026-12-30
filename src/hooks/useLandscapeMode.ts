import { useEffect, useState } from 'react';

export interface LandscapeState {
  /** True whenever viewport width exceeds height. */
  isLandscape: boolean;
  /**
   * True when viewport is landscape AND vertically constrained (rotated phones,
   * tablets with keyboard, short split windows <= 620px tall).
   */
  isCompactLandscape: boolean;
  viewportW: number;
  viewportH: number;
}

function readLandscapeState(): LandscapeState {
  if (typeof window === 'undefined') {
    return { isLandscape: false, isCompactLandscape: false, viewportW: 1280, viewportH: 800 };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isLandscape = w > h && w >= 480;
  const isCompactLandscape = isLandscape && h <= 620;
  return { isLandscape, isCompactLandscape, viewportW: w, viewportH: h };
}

export function useLandscapeMode(): LandscapeState {
  const [state, setState] = useState<LandscapeState>(readLandscapeState);

  useEffect(() => {
    const update = () => {
      const next = readLandscapeState();
      setState((prev) =>
        prev.isLandscape === next.isLandscape &&
        prev.isCompactLandscape === next.isCompactLandscape &&
        prev.viewportW === next.viewportW &&
        prev.viewportH === next.viewportH
          ? prev
          : next,
      );
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return state;
}

import type { PhotoPalette } from '../types/customization';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 29, g: 78, b: 216 };
  const num = parseInt(clean, 16);
  if (!Number.isFinite(num)) return { r: 29, g: 78, b: 216 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  const t = clamp(weightB, 0, 1);
  return {
    r: Math.round(a.r * (1 - t) + b.r * t),
    g: Math.round(a.g * (1 - t) + b.g * t),
    b: Math.round(a.b * (1 - t) + b.b * t),
  };
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const linear = (c: number) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function colorDistance(a: Rgb, b: Rgb): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function rgba({ r, g, b }: Rgb, alpha: number): string {
  return `rgba(${clamp(Math.round(r), 0, 255)}, ${clamp(Math.round(g), 0, 255)}, ${clamp(Math.round(b), 0, 255)}, ${clamp(alpha, 0, 1).toFixed(2)})`;
}

function normalizeAccentForMode(hex: string, isDark: boolean): {
  accent: Rgb;
  accentHex: string;
  hoverHex: string;
  textHex: string;
} {
  const raw = hexToRgb(hex);
  const hsl = rgbToHsl(raw);

  // Boost very dull shades slightly while keeping monochrome photos refined
  const targetSat = hsl.s < 0.08 ? hsl.s : clamp(hsl.s, 0.34, 0.88);
  const targetLight = isDark ? clamp(hsl.l, 0.5, 0.64) : clamp(hsl.l, 0.34, 0.48);
  const tuned = hslToRgb({ h: hsl.h, s: targetSat, l: targetLight });

  const white: Rgb = { r: 255, g: 255, b: 255 };
  const ink: Rgb = { r: 15, g: 23, b: 42 };
  const contrastWhite = contrastRatio(tuned, white);
  const contrastInk = contrastRatio(tuned, ink);
  const textRgb = contrastWhite >= 4.2 || contrastWhite >= contrastInk ? white : ink;

  const hoverHsl = rgbToHsl(tuned);
  const hoverRgb = hslToRgb({
    h: hoverHsl.h,
    s: hoverHsl.s,
    l: clamp(isDark ? hoverHsl.l + 0.08 : hoverHsl.l - 0.07, 0.2, 0.82),
  });

  return {
    accent: tuned,
    accentHex: rgbToHex(tuned),
    hoverHex: rgbToHex(hoverRgb),
    textHex: rgbToHex(textRgb),
  };
}

export const PHOTO_PALETTE_VERSION = 2;

export function buildPhotoPalette(
  dominantHex: string,
  swatches: string[],
  isDark: boolean,
  selectedSwatchIndex: number = 0,
  cardTransparency: number = 32,
): PhotoPalette {
  const safeSwatches = swatches.length > 0 ? swatches : [dominantHex];
  const idx = clamp(selectedSwatchIndex, 0, safeSwatches.length - 1);
  const chosenRawHex = safeSwatches[idx] ?? safeSwatches[0];
  const dominantRgb = hexToRgb(dominantHex);

  const { accent, accentHex, hoverHex, textHex: accentTextHex } = normalizeAccentForMode(
    chosenRawHex,
    isDark,
  );

  // Blend primary photo atmosphere with selected swatch so cards, header, and borders harmonize visibly
  const atmosphereRgb = mixRgb(dominantRgb, accent, 0.28);
  const atmHsl = rgbToHsl(atmosphereRgb);
  const isMonochrome = atmHsl.s < 0.08;
  const surfaceAlpha = clamp(1 - cardTransparency / 100, 0.2, 0.92);

  if (isDark) {
    const sat = isMonochrome ? atmHsl.s : clamp(atmHsl.s * 0.88, 0.24, 0.58);
    const bgRgb = hslToRgb({ h: atmHsl.h, s: sat, l: 0.08 });
    const surfaceBase = hslToRgb({ h: atmHsl.h, s: sat, l: 0.14 });
    const surfaceAltBase = hslToRgb({ h: atmHsl.h, s: sat, l: 0.19 });
    const surfaceTintBase = hslToRgb({ h: atmHsl.h, s: clamp(sat * 1.05, 0, 0.62), l: 0.23 });
    const controlBase = hslToRgb({ h: atmHsl.h, s: clamp(sat * 0.92, 0, 0.54), l: 0.20 });
    const controlHoverBase = hslToRgb({ h: atmHsl.h, s: sat, l: 0.27 });
    const headerBase = hslToRgb({ h: atmHsl.h, s: sat, l: 0.11 });
    const modalBase = hslToRgb({ h: atmHsl.h, s: sat, l: 0.13 });
    const borderTint = mixRgb(
      hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0.06 : clamp(atmHsl.s, 0.25, 0.72), l: 0.72 }),
      accent,
      0.42,
    );
    const textTint = mixRgb(
      { r: 248, g: 250, b: 252 },
      hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0 : clamp(atmHsl.s, 0.1, 0.45), l: 0.94 }),
      0.28,
    );
    const mutedTint = mixRgb(
      { r: 203, g: 213, b: 225 },
      hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0 : clamp(atmHsl.s, 0.12, 0.52), l: 0.78 }),
      0.44,
    );

    return {
      version: PHOTO_PALETTE_VERSION,
      isDark: true,
      dominantHex,
      accentHex,
      accentHoverHex: hoverHex,
      accentSoftHex: rgba(accent, 0.22),
      accentTextHex,
      swatches: safeSwatches,
      bgHex: rgbToHex(bgRgb),
      surfaceRgba: rgba(surfaceBase, surfaceAlpha),
      surfaceAltRgba: rgba(surfaceAltBase, clamp(surfaceAlpha * 0.9, 0.18, 0.92)),
      surfaceTintRgba: rgba(surfaceTintBase, clamp(surfaceAlpha * 0.94, 0.2, 0.94)),
      modalBgRgba: rgba(modalBase, clamp(surfaceAlpha + 0.2, 0.72, 0.95)),
      controlBgRgba: rgba(controlBase, clamp(surfaceAlpha + 0.08, 0.3, 0.92)),
      controlHoverRgba: rgba(controlHoverBase, clamp(surfaceAlpha + 0.2, 0.44, 0.96)),
      headerBgRgba: rgba(headerBase, clamp(surfaceAlpha + 0.16, 0.6, 0.92)),
      rowHoverRgba: rgba(borderTint, 0.1),
      selectedBgRgba: rgba(accent, 0.24),
      borderRgba: rgba(borderTint, 0.28),
      borderStrongRgba: rgba(borderTint, 0.46),
      textHex: rgbToHex(textTint),
      mutedHex: rgbToHex(mutedTint),
    };
  }

  const satLight = isMonochrome ? atmHsl.s : clamp(atmHsl.s * 0.78, 0.2, 0.52);
  const bgRgb = hslToRgb({ h: atmHsl.h, s: satLight, l: 0.92 });
  const surfaceBase = hslToRgb({ h: atmHsl.h, s: clamp(satLight * 0.95, 0, 0.48), l: 0.95 });
  const surfaceAltBase = hslToRgb({ h: atmHsl.h, s: satLight, l: 0.90 });
  const surfaceTintBase = hslToRgb({ h: atmHsl.h, s: clamp(satLight * 1.05, 0, 0.54), l: 0.86 });
  const controlBase = hslToRgb({ h: atmHsl.h, s: clamp(satLight * 0.82, 0, 0.42), l: 0.96 });
  const controlHoverBase = hslToRgb({ h: atmHsl.h, s: satLight, l: 0.90 });
  const headerBase = hslToRgb({ h: atmHsl.h, s: clamp(satLight * 0.95, 0, 0.48), l: 0.94 });
  const modalBase = hslToRgb({ h: atmHsl.h, s: clamp(satLight * 0.88, 0, 0.45), l: 0.96 });
  const borderTint = mixRgb(
    hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0.08 : clamp(atmHsl.s, 0.22, 0.65), l: 0.36 }),
    accent,
    0.36,
  );
  const textTint = mixRgb(
    { r: 15, g: 23, b: 42 },
    hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0 : clamp(atmHsl.s, 0.1, 0.48), l: 0.14 }),
    0.38,
  );
  const mutedTint = mixRgb(
    { r: 71, g: 85, b: 105 },
    hslToRgb({ h: atmHsl.h, s: isMonochrome ? 0 : clamp(atmHsl.s, 0.1, 0.48), l: 0.34 }),
    0.46,
  );

  return {
    version: PHOTO_PALETTE_VERSION,
    isDark: false,
    dominantHex,
    accentHex,
    accentHoverHex: hoverHex,
    accentSoftHex: rgba(accent, 0.15),
    accentTextHex,
    swatches: safeSwatches,
    bgHex: rgbToHex(bgRgb),
    surfaceRgba: rgba(surfaceBase, surfaceAlpha),
    surfaceAltRgba: rgba(surfaceAltBase, clamp(surfaceAlpha * 0.92, 0.22, 0.92)),
    surfaceTintRgba: rgba(surfaceTintBase, clamp(surfaceAlpha * 0.94, 0.24, 0.94)),
    modalBgRgba: rgba(modalBase, clamp(surfaceAlpha + 0.22, 0.78, 0.96)),
    controlBgRgba: rgba(controlBase, clamp(surfaceAlpha + 0.12, 0.36, 0.95)),
    controlHoverRgba: rgba(controlHoverBase, clamp(surfaceAlpha + 0.24, 0.52, 0.98)),
    headerBgRgba: rgba(headerBase, clamp(surfaceAlpha + 0.18, 0.72, 0.94)),
    rowHoverRgba: rgba(accent, 0.08),
    selectedBgRgba: rgba(accent, 0.16),
    borderRgba: rgba(borderTint, 0.22),
    borderStrongRgba: rgba(borderTint, 0.38),
    textHex: rgbToHex(textTint),
    mutedHex: rgbToHex(mutedTint),
  };
}

function analyzeImageData(
  imageData: ImageData,
  cardTransparency: number,
  selectedSwatchIndex: number = 0,
): PhotoPalette {
  const { data } = imageData;
  const totalPixels = data.length / 4;

  let lumSum = 0;
  let luma601Sum = 0;
  let validCount = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  interface Bucket {
    count: number;
    score: number;
    satSum: number;
    rSum: number;
    gSum: number;
    bSum: number;
  }

  const BUCKET_COUNT = 24;
  const buckets: Bucket[] = Array.from({ length: BUCKET_COUNT }, () => ({
    count: 0,
    score: 0,
    satSum: 0,
    rSum: 0,
    gSum: 0,
    bSum: 0,
  }));

  for (let i = 0; i < totalPixels; i += 1) {
    const idx = i * 4;
    const alpha = data[idx + 3];
    if (alpha < 128) continue;

    const rgb: Rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    const lum = relativeLuminance(rgb);
    const luma601 = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    const hsl = rgbToHsl(rgb);

    lumSum += lum;
    luma601Sum += luma601;
    rSum += rgb.r;
    gSum += rgb.g;
    bSum += rgb.b;
    validCount += 1;

    // Bin vibrant/expressive colors by hue + lightness band
    if (hsl.l > 0.07 && hsl.l < 0.93) {
      const hueBin = Math.floor(((hsl.h % 360) / 360) * 18) % 18;
      const bucketIdx = hsl.s < 0.14 ? 18 + Math.min(5, Math.floor(hsl.l * 6)) : hueBin;
      const lightnessBoost = 1 - Math.abs(hsl.l - 0.5) * 1.1;
      const weight = (0.25 + hsl.s * 2.2) * Math.max(0.2, lightnessBoost);

      const b = buckets[bucketIdx];
      b.count += 1;
      b.score += weight;
      b.satSum += hsl.s;
      b.rSum += rgb.r;
      b.gSum += rgb.g;
      b.bSum += rgb.b;
    }
  }

  const avgLum = validCount > 0 ? lumSum / validCount : 0.2;
  const avgLuma601 = validCount > 0 ? luma601Sum / validCount : 0.35;
  const isDark = avgLuma601 < 0.47 || avgLum < 0.21;

  const avgRgb: Rgb =
    validCount > 0
      ? { r: rSum / validCount, g: gSum / validCount, b: bSum / validCount }
      : { r: 30, g: 41, b: 59 };

  // Pick dominant atmospheric color weighted by both area and saturation (avoids muddy grey averages)
  const dominantBucket = buckets
    .filter((b) => b.count > 0)
    .map((b) => {
      const avgSat = b.satSum / b.count;
      return {
        areaScore: b.count * (0.45 + avgSat * 1.4),
        rgb: { r: b.rSum / b.count, g: b.gSum / b.count, b: b.bSum / b.count },
      };
    })
    .sort((a, b) => b.areaScore - a.areaScore)[0];

  const dominantRgb: Rgb = dominantBucket
    ? mixRgb(dominantBucket.rgb, avgRgb, 0.25)
    : avgRgb;
  const dominantHex = rgbToHex(dominantRgb);

  const candidates = buckets
    .filter((b) => b.count > 0)
    .map((b) => ({
      score: b.score,
      rgb: { r: b.rSum / b.count, g: b.gSum / b.count, b: b.bSum / b.count },
    }))
    .sort((a, b) => b.score - a.score);

  const pickedRgbs: Rgb[] = [];
  for (const cand of candidates) {
    if (pickedRgbs.length >= 5) break;
    const tooClose = pickedRgbs.some((existing) => colorDistance(existing, cand.rgb) < 48);
    if (!tooClose) {
      pickedRgbs.push(cand.rgb);
    }
  }

  if (pickedRgbs.length === 0) {
    pickedRgbs.push(dominantRgb);
  }

  const swatches = pickedRgbs.map((rgb) => rgbToHex(rgb));

  return buildPhotoPalette(
    dominantHex,
    swatches,
    isDark,
    selectedSwatchIndex,
    cardTransparency,
  );
}

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    el.src = objectUrl;
  });
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

export async function extractPaletteFromPhotoUrl(
  dataUrl: string,
  cardTransparency: number = 22,
  selectedSwatchIndex: number = 0,
): Promise<PhotoPalette> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Не удалось загрузить изображение фона'));
    el.src = dataUrl;
  });

  const analysisCanvas = document.createElement('canvas');
  analysisCanvas.width = 72;
  analysisCanvas.height = 72;
  const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });
  if (!analysisCtx) {
    throw new Error('Не удалось проанализировать цвета изображения.');
  }
  analysisCtx.drawImage(img, 0, 0, 72, 72);
  const imageData = analysisCtx.getImageData(0, 0, 72, 72);
  return analyzeImageData(imageData, cardTransparency, selectedSwatchIndex);
}

export async function processCustomBackgroundPhoto(
  file: File,
  cardTransparency: number = 22,
): Promise<{ dataUrl: string; palette: PhotoPalette }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите файл изображения (JPG, PNG, WebP).');
  }

  const source = await loadImageSource(file);
  try {
    const MAX_DIM = 1080;
    const scale = Math.min(1, MAX_DIM / Math.max(source.width || 1, source.height || 1));
    const targetW = Math.max(1, Math.round(source.width * scale));
    const targetH = Math.max(1, Math.round(source.height * scale));

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = targetW;
    exportCanvas.height = targetH;
    const exportCtx = exportCanvas.getContext('2d');
    if (!exportCtx) {
      throw new Error('Браузер не поддерживает обработку изображения.');
    }
    source.draw(exportCtx, targetW, targetH);

    // Prefer compact WebP if supported, otherwise JPEG
    let dataUrl = exportCanvas.toDataURL('image/webp', 0.84);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = exportCanvas.toDataURL('image/jpeg', 0.84);
    }

    // Downsample for fast pixel palette extraction
    const analysisCanvas = document.createElement('canvas');
    analysisCanvas.width = 72;
    analysisCanvas.height = 72;
    const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });
    if (!analysisCtx) {
      throw new Error('Не удалось проанализировать цвета изображения.');
    }
    analysisCtx.drawImage(exportCanvas, 0, 0, 72, 72);
    const imageData = analysisCtx.getImageData(0, 0, 72, 72);
    const palette = analyzeImageData(imageData, cardTransparency, 0);

    return { dataUrl, palette };
  } finally {
    source.cleanup();
  }
}

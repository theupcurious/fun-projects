// WCAG relative luminance + contrast ratio helpers

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "");
  if (clean.length !== 6 && clean.length !== 3) return null;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hex1: string, hex2: string): number {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

export interface ContrastWarning {
  pair: string;
  ratio: number;
  min: number;
  message: string;
}

// --- HSL utilities for palette inversion ---

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 0, l: 0 };
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * Math.max(0, Math.min(1, color)))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function setLightness(hex: string, targetL: number, satScale = 1): string {
  const { h, s } = hexToHsl(hex);
  return hslToHex(h, Math.min(100, s * satScale), targetL);
}

export interface ColorPaletteForInvert {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
}

/**
 * Derive an inverted palette: light→dark or dark→light.
 * Structural colors (bg, surface, text, border) are remapped to new lightness
 * ranges while preserving hue. Brand colors (primary, secondary, accent) are
 * kept but adjusted if they'd lack contrast against the new background.
 */
export function invertPalette(
  colors: ColorPaletteForInvert,
  toDark: boolean
): ColorPaletteForInvert {
  const bgHsl = hexToHsl(colors.background);
  const surfHsl = hexToHsl(colors.surface);

  let newColors: ColorPaletteForInvert;

  if (toDark) {
    newColors = {
      background: setLightness(colors.background, 5, 0.4),
      surface: setLightness(colors.surface, 10 + (surfHsl.l - bgHsl.l) * 0.1, 0.5),
      text: setLightness(colors.text, 94),
      textMuted: setLightness(colors.textMuted, 52),
      border: setLightness(colors.border, 18, 0.5),
      primary: colors.primary,
      secondary: colors.secondary,
      accent: colors.accent,
    };
  } else {
    newColors = {
      background: setLightness(colors.background, 98),
      surface: setLightness(colors.surface, 95 - (bgHsl.l - surfHsl.l) * 0.1),
      text: setLightness(colors.text, 8),
      textMuted: setLightness(colors.textMuted, 42),
      border: setLightness(colors.border, 88),
      primary: colors.primary,
      secondary: colors.secondary,
      accent: colors.accent,
    };
  }

  const newBg = newColors.background;
  for (const key of ["primary", "secondary", "accent"] as const) {
    const ratio = contrastRatio(newColors[key], newBg);
    if (ratio < 3) {
      const { h, s } = hexToHsl(newColors[key]);
      newColors[key] = ensureContrast(hslToHex(h, s, toDark ? 65 : 35), newBg, 3);
    }
  }
  // Muted text is body copy: hold it to AA in the derived theme too.
  newColors.textMuted = ensureContrast(newColors.textMuted, newBg, 4.5);

  return newColors;
}

/** Lightness (0–100) of a hex color in HSL space. */
export function lightnessOf(hex: string): number {
  return hexToHsl(hex).l;
}

/** Relative luminance in [0, 1]. */
export function relativeLuminance(hex: string): number {
  return luminance(hex);
}

/**
 * Return the color closest to `fg` (same hue and saturation, nearest lightness)
 * that reaches `min` contrast against `bg`. Tries moving away from the
 * background first, then the other direction; falls back to black or white.
 */
export function ensureContrast(fg: string, bg: string, min: number): string {
  if (contrastRatio(fg, bg) >= min) return fg;
  const { h, s, l } = hexToHsl(fg);
  const bgIsLight = luminance(bg) > 0.18;
  const directions = bgIsLight ? [-1, 1] : [1, -1];

  for (const dir of directions) {
    const end = dir < 0 ? 0 : 100;
    const endHex = hslToHex(h, s, end);
    if (contrastRatio(endHex, bg) < min) continue;
    // Binary search for the smallest lightness change that passes.
    let lo = l;
    let hi = end;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(hslToHex(h, s, mid), bg) >= min) hi = mid;
      else lo = mid;
    }
    return hslToHex(h, s, hi);
  }
  return contrastRatio("#000000", bg) >= contrastRatio("#ffffff", bg) ? "#000000" : "#ffffff";
}

/** Pick the most readable color for text on `bg`, preferring the palette's own colors. */
export function bestTextOn(bg: string, preferred: string[], min = 4.5): string {
  for (const c of preferred) {
    if (contrastRatio(c, bg) >= min) return c;
  }
  const candidates = [...preferred, "#ffffff", "#000000"];
  return candidates.reduce((best, c) => (contrastRatio(c, bg) > contrastRatio(best, bg) ? c : best));
}

export interface ContrastCheck {
  id: "text-bg" | "text-surface" | "muted-bg" | "muted-surface" | "onprimary-primary" | "primary-bg";
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  min: number;
  pass: boolean;
}

interface CheckablePalette {
  primary: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  onPrimary?: string;
}

/** Every WCAG AA pair Vibe checks, pass or fail. */
export function contrastChecks(colors: CheckablePalette): ContrastCheck[] {
  const onPrimary = colors.onPrimary ?? bestTextOn(colors.primary, [colors.background, colors.text]);
  const defs: Omit<ContrastCheck, "ratio" | "pass">[] = [
    { id: "text-bg", label: "Text on background", fg: colors.text, bg: colors.background, min: 4.5 },
    { id: "text-surface", label: "Text on surface", fg: colors.text, bg: colors.surface, min: 4.5 },
    { id: "muted-bg", label: "Muted text on background", fg: colors.textMuted, bg: colors.background, min: 4.5 },
    { id: "muted-surface", label: "Muted text on surface", fg: colors.textMuted, bg: colors.surface, min: 3 },
    { id: "onprimary-primary", label: "Button text on primary", fg: onPrimary, bg: colors.primary, min: 4.5 },
    { id: "primary-bg", label: "Primary on background", fg: colors.primary, bg: colors.background, min: 3 },
  ];
  return defs.map((d) => {
    const ratio = Math.round(contrastRatio(d.fg, d.bg) * 100) / 100;
    return { ...d, ratio, pass: ratio >= d.min };
  });
}

/**
 * Nudge lightness (keeping hue and saturation) until every check passes.
 * Backgrounds are left alone; foreground tokens move.
 */
export function autoFixContrast<T extends CheckablePalette>(colors: T): T {
  const next = { ...colors };
  next.primary = ensureContrast(next.primary, next.background, 3);
  // Text must clear both background and surface.
  next.text = ensureContrast(ensureContrast(next.text, next.background, 4.5), next.surface, 4.5);
  next.textMuted = ensureContrast(ensureContrast(next.textMuted, next.background, 4.5), next.surface, 3);
  const currentOn = next.onPrimary ?? bestTextOn(next.primary, [next.background, next.text]);
  if (contrastRatio(currentOn, next.primary) < 4.5) {
    const best = bestTextOn(next.primary, [next.background, next.text]);
    if (contrastRatio(best, next.primary) >= 4.5) {
      if (next.onPrimary !== undefined) next.onPrimary = best;
    } else {
      // Even black/white can't clear 4.5: darken or lighten primary itself.
      next.primary = ensureContrast(next.primary, best, 4.5);
      if (next.onPrimary !== undefined) next.onPrimary = best;
    }
  }
  return next;
}

export function checkPaletteContrast(colors: CheckablePalette): ContrastWarning[] {
  return contrastChecks(colors)
    .filter((c) => !c.pass)
    .map((c) => ({
      pair: c.label,
      ratio: Math.round(c.ratio * 10) / 10,
      min: c.min,
      message: `${c.label}: ${Math.round(c.ratio * 10) / 10}:1 (needs ${c.min}:1)`,
    }));
}

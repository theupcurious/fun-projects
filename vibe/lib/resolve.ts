import type {
  BorderWeight,
  ColorPalette,
  DesignLanguage,
  MotionFeel,
  ResolvedDesign,
  ResolvedPalette,
  ShadowStyle,
  SpacingDensity,
  TokenGroup,
  ToneProfile,
} from "./types";
import { bestTextOn, ensureContrast, hexToHsl, hexToRgb, hslToHex, invertPalette } from "./contrast";
import { getBrief, toneForPreset } from "./design-brief";

/**
 * The single source of truth for "what the design actually looks like".
 *
 * Stored tokens are authored at `toneBaseline`. The brief's tone sliders apply
 * the *difference* from that baseline as visual deltas, so a preset loaded at
 * its own tone resolves to exactly its stored tokens. Groups the user edited by
 * hand (`toneLocks`) ignore the deltas.
 */

const SPACING_ORDER: SpacingDensity[] = ["generous", "default", "compact"];
const SPACING_SCALE: Record<SpacingDensity, number> = { compact: 0.6, default: 1, generous: 1.4 };
const BORDER_ORDER: BorderWeight[] = ["none", "hairline", "medium", "heavy"];

export const MOTION_TOKENS: Record<MotionFeel, { duration: number; easing: string; description: string }> = {
  snappy: { duration: 120, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", description: "fast, precise transitions that never make users wait" },
  editorial: { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)", description: "slow, composed fades and slides with a long ease-out" },
  playful: { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)", description: "springy motion with a slight overshoot" },
  none: { duration: 0, easing: "linear", description: "no decorative motion; state changes are instant" },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function toneBaselineOf(lang: DesignLanguage): ToneProfile {
  if (lang.toneBaseline) return lang.toneBaseline;
  if (lang.presetId) return toneForPreset(lang.presetId);
  return getBrief(lang).tone;
}

export function toneDelta(lang: DesignLanguage): ToneProfile {
  const tone = getBrief(lang).tone;
  const base = toneBaselineOf(lang);
  return {
    energy: tone.energy - base.energy,
    warmth: tone.warmth - base.warmth,
    structure: tone.structure - base.structure,
    maturity: tone.maturity - base.maturity,
    density: tone.density - base.density,
  };
}

function isLocked(lang: DesignLanguage, group: TokenGroup) {
  return lang.toneLocks?.includes(group) ?? false;
}

function mixHex(a: string, b: string, w: number): string {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  if (!pa || !pb) return a;
  const m = (x: number, y: number) => Math.round(x + (y - x) * w).toString(16).padStart(2, "0");
  return `#${m(pa.r, pb.r)}${m(pa.g, pb.g)}${m(pa.b, pb.b)}`;
}

/**
 * Temperature: mix neutrals toward a warm (amber) or cool (slate-blue) tint of
 * the same lightness. Mixing in RGB never sweeps through unrelated hues.
 */
function shiftTemperature(hex: string, delta: number, strength: number): string {
  if (delta === 0) return hex;
  const { l } = hexToHsl(hex);
  const tint = delta > 0 ? hslToHex(34, 75, l) : hslToHex(214, 60, l);
  return mixHex(hex, tint, (Math.abs(delta) / 4) * 0.4 * strength);
}

/** Energy: push saturation and separation from the background. */
function shiftEnergy(hex: string, delta: number, bg: string): string {
  if (delta === 0) return hex;
  const { h, s, l } = hexToHsl(hex);
  const bgL = hexToHsl(bg).l;
  const away = l >= bgL ? 1 : -1;
  if (s < 6) {
    // Monochrome brand colors: energy becomes contrast only.
    return hslToHex(h, s, clamp(l + away * delta * 4, 0, 100));
  }
  return hslToHex(h, clamp(s * (1 + delta * 0.14), 0, 100), clamp(l + away * delta * 2.5, 4, 96));
}

function applyColorTone(colors: ColorPalette, d: ToneProfile): ColorPalette {
  const next = { ...colors };
  for (const key of ["background", "surface", "border"] as const) {
    next[key] = shiftTemperature(colors[key], d.warmth, 1);
  }
  next.textMuted = shiftTemperature(colors.textMuted, d.warmth, 0.7);
  next.text = shiftTemperature(colors.text, d.warmth, 0.35);
  for (const key of ["primary", "accent", "secondary"] as const) {
    next[key] = shiftEnergy(colors[key], key === "secondary" ? d.energy * 0.5 : d.energy, next.background);
  }
  if (d.energy !== 0) {
    // Energetic languages draw firmer dividers; calm ones let them recede.
    const b = hexToHsl(next.border);
    const toward = hexToHsl(next.text).l > b.l ? 1 : -1;
    next.border = hslToHex(b.h, b.s, clamp(b.l + toward * d.energy * 4, 0, 100));
  }
  return next;
}

function derivePalette(colors: ColorPalette, mode: DesignLanguage["mode"]): ResolvedPalette {
  const bg = colors.background;
  const onPrimary = colors.onPrimary ?? bestTextOn(colors.primary, [bg, colors.text]);
  const status = (hue: number, sat: number) => {
    const seed = hslToHex(hue, sat, mode === "dark" ? 58 : 40);
    return ensureContrast(seed, bg, 3);
  };
  return {
    ...colors,
    onPrimary,
    success: colors.success ?? status(148, 55),
    warning: colors.warning ?? status(36, 90),
    error: colors.error ?? status(4, 72),
  };
}

export function deriveMotion(lang: DesignLanguage): MotionFeel {
  if (lang.motion) return lang.motion;
  const { tone } = getBrief(lang);
  if (tone.energy >= 3 && tone.maturity <= 1) return "playful";
  if (tone.structure >= 3) return "snappy";
  if (tone.maturity >= 3 || tone.energy <= 1) return "editorial";
  return tone.energy >= 3 ? "playful" : "snappy";
}

/** The stored palette for the mode this design is not currently in. */
export function altPaletteOf(lang: DesignLanguage): ColorPalette {
  return lang.altColors ?? invertPalette(lang.colors, lang.mode === "light");
}

/**
 * Switch light ↔ dark without losing anything: the two palettes swap places,
 * so flipping back returns the exact colors you left.
 */
export function withMode(lang: DesignLanguage, mode: DesignLanguage["mode"]): DesignLanguage {
  if (mode === lang.mode) return lang;
  return { ...lang, mode, colors: altPaletteOf(lang), altColors: lang.colors, toneBaseline: toneBaselineOf(lang) };
}

export function resolveDesign(lang: DesignLanguage): ResolvedDesign {
  const d = toneDelta(lang);
  const tone = (c: ColorPalette) => (isLocked(lang, "color") ? c : applyColorTone(c, d));
  const colors = derivePalette(tone(lang.colors), lang.mode);
  const alt = derivePalette(tone(altPaletteOf(lang)), lang.mode === "dark" ? "light" : "dark");

  const typography = { ...lang.typography };
  if (!isLocked(lang, "type")) {
    // One whole step per notch so every slider move is visible.
    typography.bodySize = clamp(typography.bodySize - d.density, 13, 20);
    // Premium reads lighter and more tracked; approachable reads heavier and tighter.
    typography.headingWeight = clamp(typography.headingWeight - d.maturity * 100, 300, 900);
    typography.letterSpacing = clamp(typography.letterSpacing + d.maturity, -3, 6);
  }

  const shape = { ...lang.shape };
  let spacingScale = SPACING_SCALE[shape.spacingDensity];
  if (!isLocked(lang, "shape")) {
    shape.borderRadius = clamp(shape.borderRadius - d.structure * 3, 0, 24);
    const bIdx = BORDER_ORDER.indexOf(shape.borderWeight);
    // Utilitarian adds rule weight; expressive sheds it (never below hairline unless borderless already).
    const floor = bIdx === 0 ? 0 : 1;
    // When radius is already at its limit, borders carry the whole notch.
    const radiusStuck = shape.borderRadius === lang.shape.borderRadius;
    const bShift = radiusStuck ? Math.sign(d.structure) : Math.trunc(d.structure / 2);
    shape.borderWeight = BORDER_ORDER[clamp(bIdx + bShift + (bIdx === 0 && d.structure > 0 && !radiusStuck ? 1 : 0), floor, 3)];
    if (d.structure === 0) shape.borderWeight = lang.shape.borderWeight;
    if (radiusStuck && d.structure > 0 && bIdx === 3) {
      // Fully squared and ruled already: utilitarian drops decorative shadow instead.
      const order: ShadowStyle[] = ["none", "subtle", "elevated", "dramatic"];
      shape.shadowStyle = order[clamp(order.indexOf(shape.shadowStyle) - d.structure, 0, 3)];
    }
    const sIdx = SPACING_ORDER.indexOf(shape.spacingDensity);
    shape.spacingDensity = SPACING_ORDER[clamp(sIdx + Math.trunc(d.density / 2), 0, 2)];
    spacingScale = clamp(SPACING_SCALE[lang.shape.spacingDensity] * (1 - d.density * 0.09), 0.5, 1.7);
  }

  return {
    ...lang,
    colors,
    pair: lang.mode === "dark" ? { light: alt, dark: colors } : { light: colors, dark: alt },
    typography,
    shape,
    motion: deriveMotion(lang),
    spacingScale: Math.round(spacingScale * 100) / 100,
  };
}

/** Which token groups are currently being moved by tone (non-zero delta and unlocked). */
export function toneDrivenGroups(lang: DesignLanguage): TokenGroup[] {
  const d = toneDelta(lang);
  const groups: TokenGroup[] = [];
  if ((d.warmth || d.energy) && !isLocked(lang, "color")) groups.push("color");
  if ((d.density || d.maturity) && !isLocked(lang, "type")) groups.push("type");
  if ((d.structure || d.density) && !isLocked(lang, "shape")) groups.push("shape");
  return groups;
}

/**
 * The user edited a raw token in `group`: store the new values and lock the
 * group so tone sliders stop moving it. Callers pass values derived from the
 * resolved design, so what the user saw is what gets stored.
 */
export function lockGroup(lang: DesignLanguage, group: TokenGroup): DesignLanguage {
  const locks = lang.toneLocks ?? [];
  if (locks.includes(group)) return lang;
  return { ...lang, toneLocks: [...locks, group] };
}

/** Re-link a group to tone. Restores the preset's tokens for that group when there is one. */
export function unlockGroup(lang: DesignLanguage, group: TokenGroup, presetValues?: DesignLanguage): DesignLanguage {
  const next: DesignLanguage = { ...lang, toneLocks: (lang.toneLocks ?? []).filter((g) => g !== group) };
  if (presetValues) {
    // The preset may be authored in the other mode (after a light/dark toggle).
    if (group === "color") {
      const same = presetValues.mode === lang.mode;
      next.colors = same ? presetValues.colors : invertPalette(presetValues.colors, lang.mode === "dark");
      // The preset's own palette is the authored version of whichever side it belongs to.
      next.altColors = same ? undefined : presetValues.colors;
    }
    if (group === "type") next.typography = presetValues.typography;
    if (group === "shape") next.shape = presetValues.shape;
  }
  return next;
}

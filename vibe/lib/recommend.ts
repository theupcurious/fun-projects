import type { ColorPalette, DesignBrief, DesignLanguage, PresetId, ProjectType, ThemeMode } from "./types";
import { PRESETS, toneForPreset, type Preset } from "./presets";
import { autoFixContrast, hexToHsl, invertPalette } from "./contrast";
import { TONE_AXES } from "./design-brief";

/**
 * Ranks the presets against a brief. Score = tone distance + project fit +
 * avoidance penalties computed from each preset's actual tokens (so new
 * presets are scored without hand-kept lists).
 */

const PROJECT_FIT: Record<ProjectType, Partial<Record<PresetId, number>>> = {
  landing: { startup: 1, saas: 0.5, studio: 1, editorial: 0.5, playful: 0.5, luxury: 0.5 },
  dashboard: { dashboard: 2, corporate: 1, monochrome: 1, minimal: 1, neon: 0.5, cyberpunk: 0.5 },
  portfolio: { studio: 1.5, editorial: 1, minimal: 1, monochrome: 1, brutalist: 1, luxury: 0.5 },
  tool: { dashboard: 1, minimal: 1, neon: 1, studio: 1, monochrome: 0.5, cyberpunk: 0.5 },
  content: { editorial: 2, organic: 1, handcraft: 1, minimal: 0.5, luxury: 0.5, retro: 0.5 },
  commerce: { luxury: 1.5, organic: 1, minimal: 1, handcraft: 1, candy: 0.5, editorial: 0.5 },
};

function isPurpleBlue(hex: string) {
  const { h, s } = hexToHsl(hex);
  return s > 30 && h >= 220 && h <= 290;
}
function isCorporateBlue(hex: string) {
  const { h, s } = hexToHsl(hex);
  return s > 35 && h >= 200 && h <= 235;
}
function isBeige(hex: string) {
  const { h, s, l } = hexToHsl(hex);
  return l > 85 && s > 8 && s < 45 && h >= 25 && h <= 55;
}

function avoidancePenalty(preset: Preset, avoid: string[]): { penalty: number; hits: string[] } {
  const v = preset.values;
  const fonts = [v.typography.headingFont, v.typography.bodyFont];
  const checks: Record<string, boolean> = {
    "purple-gradients": isPurpleBlue(v.colors.primary) || isPurpleBlue(v.colors.secondary),
    "corporate-blue": isCorporateBlue(v.colors.primary),
    glassmorphism: v.components.cardStyle === "glass",
    "white-card-grid": v.mode === "light" && v.components.cardStyle === "elevated" && hexToHsl(v.colors.surface).l > 96,
    "inter-everywhere": fonts.some((f) => /^(Inter|Roboto|Arial|Helvetica)$/i.test(f)),
    "beige-minimalism": isBeige(v.colors.background) && v.shape.shadowStyle === "none",
    "overly-playful": v.shape.borderRadius >= 16 || ["Lobster", "Righteous", "Nunito"].some((f) => fonts.includes(f)),
    "ai-saas-default": preset.id === "saas" || (v.shape.borderRadius >= 10 && v.shape.shadowStyle === "subtle" && isPurpleBlue(v.colors.primary)),
  };
  const hits = avoid.filter((a) => checks[a]);
  return { penalty: hits.length * 2.2, hits };
}

export interface Recommendation {
  preset: Preset;
  score: number;
  /** 0–100, for display. */
  match: number;
  reasons: string[];
}

export function rankPresets(brief: DesignBrief, mode: ThemeMode): Recommendation[] {
  const results = PRESETS.map((preset) => {
    const tone = toneForPreset(preset.id);
    const dist = Math.sqrt(TONE_AXES.reduce((sum, a) => sum + (tone[a.key] - brief.tone[a.key]) ** 2, 0));
    const fit = PROJECT_FIT[brief.projectType][preset.id] ?? 0;
    const { penalty, hits } = avoidancePenalty(preset, brief.avoidances);
    const modeBonus = preset.values.mode === mode ? 0.4 : 0;
    const score = dist - fit * 0.9 + penalty - modeBonus;

    const reasons: string[] = [];
    const close = TONE_AXES.filter((a) => Math.abs(tone[a.key] - brief.tone[a.key]) <= 1).map((a) => a.label.toLowerCase());
    if (close.length >= 3) reasons.push(`Matches your ${close.slice(0, 3).join(", ")}`);
    else if (close.length > 0) reasons.push(`Close on ${close.join(" and ")}`);
    if (fit >= 1) reasons.push(`Strong fit for this project type`);
    if (hits.length) reasons.push(`Note: touches “${hits.join(", ")}”`);
    else if (brief.avoidances.length) reasons.push("Clears your avoid list");
    return { preset, score, reasons };
  }).sort((a, b) => a.score - b.score);

  const best = results[0]?.score ?? 0;
  const worst = results[results.length - 1]?.score ?? 1;
  return results.map((r) => ({
    ...r,
    match: Math.round(96 - ((r.score - best) / Math.max(0.01, worst - best)) * 50),
  }));
}

/**
 * Build the design for a chosen preset: theme mode, optional image palette,
 * and the user's tone (applied as deltas by the resolver).
 */
export function buildDesign(presetId: PresetId, brief: DesignBrief, mode: ThemeMode, palette?: ColorPalette | null): DesignLanguage {
  const preset = PRESETS.find((p) => p.id === presetId)!;
  const design: DesignLanguage = { ...preset.values, designBrief: brief, toneBaseline: toneForPreset(presetId) };
  if (mode !== design.mode) {
    design.mode = mode;
    design.altColors = design.colors; // the preset's own palette stays the companion theme
    design.colors = invertPalette(design.colors, mode === "dark");
  }
  if (palette) {
    // The palette was extracted for one theme; flip it if the user changed theme since.
    const paletteIsDark = hexToHsl(palette.background).l < 50;
    const fitted = paletteIsDark === (mode === "dark") ? palette : invertPalette(palette, mode === "dark");
    design.colors = autoFixContrast(fitted);
    design.altColors = fitted === palette ? undefined : autoFixContrast(palette);
    // The image palette is hand-picked color: tone sliders shouldn't recolor it,
    // while keeping presetId preserves typography/shape direction metadata.
    design.toneLocks = ["color"];
  }
  return design;
}

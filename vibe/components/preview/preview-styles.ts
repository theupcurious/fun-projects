import type { ResolvedDesign } from "@/lib/types";
import { SHADOW_CSS_MAP } from "@/lib/types";
import { hexToHsl, hslToHex } from "@/lib/contrast";
import type React from "react";

export const BORDER_WIDTH = { none: "0px", hairline: "1px", medium: "2px", heavy: "3px" } as const;

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ControlState = "default" | "hover" | "focus" | "disabled" | "error";

/** Slightly darker (light mode) or lighter (dark mode) version of a color, for hover. */
export function hoverShade(hex: string, mode: ResolvedDesign["mode"]): string {
  const { h, s, l } = hexToHsl(hex);
  return hslToHex(h, s, Math.max(0, Math.min(100, l + (mode === "dark" ? 7 : -7))));
}

export function alpha(hex: string, a: number): string {
  const clean = hex.trim();
  const full = /^#[0-9a-f]{3}$/i.test(clean)
    ? `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
    : clean.slice(0, 7);
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${full}${v}`;
}

export function focusRing(lang: ResolvedDesign): React.CSSProperties {
  return { outline: `2px solid ${lang.colors.primary}`, outlineOffset: "2px" };
}

export function headingStyle(extra?: React.CSSProperties): React.CSSProperties {
  return {
    fontFamily: "var(--vp-heading-font)",
    fontWeight: "var(--vp-heading-weight)" as unknown as number,
    letterSpacing: "var(--vp-letter-spacing)",
    textTransform: "var(--vp-heading-transform)" as React.CSSProperties["textTransform"],
    fontStyle: "var(--vp-heading-style)" as React.CSSProperties["fontStyle"],
    color: "var(--vp-text)",
    lineHeight: 1.15,
    margin: 0,
    ...extra,
  };
}

export function sp(px: number): string {
  return `calc(${px}px * var(--vp-spacing))`;
}

export function borderLine(lang: ResolvedDesign): string {
  return lang.shape.borderWeight === "none" ? "none" : `var(--vp-border-width) solid var(--vp-border)`;
}

/** The language's main button treatment (from components.buttonStyle). */
export function getButtonStyles(lang: ResolvedDesign, state: ControlState = "default"): React.CSSProperties {
  const { components, colors, shape } = lang;
  const borderW = BORDER_WIDTH[shape.borderWeight] === "0px" ? "1px" : BORDER_WIDTH[shape.borderWeight];
  const hovered = state === "hover";
  let style: React.CSSProperties;

  switch (components.buttonStyle) {
    case "filled":
      style = {
        background: hovered ? hoverShade(colors.primary, lang.mode) : colors.primary,
        color: colors.onPrimary,
        border: "none",
        borderRadius: "var(--vp-radius)",
        padding: "6px 14px",
      };
      break;
    case "outline":
      style = {
        background: hovered ? alpha(colors.primary, 0.1) : "transparent",
        color: colors.primary,
        border: `${borderW} solid ${colors.primary}`,
        borderRadius: "var(--vp-radius)",
        padding: "6px 14px",
      };
      break;
    case "ghost":
      style = {
        background: hovered ? alpha(colors.primary, 0.12) : alpha(colors.primary, 0.06),
        color: colors.primary,
        border: "none",
        borderRadius: "var(--vp-radius)",
        padding: "6px 14px",
      };
      break;
    case "underline":
      style = {
        background: "transparent",
        color: colors.primary,
        border: "none",
        borderRadius: 0,
        padding: "4px 0",
        borderBottom: `${hovered ? 2 : 1}px solid ${colors.primary}`,
      };
      break;
  }
  return withState({ ...style, fontSize: "inherit", fontFamily: "inherit", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }, lang, state);
}

export function getSecondaryButtonStyles(lang: ResolvedDesign, variant: ButtonVariant = "secondary", state: ControlState = "default"): React.CSSProperties {
  if (variant === "primary") return getButtonStyles(lang, state);
  const { colors } = lang;
  const hovered = state === "hover";
  const base: React.CSSProperties =
    variant === "secondary"
      ? {
          background: hovered ? alpha(colors.text, 0.06) : "transparent",
          color: colors.text,
          border: `${lang.shape.borderWeight === "none" ? "1px" : "var(--vp-border-width)"} solid ${colors.border}`,
        }
      : {
          background: hovered ? alpha(colors.text, 0.08) : "transparent",
          color: colors.text,
          border: "none",
        };
  return withState(
    {
      ...base,
      borderRadius: "var(--vp-radius)",
      padding: "6px 14px",
      fontSize: "inherit",
      fontFamily: "inherit",
      fontWeight: 500,
      cursor: "pointer",
      whiteSpace: "nowrap",
    },
    lang,
    state
  );
}

function withState(style: React.CSSProperties, lang: ResolvedDesign, state: ControlState): React.CSSProperties {
  if (state === "focus") return { ...style, ...focusRing(lang) };
  if (state === "disabled") return { ...style, opacity: 0.45, cursor: "not-allowed" };
  return style;
}

export function getCardStyle(lang: ResolvedDesign): React.CSSProperties {
  const { colors, shape } = lang;
  switch (lang.components.cardStyle) {
    case "flat":
      return { background: colors.surface, border: "none", borderRadius: "var(--vp-radius)", boxShadow: "none" };
    case "bordered":
      return {
        background: colors.surface,
        border: `${shape.borderWeight === "none" ? "1px" : "var(--vp-border-width)"} solid var(--vp-border)`,
        borderRadius: "var(--vp-radius)",
        boxShadow: "none",
      };
    case "elevated":
      return {
        background: colors.surface,
        border: "none",
        borderRadius: "var(--vp-radius)",
        boxShadow: SHADOW_CSS_MAP[shape.shadowStyle] !== "none" ? SHADOW_CSS_MAP[shape.shadowStyle] : SHADOW_CSS_MAP.elevated,
      };
    case "glass":
      return {
        background: alpha(colors.surface, 0.8),
        border: `var(--vp-border-width) solid ${alpha(colors.border, 0.33)}`,
        borderRadius: "var(--vp-radius)",
        backdropFilter: "blur(12px)",
        boxShadow: SHADOW_CSS_MAP[shape.shadowStyle],
      };
  }
}

export function getInputStyle(lang: ResolvedDesign, state: ControlState = "default"): React.CSSProperties {
  const { colors } = lang;
  const lineColor = state === "error" ? colors.error : state === "focus" ? colors.primary : "var(--vp-border)";
  const lineW = lang.shape.borderWeight === "none" ? "1px" : "var(--vp-border-width)";
  const base: React.CSSProperties = {
    padding: "8px 12px",
    fontSize: "inherit",
    fontFamily: "inherit",
    outline: "none",
    color: colors.text,
    background: colors.surface,
    minWidth: 0,
    width: "100%",
    boxSizing: "border-box",
  };
  let style: React.CSSProperties;
  switch (lang.components.inputStyle) {
    case "underline":
      style = { ...base, background: "transparent", border: "none", borderBottom: `${lineW} solid ${lineColor}`, borderRadius: 0, padding: "8px 0" };
      break;
    case "bordered":
      style = { ...base, border: `${lineW} solid ${lineColor}`, borderRadius: "var(--vp-radius)" };
      break;
    case "filled":
      style = {
        ...base,
        border: state === "default" || state === "disabled" ? `${lineW} solid transparent` : `${lineW} solid ${lineColor}`,
        borderRadius: "var(--vp-radius)",
        background: alpha(colors.text, 0.06),
      };
      break;
  }
  if (state === "focus") style.boxShadow = `0 0 0 3px ${alpha(colors.primary, 0.22)}`;
  if (state === "disabled") style.opacity = 0.5;
  return style;
}

/** Small status / tag pill tinted with `color`. */
export function pillStyle(color: string, lang: ResolvedDesign, solid = false): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "2px 8px",
    borderRadius: `min(999px, calc(var(--vp-radius) * 2 + 2px))`,
    fontSize: "0.75em",
    fontWeight: 600,
    lineHeight: 1.6,
    whiteSpace: "nowrap",
    background: solid ? color : alpha(color, lang.mode === "dark" ? 0.2 : 0.12),
    color: solid ? lang.colors.onPrimary : color,
  };
}

export function linkStyle(lang: ResolvedDesign, color?: string): React.CSSProperties {
  return {
    color: color ?? lang.colors.textMuted,
    textDecoration: lang.components.linkTreatment === "underline" ? "underline" : "none",
    textUnderlineOffset: "3px",
    cursor: "pointer",
  };
}

export function linkSuffix(lang: ResolvedDesign): string {
  return lang.components.linkTreatment === "arrow" ? " →" : "";
}

export function monoStyle(extra?: React.CSSProperties): React.CSSProperties {
  return { fontFamily: "var(--vp-mono-font)", fontSize: "0.85em", ...extra };
}

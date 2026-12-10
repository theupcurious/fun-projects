"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ResolvedDesign } from "@/lib/types";
import { SHADOW_CSS_MAP } from "@/lib/types";
import { getFontByName } from "@/lib/fonts";
import { MOTION_TOKENS } from "@/lib/resolve";
import { BORDER_WIDTH } from "./preview-styles";

const PreviewWidthContext = createContext<number>(1200);

/** Width of the enclosing preview frame in px (not the browser window). */
export function usePreviewWidth(): number {
  return useContext(PreviewWidthContext);
}

/** True when the frame is phone-sized: templates collapse to one column. */
export function useNarrow(): boolean {
  return usePreviewWidth() < 640;
}

export function buildCSSVars(lang: ResolvedDesign): React.CSSProperties {
  const { colors, typography, shape } = lang;
  const headingMeta = getFontByName(typography.headingFont);
  const bodyMeta = getFontByName(typography.bodyFont);
  const monoMeta = getFontByName(typography.monoFont);
  const motion = MOTION_TOKENS[lang.motion];

  return {
    "--vp-primary": colors.primary,
    "--vp-on-primary": colors.onPrimary,
    "--vp-secondary": colors.secondary,
    "--vp-accent": colors.accent,
    "--vp-bg": colors.background,
    "--vp-surface": colors.surface,
    "--vp-text": colors.text,
    "--vp-text-muted": colors.textMuted,
    "--vp-border": colors.border,
    "--vp-success": colors.success,
    "--vp-warning": colors.warning,
    "--vp-error": colors.error,
    "--vp-heading-font": headingMeta?.family ?? `'${typography.headingFont}', sans-serif`,
    "--vp-body-font": bodyMeta?.family ?? `'${typography.bodyFont}', sans-serif`,
    "--vp-mono-font": monoMeta?.family ?? `'${typography.monoFont}', monospace`,
    "--vp-heading-weight": String(typography.headingWeight),
    "--vp-body-size": `${typography.bodySize}px`,
    "--vp-letter-spacing": `${(typography.letterSpacing * 0.02).toFixed(2)}em`,
    "--vp-heading-transform": typography.headingTransform === "uppercase" ? "uppercase" : "none",
    "--vp-heading-style": typography.headingTransform === "italic" ? "italic" : "normal",
    "--vp-radius": `${shape.borderRadius}px`,
    "--vp-shadow": SHADOW_CSS_MAP[shape.shadowStyle],
    "--vp-border-width": BORDER_WIDTH[shape.borderWeight],
    "--vp-spacing": String(lang.spacingScale),
    "--vp-motion-duration": `${Math.max(motion.duration, 1)}ms`,
    "--vp-motion-easing": motion.easing,
  } as React.CSSProperties;
}

interface PreviewFrameProps {
  lang: ResolvedDesign;
  children: React.ReactNode;
  /** Scroll inside the frame (default) or let the parent size it. */
  scroll?: boolean;
  className?: string;
  label?: string;
}

export function PreviewFrame({ lang, children, scroll = true, className, label }: PreviewFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1200);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-vibe-preview
      aria-label={label}
      style={{
        ...buildCSSVars(lang),
        background: "var(--vp-bg)",
        color: "var(--vp-text)",
        fontFamily: "var(--vp-body-font)",
        fontSize: "var(--vp-body-size)",
        lineHeight: 1.5,
        containerType: "inline-size",
      }}
      className={`chrome-literal relative w-full ${scroll ? "h-full overflow-y-auto" : ""} ${className ?? ""}`}
    >
      <style>{`
  [data-vibe-preview] *, [data-vibe-preview] *::before, [data-vibe-preview] *::after { box-sizing: border-box; }
  [data-vibe-preview] * {
    transition: background-color var(--vp-motion-duration) var(--vp-motion-easing), color var(--vp-motion-duration) var(--vp-motion-easing), border-color var(--vp-motion-duration) var(--vp-motion-easing), box-shadow var(--vp-motion-duration) var(--vp-motion-easing), border-radius var(--vp-motion-duration) var(--vp-motion-easing);
  }
  [data-vibe-preview] button { font: inherit; }
  [data-vibe-preview] p, [data-vibe-preview] h1, [data-vibe-preview] h2, [data-vibe-preview] h3, [data-vibe-preview] h4 { margin: 0; }
`}</style>
      <PreviewWidthContext.Provider value={width}>{children}</PreviewWidthContext.Provider>
    </div>
  );
}

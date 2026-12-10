"use client";

import type { DesignLanguage, PresetId, ResolvedDesign } from "@/lib/types";
import { PRESETS } from "@/lib/presets";
import { toneForPreset } from "@/lib/design-brief";
import { resolveDesign } from "@/lib/resolve";
import { GENERIC_DEFAULT } from "@/lib/generic-default";
import { buildCSSVars } from "@/components/preview/preview-frame";
import {
  getButtonStyles,
  getCardStyle,
  getInputStyle,
  getSecondaryButtonStyles,
  headingStyle,
  pillStyle,
} from "@/components/preview/preview-styles";

function resolveAtOwnTone(values: DesignLanguage, id: PresetId): ResolvedDesign {
  return resolveDesign({ ...values, toneBaseline: toneForPreset(id) });
}

/** Every preset resolved once, at its own tone (identical to its stored tokens). */
export const RESOLVED_PRESETS: Record<PresetId, ResolvedDesign> = Object.fromEntries(
  PRESETS.map((p) => [p.id, resolveAtOwnTone(p.values, p.id)])
) as Record<PresetId, ResolvedDesign>;

export const RESOLVED_GENERIC: ResolvedDesign = resolveDesign(GENERIC_DEFAULT);

/** Heading + body fonts of every preset and the generic default, for the Welcome screen. */
export const WELCOME_FONTS: string[] = [
  ...new Set([...Object.values(RESOLVED_PRESETS), RESOLVED_GENERIC].flatMap((l) => [l.typography.headingFont, l.typography.bodyFont])),
];

/** Root style that makes the shared preview helpers (CSS vars) work outside PreviewFrame. */
export function vignetteRoot(lang: ResolvedDesign): React.CSSProperties {
  return {
    ...buildCSSVars(lang),
    background: "var(--vp-bg)",
    color: "var(--vp-text)",
    fontFamily: "var(--vp-body-font)",
    lineHeight: 1.45,
  };
}

// Short on purpose: a long fade between a light and a dark direction passes
// through a muddy mid-gray where text loses contrast.
const MORPH = "background-color 150ms ease-out, color 150ms ease-out, border-color 150ms ease-out, border-radius 150ms ease-out, box-shadow 150ms ease-out";

/**
 * A tiny slice of interface in a preset's real tokens: heading, badge, and an
 * input + button strip. Purely decorative: no interactive elements, so it can
 * sit inside a card that is itself a button.
 */
export function PresetVignette({ lang, title }: { lang: ResolvedDesign; title: string }) {
  const { colors } = lang;
  return (
    <div aria-hidden className="p-4" style={{ ...vignetteRoot(lang), fontSize: 12 }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="truncate" style={headingStyle({ fontSize: 19 })}>
          {title}
        </div>
        <span style={{ ...pillStyle(colors.accent, lang), fontSize: 10, flexShrink: 0 }}>New</span>
      </div>
      <div className="p-2.5" style={{ ...getCardStyle(lang), padding: 10 }}>
        <div className="mb-2 flex gap-1.5" style={{ color: colors.textMuted, fontSize: 11 }}>
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colors.primary, marginTop: 4 }} />
          <span className="truncate">Shipping update ready to send</span>
        </div>
        <div className="flex items-center gap-2">
          <div style={{ ...getInputStyle(lang), padding: lang.components.inputStyle === "underline" ? "5px 0" : "5px 8px", color: colors.textMuted }}>
            you@studio.co
          </div>
          <div style={{ ...getButtonStyles(lang), padding: lang.components.buttonStyle === "underline" ? "4px 0" : "5px 10px" }}>Send</div>
        </div>
      </div>
    </div>
  );
}

/** Larger hero mock: nav, headline, body, two cards and actions. */
export function HeroMock({ lang, headline }: { lang: ResolvedDesign; headline: string }) {
  const { colors } = lang;
  const t = (extra?: React.CSSProperties): React.CSSProperties => ({ transition: MORPH, ...extra });
  return (
    <div aria-hidden className="overflow-hidden" style={{ ...vignetteRoot(lang), fontSize: 13, transition: MORPH }}>
      <div className="flex items-center justify-between px-5 py-3" style={t({ borderBottom: `1px solid ${colors.border}` })}>
        <span style={headingStyle({ fontSize: 15 })}>Northwind</span>
        <span className="flex items-center gap-4" style={{ color: colors.textMuted, fontSize: 12 }}>
          <span>Product</span>
          <span>Pricing</span>
          <span style={t({ ...getButtonStyles(lang), fontSize: 12 })}>Sign up</span>
        </span>
      </div>
      <div className="px-5 pb-5 pt-6">
        <span style={t({ ...pillStyle(colors.accent, lang), fontSize: 10 })}>Now in beta</span>
        <div className="mt-3" style={headingStyle({ fontSize: 30, lineHeight: 1.05 })}>
          {headline}
        </div>
        <p className="mt-2 max-w-[34ch]" style={{ color: colors.textMuted }}>
          Plan launches, track every handoff and ship with the whole team in one place.
        </p>
        <div className="mt-4 flex items-center gap-2">
          <div style={{ ...getInputStyle(lang), maxWidth: 190, color: colors.textMuted, transition: MORPH }}>you@company.com</div>
          <div style={t(getButtonStyles(lang))}>Get started</div>
          <div style={t(getSecondaryButtonStyles(lang, "ghost"))}>Watch demo</div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[
            ["Roadmaps", "Quarter view", colors.primary],
            ["Handoffs", "12 waiting", colors.secondary],
          ].map(([title, meta, dot]) => (
            <div key={title} style={t({ ...getCardStyle(lang), padding: 12 })}>
              <div className="mb-2 h-1.5 w-8" style={t({ background: dot, borderRadius: "var(--vp-radius)" })} />
              <div style={headingStyle({ fontSize: 14 })}>{title}</div>
              <div style={{ color: colors.textMuted, fontSize: 11 }}>{meta}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

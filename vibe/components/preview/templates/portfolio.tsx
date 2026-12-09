"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import { SiteFooter, SiteNav } from "./landing";
import { alpha, borderLine, getButtonStyles, headingStyle, linkStyle, linkSuffix, monoStyle, sp } from "../preview-styles";

const CASES = [
  { title: "Field Atlas", role: "Brand system, web", year: "2026", outcome: "3× newsletter signups" },
  { title: "Halden Coffee", role: "Packaging, identity", year: "2025", outcome: "Stocked in 40 cafés" },
  { title: "Oslo Transit Lab", role: "Product design", year: "2024", outcome: "Shipped to 1.2M riders" },
  { title: "Quiet Hours", role: "Editorial direction", year: "2023", outcome: "Type Directors Club merit" },
];

export function PortfolioTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();

  return (
    <div>
      <SiteNav lang={lang} brand={c.brand} links={c.nav} cta={c.navCta} />

      <section style={{ padding: `${sp(56)} ${sp(28)} ${sp(40)}`, display: "grid", gridTemplateColumns: narrow ? "1fr" : "1.4fr 1fr", gap: sp(28), alignItems: "end", borderBottom: borderLine(lang) }}>
        <h1 style={headingStyle({ fontSize: "clamp(2rem, 7cqi, 4rem)", lineHeight: 1.02 })}>{c.headline}</h1>
        <div>
          <p style={{ color: colors.textMuted, lineHeight: 1.65, marginBottom: 16 }}>{c.subhead}</p>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <button style={{ ...getButtonStyles(lang), padding: "9px 20px" }}>{c.primaryCta}</button>
            <a style={linkStyle(lang, colors.text)}>{c.secondaryCta}{linkSuffix(lang)}</a>
          </div>
        </div>
      </section>

      {/* Selected work: asymmetric */}
      <section style={{ padding: `${sp(32)} ${sp(28)}`, display: "grid", gridTemplateColumns: narrow ? "1fr" : "1.3fr 1fr", gap: sp(20) }}>
        {CASES.slice(0, 2).map((cs, i) => (
          <article key={cs.title}>
            <div
              style={{
                aspectRatio: i === 0 ? "4 / 3" : "3 / 4",
                maxHeight: narrow ? 260 : undefined,
                width: "100%",
                borderRadius: "var(--vp-radius)",
                background: i === 0 ? colors.primary : colors.surface,
                border: i === 0 ? "none" : `1px solid ${colors.border}`,
                position: "relative",
                overflow: "hidden",
                marginBottom: 12,
              }}
            >
              <div style={{ position: "absolute", inset: "18%", border: `2px solid ${i === 0 ? alpha(colors.onPrimary, 0.6) : colors.accent}`, borderRadius: i === 0 ? "50%" : "var(--vp-radius)" }} />
              <div style={headingStyle({ position: "absolute", left: 16, bottom: 14, color: i === 0 ? colors.onPrimary : colors.text, fontSize: "1.2em" })}>{cs.title}</div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82em" }}>
              <span>{cs.role}</span>
              <span style={monoStyle({ color: colors.textMuted })}>{cs.year}</span>
            </div>
          </article>
        ))}
      </section>

      {/* Case index */}
      <section style={{ padding: `0 ${sp(28)} ${sp(40)}` }}>
        <div style={{ fontSize: "0.72em", textTransform: "uppercase", letterSpacing: "0.12em", color: colors.textMuted, marginBottom: 8 }}>{c.sectionTitle}</div>
        {CASES.map((cs) => (
          <div
            key={cs.title}
            style={{
              display: "grid",
              gridTemplateColumns: narrow ? "1fr auto" : "1.2fr 1fr 1fr 60px",
              gap: 12,
              padding: `${sp(14)} 0`,
              borderTop: `1px solid ${colors.border}`,
              alignItems: "baseline",
            }}
          >
            <span style={headingStyle({ fontSize: "1.05em" })}>{cs.title}</span>
            {!narrow && <span style={{ fontSize: "0.85em", color: colors.textMuted }}>{cs.role}</span>}
            {!narrow && <span style={{ fontSize: "0.85em" }}>{cs.outcome}</span>}
            <span style={monoStyle({ color: colors.textMuted, textAlign: "right" })}>{cs.year}</span>
          </div>
        ))}
      </section>

      <section style={{ background: colors.surface, padding: `${sp(36)} ${sp(28)}`, borderTop: borderLine(lang) }}>
        <div style={headingStyle({ fontSize: "clamp(1.2rem, 3.4cqi, 1.8rem)", fontStyle: "italic", textTransform: "none", maxWidth: 640 })}>&ldquo;{c.quote}&rdquo;</div>
      </section>

      <SiteFooter lang={lang} brand={c.brand} links={c.footerLinks} />
    </div>
  );
}

"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import {
  borderLine,
  getButtonStyles,
  getCardStyle,
  getInputStyle,
  getSecondaryButtonStyles,
  headingStyle,
  linkStyle,
  linkSuffix,
  sp,
} from "../preview-styles";

const ICONS = ["◈", "⊕", "⊞"];

export function SiteNav({ lang, brand, links, cta }: { lang: ResolvedDesign; brand: string; links: string[]; cta: string }) {
  const narrow = useNarrow();
  return (
    <nav
      style={{
        background: lang.colors.background,
        borderBottom: borderLine(lang),
        padding: `${sp(14)} ${sp(24)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      <div style={headingStyle({ fontSize: "1.1em" })}>{brand}</div>
      <div style={{ display: "flex", gap: sp(20), alignItems: "center" }}>
        {!narrow &&
          links.map((item) => (
            <a key={item} style={{ ...linkStyle(lang), fontSize: "0.85em" }}>
              {item}
              {linkSuffix(lang)}
            </a>
          ))}
        {narrow ? (
          <span aria-hidden style={{ fontSize: "1.3em", color: lang.colors.text }}>≡</span>
        ) : (
          <button style={{ ...getButtonStyles(lang), fontSize: "0.8em" }}>{cta}</button>
        )}
      </div>
    </nav>
  );
}

export function SiteFooter({ lang, brand, links }: { lang: ResolvedDesign; brand: string; links: string[] }) {
  return (
    <footer
      style={{
        background: lang.colors.surface,
        borderTop: borderLine(lang),
        padding: `${sp(20)} ${sp(24)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
      }}
    >
      <div style={headingStyle({ fontSize: "0.85em" })}>{brand}</div>
      <div style={{ display: "flex", gap: 20 }}>
        {links.map((link) => (
          <a key={link} style={{ ...linkStyle(lang), fontSize: "0.8em" }}>
            {link}
            {linkSuffix(lang)}
          </a>
        ))}
      </div>
      <div style={{ color: lang.colors.textMuted, fontSize: "0.78em" }}>© 2026 {brand}</div>
    </footer>
  );
}

export function LandingTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();

  return (
    <div>
      <SiteNav lang={lang} brand={c.brand} links={c.nav} cta={c.navCta} />

      <section style={{ padding: `${sp(64)} ${sp(24)}`, textAlign: "center", borderBottom: borderLine(lang) }}>
        <div
          style={{
            display: "inline-block",
            background: colors.surface,
            color: colors.primary,
            border: `var(--vp-border-width) solid var(--vp-border)`,
            borderRadius: `calc(var(--vp-radius) * 2)`,
            padding: "3px 12px",
            fontSize: "0.75em",
            marginBottom: 24,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          {c.badge}
        </div>
        <h1 style={headingStyle({ fontSize: "clamp(1.9rem, 6.5cqi, 3.5rem)", lineHeight: 1.08, maxWidth: 720, margin: "0 auto 20px" })}>
          {c.headline}
        </h1>
        <p style={{ color: colors.textMuted, maxWidth: 560, margin: "0 auto 32px", lineHeight: 1.65, fontSize: "1.05em" }}>{c.subhead}</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", flexDirection: narrow ? "column" : "row", alignItems: "center" }}>
          <button style={{ ...getButtonStyles(lang), padding: "10px 24px", fontSize: "0.9em" }}>{c.primaryCta}</button>
          <button style={{ ...getSecondaryButtonStyles(lang), padding: "10px 24px", fontSize: "0.9em" }}>{c.secondaryCta}</button>
        </div>
      </section>

      <section style={{ padding: `${sp(48)} ${sp(24)}`, borderBottom: borderLine(lang) }}>
        <h2 style={headingStyle({ fontSize: "clamp(1.3rem, 3.4cqi, 1.8rem)", textAlign: "center", marginBottom: 32 })}>{c.sectionTitle}</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: narrow ? "1fr" : "repeat(3, 1fr)",
            gap: sp(16),
            maxWidth: 820,
            margin: "0 auto",
          }}
        >
          {c.cards.map((card, i) => (
            <div key={card.title} style={{ ...getCardStyle(lang), padding: sp(20) }}>
              <div style={{ fontSize: "1.5em", color: colors.primary, marginBottom: 12 }}>{ICONS[i]}</div>
              <h3 style={headingStyle({ fontSize: "0.95em", marginBottom: 8 })}>{card.title}</h3>
              <p style={{ color: colors.textMuted, fontSize: "0.85em", lineHeight: 1.55 }}>{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: colors.surface, padding: `${sp(48)} ${sp(24)}`, textAlign: "center", borderBottom: borderLine(lang) }}>
        <div style={headingStyle({ fontStyle: "italic", fontSize: "clamp(1rem, 2.6cqi, 1.35rem)", lineHeight: 1.55, maxWidth: 600, margin: "0 auto 16px", textTransform: "none" })}>
          &ldquo;{c.quote}&rdquo;
        </div>
        <div style={{ color: colors.primary, fontSize: "0.8em", letterSpacing: "0.06em", textTransform: "uppercase" }}>— {c.quoteBy}</div>
      </section>

      <section style={{ padding: `${sp(56)} ${sp(24)}`, textAlign: "center" }}>
        <h2 style={headingStyle({ fontSize: "clamp(1.2rem, 3cqi, 1.8rem)", marginBottom: 10 })}>{c.ctaTitle}</h2>
        <p style={{ color: colors.textMuted, marginBottom: 28, fontSize: "0.9em" }}>{c.ctaBody}</p>
        <div style={{ display: "flex", gap: 8, maxWidth: 420, margin: "0 auto", flexDirection: narrow ? "column" : "row" }}>
          <input type="email" placeholder="you@example.com" readOnly style={{ ...getInputStyle(lang), flex: 1 }} />
          <button style={{ ...getButtonStyles(lang), padding: "8px 20px" }}>{c.ctaAction}</button>
        </div>
      </section>

      <SiteFooter lang={lang} brand={c.brand} links={c.footerLinks} />
    </div>
  );
}

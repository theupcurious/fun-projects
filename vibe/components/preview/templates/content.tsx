"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import { SiteFooter } from "./landing";
import {
  borderLine,
  getButtonStyles,
  getInputStyle,
  headingStyle,
  linkStyle,
  linkSuffix,
  sp,
} from "../preview-styles";

const INDEX = [
  { kicker: "Essay", title: "The quiet return of the long paragraph", by: "Mara Ellison", time: "11 min" },
  { kicker: "Brief", title: "What small teams learned from shipping slower", by: "Theo Brandt", time: "4 min" },
  { kicker: "Interview", title: "A type designer on the ethics of defaults", by: "Ines Duarte", time: "16 min" },
  { kicker: "Archive", title: "Notes from a decade of newsletters", by: "The editors", time: "7 min" },
];

export function ContentTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();
  const rule = `1px solid ${colors.text}`;

  return (
    <div>
      {/* Masthead */}
      <header style={{ padding: `${sp(14)} ${sp(28)} 0` }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72em", color: colors.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>
          <span>Vol. 7 · No. 42</span>
          {!narrow && <span>Tuesday, December 8</span>}
          <a style={{ ...linkStyle(lang, colors.primary) }}>{c.navCta}{linkSuffix(lang)}</a>
        </div>
        <div style={headingStyle({ fontSize: "clamp(2.2rem, 10cqi, 5rem)", textAlign: "center", lineHeight: 1, padding: `${sp(16)} 0`, borderBottom: rule })}>
          {c.brand}
        </div>
        <nav style={{ display: "flex", justifyContent: "center", gap: sp(22), padding: "8px 0", borderBottom: rule, fontSize: "0.8em", flexWrap: "wrap" }}>
          {[...c.nav, "Culture", "Tools"].slice(0, narrow ? 3 : 5).map((n) => (
            <a key={n} style={{ ...linkStyle(lang, colors.text) }}>{n}</a>
          ))}
        </nav>
      </header>

      {/* Lead + asymmetric index */}
      <section style={{ display: "grid", gridTemplateColumns: narrow ? "1fr" : "1.7fr 1fr", gap: sp(28), padding: `${sp(28)} ${sp(28)}`, borderBottom: borderLine(lang) }}>
        <article>
          <div
            style={{
              aspectRatio: "16 / 9",
              borderRadius: "var(--vp-radius)",
              background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
              marginBottom: sp(16),
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div style={{ position: "absolute", right: "-8%", bottom: "-20%", width: "55%", aspectRatio: "1", borderRadius: "50%", background: colors.accent, opacity: 0.85 }} />
          </div>
          <div style={{ fontSize: "0.72em", color: colors.primary, textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>Cover story</div>
          <h1 style={headingStyle({ fontSize: "clamp(1.6rem, 5cqi, 2.6rem)", lineHeight: 1.08, marginBottom: 12 })}>{c.headline}</h1>
          <p style={{ fontSize: "1.08em", lineHeight: 1.55, color: colors.textMuted, marginBottom: 12 }}>{c.subhead}</p>
          <div style={{ fontSize: "0.78em", color: colors.textMuted }}>
            By <span style={{ color: colors.text, fontWeight: 600 }}>Ada Whitcombe</span> · 14 min read
          </div>
        </article>

        <aside>
          <div style={{ fontSize: "0.72em", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700, borderBottom: rule, paddingBottom: 6, marginBottom: 4 }}>
            The index
          </div>
          {INDEX.map((item, i) => (
            <div key={item.title} style={{ display: "grid", gridTemplateColumns: "28px 1fr", gap: 8, padding: `${sp(12)} 0`, borderBottom: `1px solid ${colors.border}` }}>
              <div style={headingStyle({ fontSize: "1.3em", color: colors.primary, lineHeight: 1 })}>{i + 1}</div>
              <div>
                <div style={{ fontSize: "0.68em", textTransform: "uppercase", letterSpacing: "0.1em", color: colors.textMuted }}>{item.kicker}</div>
                <div style={headingStyle({ fontSize: "1em", margin: "3px 0", lineHeight: 1.25 })}>{item.title}</div>
                <div style={{ fontSize: "0.72em", color: colors.textMuted }}>{item.by} · {item.time}</div>
              </div>
            </div>
          ))}
        </aside>
      </section>

      {/* Reading column */}
      <section style={{ padding: `${sp(36)} ${sp(28)}` }}>
        <div style={{ maxWidth: "62ch", margin: "0 auto", fontSize: "1.05em", lineHeight: 1.75 }}>
          <p style={{ marginBottom: "1.1em" }}>
            <span style={headingStyle({ float: "left", fontSize: "3.6em", lineHeight: 0.85, paddingRight: 8, paddingTop: 6, color: colors.primary })}>T</span>
            he best publications feel edited before they feel designed. Every heading has a job, every caption earns its place, and the page gets out of the way so the argument can land. Rhythm comes from repetition: the same measure, the same leading, the same quiet rules between ideas.
          </p>
          <blockquote style={{ margin: "1.6em 0", padding: `0 0 0 ${sp(18)}`, borderLeft: `3px solid ${colors.accent}` }}>
            <div style={headingStyle({ fontSize: "1.35em", lineHeight: 1.35, fontStyle: "italic", textTransform: "none" })}>&ldquo;{c.quote}&rdquo;</div>
            <div style={{ fontSize: "0.75em", color: colors.textMuted, marginTop: 8 }}>— {c.quoteBy}</div>
          </blockquote>
          <p style={{ color: colors.text }}>
            A reading system should still convert. The subscription moment belongs in the same voice as the essay: <a style={linkStyle(lang, colors.primary)}>quietly confident{linkSuffix(lang)}</a>, never a pop-up shouting over the last paragraph.
          </p>
        </div>
      </section>

      {/* Newsletter */}
      <section style={{ margin: `0 ${sp(28)} ${sp(36)}`, padding: sp(24), background: colors.surface, borderRadius: "var(--vp-radius)", border: borderLine(lang), display: "flex", gap: sp(20), alignItems: "center", flexDirection: narrow ? "column" : "row" }}>
        <div style={{ flex: 1 }}>
          <h2 style={headingStyle({ fontSize: "1.3em", marginBottom: 6 })}>{c.ctaTitle}</h2>
          <p style={{ fontSize: "0.85em", color: colors.textMuted }}>One considered letter every Sunday. No noise.</p>
        </div>
        <div style={{ display: "flex", gap: 8, width: narrow ? "100%" : 360, flexDirection: narrow ? "column" : "row" }}>
          <input readOnly placeholder="you@example.com" style={{ ...getInputStyle(lang), flex: 1 }} />
          <button style={{ ...getButtonStyles(lang), padding: "8px 18px" }}>{c.navCta}</button>
        </div>
      </section>

      <SiteFooter lang={lang} brand={c.brand} links={c.footerLinks} />
    </div>
  );
}

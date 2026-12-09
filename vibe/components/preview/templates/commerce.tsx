"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import { SiteNav } from "./landing";
import {
  alpha,
  borderLine,
  getButtonStyles,
  getCardStyle,
  getSecondaryButtonStyles,
  headingStyle,
  pillStyle,
  sp,
} from "../preview-styles";

const PRODUCTS = [
  { name: "Ridge Carafe", price: "$64", was: null, tag: "New", shape: "vase" },
  { name: "Low Stool, Ash", price: "$220", was: null, tag: null, shape: "stool" },
  { name: "Linen Throw", price: "$96", was: "$128", tag: "−25%", shape: "throw" },
  { name: "Stoneware Set", price: "$148", was: null, tag: "Low stock", shape: "bowls" },
] as const;

function ProductArt({ lang, shape, index }: { lang: ResolvedDesign; shape: (typeof PRODUCTS)[number]["shape"]; index: number }) {
  const { colors } = lang;
  const tones = [colors.primary, colors.secondary, colors.accent, colors.text];
  const fill = tones[index % tones.length];
  return (
    <div
      style={{
        aspectRatio: "4 / 5",
        background: index % 2 === 0 ? colors.surface : alpha(colors.secondary, 0.16),
        borderRadius: "var(--vp-radius)",
        display: "grid",
        placeItems: "end center",
        paddingBottom: "18%",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {shape === "vase" && <div style={{ width: "34%", height: "56%", background: fill, borderRadius: "40% 40% 18% 18% / 30% 30% 12% 12%" }} />}
      {shape === "stool" && (
        <div style={{ width: "52%", display: "grid", justifyItems: "center" }}>
          <div style={{ width: "100%", height: 14, background: fill, borderRadius: 999 }} />
          <div style={{ display: "flex", justifyContent: "space-between", width: "76%", height: 70 }}>
            {[0, 1].map((i) => <div key={i} style={{ width: 6, background: fill, opacity: 0.8 }} />)}
          </div>
        </div>
      )}
      {shape === "throw" && <div style={{ width: "62%", height: "48%", background: `repeating-linear-gradient(90deg, ${fill} 0 10px, ${alpha(fill, 0.7)} 10px 14px)`, borderRadius: 6, transform: "rotate(-6deg)" }} />}
      {shape === "bowls" && (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6 }}>
          {[52, 40, 30].map((w) => <div key={w} style={{ width: w, height: w * 0.55, background: fill, borderRadius: `0 0 ${w}px ${w}px` }} />)}
        </div>
      )}
    </div>
  );
}

export function CommerceTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();
  const swatches = [colors.primary, colors.secondary, colors.accent];

  return (
    <div style={{ position: "relative", minHeight: "100%", paddingBottom: 16 }}>
      <SiteNav lang={lang} brand={c.brand} links={c.nav} cta={`${c.navCta} (2)`} />

      <section style={{ padding: `${sp(28)} ${sp(24)} ${sp(12)}`, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: "0.75em", color: colors.textMuted, marginBottom: 6 }}>Home / Living / New arrivals</div>
          <h1 style={headingStyle({ fontSize: "clamp(1.5rem, 4.5cqi, 2.4rem)" })}>New arrivals</h1>
        </div>
        <div style={{ fontSize: "0.8em", color: colors.textMuted }}>24 objects · Sort: Featured ▾</div>
      </section>

      {/* Category chips */}
      <div style={{ display: "flex", gap: 8, padding: `0 ${sp(24)} ${sp(20)}`, overflowX: "auto" }}>
        {["All", "Ceramics", "Textiles", "Furniture", "Lighting", "Under $100"].map((chip, i) => (
          <span
            key={chip}
            style={{
              fontSize: "0.8em",
              padding: "5px 12px",
              whiteSpace: "nowrap",
              borderRadius: "calc(var(--vp-radius) * 2 + 4px)",
              border: `1px solid ${i === 0 ? colors.text : colors.border}`,
              background: i === 0 ? colors.text : "transparent",
              color: i === 0 ? colors.background : colors.text,
            }}
          >
            {chip}
          </span>
        ))}
      </div>

      {/* Product grid */}
      <section style={{ display: "grid", gridTemplateColumns: narrow ? "1fr 1fr" : "repeat(4, 1fr)", gap: sp(18), padding: `0 ${sp(24)} ${sp(28)}` }}>
        {PRODUCTS.map((p, i) => (
          <div key={p.name} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ position: "relative" }}>
              <ProductArt lang={lang} shape={p.shape} index={i} />
              {p.tag && (
                <span style={{ position: "absolute", top: 8, left: 8, ...pillStyle(p.tag === "Low stock" ? colors.warning : p.was ? colors.error : colors.primary, lang, p.tag === "New") }}>
                  {p.tag}
                </span>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "baseline" }}>
              <div style={headingStyle({ fontSize: "0.9em", lineHeight: 1.3 })}>{p.name}</div>
              <div style={{ fontSize: "0.88em", fontWeight: 600, whiteSpace: "nowrap" }}>
                {p.was && <s style={{ color: colors.textMuted, fontWeight: 400, marginRight: 4 }}>{p.was}</s>}
                {p.price}
              </div>
            </div>
            <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
              {swatches.map((s, j) => (
                <span key={j} style={{ width: 12, height: 12, borderRadius: "50%", background: s, outline: j === 0 ? `1.5px solid ${colors.text}` : "none", outlineOffset: 2 }} />
              ))}
              <span style={{ fontSize: "0.72em", color: colors.textMuted, marginLeft: 4 }}>+2</span>
            </div>
          </div>
        ))}
      </section>

      {/* Product detail strip */}
      <section style={{ margin: `0 ${sp(24)} ${sp(28)}`, ...getCardStyle(lang), padding: sp(20), display: "grid", gridTemplateColumns: narrow ? "1fr" : "1fr 1.2fr", gap: sp(22) }}>
        <ProductArt lang={lang} shape="vase" index={0} />
        <div style={{ display: "flex", flexDirection: "column", gap: sp(12) }}>
          <div style={{ fontSize: "0.75em", color: colors.success, fontWeight: 600 }}>● In stock — ships in 2 days</div>
          <h2 style={headingStyle({ fontSize: "1.6em" })}>Ridge Carafe</h2>
          <div style={{ fontSize: "1.15em", fontWeight: 600 }}>$64</div>
          <p style={{ fontSize: "0.88em", color: colors.textMuted, lineHeight: 1.6 }}>{c.subhead}</p>
          <div>
            <div style={{ fontSize: "0.75em", color: colors.textMuted, marginBottom: 6 }}>Size</div>
            <div style={{ display: "flex", gap: 6 }}>
              {["0.5 L", "1 L", "1.5 L"].map((s, i) => (
                <span
                  key={s}
                  style={{
                    fontSize: "0.8em",
                    padding: "6px 12px",
                    borderRadius: "var(--vp-radius)",
                    border: `${i === 1 ? 2 : 1}px solid ${i === 1 ? colors.text : colors.border}`,
                    opacity: i === 2 ? 0.45 : 1,
                    textDecoration: i === 2 ? "line-through" : "none",
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={{ ...getButtonStyles(lang), padding: "10px 22px", flex: narrow ? 1 : "none" }}>Add to cart</button>
            <button style={{ ...getSecondaryButtonStyles(lang), padding: "10px 16px" }}>♡ Save</button>
          </div>
          <div style={{ display: "flex", gap: 14, fontSize: "0.75em", color: colors.textMuted, flexWrap: "wrap", borderTop: borderLine(lang) === "none" ? `1px solid ${colors.border}` : borderLine(lang), paddingTop: 10 }}>
            <span>Free shipping over $150</span>
            <span>30-day returns</span>
            <span>Made in Portugal</span>
          </div>
        </div>
      </section>

      {/* Cart bar */}
      <div
        style={{
          position: "sticky",
          bottom: 0,
          margin: `0 ${sp(16)}`,
          background: colors.text,
          color: colors.background,
          borderRadius: "var(--vp-radius)",
          padding: `10px ${sp(16)}`,
          display: "flex",
          alignItems: "center",
          gap: 12,
          boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
        }}
      >
        <span style={{ width: 26, height: 26, borderRadius: "50%", background: colors.primary, color: colors.onPrimary, display: "grid", placeItems: "center", fontSize: "0.75em", fontWeight: 700 }}>2</span>
        <span style={{ fontSize: "0.85em", flex: 1 }}>Ridge Carafe, Linen Throw</span>
        <span style={{ fontWeight: 700, fontSize: "0.9em" }}>$160</span>
        <button style={{ background: colors.background, color: colors.text, border: "none", borderRadius: "var(--vp-radius)", padding: "7px 14px", fontSize: "0.8em", fontWeight: 600, cursor: "pointer" }}>
          Checkout
        </button>
      </div>
    </div>
  );
}

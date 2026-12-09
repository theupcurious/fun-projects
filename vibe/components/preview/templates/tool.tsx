"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import {
  alpha,
  borderLine,
  getButtonStyles,
  getInputStyle,
  getSecondaryButtonStyles,
  headingStyle,
  monoStyle,
  sp,
} from "../preview-styles";

const TOOLS = ["↖", "▭", "◯", "✎", "T", "⌗"];
const LAYERS = ["Headline", "Hero shape", "Orbit", "Grain", "Background"];

function Label({ lang, children }: { lang: ResolvedDesign; children: React.ReactNode }) {
  return <div style={{ fontSize: "0.7em", textTransform: "uppercase", letterSpacing: "0.08em", color: lang.colors.textMuted, marginBottom: 6 }}>{children}</div>;
}

function Track({ lang, value }: { lang: ResolvedDesign; value: number }) {
  return (
    <div style={{ position: "relative", height: 4, borderRadius: 4, background: alpha(lang.colors.text, 0.12) }}>
      <div style={{ position: "absolute", inset: 0, width: `${value}%`, background: lang.colors.primary, borderRadius: 4 }} />
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: `${value}%`,
          width: 12,
          height: 12,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          background: lang.colors.background,
          border: `2px solid ${lang.colors.primary}`,
        }}
      />
    </div>
  );
}

function Inspector({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: sp(16) }}>
      <div>
        <Label lang={lang}>Position</Label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {["X 240", "Y 128", "W 320", "H 180"].map((v) => (
            <input key={v} readOnly value={v} style={{ ...getInputStyle(lang), ...monoStyle({ fontSize: "0.75em" }), padding: "5px 8px" }} />
          ))}
        </div>
      </div>
      <div>
        <Label lang={lang}>Blend</Label>
        <div style={{ display: "flex", border: `1px solid ${colors.border}`, borderRadius: "var(--vp-radius)", overflow: "hidden", fontSize: "0.75em" }}>
          {["Normal", "Multiply", "Screen"].map((m, i) => (
            <div key={m} style={{ flex: 1, textAlign: "center", padding: "5px 0", background: i === 1 ? colors.primary : "transparent", color: i === 1 ? colors.onPrimary : colors.text }}>
              {m}
            </div>
          ))}
        </div>
      </div>
      <div>
        <Label lang={lang}>Opacity · 72%</Label>
        <Track lang={lang} value={72} />
      </div>
      <div>
        <Label lang={lang}>Blur · 18%</Label>
        <Track lang={lang} value={18} />
      </div>
      <div>
        <Label lang={lang}>Fill</Label>
        <div style={{ display: "flex", gap: 6 }}>
          {[colors.primary, colors.secondary, colors.accent, colors.text, colors.surface].map((c, i) => (
            <div key={i} style={{ width: 22, height: 22, borderRadius: "min(var(--vp-radius), 6px)", background: c, border: `1px solid ${colors.border}`, outline: i === 0 ? `2px solid ${colors.primary}` : "none", outlineOffset: 2 }} />
          ))}
        </div>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8em" }}>
        <span style={{ width: 28, height: 16, borderRadius: 16, background: colors.primary, position: "relative", display: "inline-block" }}>
          <span style={{ position: "absolute", right: 2, top: 2, width: 12, height: 12, borderRadius: "50%", background: colors.onPrimary }} />
        </span>
        Snap to grid
      </label>
    </div>
  );
}

export function ToolTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();
  const panelBorder = borderLine(lang) === "none" ? `1px solid ${alpha(colors.border, 0.7)}` : borderLine(lang);

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      {/* Toolbar */}
      <div style={{ display: "flex", alignItems: "center", gap: sp(10), padding: `${sp(8)} ${sp(14)}`, background: colors.surface, borderBottom: panelBorder }}>
        <div style={headingStyle({ fontSize: "0.95em", marginRight: 8 })}>{c.brand}</div>
        <div style={{ display: "flex", gap: 2, padding: 2, borderRadius: "var(--vp-radius)", background: alpha(colors.text, 0.05) }}>
          {TOOLS.slice(0, narrow ? 4 : 6).map((t, i) => (
            <div
              key={t}
              style={{
                width: 28,
                height: 28,
                display: "grid",
                placeItems: "center",
                borderRadius: "min(var(--vp-radius), 8px)",
                background: i === 1 ? colors.primary : "transparent",
                color: i === 1 ? colors.onPrimary : colors.text,
                fontSize: "0.85em",
              }}
            >
              {t}
            </div>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        {!narrow && <span style={monoStyle({ color: colors.textMuted, fontSize: "0.75em" })}>100%</span>}
        {!narrow && <button style={{ ...getSecondaryButtonStyles(lang, "ghost"), fontSize: "0.8em" }}>Share</button>}
        <button style={{ ...getButtonStyles(lang), fontSize: "0.8em" }}>{c.navCta}</button>
      </div>

      <div style={{ display: "flex", flex: 1, minHeight: 420 }}>
        {!narrow && (
          <aside style={{ width: 170, flexShrink: 0, background: colors.surface, borderRight: panelBorder, padding: sp(12) }}>
            <Label lang={lang}>Layers</Label>
            {LAYERS.map((l, i) => (
              <div
                key={l}
                style={{
                  fontSize: "0.8em",
                  padding: "6px 8px",
                  borderRadius: "min(var(--vp-radius), 8px)",
                  background: i === 1 ? alpha(colors.primary, 0.12) : "transparent",
                  color: i === 1 ? colors.primary : colors.text,
                  display: "flex",
                  gap: 8,
                }}
              >
                <span style={{ color: colors.textMuted }}>{i === 0 ? "T" : "▭"}</span>
                {l}
              </div>
            ))}
          </aside>
        )}

        {/* Canvas */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            position: "relative",
            backgroundColor: colors.background,
            backgroundImage: `radial-gradient(${alpha(colors.text, 0.14)} 1px, transparent 1px)`,
            backgroundSize: "16px 16px",
            display: "grid",
            placeItems: "center",
            padding: sp(24),
          }}
        >
          <div
            style={{
              width: "min(100%, 380px)",
              aspectRatio: "4 / 3",
              background: colors.surface,
              borderRadius: "var(--vp-radius)",
              boxShadow: "var(--vp-shadow)",
              border: `1px solid ${colors.border}`,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div style={{ position: "absolute", width: "46%", aspectRatio: "1", borderRadius: "50%", background: colors.primary, top: "14%", left: "10%" }} />
            <div style={{ position: "absolute", width: "36%", height: "40%", background: colors.accent, bottom: "10%", right: "12%", borderRadius: "var(--vp-radius)", mixBlendMode: lang.mode === "dark" ? "screen" : "multiply" }} />
            <div style={{ position: "absolute", width: "30%", aspectRatio: "1", border: `3px solid ${colors.secondary}`, borderRadius: "50%", top: "8%", right: "18%" }} />
            <div style={headingStyle({ position: "absolute", left: "8%", bottom: "9%", fontSize: "clamp(1rem, 3.6cqi, 1.6rem)" })}>Make it yours</div>
            {/* Selection box */}
            <div style={{ position: "absolute", width: "40%", height: "44%", bottom: "8%", right: "10%", border: `1.5px solid ${colors.primary}` }}>
              {[
                { top: -4, left: -4 },
                { top: -4, right: -4 },
                { bottom: -4, left: -4 },
                { bottom: -4, right: -4 },
              ].map((pos, i) => (
                <span key={i} style={{ position: "absolute", width: 7, height: 7, background: colors.background, border: `1.5px solid ${colors.primary}`, ...pos }} />
              ))}
            </div>
          </div>
          <div style={{ position: "absolute", bottom: 12, left: "50%", transform: "translateX(-50%)", ...monoStyle({ fontSize: "0.7em", color: colors.textMuted }) }}>
            Artboard 1 · 1600 × 1200
          </div>
        </div>

        {!narrow && (
          <aside style={{ width: 220, flexShrink: 0, background: colors.surface, borderLeft: panelBorder, padding: sp(14) }}>
            <Inspector lang={lang} />
          </aside>
        )}
      </div>

      {narrow && (
        <div style={{ background: colors.surface, borderTop: panelBorder, padding: sp(14), borderRadius: "var(--vp-radius) var(--vp-radius) 0 0" }}>
          <div style={{ width: 36, height: 4, borderRadius: 4, background: colors.border, margin: "0 auto 12px" }} />
          <Inspector lang={lang} />
        </div>
      )}
    </div>
  );
}

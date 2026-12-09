"use client";

import type { ResolvedDesign } from "@/lib/types";
import { bestTextOn, contrastRatio } from "@/lib/contrast";
import { MOTION_TOKENS } from "@/lib/resolve";
import { useNarrow } from "../preview-frame";
import {
  alpha,
  getButtonStyles,
  getCardStyle,
  getInputStyle,
  getSecondaryButtonStyles,
  headingStyle,
  monoStyle,
  pillStyle,
  sp,
  type ControlState,
} from "../preview-styles";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ padding: `${sp(22)} ${sp(28)}`, borderTop: `1px solid var(--vp-border)` }}>
      <div style={{ fontSize: "0.7em", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--vp-text-muted)", marginBottom: sp(14), fontWeight: 600 }}>{title}</div>
      {children}
    </section>
  );
}

const STATES: ControlState[] = ["default", "hover", "focus", "disabled"];

export function SpecimenTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors, typography } = lang;
  const narrow = useNarrow();
  const base = typography.bodySize;
  const scale = [
    { name: "Display", size: Math.round(base * 3.2), heading: true },
    { name: "H1", size: Math.round(base * 2.3), heading: true },
    { name: "H2", size: Math.round(base * 1.7), heading: true },
    { name: "H3", size: Math.round(base * 1.3), heading: true },
    { name: "Body", size: base, heading: false },
    { name: "Small", size: Math.round(base * 0.85), heading: false },
  ];
  const label = (bg: string) => bestTextOn(bg, [colors.text, colors.background]);
  const swatches: { name: string; value: string; on: string }[] = (
    [
      ["primary", colors.primary],
      ["secondary", colors.secondary],
      ["accent", colors.accent],
      ["background", colors.background],
      ["surface", colors.surface],
      ["text", colors.text],
      ["text-muted", colors.textMuted],
      ["border", colors.border],
      ["success", colors.success],
      ["warning", colors.warning],
      ["error", colors.error],
    ] as const
  ).map(([name, value]) => ({ name, value, on: name === "primary" ? colors.onPrimary : label(value) }));

  const motion = MOTION_TOKENS[lang.motion];

  return (
    <div style={{ paddingBottom: sp(24) }}>
      <header style={{ padding: `${sp(28)} ${sp(28)} ${sp(18)}` }}>
        <div style={{ fontSize: "0.72em", color: colors.textMuted, textTransform: "uppercase", letterSpacing: "0.12em" }}>Component specimen</div>
        <h1 style={headingStyle({ fontSize: "clamp(1.6rem, 5cqi, 2.4rem)", marginTop: 6 })}>Every token, every state</h1>
      </header>

      <Block title="Type scale">
        <div style={{ display: "grid", gap: sp(10) }}>
          {scale.map((s) => (
            <div key={s.name} style={{ display: "grid", gridTemplateColumns: narrow ? "56px 1fr" : "90px 1fr", alignItems: "baseline", gap: 12 }}>
              <span style={monoStyle({ fontSize: "0.7em", color: colors.textMuted })}>
                {s.name} · {s.size}
              </span>
              <span
                style={
                  s.heading
                    ? headingStyle({ fontSize: s.size, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })
                    : { fontSize: s.size, color: colors.text }
                }
              >
                {s.heading ? "Design with intent" : "The quick brown fox jumps over the lazy dog. 0123456789"}
              </span>
            </div>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: narrow ? "56px 1fr" : "90px 1fr", gap: 12 }}>
            <span style={monoStyle({ fontSize: "0.7em", color: colors.textMuted })}>Mono</span>
            <code style={monoStyle({ color: colors.text })}>const vibe = resolve(tokens);</code>
          </div>
        </div>
      </Block>

      <Block title="Color tokens">
        <div style={{ display: "grid", gridTemplateColumns: narrow ? "repeat(2, 1fr)" : "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
          {swatches.map((s) => (
            <div key={s.name} style={{ border: `1px solid ${colors.border}`, borderRadius: "var(--vp-radius)", overflow: "hidden" }}>
              <div style={{ background: s.value, height: 44, display: "flex", alignItems: "flex-end", padding: 6, color: s.on, fontSize: "0.7em", fontWeight: 600 }}>
                Aa {contrastRatio(s.on, s.value).toFixed(1)}
              </div>
              <div style={{ padding: "5px 7px", background: colors.surface }}>
                <div style={{ fontSize: "0.72em", fontWeight: 600 }}>{s.name}</div>
                <div style={monoStyle({ fontSize: "0.68em", color: colors.textMuted })}>{s.value.toUpperCase()}</div>
              </div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Buttons · default / hover / focus / disabled">
        <div style={{ display: "grid", gap: 10 }}>
          {(["primary", "secondary", "ghost"] as const).map((variant) => (
            <div key={variant} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span style={monoStyle({ width: 72, fontSize: "0.7em", color: colors.textMuted })}>{variant}</span>
              {STATES.map((state) => (
                <button key={state} style={getSecondaryButtonStyles(lang, variant, state)}>
                  {state === "default" ? "Continue" : state[0].toUpperCase() + state.slice(1)}
                </button>
              ))}
            </div>
          ))}
        </div>
      </Block>

      <Block title="Inputs">
        <div style={{ display: "grid", gridTemplateColumns: narrow ? "1fr" : "1fr 1fr", gap: sp(14) }}>
          {(["default", "focus", "error", "disabled"] as ControlState[]).map((state) => (
            <label key={state} style={{ display: "grid", gap: 5, fontSize: "0.8em" }}>
              <span style={{ fontWeight: 600 }}>{state === "error" ? "Email" : state === "disabled" ? "Workspace ID" : state === "focus" ? "Project name" : "Full name"}</span>
              <input
                readOnly
                value={state === "error" ? "ada@" : state === "disabled" ? "ws_8812" : state === "focus" ? "Northstar" : ""}
                placeholder="Ada Lovelace"
                style={getInputStyle(lang, state)}
              />
              {state === "error" && <span style={{ color: colors.error, fontSize: "0.9em" }}>Enter a complete email address.</span>}
              {state === "focus" && <span style={{ color: colors.textMuted, fontSize: "0.9em" }}>Shown in your workspace URL.</span>}
            </label>
          ))}
        </div>
      </Block>

      <Block title="Tabs, badges & controls">
        <div style={{ display: "flex", gap: sp(18), borderBottom: `1px solid ${colors.border}`, marginBottom: sp(16), fontSize: "0.88em" }}>
          {["Overview", "Activity", "Settings"].map((t, i) => (
            <span
              key={t}
              style={{
                padding: "8px 2px",
                marginBottom: -1,
                borderBottom: `2px solid ${i === 0 ? colors.primary : "transparent"}`,
                color: i === 0 ? colors.text : colors.textMuted,
                fontWeight: i === 0 ? 600 : 400,
              }}
            >
              {t}
            </span>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={pillStyle(colors.primary, lang, true)}>Primary</span>
          <span style={pillStyle(colors.primary, lang)}>Tag</span>
          <span style={pillStyle(colors.success, lang)}>● Live</span>
          <span style={pillStyle(colors.warning, lang)}>● Pending</span>
          <span style={pillStyle(colors.error, lang)}>● Failed</span>
          <span style={{ ...pillStyle(colors.textMuted, lang) }}>Draft</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82em", marginLeft: 8 }}>
            <span style={{ width: 16, height: 16, borderRadius: "min(var(--vp-radius), 4px)", background: colors.primary, color: colors.onPrimary, display: "grid", placeItems: "center", fontSize: 11 }}>✓</span>
            Checkbox
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82em" }}>
            <span style={{ width: 30, height: 18, borderRadius: 18, background: colors.primary, position: "relative" }}>
              <span style={{ position: "absolute", right: 2, top: 2, width: 14, height: 14, borderRadius: "50%", background: colors.onPrimary }} />
            </span>
            Toggle
          </span>
        </div>
      </Block>

      <Block title="Alerts">
        <div style={{ display: "grid", gap: 8 }}>
          {[
            { tone: colors.success, title: "Published", body: "Your changes are live." },
            { tone: colors.warning, title: "Storage at 86%", body: "Archive old exports to free space." },
            { tone: colors.error, title: "Payment failed", body: "Update the card on file to keep your plan." },
            { tone: colors.primary, title: "Tip", body: "Press ⌘K to jump anywhere." },
          ].map((a) => (
            <div
              key={a.title}
              role="alert"
              style={{
                display: "flex",
                gap: 10,
                padding: `${sp(10)} ${sp(14)}`,
                borderRadius: "var(--vp-radius)",
                background: alpha(a.tone, lang.mode === "dark" ? 0.16 : 0.09),
                borderLeft: `3px solid ${a.tone}`,
                fontSize: "0.85em",
              }}
            >
              <strong style={{ color: a.tone }}>{a.title}</strong>
              <span style={{ color: colors.text }}>{a.body}</span>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Card & motion">
        <div style={{ display: "grid", gridTemplateColumns: narrow ? "1fr" : "1fr 1fr", gap: sp(14) }}>
          <div style={{ ...getCardStyle(lang), padding: sp(18) }}>
            <h3 style={headingStyle({ fontSize: "1.05em", marginBottom: 6 })}>Card title</h3>
            <p style={{ fontSize: "0.85em", color: colors.textMuted, marginBottom: 14 }}>Cards use the surface color, the shared radius, and the {lang.components.cardStyle} treatment.</p>
            <button style={getButtonStyles(lang)}>Action</button>
          </div>
          <div style={{ ...getCardStyle(lang), padding: sp(18) }}>
            <h3 style={headingStyle({ fontSize: "1.05em", marginBottom: 6, textTransform: "capitalize" })}>Motion: {lang.motion}</h3>
            <p style={{ fontSize: "0.85em", color: colors.textMuted, marginBottom: 10 }}>{motion.description}.</p>
            <code style={monoStyle({ fontSize: "0.72em", color: colors.text })}>
              {motion.duration}ms {motion.easing}
            </code>
          </div>
        </div>
      </Block>
    </div>
  );
}

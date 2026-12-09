"use client";

import type { ResolvedDesign } from "@/lib/types";
import { previewContent } from "@/lib/design-brief";
import { useNarrow } from "../preview-frame";
import {
  alpha,
  borderLine,
  getButtonStyles,
  getCardStyle,
  getInputStyle,
  getSecondaryButtonStyles,
  headingStyle,
  monoStyle,
  pillStyle,
  sp,
} from "../preview-styles";

const NAV = ["Overview", "Signals", "Accounts", "Reports", "Automations", "Settings"];
const KPIS = [
  { label: "Active accounts", value: "12,480", delta: "+4.2%", good: true },
  { label: "Net revenue", value: "$284.1k", delta: "+11.8%", good: true },
  { label: "Churn risk", value: "3.4%", delta: "+0.6pt", good: false },
  { label: "Median response", value: "1h 52m", delta: "−18m", good: true },
];
const BARS = [42, 55, 48, 62, 58, 71, 66, 79, 74, 88, 82, 94];
type Status = "Healthy" | "At risk" | "Blocked" | "Review";
const ROWS: { name: string; owner: string; mrr: string; status: Status; updated: string }[] = [
  { name: "Halcyon Labs", owner: "M. Okafor", mrr: "$18,240", status: "Healthy", updated: "2m ago" },
  { name: "Brightwater Co.", owner: "S. Lindqvist", mrr: "$9,870", status: "At risk", updated: "14m ago" },
  { name: "Northwind Freight", owner: "A. Romero", mrr: "$31,500", status: "Healthy", updated: "1h ago" },
  { name: "Quill & Ledger", owner: "J. Chen", mrr: "$4,120", status: "Blocked", updated: "3h ago" },
  { name: "Atlas Robotics", owner: "P. Haddad", mrr: "$12,605", status: "Review", updated: "Yesterday" },
];

function statusColor(lang: ResolvedDesign, s: Status) {
  if (s === "Healthy") return lang.colors.success;
  if (s === "At risk") return lang.colors.warning;
  if (s === "Blocked") return lang.colors.error;
  return lang.colors.secondary;
}

export function DashboardTemplate({ lang }: { lang: ResolvedDesign }) {
  const { colors } = lang;
  const c = previewContent(lang);
  const narrow = useNarrow();
  const card = getCardStyle(lang);

  return (
    <div style={{ display: "flex", minHeight: "100%", alignItems: "stretch" }}>
      {!narrow && (
        <aside
          style={{
            width: 200,
            flexShrink: 0,
            background: colors.surface,
            borderRight: borderLine(lang) === "none" ? `1px solid ${alpha(colors.border, 0.6)}` : borderLine(lang),
            padding: `${sp(18)} ${sp(12)}`,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={headingStyle({ fontSize: "1.05em", padding: "0 10px", marginBottom: sp(18) })}>{c.brand}</div>
          {NAV.map((item, i) => (
            <div
              key={item}
              style={{
                padding: "7px 10px",
                borderRadius: "var(--vp-radius)",
                fontSize: "0.85em",
                fontWeight: i === 0 ? 600 : 400,
                background: i === 0 ? alpha(colors.primary, 0.12) : "transparent",
                color: i === 0 ? colors.primary : colors.textMuted,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              {item}
              {i === 1 && <span style={pillStyle(colors.error, lang, true)}>3</span>}
            </div>
          ))}
          <div style={{ marginTop: "auto", padding: 10, fontSize: "0.75em", color: colors.textMuted }}>Workspace · Ops</div>
        </aside>
      )}

      <main style={{ flex: 1, minWidth: 0, padding: `${sp(20)} ${sp(24)}`, display: "flex", flexDirection: "column", gap: sp(18) }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "0.75em", color: colors.textMuted, textTransform: "uppercase", letterSpacing: "0.08em" }}>{c.badge}</div>
            <h1 style={headingStyle({ fontSize: "clamp(1.3rem, 3.2cqi, 1.75rem)", marginTop: 4 })}>Overview</h1>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={{ ...getSecondaryButtonStyles(lang), fontSize: "0.85em" }}>Export</button>
            <button style={{ ...getButtonStyles(lang), fontSize: "0.85em" }}>{c.navCta}</button>
          </div>
        </div>

        {/* Filter bar */}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: narrow ? "1 1 100%" : "0 1 240px" }}>
            <input readOnly placeholder="Search accounts…" style={{ ...getInputStyle(lang), fontSize: "0.85em" }} />
          </div>
          {["Last 30 days", "All regions", "Plan: Pro"].map((f, i) => (
            <span
              key={f}
              style={{
                fontSize: "0.8em",
                padding: "5px 10px",
                borderRadius: "var(--vp-radius)",
                border: `1px solid ${i === 0 ? colors.primary : colors.border}`,
                color: i === 0 ? colors.primary : colors.text,
                background: i === 0 ? alpha(colors.primary, 0.08) : "transparent",
              }}
            >
              {f} ▾
            </span>
          ))}
        </div>

        {/* KPI row */}
        <div style={{ display: "grid", gridTemplateColumns: narrow ? "1fr 1fr" : "repeat(4, 1fr)", gap: sp(12) }}>
          {KPIS.map((k) => (
            <div key={k.label} style={{ ...card, padding: sp(16) }}>
              <div style={{ fontSize: "0.75em", color: colors.textMuted }}>{k.label}</div>
              <div style={headingStyle({ fontSize: "1.45em", margin: "6px 0", textTransform: "none" })}>{k.value}</div>
              <span style={pillStyle(k.good ? colors.success : colors.error, lang)}>
                {k.good ? "▲" : "▼"} {k.delta}
              </span>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div style={{ ...card, padding: sp(18) }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, alignItems: "center" }}>
            <h2 style={headingStyle({ fontSize: "0.95em" })}>Revenue by week</h2>
            <div style={{ display: "flex", gap: 12, fontSize: "0.75em", color: colors.textMuted }}>
              <span><span style={{ display: "inline-block", width: 8, height: 8, background: colors.primary, marginRight: 5, borderRadius: 2 }} />This period</span>
              <span><span style={{ display: "inline-block", width: 8, height: 8, background: alpha(colors.secondary, 0.55), marginRight: 5, borderRadius: 2 }} />Previous</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: narrow ? 4 : 8, height: 120, borderBottom: `1px solid ${colors.border}` }}>
            {BARS.map((h, i) => (
              <div key={i} style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 2, height: "100%" }}>
                <div style={{ flex: 1, height: `${h * 0.78}%`, background: alpha(colors.secondary, 0.55), borderRadius: "min(var(--vp-radius), 4px) min(var(--vp-radius), 4px) 0 0" }} />
                <div style={{ flex: 1, height: `${h}%`, background: colors.primary, borderRadius: "min(var(--vp-radius), 4px) min(var(--vp-radius), 4px) 0 0" }} />
              </div>
            ))}
          </div>
        </div>

        {/* Table */}
        <div style={{ ...card, padding: 0, overflow: "hidden" }}>
          <div style={{ padding: `${sp(14)} ${sp(16)}`, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${colors.border}` }}>
            <h2 style={headingStyle({ fontSize: "0.95em" })}>Accounts needing attention</h2>
            <span style={{ fontSize: "0.75em", color: colors.textMuted }}>5 of 128</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82em" }}>
            <thead>
              <tr style={{ color: colors.textMuted, textAlign: "left" }}>
                <th style={{ padding: "8px 16px", fontWeight: 500 }}>Account</th>
                {!narrow && <th style={{ padding: "8px 16px", fontWeight: 500 }}>Owner</th>}
                <th style={{ padding: "8px 16px", fontWeight: 500, textAlign: "right" }}>MRR</th>
                <th style={{ padding: "8px 16px", fontWeight: 500 }}>Status</th>
                {!narrow && <th style={{ padding: "8px 16px", fontWeight: 500 }}>Updated</th>}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => (
                <tr key={r.name} style={{ borderTop: `1px solid ${colors.border}`, background: i === 1 ? alpha(colors.primary, 0.04) : "transparent" }}>
                  <td style={{ padding: `${sp(10)} 16px`, fontWeight: 600 }}>{r.name}</td>
                  {!narrow && <td style={{ padding: `${sp(10)} 16px`, color: colors.textMuted }}>{r.owner}</td>}
                  <td style={{ padding: `${sp(10)} 16px`, textAlign: "right", ...monoStyle({ fontSize: "0.95em" }) }}>{r.mrr}</td>
                  <td style={{ padding: `${sp(10)} 16px` }}>
                    <span style={pillStyle(statusColor(lang, r.status), lang)}>● {r.status}</span>
                  </td>
                  {!narrow && <td style={{ padding: `${sp(10)} 16px`, color: colors.textMuted }}>{r.updated}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

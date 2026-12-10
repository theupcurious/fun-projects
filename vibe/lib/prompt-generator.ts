import type { DesignLanguage, ProjectType, PromptFormat, ResolvedDesign, ResolvedPalette } from "./types";
import { SHADOW_CSS_MAP } from "./types";
import { getPreset } from "./presets";
import {
  avoidanceLabel,
  avoidancePrompt,
  brandOf,
  describeTone,
  designPillars,
  getBrief,
  languageName,
  projectLabel,
} from "./design-brief";
import { MOTION_TOKENS, resolveDesign } from "./resolve";
import { fontsLink, nextFontSnippet, tailwindThemeBlock, tokensCss } from "./code-exports";
import { contrastChecks } from "./contrast";

const RADIUS_DESC: Record<string, string> = {
  "0": "sharp corners (0px radius)",
  "2": "barely-rounded corners (2px radius)",
  "4": "slightly rounded corners (4px radius)",
  "6": "softly rounded corners (6px radius)",
  "8": "rounded corners (8px radius)",
  "12": "generously rounded corners (12px radius)",
  "16": "very rounded corners (16px radius)",
  "20": "pill-approaching corners (20px radius)",
  "24": "pill-shaped corners (24px radius)",
};

function radiusDesc(r: number): string {
  const nearest = Object.keys(RADIUS_DESC)
    .sort((a, b) => Math.abs(Number(a) - r) - Math.abs(Number(b) - r))[0];
  return nearest ? RADIUS_DESC[nearest] : `${r}px border radius`;
}

function shadowDesc(style: string): string {
  if (style === "none") return "no shadows";
  return SHADOW_CSS_MAP[style as keyof typeof SHADOW_CSS_MAP] ?? "no shadows";
}

const BORDER_CSS: Record<string, string> = {
  none: "no borders",
  hairline: "1px solid",
  medium: "2px solid",
  heavy: "3px solid",
};

const SPACING_DESC: Record<string, string> = {
  compact: "compact (use tight padding — ~8-12px for cards, ~16px for sections)",
  default: "default (standard padding — ~16px for cards, ~48px for sections)",
  generous: "generous (use ample padding — ~24-32px for cards, ~80-100px for sections)",
};

function letterSpacingEm(v: number): string {
  return `${(v * 0.02).toFixed(2)}em`;
}

function headingTransformDesc(t: string): string {
  if (t === "uppercase") return "uppercase, letter-spacing wide";
  if (t === "italic") return "italic";
  return "normal case";
}

const PROJECT_LAYOUT: Record<ProjectType, string> = {
  landing: "Marketing page: one dominant hero idea, then alternating claim → proof → CTA sections. Testimonials and a single focused signup.",
  dashboard: "App shell: persistent left sidebar nav, a page header with primary action, a filter bar, a KPI row (value + delta pill), one chart card, and a dense data table with status pills. No marketing hero.",
  portfolio: "Personal site: a large authored headline, asymmetric selected-work grid, a case-study index (title · role · outcome · year), and a quiet about strip.",
  tool: "Workspace: top toolbar (tools + primary Export), left layers panel, central canvas on a subtle grid, right inspector with inputs, segmented controls and sliders. Controls keep fixed dimensions so nothing jumps.",
  content: "Publication: a masthead with issue line and section nav, an asymmetric lead story + numbered index, a ~62ch reading column with drop cap and pull quote, and an in-voice newsletter module.",
  commerce: "Storefront: breadcrumb + title, category chips, product grid (image, name, price, variant swatches, sale/stock tags), a product detail block with size chips and trust details, and a sticky cart bar.",
};

function implementationRules(lang: ResolvedDesign, brief: ReturnType<typeof getBrief>): string {
  return `- Paste the tokens below into the global stylesheet and reference them; never hard-code hex values in components
- Load fonts with the exact <link> tags below (or next/font with the same families and weights)
- Text on primary-filled buttons and badges uses --vibe-on-primary (${lang.colors.onPrimary}), never the background color by assumption
- Use --vibe-success / --vibe-warning / --vibe-error for status, never default Tailwind green/amber/red
- Do not use default Tailwind palette colors; map every color to a token
- Avoid Inter, system-ui, or any default sans-serif for headings
- Apply border-radius consistently across all interactive elements
- Before choosing a generic component pattern, check it against the Avoid list: ${brief.avoidances.map(avoidanceLabel).join(", ") || "none"}`;
}

function contrastNote(lang: ResolvedDesign): string {
  const gaps = (["light", "dark"] as const).flatMap((m) =>
    contrastChecks(lang.pair[m]).filter((c) => !c.pass).map((f) => `${m}: ${f.label} ${f.ratio}:1 < ${f.min}:1`)
  );
  if (gaps.length === 0) return "All core text/background pairs pass WCAG AA in both themes. Keep it that way: don't place muted text on colored fills.";
  return `Known contrast gaps (fix before shipping): ${gaps.join("; ")}.`;
}

function paletteRows(c: ResolvedPalette): string {
  return `- Primary: ${c.primary} (text on primary: ${c.onPrimary})
- Secondary: ${c.secondary}
- Accent: ${c.accent}
- Background: ${c.background}
- Surface (cards, panels): ${c.surface}
- Text: ${c.text}
- Text muted: ${c.textMuted}
- Border: ${c.border}
- Status: success ${c.success}, warning ${c.warning}, error ${c.error}`;
}

function paletteLines(lang: ResolvedDesign): string {
  const other = lang.mode === "dark" ? "light" : "dark";
  const otherPalette = lang.mode === "dark" ? lang.pair.light : lang.pair.dark;
  return `Primary theme (${lang.mode}):
${paletteRows(lang.colors)}

Companion ${other} theme (same roles; in the tokens below light lives in \`:root\`, dark in \`.dark\`):
${paletteRows(otherPalette)}`;
}

function themeRules(lang: ResolvedDesign): string {
  const primary = lang.mode === "dark" ? "Dark" : "Light";
  const other = lang.mode === "dark" ? "light" : "dark";
  return `${primary}-first design: ship the ${lang.mode} theme as the default (background ${lang.colors.background}).
- The ${other} theme is part of the system: every color token has a value in both \`:root\` (light) and \`.dark\`.
- Switch themes by toggling the \`dark\` class on <html> (next-themes \`attribute="class"\` works as-is). Never hard-code a color for one theme only.
- Components reference tokens, not hex values, so both themes stay in sync automatically.`;
}

function promptBody(lang: ResolvedDesign, includeCode: boolean): string {
  const preset = lang.presetId ? getPreset(lang.presetId) : null;
  const brief = getBrief(lang);
  const pillars = designPillars(lang);
  const avoidances = brief.avoidances.map(avoidancePrompt);
  const tone = describeTone(brief.tone);
  const motion = MOTION_TOKENS[lang.motion];
  const modeNote =
    preset && preset.values.mode !== lang.mode
      ? ` Adapted to a ${lang.mode} theme: where this description implies a ${preset.values.mode} background, follow the ${lang.mode} color tokens below instead.`
      : "";
  const aestheticBlurb =
    (preset?.aestheticBlurb ?? `${lang.mode === "dark" ? "Dark" : "Light"} theme with a custom design language.`) + modeNote;

  const code = includeCode
    ? `

### Tokens (paste into globals.css)
\`\`\`css
${tokensCss(lang)}
\`\`\`

### Tailwind v4 (add below the tokens if the project uses Tailwind)
\`\`\`css
@custom-variant dark (&:where(.dark, .dark *));

${tailwindThemeBlock(lang)}
\`\`\`

### Fonts (paste into <head>)
\`\`\`html
${fontsLink(lang)}
\`\`\`

Next.js projects can use next/font instead:
\`\`\`tsx
${nextFontSnippet(lang)}
\`\`\``
    : "";

  return `## Design Language: ${languageName(lang)}

Use this design language for all UI work in this project. Do not fall back to default AI-generated styles.

### Product Context${brandOf(lang) ? `\n- Product: ${brandOf(lang)}` : ""}
- Project type: ${projectLabel(brief.projectType)}
- Layout pattern: ${PROJECT_LAYOUT[brief.projectType]}
- Tone: ${tone.join("; ")}

### Design Principles
${pillars.map((p) => `- ${p}`).join("\n")}

### Avoid
${avoidances.length > 0 ? avoidances.map((a) => `- ${a}`).join("\n") : "- Do not introduce visual patterns that conflict with the design principles above."}

### Color Palette
${paletteLines(lang)}
- Accessibility: ${contrastNote(lang)}

### Typography
- Heading font: "${lang.typography.headingFont}", weight ${lang.typography.headingWeight}
- Body font: "${lang.typography.bodyFont}", weight 400, base size ${lang.typography.bodySize}px
- Mono font: "${lang.typography.monoFont}"
- Heading style: ${headingTransformDesc(lang.typography.headingTransform)}, letter-spacing ${letterSpacingEm(lang.typography.letterSpacing)}

### Shape & Spacing
- Border radius: ${radiusDesc(lang.shape.borderRadius)}, applied consistently (${lang.shape.borderRadius}px)
- Spacing density: ${SPACING_DESC[lang.shape.spacingDensity]}
- Shadows: ${shadowDesc(lang.shape.shadowStyle)}
- Borders: ${BORDER_CSS[lang.shape.borderWeight]} using the border color above

### Component Style
- Buttons: ${lang.components.buttonStyle} style; show hover, focus-visible (2px primary ring, 2px offset) and disabled states
- Cards: ${lang.components.cardStyle} style using the surface color
- Inputs: ${lang.components.inputStyle} style; error state uses the error token plus a helper message
- Links: ${lang.components.linkTreatment} treatment

### Motion
- Feel: ${lang.motion} (${motion.description})
- Default transition: ${motion.duration}ms ${motion.easing}
- Respect prefers-reduced-motion by disabling non-essential animation

### Layout & Hierarchy Rules
- Build the first screen around one dominant idea, not a generic hero/card-grid formula
- Match density to the project type: ${brief.tone.density >= 3 ? "compact, information-rich, and optimized for repeated scanning" : brief.tone.density <= 1 ? "generous, calm, and easy to read" : "balanced, with enough structure for scanning and enough room for hierarchy"}
- Keep repeated surfaces consistent: nav, cards, inputs, modals, tables, and CTAs share the same geometry and border/shadow logic
- Empty, loading, and error states use the same tone, not default framework styling

### Theme
${themeRules(lang)}

### Overall Aesthetic
${aestheticBlurb}

### Implementation Rules
${implementationRules(lang, brief)}${code}`;
}

function starterPrompt(lang: ResolvedDesign): string {
  const brief = getBrief(lang);
  const c = lang.colors;
  const brand = brandOf(lang);
  return `Build a ${projectLabel(brief.projectType).toLowerCase()}${brand ? ` for ${brand}` : ""} with a distinctive, non-generic design. Follow this design system exactly.

**Layout:** ${PROJECT_LAYOUT[brief.projectType]}

**Feel:** ${describeTone(brief.tone).join("; ")}. ${lang.mode === "dark" ? "Dark" : "Light"} theme first, with a matching ${lang.mode === "dark" ? "light" : "dark"} theme (light in \`:root\`, dark in \`.dark\` in the tokens below).

**Colors (use only these):** primary ${c.primary} with ${c.onPrimary} text on it · secondary ${c.secondary} · accent ${c.accent} · background ${c.background} · surface ${c.surface} · text ${c.text} · muted text ${c.textMuted} · border ${c.border} · success ${c.success} · warning ${c.warning} · error ${c.error}

**Type:** headings in "${lang.typography.headingFont}" ${lang.typography.headingWeight}${lang.typography.headingTransform !== "none" ? `, ${lang.typography.headingTransform}` : ""}; body in "${lang.typography.bodyFont}" at ${lang.typography.bodySize}px; mono "${lang.typography.monoFont}". Load them from Google Fonts.

**Shape:** ${lang.shape.borderRadius}px radius everywhere, ${BORDER_CSS[lang.shape.borderWeight]} borders, ${shadowDesc(lang.shape.shadowStyle)} shadows, ${lang.shape.spacingDensity} spacing. Buttons are ${lang.components.buttonStyle}, cards ${lang.components.cardStyle}, inputs ${lang.components.inputStyle}.

**Motion:** ${MOTION_TOKENS[lang.motion].duration}ms ${MOTION_TOKENS[lang.motion].easing} (${lang.motion}).

**Do not use:** ${[...brief.avoidances.map(avoidancePrompt), "default Tailwind colors", "Inter for headings"].join(", ")}.

Define these as CSS variables first:
\`\`\`css
${tokensCss(lang)}
\`\`\``;
}

export function generatePrompt(input: DesignLanguage | ResolvedDesign, format: PromptFormat): string {
  const lang = "spacingScale" in input ? (input as ResolvedDesign) : resolveDesign(input);
  const name = languageName(lang);

  if (format === "design-md") {
    return `# DESIGN.md: ${brandOf(lang) ? `${brandOf(lang)} · ` : ""}${name}

> Generated by Vibe. Attach style-tile.png alongside this file when prompting a multimodal agent.

${promptBody(lang, true)}`;
  }

  if (format === "claude-md") {
    return `# Design rules (CLAUDE.md / AGENTS.md)

These rules govern every UI change in this repository. Read them before writing or editing any component, page, or stylesheet. If a request conflicts with them, follow these rules and say so.

${promptBody(lang, true)}

### Agent checklist
- [ ] Tokens from this file are in the global stylesheet before any component work
- [ ] No hex values or Tailwind palette colors outside the token definitions
- [ ] Every interactive element has hover, focus-visible and disabled states
- [ ] Text contrast meets WCAG AA (4.5:1 body, 3:1 large text and UI)`;
  }

  if (format === "cursor-mdc") {
    return `---
description: ${name}: the project's design language. Apply to all UI, styling, and component work.
globs: **/*.tsx, **/*.jsx, **/*.css, **/*.html, **/*.vue, **/*.svelte
alwaysApply: false
---

${promptBody(lang, true)}

### Cursor rules
- Always refer back to these tokens before choosing colors or fonts
- Never suggest Inter, Roboto, or system-ui as heading fonts
- Never suggest default Tailwind blue or purple unless Primary is that color`;
  }

  return starterPrompt(lang);
}

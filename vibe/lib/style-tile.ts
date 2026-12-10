import type { ResolvedDesign } from "./types";
import { getFontByName } from "./fonts";
import { colorTokens } from "./code-exports";
import { brandOf, languageName, projectLabel, getBrief } from "./design-brief";
import { MOTION_TOKENS } from "./resolve";

/**
 * Draws a style tile (swatches, type scale, buttons, inputs, card, status) to a
 * canvas with Canvas 2D. Multimodal coding agents get a visual reference to
 * pair with DESIGN.md.
 */

const W = 1600;
const H = 1000;
const SHADOW_BLUR = { none: 0, subtle: 4, elevated: 16, dramatic: 32 } as const;
const BORDER_PX = { none: 0, hairline: 1, medium: 2, heavy: 3 } as const;

function family(name: string): string {
  return getFontByName(name)?.family ?? `'${name}', sans-serif`;
}

async function loadFonts(lang: ResolvedDesign) {
  if (typeof document === "undefined" || !document.fonts) return;
  const t = lang.typography;
  const specs = [
    `${t.headingWeight} 40px ${family(t.headingFont)}`,
    `italic ${t.headingWeight} 40px ${family(t.headingFont)}`,
    `400 16px ${family(t.bodyFont)}`,
    `600 16px ${family(t.bodyFont)}`,
    `400 16px ${family(t.monoFont)}`,
  ];
  await Promise.all(specs.map((s) => document.fonts.load(s).catch(() => [])));
  await document.fonts.ready;
}

function withAlpha(hex: string, a: number): string {
  const clean = hex.trim();
  const full = /^#[0-9a-f]{3}$/i.test(clean)
    ? `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
    : clean.slice(0, 7);
  return full + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0");
}

export async function renderStyleTile(lang: ResolvedDesign, scale = 2): Promise<HTMLCanvasElement> {
  await loadFonts(lang);
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(scale, scale);

  const { colors: c, typography: t, shape } = lang;
  const r = shape.borderRadius;
  const bw = BORDER_PX[shape.borderWeight];
  const headingStyle = t.headingTransform === "italic" ? "italic " : "";
  const tracking = `${(t.letterSpacing * 0.02).toFixed(2)}em`;
  const hasLetterSpacing = "letterSpacing" in ctx;
  const ctxLS = ctx as CanvasRenderingContext2D & { letterSpacing?: string };

  const heading = (text: string, x: number, y: number, size: number, color = c.text, maxWidth?: number) => {
    ctx.font = `${headingStyle}${t.headingWeight} ${size}px ${family(t.headingFont)}`;
    if (hasLetterSpacing) ctxLS.letterSpacing = `${(t.letterSpacing * 0.02 * size).toFixed(2)}px`;
    ctx.fillStyle = color;
    ctx.fillText(t.headingTransform === "uppercase" ? text.toUpperCase() : text, x, y, maxWidth);
    if (hasLetterSpacing) ctxLS.letterSpacing = "0px";
  };
  const body = (text: string, x: number, y: number, size = 15, color = c.text, weight = 400) => {
    ctx.font = `${weight} ${size}px ${family(t.bodyFont)}`;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  const mono = (text: string, x: number, y: number, size = 12, color = c.textMuted) => {
    ctx.font = `400 ${size}px ${family(t.monoFont)}`;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  const label = (text: string, x: number, y: number) => {
    ctx.font = `600 11px ${family(t.bodyFont)}`;
    if (hasLetterSpacing) ctxLS.letterSpacing = "1.5px";
    ctx.fillStyle = c.textMuted;
    ctx.fillText(text.toUpperCase(), x, y);
    if (hasLetterSpacing) ctxLS.letterSpacing = "0px";
  };
  const rect = (x: number, y: number, w: number, h: number, radius: number, fill?: string, stroke?: string, strokeW = 1) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(radius, h / 2, w / 2));
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke && strokeW > 0) {
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  const textWidth = (text: string, size: number, weight = 600) => {
    ctx.font = `${weight} ${size}px ${family(t.bodyFont)}`;
    return ctx.measureText(text).width;
  };

  const button = (text: string, x: number, y: number, variant: "primary" | "secondary" | "ghost" | "disabled") => {
    const w = textWidth(text, 15) + 40;
    const h = 42;
    ctx.save();
    if (variant === "disabled") ctx.globalAlpha = 0.45;
    if (variant === "primary" || variant === "disabled") {
      switch (lang.components.buttonStyle) {
        case "filled":
          rect(x, y, w, h, r, c.primary);
          body(text, x + 20, y + 26, 15, c.onPrimary, 600);
          break;
        case "outline":
          rect(x, y, w, h, r, undefined, c.primary, Math.max(bw, 1.5));
          body(text, x + 20, y + 26, 15, c.primary, 600);
          break;
        case "ghost":
          rect(x, y, w, h, r, withAlpha(c.primary, 0.1));
          body(text, x + 20, y + 26, 15, c.primary, 600);
          break;
        case "underline":
          body(text, x, y + 26, 15, c.primary, 600);
          ctx.fillStyle = c.primary;
          ctx.fillRect(x, y + 32, w - 40, 1.5);
          break;
      }
    } else if (variant === "secondary") {
      rect(x, y, w, h, r, undefined, c.border, Math.max(bw, 1));
      body(text, x + 20, y + 26, 15, c.text, 500);
    } else {
      body(text, x + 20, y + 26, 15, c.text, 500);
    }
    ctx.restore();
    return w;
  };

  // Background
  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, W, H);

  // Header
  const brief = getBrief(lang);
  const brand = brandOf(lang);
  label(`Style tile · ${brand ? `${languageName(lang)} · ` : ""}${projectLabel(brief.projectType)} · ${lang.mode} theme`, 60, 64);
  heading(brand ?? languageName(lang), 60, 118, 48, c.text, 900);
  mono(`radius ${r}px · border ${bw}px · ${shape.shadowStyle} shadow · ${shape.spacingDensity} spacing · motion ${lang.motion} ${MOTION_TOKENS[lang.motion].duration}ms`, 60, 148, 13);
  ctx.fillStyle = c.border;
  ctx.fillRect(60, 172, W - 120, 1);

  // Palette (left)
  label("Palette", 60, 212);
  const tokens = colorTokens(lang);
  const sw = 168;
  const sh = 96;
  tokens.forEach(([name, value], i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 60 + col * (sw + 12);
    const y = 228 + row * (sh + 46);
    rect(x, y, sw, sh, Math.min(r, 14), value, c.border, 1);
    body(name, x, y + sh + 20, 13, c.text, 600);
    mono(value.toUpperCase(), x, y + sh + 36, 12);
  });

  // Type scale (left, below palette)
  const ty = 690;
  label("Type", 60, ty);
  heading("Aa Display", 60, ty + 70, 64, c.text, 700);
  heading("Heading two", 60, ty + 122, 34);
  heading("Heading three", 60, ty + 162, 24);
  body(`${t.bodyFont} ${t.bodySize}px: the quick brown fox jumps over the lazy dog.`, 60, ty + 200, 17);
  mono(`${t.headingFont} ${t.headingWeight} · tracking ${tracking} · ${t.monoFont}`, 60, ty + 228, 13);
  mono("const vibe = resolve(tokens);", 60, ty + 252, 14, c.text);

  // Right column
  const rx = 820;
  const rw = W - rx - 60;
  label("Buttons", rx, 212);
  let bx = rx;
  bx += button("Get started", bx, 228, "primary") + 14;
  bx += button("Secondary", bx, 228, "secondary") + 14;
  bx += button("Ghost", bx, 228, "ghost") + 14;
  button("Disabled", bx, 228, "disabled");
  // Focus ring sample
  const fw = textWidth("Focused", 15) + 40;
  rect(rx - 3, 290 - 3, fw + 6, 48, r + 3, undefined, c.primary, 2);
  button("Focused", rx, 290, "primary");
  body("focus-visible: 2px primary ring", rx + fw + 20, 318, 13, c.textMuted);

  // Inputs
  label("Inputs", rx, 382);
  const inputW = (rw - 20) / 2;
  const drawInput = (x: number, y: number, value: string, state: "default" | "focus" | "error") => {
    const line = state === "error" ? c.error : state === "focus" ? c.primary : c.border;
    const lw = Math.max(bw, 1) + (state === "default" ? 0 : 0.5);
    if (lang.components.inputStyle === "underline") {
      ctx.fillStyle = line;
      ctx.fillRect(x, y + 40, inputW, lw);
      body(value, x, y + 26, 15, state === "default" ? c.textMuted : c.text);
    } else {
      rect(x, y, inputW, 44, r, lang.components.inputStyle === "filled" ? withAlpha(c.text, 0.06) : c.surface, state === "default" && lang.components.inputStyle === "filled" ? undefined : line, lw);
      body(value, x + 14, y + 28, 15, state === "default" ? c.textMuted : c.text);
    }
  };
  drawInput(rx, 398, "you@example.com", "default");
  drawInput(rx + inputW + 20, 398, "Northstar", "focus");
  drawInput(rx, 466, "ada@", "error");
  body("Enter a complete email address.", rx, 532, 13, c.error);

  // Card
  label("Card", rx, 580);
  const cardY = 596;
  const cardH = 190;
  ctx.save();
  if (lang.components.cardStyle === "elevated" || lang.components.cardStyle === "glass") {
    ctx.shadowColor = "rgba(0,0,0,0.16)";
    ctx.shadowBlur = SHADOW_BLUR[shape.shadowStyle] || 16;
    ctx.shadowOffsetY = 4;
  }
  rect(rx, cardY, rw, cardH, r, c.surface, lang.components.cardStyle === "bordered" || lang.components.cardStyle === "glass" ? c.border : undefined, Math.max(bw, 1));
  ctx.restore();
  heading("Card heading", rx + 24, cardY + 48, 26, c.text, rw - 48);
  body("Surface color, shared radius, and the same border logic as inputs.", rx + 24, cardY + 82, 15, c.textMuted);
  button("Primary action", rx + 24, cardY + 112, "primary");

  // Status badges
  label("Status", rx, 830);
  let px = rx;
  for (const [name, color] of [["Live", c.success], ["Pending", c.warning], ["Failed", c.error], ["Tag", c.primary]] as const) {
    const w = textWidth(`● ${name}`, 13) + 22;
    rect(px, 846, w, 28, 14, withAlpha(color, lang.mode === "dark" ? 0.2 : 0.12));
    body(`● ${name}`, px + 11, 865, 13, color, 600);
    px += w + 10;
  }
  // Alert
  rect(rx, 892, rw, 52, Math.min(r, 10), withAlpha(c.error, lang.mode === "dark" ? 0.16 : 0.09));
  ctx.fillStyle = c.error;
  ctx.fillRect(rx, 892, 3, 52);
  body("Payment failed", rx + 18, 923, 15, c.error, 700);
  body("Update the card on file to keep your plan.", rx + 150, 923, 15, c.text);

  // Footer
  mono("Generated with Vibe · pair with DESIGN.md", W - 60 - 330, H - 28, 12);
  return canvas;
}

export async function styleTileBlob(lang: ResolvedDesign): Promise<Blob> {
  const canvas = await renderStyleTile(lang);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png")
  );
}

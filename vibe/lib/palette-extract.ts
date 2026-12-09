import type { ColorPalette, ThemeMode } from "./types";
import { autoFixContrast, ensureContrast, hexToHsl, hslToHex } from "./contrast";

/**
 * Extract a harmonious 8-token palette from an image, entirely in the browser:
 * downsample on a <canvas>, k-means in RGB, then assign clusters to roles by
 * lightness and saturation. Contrast is repaired before returning.
 */

type RGB = [number, number, number];

function toHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

function dist2(a: RGB, b: RGB) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

function kmeans(pixels: RGB[], k: number, iterations = 12): { color: RGB; count: number }[] {
  // Deterministic farthest-point seeding: stable results for the same image.
  const centers: RGB[] = [pixels[Math.floor(pixels.length / 2)]];
  while (centers.length < k) {
    let best = pixels[0];
    let bestD = -1;
    for (let i = 0; i < pixels.length; i += 3) {
      const d = Math.min(...centers.map((c) => dist2(c, pixels[i])));
      if (d > bestD) {
        bestD = d;
        best = pixels[i];
      }
    }
    centers.push(best);
  }

  let counts = new Array(k).fill(0);
  for (let it = 0; it < iterations; it++) {
    const sums = centers.map(() => [0, 0, 0]);
    counts = new Array(k).fill(0);
    for (const p of pixels) {
      let idx = 0;
      let bd = Infinity;
      for (let c = 0; c < k; c++) {
        const d = dist2(p, centers[c]);
        if (d < bd) {
          bd = d;
          idx = c;
        }
      }
      sums[idx][0] += p[0];
      sums[idx][1] += p[1];
      sums[idx][2] += p[2];
      counts[idx]++;
    }
    for (let c = 0; c < k; c++) {
      if (counts[c]) centers[c] = [sums[c][0] / counts[c], sums[c][1] / counts[c], sums[c][2] / counts[c]];
    }
  }
  return centers.map((color, i) => ({ color, count: counts[i] })).filter((c) => c.count > 0);
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Revoke after decode; the pixels are already in memory.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export interface ExtractedPalette {
  palette: ColorPalette;
  /** Dominant clusters, most common first (for display). */
  swatches: string[];
}

export async function extractPalette(file: Blob, mode: ThemeMode): Promise<ExtractedPalette> {
  const img = await loadImage(file);
  const size = 72;
  const ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight, 1);
  const w = Math.max(1, Math.round(img.naturalWidth * ratio));
  const h = Math.max(1, Math.round(img.naturalHeight * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const pixels: RGB[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // skip transparent
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (pixels.length < 8) throw new Error("Image has too few opaque pixels");

  const clusters = kmeans(pixels, 7).sort((a, b) => b.count - a.count);
  const total = clusters.reduce((n, c) => n + c.count, 0);
  const info = clusters.map((c) => {
    const hex = toHex(c.color);
    return { hex, share: c.count / total, ...hexToHsl(hex) };
  });

  // Brand colors: the most saturated clusters, weighted by presence.
  const vivid = [...info]
    .filter((c) => c.s > 18 && c.l > 12 && c.l < 88)
    .sort((a, b) => b.s * Math.sqrt(b.share + 0.05) - a.s * Math.sqrt(a.share + 0.05));
  // Neutral anchor: the dominant cluster, lightness forced to the theme.
  const anchor = info[0];
  // Tint neutrals with the dominant color when it has any hue (cream stays cream), else the lead brand color.
  const neutralHue = anchor.s >= 8 ? anchor.h : (vivid[0] ?? anchor).h;
  const neutralSat = Math.min(anchor.s, 22);

  const pickBrand = (i: number, fallbackHueShift: number) => {
    const c = vivid[i];
    if (c) return c.hex;
    const base = vivid[0] ?? anchor;
    return hslToHex((base.h + fallbackHueShift) % 360, Math.max(base.s, 45), mode === "dark" ? 62 : 42);
  };

  const background = mode === "dark" ? hslToHex(neutralHue, neutralSat * 0.6, 7) : hslToHex(neutralHue, neutralSat * 0.7, 97);
  const surface = mode === "dark" ? hslToHex(neutralHue, neutralSat * 0.6, 12) : hslToHex(neutralHue, neutralSat * 0.8, 93);
  const border = mode === "dark" ? hslToHex(neutralHue, neutralSat * 0.5, 22) : hslToHex(neutralHue, neutralSat * 0.6, 84);
  const text = mode === "dark" ? hslToHex(neutralHue, Math.min(neutralSat, 12), 93) : hslToHex(neutralHue, Math.min(neutralSat, 18), 10);
  const textMuted = ensureContrast(mode === "dark" ? hslToHex(neutralHue, 10, 64) : hslToHex(neutralHue, 10, 40), background, 4.5);

  const palette: ColorPalette = {
    primary: pickBrand(0, 0),
    secondary: pickBrand(1, 30),
    accent: pickBrand(2, 180),
    background,
    surface,
    text,
    textMuted,
    border,
  };
  return { palette: autoFixContrast(palette), swatches: info.map((c) => c.hex) };
}

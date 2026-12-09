import type { DesignLanguage } from "./types";

/**
 * What an AI coding tool produces with no design direction: Inter, a
 * blue-to-violet primary, rounded white cards on pale gray, soft shadows.
 * Rendered next to the user's language in the Before/After split.
 */
export const GENERIC_DEFAULT: DesignLanguage = {
  presetId: null,
  mode: "light",
  colors: {
    primary: "#6366f1",
    secondary: "#8b5cf6",
    accent: "#3b82f6",
    background: "#f8fafc",
    surface: "#ffffff",
    text: "#0f172a",
    textMuted: "#64748b",
    border: "#e2e8f0",
    onPrimary: "#ffffff",
  },
  typography: {
    headingFont: "Inter",
    bodyFont: "Inter",
    monoFont: "JetBrains Mono",
    headingWeight: 700,
    bodySize: 16,
    headingTransform: "none",
    letterSpacing: -1,
  },
  shape: {
    borderRadius: 12,
    spacingDensity: "default",
    shadowStyle: "subtle",
    borderWeight: "hairline",
  },
  components: {
    buttonStyle: "filled",
    cardStyle: "elevated",
    inputStyle: "bordered",
    linkTreatment: "color-only",
  },
  motion: "snappy",
  toneLocks: ["color", "type", "shape"],
};

export type SpacingDensity = "compact" | "default" | "generous";
export type ShadowStyle = "none" | "subtle" | "elevated" | "dramatic";

export const SHADOW_CSS_MAP: Record<ShadowStyle, string> = {
  none: "none",
  subtle: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)",
  elevated: "0 4px 16px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.08)",
  dramatic: "0 8px 32px rgba(0,0,0,0.24), 0 2px 8px rgba(0,0,0,0.12)",
};
export type BorderWeight = "none" | "hairline" | "medium" | "heavy";
export type ButtonStyle = "filled" | "outline" | "ghost" | "underline";
export type CardStyle = "flat" | "bordered" | "elevated" | "glass";
export type InputStyle = "underline" | "bordered" | "filled";
export type LinkTreatment = "underline" | "color-only" | "arrow";
export type HeadingTransform = "none" | "uppercase" | "italic";
export type ThemeMode = "light" | "dark";
export type PromptFormat = "design-md" | "claude-md" | "cursor-mdc" | "starter";
export type MotionFeel = "snappy" | "editorial" | "playful" | "none";
/** Token groups the tone sliders can drive. Locked groups ignore tone deltas. */
export type TokenGroup = "color" | "type" | "shape";
export type PreviewView = "page" | "specimen";
export type PreviewViewport = "desktop" | "mobile";
export type ProjectType = "landing" | "dashboard" | "portfolio" | "tool" | "content" | "commerce";
export type ToneAxisKey =
  | "energy"
  | "warmth"
  | "structure"
  | "maturity"
  | "density";
export type PresetId =
  | "editorial"
  | "minimal"
  | "dashboard"
  | "corporate"
  | "saas"
  | "monochrome"
  | "playful"
  | "retro"
  | "brutalist"
  | "studio"
  | "whimsical"
  | "luxury"
  | "organic"
  | "neon"
  | "candy"
  | "startup"
  | "handcraft"
  | "cyberpunk";

export type MoodGroup = "professional" | "creative" | "bold";

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  /** Text/icon color on primary-filled surfaces. Derived for best contrast when unset. */
  onPrimary?: string;
  success?: string;
  warning?: string;
  error?: string;
}

/** Palette with every semantic token resolved. */
export interface ResolvedPalette extends ColorPalette {
  onPrimary: string;
  success: string;
  warning: string;
  error: string;
}

export interface Typography {
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  headingWeight: number; // 300–900
  bodySize: number; // 14–20
  headingTransform: HeadingTransform;
  letterSpacing: number; // -2 to 4 (tenths of em, so -0.2em to 0.4em)
}

export interface Shape {
  borderRadius: number; // 0–24px
  spacingDensity: SpacingDensity;
  shadowStyle: ShadowStyle;
  borderWeight: BorderWeight;
}

export interface ComponentStyle {
  buttonStyle: ButtonStyle;
  cardStyle: CardStyle;
  inputStyle: InputStyle;
  linkTreatment: LinkTreatment;
}

export interface DesignLanguage {
  presetId: PresetId | null;
  colors: ColorPalette;
  typography: Typography;
  shape: Shape;
  components: ComponentStyle;
  mode: ThemeMode;
  /** The palette for the other mode (light ↔ dark). Derived from `colors` when unset. */
  altColors?: ColorPalette;
  /** Optional product / brand name shown in previews and exports. */
  brandName?: string;
  designBrief?: DesignBrief;
  /** Motion feel. Derived from tone when unset. */
  motion?: MotionFeel;
  /** The tone the stored tokens were authored at. Tone sliders apply deltas from here. */
  toneBaseline?: ToneProfile;
  /** Token groups the user edited by hand; tone sliders no longer move them. */
  toneLocks?: TokenGroup[];
}

/** The effective design after tone deltas and derived tokens: what the preview and exports render. */
export interface ResolvedDesign extends DesignLanguage {
  colors: ResolvedPalette;
  /** Both palettes, resolved the same way: exports ship a light and a dark theme. */
  pair: { light: ResolvedPalette; dark: ResolvedPalette };
  motion: MotionFeel;
  /** Continuous spacing multiplier (1 = default density). */
  spacingScale: number;
}

export interface ToneProfile {
  energy: number; // 0 calm, 4 energetic
  warmth: number; // 0 cool, 4 warm
  structure: number; // 0 expressive, 4 utilitarian
  maturity: number; // 0 approachable, 4 premium
  density: number; // 0 airy, 4 dense
}

export interface DesignBrief {
  projectType: ProjectType;
  tone: ToneProfile;
  avoidances: string[];
}

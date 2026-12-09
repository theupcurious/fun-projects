import type { DesignLanguage } from "./types";
import { DEFAULT_DESIGN } from "./presets";
import { DEFAULT_BRIEF } from "./design-brief";

function safeEncode(obj: unknown): string {
  try {
    return btoa(encodeURIComponent(JSON.stringify(obj)));
  } catch {
    return "";
  }
}

function safeDecode(str: string): unknown {
  try {
    return JSON.parse(decodeURIComponent(atob(str)));
  } catch {
    return null;
  }
}

export function encodeDesignToHash(lang: DesignLanguage): string {
  return "#v1:" + safeEncode(lang);
}

export function decodeHashToDesign(hash: string): DesignLanguage | null {
  if (!hash.startsWith("#v1:")) return null;
  const encoded = hash.slice(4);
  const decoded = safeDecode(encoded);
  if (!decoded || typeof decoded !== "object") return null;
  return normalizeDesign(decoded as Partial<DesignLanguage>);
}

/** Merge deeply so partial/older saved designs keep missing nested tokens from defaults. */
export function normalizeDesign(partial: Partial<DesignLanguage>): DesignLanguage {
  return {
    ...DEFAULT_DESIGN,
    ...partial,
    colors: {
      ...DEFAULT_DESIGN.colors,
      ...(partial.colors ?? {}),
    },
    typography: {
      ...DEFAULT_DESIGN.typography,
      ...(partial.typography ?? {}),
    },
    shape: {
      ...DEFAULT_DESIGN.shape,
      ...(partial.shape ?? {}),
    },
    components: {
      ...DEFAULT_DESIGN.components,
      ...(partial.components ?? {}),
    },
    designBrief: {
      ...DEFAULT_BRIEF,
      ...DEFAULT_DESIGN.designBrief,
      ...(partial.designBrief ?? {}),
      tone: {
        ...DEFAULT_BRIEF.tone,
        ...DEFAULT_DESIGN.designBrief?.tone,
        ...(partial.designBrief?.tone ?? {}),
      },
      avoidances: partial.designBrief?.avoidances ?? DEFAULT_DESIGN.designBrief?.avoidances ?? DEFAULT_BRIEF.avoidances,
    },
  };
}

export function getShareUrl(lang: DesignLanguage): string {
  if (typeof window === "undefined") return "";
  const hash = encodeDesignToHash(lang);
  return `${window.location.origin}${window.location.pathname}${hash}`;
}

export function readDesignFromUrl(): DesignLanguage | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash;
  if (!hash) return null;
  return decodeHashToDesign(hash);
}

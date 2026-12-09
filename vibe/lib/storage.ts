import type { DesignLanguage } from "./types";
import { normalizeDesign } from "./url-state";

const WORK_KEY = "vibe:work:v1";
const SNAPSHOTS_KEY = "vibe:snapshots:v1";

export type SavedView = "welcome" | "editor";

export interface SavedWork {
  lang: DesignLanguage;
  view: SavedView;
  savedAt: number;
}

export interface Snapshot {
  id: string;
  name: string;
  createdAt: number;
  lang: DesignLanguage;
}

function read<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or disabled (private mode): autosave is best-effort.
  }
}

export function loadWork(): SavedWork | null {
  const saved = read<SavedWork>(WORK_KEY);
  if (!saved?.lang) return null;
  return { ...saved, lang: normalizeDesign(saved.lang) };
}

export function saveWork(lang: DesignLanguage, view: SavedView) {
  write(WORK_KEY, { lang, view, savedAt: Date.now() } satisfies SavedWork);
}

export function loadSnapshots(): Snapshot[] {
  const list = read<Snapshot[]>(SNAPSHOTS_KEY);
  if (!Array.isArray(list)) return [];
  return list
    .filter((s) => s && s.id && s.lang)
    .map((s) => ({ ...s, lang: normalizeDesign(s.lang) }));
}

export function saveSnapshots(list: Snapshot[]) {
  write(SNAPSHOTS_KEY, list);
}

export function newSnapshot(name: string, lang: DesignLanguage): Snapshot {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || "Untitled snapshot",
    createdAt: Date.now(),
    lang,
  };
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ColorPalette,
  DesignLanguage,
  PresetId,
  PreviewView,
  PreviewViewport,
  ResolvedDesign,
  ResolvedPalette,
  ThemeMode,
  TokenGroup,
} from "@/lib/types";
import { DEFAULT_DESIGN, getPreset, getRandomDesign } from "@/lib/presets";
import { useHistory } from "@/lib/use-history";
import { encodeDesignToHash, readDesignFromUrl } from "@/lib/url-state";
import { loadSnapshots, loadWork, newSnapshot, saveSnapshots, saveWork, type Snapshot } from "@/lib/storage";
import { lockGroup, resolveDesign, toneBaselineOf, toneDrivenGroups, unlockGroup, withMode } from "@/lib/resolve";
import { autoFixContrast, invertPalette } from "@/lib/contrast";
import { brandOf, getBrief, languageName, projectLabel, toneForPreset } from "@/lib/design-brief";
import { GENERIC_DEFAULT } from "@/lib/generic-default";
import { getColorVariants, getTypographyVariants } from "@/lib/variants";
import { MoodPicker } from "@/components/mood-picker";
import { ColorSection } from "@/components/controls/color-section";
import { TypographySection } from "@/components/controls/typography-section";
import { ShapeSection } from "@/components/controls/shape-section";
import { ComponentSection } from "@/components/controls/component-section";
import { ThemeSection } from "@/components/controls/theme-section";
import { MotionSection } from "@/components/controls/motion-section";
import { BriefSection } from "@/components/controls/brief-section";
import { PreviewFrame } from "@/components/preview/preview-frame";
import { PreviewTemplate } from "@/components/preview/templates";
import { PreviewToolbar, type CompareTarget } from "@/components/preview-toolbar";
import { ContrastBadge, ContrastList } from "@/components/contrast-badge";
import { SnapshotsPanel } from "@/components/snapshots-panel";
import { ExportBar } from "@/components/export-bar";
import { FontLoader } from "@/components/font-loader";
import { WelcomeScreen } from "@/components/welcome-screen";
import { GuidedFlow } from "@/components/guided-flow";
import { LanguageSummary } from "@/components/language-summary";
import { cn } from "@/lib/utils";

type SideTab = "brief" | "tokens" | "summary";
type TokenSection = "color" | "type" | "shape" | "components" | "motion" | "theme";
type AppView = "welcome" | "guided" | "editor";

const SIDE_TABS: { id: SideTab; label: string }[] = [
  { id: "brief", label: "Brief" },
  { id: "tokens", label: "Tokens" },
  { id: "summary", label: "Summary & checks" },
];

const TOKEN_SECTIONS: { id: TokenSection; label: string; group?: TokenGroup }[] = [
  { id: "color", label: "Color", group: "color" },
  { id: "type", label: "Type", group: "type" },
  { id: "shape", label: "Shape", group: "shape" },
  { id: "components", label: "Components" },
  { id: "motion", label: "Motion" },
  { id: "theme", label: "Theme" },
];

const CORE_COLOR_KEYS = ["primary", "secondary", "accent", "background", "surface", "text", "textMuted", "border"] as const;
const SEMANTIC_KEYS = ["onPrimary", "success", "warning", "error"] as const;

/**
 * Store an edited palette. Core tokens are always stored; semantic tokens only
 * when the user set them (so derived ones keep tracking primary/background).
 */
function storePalette(prev: ColorPalette, resolvedPrev: ResolvedPalette, next: Partial<ResolvedPalette>): ColorPalette {
  const out = {} as ColorPalette;
  for (const k of CORE_COLOR_KEYS) out[k] = next[k] ?? prev[k];
  for (const k of SEMANTIC_KEYS) {
    const v = next[k];
    if (prev[k] !== undefined) out[k] = v ?? prev[k];
    else if (v !== undefined && v !== resolvedPrev[k]) out[k] = v;
  }
  return out;
}

function SectionHeader({ label, active, onClick, note }: { label: string; active: boolean; onClick: () => void; note?: string }) {
  return (
    <button
      onClick={onClick}
      aria-expanded={active}
      className={cn(
        "flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-widest transition-colors",
        active ? "text-white" : "text-white/70 hover:text-white"
      )}
    >
      <span>
        {label}
        {note && <span className="ml-2 text-[11px] font-normal normal-case tracking-normal text-white/60">{note}</span>}
      </span>
      <svg viewBox="0 0 10 10" className={cn("h-3 w-3 transition-transform", active ? "rotate-180" : "")} fill="none" aria-hidden>
        <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function Viewport({
  lang,
  view,
  viewport,
  label,
  fitDesktop = false,
}: {
  lang: ResolvedDesign;
  view: PreviewView;
  viewport: PreviewViewport;
  label: string;
  fitDesktop?: boolean;
}) {
  if (viewport === "mobile") {
    return (
      <div className="flex h-full justify-center overflow-hidden">
        <div className="h-full w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-[#2a2a2a] shadow-[0_20px_50px_rgba(22,19,15,0.3)]">
          <PreviewFrame lang={lang} label={label}>
            <PreviewTemplate lang={lang} view={view} />
          </PreviewFrame>
        </div>
      </div>
    );
  }
  const frame = (
    <PreviewFrame lang={lang} label={label}>
      <PreviewTemplate lang={lang} view={view} />
    </PreviewFrame>
  );
  // Padding lives outside PreviewFrame/FitWidth: both measure their own box.
  return (
    <div className="h-full overflow-hidden rounded-lg shadow-[0_0_0_1px_rgba(22,19,15,0.14),0_18px_48px_rgba(22,19,15,0.18)]">
      {fitDesktop ? <FitWidth minWidth={1100}>{frame}</FitWidth> : frame}
    </div>
  );
}

const STAGE_STYLE: React.CSSProperties = {
  // A darker sheet of the same paper with a dot grid, like a cutting mat.
  backgroundColor: "#e4ddcf",
  backgroundImage: "radial-gradient(rgba(22,19,15,0.14) 1px, transparent 1px)",
  backgroundSize: "18px 18px",
};

/**
 * Lays children out at `minWidth` and scales them down to fit, so a half-width
 * compare pane still shows the desktop layout instead of collapsing to mobile.
 */
function FitWidth({ minWidth, children }: { minWidth: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: minWidth, h: 800 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(1, box.w / minWidth);
  const width = scale < 1 ? minWidth : box.w;
  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      <div style={{ width, height: box.h / scale, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
    </div>
  );
}

export default function Page() {
  const { state: lang, set: setLang, reset, undo, redo, canUndo, canRedo } = useHistory<DesignLanguage>(DEFAULT_DESIGN);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<AppView>("welcome");
  const [hasWork, setHasWork] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>("brief");
  const [openToken, setOpenToken] = useState<TokenSection | null>("color");
  const [showDirections, setShowDirections] = useState(false);
  const [mobileTab, setMobileTab] = useState<"controls" | "preview">("controls");
  const [previewView, setPreviewView] = useState<PreviewView>("page");
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [compare, setCompare] = useState<CompareTarget>("off");
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [savedFlash, setSavedFlash] = useState(false);

  const resolved = useMemo(() => resolveDesign(lang), [lang]);
  const brief = getBrief(lang);

  // Restore: a shared link wins, then autosaved work. Deferred a tick so the
  // first client render matches the static HTML.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const fromUrl = readDesignFromUrl();
      const saved = loadWork();
      setSnapshots(loadSnapshots());
      if (fromUrl) {
        reset(fromUrl);
        setView("editor");
        setHasWork(true);
      } else if (saved) {
        reset(saved.lang);
        setView(saved.view === "editor" ? "editor" : "welcome");
        setHasWork(true);
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [reset]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const unexpected = Array.from(document.querySelectorAll("script")).filter((el) => {
      const src = el.getAttribute("src");
      if (!src) return false; // ignore inline Next data scripts
      return !src.includes("/_next/") && !src.startsWith(window.location.origin);
    });
    if (unexpected.length > 0) {
      console.warn(
        "[Vibe] Non-Next scripts detected (likely extension/devtool injection):",
        unexpected.map((el) => el.getAttribute("src"))
      );
    }
  }, []);

  // Autosave + keep the URL hash shareable while editing.
  useEffect(() => {
    if (!hydrated || view !== "editor") return;
    saveWork(lang, "editor");
    const hash = encodeDesignToHash(lang);
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, [lang, view, hydrated]);

  function goEditor() {
    setView("editor");
    setHasWork(true);
  }

  function goWelcome() {
    saveWork(lang, "welcome");
    window.history.replaceState(null, "", window.location.pathname);
    setView("welcome");
  }

  function selectPreset(id: PresetId) {
    const preset = getPreset(id);
    if (!preset) return;
    setLang((current) => ({
      ...preset.values,
      designBrief: { ...getBrief(current), tone: toneForPreset(id) },
      toneBaseline: toneForPreset(id),
      toneLocks: [],
      brandName: current.brandName,
    }));
    setShowDirections(false);
  }

  function randomize() {
    const random = getRandomDesign();
    setLang((current) => ({
      ...random,
      brandName: current.brandName,
      designBrief: { ...getBrief(current), tone: random.toneBaseline ?? getBrief(current).tone },
    }));
    setShowDirections(false);
  }

  function autoFix() {
    setLang((l) => {
      const r = resolveDesign(l);
      const fixed = autoFixContrast(r.colors);
      const colors = storePalette(l.colors, r.colors, fixed);
      return lockGroup({ ...l, colors, altColors: syncAlt(l, r, colors) }, "color");
    });
  }

  function editColors(next: Partial<ResolvedPalette>) {
    setLang((l) => {
      const r = resolveDesign(l);
      // Start from what the user saw (tone included), so nothing jumps.
      const seen = storePalette(l.colors, r.colors, { ...pickCore(r.colors), ...next });
      return lockGroup({ ...l, colors: seen, altColors: syncAlt(l, r, seen), toneBaseline: toneBaselineOf(l) }, "color");
    });
  }

  function saveSnapshot(name: string) {
    const snap = newSnapshot(name || `${languageName(lang)} ${snapshots.length + 1}`, lang);
    const list = [snap, ...snapshots];
    setSnapshots(list);
    saveSnapshots(list);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1600);
  }

  function setMode(m: ThemeMode) {
    // Keep presetId: the direction (name, type pairings, prompt blurb) survives a mode flip.
    setLang((l) => withMode(l, m));
  }

  function deleteSnapshot(s: Snapshot) {
    const list = snapshots.filter((x) => x.id !== s.id);
    setSnapshots(list);
    saveSnapshots(list);
    if (compare === `snapshot:${s.id}`) setCompare("off");
  }

  const compareLang = useMemo<ResolvedDesign | null>(() => {
    if (compare === "off") return null;
    if (compare === "generic") return resolveDesign({ ...GENERIC_DEFAULT, designBrief: brief });
    const snap = snapshots.find((s) => `snapshot:${s.id}` === compare);
    if (!snap) return null;
    // Same project type on both sides, so the comparison is about the language.
    return resolveDesign({ ...snap.lang, designBrief: { ...getBrief(snap.lang), projectType: brief.projectType } });
  }, [compare, snapshots, brief]);

  const compareLabel = compare === "generic" ? "Before: Generic AI default" : `Snapshot: ${snapshots.find((s) => `snapshot:${s.id}` === compare)?.name ?? ""}`;

  const activeFonts = useMemo(() => {
    const t = resolved.typography;
    const fonts = [t.headingFont, t.bodyFont, t.monoFont];
    if (compareLang) fonts.push(compareLang.typography.headingFont, compareLang.typography.bodyFont);
    return fonts;
  }, [resolved.typography, compareLang]);

  const locks = lang.toneLocks ?? [];
  const driven = toneDrivenGroups(lang);
  const presetName = lang.presetId ? getPreset(lang.presetId)?.name : null;

  if (!hydrated) return <div className="h-screen bg-[#f1ece2]" />;

  if (view === "welcome") {
    return (
      <div className="chrome-paper h-screen">
        <WelcomeScreen
          onStartGuided={() => setView("guided")}
          onSkip={goEditor}
          onSelectPreset={(id) => {
            selectPreset(id);
            goEditor();
          }}
          resume={hasWork ? { name: languageName(lang), lang: resolved, onResume: goEditor } : undefined}
        />
      </div>
    );
  }

  if (view === "guided") {
    return (
      <div className="chrome-paper h-screen">
        <GuidedFlow
          onComplete={(design) => {
            setLang((l) => ({ ...design, brandName: l.brandName }));
            setShowDirections(false);
            goEditor();
          }}
          onBack={() => setView("welcome")}
        />
      </div>
    );
  }

  return (
    <>
      <FontLoader fonts={activeFonts} />

      <div className="chrome-paper flex h-screen flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#f1ece2] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={goWelcome}
              title="Back to start (your work is saved)"
              className="rounded px-1 font-[family-name:var(--font-landing-serif)] text-[22px] italic leading-none text-white transition-opacity hover:opacity-75"
            >
              Vibe
            </button>
            <span className="hidden min-w-0 truncate text-xs text-white/70 md:inline" title="Current direction · project type">
              <span className="font-medium text-white">{presetName ?? "Custom"}</span>
              <span className="text-white/60"> · {brandOf(lang) ?? projectLabel(brief.projectType)}</span>
            </span>
            <div className="ml-1 flex items-center gap-0.5 border-l border-white/10 pl-3">
              <button
                onClick={undo}
                disabled={!canUndo}
                title="Undo (⌘Z)"
                aria-label="Undo"
                className={cn("rounded p-1.5 transition-colors", canUndo ? "text-white/75 hover:bg-white/10 hover:text-white" : "cursor-default text-white/25")}
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
                  <path d="M4 7h8a3 3 0 0 1 0 6H9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M7 4L4 7l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                onClick={redo}
                disabled={!canRedo}
                title="Redo (⌘⇧Z)"
                aria-label="Redo"
                className={cn("rounded p-1.5 transition-colors", canRedo ? "text-white/75 hover:bg-white/10 hover:text-white" : "cursor-default text-white/25")}
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
                  <path d="M12 7H4a3 3 0 0 0 0 6h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M9 4l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <button
              onClick={randomize}
              title="Surprise me: random preset + variant"
              className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-white/75 transition-colors hover:border-white/30 hover:text-white"
            >
              Surprise
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => saveSnapshot("")}
              title="Save a snapshot of this version (find them under Summary & checks)"
              aria-live="polite"
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs transition-colors",
                savedFlash ? "border-emerald-700/50 text-emerald-800" : "border-white/15 text-white/75 hover:border-white/30 hover:text-white"
              )}
            >
              {savedFlash ? "Saved ✓" : "Save snapshot"}
            </button>
            <ContrastBadge colors={resolved.colors} onAutoFix={autoFix} />
          </div>
        </header>

        <div className="flex border-b border-white/10 md:hidden">
          {(["controls", "preview"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={cn(
                "flex-1 py-2.5 text-xs font-medium capitalize transition-colors",
                mobileTab === tab ? "border-b border-white text-white" : "text-white/65"
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-1 overflow-hidden">
          <aside
            className={cn(
              "flex flex-col overflow-hidden border-r border-white/[0.12] bg-[#ebe5d9]",
              "w-full md:w-80 lg:w-[340px]",
              mobileTab === "preview" ? "hidden md:flex" : "flex"
            )}
          >
            <div role="tablist" aria-label="Editor sections" className="flex shrink-0 border-b border-white/10 px-2 pt-2">
              {SIDE_TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={sideTab === t.id}
                  onClick={() => setSideTab(t.id)}
                  className={cn(
                    "-mb-px flex-1 whitespace-nowrap border-b-2 px-1.5 pb-2 pt-1 text-xs font-medium transition-colors",
                    sideTab === t.id ? "border-white text-white" : "border-transparent text-white/65 hover:text-white"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto" role="tabpanel">
              {sideTab === "brief" && (
                <>
                  <div className="border-b border-white/10 px-3 py-3">
                    <button
                      onClick={() => setShowDirections((p) => !p)}
                      aria-expanded={showDirections}
                      className="flex w-full items-center justify-between rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition-colors hover:bg-white/[0.07]"
                    >
                      <span>
                        <span className="block text-[11px] uppercase tracking-wider text-white/60">Direction</span>
                        <span className="text-sm font-medium text-white">{presetName ?? "Custom"}</span>
                      </span>
                      <span className="text-xs text-white/70">{showDirections ? "Hide" : "Change"}</span>
                    </button>
                    {showDirections && (
                      <div className="mt-3">
                        <MoodPicker selectedId={lang.presetId} onSelect={selectPreset} />
                      </div>
                    )}
                  </div>
                  <div className="px-3 py-4">
                    <BriefSection
                      brief={brief}
                      baseline={toneBaselineOf(lang)}
                      brandName={lang.brandName ?? ""}
                      onBrandName={(brandName) => setLang((l) => ({ ...l, brandName: brandName || undefined }))}
                      onChange={(designBrief) => setLang((l) => ({ ...l, designBrief, toneBaseline: toneBaselineOf(l) }))}
                      locks={locks}
                      onUnlock={(g) => setLang((l) => unlockGroup(l, g, l.presetId ? getPreset(l.presetId)?.values : undefined))}
                    />
                  </div>
                </>
              )}

              {sideTab === "tokens" && (
                <div>
                  <p className="border-b border-white/10 px-3 py-2.5 text-[11px] leading-relaxed text-white/65">
                    Values shown include tone adjustments. Editing a group locks it from the tone sliders.
                  </p>
                  {TOKEN_SECTIONS.map(({ id, label, group }) => (
                    <div key={id} className="border-b border-white/10">
                      <SectionHeader
                        label={label}
                        active={openToken === id}
                        onClick={() => setOpenToken(openToken === id ? null : id)}
                        note={group ? (locks.includes(group) ? "🔒 manual" : driven.includes(group) ? "tone-adjusted" : undefined) : undefined}
                      />
                      {openToken === id && (
                        <div className="px-3 pb-4">
                          {id === "color" && (
                            <ColorSection
                              colors={resolved.colors}
                              mode={lang.mode}
                              onChange={editColors}
                              variants={colorVariantsFor(lang)}
                            />
                          )}
                          {id === "type" && (
                            <TypographySection
                              typography={resolved.typography}
                              onChange={(t) => setLang((l) => lockGroup({ ...l, typography: t, toneBaseline: toneBaselineOf(l) }, "type"))}
                              presetId={lang.presetId}
                              variants={lang.presetId ? getTypographyVariants(lang.presetId) : undefined}
                            />
                          )}
                          {id === "shape" && (
                            <ShapeSection
                              shape={resolved.shape}
                              onChange={(s) => setLang((l) => lockGroup({ ...l, shape: s, toneBaseline: toneBaselineOf(l) }, "shape"))}
                            />
                          )}
                          {id === "components" && (
                            <ComponentSection components={lang.components} onChange={(c) => setLang((l) => ({ ...l, components: c }))} />
                          )}
                          {id === "motion" && (
                            <MotionSection value={lang.motion} resolved={resolved.motion} onChange={(m) => setLang((l) => ({ ...l, motion: m }))} />
                          )}
                          {id === "theme" && (
                            <ThemeSection mode={lang.mode} onChange={setMode} />
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {sideTab === "summary" && (
                <div className="space-y-5 px-3 py-4">
                  <LanguageSummary lang={lang} />
                  <section>
                    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/65">Contrast checks</h3>
                    <ContrastList colors={resolved.colors} onAutoFix={autoFix} />
                  </section>
                  <section>
                    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/65">Snapshots</h3>
                    <SnapshotsPanel
                      snapshots={snapshots}
                      onSave={saveSnapshot}
                      onLoad={(s) => setLang(s.lang)}
                      onCompare={(s) => {
                        setCompare(`snapshot:${s.id}`);
                        setMobileTab("preview");
                      }}
                      onDelete={deleteSnapshot}
                    />
                  </section>
                </div>
              )}
            </div>
          </aside>

          <main className={cn("flex min-w-0 flex-1 flex-col overflow-hidden", mobileTab === "controls" ? "hidden md:flex" : "flex")}>
            <PreviewToolbar
              view={previewView}
              onView={setPreviewView}
              viewport={viewport}
              onViewport={setViewport}
              compare={compare}
              onCompare={setCompare}
              snapshots={snapshots}
              projectLabel={projectLabel(brief.projectType)}
              mode={lang.mode}
              onMode={setMode}
            />
            <div className="min-h-0 flex-1 overflow-hidden p-2 sm:p-4 lg:p-5" style={STAGE_STYLE}>
              {compareLang ? (
                <div className="grid h-full grid-cols-2 gap-3">
                  {[
                    { l: compareLang, label: compareLabel },
                    { l: resolved, label: "After: Your vibe" },
                  ].map(({ l, label }) => (
                    <div key={label} className="flex min-w-0 flex-col overflow-hidden">
                      <div className="shrink-0 truncate pb-1.5 text-[11px] font-medium uppercase tracking-wider text-white/70">{label}</div>
                      <div className="min-h-0 flex-1">
                        <Viewport lang={l} view={previewView} viewport={viewport} label={label} fitDesktop />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Viewport lang={resolved} view={previewView} viewport={viewport} label="Your vibe preview" />
              )}
            </div>
            <ExportBar lang={lang} resolved={resolved} onReset={() => setLang(DEFAULT_DESIGN)} />
          </main>
        </div>
      </div>
    </>
  );
}

/** A preset's color variants, inverted when the user flipped the preset's light/dark mode. */
function colorVariantsFor(lang: DesignLanguage) {
  const preset = lang.presetId ? getPreset(lang.presetId) : undefined;
  if (!preset) return undefined;
  const variants = getColorVariants(preset.id);
  if (preset.values.mode === lang.mode) return variants;
  return variants.map((v) => ({ ...v, values: invertPalette(v.values, lang.mode === "dark") }));
}

/**
 * The other mode's palette after a color edit locks the group: keep what the
 * user saw there (tone included), and re-derive only the tokens they changed.
 */
function syncAlt(l: DesignLanguage, r: ResolvedDesign, next: ColorPalette): ColorPalette {
  const seenAlt = l.mode === "dark" ? r.pair.light : r.pair.dark;
  const derived = invertPalette(next, l.mode === "light");
  const out = { ...l.altColors, ...pickCore(seenAlt) } as ColorPalette;
  for (const k of CORE_COLOR_KEYS) if (next[k] !== r.colors[k]) out[k] = derived[k];
  return out;
}

function pickCore(colors: ResolvedPalette): ColorPalette {
  const out = {} as ColorPalette;
  for (const k of CORE_COLOR_KEYS) out[k] = colors[k];
  return out;
}

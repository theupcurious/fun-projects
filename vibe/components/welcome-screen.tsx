"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { PRESETS } from "@/lib/presets";
import type { Preset } from "@/lib/presets";
import type { PresetId, ResolvedDesign } from "@/lib/types";
import { FontLoader } from "@/components/font-loader";
import { HeroMock, RESOLVED_GENERIC, RESOLVED_PRESETS, WELCOME_FONTS } from "@/components/preset-vignette";
import { cn } from "@/lib/utils";

/*
 * The landing reads like a printed specimen book: warm paper, ink, one
 * vermilion mark. Vermilion sits at ~3.4:1 on paper, so on paper it is only
 * used for display type, rules and marks; small text in it lives on the ink band.
 */
const PAPER = "#f1ece2";
const INK = "#16130f";
const MUTED = "#5e574c"; // ~6:1 on paper
const VERMILION = "#e8401c";

const SERIF = "var(--font-landing-serif), Georgia, serif";
const SANS = "var(--font-landing-sans), system-ui, sans-serif";
const MONO = "var(--font-landing-mono), ui-monospace, monospace";

// Paper grain: a tiny SVG noise tile, multiplied over the paper colour.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.09 0 0 0 0 0.07 0 0 0 0 0.05 0 0 0 .10 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

type GalleryFilter = "all" | "professional" | "creative" | "minimal" | "bold";

const FILTERS: { id: GalleryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "professional", label: "Professional" },
  { id: "creative", label: "Creative" },
  { id: "minimal", label: "Minimal" },
  { id: "bold", label: "Bold" },
];

/** "Minimal" cuts across the mood groups, so it is a hand-picked set. */
const MINIMAL_IDS: PresetId[] = ["minimal", "monochrome", "editorial", "luxury", "corporate", "organic"];

function matchesFilter(preset: Preset, filter: GalleryFilter): boolean {
  if (filter === "all") return true;
  if (filter === "minimal") return MINIMAL_IDS.includes(preset.id);
  return preset.group === filter;
}

const HERO_PRESETS: PresetId[] = ["editorial", "neon", "brutalist", "organic", "luxury"];

/** The word in the headline that gets re-set in each direction's own type. */
const VOICE_PRESETS: PresetId[] = ["editorial", "brutalist", "playful", "luxury", "retro", "studio", "whimsical", "monochrome", "cyberpunk"];

const OUTPUTS: [string, string][] = [
  ["DESIGN.md", "The full language, written for an agent to follow"],
  ["CLAUDE.md / .mdc", "Drop-in rules for Claude Code and Cursor"],
  ["tokens.css", "Light and dark, as CSS custom properties"],
  ["shadcn-theme.css", "Paste over your shadcn/ui theme"],
  ["Tailwind v4", "An @theme block with your scale"],
  ["style-tile.png", "One image to show the team"],
];

const presetById = (id: PresetId) => PRESETS.find((p) => p.id === id)!;
const pad = (n: number) => String(n).padStart(2, "0");

interface WelcomeScreenProps {
  onStartGuided: () => void;
  onSkip: () => void;
  onSelectPreset: (id: PresetId) => void;
  /** Present when there is autosaved work to return to. */
  resume?: { name: string; lang: ResolvedDesign; onResume: () => void };
}

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Inline style that sets text in a direction's own heading type. */
function headingFace(lang: ResolvedDesign): React.CSSProperties {
  const t = lang.typography;
  return {
    fontFamily: `"${t.headingFont}", ${SERIF}`,
    fontWeight: t.headingWeight,
    textTransform: t.headingTransform === "none" ? undefined : (t.headingTransform as React.CSSProperties["textTransform"]),
    letterSpacing: `${t.letterSpacing / 10}em`,
  };
}

/**
 * "voice." cycles through directions' heading fonts. The line box is fixed so
 * a wide face never reflows the hero, and a face only swaps in once the
 * browser has actually loaded it (no flash of fallback type).
 */
function VoiceWord() {
  const [index, setIndex] = useState(0);
  const lang = RESOLVED_PRESETS[VOICE_PRESETS[index]];

  useEffect(() => {
    if (reducedMotion()) return;
    let alive = true;
    const timer = window.setInterval(async () => {
      const next = (index + 1) % VOICE_PRESETS.length;
      const t = RESOLVED_PRESETS[VOICE_PRESETS[next]].typography;
      try {
        const faces = await document.fonts.load(`${t.headingWeight} 1em "${t.headingFont}"`);
        // Not loaded yet: keep the current face and try again next tick.
        if (alive && faces.length > 0) setIndex(next);
      } catch {
        /* keep the current face */
      }
    }, 1900);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [index]);

  // Always its own line, so a wide face can never push it onto a different
  // row. line-height 0 keeps the word out of the line-box maths: the baseline
  // comes from the headline's own strut, so faces with different ascenders
  // don't bob up and down.
  return (
    <>
      <span className="block whitespace-nowrap" style={{ height: "0.86em" }}>
        <span style={{ ...headingFace(lang), color: VERMILION, fontSize: "0.92em", lineHeight: 0 }}>voice.</span>
      </span>
      <span className="mt-5 block whitespace-nowrap text-[11px] tracking-normal md:text-xs" style={{ fontFamily: MONO, color: MUTED, fontStyle: "normal", lineHeight: 1.4 }}>
        ↳ set in {lang.typography.headingFont}, as in “{presetById(VOICE_PRESETS[index]).name}”
      </span>
    </>
  );
}

/** Printer's crop marks at the four corners of a figure. */
function CropMarks({ color }: { color: string }) {
  const arm = "absolute h-4 w-4";
  return (
    <span aria-hidden className="pointer-events-none absolute -inset-3">
      <span className={cn(arm, "left-0 top-0 border-l border-t")} style={{ borderColor: color }} />
      <span className={cn(arm, "right-0 top-0 border-r border-t")} style={{ borderColor: color }} />
      <span className={cn(arm, "bottom-0 left-0 border-b border-l")} style={{ borderColor: color }} />
      <span className={cn(arm, "bottom-0 right-0 border-b border-r")} style={{ borderColor: color }} />
    </span>
  );
}

/** Redline notes, read off the live tokens so they never disagree with the figure. */
function SpecNotes({ lang }: { lang: ResolvedDesign }) {
  const { typography: t, colors: c, shape } = lang;
  const rows: [string, React.ReactNode][] = [
    ["Display", `${t.headingFont} ${t.headingWeight}`],
    ["Text", `${t.bodyFont} ${t.bodySize}px`],
    ["Corners", shape.borderRadius === 0 ? "square" : `${shape.borderRadius}px radius`],
    ["Depth", shape.shadowStyle],
    [
      "Colour",
      <span key="c" className="flex gap-1 pt-0.5">
        {[c.background, c.text, c.primary, c.accent].map((hex, i) => (
          <span key={i} className="h-3.5 w-3.5 border" style={{ background: hex, borderColor: "rgba(241,236,226,.35)" }} title={hex} />
        ))}
      </span>,
    ],
    ["Primary", c.primary.toUpperCase()],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[11px] leading-tight" style={{ fontFamily: MONO }}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-[#a39c90]">{k}</dt>
          <dd className="min-w-0 truncate text-[#f1ece2]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Fig. 1: one screen, re-set by each direction, with the AI default as the control. */
function ProofSheet({ onCustomize }: { onCustomize: (id: PresetId) => void }) {
  const [presetId, setPresetId] = useState<PresetId>("editorial");
  const [showDefault, setShowDefault] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched || reducedMotion()) return;
    const timer = window.setInterval(() => {
      setPresetId((id) => HERO_PRESETS[(HERO_PRESETS.indexOf(id) + 1) % HERO_PRESETS.length]);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [touched]);

  const preset = presetById(presetId);
  const lang = showDefault ? RESOLVED_GENERIC : RESOLVED_PRESETS[presetId];

  return (
    <section className="relative" style={{ background: INK, color: PAPER }}>
      <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 py-14 md:px-10 md:py-20 lg:grid-cols-[200px_minmax(0,1fr)_220px] lg:gap-12">
        <div>
          <p className="text-[11px]" style={{ fontFamily: MONO, color: VERMILION }}>
            Fig. 1
          </p>
          <h2 className="mt-2 text-3xl leading-[0.95] md:text-4xl" style={{ fontFamily: SERIF }}>
            One screen, <em>five voices.</em>
          </h2>

          <div role="radiogroup" aria-label="Preview direction" className="mt-8 flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
            {HERO_PRESETS.map((id, i) => {
              const active = id === presetId && !showDefault;
              return (
                <button
                  key={id}
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setTouched(true);
                    setShowDefault(false);
                    setPresetId(id);
                  }}
                  className="group flex items-baseline gap-3 py-1 text-left focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-[#f1ece2]"
                >
                  <span className="text-[11px]" style={{ fontFamily: MONO, color: active ? VERMILION : "#a39c90" }}>
                    {pad(i + 1)}
                  </span>
                  <span
                    className={cn("text-xl transition-opacity", active ? "opacity-100" : "opacity-55 group-hover:opacity-100")}
                    style={{ fontFamily: SERIF, fontStyle: active ? "italic" : "normal" }}
                  >
                    {presetById(id).name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 border-t pt-4" style={{ borderColor: "rgba(241,236,226,.18)" }}>
            <p className="mb-2 text-[11px] text-[#a39c90]" style={{ fontFamily: MONO }}>
              Control group
            </p>
            <div role="radiogroup" aria-label="Before or after" className="inline-flex border text-[12px]" style={{ fontFamily: MONO, borderColor: "rgba(241,236,226,.35)" }}>
              {[
                { v: true, label: "AI default" },
                { v: false, label: "With Vibe" },
              ].map((o) => (
                <button
                  key={o.label}
                  role="radio"
                  aria-checked={showDefault === o.v}
                  onClick={() => {
                    setTouched(true);
                    setShowDefault(o.v);
                  }}
                  className="px-3 py-1.5 transition-colors focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-current"
                  style={showDefault === o.v ? { background: PAPER, color: INK } : { color: "#cfc8bb" }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <figure className="relative self-start">
          <CropMarks color="rgba(241,236,226,.45)" />
          <div className="overflow-hidden" inert>
            <HeroMock lang={lang} headline={showDefault ? "Supercharge your workflow" : "Ship work that feels made."} />
          </div>
          <figcaption className="mt-6 flex flex-wrap items-baseline justify-between gap-3 text-[12px]" style={{ fontFamily: MONO }}>
            <span className="text-[#cfc8bb]">
              {showDefault ? "Inter, indigo, soft cards. What every agent ships when nobody tells it otherwise." : `${preset.name}: ${preset.description.toLowerCase()}.`}
            </span>
            {!showDefault && (
              <button
                onClick={() => onCustomize(presetId)}
                className="inline-flex items-center gap-1.5 border-b pb-0.5 transition-colors hover:text-[#ff7a5c] focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-current"
                style={{ color: "#ff6a48", borderColor: "currentColor" }}
              >
                Open {preset.name} in the editor <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </figcaption>
        </figure>

        <aside className="lg:pt-10">
          <p className="mb-4 text-[11px]" style={{ fontFamily: MONO, color: VERMILION }}>
            Redlines
          </p>
          <SpecNotes lang={lang} />
          <p className="mt-6 max-w-[30ch] text-[13px] leading-relaxed text-[#cfc8bb]" style={{ fontFamily: SANS }}>
            Every note here goes into the prompt your coding agent reads, so the screen it builds matches the one you picked.
          </p>
        </aside>
      </div>
    </section>
  );
}

/** The index of directions: each name set in its own type, with a live proof beside it. */
function DirectionIndex({ onSelect, sectionRef }: { onSelect: (id: PresetId) => void; sectionRef: React.RefObject<HTMLElement | null> }) {
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const presets = PRESETS.filter((p) => matchesFilter(p, filter));
  const [focusId, setFocusId] = useState<PresetId>(presets[0].id);
  const shown = presets.some((p) => p.id === focusId) ? focusId : presets[0].id;
  const shownPreset = presetById(shown);

  return (
    <section ref={sectionRef} className="mx-auto w-full max-w-[1320px] scroll-mt-2 px-5 pb-20 pt-16 md:px-10 md:pt-24">
      <div className="flex flex-col gap-6 border-b pb-6 md:flex-row md:items-end md:justify-between" style={{ borderColor: INK }}>
        <div>
          <p className="text-[11px]" style={{ fontFamily: MONO, color: MUTED }}>
            § 3 · Index of directions
          </p>
          <h2 className="mt-2 text-5xl leading-[0.9] md:text-7xl" style={{ fontFamily: SERIF }}>
            {PRESETS.length} ways <em>in.</em>
          </h2>
        </div>
        <div role="radiogroup" aria-label="Filter directions" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px]" style={{ fontFamily: MONO }}>
          {FILTERS.map((f) => {
            const count = PRESETS.filter((p) => matchesFilter(p, f.id)).length;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(f.id)}
                className="border-b pb-0.5 transition-colors focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-current"
                style={{ color: active ? INK : MUTED, borderColor: active ? VERMILION : "transparent", borderBottomWidth: 2 }}
              >
                {f.label}
                <sup className="ml-0.5 text-[10px]">{count}</sup>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <ol key={filter}>
          {presets.map((preset) => {
            const lang = RESOLVED_PRESETS[preset.id];
            const n = PRESETS.indexOf(preset) + 1;
            const active = preset.id === shown;
            return (
              <li key={preset.id} className="border-b" style={{ borderColor: "rgba(22,19,15,.16)" }}>
                <button
                  onClick={() => onSelect(preset.id)}
                  onMouseEnter={() => setFocusId(preset.id)}
                  onFocus={() => setFocusId(preset.id)}
                  className="group grid w-full grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16130f] md:py-5 xl:grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,13rem)_auto]"
                >
                  <span className="text-[11px]" style={{ fontFamily: MONO, color: active ? VERMILION : MUTED }}>
                    {pad(n)}
                  </span>
                  <span
                    className="truncate py-1 text-[28px] leading-none transition-transform duration-300 group-hover:translate-x-1.5 md:text-[38px]"
                    style={{ ...headingFace(lang), color: INK }}
                  >
                    {preset.name}
                  </span>
                  <span className="hidden truncate text-[12px] xl:block" style={{ fontFamily: MONO, color: MUTED }}>
                    {preset.description}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="flex" aria-hidden>
                      {[lang.colors.background, lang.colors.primary, lang.colors.accent].map((hex, i) => (
                        <span key={i} className="-ml-1 h-4 w-4 rounded-full border first:ml-0" style={{ background: hex, borderColor: "rgba(22,19,15,.3)" }} />
                      ))}
                    </span>
                    <ArrowRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" style={{ color: INK }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="hidden lg:block">
          <div className="sticky top-6 pt-6">
            <figure className="relative">
              <CropMarks color="rgba(22,19,15,.4)" />
              <div className="overflow-hidden border" style={{ borderColor: "rgba(22,19,15,.18)" }} inert>
                <HeroMock lang={RESOLVED_PRESETS[shown]} headline={`${shownPreset.name}, at work.`} />
              </div>
            </figure>
            <p className="mt-6 text-[12px]" style={{ fontFamily: MONO, color: MUTED }}>
              Proof {pad(PRESETS.indexOf(shownPreset) + 1)} · {shownPreset.description}. Click a name to open it in the editor.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function WelcomeScreen({ onStartGuided, onSkip, onSelectPreset, resume }: WelcomeScreenProps) {
  const indexRef = useRef<HTMLElement>(null);
  // A button, not an #anchor: the URL hash holds design state.
  const scrollToIndex = () => indexRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  const rise = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

  return (
    <div
      className="h-full overflow-y-auto"
      style={{ background: PAPER, backgroundImage: GRAIN, color: INK, colorScheme: "light", fontFamily: SANS }}
    >
      <FontLoader fonts={WELCOME_FONTS} />

      {/* Masthead */}
      <header className="mx-auto w-full max-w-[1320px] px-5 md:px-10">
        <div className="flex items-center gap-4 border-b py-4" style={{ borderColor: INK }}>
          <span className="text-[28px] leading-none" style={{ fontFamily: SERIF, fontStyle: "italic" }}>
            Vibe
          </span>
          <a
            href="https://theupcurious.com"
            target="_blank"
            rel="noreferrer"
            className="hidden text-[11px] transition-colors hover:text-[#16130f] sm:inline"
            style={{ fontFamily: MONO, color: MUTED }}
          >
            a design-language press · Upcurious
          </a>
          <nav className="ml-auto flex items-center gap-5 text-[13px]" style={{ fontFamily: MONO }}>
            <button onClick={scrollToIndex} className="hidden transition-colors hover:text-[#16130f] sm:block" style={{ color: MUTED }}>
              Index
            </button>
            <button onClick={onSkip} className="transition-colors hover:text-[#16130f]" style={{ color: MUTED }}>
              Blank page
            </button>
            <button
              onClick={onStartGuided}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors hover:bg-[#2b261f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16130f]"
              style={{ background: INK, color: PAPER }}
            >
              Start the brief <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </nav>
        </div>
      </header>

      {/* Title page */}
      <section className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 pb-16 pt-12 md:px-10 md:pb-24 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)_auto] lg:gap-x-10 lg:gap-y-14">
        {/* The headline spans the full width; the brief sits in its empty right margin on lg+. */}
        <div className="lg:col-span-full lg:row-start-1">
          <h1 className="text-[clamp(3.4rem,10.5vw,9.5rem)] leading-[0.86] tracking-[-0.02em]" style={{ fontFamily: SERIF }}>
            <span className="vibe-rise block" style={rise(0)}>
              Every app
            </span>
            <span className="vibe-rise block" style={rise(110)}>
              looks <em>the same.</em>
            </span>
            <span className="vibe-rise block" style={rise(220)}>
              Give yours a
            </span>
            <span className="vibe-rise block" style={rise(300)}>
              <VoiceWord />
            </span>
          </h1>
        </div>

        <p
          aria-hidden
          className="hidden self-start justify-self-end text-[11px] lg:block lg:col-start-3 lg:row-start-1"
          style={{ fontFamily: MONO, color: MUTED, writingMode: "vertical-rl" }}
        >
          {`Vol. 1 — ${PRESETS.length} directions, light & dark`}
        </p>

        <div className="vibe-rise max-w-[600px] lg:col-start-1 lg:row-start-2" style={rise(360)}>
          <p className="text-lg leading-relaxed md:text-xl" style={{ color: INK }}>
            Coding agents reach for the same font, the same indigo, the same rounded card. Vibe writes down the taste you want instead, as a design
            language your tools can actually follow.
          </p>
        </div>

        <div className="vibe-rise relative flex flex-col gap-6 md:max-w-[520px] lg:col-start-2 lg:row-start-1 lg:max-w-none lg:self-end lg:pb-2" style={rise(460)}>
          <button
            onClick={onStartGuided}
            className="group flex items-end justify-between gap-4 border-b-2 pb-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#16130f]"
            style={{ borderColor: INK }}
          >
            <span>
              <span className="block text-[11px]" style={{ fontFamily: MONO, color: MUTED }}>
                Four short steps, about two minutes
              </span>
              <span className="mt-1 block text-4xl leading-none md:text-5xl" style={{ fontFamily: SERIF }}>
                Take the <em>brief</em>
              </span>
            </span>
            <ArrowRight className="mb-1 h-8 w-8 shrink-0 transition-transform duration-300 group-hover:translate-x-2" style={{ color: VERMILION }} strokeWidth={1.5} />
          </button>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]" style={{ fontFamily: MONO }}>
            <button onClick={scrollToIndex} className="inline-flex items-center gap-1.5 border-b pb-0.5 hover:border-current" style={{ borderColor: "rgba(22,19,15,.3)" }}>
              Or browse all {PRESETS.length} directions <ArrowDownRight className="h-3.5 w-3.5" />
            </button>
            <button onClick={onSkip} className="border-b pb-0.5 hover:border-current" style={{ color: MUTED, borderColor: "rgba(22,19,15,.2)" }}>
              start from a blank page
            </button>
          </div>

        </div>

        {resume && (
          <button
            onClick={resume.onResume}
            className="vibe-rise flex items-center gap-4 self-start border md:max-w-[520px] lg:col-start-2 lg:row-start-2 lg:max-w-none border-dashed px-4 py-3 text-left transition-colors hover:bg-[#e8e1d4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16130f]"
            style={{ ...rise(520), borderColor: "rgba(22,19,15,.45)" }}
          >
            <span className="flex shrink-0" aria-hidden>
              {[resume.lang.colors.background, resume.lang.colors.primary, resume.lang.colors.accent].map((c, i) => (
                <span key={i} className="-ml-1.5 h-6 w-6 rounded-full border first:ml-0" style={{ background: c, borderColor: "rgba(22,19,15,.35)" }} />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px]" style={{ fontFamily: MONO, color: MUTED }}>
                On your desk
              </span>
              <span className="block truncate text-xl leading-tight" style={{ fontFamily: SERIF }}>
                {resume.name}
              </span>
            </span>
            <span className="shrink-0 text-[12px]" style={{ fontFamily: MONO }}>
              Pick up →
            </span>
          </button>
        )}
      </section>

      <ProofSheet onCustomize={onSelectPreset} />

      {/* What you take home */}
      <section className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 pt-16 md:grid-cols-12 md:px-10 md:pt-24">
        <div className="md:col-span-5">
          <p className="text-[11px]" style={{ fontFamily: MONO, color: MUTED }}>
            § 2 · The kit
          </p>
          <p className="mt-3 text-3xl leading-[1.08] md:text-[2.6rem]" style={{ fontFamily: SERIF }}>
            Answer a short brief<span style={{ color: VERMILION }}> → </span>see it on real screens<span style={{ color: VERMILION }}> → </span>
            <em>take home a kit your agent will follow.</em>
          </p>
        </div>
        <table className="w-full border-collapse self-end text-left md:col-span-6 md:col-start-7">
          <caption className="sr-only">Files in the design kit</caption>
          <tbody>
            {OUTPUTS.map(([file, what]) => (
              <tr key={file} className="border-t" style={{ borderColor: "rgba(22,19,15,.16)" }}>
                <th scope="row" className="whitespace-nowrap py-3 pr-6 align-baseline text-[13px] font-medium" style={{ fontFamily: MONO }}>
                  {file}
                </th>
                <td className="py-3 align-baseline text-[15px]" style={{ color: MUTED }}>
                  {what}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <DirectionIndex onSelect={onSelectPreset} sectionRef={indexRef} />

      {/* Colophon */}
      <footer className="mx-auto w-full max-w-[1320px] px-5 pb-10 md:px-10">
        <div className="flex flex-col gap-3 border-t pt-5 text-[11px] sm:flex-row sm:justify-between" style={{ borderColor: INK, fontFamily: MONO, color: MUTED }}>
          <span>Colophon: set in Instrument Serif, Instrument Sans and IBM Plex Mono, on paper.</span>
          <a href="https://theupcurious.com" target="_blank" rel="noreferrer" className="hover:text-[#16130f]">
            Printed by Upcurious ↗
          </a>
        </div>
      </footer>
    </div>
  );
}

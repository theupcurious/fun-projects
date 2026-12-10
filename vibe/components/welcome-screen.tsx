"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { PRESETS } from "@/lib/presets";
import type { Preset } from "@/lib/presets";
import type { PresetId, ResolvedDesign } from "@/lib/types";
import { FontLoader } from "@/components/font-loader";
import { HeroMock, PresetVignette, RESOLVED_GENERIC, RESOLVED_PRESETS, WELCOME_FONTS } from "@/components/preset-vignette";
import { cn } from "@/lib/utils";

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

const OUTPUTS = ["DESIGN.md", "CLAUDE.md", "Cursor .mdc", "Tailwind v4", "shadcn/ui", "tokens.json", "style-tile.png"];

interface WelcomeScreenProps {
  onStartGuided: () => void;
  onSkip: () => void;
  onSelectPreset: (id: PresetId) => void;
  /** Present when there is autosaved work to return to. */
  resume?: { name: string; lang: ResolvedDesign; onResume: () => void };
}

function GalleryCard({ preset, delay, onClick }: { preset: Preset; delay: number; onClick: () => void }) {
  const lang = RESOLVED_PRESETS[preset.id];
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <button
      onClick={onClick}
      className="group flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141414] text-left transition-[transform,opacity,border-color] duration-500 ease-out hover:-translate-y-1 hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      style={{ opacity: visible ? 1 : 0, transform: visible ? undefined : "translateY(14px)" }}
    >
      <div className="border-b border-white/10">
        <PresetVignette lang={lang} title={preset.name} />
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-white">{preset.name}</div>
          <div className="mt-0.5 truncate text-xs text-white/65">{preset.description}</div>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-xs text-white/65 transition-colors group-hover:text-white">
          Start here <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </button>
  );
}

/** Hero proof: the same mock UI, re-skinned live by the chosen direction. */
function LiveSwitcher({ onCustomize }: { onCustomize: (id: PresetId) => void }) {
  const [presetId, setPresetId] = useState<PresetId>("editorial");
  const [showDefault, setShowDefault] = useState(false);
  const [touched, setTouched] = useState(false);

  // Gently cycle directions until the visitor takes over.
  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setPresetId((id) => HERO_PRESETS[(HERO_PRESETS.indexOf(id) + 1) % HERO_PRESETS.length]);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [touched]);

  const preset = PRESETS.find((p) => p.id === presetId)!;
  const lang = showDefault ? RESOLVED_GENERIC : RESOLVED_PRESETS[presetId];

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Preview direction" className="flex flex-wrap gap-1.5">
          {HERO_PRESETS.map((id) => {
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
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  active ? "border-white bg-white font-medium text-black" : "border-white/15 text-white/75 hover:border-white/35 hover:text-white"
                )}
              >
                {PRESETS.find((p) => p.id === id)!.name}
              </button>
            );
          })}
        </div>
        <div role="radiogroup" aria-label="Before or after" className="flex rounded-full border border-white/15 p-0.5 text-xs">
          {[
            { v: true, label: "AI default" },
            { v: false, label: "Vibe" },
          ].map((o) => (
            <button
              key={o.label}
              role="radio"
              aria-checked={showDefault === o.v}
              onClick={() => {
                setTouched(true);
                setShowDefault(o.v);
              }}
              className={cn(
                "rounded-full px-2.5 py-0.5 transition-colors",
                showDefault === o.v ? "bg-white/15 font-medium text-white" : "text-white/65 hover:text-white"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10 shadow-2xl shadow-black/40" inert>
        <HeroMock lang={lang} headline={showDefault ? "Supercharge your workflow" : "Ship work that feels made."} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-xs">
        <span className="text-white/65">
          {showDefault ? "Inter, indigo, rounded cards: what every agent ships by default." : `${preset.name}: ${preset.description.toLowerCase()}.`}
        </span>
        <button
          onClick={() => onCustomize(presetId)}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 font-medium text-white transition-colors hover:border-white/45"
        >
          Customize {preset.name} <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

function FlowStrip() {
  const steps = [
    ["Answer the brief", "Product type, tone, and what to avoid."],
    ["Preview the language", "See the same system on realistic UI."],
    ["Export the kit", "DESIGN.md, CLAUDE.md, Cursor rules, tokens and a style tile."],
  ];

  return (
    <div className="grid w-full max-w-4xl gap-2 border-y border-white/10 py-4 md:grid-cols-3">
      {steps.map(([title, body], index) => (
        <div key={title} className="flex gap-3 px-2 py-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 text-[11px] text-white/65">
            {index + 1}
          </div>
          <div>
            <div className="text-sm font-medium text-white/85">{title}</div>
            <div className="mt-1 text-xs leading-relaxed text-white/65">{body}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function WelcomeScreen({ onStartGuided, onSkip, onSelectPreset, resume }: WelcomeScreenProps) {
  const [heroVisible, setHeroVisible] = useState(false);
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const galleryRef = useRef<HTMLElement>(null);
  const presets = PRESETS.filter((p) => matchesFilter(p, filter));

  useEffect(() => {
    const timer = setTimeout(() => setHeroVisible(true), 0);
    return () => clearTimeout(timer);
  }, []);

  // A button, not an #anchor: the URL hash holds design state.
  const scrollToGallery = () => galleryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="flex h-full flex-col bg-[#0d0d0d] text-white">
      <FontLoader fonts={WELCOME_FONTS} />

      <header className="z-10 shrink-0 border-b border-white/10 bg-[#0d0d0d]/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-5 md:px-8">
          <span className="text-base font-semibold tracking-tight">Vibe</span>
          <a href="https://theupcurious.com" target="_blank" rel="noreferrer" className="hidden text-xs text-white/60 transition-colors hover:text-white sm:inline">
            by Upcurious
          </a>
          <nav className="ml-auto flex items-center gap-1">
            <button onClick={scrollToGallery} className="hidden rounded-md px-3 py-1.5 text-xs text-white/70 transition-colors hover:text-white sm:block">
              Directions
            </button>
            <button onClick={onSkip} className="rounded-md px-3 py-1.5 text-xs text-white/70 transition-colors hover:text-white">
              Start fresh
            </button>
            <button
              onClick={onStartGuided}
              className="ml-1 inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-white/90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Find my style
            </button>
          </nav>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-8">
        <section
          className="mx-auto grid min-h-[calc(100vh-160px)] w-full max-w-6xl items-center gap-10 pb-10 md:grid-cols-[0.9fr_1.1fr]"
          style={{
            opacity: heroVisible ? 1 : 0,
            transform: heroVisible ? "none" : "translateY(12px)",
            transition: "opacity 700ms ease, transform 700ms ease",
          }}
        >
          <div>
            <p className="mb-4 text-[11px] uppercase tracking-[0.32em] text-white/65">Upcurious Presents</p>
            <h1 className="max-w-2xl text-5xl font-semibold leading-[0.95] tracking-tight text-white md:text-6xl lg:text-7xl">
              Give your interface a point of view before you build.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/65 md:text-lg">
              Vibe turns a few product and taste choices into a design-language prompt your coding tools can actually follow.
            </p>

            {resume && (
              <button
                onClick={resume.onResume}
                className="mt-7 flex w-full max-w-xl items-center gap-3 rounded-lg border border-white/15 bg-white/[0.05] px-4 py-3 text-left transition-colors hover:border-white/30 hover:bg-white/[0.08]"
              >
                <span className="flex shrink-0 gap-1" aria-hidden>
                  {[resume.lang.colors.background, resume.lang.colors.primary, resume.lang.colors.accent].map((c, i) => (
                    <span key={i} className="h-5 w-5 rounded border border-white/20" style={{ background: c }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-wider text-white/60">Continue where you left off</span>
                  <span className="block truncate text-sm font-medium text-white">{resume.name}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-white/70" />
              </button>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={onStartGuided}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90"
              >
                <Sparkles className="h-4 w-4" />
                Find my style
              </button>
              <button
                onClick={scrollToGallery}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-5 py-3 text-sm font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
              >
                Browse {PRESETS.length} directions
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 max-w-xl">
              <div className="mb-2 text-[11px] uppercase tracking-[0.2em] text-white/60">Exports straight into</div>
              <ul className="flex flex-wrap gap-1.5">
                {OUTPUTS.map((o) => (
                  <li key={o} className="rounded border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-white/80">
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <LiveSwitcher onCustomize={onSelectPreset} />
        </section>

        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-10">
          <FlowStrip />

          <section ref={galleryRef} className="w-full scroll-mt-4 pb-12">
            <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-[11px] uppercase tracking-[0.28em] text-white/65">Starting points</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Pick a direction or let the interview find one.</h2>
              </div>
              <div role="radiogroup" aria-label="Filter directions" className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => {
                  const count = PRESETS.filter((p) => matchesFilter(p, f.id)).length;
                  return (
                    <button
                      key={f.id}
                      role="radio"
                      aria-checked={filter === f.id}
                      onClick={() => setFilter(f.id)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        filter === f.id ? "border-white bg-white font-medium text-black" : "border-white/15 text-white/70 hover:border-white/35 hover:text-white"
                      )}
                    >
                      {f.label} <span className={filter === f.id ? "text-black/60" : "text-white/60"}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div key={filter} className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {presets.map((preset, i) => (
                <GalleryCard key={preset.id} preset={preset} delay={40 + Math.min(i, 8) * 45} onClick={() => onSelectPreset(preset.id)} />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

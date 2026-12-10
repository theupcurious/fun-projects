"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ColorPalette, DesignBrief, DesignLanguage, ProjectType, ThemeMode, ToneAxisKey, ToneProfile } from "@/lib/types";
import { AVOIDANCE_OPTIONS, DEFAULT_BRIEF, PROJECT_TYPES, TONE_AXES } from "@/lib/design-brief";
import { buildDesign, rankPresets } from "@/lib/recommend";
import { resolveDesign } from "@/lib/resolve";
import { PreviewFrame } from "@/components/preview/preview-frame";
import { PreviewTemplate } from "@/components/preview/templates";
import { PaletteDropzone } from "@/components/palette-dropzone";
import { FontLoader } from "@/components/font-loader";
import { cn } from "@/lib/utils";

interface GuidedFlowProps {
  onComplete: (design: DesignLanguage) => void;
  onBack: () => void;
}

type Step = 1 | 2 | 3 | 4;
const STEP_TITLES = ["Project", "Feel", "Guardrails", "Directions"];

/** Small drawn vignettes so people choose by eye, not vocabulary. */
function Vignette({ axis, side }: { axis: ToneAxisKey; side: "low" | "high" }) {
  const box = "chrome-literal relative h-24 w-full overflow-hidden rounded-md";
  if (axis === "energy") {
    return side === "low" ? (
      <div className={box} style={{ background: "#f3f1ec" }}>
        <div className="absolute left-5 top-8 h-1.5 w-20 rounded bg-[#57534e]" />
        <div className="absolute left-5 top-12 h-1 w-28 rounded bg-[#a8a29e]" />
      </div>
    ) : (
      <div className={box} style={{ background: "#111" }}>
        <div className="absolute -left-4 top-3 h-10 w-40 -rotate-6 bg-[#ff3d00]" />
        <div className="absolute right-3 top-10 h-12 w-12 rounded-full bg-[#ffe600]" />
        <div className="absolute bottom-2 left-4 text-lg font-black uppercase italic text-white">Go!</div>
      </div>
    );
  }
  if (axis === "warmth") {
    const sw = side === "low" ? ["#e8edf2", "#94a3b8", "#334155", "#0ea5e9"] : ["#f7efe3", "#e0a96d", "#9c4a2f", "#4a2c1d"];
    return (
      <div className={cn(box, "flex")}>
        {sw.map((c) => <div key={c} className="h-full flex-1" style={{ background: c }} />)}
      </div>
    );
  }
  if (axis === "structure") {
    return side === "low" ? (
      <div className={box} style={{ background: "#fdf6ee" }}>
        <div className="absolute left-4 top-3 h-14 w-14 rotate-12 rounded-[40%] bg-[#e76f51]" />
        <div className="absolute left-14 top-9 h-12 w-16 -rotate-6 bg-[#2a9d8f] opacity-80" />
        <div className="absolute bottom-2 right-4 -rotate-3 font-serif text-lg italic text-[#264653]">hello</div>
      </div>
    ) : (
      <div className={cn(box, "grid grid-cols-4 gap-1 p-2")} style={{ background: "#f4f4f5" }}>
        {Array.from({ length: 12 }).map((_, i) => <div key={i} className="rounded-sm border border-[#d4d4d8] bg-white" />)}
      </div>
    );
  }
  if (axis === "maturity") {
    return side === "low" ? (
      <div className={cn(box, "flex items-center justify-center gap-2")} style={{ background: "#fff4d6" }}>
        <div className="rounded-full bg-[#ff7aa2] px-4 py-2 text-sm font-extrabold text-white">Let&apos;s go</div>
        <div className="h-8 w-8 rounded-full bg-[#7ad3ff]" />
      </div>
    ) : (
      <div className={cn(box, "flex flex-col items-center justify-center")} style={{ background: "#0c0c0c" }}>
        <div className="font-serif text-xl font-light tracking-[0.25em] text-[#e8dcc0]">MAISON</div>
        <div className="mt-2 h-px w-16 bg-[#b9975b]" />
      </div>
    );
  }
  return side === "low" ? (
    <div className={cn(box, "flex items-center justify-center")} style={{ background: "#fafafa" }}>
      <div className="h-6 w-24 rounded bg-[#d4d4d4]" />
    </div>
  ) : (
    <div className={cn(box, "space-y-[3px] p-2")} style={{ background: "#fafafa" }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="flex gap-1">
          <div className="h-1.5 w-8 rounded-sm bg-[#a3a3a3]" />
          <div className="h-1.5 flex-1 rounded-sm bg-[#d4d4d4]" />
          <div className="h-1.5 w-6 rounded-sm bg-[#22c55e]" />
        </div>
      ))}
    </div>
  );
}

const PAIR_QUESTIONS: Record<ToneAxisKey, string> = {
  energy: "Which has the right amount of energy?",
  warmth: "Which temperature fits?",
  structure: "Art-directed or grid-disciplined?",
  maturity: "Friendly or premium?",
  density: "How much on screen at once?",
};

function MiniPreview({ design }: { design: DesignLanguage }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  const resolved = useMemo(() => resolveDesign(design), [design]);
  const innerWidth = 1100;
  const height = 300;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / innerWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="relative w-full overflow-hidden" style={{ height }} aria-hidden inert>
      <div style={{ width: innerWidth, height: height / scale, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }}>
        <PreviewFrame lang={resolved} scroll={false} className="h-full overflow-hidden">
          <PreviewTemplate lang={resolved} />
        </PreviewFrame>
      </div>
    </div>
  );
}

export function GuidedFlow({ onComplete, onBack }: GuidedFlowProps) {
  const [step, setStep] = useState<Step>(1);
  const [projectType, setProjectType] = useState<ProjectType>(DEFAULT_BRIEF.projectType);
  const [tone, setTone] = useState<ToneProfile>({ energy: 2, warmth: 2, structure: 2, maturity: 2, density: 2 });
  const [answered, setAnswered] = useState<Set<ToneAxisKey>>(new Set());
  const [avoidances, setAvoidances] = useState<string[]>(DEFAULT_BRIEF.avoidances);
  const [mode, setMode] = useState<ThemeMode>("light");
  const [imagePalette, setImagePalette] = useState<{ palette: ColorPalette; url: string } | null>(null);
  const [useImage, setUseImage] = useState(true);

  useEffect(() => {
    const url = imagePalette?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [imagePalette?.url]);

  const brief: DesignBrief = { projectType, tone, avoidances };
  const ranked = useMemo(() => rankPresets({ projectType, tone, avoidances }, mode).slice(0, 3), [projectType, tone, avoidances, mode]);
  const palette = useImage ? imagePalette?.palette ?? null : null;
  const designs = useMemo(
    () => ranked.map((r) => buildDesign(r.preset.id, { projectType, tone, avoidances }, mode, palette)),
    [ranked, projectType, tone, avoidances, mode, palette]
  );
  const fonts = useMemo(() => designs.flatMap((d) => [d.typography.headingFont, d.typography.bodyFont]), [designs]);

  function choose(axis: ToneAxisKey, value: number) {
    setTone((t) => ({ ...t, [axis]: value }));
    setAnswered((a) => new Set(a).add(axis));
  }

  function toggleAvoidance(id: string) {
    setAvoidances((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  function goBack() {
    if (step === 1) onBack();
    else setStep((s) => (s - 1) as Step);
  }

  const primaryBtn = "rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-white/90";

  return (
    <div className="flex h-full flex-col">
      {step === 4 && <FontLoader fonts={fonts} />}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <button onClick={goBack} className="rounded-md px-2 py-1 text-xs text-white/75 transition-colors hover:bg-white/5 hover:text-white">
          Back
        </button>
        <ol className="flex flex-1 items-center gap-1.5" aria-label="Progress">
          {STEP_TITLES.map((title, i) => (
            <li key={title} className="flex flex-1 flex-col gap-1">
              <div className={cn("h-1 rounded-full transition-colors", i + 1 <= step ? "bg-white/70" : "bg-white/15")} />
              <span className={cn("hidden text-[11px] sm:block", i + 1 === step ? "text-white" : "text-white/65")}>{title}</span>
            </li>
          ))}
        </ol>
        <span className="text-xs text-white/65">Step {step} of 4</span>
      </div>

      <div className="flex flex-1 justify-center overflow-y-auto px-5 py-8">
        {step === 1 && (
          <div className="w-full max-w-2xl">
            <h2 className="mb-2 font-[family-name:var(--font-landing-serif)] text-3xl leading-tight text-white">What are you building?</h2>
            <p className="mb-7 text-sm text-white/65">Your directions will be previewed as this kind of product.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {PROJECT_TYPES.map((project) => (
                <button
                  key={project.id}
                  onClick={() => setProjectType(project.id)}
                  aria-pressed={projectType === project.id}
                  className={cn(
                    "rounded-lg border p-4 text-left transition-colors",
                    projectType === project.id ? "border-white/40 bg-white/15 text-white" : "border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]"
                  )}
                >
                  <div className="text-sm font-semibold">{project.label}</div>
                  <div className="mt-1 text-xs leading-relaxed text-white/65">{project.description}</div>
                </button>
              ))}
            </div>
            <div className="mt-7 flex justify-end">
              <button onClick={() => setStep(2)} className={primaryBtn}>Continue</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="w-full max-w-2xl">
            <h2 className="mb-2 font-[family-name:var(--font-landing-serif)] text-3xl leading-tight text-white">This or that?</h2>
            <p className="mb-7 text-sm text-white/65">Go with your gut. Skip any you don&apos;t care about.</p>
            <div className="space-y-6">
              {TONE_AXES.map((axis) => {
                const v = tone[axis.key];
                const picked = answered.has(axis.key);
                return (
                  <fieldset key={axis.key}>
                    <legend className="mb-2 text-sm font-medium text-white">{PAIR_QUESTIONS[axis.key]}</legend>
                    <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
                      {(["low", "mid", "high"] as const).map((side) => {
                        const value = side === "low" ? 1 : side === "high" ? 3 : 2;
                        const selected = picked && v === value;
                        if (side === "mid") {
                          return (
                            <button
                              key={side}
                              onClick={() => choose(axis.key, 2)}
                              aria-pressed={selected}
                              className={cn(
                                "self-center rounded-md border px-2 py-1.5 text-[11px] transition-colors",
                                selected ? "border-white/50 bg-white/15 text-white" : "border-white/10 text-white/65 hover:text-white"
                              )}
                            >
                              Between
                            </button>
                          );
                        }
                        return (
                          <button
                            key={side}
                            onClick={() => choose(axis.key, value)}
                            aria-pressed={selected}
                            className={cn(
                              "rounded-lg border p-2 text-left transition-all",
                              selected ? "border-white/70 ring-2 ring-white/30" : "border-white/10 hover:border-white/30"
                            )}
                          >
                            <Vignette axis={axis.key} side={side} />
                            <div className="mt-1.5 px-0.5 text-xs font-medium text-white/85">{side === "low" ? axis.low : axis.high}</div>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <div className="mt-7 flex justify-end">
              <button onClick={() => setStep(3)} className={primaryBtn}>Continue</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="w-full max-w-xl">
            <h2 className="mb-2 font-[family-name:var(--font-landing-serif)] text-3xl leading-tight text-white">What should the AI avoid?</h2>
            <p className="mb-5 text-sm text-white/65">Strong negative constraints keep coding agents off their defaults. Directions that break these rank lower.</p>
            <div className="mb-7 flex flex-wrap gap-2">
              {AVOIDANCE_OPTIONS.map((option) => {
                const active = avoidances.includes(option.id);
                return (
                  <button
                    key={option.id}
                    onClick={() => toggleAvoidance(option.id)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-md border px-3 py-2 text-sm transition-colors",
                      active ? "border-white/40 bg-white/15 text-white" : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] hover:text-white"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="mb-7">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/70">Theme</div>
              <div className="grid grid-cols-2 gap-3">
                {(["light", "dark"] as ThemeMode[]).map((value) => (
                  <button
                    key={value}
                    onClick={() => setMode(value)}
                    aria-pressed={mode === value}
                    className={cn(
                      "rounded-lg border px-5 py-4 text-sm font-medium capitalize transition-colors",
                      mode === value ? "border-white/40 bg-white/15 text-white" : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-7">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/70">Optional: pull colors from an image</div>
              {imagePalette ? (
                <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.04] p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePalette.url} alt="Your reference image" className="h-14 w-14 rounded object-cover" />
                  <div className="flex flex-1 flex-wrap gap-1">
                    {Object.values(imagePalette.palette).slice(0, 8).map((c, i) => (
                      <span key={i} className="h-6 w-6 rounded border border-white/20" style={{ background: c }} title={c} />
                    ))}
                  </div>
                  <button onClick={() => setImagePalette(null)} className="text-xs text-white/70 hover:text-white">Remove</button>
                </div>
              ) : (
                <PaletteDropzone mode={mode} onExtract={(p, url) => { setImagePalette({ palette: p, url }); setUseImage(true); }} />
              )}
            </div>

            <div className="flex justify-end">
              <button onClick={() => setStep(4)} className={primaryBtn}>Show my directions</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="w-full max-w-6xl">
            <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div>
                <h2 className="mb-2 font-[family-name:var(--font-landing-serif)] text-3xl leading-tight text-white">Your top 3 directions</h2>
                <p className="text-sm text-white/65">
                  Ranked against your answers and already tuned to your feel. Pick by eye; everything stays editable.
                </p>
              </div>
              {imagePalette && (
                <label className="flex items-center gap-2 text-xs text-white/80">
                  <input type="checkbox" checked={useImage} onChange={(e) => setUseImage(e.target.checked)} className="accent-white" />
                  Use colors from my image
                </label>
              )}
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {ranked.map((rec, i) => (
                <div
                  key={rec.preset.id}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] text-left transition-all focus-within:border-white/50 hover:-translate-y-0.5 hover:border-white/35"
                >
                  <MiniPreview design={designs[i]} />
                  <div className="border-t border-white/10 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-sm font-semibold text-white">
                        {i === 0 && <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-black">Best match</span>}
                        {rec.preset.name}
                      </div>
                      <div className="font-mono text-xs text-white/70">{rec.match}% match</div>
                    </div>
                    <p className="mt-1 text-xs text-white/65">{rec.preset.description}</p>
                    <ul className="mt-2 space-y-0.5">
                      {rec.reasons.map((reason) => (
                        <li key={reason} className="text-[11px] text-white/70">· {reason}</li>
                      ))}
                    </ul>
                    {/* Stretched link: the whole card is the hit area, one real button. */}
                    <button
                      onClick={() => onComplete(designs[i])}
                      className="mt-3 text-xs font-medium text-white outline-none after:absolute after:inset-0 after:content-[''] group-hover:underline focus-visible:underline"
                    >
                      Use {rec.preset.name} →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-white/60">Brief: {PROJECT_TYPES.find((p) => p.id === brief.projectType)?.label} · {mode} theme · avoiding {avoidances.length} defaults</p>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { BookOpen, LayoutDashboard, Megaphone, Palette, ShoppingBag, UserRound, type LucideIcon } from "lucide-react";
import type { DesignBrief, ProjectType, TokenGroup, ToneAxisKey, ToneProfile } from "@/lib/types";
import { useEffect, useRef, useState } from "react";
import { AVOIDANCE_OPTIONS, BRAND_MAX, PROJECT_TYPES, TONE_AXES } from "@/lib/design-brief";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface BriefSectionProps {
  brief: DesignBrief;
  onChange: (brief: DesignBrief) => void;
  /** Groups the user hand-edited; tone no longer moves them. */
  locks?: TokenGroup[];
  onUnlock?: (group: TokenGroup) => void;
  /** Tone the current tokens were authored at; sliders move tokens by the difference. */
  baseline?: ToneProfile;
  brandName?: string;
  onBrandName?: (name: string) => void;
}

const PROJECT_ICON: Record<ProjectType, LucideIcon> = {
  landing: Megaphone,
  dashboard: LayoutDashboard,
  portfolio: UserRound,
  tool: Palette,
  content: BookOpen,
  commerce: ShoppingBag,
};

/** What each slider moves in the preview, so the effect is never a mystery. */
const AXIS_EFFECT: Record<ToneAxisKey, { text: string; group: TokenGroup }> = {
  energy: { text: "accent saturation & contrast", group: "color" },
  warmth: { text: "neutral hue warmth", group: "color" },
  structure: { text: "corner radius & border weight", group: "shape" },
  maturity: { text: "heading weight & tracking", group: "type" },
  density: { text: "spacing & body size", group: "shape" },
};

const GROUP_LABEL: Record<TokenGroup, string> = { color: "Color", type: "Type", shape: "Shape" };

/**
 * Typing updates the preview after a short pause (one undo step per pause,
 * not per keystroke); blur or Enter commits at once.
 */
function BrandField({ value, onCommit }: { value: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  // Undo, a new direction or a restored snapshot changes the stored name: follow it.
  // Our own commits store the trimmed draft, so leave the draft alone then
  // (a trailing space mid-typing must survive).
  if (value !== synced) {
    setSynced(value);
    if (value !== draft.trim()) setDraft(value);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function commit(next: string) {
    window.clearTimeout(timer.current);
    if (next.trim() !== value.trim()) onCommit(next.trim());
  }

  return (
    <input
      id="brand-name"
      value={draft}
      maxLength={BRAND_MAX}
      placeholder="Your product name (optional)"
      autoComplete="off"
      spellCheck={false}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => commit(next), 450);
      }}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(draft);
      }}
      className="w-full rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[13px] text-white placeholder:text-white/35 focus:border-white/30 focus:outline-none"
    />
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/65">{children}</div>;
}

export function BriefSection({ brief, onChange, locks = [], onUnlock, baseline, brandName = "", onBrandName }: BriefSectionProps) {
  function updateProject(projectType: ProjectType) {
    onChange({ ...brief, projectType });
  }

  function updateTone(key: ToneAxisKey, value: number) {
    onChange({ ...brief, tone: { ...brief.tone, [key]: value } });
  }

  function toggleAvoidance(id: string) {
    const exists = brief.avoidances.includes(id);
    onChange({
      ...brief,
      avoidances: exists ? brief.avoidances.filter((item) => item !== id) : [...brief.avoidances, id],
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <SectionLabel>What are you building?</SectionLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {PROJECT_TYPES.map((project) => {
            const Icon = PROJECT_ICON[project.id];
            const active = brief.projectType === project.id;
            return (
              <button
                key={project.id}
                onClick={() => updateProject(project.id)}
                aria-pressed={active}
                title={`${project.label}: ${project.description}`}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-center transition-colors",
                  active
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] hover:text-white"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span className="text-[11px] font-medium leading-tight">{project.label}</span>
              </button>
            );
          })}
        </div>
        {onBrandName && (
          <div className="mt-2.5">
            <label htmlFor="brand-name" className="mb-1 block text-[11px] text-white/60">
              Brand / product name
            </label>
            <BrandField value={brandName} onCommit={onBrandName} />
          </div>
        )}
      </div>

      <div>
        <SectionLabel>How should it feel?</SectionLabel>
        <p className="mb-3 text-[11px] leading-relaxed text-white/60">Sliders move real tokens in the preview. Pills show how far each one is from the direction.</p>
        {locks.length > 0 && (
          <div className="mb-3 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-2">
            <div className="text-[11px] leading-relaxed text-white/70">
              You edited these by hand, so tone leaves them alone:
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {locks.map((g) => (
                <button
                  key={g}
                  onClick={() => onUnlock?.(g)}
                  title={`Re-link ${GROUP_LABEL[g]} to the tone sliders (restores the direction's ${GROUP_LABEL[g].toLowerCase()} tokens)`}
                  className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/80 hover:border-white/35 hover:text-white"
                >
                  🔒 {GROUP_LABEL[g]} · Re-link
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-3">
          {TONE_AXES.map((axis) => {
            const effect = AXIS_EFFECT[axis.key];
            const locked = locks.includes(effect.group);
            const value = brief.tone[axis.key];
            const delta = baseline ? value - baseline[axis.key] : 0;
            return (
              <div key={axis.key}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-white/85">
                    {axis.label}
                    {delta !== 0 && (
                      <span
                        title={
                          locked
                            ? `${GROUP_LABEL[effect.group]} is locked, so this axis is not moving tokens`
                            : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} from the direction's own tone: ${effect.text} shifted`
                        }
                        className={cn(
                          "rounded px-1 py-px font-mono text-[11px] leading-none",
                          locked ? "bg-white/[0.06] text-white/60 line-through" : "bg-amber-500/15 text-amber-900"
                        )}
                      >
                        {delta > 0 ? "+" : "−"}
                        {Math.abs(delta)}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-white/65">
                    {value <= 1 ? axis.low : value >= 3 ? axis.high : "Balanced"}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={4}
                  step={1}
                  value={[value]}
                  aria-label={axis.label}
                  onValueChange={(v) => updateTone(axis.key, Array.isArray(v) ? v[0] : v)}
                  className="w-full"
                />
                <div className="mt-0.5 flex justify-between text-[11px] text-white/65">
                  <span>{axis.low}</span>
                  <span className={cn(locked && "line-through")} title={locked ? `${GROUP_LABEL[effect.group]} is locked` : undefined}>
                    {effect.text}
                  </span>
                  <span>{axis.high}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <SectionLabel>What should it avoid?</SectionLabel>
        <div className="flex flex-wrap gap-1.5">
          {AVOIDANCE_OPTIONS.map((option) => {
            const active = brief.avoidances.includes(option.id);
            return (
              <button
                key={option.id}
                onClick={() => toggleAvoidance(option.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-md border px-2 py-1.5 text-xs transition-colors",
                  active
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

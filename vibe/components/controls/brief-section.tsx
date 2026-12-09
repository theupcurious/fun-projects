"use client";

import type { DesignBrief, ProjectType, TokenGroup, ToneAxisKey } from "@/lib/types";
import { AVOIDANCE_OPTIONS, PROJECT_TYPES, TONE_AXES } from "@/lib/design-brief";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface BriefSectionProps {
  brief: DesignBrief;
  onChange: (brief: DesignBrief) => void;
  /** Groups the user hand-edited; tone no longer moves them. */
  locks?: TokenGroup[];
  onUnlock?: (group: TokenGroup) => void;
}

/** What each slider moves in the preview, so the effect is never a mystery. */
const AXIS_EFFECT: Record<ToneAxisKey, { text: string; group: TokenGroup }> = {
  energy: { text: "accent saturation & contrast", group: "color" },
  warmth: { text: "neutral hue warmth", group: "color" },
  structure: { text: "corner radius & border weight", group: "shape" },
  maturity: { text: "heading weight & tracking", group: "type" },
  density: { text: "spacing & body size", group: "shape" },
};

const GROUP_LABEL: Record<TokenGroup, string> = { color: "Color", type: "Type", shape: "Shape" };

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/65">{children}</div>;
}

export function BriefSection({ brief, onChange, locks = [], onUnlock }: BriefSectionProps) {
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
        <div className="grid grid-cols-2 gap-1.5">
          {PROJECT_TYPES.map((project) => (
            <button
              key={project.id}
              onClick={() => updateProject(project.id)}
              aria-pressed={brief.projectType === project.id}
              className={cn(
                "rounded-md border px-2.5 py-2 text-left transition-colors",
                brief.projectType === project.id
                  ? "border-white/40 bg-white/15 text-white"
                  : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] hover:text-white"
              )}
            >
              <div className="text-xs font-medium">{project.label}</div>
              <div className="mt-0.5 text-[11px] leading-snug text-white/60">{project.short}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>How should it feel?</SectionLabel>
        <p className="mb-3 text-[11px] leading-relaxed text-white/60">Sliders move real tokens in the preview.</p>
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
        <div className="space-y-4">
          {TONE_AXES.map((axis) => {
            const effect = AXIS_EFFECT[axis.key];
            const locked = locks.includes(effect.group);
            const value = brief.tone[axis.key];
            return (
              <div key={axis.key}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-white/85">{axis.label}</span>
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
                <div className="mt-1 flex justify-between text-[11px] text-white/65">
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

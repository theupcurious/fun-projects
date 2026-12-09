"use client";

import type { MotionFeel } from "@/lib/types";
import { MOTION_TOKENS } from "@/lib/resolve";
import { cn } from "@/lib/utils";

const OPTIONS: { value: MotionFeel; label: string }[] = [
  { value: "snappy", label: "Snappy" },
  { value: "editorial", label: "Editorial" },
  { value: "playful", label: "Playful" },
  { value: "none", label: "None" },
];

interface MotionSectionProps {
  /** Explicit choice, or undefined when following tone. */
  value: MotionFeel | undefined;
  resolved: MotionFeel;
  onChange: (m: MotionFeel | undefined) => void;
}

export function MotionSection({ value, resolved, onChange }: MotionSectionProps) {
  const t = MOTION_TOKENS[resolved];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => onChange(undefined)}
          aria-pressed={value === undefined}
          className={cn(
            "col-span-2 rounded-md border px-3 py-2 text-left text-xs transition-colors",
            value === undefined ? "border-white/40 bg-white/15 text-white" : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"
          )}
        >
          Auto from tone <span className="text-white/60">· currently {resolved}</span>
        </button>
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={cn(
              "rounded-md border px-3 py-2 text-xs transition-colors",
              value === o.value ? "border-white/40 bg-white/15 text-white" : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-white/65">
        {t.description}. <span className="font-mono">{t.duration}ms</span>
      </p>
      <div className="h-8 overflow-hidden rounded-md border border-white/10 bg-white/[0.03]">
        {/* Re-keyed so the demo replays on change. */}
        <div
          key={resolved}
          className="h-full w-1/4 rounded-md bg-white/70"
          style={{
            animation: resolved === "none" ? "none" : `vibe-motion-demo ${Math.max(t.duration * 4, 600)}ms ${t.easing} infinite alternate`,
          }}
        />
      </div>
      <style>{`@keyframes vibe-motion-demo { from { transform: translateX(0); } to { transform: translateX(300%); } } @media (prefers-reduced-motion: reduce) { [style*="vibe-motion-demo"] { animation: none !important; } }`}</style>
    </div>
  );
}

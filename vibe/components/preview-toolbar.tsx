"use client";

import type { PreviewView, PreviewViewport } from "@/lib/types";
import type { Snapshot } from "@/lib/storage";
import { cn } from "@/lib/utils";

export type CompareTarget = "off" | "generic" | `snapshot:${string}`;

interface PreviewToolbarProps {
  view: PreviewView;
  onView: (v: PreviewView) => void;
  viewport: PreviewViewport;
  onViewport: (v: PreviewViewport) => void;
  compare: CompareTarget;
  onCompare: (c: CompareTarget) => void;
  snapshots: Snapshot[];
  projectLabel: string;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md border border-white/10 bg-white/[0.03] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded px-2.5 py-1 text-xs transition-colors",
            value === o.value ? "bg-white/15 font-medium text-white" : "text-white/65 hover:text-white"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PreviewToolbar({ view, onView, viewport, onViewport, compare, onCompare, snapshots, projectLabel }: PreviewToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#0f0f0f] px-3 py-2">
      <Segmented
        label="Preview content"
        value={view}
        onChange={onView}
        options={[
          { value: "page", label: projectLabel },
          { value: "specimen", label: "Components" },
        ]}
      />
      <Segmented
        label="Viewport"
        value={viewport}
        onChange={onViewport}
        options={[
          { value: "desktop", label: "Desktop" },
          { value: "mobile", label: "Mobile" },
        ]}
      />
      <div className="ml-auto flex items-center gap-2">
        <label htmlFor="compare-select" className="text-xs text-white/65">
          Compare
        </label>
        <select
          id="compare-select"
          value={compare}
          onChange={(e) => onCompare(e.target.value as CompareTarget)}
          className="rounded-md border border-white/10 bg-[#1a1a1a] px-2 py-1 text-xs text-white/85 outline-none focus:border-white/35"
        >
          <option value="off">Off</option>
          <option value="generic">Before: Generic AI default</option>
          {snapshots.map((s) => (
            <option key={s.id} value={`snapshot:${s.id}`}>
              Snapshot: {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

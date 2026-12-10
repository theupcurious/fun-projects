"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Moon, Sun } from "lucide-react";
import type { PreviewView, PreviewViewport, ThemeMode } from "@/lib/types";
import type { Snapshot } from "@/lib/storage";
import { cn, POPOVER_CLASS } from "@/lib/utils";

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
  mode: ThemeMode;
  onMode: (m: ThemeMode) => void;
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

function CompareControl({ compare, onCompare, snapshots }: Pick<PreviewToolbarProps, "compare" | "onCompare" | "snapshots">) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const on = compare !== "off";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const snapName = compare.startsWith("snapshot:") ? snapshots.find((s) => `snapshot:${s.id}` === compare)?.name : null;
  const pick = (c: CompareTarget) => {
    onCompare(c);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative flex items-center">
      <button
        onClick={() => onCompare(on ? "off" : "generic")}
        aria-pressed={on}
        title="Show a generic AI default beside your vibe"
        className={cn(
          "flex items-center gap-1.5 border px-2.5 py-1 text-xs transition-colors",
          snapshots.length > 0 ? "rounded-l-md" : "rounded-md",
          on ? "border-white/40 bg-white text-black" : "border-white/15 bg-white/[0.03] text-white/80 hover:border-white/30 hover:text-white"
        )}
      >
        <span aria-hidden className={cn("inline-block h-2.5 w-3.5 rounded-[2px] border", on ? "border-black/60" : "border-current")} style={{ background: "linear-gradient(90deg, transparent 50%, currentColor 50%)" }} />
        {snapName ? `Before / After: ${snapName}` : "Before / After"}
      </button>
      {snapshots.length > 0 && (
        <button
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Choose what to compare against"
          className={cn(
            "-ml-px rounded-r-md border px-1.5 py-1 transition-colors",
            on ? "border-white/40 bg-white text-black" : "border-white/15 bg-white/[0.03] text-white/80 hover:text-white"
          )}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      )}
      {open && (
        <div role="menu" className={cn(POPOVER_CLASS, "absolute right-0 top-full z-50 mt-1.5 w-60 p-1")}>
          {[
            { value: "generic" as CompareTarget, label: "Generic AI default" },
            ...snapshots.map((s) => ({ value: `snapshot:${s.id}` as CompareTarget, label: `Snapshot: ${s.name}` })),
            ...(on ? [{ value: "off" as CompareTarget, label: "Turn compare off" }] : []),
          ].map((o) => (
            <button
              key={o.value}
              role="menuitemradio"
              aria-checked={compare === o.value}
              onClick={() => pick(o.value)}
              className="flex w-full items-center justify-between gap-2 truncate rounded-md px-2.5 py-1.5 text-left text-xs text-white/85 hover:bg-white/10"
            >
              <span className="truncate">{o.label}</span>
              {compare === o.value && <span aria-hidden>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PreviewToolbar({ view, onView, viewport, onViewport, compare, onCompare, snapshots, projectLabel, mode, onMode }: PreviewToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] bg-[#0e0e0e] px-3 py-2">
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
      <div role="radiogroup" aria-label="Theme" className="flex rounded-md border border-white/10 bg-white/[0.03] p-0.5">
        {(["light", "dark"] as ThemeMode[]).map((m) => {
          const Icon = m === "light" ? Sun : Moon;
          return (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              aria-label={m === "light" ? "Light theme" : "Dark theme"}
              title={m === "light" ? "Light theme" : "Dark theme"}
              onClick={() => onMode(m)}
              className={cn("rounded px-2 py-1 transition-colors", mode === m ? "bg-white/15 text-white" : "text-white/65 hover:text-white")}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>
      <div className="ml-auto">
        <CompareControl compare={compare} onCompare={onCompare} snapshots={snapshots} />
      </div>
    </div>
  );
}

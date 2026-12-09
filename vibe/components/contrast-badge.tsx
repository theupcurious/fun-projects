"use client";

import { useEffect, useRef, useState } from "react";
import type { ResolvedPalette } from "@/lib/types";
import { contrastChecks } from "@/lib/contrast";
import { cn } from "@/lib/utils";

export function ContrastList({ colors, onAutoFix }: { colors: ResolvedPalette; onAutoFix: () => void }) {
  const checks = contrastChecks(colors);
  const failing = checks.filter((c) => !c.pass).length;
  return (
    <div>
      <ul className="space-y-1.5">
        {checks.map((c) => (
          <li key={c.id} className="flex items-center gap-2 text-xs">
            <span className="flex h-5 w-8 shrink-0 items-center justify-center rounded text-[11px] font-semibold" style={{ background: c.bg, color: c.fg, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12)" }}>
              Aa
            </span>
            <span className="flex-1 text-white/80">{c.label}</span>
            <span className={cn("font-mono text-[11px]", c.pass ? "text-emerald-400" : "text-amber-300")}>
              {c.ratio.toFixed(2)}:1
            </span>
            <span className={cn("w-9 text-right text-[11px] font-semibold", c.pass ? "text-emerald-400" : "text-amber-300")}>
              {c.pass ? "Pass" : `<${c.min}`}
            </span>
          </li>
        ))}
      </ul>
      {failing > 0 ? (
        <button
          onClick={onAutoFix}
          className="mt-3 w-full rounded-md bg-white px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-white/90"
        >
          Auto-fix contrast
        </button>
      ) : (
        <p className="mt-3 text-xs text-white/65">All pairs meet WCAG AA.</p>
      )}
      {failing > 0 && (
        <p className="mt-2 text-[11px] leading-relaxed text-white/60">
          Nudges lightness of text, muted text and primary while keeping their hue. Backgrounds stay put. Undo with ⌘Z.
        </p>
      )}
    </div>
  );
}

/** Live WCAG badge for the editor bar, with a popover of checks and 1-click fix. */
export function ContrastBadge({ colors, onAutoFix }: { colors: ResolvedPalette; onAutoFix: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const checks = contrastChecks(colors);
  const failing = checks.filter((c) => !c.pass).length;

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        aria-label={failing ? `${failing} contrast issues` : "Contrast passes WCAG AA"}
        className={cn(
          "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
          failing
            ? "border-amber-400/40 bg-amber-400/10 text-amber-300 hover:bg-amber-400/15"
            : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/15"
        )}
      >
        <span aria-hidden>{failing ? "▲" : "✓"}</span>
        {failing ? `WCAG: ${failing} issue${failing > 1 ? "s" : ""}` : "WCAG AA"}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-white/10 bg-[#1a1a1a] p-3 shadow-2xl">
          <div className="mb-2 text-xs font-semibold text-white">Contrast health</div>
          <ContrastList
            colors={colors}
            onAutoFix={() => {
              onAutoFix();
            }}
          />
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Snapshot } from "@/lib/storage";

interface SnapshotsPanelProps {
  snapshots: Snapshot[];
  onSave: (name: string) => void;
  onLoad: (s: Snapshot) => void;
  onCompare: (s: Snapshot) => void;
  onDelete: (s: Snapshot) => void;
}

export function SnapshotsPanel({ snapshots, onSave, onLoad, onCompare, onDelete }: SnapshotsPanelProps) {
  const [name, setName] = useState("");

  return (
    <div>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name);
          setName("");
        }}
      >
        <label htmlFor="snapshot-name" className="sr-only">
          Snapshot name
        </label>
        <input
          id="snapshot-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this version"
          className="min-w-0 flex-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-white placeholder:text-white/65 outline-none focus:border-white/40"
        />
        <button type="submit" className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 hover:bg-white/15">
          Save
        </button>
      </form>

      {snapshots.length === 0 ? (
        <p className="mt-2 text-[11px] leading-relaxed text-white/60">
          Save versions to compare side by side or come back to later. Your current work also autosaves.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {snapshots.map((s) => (
            <li key={s.id} className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5">
              <span className="flex shrink-0 gap-0.5" aria-hidden>
                {[s.lang.colors.background, s.lang.colors.primary, s.lang.colors.accent].map((c, i) => (
                  <span key={i} className="h-3 w-3 rounded-sm border border-white/15" style={{ background: c }} />
                ))}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs text-white/85" title={s.name}>
                {s.name}
              </span>
              <button onClick={() => onLoad(s)} className="rounded px-1.5 py-0.5 text-[11px] text-white/70 hover:bg-white/10 hover:text-white">
                Load
              </button>
              <button onClick={() => onCompare(s)} className="rounded px-1.5 py-0.5 text-[11px] text-white/70 hover:bg-white/10 hover:text-white">
                Compare
              </button>
              <button
                onClick={() => onDelete(s)}
                aria-label={`Delete snapshot ${s.name}`}
                className="rounded px-1.5 py-0.5 text-[11px] text-white/60 hover:bg-white/10 hover:text-red-700"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import type { ColorPalette, ThemeMode } from "@/lib/types";
import { extractPalette } from "@/lib/palette-extract";
import { cn } from "@/lib/utils";

interface PaletteDropzoneProps {
  mode: ThemeMode;
  onExtract: (palette: ColorPalette, previewUrl: string) => void;
  compact?: boolean;
}

/** Drop a screenshot, moodboard or brand image to pull an 8-token palette. Runs locally. */
export function PaletteDropzone({ mode, onExtract, compact = false }: PaletteDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState<{ kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string }>({ kind: "idle" });

  async function handle(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setState({ kind: "error", message: "That isn't an image. Try a PNG, JPG or WebP." });
      return;
    }
    setState({ kind: "busy" });
    try {
      const { palette } = await extractPalette(file, mode);
      onExtract(palette, URL.createObjectURL(file));
      setState({ kind: "idle" });
    } catch {
      setState({ kind: "error", message: "Couldn't read colors from that image." });
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files[0]);
        }}
        onPaste={(e) => handle(e.clipboardData.files[0])}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-center transition-colors",
          compact ? "px-3 py-3" : "px-4 py-6",
          dragging ? "border-white/60 bg-white/10" : "border-white/20 bg-white/[0.03] hover:border-white/35 hover:bg-white/[0.06]"
        )}
      >
        <span className="text-xs font-medium text-white/85">
          {state.kind === "busy" ? "Extracting palette…" : "Drop a screenshot or moodboard"}
        </span>
        <span className="text-[11px] text-white/60">or click to choose · processed in your browser, never uploaded</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {state.kind === "error" && <p className="mt-1.5 text-[11px] text-amber-300">{state.message}</p>}
    </div>
  );
}

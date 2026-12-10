"use client";

import { useEffect, useMemo, useState } from "react";
import type { DesignLanguage, PromptFormat, ResolvedDesign } from "@/lib/types";
import { generatePrompt } from "@/lib/prompt-generator";
import { designTokensJson, fontsLink, nextFontSnippet, shadcnCss, tailwindCss, tokensCss } from "@/lib/code-exports";
import { renderStyleTile, styleTileBlob } from "@/lib/style-tile";
import { createZip, downloadBlob } from "@/lib/zip";
import { getShareUrl } from "@/lib/url-state";
import { cn } from "@/lib/utils";
import { kitFilename } from "@/lib/design-brief";

interface ExportBarProps {
  lang: DesignLanguage;
  resolved: ResolvedDesign;
  onReset: () => void;
}

const FORMAT_OPTIONS: { value: PromptFormat; label: string; hint: string; file: string }[] = [
  { value: "design-md", label: "DESIGN.md", hint: "Any chat or repo", file: "DESIGN.md" },
  { value: "claude-md", label: "CLAUDE.md", hint: "Claude Code, AGENTS.md", file: "CLAUDE.md" },
  { value: "cursor-mdc", label: "Cursor rule", hint: ".cursor/rules/*.mdc", file: "design.mdc" },
  { value: "starter", label: "Starter", hint: "v0, Lovable, Bolt", file: "starter-prompt.md" },
];

type CodeTab = "prompt" | "tokens" | "tailwind" | "shadcn" | "fonts" | "json" | "tile";

const CODE_TABS: { id: CodeTab; label: string; file: string }[] = [
  { id: "prompt", label: "Prompt", file: "" },
  { id: "tokens", label: "tokens.css", file: "tokens.css" },
  { id: "tailwind", label: "Tailwind v4", file: "globals.css" },
  { id: "shadcn", label: "shadcn/ui", file: "shadcn-theme.css" },
  { id: "fonts", label: "Fonts", file: "fonts.html" },
  { id: "json", label: "tokens.json", file: "tokens.json" },
  { id: "tile", label: "Style tile", file: "style-tile.png" },
];

type Status = { kind: "idle" } | { kind: "ok" | "error"; message: string };

export function ExportBar({ lang, resolved, onReset }: ExportBarProps) {
  const [format, setFormat] = useState<PromptFormat>("design-md");
  const [tab, setTab] = useState<CodeTab>("prompt");
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [tileUrl, setTileUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const promptText = useMemo(() => generatePrompt(resolved, format), [resolved, format]);
  const formatMeta = FORMAT_OPTIONS.find((f) => f.value === format)!;

  const codeText = useMemo(() => {
    switch (tab) {
      case "prompt":
        return promptText;
      case "tokens":
        return tokensCss(resolved);
      case "tailwind":
        return tailwindCss(resolved);
      case "shadcn":
        return shadcnCss(resolved);
      case "fonts":
        return `<!-- In <head> -->\n${fontsLink(resolved)}\n\n// Or with Next.js\n${nextFontSnippet(resolved)}`;
      case "json":
        return designTokensJson(resolved);
      case "tile":
        return "";
    }
  }, [tab, promptText, resolved]);

  useEffect(() => {
    if (!open || tab !== "tile") return;
    let cancelled = false;
    renderStyleTile(resolved, 1)
      .then((canvas) => {
        if (!cancelled) setTileUrl(canvas.toDataURL("image/png"));
      })
      .catch(() => {
        if (!cancelled) setTileUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, resolved]);

  function flash(next: Status) {
    setStatus(next);
    setTimeout(() => setStatus({ kind: "idle" }), 2200);
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash({ kind: "ok", message: `Copied ${what}` });
    } catch {
      flash({ kind: "error", message: "Copy failed: select the text and copy manually" });
    }
  }

  function downloadText(text: string, filename: string) {
    downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), filename);
  }

  async function downloadTile() {
    setBusy(true);
    try {
      downloadBlob(await styleTileBlob(resolved), "style-tile.png");
      flash({ kind: "ok", message: "Downloaded style-tile.png" });
    } catch {
      flash({ kind: "error", message: "Couldn't render the style tile" });
    } finally {
      setBusy(false);
    }
  }

  async function downloadKit() {
    setBusy(true);
    try {
      const png = new Uint8Array(await (await styleTileBlob(resolved)).arrayBuffer());
      const blob = createZip([
        { path: "DESIGN.md", data: generatePrompt(resolved, "design-md") },
        { path: "CLAUDE.md", data: generatePrompt(resolved, "claude-md") },
        { path: ".cursor/rules/design.mdc", data: generatePrompt(resolved, "cursor-mdc") },
        { path: "starter-prompt.md", data: generatePrompt(resolved, "starter") },
        { path: "tokens.css", data: tokensCss(resolved) },
        { path: "globals.tailwind.css", data: tailwindCss(resolved) },
        { path: "shadcn-theme.css", data: shadcnCss(resolved) },
        { path: "tokens.json", data: designTokensJson(resolved) },
        { path: "fonts.html", data: fontsLink(resolved) },
        { path: "fonts.tsx", data: nextFontSnippet(resolved) },
        { path: "style-tile.png", data: png },
      ]);
      downloadBlob(blob, kitFilename(lang));
      flash({ kind: "ok", message: "Downloaded design kit" });
    } catch {
      flash({ kind: "error", message: "Couldn't build the kit" });
    } finally {
      setBusy(false);
    }
  }

  const activeTab = CODE_TABS.find((t) => t.id === tab)!;
  const activeFile = tab === "prompt" ? formatMeta.file : activeTab.file;

  return (
    <div className="flex flex-col border-t border-white/[0.12] bg-[#ebe5d9]">
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#f6f2ea] sm:relative sm:inset-auto sm:z-auto sm:border-b sm:border-white/10">
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 px-3 py-2">
            {CODE_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1.5 text-xs transition-colors",
                  tab === t.id ? "bg-white/15 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                )}
              >
                {t.id === "prompt" ? formatMeta.label : t.label}
              </button>
            ))}
            <div className="flex-1" />
            <button
              onClick={() => setOpen(false)}
              className="rounded-md p-2 text-white/65 transition-colors hover:bg-white/5 hover:text-white"
              aria-label="Close export panel"
            >
              <svg viewBox="0 0 10 10" className="h-3 w-3" fill="none">
                <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-auto p-4 sm:max-h-72 sm:flex-none">
            {tab === "tile" ? (
              tileUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tileUrl} alt="Style tile preview" className="mx-auto max-h-64 rounded border border-white/10" />
              ) : (
                <div className="py-10 text-center text-xs text-white/65">Rendering style tile…</div>
              )
            ) : (
              <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-white/80">{codeText}</pre>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 px-4 py-2">
            {tab === "tile" ? (
              <button onClick={downloadTile} disabled={busy} className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 hover:bg-white/15">
                Download PNG
              </button>
            ) : (
              <>
                <button onClick={() => copy(codeText, activeFile || "code")} className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 hover:bg-white/15">
                  Copy
                </button>
                <button onClick={() => downloadText(codeText, activeFile)} className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/75 hover:border-white/30 hover:text-white">
                  Download {activeFile}
                </button>
                <span className="text-[11px] text-white/65">{codeText.length.toLocaleString()} chars</span>
              </>
            )}
            <span className="ml-auto hidden text-[11px] text-white/60 lg:inline">
              Uses live preview tokens, tone adjustments included.
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5 px-4 py-2.5 lg:flex-row lg:items-center lg:gap-3">
        <div
          className="flex shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg border border-white/10 bg-white/[0.03] p-0.5"
          role="radiogroup"
          aria-label="Prompt format"
        >
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              role="radio"
              aria-checked={format === opt.value}
              title={`${opt.label} — ${opt.hint}`}
              onClick={() => setFormat(opt.value)}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                format === opt.value ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5 lg:flex-nowrap">
          {status.kind !== "idle" && (
            <span role="status" className={cn("truncate text-xs", status.kind === "ok" ? "text-emerald-800" : "text-red-700")}>
              {status.message}
            </span>
          )}
          <button onClick={onReset} className="shrink-0 whitespace-nowrap rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-white/65 transition-colors hover:border-white/25 hover:text-white">
            Reset
          </button>
          <button
            onClick={() => copy(getShareUrl(lang), "share link")}
            className="shrink-0 whitespace-nowrap rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-white/70 transition-colors hover:border-white/25 hover:text-white"
          >
            Share
          </button>
          <button
            onClick={() => setOpen((p) => !p)}
            aria-expanded={open}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs transition-colors",
              open ? "border-white/30 bg-white/10 text-white" : "border-white/10 text-white/70 hover:border-white/25 hover:text-white"
            )}
          >
            {open ? "Hide code" : "Code & tokens"}
          </button>
          <button
            onClick={downloadKit}
            disabled={busy}
            title="Download .zip: DESIGN.md, CLAUDE.md, .cursor/rules/design.mdc, tokens.css, Tailwind, shadcn, tokens.json, fonts.html, fonts.tsx, style-tile.png"
            className="shrink-0 whitespace-nowrap rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-white/70 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            {busy ? "Building…" : "Kit .zip"}
          </button>
          <button
            onClick={() => copy(promptText, formatMeta.label)}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-white/90"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
              <rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            Copy {formatMeta.label}
          </button>
        </div>
      </div>
    </div>
  );
}

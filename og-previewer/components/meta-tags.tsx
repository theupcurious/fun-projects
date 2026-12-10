"use client";

import { useState } from "react";
import type { OgMeta } from "@/lib/types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, Copy, Check } from "lucide-react";

interface MetaTagsProps {
  meta: OgMeta;
}

type TagEntry = { key: string; value: string };

function buildTagList(meta: OgMeta): TagEntry[] {
  const entries: Array<[string, string | null]> = [
    ["og:title", meta.ogTitle],
    ["og:description", meta.ogDescription],
    ["og:image", meta.ogImage],
    ["og:url", meta.ogUrl],
    ["og:type", meta.ogType],
    ["og:site_name", meta.ogSiteName],
    ["twitter:card", meta.twitterCard],
    ["twitter:title", meta.twitterTitle],
    ["twitter:description", meta.twitterDescription],
    ["twitter:image", meta.twitterImage],
    ["twitter:site", meta.twitterSite],
    ["<title>", meta.title],
    ["description", meta.description],
    ["canonical", meta.canonical],
    ["favicon", meta.favicon],
  ];
  return entries
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([key, value]) => ({ key, value: value as string }));
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
      title="Copy value"
      aria-label="Copy tag value"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-600" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

export function MetaTags({ meta }: MetaTagsProps) {
  const [open, setOpen] = useState(false);
  const tags = buildTagList(meta);
  const countLabel = `${tags.length} ${tags.length === 1 ? "tag" : "tags"} found`;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <CollapsibleTrigger className="w-full flex items-center justify-between px-4 py-3 bg-zinc-50/80 hover:bg-zinc-100/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900/15">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">Meta Tags</h2>
            <span className="text-xs text-zinc-500">{countLabel}</span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="border-t border-zinc-200 divide-y divide-zinc-100">
            {tags.length === 0 ? (
              <p className="px-4 py-3 text-sm text-zinc-500">
                No meta tags found.
              </p>
            ) : (
              tags.map(({ key, value }) => (
                <div
                  key={key}
                  className="flex items-start gap-3 px-4 py-2.5 hover:bg-zinc-50/70 transition-colors"
                >
                  <span className="text-xs font-mono text-indigo-700 flex-shrink-0 w-32 sm:w-40 truncate pt-0.5">
                    {key}
                  </span>
                  <span className="text-xs text-zinc-700 flex-1 break-all leading-relaxed">
                    {value}
                  </span>
                  <CopyButton value={value} />
                </div>
              ))
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

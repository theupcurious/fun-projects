"use client";

import type { OgResponse } from "@/lib/types";
import { XCard } from "@/components/cards/x-card";
import { WhatsAppCard } from "@/components/cards/whatsapp-card";
import { SlackCard } from "@/components/cards/slack-card";

interface PreviewGridProps {
  data: OgResponse;
}

export function PreviewGrid({ data }: PreviewGridProps) {
  const imageUrl =
    data.image?.url ?? data.meta.ogImage ?? data.meta.twitterImage ?? null;

  const isXLarge =
    data.meta.twitterCard === "summary_large_image" ||
    (!data.meta.twitterCard && !!imageUrl);

  const platforms = [
    {
      key: "x",
      label: "X (Twitter)",
      hint: isXLarge ? "Large card" : "Summary",
      Card: XCard,
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      hint: "Chat link",
      Card: WhatsAppCard,
    },
    {
      key: "slack",
      label: "Slack",
      hint: "Link unfurl",
      Card: SlackCard,
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
      {platforms.map(({ key, label, hint, Card }) => (
        <div
          key={key}
          className="flex flex-col rounded-xl border border-zinc-200 bg-zinc-50/80 p-3"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              {label}
            </span>
            <span className="text-[11px] text-zinc-400">{hint}</span>
          </div>
          <Card meta={data.meta} imageUrl={imageUrl} url={data.url} />
        </div>
      ))}
    </div>
  );
}

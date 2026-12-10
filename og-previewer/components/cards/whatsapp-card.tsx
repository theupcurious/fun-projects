"use client";

import type { OgMeta } from "@/lib/types";
import { resolveDomain, truncateText } from "@/lib/utils";

interface WhatsAppCardProps {
  meta: OgMeta;
  imageUrl: string | null;
  url?: string;
}

export function WhatsAppCard({ meta, imageUrl, url }: WhatsAppCardProps) {
  const title = truncateText(
    meta.ogTitle ?? meta.twitterTitle ?? meta.title,
    100
  );
  const description = truncateText(
    meta.ogDescription ?? meta.twitterDescription ?? meta.description,
    160
  );
  const domain = resolveDomain(meta.ogUrl, meta.canonical, url);

  return (
    <div className="w-full">
      <div className="bg-white rounded-xl rounded-tl-xs shadow-xs overflow-hidden border border-zinc-200 relative">
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#25D366]" />

        <div className="pl-1">
          {imageUrl && (
            <div className="relative w-full aspect-[1.91/1] bg-zinc-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt=""
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          )}

          <div className="px-2.5 pt-2 pb-2.5">
            {title && (
              <p className="text-sm font-semibold text-[#111b21] leading-snug">
                {title}
              </p>
            )}
            {description && (
              <p className="text-xs text-[#667781] mt-0.5 leading-snug line-clamp-2">
                {description}
              </p>
            )}
            {domain && (
              <p className="text-[11px] text-[#008069] mt-1 font-medium truncate">
                {domain}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end mt-1 pr-1">
        <span className="text-[10px] text-zinc-400">12:34 ✓✓</span>
      </div>
    </div>
  );
}

"use client";

import type { OgMeta } from "@/lib/types";
import { resolveDomain, truncateText } from "@/lib/utils";

interface XCardProps {
  meta: OgMeta;
  imageUrl: string | null;
  url?: string;
}

export function XCard({ meta, imageUrl, url }: XCardProps) {
  const isLargeCard =
    meta.twitterCard === "summary_large_image" ||
    (!meta.twitterCard && !!imageUrl);

  const title = truncateText(
    meta.twitterTitle ?? meta.ogTitle ?? meta.title,
    70
  );
  const description = truncateText(
    meta.twitterDescription ?? meta.ogDescription ?? meta.description,
    isLargeCard ? 160 : 100
  );
  const domain = resolveDomain(meta.ogUrl, meta.canonical, url);

  return (
    <div className="w-full rounded-xl border border-zinc-200 overflow-hidden bg-white shadow-xs">
      {isLargeCard && imageUrl ? (
        <>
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
          <div className="px-3 py-2.5">
            {domain && (
              <p className="text-xs text-zinc-500 truncate">{domain}</p>
            )}
            {title && (
              <p className="text-sm font-semibold text-zinc-900 mt-0.5 leading-snug">
                {title}
              </p>
            )}
            {description && (
              <p className="text-xs text-zinc-600 mt-1 leading-snug line-clamp-2">
                {description}
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="flex items-stretch">
          <div className="flex-1 px-3 py-2.5 min-w-0">
            {domain && (
              <p className="text-xs text-zinc-500 truncate">{domain}</p>
            )}
            {title && (
              <p className="text-sm font-semibold text-zinc-900 mt-0.5 leading-snug line-clamp-1">
                {title}
              </p>
            )}
            {description && (
              <p className="text-xs text-zinc-600 mt-0.5 leading-snug line-clamp-2">
                {description}
              </p>
            )}
          </div>
          {imageUrl && (
            <div className="w-[84px] flex-shrink-0 bg-zinc-100 border-l border-zinc-100">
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
        </div>
      )}
    </div>
  );
}

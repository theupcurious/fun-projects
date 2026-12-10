"use client";

import type { OgMeta } from "@/lib/types";
import { resolveDomain, truncateText } from "@/lib/utils";

interface LinkedInCardProps {
  meta: OgMeta;
  imageUrl: string | null;
  url?: string;
}

export function LinkedInCard({ meta, imageUrl, url }: LinkedInCardProps) {
  const title = truncateText(
    meta.ogTitle ?? meta.twitterTitle ?? meta.title,
    120
  );
  const description = truncateText(
    meta.ogDescription ?? meta.twitterDescription ?? meta.description,
    200
  );
  const domain = resolveDomain(meta.ogUrl, meta.canonical, url).toUpperCase();

  return (
    <div className="w-full rounded-xl border border-zinc-200 overflow-hidden bg-white shadow-xs">
      {imageUrl ? (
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
      ) : (
        <div className="w-full aspect-[1.91/1] bg-zinc-100 flex items-center justify-center">
          <span className="text-zinc-400 text-sm">No image</span>
        </div>
      )}

      <div className="px-3 py-3 border-t border-zinc-200 bg-zinc-50">
        {title && (
          <p className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-2">
            {title}
          </p>
        )}
        {description && (
          <p className="text-xs text-zinc-600 mt-1 leading-snug line-clamp-2">
            {description}
          </p>
        )}
        {domain && (
          <p className="text-xs text-zinc-500 mt-1 font-medium truncate">
            {domain}
          </p>
        )}
      </div>
    </div>
  );
}

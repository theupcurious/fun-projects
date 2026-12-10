"use client";

import type { OgMeta } from "@/lib/types";
import { resolveDomain, truncateText } from "@/lib/utils";

interface SlackCardProps {
  meta: OgMeta;
  imageUrl: string | null;
  url?: string;
}

export function SlackCard({ meta, imageUrl, url }: SlackCardProps) {
  const domain = resolveDomain(meta.ogUrl, meta.canonical, url);
  const siteName = truncateText(meta.ogSiteName ?? domain, 60);
  const title = truncateText(
    meta.ogTitle ?? meta.twitterTitle ?? meta.title,
    100
  );
  const description = truncateText(
    meta.ogDescription ?? meta.twitterDescription ?? meta.description,
    180
  );

  return (
    <div className="w-full rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
      <div className="flex gap-2.5">
        <div className="w-1 flex-shrink-0 bg-zinc-300 rounded-full" />

        <div className="flex-1 min-w-0">
          {(meta.favicon || siteName) && (
            <div className="flex items-center gap-1.5 mb-1">
              {meta.favicon && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={meta.favicon}
                  alt=""
                  className="w-4 h-4 rounded-xs object-contain flex-shrink-0"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display =
                      "none";
                  }}
                />
              )}
              {siteName && (
                <span className="text-xs font-bold text-zinc-800 truncate">
                  {siteName}
                </span>
              )}
            </div>
          )}

          {title && (
            <p className="text-sm font-semibold text-[#1264a3] leading-snug line-clamp-2">
              {title}
            </p>
          )}
          {description && (
            <p className="text-xs text-zinc-600 mt-0.5 leading-snug line-clamp-2">
              {description}
            </p>
          )}

          {imageUrl && (
            <div className="mt-2.5 w-full aspect-[1.91/1] rounded-lg overflow-hidden border border-zinc-200/80 bg-zinc-100">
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
      </div>
    </div>
  );
}

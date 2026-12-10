import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function resolveDomain(
  ...candidates: Array<string | null | undefined>
): string {
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const hostname = new URL(candidate).hostname.replace(/^www\./, "");
      if (hostname) return hostname;
    } catch {
      // try next candidate
    }
  }
  return "";
}

export function truncateText(
  str: string | null | undefined,
  len: number
): string {
  if (!str) return "";
  return str.length > len ? str.slice(0, len - 1) + "…" : str;
}

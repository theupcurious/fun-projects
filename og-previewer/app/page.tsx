"use client";

import { useCallback, useState, type ComponentType } from "react";
import type { OgMeta, OgResponse } from "@/lib/types";
import { UrlInput } from "@/components/url-input";
import { PreviewGrid } from "@/components/preview-grid";
import { DiagnosticsPanel } from "@/components/diagnostics";
import { MetaTags } from "@/components/meta-tags";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { PreviewDisclaimer } from "@/components/preview-disclaimer";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileCode2,
  Gauge,
  Image as ImageIcon,
  Link2,
  Minus,
  MonitorSmartphone,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  XCircle,
} from "lucide-react";

type State =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "success"; data: OgResponse }
  | { phase: "error"; message: string };

const EXAMPLE_URLS = [
  "https://vercel.com/blog",
  "https://github.com/vercel/next.js",
  "https://tailwindcss.com",
];

const SURFACES = ["X (Twitter)", "WhatsApp", "Slack"];

function formatScanTarget(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${host}${path}`;
  } catch {
    return url;
  }
}

function getReadiness(data: OgResponse) {
  const errors = data.diagnostics.filter((d) => d.status === "error").length;
  const warnings = data.diagnostics.filter((d) => d.status === "warn").length;
  const passes = data.diagnostics.filter((d) => d.status === "pass").length;
  const baseScore = Math.round(
    (passes / Math.max(data.diagnostics.length, 1)) * 100
  );
  const score = Math.max(
    0,
    Math.min(100, baseScore - errors * 18 - warnings * 4)
  );
  const hasImage = Boolean(
    data.image?.url ?? data.meta.ogImage ?? data.meta.twitterImage
  );
  const label =
    errors > 0 ? "Needs fixes" : warnings > 0 ? "Review" : "Ready";
  const tone: "error" | "warn" | "pass" =
    errors > 0 ? "error" : warnings > 0 ? "warn" : "pass";

  return { errors, warnings, passes, score, hasImage, label, tone };
}

function escapeHtmlAttr(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function buildMetaHtmlSnippet(meta: OgMeta): string {
  const lines: string[] = [];

  if (meta.title) {
    lines.push(`<title>${escapeHtmlAttr(meta.title)}</title>`);
  }
  if (meta.description) {
    lines.push(
      `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`
    );
  }
  if (meta.canonical) {
    lines.push(
      `<link rel="canonical" href="${escapeHtmlAttr(meta.canonical)}" />`
    );
  }

  const ogTags: Array<[string, string | null]> = [
    ["og:title", meta.ogTitle],
    ["og:description", meta.ogDescription],
    ["og:image", meta.ogImage],
    ["og:url", meta.ogUrl],
    ["og:type", meta.ogType],
    ["og:site_name", meta.ogSiteName],
  ];
  for (const [property, content] of ogTags) {
    if (content) {
      lines.push(
        `<meta property="${property}" content="${escapeHtmlAttr(content)}" />`
      );
    }
  }

  const twitterTags: Array<[string, string | null]> = [
    ["twitter:card", meta.twitterCard],
    ["twitter:title", meta.twitterTitle],
    ["twitter:description", meta.twitterDescription],
    ["twitter:image", meta.twitterImage],
    ["twitter:site", meta.twitterSite],
  ];
  for (const [name, content] of twitterTags) {
    if (content) {
      lines.push(
        `<meta name="${name}" content="${escapeHtmlAttr(content)}" />`
      );
    }
  }

  return lines.join("\n");
}

export default function Home() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [inputUrl, setInputUrl] = useState("");

  const handleSubmit = useCallback(async (url: string) => {
    setState({ phase: "loading" });
    try {
      const res = await fetch("/api/og", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const json = await res.json();

      if (!res.ok) {
        setState({
          phase: "error",
          message: json.error ?? "Something went wrong.",
        });
        return;
      }

      setState({ phase: "success", data: json as OgResponse });
    } catch {
      setState({
        phase: "error",
        message: "Network error. Please check your connection and try again.",
      });
    }
  }, []);

  const handleSampleClick = useCallback(
    (url: string) => {
      setInputUrl(url);
      void handleSubmit(url);
    },
    [handleSubmit]
  );

  const activeUrl =
    state.phase === "success" ? state.data.url : inputUrl.trim();

  return (
    <div className="min-h-screen bg-[#101216] text-zinc-100">
      <header className="border-b border-white/10 bg-[#101216]/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-md border border-white/12 bg-white/[0.04]">
              <Link2 className="h-4 w-4 text-sky-200" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">OG Previewer</p>
              <p className="hidden text-[11px] text-zinc-400 sm:block">
                Link QA cockpit
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-zinc-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live fetcher
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-4 sm:px-6">
        <section className="rounded-lg border border-white/10 bg-[#181b21] p-3 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScanSearch className="h-4 w-4 text-sky-200" />
              <h1 className="text-sm font-semibold">Check a share link</h1>
            </div>
            <p className="text-xs text-zinc-400">
              X, WhatsApp &amp; Slack · 9 heuristic checks
            </p>
          </div>
          <UrlInput
            value={inputUrl}
            onChange={setInputUrl}
            onSubmit={handleSubmit}
            isLoading={state.phase === "loading"}
          />
        </section>

        <section className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 rounded-lg border border-white/10 bg-white p-3 text-zinc-950 shadow-sm sm:p-4">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Preview bench
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-normal sm:text-2xl">
                  See the actual card before it ships.
                </h2>
              </div>
              <StateBadge state={state.phase} />
            </div>

            {state.phase === "idle" && <IdlePreviewBench />}
            {state.phase === "loading" && <LoadingSkeleton />}
            {state.phase === "error" && <ErrorPanel message={state.message} />}
            {state.phase === "success" && <SuccessPreview data={state.data} />}
          </div>

          <aside className="grid gap-4 lg:sticky lg:top-4">
            {state.phase === "success" ? (
              <LiveInspector
                data={state.data}
                onRescan={() => void handleSubmit(state.data.url)}
              />
            ) : (
              <IdleInspector />
            )}

            <section className="rounded-lg border border-white/10 bg-[#f2efe7] p-4 text-zinc-950">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                Fast samples
              </p>
              <div className="mt-3 space-y-2">
                {EXAMPLE_URLS.map((url) => {
                  const isActive = activeUrl === url;
                  return (
                    <button
                      type="button"
                      key={url}
                      onClick={() => handleSampleClick(url)}
                      disabled={state.phase === "loading"}
                      className={`group flex w-full items-center justify-between rounded-md border bg-white px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 disabled:opacity-60 ${
                        isActive
                          ? "border-zinc-900 text-zinc-950 font-medium"
                          : "border-zinc-300 text-zinc-700 hover:border-zinc-900 hover:text-zinc-950"
                      }`}
                    >
                      <span className="truncate">
                        {url.replace("https://", "")}
                      </span>
                      <ArrowUpRight
                        className={`h-4 w-4 flex-shrink-0 transition-colors ${
                          isActive
                            ? "text-zinc-950"
                            : "text-zinc-400 group-hover:text-zinc-950"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>
        </section>
      </main>
    </div>
  );
}

function StateBadge({ state }: { state: State["phase"] }) {
  const config = {
    idle: {
      label: "Waiting",
      dotClass: "bg-zinc-400",
      badgeClass: "border-zinc-200 bg-zinc-50 text-zinc-600",
    },
    loading: {
      label: "Fetching",
      dotClass: "bg-sky-500 animate-pulse",
      badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    },
    success: {
      label: "Scanned",
      dotClass: "bg-emerald-500",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
    error: {
      label: "Blocked",
      dotClass: "bg-red-500",
      badgeClass: "border-red-200 bg-red-50 text-red-700",
    },
  }[state];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${config.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dotClass}`} />
      {config.label}
    </span>
  );
}

function IdlePreviewBench() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {SURFACES.map((surface, index) => (
          <div
            key={surface}
            className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                {surface}
              </span>
              <span className="h-2 w-2 rounded-full bg-zinc-300" />
            </div>
            <div
              className={`h-32 rounded-md border ${
                index === 0
                  ? "border-sky-200 bg-sky-50"
                  : index === 1
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
              }`}
            />
            <div className="mt-3 space-y-2">
              <div className="h-2.5 w-2/3 rounded-full bg-zinc-200" />
              <div className="h-2.5 w-full rounded-full bg-zinc-200" />
              <div className="h-2.5 w-4/5 rounded-full bg-zinc-200" />
            </div>
          </div>
        ))}
      </div>

      <p className="rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500">
        Paste any public URL above or pick a fast sample to inspect social
        cards, image health, and raw meta tags.
      </p>
    </div>
  );
}

function SuccessPreview({ data }: { data: OgResponse }) {
  const readiness = getReadiness(data);
  const target = formatScanTarget(data.url);

  const readinessClass = {
    pass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warn: "border-amber-200 bg-amber-50 text-amber-800",
    error: "border-red-200 bg-red-50 text-red-700",
  }[readiness.tone];

  const scoreTone =
    readiness.score >= 90
      ? "text-emerald-600"
      : readiness.score >= 70
        ? "text-amber-600"
        : "text-red-600";

  const warnIcon =
    readiness.errors > 0
      ? XCircle
      : readiness.warnings > 0
        ? AlertTriangle
        : CheckCircle2;

  const warnTone =
    readiness.errors > 0
      ? "text-red-600"
      : readiness.warnings > 0
        ? "text-amber-600"
        : "text-zinc-400";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
            Current scan
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="truncate text-xl font-semibold text-zinc-950">
              {target}
            </h3>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${readinessClass}`}
            >
              {readiness.label}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ResultMetric
            icon={Gauge}
            iconClass={scoreTone}
            label="Score"
            value={`${readiness.score}%`}
          />
          <ResultMetric
            icon={CheckCircle2}
            iconClass="text-emerald-600"
            label="Pass"
            value={String(readiness.passes)}
          />
          <ResultMetric
            icon={warnIcon}
            iconClass={warnTone}
            label={readiness.errors > 0 ? "Issues" : "Warn"}
            value={String(
              readiness.errors > 0
                ? readiness.errors + readiness.warnings
                : readiness.warnings
            )}
          />
          <ResultMetric
            icon={ImageIcon}
            iconClass={readiness.hasImage ? "text-emerald-600" : "text-red-500"}
            label="Image"
            value={readiness.hasImage ? "Yes" : "No"}
          />
        </div>
      </div>

      <PreviewDisclaimer />
      <PreviewGrid data={data} />
      <DiagnosticsPanel diagnostics={data.diagnostics} />
      <MetaTags meta={data.meta} />
    </div>
  );
}

function ResultMetric({
  icon: Icon,
  iconClass,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  iconClass: string;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-zinc-200 bg-white p-2">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
        <Icon className={`h-3 w-3 flex-shrink-0 ${iconClass}`} />
        {label}
      </div>
      <p className="mt-1 text-sm font-semibold text-zinc-950">{value}</p>
    </div>
  );
}

function IdleInspector() {
  const checks = [
    {
      icon: MonitorSmartphone,
      label: "Surfaces",
      value: "X, WhatsApp, Slack",
    },
    {
      icon: ImageIcon,
      label: "Image health",
      value: "Presence, dimensions, HTTPS",
    },
    {
      icon: FileCode2,
      label: "Metadata",
      value: "OG, Twitter, canonical",
    },
    {
      icon: ClipboardList,
      label: "Tag export",
      value: "Copy meta HTML or values",
    },
  ];

  return (
    <section className="rounded-lg border border-white/10 bg-[#181b21] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
        What gets checked
      </p>
      <ul className="mt-3 divide-y divide-white/[0.06]">
        {checks.map(({ icon: Icon, label, value }) => (
          <li key={label} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-sky-200" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-200">{label}</p>
              <p className="mt-0.5 text-xs text-zinc-400">{value}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LiveInspector({
  data,
  onRescan,
}: {
  data: OgResponse;
  onRescan: () => void;
}) {
  const [copiedHtml, setCopiedHtml] = useState(false);
  const imageUrl =
    data.image?.url ?? data.meta.ogImage ?? data.meta.twitterImage;
  const isHttpsImage = imageUrl ? imageUrl.startsWith("https://") : false;

  const coverage = [
    {
      label: "Open Graph",
      present: Boolean(data.meta.ogTitle || data.meta.ogDescription || data.meta.ogImage),
    },
    {
      label: "Twitter Card",
      present: Boolean(
        data.meta.twitterCard || data.meta.twitterTitle || data.meta.twitterImage
      ),
    },
    {
      label: "Canonical",
      present: Boolean(data.meta.canonical),
    },
    {
      label: "Favicon",
      present: Boolean(data.meta.favicon),
    },
  ];

  async function handleCopyMetaHtml() {
    const snippet = buildMetaHtmlSnippet(data.meta);
    if (!snippet) return;
    await navigator.clipboard.writeText(snippet);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 1800);
  }

  return (
    <section className="rounded-lg border border-white/10 bg-[#181b21] p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
          Inspector
        </p>
        <span className="text-[11px] text-zinc-400">Live scan</span>
      </div>

      <div className="rounded-md border border-white/10 bg-white/[0.04] p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
            <ImageIcon className="h-3.5 w-3.5 text-sky-200" />
            Image health
          </span>
          {imageUrl && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                isHttpsImage ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              {isHttpsImage ? "HTTPS" : "HTTP"}
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-300">
          {data.image
            ? `${data.image.width} × ${data.image.height} px · ${data.image.type.toUpperCase()}`
            : imageUrl
              ? "Image URL present (dimensions unavailable)"
              : "No share image detected"}
        </p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
          Tag coverage
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {coverage.map(({ label, present }) => (
            <div
              key={label}
              className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs"
            >
              {present ? (
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-400" />
              ) : (
                <Minus className="h-3.5 w-3.5 flex-shrink-0 text-zinc-500" />
              )}
              <span className={present ? "text-zinc-200" : "text-zinc-500"}>
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={handleCopyMetaHtml}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/30 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200/40"
        >
          {copiedHtml ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Copied meta HTML
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-sky-200" />
              Copy meta HTML
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onRescan}
            className="flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-scan
          </button>
          <a
            href={data.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            Open URL
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}

function ErrorPanel({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-4 text-red-950">
      <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
      <div>
        <p className="text-sm font-semibold">Unable to fetch this URL</p>
        <p className="mt-1 text-sm text-red-700">{message}</p>
      </div>
    </div>
  );
}

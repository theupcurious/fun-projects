"use client";

import type { Diagnostic, DiagnosticStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, XCircle, Info } from "lucide-react";

interface DiagnosticsProps {
  diagnostics: Diagnostic[];
}

const STATUS_CONFIG: Record<
  DiagnosticStatus,
  {
    icon: React.ReactNode;
    label: string;
    badgeClass: string;
    rowClass: string;
    priority: number;
  }
> = {
  error: {
    icon: <XCircle className="w-4 h-4 text-red-600 flex-shrink-0" />,
    label: "Error",
    badgeClass: "border-red-200 text-red-700 bg-red-50",
    rowClass: "bg-red-50/50",
    priority: 0,
  },
  warn: {
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />,
    label: "Warning",
    badgeClass: "border-amber-200 text-amber-800 bg-amber-50",
    rowClass: "bg-amber-50/50",
    priority: 1,
  },
  info: {
    icon: <Info className="w-4 h-4 text-sky-600 flex-shrink-0" />,
    label: "Info",
    badgeClass: "border-sky-200 text-sky-700 bg-sky-50",
    rowClass: "",
    priority: 2,
  },
  pass: {
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />,
    label: "Pass",
    badgeClass: "border-emerald-200 text-emerald-700 bg-emerald-50",
    rowClass: "",
    priority: 3,
  },
};

const RULE_LABELS: Record<string, string> = {
  share_image_present: "Share image present",
  title_present: "Title present",
  description_present: "Description present",
  image_size_estimate: "Image dimensions",
  title_length_estimate: "Title length",
  description_length_estimate: "Description length",
  twitter_card_type: "Twitter card type",
  image_url_secure: "Image URL security",
  favicon_present: "Favicon present",
};

export function DiagnosticsPanel({ diagnostics }: DiagnosticsProps) {
  const errors = diagnostics.filter((d) => d.status === "error");
  const warnings = diagnostics.filter((d) => d.status === "warn");
  const passes = diagnostics.filter((d) => d.status === "pass");

  const sortedDiagnostics = [...diagnostics].sort(
    (a, b) =>
      STATUS_CONFIG[a.status].priority - STATUS_CONFIG[b.status].priority
  );

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-zinc-50/80 border-b border-zinc-200">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">Diagnostics</h2>
          <span className="text-xs text-zinc-500">
            — heuristics, not authoritative rules
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          {errors.length > 0 && (
            <span className="text-xs font-medium text-red-600">
              {errors.length} error{errors.length > 1 ? "s" : ""}
            </span>
          )}
          {warnings.length > 0 && (
            <span className="text-xs font-medium text-amber-700">
              {warnings.length} warning{warnings.length > 1 ? "s" : ""}
            </span>
          )}
          {errors.length === 0 && warnings.length === 0 && (
            <span className="text-xs font-medium text-emerald-700">
              {passes.length} passed
            </span>
          )}
        </div>
      </div>

      <div className="divide-y divide-zinc-100">
        {sortedDiagnostics.map((d) => {
          const cfg = STATUS_CONFIG[d.status];
          return (
            <div
              key={d.rule}
              className={`flex items-start gap-3 px-4 py-2.5 ${cfg.rowClass}`}
            >
              <div className="mt-0.5">{cfg.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-zinc-900">
                    {RULE_LABELS[d.rule] ?? d.rule}
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-[10px] px-1.5 py-0 h-4 font-semibold ${cfg.badgeClass}`}
                  >
                    {cfg.label}
                  </Badge>
                </div>
                {d.message && (
                  <p className="text-xs text-zinc-600 mt-0.5 leading-snug">
                    {d.message}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

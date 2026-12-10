import { Info } from "lucide-react";

export function PreviewDisclaimer() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
      <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-zinc-400" />
      <span>
        Previews based on extracted metadata. Actual platform rendering may
        differ.
      </span>
    </div>
  );
}

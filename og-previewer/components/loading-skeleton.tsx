export function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-zinc-200/80" />
          <div className="h-6 w-48 rounded bg-zinc-200/80" />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 rounded-md border border-zinc-200 bg-white p-2"
            >
              <div className="h-2.5 w-10 rounded bg-zinc-200/80" />
              <div className="mt-2 h-4 w-8 rounded bg-zinc-200/80" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div className="h-3 w-20 rounded bg-zinc-200/80" />
              <div className="h-3 w-12 rounded bg-zinc-200/80" />
            </div>
            <div className="rounded-xl border border-zinc-200 overflow-hidden bg-white">
              <div className="aspect-[1.91/1] bg-zinc-200/70" />
              <div className="px-3 py-2.5 space-y-2">
                <div className="h-2.5 w-1/3 bg-zinc-200/80 rounded" />
                <div className="h-3.5 w-3/4 bg-zinc-200/80 rounded" />
                <div className="h-2.5 w-full bg-zinc-200/80 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-zinc-200 overflow-hidden bg-white">
        <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50/80 flex items-center justify-between">
          <div className="h-3.5 w-24 bg-zinc-200/80 rounded" />
          <div className="h-3 w-16 bg-zinc-200/80 rounded" />
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 px-4 py-2.5 border-b last:border-0 border-zinc-100"
          >
            <div className="w-4 h-4 rounded-full bg-zinc-200/80 flex-shrink-0" />
            <div className="h-3 w-40 bg-zinc-200/80 rounded" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-zinc-200 overflow-hidden bg-white">
        <div className="px-4 py-3 bg-zinc-50/80 flex items-center justify-between">
          <div className="h-3.5 w-20 bg-zinc-200/80 rounded" />
          <div className="w-4 h-4 bg-zinc-200/80 rounded" />
        </div>
      </div>
    </div>
  );
}

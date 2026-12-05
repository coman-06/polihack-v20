import { Skeleton } from "@/components/ui/skeleton";

// Shaped like the workshop: the title, the mechanic's panel, then the board's lifts.
export default function WorkshopLoading() {
  return (
    <main aria-busy="true" className="flex flex-1 flex-col gap-3 px-4 py-3 sm:px-5">
      <span role="status" className="sr-only">
        Loading the workshop board…
      </span>
      <div aria-hidden className="flex items-baseline gap-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-32" />
      </div>
      <Skeleton aria-hidden className="h-14 w-full rounded-xl" />
      <div aria-hidden className="flex flex-col overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <Skeleton className="h-5 w-64 max-w-[60%]" />
          <Skeleton className="h-8 w-40 rounded-lg" />
        </div>
        <div className="flex flex-col divide-y">
          {[0, 1, 2, 3].map((lift) => (
            <div key={lift} className="flex items-stretch gap-3 px-4 py-3">
              <div className="w-20 shrink-0 space-y-1.5 sm:w-28">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-3 w-20 max-w-full" />
              </div>
              <div className="flex min-w-0 flex-1 gap-2">
                {Array.from({ length: 3 - (lift % 2) }, (_, i) => (
                  <Skeleton key={i} className="h-14 flex-1 rounded-lg" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

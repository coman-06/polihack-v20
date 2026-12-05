import { Skeleton } from "@/components/ui/skeleton";

// Shaped like the activity log: the title, the filters, then the entries.
export default function ActivityLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12"
    >
      <span role="status" className="sr-only">
        Loading the activity log…
      </span>
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-5 w-full max-w-2xl" />
        <Skeleton className="h-5 w-1/2" />
      </div>
      <div aria-hidden className="flex flex-col overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between gap-4 border-b px-4 py-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3.5 w-24" />
        </div>
        <div className="flex gap-1.5 border-b px-4 py-2.5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
        <div className="flex flex-col divide-y">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-3 px-4 py-3">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

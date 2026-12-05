import { Skeleton } from "@/components/ui/skeleton";

// Shaped like My car: the greeting, then booking cards.
export default function MyCarLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-8 pb-12 sm:px-6 sm:pt-12"
    >
      <span role="status" className="sr-only">
        Loading your bookings…
      </span>
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-6 w-28" />
        {[0, 1].map((i) => (
          <div key={i} className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:justify-between">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-4 w-56 max-w-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-24 sm:ml-auto" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-40 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

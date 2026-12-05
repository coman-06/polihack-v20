import { Skeleton } from "@/components/ui/skeleton";

// Shaped like Account: the title, the profile card, then a section of rows.
export default function AccountLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12"
    >
      <span role="status" className="sr-only">
        Loading your account…
      </span>
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-5 w-72 max-w-full" />
      </div>
      <div aria-hidden className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex flex-1 items-start gap-3">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full max-w-md" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-lg sm:h-8 sm:w-20" />
      </div>
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <div className="flex flex-col divide-y rounded-xl border bg-card">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3.5">
              <Skeleton className="size-5 shrink-0 rounded" />
              <Skeleton className="h-5 w-44" />
              <Skeleton className="ml-auto h-6 w-24" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

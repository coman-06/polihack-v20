import { Skeleton } from "@/components/ui/skeleton";

// Shaped like the workshop: the title, the mechanic's panel, then the board's lifts.
// From 768 px the board opens with the chat sidebar (480 px, CopilotKit's default) on the right,
// so the skeleton keeps that column too: the board doesn't squeeze sideways when it arrives.
export default function WorkshopLoading() {
  return (
    <div aria-busy="true" className="flex flex-1">
      <main className="flex min-w-0 flex-1 flex-col gap-3 px-4 py-3 sm:px-5">
        <span role="status" className="sr-only">
          Loading the workshop board…
        </span>
        <div aria-hidden className="flex items-baseline gap-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton aria-hidden className="h-12 w-full rounded-xl" />
        <div aria-hidden className="flex flex-col overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <Skeleton className="h-5 w-64 max-w-[60%]" />
            <Skeleton className="h-8 w-40 max-w-[35%] rounded-lg" />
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
      <div aria-hidden className="hidden w-[480px] shrink-0 flex-col border-l bg-background md:flex">
        <div className="flex h-16 items-center justify-center border-b">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="flex flex-1 flex-col justify-end gap-2 px-12 pb-6">
          {[36, 48, 28].map((w) => (
            <Skeleton key={w} className="h-8 rounded-full" style={{ width: `${w * 0.25}rem` }} />
          ))}
          <Skeleton className="mt-4 h-16 w-full rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

// Shaped like the Assistant: the question, then the chat.
export default function AssistantLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 sm:pt-12"
    >
      <span role="status" className="sr-only">
        Loading the assistant…
      </span>
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-5 w-full max-w-[56ch]" />
        <Skeleton className="h-5 w-2/3" />
      </div>
      <div aria-hidden className="flex min-h-[32rem] flex-1 flex-col justify-end gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap gap-2">
          {[40, 32, 36, 44].map((w) => (
            <Skeleton key={w} className="h-8 rounded-full" style={{ width: `${w * 0.25}rem` }} />
          ))}
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </main>
  );
}

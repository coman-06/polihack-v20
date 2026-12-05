import { CalendarX2, LogIn, RotateCw, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Where a signed-out board sends staff: sign in, then back to the board. */
export const SIGN_IN_HREF = "/sign-in?next=/workshop";

export function BoardSkeleton() {
  return (
    // Shown on the first load (and when the view switches), never on a poll: said once.
    <div role="status" className="rounded-xl border bg-card p-4" aria-busy="true">
      <span className="sr-only">Loading the board…</span>
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className="mb-2 ml-24 flex justify-between sm:ml-32">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-3 w-9" />
        ))}
      </div>
      <div className="space-y-2">
        {[
          ["8%", "30%", "24%"],
          ["0%", "18%", "40%"],
          ["20%", "30%", "20%"],
          ["0%", "15%", "28%"],
        ].map((row, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="w-20 shrink-0 space-y-1.5 sm:w-29">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-3 w-full max-w-24" />
            </div>
            <div className="flex h-20 flex-1 gap-1 rounded-lg bg-muted/40 p-1.5">
              {row.map((w, j) => (
                <Skeleton key={j} className="h-full" style={{ width: w, marginLeft: j === 0 ? w : undefined }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BoardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      <TriangleAlert className="size-8 text-destructive" aria-hidden />
      <div>
        <p className="font-medium">The board couldn&apos;t load</p>
        {/* `message` is already a friendly sentence (see failures.ts), never the server's raw text. */}
        <p className="mt-1 text-sm text-muted-foreground">{message} Try again in a moment.</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw data-icon="inline-start" />
        Try again
      </Button>
    </div>
  );
}

/** GET /api/board answered 401: the staff session ended (the board is staff only). */
export function BoardSignedOut() {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      <LogIn className="size-8 text-muted-foreground" aria-hidden />
      <div>
        <p className="font-medium">You&apos;ve been signed out</p>
        <p className="mt-1 text-sm text-muted-foreground">The board is for workshop staff. Sign in again to see today&apos;s plan.</p>
      </div>
      <a href={SIGN_IN_HREF} className={buttonVariants({ variant: "outline", size: "sm" })}>
        Sign in
      </a>
    </div>
  );
}

export function BoardEmpty({ day }: { day: string }) {
  return (
    // Compact, so the empty day still fits the 720 px demo screen with every lift below it.
    <div className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-3">
      <CalendarX2 className="size-6 shrink-0 text-muted-foreground" aria-hidden />
      <div>
        <p className="font-medium">No jobs this day</p>
        <p className="text-sm text-muted-foreground">
          Nothing is booked for {day} yet. New bookings from the website will appear here as they come in.
        </p>
      </div>
    </div>
  );
}

/**
 * Another day (from the day switcher, or the assistant) couldn't load. The toolbar stays above
 * it, so the switcher is still there; this offers a retry and the way back to today.
 */
export function BoardDayError({
  day,
  message,
  signedOut,
  onRetry,
  onToday,
}: {
  day: string;
  /** Already a friendly sentence (see failures.ts). */
  message: string;
  signedOut: boolean;
  onRetry: () => void;
  /** Null when the failed day is today. */
  onToday: (() => void) | null;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {signedOut ? (
        <LogIn className="size-8 text-muted-foreground" aria-hidden />
      ) : (
        <TriangleAlert className="size-8 text-destructive" aria-hidden />
      )}
      <div>
        <p className="font-medium">{signedOut ? "You've been signed out" : `${day} couldn't load`}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {signedOut ? "Sign in again to see the board." : `${message} Try again in a moment.`}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {signedOut ? (
          <a href={SIGN_IN_HREF} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Sign in
          </a>
        ) : (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw data-icon="inline-start" />
            Try again
          </Button>
        )}
        {onToday && (
          <Button variant="ghost" size="sm" onClick={onToday}>
            Back to today
          </Button>
        )}
      </div>
    </div>
  );
}

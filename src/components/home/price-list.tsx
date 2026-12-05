import { formatDuration, formatPrice, job } from "./catalog";

const COMMON = ["CAT-OIL", "CAT-TYRE-SWAP", "CAT-BATTERY", "CAT-AC-RECHARGE", "CAT-ALIGN", "CAT-ITP"].map(job);
const DIAGNOSTIC = job("CAT-DIAG");

// Common jobs as tiles that fill the section's width (a compact list on a phone), then the
// diagnostic appointment for problems that aren't on the list.
export function PriceList() {
  return (
    <div className="flex flex-col gap-4">
      <ul
        role="list"
        aria-label="Common jobs with their duration and price range"
        className="divide-y border-y sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:border-y-0 lg:grid-cols-3"
      >
        {COMMON.map((j) => (
          <li
            key={j.id}
            className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-0.5 py-3 sm:grid-rows-[1fr_auto] sm:gap-y-8 sm:rounded-2xl sm:border sm:bg-card sm:p-5 sm:shadow-xs"
          >
            <p className="font-medium text-pretty sm:col-span-2 sm:text-lg">{j.name}</p>
            <p className="row-start-2 text-sm text-muted-foreground tabular-nums">
              <span className="sr-only">Takes about </span>
              {formatDuration(j)}
            </p>
            <p className="col-start-2 row-span-2 row-start-1 self-center text-right font-semibold whitespace-nowrap tabular-nums sm:row-span-1 sm:row-start-2 sm:self-baseline sm:text-xl sm:tracking-tight">
              <span className="sr-only">Price </span>
              {formatPrice(j)}
            </p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 rounded-2xl border border-brand-accent/20 bg-brand-tint px-4 py-3.5 sm:px-5 sm:py-4">
        <p className="text-sm text-pretty sm:text-base">
          <span className="font-medium">Not sure what&apos;s wrong?</span>{" "}
          <span className="text-foreground/75">
            Book a diagnostic appointment ({formatDuration(DIAGNOSTIC)}) and a mechanic finds out.
          </span>
        </p>
        <p className="font-semibold whitespace-nowrap tabular-nums sm:text-xl sm:tracking-tight">{formatPrice(DIAGNOSTIC)}</p>
      </div>
    </div>
  );
}

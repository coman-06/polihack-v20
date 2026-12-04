import { formatDuration, formatPrice, job } from "./catalog";

const COMMON = ["CAT-OIL", "CAT-TYRE-SWAP", "CAT-BATTERY", "CAT-AC-RECHARGE", "CAT-ALIGN", "CAT-ITP"].map(job);
const DIAGNOSTIC = job("CAT-DIAG");

export function PriceList() {
  return (
    <div className="flex flex-col">
      <table className="w-full text-sm sm:text-base">
        <caption className="sr-only">Common jobs with their duration and price range</caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground sm:text-sm">
            <th scope="col" className="pb-2 font-normal">Job</th>
            <th scope="col" className="pb-2 pl-4 text-right font-normal">Takes about</th>
            <th scope="col" className="pb-2 pl-4 text-right font-normal">Price</th>
          </tr>
        </thead>
        <tbody>
          {COMMON.map((j) => (
            <tr key={j.id} className="border-b">
              <th scope="row" className="py-3 pr-2 text-left font-medium">{j.name}</th>
              <td className="py-3 pl-4 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                {formatDuration(j)}
              </td>
              <td className="py-3 pl-4 text-right font-medium whitespace-nowrap tabular-nums">
                {formatPrice(j)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 grid grid-cols-[1fr_auto] items-baseline gap-x-6 rounded-xl border border-amber-600/25 bg-amber-50/60 px-4 py-3 dark:border-amber-400/20 dark:bg-amber-400/5">
        <p className="text-sm text-pretty sm:text-base">
          <span className="font-medium">Not sure what&apos;s wrong?</span>{" "}
          <span className="text-muted-foreground">
            Book a diagnostic appointment ({formatDuration(DIAGNOSTIC)}) and a mechanic finds out.
          </span>
        </p>
        <p className="font-medium tabular-nums">{formatPrice(DIAGNOSTIC)}</p>
      </div>
    </div>
  );
}

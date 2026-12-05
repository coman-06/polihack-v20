"use client";

import { ToolCallStatus, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { CircleAlert, CircleCheck, CircleX, Clock, Eye, Gauge, Info, OctagonAlert, Package, TriangleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// The workshop agent's read_tester tool, drawn as a card in the staff chat: the fault codes
// from the diagnostic tester (OBD-II scanner) in plain words, then what is likely to fail,
// grouped Now / Soon / Watch, each with the readings it rests on. Predictions, not a diagnosis:
// the mechanic checks before replacing anything.
// Explicit colours: inside the chat sidebar CopilotKit redefines --destructive.

const AGENT = "workshop";

type Risk = "now" | "soon" | "watch";

interface TesterResult {
  jobId: string | null;
  vehicle: string | null;
  source: "demo tester" | "pasted";
  readAt: string;
  mileageKm: number | null;
  codes: { code: string; description: string; status: string }[];
  keyReadings: { key: string; label: string; value: string; unit: string }[];
  findings: { part: string; risk: Risk; horizon: string; why: string; basedOn: string[] }[];
  partsInStock: { partId: string; name: string; stock: number; priceRon: number }[];
}

/** The tool's result, or the server's own error sentence, or null when it can't be read. */
function parse(result: string | undefined): TesterResult | { error: string } | null {
  if (!result) return null;
  try {
    const r = JSON.parse(result);
    if (r && typeof r.error === "string") return { error: r.error };
    if (!r || !Array.isArray(r.codes) || !Array.isArray(r.findings) || !Array.isArray(r.keyReadings)) return null;
    return { ...r, partsInStock: Array.isArray(r.partsInStock) ? r.partsInStock : [] } as TesterResult;
  } catch {
    return null;
  }
}

const num = (n: number) => new Intl.NumberFormat("en-GB").format(n);

/** "14:05", in the workshop's time zone. */
const clock = (iso: string) =>
  Number.isNaN(Date.parse(iso))
    ? null
    : new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(iso));

/** Shorter car names for the header: "Volkswagen" takes a third of a phone-width card. */
const shortCar = (v: string) => v.replace(/^Volkswagen\b/, "VW").replace(/^Mercedes-Benz\b/, "Mercedes");

/** Fault code status, in words. Confirmed and permanent codes light the warning lamp. */
const CODE_STATUS: Record<string, { label: string; tone: string }> = {
  confirmed: { label: "Confirmed", tone: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300" },
  permanent: { label: "Permanent", tone: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300" },
  pending: { label: "Pending", tone: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200" },
  history: { label: "History", tone: "bg-muted text-foreground/75" },
  unknown: { label: "Status unknown", tone: "bg-muted text-foreground/75" },
};

/** Now / Soon / Watch: a word and an icon for each, not colour alone. */
const RISK: Record<Risk, { title: string; icon: typeof Clock; tone: string; dot: string }> = {
  now: {
    title: "Now",
    icon: OctagonAlert,
    tone: "text-red-800 dark:text-red-300",
    dot: "bg-red-50 border-red-600/25 dark:bg-red-950/40",
  },
  soon: {
    title: "Soon",
    icon: Clock,
    tone: "text-amber-900 dark:text-amber-200",
    dot: "bg-amber-50 border-amber-600/25 dark:bg-amber-950/40",
  },
  watch: {
    title: "Watch",
    icon: Eye,
    tone: "text-sky-900 dark:text-sky-200",
    dot: "bg-sky-50 border-sky-600/20 dark:bg-sky-950/40",
  },
};
const RISKS: Risk[] = ["now", "soon", "watch"];

function Shell({ children, busy, title, sub }: { children: React.ReactNode; busy?: boolean; title: React.ReactNode; sub?: string }) {
  return (
    <section
      aria-busy={busy || undefined}
      // Named after its title ("Tester · J-110 · VW Golf 2019 · …"), so several cards in one chat differ.
      aria-label={typeof title === "string" ? title : "Tester"}
      className="my-1.5 w-full max-w-md overflow-hidden rounded-lg border bg-card text-sm text-card-foreground shadow-xs"
    >
      <header className="flex items-start gap-2 border-b bg-muted/40 px-3 py-2">
        <Gauge className="mt-0.5 size-4 shrink-0 text-foreground/70" aria-hidden />
        <div className="min-w-0">
          <p className="leading-snug font-semibold text-pretty">{title}</p>
          {sub && <p className="text-xs text-foreground/70">{sub}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Package; children: React.ReactNode }) {
  return (
    <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground/70 uppercase">
      <Icon className="size-3.5" aria-hidden />
      {children}
    </h3>
  );
}

function Reading({ busy, jobId }: { busy?: boolean; jobId?: string }) {
  return (
    <Shell busy={busy} title={jobId ? `Tester · ${jobId}` : "Tester"}>
      <div className="space-y-2 px-3 py-2.5">
        <p role="status" className="flex items-center gap-2 text-foreground/75">
          <Gauge className="size-4 shrink-0 animate-pulse motion-reduce:animate-none" aria-hidden />
          Reading the tester…
        </p>
        <Skeleton className="h-3.5 w-2/3" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-3/4" />
      </div>
    </Shell>
  );
}

/** A "Based on" chip: the reading's name and value ("Cranking voltage (minimum) 9.4 V"), or the fault code. */
function BasedOn({ keys, r }: { keys: string[]; r: TesterResult }) {
  const readings = new Map(r.keyReadings.map((k) => [k.key, k]));
  const codes = new Map(r.codes.map((c) => [c.code, c]));
  return (
    <p className="mt-1 flex flex-wrap items-center gap-1">
      <span className="text-xs text-foreground/70">Based on</span>
      {keys.map((k) => {
        const reading = readings.get(k);
        const code = codes.get(k);
        return (
          <span
            key={k}
            title={code ? `${code.code}: ${code.description}` : undefined}
            className="inline-flex max-w-full items-baseline gap-1 rounded-md border bg-background px-1.5 py-px text-xs"
          >
            {reading ? (
              <>
                <span className="truncate text-foreground/80">{reading.label}</span>
                <span className="font-medium whitespace-nowrap tabular-nums">
                  {reading.value}
                  {reading.unit ? ` ${reading.unit}` : ""}
                </span>
              </>
            ) : (
              <span className="font-mono font-medium">{code?.code ?? k}</span>
            )}
          </span>
        );
      })}
    </p>
  );
}

function Findings({ r }: { r: TesterResult }) {
  if (!r.findings.length) {
    return (
      <p className="flex items-start gap-1.5 text-foreground/70">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {r.codes.length
          ? "No predictions from these readings. The fault codes above are still worth a look."
          : "No predictions from these readings."}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {RISKS.map((risk) => {
        const items = r.findings.filter((f) => f.risk === risk);
        if (!items.length) return null;
        const m = RISK[risk];
        const Icon = m.icon;
        return (
          <div key={risk} className={cn("rounded-md border px-2.5 py-2", m.dot)}>
            <h4 className={cn("flex items-center gap-1.5 font-semibold", m.tone)}>
              <Icon className="size-4 shrink-0" aria-hidden />
              {m.title}
            </h4>
            <ul className="mt-1 space-y-2">
              {items.map((f, i) => (
                <li key={`${i}-${f.part}`}>
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">{f.part}</span>
                    <span className="text-xs text-foreground/75">{f.horizon}</span>
                  </p>
                  <p className="text-pretty text-foreground/80">{f.why}</p>
                  {f.basedOn.length > 0 && <BasedOn keys={f.basedOn} r={r} />}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function TesterCard({ r }: { r: TesterResult }) {
  const title = [
    "Tester",
    r.jobId,
    r.vehicle ? shortCar(r.vehicle) : null,
    r.mileageKm != null ? `${num(r.mileageKm)} km` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const at = clock(r.readAt);
  const sub = `${r.source === "pasted" ? "Pasted report" : "Demo tester data"}${at ? `, read at ${at}` : ""}`;
  return (
    <Shell title={title} sub={sub}>
      <div className="space-y-3 px-3 py-2.5">
        <div>
          <SectionTitle icon={TriangleAlert}>Fault codes</SectionTitle>
          {r.codes.length ? (
            <ul className="divide-y">
              {r.codes.map((c) => {
                const s = CODE_STATUS[c.status] ?? CODE_STATUS.unknown;
                return (
                  <li key={c.code} className="flex items-start gap-2 py-1.5">
                    <span className="w-12 shrink-0 pt-px font-mono text-xs font-semibold">{c.code}</span>
                    <span className="min-w-0 flex-1 text-pretty">{c.description}</span>
                    <span className={cn("shrink-0 rounded-full px-2 py-px text-xs font-medium", s.tone)}>{s.label}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-foreground/70">
              <CircleCheck className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
              No fault codes stored.
            </p>
          )}
        </div>

        <div>
          <SectionTitle icon={Eye}>What to watch</SectionTitle>
          <Findings r={r} />
        </div>

        {r.partsInStock.length > 0 && (
          <div>
            <SectionTitle icon={Package}>Parts in stock</SectionTitle>
            <ul className="divide-y">
              {r.partsInStock.map((p) => {
                const out = p.stock <= 0;
                return (
                  <li key={p.partId} className="flex items-center gap-2 py-1.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate" title={p.name}>
                        {p.name}
                      </span>
                      <span className="text-xs text-foreground/70 tabular-nums">
                        {p.partId} · {num(p.priceRon)} RON
                      </span>
                    </span>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px text-xs font-semibold",
                        out
                          ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
                          : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
                      )}
                    >
                      {out ? <CircleX className="size-3.5" aria-hidden /> : <CircleCheck className="size-3.5" aria-hidden />}
                      {out ? "Out of stock" : `${p.stock} in stock`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      <footer className="flex items-start gap-1.5 border-t px-3 py-1.5 text-xs text-foreground/70">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        <p>Predictions from the tester&apos;s readings. Check before replacing anything.</p>
      </footer>
    </Shell>
  );
}

/** Renders the workshop agent's read_tester tool as a tester card: fault codes, then Now / Soon / Watch. */
export function useTesterCard() {
  useRenderTool({
    name: "read_tester",
    agentId: AGENT,
    parameters: z.object({ jobId: z.string().optional(), report: z.string().optional() }),
    render: ({ status, parameters, result }) => {
      const jobId = parameters?.jobId;
      if (status !== ToolCallStatus.Complete) return <Reading busy jobId={jobId} />;
      const r = parse(result);
      if (!r || "error" in r) {
        return (
          <Shell title={jobId ? `Tester · ${jobId}` : "Tester"}>
            <p role="alert" className="flex items-start gap-2 px-3 py-2.5 text-red-700 dark:text-red-400">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {/* The server's errors are whole sentences ("No job J-999.", "That doesn't look like
                  a tester report: …"), so they're shown as they are. */}
              <span>{r ? `${r.error.replace(/[.\s]+$/, "")}.` : "Couldn't read the tester's result. Ask again in a moment."}</span>
            </p>
          </Shell>
        );
      }
      return <TesterCard r={r} />;
    },
  });
}

import type { ReactNode } from "react";
import { FileCode2 } from "lucide-react";

/** One numbered section of the How it works page, ending with the files that back it up. */
export function Section({
  id,
  number,
  title,
  lead,
  files,
  children,
}: {
  id: string;
  number: number;
  title: string;
  lead?: ReactNode;
  files: string[];
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-20 flex-col gap-5 border-t pt-10 sm:pt-12"
    >
      <header className="flex flex-col gap-2">
        <p className="font-mono text-xs text-muted-foreground tabular-nums">
          {String(number).padStart(2, "0")}
        </p>
        <h2
          id={`${id}-title`}
          className="text-xl font-semibold tracking-tight text-balance sm:text-2xl"
        >
          {title}
        </h2>
        {lead && <p className="max-w-2xl text-pretty text-muted-foreground">{lead}</p>}
      </header>

      {children}

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
        <FileCode2 aria-hidden className="size-3.5 shrink-0" />
        <span>Where in the code:</span>
        {files.map((f) => (
          <code
            key={f}
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.7rem] break-all text-foreground"
          >
            {f}
          </code>
        ))}
      </p>
    </section>
  );
}

/** A tool or reference name, set in mono. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">
      {children}
    </code>
  );
}

"use client";

import { createCatalog, DynamicStringSchema } from "@copilotkit/a2ui-renderer";
import { Clock, TriangleAlert, Wrench } from "lucide-react";
import { z } from "zod";

// The A2UI catalog: the only components the agent may draw. It composes them
// with A2UI's basic components (Column, Row, Text, Button...). A Button's action
// goes back to the agent as the user's choice.

const definitions = {
  JobCard: {
    description:
      "One workshop job, as a compact card. Use it to show a job the plan affects, for example the job that cannot be placed. Pass references only: job id, vehicle make/model/year, work, current time and lift. Never a customer's name.",
    props: z.object({
      jobId: DynamicStringSchema,
      vehicle: DynamicStringSchema,
      work: DynamicStringSchema,
      when: DynamicStringSchema.describe("Current slot, e.g. '11:00-14:00 on L2'"),
      note: DynamicStringSchema.optional().describe("Why it matters, one short line"),
    }),
  },
};

const str = (v: unknown) => (v == null ? "" : String(v));

export const workshopCatalog = createCatalog(
  definitions,
  {
    JobCard: ({ props }) => (
      <div role="group" aria-label={`Job ${str(props.jobId)}`} className="overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-xs">
        <div className="space-y-1 px-3.5 py-3">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-base leading-tight font-semibold">{str(props.vehicle)}</span>
            <span className="rounded bg-muted px-1.5 py-px font-mono text-xs text-foreground/70">{str(props.jobId)}</span>
          </p>
          <p className="flex items-start gap-1.5 text-foreground/75">
            <Wrench className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="text-pretty">{str(props.work)}</span>
          </p>
          <p className="flex items-center gap-1.5 font-medium tabular-nums">
            <Clock className="size-3.5 shrink-0 text-foreground/70" aria-hidden />
            {str(props.when)}
          </p>
        </div>
        {props.note ? (
          <p className="flex items-start gap-1.5 border-t border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-sm font-medium text-amber-900 dark:text-amber-200">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="text-pretty">{str(props.note)}</span>
          </p>
        ) : null}
      </div>
    ),
  },
  { catalogId: "polihack-v20/workshop@1", includeBasicCatalog: true },
);

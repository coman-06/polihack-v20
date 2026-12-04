"use client";

import { createCatalog, DynamicStringSchema } from "@copilotkit/a2ui-renderer";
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
      <div className="rounded-lg border bg-background p-3 text-sm">
        <p className="font-medium">
          {str(props.jobId)} · {str(props.vehicle)}
        </p>
        <p className="text-muted-foreground">{str(props.work)}</p>
        <p className="text-xs text-muted-foreground">{str(props.when)}</p>
        {props.note ? <p className="mt-1 text-xs">{str(props.note)}</p> : null}
      </div>
    ),
  },
  { catalogId: "polihack-v20/workshop@1", includeBasicCatalog: true },
);

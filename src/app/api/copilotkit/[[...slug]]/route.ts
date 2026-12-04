import {
  CopilotRuntime,
  createCopilotRuntimeHandler,
  InMemoryAgentRunner,
} from "@copilotkit/runtime/v2";
import { createWorkshopAgent } from "@/lib/agent";

// Agent runs stream for a while; Vercel Hobby allows up to 300 seconds.
export const maxDuration = 300;

const runtime = new CopilotRuntime({
  agents: { default: createWorkshopAgent() },
  runner: new InMemoryAgentRunner(),
});

const handler = createCopilotRuntimeHandler({
  runtime,
  basePath: "/api/copilotkit",
});

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;

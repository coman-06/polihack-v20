import {
  BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
  InMemoryAgentRunner,
} from "@copilotkit/runtime/v2";
import { agentModel } from "@/lib/ai";

// Agent runs stream for a while; Vercel Hobby allows up to 300 seconds.
export const maxDuration = 300;

const agent = new BuiltInAgent({
  model: agentModel(),
  maxSteps: 12,
  prompt:
    "You are the service desk agent of an auto repair workshop in Cluj-Napoca. " +
    "You help the service advisor plan the workshop's day. Be brief and concrete.",
});

const runtime = new CopilotRuntime({
  agents: { default: agent },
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

import {
  type BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
  InMemoryAgentRunner,
} from "@copilotkit/runtime/v2";
import { createWorkshopAgent } from "@/lib/agent";
import { createFrontDeskAgent, createGuestAgent } from "@/lib/frontdesk";
import { isStaff, userFromRequest } from "@/lib/session";

// Agent runs stream for a while; Vercel Hobby allows up to 300 seconds.
export const maxDuration = 300;

// Agents are built per request from the signed session, so each agent's tools
// are bound to who is asking: staff get the workshop agent, a customer gets the
// front desk bound to their own customer id, a visitor gets a sign-in prompt.
const runtime = new CopilotRuntime({
  agents: ({ request }): Record<string, BuiltInAgent> => {
    const user = userFromRequest(request);
    if (isStaff(user)) return { workshop: createWorkshopAgent(user) };
    if (user?.role === "customer" && user.customerId) return { frontdesk: createFrontDeskAgent(user.customerId) };
    return { frontdesk: createGuestAgent() };
  },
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

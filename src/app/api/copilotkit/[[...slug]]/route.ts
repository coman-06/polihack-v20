import {
  type BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
  InMemoryAgentRunner,
} from "@copilotkit/runtime/v2";
import { createWorkshopAgent } from "@/lib/agent";
import { clarifyingQuestionsAsked, createFrontDeskAgent, createGuestAgent } from "@/lib/frontdesk";
import { createScriptedWorkshopAgent, scriptedFallbackOn } from "@/lib/scripted-agent";
import { isStaff, userFromRequest } from "@/lib/session";
import { deliverWhatsAppAfter } from "@/lib/whatsapp";

// Agent runs stream for a while; Vercel Hobby allows up to 300 seconds.
export const maxDuration = 300;

// Agents are built per request from the signed session, so each agent's tools
// are bound to who is asking: staff get the workshop agent, a customer gets the
// front desk bound to their own customer id, a visitor gets a sign-in prompt.
// When the lead mechanic switches on the scripted fallback (no AI model), staff
// get the scripted workshop agent instead: the same server functions and the same checks.
const runtime = new CopilotRuntime({
  agents: ({ request }): Record<string, BuiltInAgent> => {
    const user = userFromRequest(request);
    if (isStaff(user)) return { workshop: scriptedFallbackOn(request) ? createScriptedWorkshopAgent() : createWorkshopAgent(user) };
    if (user?.role === "customer" && user.customerId)
      return { frontdesk: createFrontDeskAgent(user.customerId, Number(request.headers.get(QUESTIONS_HEADER)) || 0) };
    return { frontdesk: createGuestAgent() };
  },
  runner: new InMemoryAgentRunner(),
});

const handler = createCopilotRuntimeHandler({
  runtime,
  basePath: "/api/copilotkit",
});

// Light protection for a public endpoint that spends model tokens: a per-IP
// limit on agent runs and a cap on message length. It lives in memory per
// function instance, so it stops a script or a stuck client during the
// event; it is not a firewall.
const WINDOW_MS = 60_000;
const MAX_RUNS_PER_WINDOW = 30;
const MAX_MESSAGE_CHARS = 2_000;
const runsByIp = new Map<string, number[]>();

function clientIp(request: Request) {
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

type IncomingMessage = { role?: string; content?: unknown; toolCalls?: unknown };

// The front desk's clarifying questions so far, counted from the conversation
// the browser sends. Set only here, on every run, so a client can't choose it.
const QUESTIONS_HEADER = "x-frontdesk-questions";

function messageLength(m: IncomingMessage): number {
  if (typeof m.content === "string") return m.content.length;
  if (Array.isArray(m.content))
    return m.content.reduce((n: number, part: { text?: unknown }) => n + (typeof part?.text === "string" ? part.text.length : 0), 0);
  return 0;
}

// Returns a response to send instead of running the agent, or the request to run
// (with the question count added).
async function guard(request: Request): Promise<Response | Request> {
  // The runtime gets a fresh request with the count header (Next's own request
  // can't be copied with new Request(request)). The bodies here are small JSON.
  const text = await request.text();
  const pass = (asked = 0) => {
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.set(QUESTIONS_HEADER, String(asked));
    const init = { method: request.method, headers, body: text || undefined };
    try {
      return new Request(request.url, { ...init, signal: request.signal });
    } catch {
      return new Request(request.url, init);
    }
  };
  if (!new URL(request.url).pathname.endsWith("/run")) return pass();

  const ip = clientIp(request);
  const now = Date.now();
  const recent = (runsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (runsByIp.size > 5_000) runsByIp.clear();
  runsByIp.set(ip, recent);
  if (recent.length > MAX_RUNS_PER_WINDOW) {
    return Response.json(
      { error: "Too many requests to the assistant. Please wait a minute and try again." },
      { status: 429, headers: { "retry-after": "60" } },
    );
  }

  try {
    const body = JSON.parse(text) as { messages?: IncomingMessage[] };
    const tooLong = (body.messages ?? []).some((m) => m?.role === "user" && messageLength(m) > MAX_MESSAGE_CHARS);
    if (tooLong) {
      return Response.json({ error: `Please keep messages under ${MAX_MESSAGE_CHARS} characters.` }, { status: 413 });
    }
    return pass(clarifyingQuestionsAsked(body.messages ?? []));
  } catch {
    // Not JSON: the runtime answers it.
  }
  return pass();
}

export const GET = handler;
export const POST = async (request: Request) => {
  const checked = await guard(request);
  if (checked instanceof Response) return checked;
  // Re-plans are applied inside agent runs (apply_proposal): once the run's response ends,
  // the messages it queued go out on WhatsApp. A no-op when the add-on is off.
  deliverWhatsAppAfter(request);
  return handler(checked);
};
export const PATCH = handler;
export const DELETE = handler;

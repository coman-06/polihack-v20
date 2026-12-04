import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";

// The shared AI module: the only place that knows about the model provider.
//
// The base URL is set explicitly. The Claude desktop app sets ANTHROPIC_BASE_URL
// in shells it starts, and the AI SDK would otherwise send our key there.
const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: "https://api.anthropic.com/v1",
});

// Haiku while developing, Opus for rehearsals and the demo. Set AI_MODEL in
// .env.local locally and in Vercel's environment variables in production.
export const AI_MODEL = process.env.AI_MODEL ?? "claude-haiku-5-5";

export function agentModel() {
  return anthropic(AI_MODEL);
}

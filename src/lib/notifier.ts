import "server-only";
import { tool } from "ai";
import { z } from "zod";

// The notifier agent: a third agent, server-side only, never in a chat. It turns one
// workshop message into a WhatsApp update and sends it with Infobip's MCP tool.
// It has two tools:
//   get_whatsapp_recipient (ours): re-checks consent and only then releases the number
//   send_whatsapp_text_message (Infobip's, behind the guard in src/lib/whatsapp.ts)
// It never sees the customer's name (the draft carries {{customer_name}}), email or plate.

export const NOTIFIER_SYSTEM = `You send one WhatsApp status update from a car workshop to its customer. You run on the server; nobody chats with you.

Steps:
1. Call get_whatsapp_recipient with the job reference. If "allowed" is false, stop: send nothing and say why in one sentence.
2. Call send_whatsapp_text_message exactly once, with "from" and "to" exactly as get_whatsapp_recipient returned them, and content.text: the workshop's draft as a short, friendly WhatsApp message.
3. Stop.

Rules for the text:
- Start with "Hello {{customer_name}}," and write that placeholder exactly; the server fills in the name.
- Keep every fact in the draft and add none: no price, no diagnosis, no cause, no time or promise that the draft doesn't have.
- Same language as the draft. At most 3 short sentences. No links: the server adds the stop link.
- The phone number appears only in "to", never in the text.`;

export const notifierPrompt = (jobRef: string, draft: string) =>
  `Job reference: ${jobRef}\nThe workshop's draft (it also shows on the customer's My car page):\n"""${draft}"""`;

export function notifierTools(opts: {
  jobRef: string;
  /** Re-reads consent; the number, or null when it may not be used. */
  recipient: () => Promise<{ to: string; from: string } | null>;
  /** Infobip's send tool, guarded. */
  send: unknown;
}) {
  return {
    get_whatsapp_recipient: tool({
      description:
        "Before sending: checks that the customer behind this job confirmed WhatsApp updates (twice) and hasn't stopped them, and only then returns the number to send to and the workshop's sender number.",
      inputSchema: z.object({ jobRef: z.string().describe("The job reference, e.g. J-118") }),
      execute: async ({ jobRef }) => {
        if (jobRef.trim().toUpperCase() !== opts.jobRef.toUpperCase()) {
          return { allowed: false, reason: `This run is only for ${opts.jobRef}.` };
        }
        const r = await opts.recipient();
        return r ? { allowed: true, to: r.to, from: r.from } : { allowed: false, reason: "The customer hasn't confirmed WhatsApp updates, or stopped them." };
      },
    }),
    send_whatsapp_text_message: opts.send,
  };
}

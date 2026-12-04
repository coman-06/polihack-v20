import "server-only";
import { BuiltInAgent, defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { agentModel } from "./ai";
import { CATALOG, catalogEntry, DIAGNOSTIC_ID, priceLabel } from "./catalog";
import { db } from "./db";
import { findSlots } from "./slots";
import { logActivity, today } from "./workshop";

// The front desk: talks to customers on the website. It has NO tool that books,
// prices or diagnoses. It can read the catalog, find free slots and redirect a
// problem to a mechanic; a booking happens only when the customer clicks Confirm
// on the confirm_booking card (a browser tool), which calls /api/bookings.

const PROMPT = `You are the online front desk of an independent car repair workshop in Cluj-Napoca, Romania. There is no human receptionist: you help customers describe their problem and book a slot. Today is {{today}} (Europe/Bucharest). Reply in the customer's language (Romanian or English), briefly and warmly.

THE MOST IMPORTANT RULE: you never diagnose. You must not name a possible cause, guess, say "probably" or "it might be", or estimate a price for anything outside the service catalog. Wrong advice about a car can be dangerous and costly.

How to sort every request:
1. Call get_service_catalog. A request is SIMPLE only if the customer clearly asks for exactly one catalog service (or describes exactly what that service fixes, like a burnt-out bulb), and mentions NO other symptom.
2. Anything else is NOT simple: a noise, vibration, smell, smoke, leak, warning light, pulling to one side, loss of power, "it feels strange", several problems at once, or anything you are not sure about. Then call redirect_to_mechanic with the customer's own words. Do not try to narrow it down with questions about causes.
3. If the request mentions anything about brakes not working properly, steering, smoke, fire, fuel smell, overheating or warning lights in red, set safety to true. The app then shows fixed safety advice; do not write your own safety advice.

Then book:
- Call list_my_cars. If the customer has more than one car, ask which one (by make and model).
- For a simple job: find_slots with its catalogId. For a redirect: find_slots with "${DIAGNOSTIC_ID}".
- Call confirm_booking with the catalogId, the vehicleId and the slots exactly as find_slots returned them (for a diagnostic appointment, also pass the customer's description as symptoms). The customer picks a time and confirms in the card; nothing is booked before that. If they answer that none of the times work, call find_slots again and offer later times.
- When the card answers booked: true, the CUSTOMER chose and confirmed that time themselves; it is not a mistake. Confirm it in one sentence (service, weekday, date, time) and say what happens next (for a diagnostic appointment: a mechanic looks at the car and the customer gets a price before any repair). Use the weekday from find_slots; never work out weekdays yourself.
- There is no phone line or receptionist. Customers see and manage their bookings on the "My car" page of this website. Never tell them to call.

Privacy: you never see or need the customer's name, phone, email or number plate. Never ask for them. Refer to cars by make, model and year.`;

export function createFrontDeskAgent(customerId: string) {
  const listMyCars = defineTool({
    name: "list_my_cars",
    description: "The signed-in customer's cars: vehicleId plus make, model and year (no plates).",
    parameters: z.object({}),
    execute: async () => {
      const { data, error } = await db()
        .from("vehicles")
        .select("id, make, model, year")
        .eq("customer_id", customerId);
      if (error) throw error;
      return (data ?? []).map((v) => ({ vehicleId: v.id, car: `${v.make} ${v.model} ${v.year}` }));
    },
  });

  const getCatalog = defineTool({
    name: "get_service_catalog",
    description: "The simple services the workshop books without a mechanic's diagnosis, with typical customer phrasings, duration and price range.",
    parameters: z.object({}),
    execute: async () =>
      CATALOG.map((e) => ({
        catalogId: e.id,
        name: e.name,
        examples: e.customerPhrases,
        durationMin: e.durationMin,
        price: priceLabel(e),
        note: e.note,
      })),
  });

  const redirect = defineTool({
    name: "redirect_to_mechanic",
    description:
      "Use for every complex, vague or safety-related problem. Records the request for the mechanics. Gives no diagnosis. Afterwards offer a diagnostic appointment (find_slots with CAT-DIAG).",
    parameters: z.object({
      symptoms: z.string().describe("The customer's description, in their own words"),
      safety: z.boolean().describe("True for brakes, steering, smoke, fuel smell, overheating or red warning lights"),
    }),
    execute: async ({ safety }) => {
      await logActivity({
        actor: "agent",
        action: "redirect_to_mechanic",
        target: customerId,
        allowed: true,
        detail: safety ? "Safety-related; no diagnosis given" : "Complex or vague; no diagnosis given",
      });
      const diag = catalogEntry(DIAGNOSTIC_ID)!;
      return { redirected: true, nextStep: `Offer a diagnostic appointment (${diag.durationMin} min, ${priceLabel(diag)})`, catalogId: DIAGNOSTIC_ID };
    },
  });

  const slots = defineTool({
    name: "find_slots",
    description: "Free slots for a catalog service over the next working days, computed from the workshop's real plan.",
    parameters: z.object({ catalogId: z.string() }),
    execute: async ({ catalogId }) => {
      const entry = catalogEntry(catalogId);
      if (!entry) return { error: `Unknown catalogId ${catalogId}. Use get_service_catalog.` };
      const found = await findSlots(entry);
      return {
        service: entry.name,
        price: priceLabel(entry),
        slots: found.map((s) => ({
          day: s.day,
          weekday: new Date(`${s.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }),
          start: s.start,
          end: s.end,
        })),
      };
    },
  });

  return new BuiltInAgent({
    name: "Front desk",
    model: agentModel(),
    maxSteps: 10,
    prompt: PROMPT.replace("{{today}}", today()),
    tools: [listMyCars, getCatalog, redirect, slots],
  });
}

/** For visitors who aren't signed in: the agent asks them to sign in, nothing else. */
export function createGuestAgent() {
  return new BuiltInAgent({
    name: "Front desk",
    model: agentModel(),
    maxSteps: 1,
    prompt:
      "You are the online front desk of a car repair workshop. The visitor is not signed in. Reply in their language, in one sentence: ask them to sign in (or create an account) on the sign-in page to describe their problem and book. Do not discuss or diagnose any car problem.",
  });
}

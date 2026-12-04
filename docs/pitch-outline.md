# Pitch outline and judge Q&A

Issue #5. The 5-minute pitch is on Sunday at 17:30, followed by 2 minutes of questions. This file holds the outline and the arguments; the deck gets built later from screenshots of the real app.

Sources: [`docs/brief.md`](brief.md), the "The app" section of `CLAUDE.md`, `docs/research.md` (issue #4) and the code on `main` (`src/lib/capabilities.ts`, `src/lib/agent.ts`, `src/components/a2ui-catalog.tsx`, `src/components/approval-card.tsx`).

**Timing:** 10 slides at about 25 seconds each is 4:10. That leaves about 50 seconds of slack for slide 6, the re-plan, which can run to 45 seconds.

## The four mandatory requirements, and where they appear

| Requirement (the brief's words) | Slides |
| --- | --- |
| **Purpose:** the problem, how it is solved conventionally, and how the user solves it with an agent-native application | 1, 2, 3, 4 |
| **Capability Mapping:** which capabilities both agent and user can exercise, which only the user, and the rights and roles of each user and agent | 7 (also 5 and 9) |
| **Agent Execution:** an agent that performs a real, demonstrable action, not just text (CRUD, HITL, a complete workflow) | 4, 5, 6 |
| **Interoperability:** at least 2 of AG-UI, A2UI, A2A or MCP (via MCP Apps), and their role in the app | 8 |
| GDPR (added by the organizers on Friday evening): agents should not save clients' personal information | 9 |

---

## Slides

### 1. Hook

**Headline:** In the US, car repair businesses drop nearly one call in three from customers asking for service, and 68% of callers who don't get through don't call back.

- Nearly 30% of calls asking for service go unanswered, get no appointment offered, or are misunderstood (Marchex, 8.7 million calls to 11 US brands, 2019).
- 68% of callers who don't get through on the first try don't call back.
- In a small workshop, the person who answers the phone is often a mechanic with a car on the lift.

**Speaker note:** "The phone rings, the mechanic's hands are in an engine, and the customer hangs up; in the US, repair businesses drop almost a third of service calls."

**Covers:** Purpose (the problem).

### 2. Who suffers and how much

**Headline:** Many small independent workshops have no front desk, so booking, pricing and re-planning eat the mechanics' working day.

- Today: phone, WhatsApp, a notebook or a wall calendar; when a lift breaks, someone works out by hand which jobs move, then phones every customer.
- Drivers lose: unanswered calls, no idea when the car will be ready, a time that changes without warning.
- Romanian drivers already book online when they can: BMW's Romanian service network takes 65+ online bookings a day (Newsweek România). Independent workshops have nothing like it.

**Speaker note:** "This is how it's done conventionally: a mechanic doing the front desk's job between repairs, and the customer pays for it in waiting."

**Covers:** Purpose (how it is solved conventionally).

### 3. Our solution in one line

**Headline:** We built a website for an auto repair workshop where an AI agent does the whole front desk's job, and humans keep every decision that matters.

- Customers describe the problem, pick a slot and follow their car on a "my car" page.
- The agent books simple catalog jobs, sends anything complex to a mechanic, and re-plans the day when something breaks.
- The lead mechanic approves every change to the workshop's day.

**Speaker note:** "No advisor, no phone tag: the agent is the front desk, and the mechanics stay in charge."

**Covers:** Purpose (how the user solves it with an agent-native application).

### 4. How it works: the agent replaces the front desk

**Headline:** The agent isn't a chatbot bolted on; it reads the workshop's day, uses tools and writes real changes, under permissions the server enforces.

- Customer side: a simple problem that matches the service catalog gets a price range and free slots; the customer confirms the booking.
- Workshop side: the agent reads the day plan (lifts, mechanics' skills and shifts, every job), proposes changes, and the server validates each one.
- Every write is a real database change: a booking, a saved proposal, an updated board, queued customer messages.

**Speaker note:** "The brief asks for agents that interpret goals, use tools and execute actions under clearly defined permissions: that's literally the architecture."

**Covers:** Purpose, Agent Execution.

### 5. The judges' feedback that changed our design

**Headline:** On Friday you told us an AI can misdiagnose a car from a text description, so our agent knows when not to answer.

- A complex or vague problem ("a strange noise when I brake, sometimes") gets no diagnosis and no price.
- Instead the agent offers a diagnostic appointment with a mechanic and books it when the customer confirms.
- "Diagnose a complex or vague fault" is `never` for the agent in the capability table, and the agent has no tool that prices anything outside the catalog.

**Speaker note:** "We took your feedback literally: the agent's best answer to a hard question is a mechanic's time slot, not a guess."

**Covers:** Agent Execution (books a diagnostic), Capability Mapping (`diagnosis.give`: agent `never`).

### 6. The re-plan after a disruption (live demo moment)

**Headline:** When Lift 2 goes down, the agent re-plans the affected jobs in seconds, and nothing changes until the lead mechanic approves.

- A mechanic reports "Lift 2 is down"; the agent reads the day, moves the affected jobs to lifts and mechanics with the right skills and shifts, and drafts a message for each affected customer.
- The run pauses on an approval card (human in the loop); the lead mechanic approves, and the board updates and the messages are queued.
- A job that can't fit today isn't forced: the agent shows it as a card with 2–3 real options to choose from.

**Speaker note:** "Watch the board: the agent proposes, the server checks skills, shifts and overlaps, the lead mechanic clicks approve, and only then does anything move."

**Covers:** Agent Execution (CRUD, HITL and a complete workflow, the brief's own three examples).

### 7. The capability table: who may do what

**Headline:** One table decides what the customer, the mechanic, the lead mechanic and the agent may each do, and the server enforces exactly that table.

- 14 capabilities; humans get `yes`, `own` (only their own car, booking or job) or `no`. The agent gets `allowed`, `needs_approval` or `never`.
- Shared by agent and user: seeing the board (agent sees references only); with a human's approval: booking a job or a diagnostic, moving appointments, re-planning, ordering parts, messaging customers. User only: diagnosing, reporting a disruption, cancelling, approving re-plans, changing an accepted estimate, seeing or editing personal data.
- The same file (`capabilities.ts`) is checked by the server and rendered on the Capabilities page, so the table on screen can't drift from the rules in code.

**Speaker note:** "This is the brief's Capability Mapping: which capabilities both agent and user can exercise, which only the user, and the rights of every role, in one table that is also the code."

**Covers:** Capability Mapping.

### 8. Interoperability: AG-UI and A2UI

**Headline:** We use two open protocols: AG-UI connects the agent to the app, and A2UI lets the agent draw real interface instead of text.

- **AG-UI** (via CopilotKit): streams the agent's messages and tool calls to the browser, so you see each step, and pauses the run on the approval card until the lead mechanic decides.
- **A2UI:** the agent composes UI from a catalog we control (a JobCard plus basic rows, text and buttons); a button press returns to the agent as the user's choice.
- MCP Apps: only if we ship it by the deadline; otherwise not claimed. We don't use A2A, because there is one agent and nothing for it to talk to.

**Speaker note:** "AG-UI is the wire between agent and interface; A2UI is the agent's vocabulary of components, limited to the ones we allow."

**Covers:** Interoperability.

### 9. GDPR by design

**Headline:** The agent never sees a customer's name, phone, email or number plate; it works only with references like C-1042.

- Agent tools return job and customer references and the car's make, model and year, nothing personal.
- Customer messages are drafted as "Hello {{customer_name}}"; the server fills in the name only after the lead mechanic approves.
- All demo data is fictional, and the database is hosted in the EU.

**Speaker note:** "You can't leak what you never had: personal data stays on our server and never goes into the model."

**Covers:** GDPR (the organizers' Friday requirement), Capability Mapping (`customer.view_personal`: agent `never`).

### 10. What's next, and the team

**Headline:** Next, the agent finds the cheapest or closest second-hand part, the second thing a workshop's day loses hours to.

- Market gap: AI receptionists (AutoLeap AIR, Allo, Podium) answer the phone; none we found re-plans the day with a human approving.
- Parts: no Romanian used-parts site has a public API for workshops; Ovoko, which calls itself Europe's largest used-parts marketplace, has a new B2B offer and is the first partner to approach.
- The team: each member and what they built.

**Speaker note:** "Today the front desk, tomorrow the parts counter, and here are the people who built it."

**Covers:** Purpose (where this goes next), the judges' Friday suggestion.

---

## Likely judge questions

**1. What if the agent misjudges a complex problem as simple?**
It can only price jobs that match the closed service catalog, and the price is always a range, so the worst case is a booked catalog slot, not a wrong diagnosis. The mechanic sees the car before any work starts, and if it's something else, they diagnose it; the agent never can.

**2. Why is this agent-native and not a chatbot?**
The agent does the work, not just the talking: it reads the workshop's day, saves proposals, waits for approval and writes the new plan to the database. Remove the agent and the workshop has no front desk; remove a chatbot from an ordinary app and nothing breaks.

**3. What stops a customer from abusing the agent?**
The agent can't do anything the capability table forbids, and the server checks every tool call, not the prompt. Anything that changes the day needs a human's confirmation, and the agent may never cancel, approve or change an accepted estimate.

**4. Why remove the advisor?**
Many small independent workshops don't have one: whoever is free answers the phone, often a mechanic between repairs. Even large US service brands with staff on the phones drop nearly 30% of service calls (Marchex), so we don't replace a person; we give the workshop a front desk that is always on, and the mechanics keep every real decision.

**5. How is GDPR handled?**
The model only ever receives references (C-1042, J-118) and make, model and year; names, phones, emails and plates stay on our server. Messages use a {{customer_name}} placeholder that the server fills in after approval, and the demo data is fictional.

**6. What did you build versus use off the shelf?**
Off the shelf: Next.js, shadcn, CopilotKit's agent runtime and its AG-UI and A2UI support, Claude, Supabase and Vercel. We built the capability table and its server enforcement, the workshop logic that validates every plan (skills, shifts, lift kinds, outages, overlaps), the agent's tools and rules, the approval flow, the A2UI JobCard and the board.

**7. Isn't "the AI won't diagnose" already done by others?**
Yes: Allo, an AI phone receptionist, has "never diagnose" in its example setup and books a drop-off instead, and we say so. What's new is that for us it's a rule in a table the server enforces, not only a line in a prompt, it works with no service advisor behind it, and it's one part of a front desk that also re-plans the day with the lead mechanic's approval.

**8. What if the agent proposes an impossible plan?**
The server checks every proposed change against mechanics' skills and shifts, lift types, outages and overlaps, and sends the problems back to the agent to fix. Nothing reaches the board until the plan passes and the lead mechanic approves it.

**9. What happens if the AI is down?**
The workshop still works by hand: the lead mechanic has every capability the agent has, without needing approval. The app falls back to the demo data so no screen is ever blank.

**10. Why AG-UI and A2UI and not A2A?**
We have one agent serving people, so the protocols that matter are agent-to-interface ones: AG-UI for the live stream and the approval pause, A2UI for the cards the agent draws. A2A connects agents to other agents; we'd add it when the parts finder talks to a supplier's agent.

**11. What if the lead mechanic is the one who's absent?**
Today the re-plan waits for their approval, which is the safe failure: nothing changes without a human. The fix is a named deputy approver, which is one row in the capability table.

**12. Who pays for this, and against whom do you compete?**
The workshop, per month, like existing workshop software (Tekmetric and AutoLeap start at $179 a month in the US). Those tools need a person to drive them; ours does the front desk's job itself, for the independent workshops the dealer apps don't serve.

---

## Check before Sunday

Some claims depend on work that isn't on `main` yet. Before the deck is built, confirm each one in the deployed app, or cut it from the slides:

- [ ] Customer booking with a price range and free slots, and the redirect to a diagnostic appointment (slides 3, 4, 5; Q1). Also that every price the agent gives comes from the catalog (slide 5)
- [ ] The "my car" page (slide 3)
- [ ] A mechanic reporting a disruption in the app (slide 6)
- [ ] Ownership taken from the session, not from the agent's arguments (Q3); see the capability review in `docs/research.md`
- [ ] Personal data typed into the problem description stripped before it reaches the model (slide 9, Q5); flagged as the biggest GDPR gap in `docs/research.md`
- [ ] MCP Apps shipped or not (slide 8)
- [ ] The Supabase project's region is the EU (slide 9)
- [ ] The fallback to demo data when the AI call fails (Q9)
- [ ] Team names and contributions for slide 10 (each member explains their own part, Art. 6.2)
- [ ] The research numbers are US data (Marchex); say "in the US" out loud on slide 1

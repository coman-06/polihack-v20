# Pitch outline and judge Q&A

Issue #5. The 5-minute pitch is on Sunday at 17:30, followed by 2 minutes of questions. This file holds the outline and the arguments; the deck gets built later from screenshots of the real app.

Sources: [`docs/brief.md`](brief.md), the "The app" section of `CLAUDE.md`, `docs/research.md` (issue #4), [`docs/market.md`](market.md), [`docs/validation.md`](validation.md), [`docs/triage-eval.md`](triage-eval.md) and the code on `main` (`src/lib/capabilities.ts`, `src/lib/agent.ts`, `src/components/a2ui-catalog.tsx`, `src/components/approval-card.tsx`).

**The deck supersedes the slide list below:** [`pitch-deck.md`](pitch-deck.md) has the 16 slides we present, including slide 12 on the competition ("Others answer the phone. We run the day.") and slide 9, the capability table. The arguments and the questions here still hold. On slide 4 we say our one-line framing: **"Claude Code, but for the auto workshop"**, an agent that works inside the workshop's own tools, asks permission before it changes anything, and can undo.

**Timing:** 11 slides in 4:50, which leaves 10 seconds of slack. Seconds per slide are in each slide's heading; slide 5, the re-plan, gets the most. Slides 2b and 9b below were deck slides until Dec 6 and are kept here for questions; the deck's timing (16 slides, about 4:45) is in [pitch-deck.md](pitch-deck.md).

## Judging weights, and where we earn them

The organizers announced the weights (see [`brief.md`](brief.md)). The technical demo at 14:05 is judged separately, but the pitch has to show the technical depth again, because the jury weighs it most.

Slides 2 and 4 serve two criteria each; the extra seconds in brackets are part of those slides' time, not added to it.

| Criterion | Weight | Slides | Seconds | Share of the 290 s |
| --- | --- | --- | --- | --- |
| Technical | 50% | 3 Solution, 4 Failsafe, 5 Re-plan, 6 Capability table, 7 Protocols, 8 GDPR | 160 s | 55% |
| Pitch (story, clarity, delivery) | 25% | 1 Hook, 2 Who suffers, 11 What's next and team, plus the delivery of every slide | 60 s | 21% |
| Validation | 12.5% | **9 Validation**, plus the judges' feedback on 4 | 35 s (+10 s on 4) | 12–16% |
| Market side | 12.5% | **10 Market and business model**, plus the market numbers on 2 | 35 s (+5 s on 2) | 12–14% |

Validation and market each get a full slide, sized to their weight. Don't cut slides 9 and 10 to save time; cut words from slides 3 and 7 instead. Slides 2b (jobs to be done) and 9b (opportunity solution tree), added in #169, serve pitch and validation; they left the deck on Dec 6 and are kept below.

**The three checks, in one line:** desirability is our driver survey (79 answers), the desk research and the judges' feedback ([`validation.md`](validation.md) §2), still to test with a real workshop; feasibility is the live demo and the eval (28/30 routed right, 0 diagnoses, [`triage-eval.md`](triage-eval.md)); viability is the pricing, 499 RON a month or 699 with WhatsApp updates, with the AI on Haiku at about 2% of the price ([`market.md`](market.md) §3).

## The four mandatory requirements, and where they appear

| Requirement (the brief's words) | Slides |
| --- | --- |
| **Purpose:** the problem, how it is solved conventionally, and how the user solves it with an agent-native application | 1, 2, 3 |
| **Capability Mapping:** which capabilities both agent and user can exercise, which only the user, and the rights and roles of each user and agent | 6 (also 4 and 8) |
| **Agent Execution:** an agent that performs a real, demonstrable action, not just text (CRUD, HITL, a complete workflow) | 3, 4, 5 |
| **Interoperability:** at least 2 of AG-UI, A2UI, A2A or MCP (via MCP Apps), and their role in the app | 7 |
| GDPR (added by the organizers on Friday evening): agents should not save clients' personal information | 8 |

---

## Slides

### 1. Hook (20 s)

**Headline:** In the US, car repair businesses drop nearly one call in three from customers asking for service, and 68% of callers who don't get through don't call back.

- Nearly 30% of calls asking for service go unanswered, get no appointment offered, or are misunderstood (Marchex, 8.7 million calls to 11 US brands, 2019).
- 68% of callers who don't get through on the first try don't call back.
- In a small workshop, the person who answers the phone is often a mechanic with a car on the lift.

**Speaker note:** "The phone rings, the mechanic's hands are in an engine, and the customer hangs up; in the US, repair businesses drop almost a third of service calls."

**Covers:** Purpose (the problem).

### 2. Who suffers and how much (25 s)

**Headline:** Romania has 20,848 car repair businesses with three people each on average, so in most of them nobody's job is the front desk.

- Eurostat, 2024: 20,848 repair businesses, 53,156 people, 66% of businesses with 0–1 persons. They service 8.77 million cars, on average 15.6 years old against 12.7 in the EU (DGPCI, ACEA).
- Today: phone, WhatsApp, a notebook or a wall calendar; when a lift breaks, someone works out by hand which jobs move, then phones every customer.
- Romanian drivers already book online when they can: BMW's Romanian service network takes 65+ online bookings a day (Newsweek România). Independent workshops have nothing like it.

**Speaker note:** "Old cars, small workshops, no receptionist: this is how it's done conventionally, a mechanic doing the front desk's job between repairs."

**Covers:** Purpose (how it is solved conventionally); Market side (the size of the problem).

### 2b. Jobs to be done (10 s, deck slide 2b)

**Headline:** Four people, four jobs as we frame them, each with the evidence we have; a pilot with a real workshop would test the framing.

- **Driver with a vague symptom:** "Help me get my car looked at without being guessed at or overcharged." Evidence: the judges' feedback, an AI can misdiagnose from a description ([`validation.md`](validation.md) §2.1); drivers: to test.
- **Driver with a known job:** "I need a price and a slot before I drive in." Evidence: BMW Group Romania's network, 65+ online bookings a day, dealer data ([`validation.md`](validation.md) §2.2).
- **Mechanic:** "Help me keep my day running when a lift goes down, without phoning every customer." Evidence: 3 people per repair business, 66% with 0–1 persons ([`validation.md`](validation.md) §2.2); re-plans a week: to test.
- **Lead mechanic:** "Help me approve changes in one place and undo them if they're wrong." Evidence: none yet, to test in a pilot (how often a plan is approved unchanged, how often undone).

**Covers:** Pitch (the users); Validation (what we know and what we don't).

### 3. Our solution: the agent is the front desk (30 s)

**Headline:** We built a website for an auto repair workshop where an AI agent does the whole front desk's job, and humans keep every decision that matters.

- Customers describe the problem, pick a slot and follow their car on a "my car" page. A simple problem that matches the service catalog gets a price range and free slots.
- The agent isn't a chatbot bolted on: it reads the workshop's day (lifts, mechanics' skills and shifts, every job), uses tools and proposes changes; the server validates each one.
- Every write is a real database change: a booking, a saved proposal, an updated board, queued customer messages. The lead mechanic approves every change to the workshop's day.

**Speaker note:** "No advisor, no phone tag: the agent interprets goals, uses tools and executes actions under clearly defined permissions, which is the brief's definition, and the mechanics stay in charge."

**Covers:** Purpose (how the user solves it with an agent-native application), Agent Execution.

### 4. The judges' feedback that changed our design (25 s)

**Headline:** On Friday you told us an AI can misdiagnose a car from a text description, so our agent knows when not to answer.

- A complex or vague problem ("a strange noise when I brake, sometimes") gets no diagnosis and no price.
- Instead the agent offers a diagnostic appointment with a mechanic and books it when the customer confirms. Brakes, smoke, fuel smell or a red warning light also show a fixed safety notice.
- "Diagnose a complex or vague fault" is `never` for the agent in the capability table, and the agent has no tool that prices anything outside the catalog.

**Speaker note:** "We took your feedback literally: the agent's best answer to a hard question is a mechanic's time slot, not a guess."

**Covers:** Agent Execution (books a diagnostic), Capability Mapping (`diagnosis.give`: agent `never`), Validation (domain experts).

### 5. The re-plan after a disruption (live demo moment, 40 s)

**Headline:** When Lift 2 goes down, the agent re-plans the affected jobs in seconds, and nothing changes until the lead mechanic approves.

- The lead mechanic reports "Lift 2 is down"; the agent reads the day, moves the affected jobs to lifts and mechanics with the right skills and shifts, and drafts a message for each affected customer.
- The run pauses on an approval card (human in the loop); the lead mechanic approves, and the board updates and the messages are queued.
- A job that can't fit today isn't forced: the agent shows it as a card with 2–3 real options to choose from.

**Speaker note:** "Watch the board: the agent proposes, the server checks skills, shifts and overlaps, the lead mechanic clicks approve, and only then does anything move."

**Covers:** Agent Execution (CRUD, HITL and a complete workflow, the brief's own three examples).

### 6. The capability table: who may do what (25 s)

**Headline:** One table decides what the customer, the mechanic, the lead mechanic and the agent may each do, and the server enforces exactly that table.

- 20 capabilities; humans get `yes`, `own` (only their own car, booking or job) or `no`. The agent gets `allowed`, `needs_approval` or `never`.
- Shared by agent and user: seeing the board (agent sees references only), suggesting checks to the mechanic (staff only) and sending WhatsApp updates (only to a customer who confirmed twice); with a human's approval: booking a job or a diagnostic, moving appointments, re-planning, messaging customers, marking a job started, waiting for parts or done, and sending the customer an update (the mechanic confirms on a card in the chat). User only: diagnosing, reporting a disruption, buying a part (the agent only finds it and links to the ad), cancelling, paying online, approving re-plans, changing an accepted estimate, seeing or editing personal data, resetting the demo.
- The same file (`capabilities.ts`) is checked by the server and copied into [`docs/capabilities.md`](capabilities.md), the document we open at the tech demo, with how each rule is enforced. (The Capabilities page that rendered it was removed in #88.)

**Speaker note:** "This is the brief's Capability Mapping: which capabilities both agent and user can exercise, which only the user, and the rights of every role, in one table that is also the code."

**Covers:** Capability Mapping.

### 7. Interoperability: AG-UI, A2UI and MCP (20 s)

**Headline:** We use three open protocols: AG-UI connects the agent to the app, A2UI lets the agent draw real interface instead of text, and MCP connects our WhatsApp notifier to Infobip's server.

- **AG-UI** (via CopilotKit): streams the agent's messages and tool calls to the browser, so you see each step, and pauses the run on the approval card until the lead mechanic decides.
- **A2UI:** the agent composes UI from a catalog we control (a JobCard plus basic rows, text and buttons); a button press returns to the agent as the user's choice.
- **MCP:** the server-side notifier agent sends WhatsApp updates through Infobip's hosted WhatsApp MCP server, using one tool (send a text message) behind our guard.
- No A2A and no MCP Apps: our agents never talk to each other, and our cards are our own components or A2UI from our catalog, not UI served by an MCP server (qa-bank Q4). A2A is the route to a parts supplier's agent later.

**Speaker note:** "AG-UI is the wire between agent and interface; A2UI is the agent's vocabulary of components, limited to the ones we allow."

**Covers:** Interoperability.

### 8. GDPR by design (20 s)

**Headline:** The agent never sees a customer's name, email or number plate; it works only with references like C-1042. It sees a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time.

- Agent tools return job and customer references and the car's make, model and year, nothing personal.
- The one exception: the server-side WhatsApp notifier gets the phone number for one send, after two confirmations; every update has a stop link. The chat agents never see it.
- Customer messages are drafted as "Hello {{customer_name}}"; the server fills in the name only after the lead mechanic approves.
- All demo data is fictional, and the database is hosted in the EU.

**Speaker note:** "You can't leak what you never had: personal data stays on our server and never goes into the chat agents. The one exception: a phone number, for WhatsApp updates the customer confirmed twice."

**Covers:** GDPR (the organizers' Friday requirement), Capability Mapping (`customer.view_personal`: agent `never`).

### 9. Validation: experts and a test (35 s)

**Headline:** We asked 79 drivers, checked the design with domain experts and tested the failsafe on the deployed site on Dec 5 (00:44 in Cluj); a pilot with a real workshop is next.

Two columns, one number each (built from [`validation.md`](validation.md) section 3.5; only real numbers):
- **Experts:** the judges' Friday feedback changed the design: the agent never diagnoses (slide 4).
- **Failsafe test (done):** 30 labelled messages through the live front desk on Claude Haiku 5.5: **28/30 routed correctly, 4/4 safety cases and 4/4 traps sent to a mechanic, 0 diagnoses.** Both misses were safe: the customer named a car that isn't on their account, and the agent asked which car before booking.
- **Survey (79 drivers, anonymous):** 57% want WhatsApp when a booking moves; 42% are comfortable with an AI booking them (mean 3.2 of 5), so a person confirms every change [`validation.md` §2.3].
- Bottom line: no workshop interviews yet; what a pilot with a real workshop would measure: minutes a day on the phone, re-plans a week, and how often the lead approves a plan unchanged.

**Speaker note:** "We tested the rule you gave us on thirty labelled messages through the deployed site on the first night: it never sent a safety case to a booking. Next, a pilot with a real workshop."

**Covers:** Validation.

### 9b. Opportunity solution tree (10 s, deck slide 9b)

**Headline:** One outcome, four bets, each with its riskiest assumption and its test.

- **Outcome:** bookings and job updates handled without a front-desk advisor.
- **Opportunities:** missed calls; customers phoning to ask "is my car ready?"; a broken lift wrecks the day; risky guesses about faults; finding the cheapest or closest second-hand part (the judges' suggestion, Fri Dec 4).
- **Solutions, with the riskiest assumption and its test:**
  - The triage agent with the diagnostic redirect: "it never diagnoses and sends every risky problem to a mechanic". **Tested:** the 30-message eval, 28/30 routed right, 0 diagnoses, 0 dangerous misses ([`triage-eval.md`](triage-eval.md)).
  - My car's live timeline, with the mechanics' job updates from the chat: "drivers look instead of phoning". **To test** in a pilot: do "is my car ready?" calls drop?
  - The re-plan with approval and undo: "a lead mechanic trusts a plan they approve". **To test** in a pilot: how often is a plan approved unchanged, and how often undone?
  - The parts finder (our stock, new offers from eMAG and PieseAuto, second-hand ads from OLX, Publi24 and Autovit): "shop offers and second-hand ads beat phoning suppliers and scrapyards". **To test.**
- **Say it plainly:** the tree is built on our driver survey, desk research and the judges' feedback; no workshop interviews. Every branch but the first is still to test with a real workshop.

**Covers:** Validation.

### 10. Market and business model (35 s)

**Headline:** A 499 RON monthly subscription for a market of about 3,200 independent Romanian workshops, starting with 240 in Cluj, and our AI costs about 2% of the price.

- **Market:** TAM: 20,848 Romanian repair businesses ≈ 125M RON a year (≈€23M). SAM: ≈3,170 independent workshops with a team (2–19 people) in cities ≈ 19M RON (≈€3.6M). SOM: 90 paying workshops in 2 years, starting in Cluj ≈ 0.54M RON a year. Every line and assumption is in [`market.md`](market.md).
- **Pricing:** 499 RON a month, or 699 with WhatsApp status updates for every customer (free for the customers; the trade runs on WhatsApp and the phone, `research.md`, and 57% of the drivers we surveyed want it, `validation.md` §2.3). For comparison: AutoLeap's AI receptionist alone costs $99 a month in the US, and US shop software $179–215.
- **Unit economics:** on Claude Haiku 5.5 a customer conversation costs $0.0025–0.004; a workshop with 15 jobs a day costs us ≈10 RON a month in AI, a gross margin of about 90% at 499 RON. The failsafe test passed on that same model.
- **Go-to-market:** Cluj first, through the parts distributors' workshop networks (AD Garage has 120+ locations in Romania; Unix Auto opened its first Romanian branch in Cluj), 10 paying workshops in 6 months.

**Speaker note:** "One recovered oil change a month pays for it, and because the safe behaviour holds on the small model, the business works at a 90% margin."

**Covers:** Market side.

### 11. What's next, and the team (15 s)

**Headline:** The agent already finds a part, in our stock, in parts shops and in second-hand ads (your suggestion on Friday), and a mechanic buys it; next, ordering through a partner.

- Parts: no Romanian used-parts site has a public API for workshops; Ovoko, which calls itself Europe's largest used-parts marketplace, launched Ovoko Pro for business buyers in 2026 and is the first partner to approach.
- The team: each member and what they built.

**Speaker note:** "Today the front desk, tomorrow the parts counter, and here are the people who built it."

**Covers:** Purpose (where this goes next), the judges' Friday suggestion.

---

## Likely judge questions

**1. What if the agent misjudges a complex problem as simple?**
It can only price jobs that match the closed service catalog, and the price is always a range, so the worst case is a booked catalog slot, not a wrong diagnosis. The mechanic sees the car before any work starts, and if it's something else, they diagnose it; the agent never can. In our live test of 30 labelled messages it never did this: 12/12 complex, 4/4 safety and 4/4 trap messages went to a mechanic. Its two misses were questions, not wrong routes: the customer named a car that isn't on their account, and the agent asked which car before booking.

**2. Why is this agent-native and not a chatbot?**
The agent does the work, not just the talking: it reads the workshop's day, saves proposals, waits for approval and writes the new plan to the database. Remove the agent and the workshop has no front desk; remove a chatbot from an ordinary app and nothing breaks.

**3. What stops a customer from abusing the agent?**
The agent can't do anything the capability table forbids, and the server, not the prompt, checks every tool that changes the workshop's plan. Anything that changes the day needs a human's confirmation, and the agent may never cancel, approve or change an accepted estimate.

**4. Why remove the advisor?**
Many small independent workshops don't have one: Romania's 20,848 repair businesses have three people each on average (Eurostat 2024), so whoever is free answers the phone, often a mechanic between repairs. Even large US service brands with staff on the phones drop nearly 30% of service calls (Marchex), so we don't replace a person; we give the workshop a front desk that is always on, and the mechanics keep every real decision.

**5. How is GDPR handled?**
The model only ever receives references (C-1042, J-118) and make, model and year; names, emails and plates stay on our server. It sees a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time: the server-side notifier gets it for one send, never the chat agents. Messages use a {{customer_name}} placeholder that the server fills in after approval, and the demo data is fictional.

**6. What did you build versus use off the shelf?**
Off the shelf: Next.js, shadcn, CopilotKit's agent runtime and its AG-UI and A2UI support, Claude, Supabase and Vercel. We built the capability table and its server enforcement, the workshop logic that validates every plan (skills, shifts, lift kinds, outages, overlaps), the agent's tools and rules, the approval flow, the A2UI JobCard and the board.

**7. Isn't "the AI won't diagnose" already done by others?**
Yes: Allo, an AI phone receptionist, has "never diagnose" in its example setup and books a drop-off instead, and we say so. The difference: Allo's rule is an example each shop writes for itself, while ours is built in for every workshop. The agent has no diagnosis tool, prices come only from the catalog, and complex problems can only go to a mechanic's appointment; what it writes in its own words is held by its prompt and measured, 0 diagnoses in 30 labelled messages. It also works with no service advisor behind it (Allo hands car-status and estimate calls to one), and it's one part of a front desk that also re-plans the day with the lead mechanic's approval.

**8. What if the agent proposes an impossible plan?**
The server checks every proposed change against mechanics' skills and shifts, lift types, outages and overlaps, and sends the problems back to the agent to fix. Nothing reaches the board until the plan passes and the lead mechanic approves it.

**9. What happens if the AI is down?**
The workshop chat switches to a scripted fallback with no AI model, for broken lifts and mechanics' job updates, with the same approvals. The customer chat has none: it says the assistant couldn't answer and that nothing was booked. The board, the mechanics' buttons and My car don't need the model.

**10. Why AG-UI and A2UI and not A2A?**
Our two chat agents, the front desk and the workshop agent, serve different people and never talk to each other, so the protocols that matter are agent-to-interface ones: AG-UI for the live stream and the approval pause, A2UI for the cards the agent draws. A2A connects agents to other agents; we'd add it when the parts finder talks to a supplier's agent. MCP Apps serve UI from an MCP server in an iframe; our cards are our own components or A2UI from our catalog (qa-bank Q4). We do use plain MCP: the WhatsApp notifier calls Infobip's hosted MCP server.

**11. What if the lead mechanic is the one who's absent?**
Today the re-plan waits for their approval, which is the safe failure: nothing changes without a human. The fix is a named deputy approver, which is one row in the capability table.

**12. Who pays for this, and against whom do you compete?**
The workshop, per month: 499 RON, or 699 with WhatsApp updates. US shop software (Tekmetric, AutoLeap) starts at $179 a month and AutoLeap's AI receptionist adds $99; Romanian options are a booking calendar (Anolla) or a one-off ERP licence (Zarina, €2,990). AI receptionists (AutoLeap AIR, Allo) take the call and pass the rest to the shop's staff. None we found has the diagnosis rule built in, re-plans the day with a person's approval, and keeps customers' names and numbers away from the model, for a workshop with no front desk. Our base plan costs about what AutoLeap's receptionist alone costs.

**13. How big is the market, really?**
Romania has 20,848 repair businesses (Eurostat 2024). We count as reachable only the ≈3,170 independent ones with 2–19 people in cities, about 19M RON a year at our core price; that's 0.12% of the sector's €2.85 billion turnover. The EU has 514,712 such businesses, so Romania is a test market, not the ceiling.

**14. Why would a small workshop pay 499 RON a month?**
One recovered oil change (350–750 RON in our catalog) or two diagnostic appointments pay for it. And if the phone and re-planning take a mechanic one hour a day, that's about 22 hours a month of workshop time. A pilot with a real workshop would measure the real minutes. WhatsApp updates come with the 699 RON plan, free for the workshop's customers.

**15. What does the AI cost you, and does it scale?**
Under half a US cent per customer conversation on Claude Haiku 5.5 ($0.0025–0.004 for 15–30k input and 2k output tokens), about 10 RON a month for a workshop doing 15 jobs a day. On Opus for everything it would be up to 407 RON, which is why we tested the failsafe on Haiku and it passed.

**16. How did you validate this in 48 hours?**
Three ways: the judges' feedback as domain experts changed our design on Friday; we ran 30 labelled messages through the deployed site on the first night (00:44 on Dec 5), and 28/30 routed correctly, all safety cases and traps going to a mechanic; and 79 drivers answered our anonymous survey (of those who had phoned a workshop, 49% didn't get through first time; 77% want to book online). We did no workshop interviews; a pilot with a real workshop is the next step.

**17. What stops AutoLeap or Allo from adding this?**
Nothing, and if they do, it proves the idea. Today neither page mentions re-planning a disrupted day or Romanian, and both hand the hard part to the shop's staff (Allo transfers car-status and estimate calls to the service advisor; AutoLeap AIR forwards callers who need a person). We start where they don't: a workshop with no front desk, a diagnosis rule built in for every workshop and measured, Romanian and RON, and the parts distributors that already visit these workshops every day.

---

## Check before Sunday

Some claims depend on work that isn't on `main` yet. Before the deck is built, confirm each one in the deployed app, or cut it from the slides:

- [ ] Customer booking with a price range and free slots, and the redirect to a diagnostic appointment (slides 3, 4; Q1). Also that every price the agent gives comes from the catalog (slide 4)
- [ ] The "my car" page (slide 3)
- [ ] A mechanic reporting a disruption in the app (slide 5)
- [ ] Ownership taken from the session, not from the agent's arguments (Q3); see the capability review in `docs/research.md`
- [ ] Personal data typed into the problem description stripped before it reaches the model (slide 8, Q5); flagged as the biggest GDPR gap in `docs/research.md`
- [x] MCP Apps shipped or not (slide 7): not used, and not claimed (qa-bank Q4). Plain MCP is used, for WhatsApp (#185)
- [ ] The Supabase project's region is the EU (slide 8)
- [ ] The fallback to demo data when the AI call fails (Q9)
- [ ] Team names and contributions for the team slide (slide 13 of the deck; each member explains their own part, Art. 6.2)
- [ ] The research numbers are US data (Marchex); say "in the US" out loud on slide 1
- [ ] No `_to fill_` left on a slide (survey numbers only from `validation.md` §2.3; no workshop interviews)
- [ ] The triage eval re-run on the deployed commit after the prompt changes in `e8c3d61`, and slide 9 updated if the numbers moved
- [ ] The activity log cleared of the rows the triage eval wrote for C-1006 (the **Reset demo data** button clears them), if the feed is on screen in the demo

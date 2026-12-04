# Technical demo script (Sun Dec 6, 14:05)

Issues #22 and #29. Five minutes including questions: **3:30 of demo, then 1:30 of Q&A**. The organizers said the agentic workflow must work live or we score 0, so every step below runs on the live site: https://polihack-v20-afgan-king-kebab.vercel.app

Sources: [`README.md`](../README.md), [`pitch-outline.md`](pitch-outline.md), [`validation.md`](validation.md), [`brief.md`](brief.md), and dry runs on the live site (timings below).

## Read this first: what the dry run found

Dry run 0b, Sat Dec 5, 00:13–00:18, on `main` after the server-side planner (761c7d4). Every step worked, and the whole workflow now fits in the demo, start to finish.

| Step | Worked? | Time on the live site |
| --- | --- | --- |
| 1. Customer, simple job (`mi s-a ars becul de la stop`) | Yes | Booking card with price range and 4 slots **~6 s** after sending; booked **~3 s** after the click |
| 2. Customer, complex problem | Yes | Mechanic card, safety notice and diagnostic slots **~7 s** after sending |
| 3. Lead mechanic: `Lift 2 is broken until Thursday...` | Yes | Approval card **~7 s** after sending, **no server rejections**. The chat shows one line: "Plan for L2 out until 2026-12-10: 4 of 6 jobs placed, every move passes the server's checks; 2 need another day" |
| 4. Approve | Yes | Board moves and Lift 2 turns into the red "Out of service until Thu 10 Dec" band within **~4 s**; the chat says "Applied: 4 jobs moved, outage recorded, 3 customer message(s) queued" |
| 5. Options cards (A2UI) | Yes | **~12 s** after Approve: one card for **J-107 (Dorin's Ford Focus)** and one for J-112, each with 3 buttons like "Mon 07.12 at 10:30 on L1 with M3 Radu C." |
| 6. Pick Monday for J-107, then Approve | Yes | Second approval card **~7 s** after the click; "Applied: 1 jobs moved, 1 customer message(s) queued" **~8 s** after Approve |
| 7. Dorin's My car | Yes | "From the workshop, 1 new": "Hello Dorin, one of our lifts is out of service, so your Ford Focus 2015 ... We've booked it for Monday 07.12 at 10:30..." and the booking shows **Mon 7 Dec, 10:30–13:30** |

Waiting on the agent adds up to about **55 s** across the whole demo, so 3:30 holds with room for the Speaker.

Dry run 0 (Fri Dec 4, before the planner) took about 4.5 minutes for the re-plan; that's fixed, and the old "start the re-plan at 0:00" workaround is gone.

## Who does what

- **Driver:** sits at the laptop, types and clicks. Says nothing except reading the typed text aloud.
- **Speaker:** stands next to the screen, says the lines below, points at the screen.
- Decide who is Driver and Speaker at the first rehearsal, and keep the same pair for Sunday.

## Setup (start at 13:35, done by 13:50)

1. **Reset the demo data.** In Window B (below), signed in as the lead mechanic, click **Reset demo data** in the `/workshop` header, then **Reset** in the dialog. It's the same reset as `npm run seed`: every re-plan, booking, outage, customer message and log entry goes, and the page reloads with 15 jobs on today's board (the activity log keeps one line, the reset itself). Do it after the last rehearsal, not before it. Nobody else uses the live site after the reset: a reset or a test in the middle of the demo changes the board.
2. **Two browser windows, because sign-in is one cookie per browser profile:**
   - **Window A (private/incognito window), the customer.** Tabs, in this order:
     1. `/sign-in` → **Customers → Demo customer · Dorin → Continue**, which opens `/request`
     2. `/my-car`
     3. `/capabilities`
   - **Window B (normal window), the lead mechanic.** Tabs, in this order:
     1. `/sign-in` → **Workshop staff → Lead mechanic · Ioana M. → Continue**, which opens `/workshop`
     2. `/activity`
3. **Zoom 125%** in both windows (Ctrl and +), so the back row can read the chat. Check the workshop board still shows all four lifts and the chat panel is open.
4. **Network:** laptop on the venue Wi-Fi; a teammate's **phone hotspot on and named**, already joined once from the laptop so switching takes one click.
5. **Close everything else:** notifications off (Windows: Focus assist), no other tabs, charger in.
6. **Scripted fallback off:** the `/workshop` header button reads **AI agent**, not **Scripted fallback on** (it's per browser; see the 1:00 fallback).
7. **Fallback screenshots** in a folder on the desktop (not in the repo): the approval card, the board after Approve, the options cards, Dorin's My car message, the activity log. Take them at the last rehearsal.
8. **Warm up:** reload every tab so each page is loaded and signed in. Don't send anything in either chat: a message in the workshop chat starts a re-plan, and one in the customer chat can book. If a page is slow, switch to the hotspot now, not during the demo.

## The script (3:30)

Times are from the moment the Speaker starts talking. The requirement each moment proves is in **bold** at the end of the line.

| Time | Driver: screen and exact input | Speaker says |
| --- | --- | --- |
| **0:00–0:10** | Window A, `/request` (Dorin). | "A small workshop has no front desk: the phone is answered by a mechanic between jobs. Here, an agent does the front desk's work, and people keep every decision." |
| **0:10–0:35** | Type and send: `mi s-a ars becul de la stop`. When the card appears (~6 s), click a slot that **isn't today** (e.g. Mon 7 Dec 10:00), so the booking doesn't change today's re-plan. On a Sunday the card offers no slot today anyway. | "Dorin writes in Romanian: a brake light bulb is out. That's on our price list, so the agent shows a price range, 40 to 120 lei, and real free slots from the workshop's plan. Only Dorin's click books it: the agent has no booking tool." **Agent execution, human in the loop** |
| **0:35–1:00** | Reload the tab (fresh chat). Type and send: `the car shakes at 110 km/h and smells burnt when braking, what is it?` (~7 s) | "Now a problem with no safe answer from text. You told us an AI can misdiagnose, so it doesn't try: no diagnosis, no price, a fixed safety notice the model doesn't write, and a diagnostic appointment with a mechanic." **Capability mapping (diagnosis: never)** |
| **1:00–1:20** | Window B, `/workshop` (Ioana, lead mechanic). Type in the chat and send: `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` (~7 s) | "Back in the workshop, Lift 2 just broke. A mechanic can report it from *Report a problem* on their panel, but can't approve; the lead mechanic does. The server computes a plan that passes every rule (skills, shifts, lift kinds, overlaps) and the agent proposes it." **Agent execution, server-enforced rules** |
| **1:20–1:45** | Point at the line "4 of 6 jobs placed, every move passes the server's checks" and at one customer message on the card. Click **Approve**. Wait for the red band on Lift 2 and "Applied: 4 jobs moved, outage recorded, 3 customer message(s) queued" (~4 s). | "Everything you see in this chat streams over AG-UI: messages, every tool call, and this pause. The run stops until a person decides. The agent drafts each customer message with a placeholder for the name; only the server fills it in, on this card for the lead and in the message once approved. I approve, and only now the board moves." **Human in the loop, AG-UI, GDPR** |
| **1:45–2:15** | Scroll the chat to the options cards (~12 s after Approve). On **J-107 · Ford Focus 2015**, click **Mon 07.12 at 10:30 on L1 with M3 Radu C.** Then click **Approve** on the second card (~7 s), and wait for "Applied: 1 jobs moved, 1 customer message(s) queued" (~8 s). | "Two jobs don't fit today. The agent doesn't force them: it drew these cards with A2UI, from components we registered, with real slots next week. I pick Monday for Dorin's Ford Focus, and that too needs an approval." **A2UI, human in the loop** |
| **2:15–2:40** | Window A, tab `/my-car`. Reload. Point at "From the workshop" and the booking **Mon 7 Dec, 10:30–13:30**. | "Dorin sees it right away: the workshop's message with his name, and the new time. If Monday doesn't suit him, *Ask for another time* opens the front desk, and again only his click moves the booking." **Complete workflow, GDPR** |
| **2:40–3:05** | Window A, tab `/capabilities`. Scroll to "Diagnose a complex or vague fault" and "Approve a re-plan of the workshop's day". | "This is who may do what: customer, mechanic, lead mechanic, agent. It's one file the server checks on every request, and this page renders that same file. The agent may never diagnose, cancel or approve." **Capability mapping** |
| **3:05–3:20** | Window B, tab `/activity`. Reload. | "Every action is logged, the agent's and ours, with references like J-107, never names. The agent never saw Dorin's name, phone or plate." **GDPR, auditability** |
| **3:20–3:30** | Stay on `/activity`. | "So: the agent does the front desk's work, knows when not to answer, and a person approves every change. Questions?" |

## Fallbacks

| Step | If it's slow or fails | Say, and show instead |
| --- | --- | --- |
| Any agent step | No response after 20 s | "The model is thinking; nothing changes without a person's click." Wait 10 more seconds, then use the step's fallback below. Switch to the hotspot only if the page itself doesn't load. |
| Any agent step | A red toast: "The assistant couldn't answer just now" | The run failed: a model error, or the endpoint's limit of 30 agent runs a minute per network. Say "nothing was booked or changed," wait 20 s and send once more; otherwise use the screenshots. If it happens twice on the re-plan, use the scripted fallback (row 1:00). |
| 0:10 bulb | "Slot was just taken" | Click another slot: "the server refused a double booking; that's the point." |
| 0:10 bulb | No card, only text | Send `please show me free times`. If still nothing, move on to the complex problem: it's the more important one. |
| 0:35 complex | The agent writes a cause (a diagnosis) | Say it straight: "it shouldn't do that; that's why prices and bookings only come from the catalog," and show the eval numbers on `/how-it-works`. |
| 1:00 re-plan | No approval card after 20 s, or the agent goes off script | Send it once more. If still nothing: click **AI agent** in the `/workshop` header (it turns into **Scripted fallback on**) and send the same message. Say: "the model isn't answering, so we switch to the scripted fallback: the same server plan, the same approval, no AI model." The chat says so on every step. The approval card comes in ~3 s; after Approve, a second approval card proposes the earliest slot for J-107 and J-112 (instead of the options cards): approve it and go on to My car. Switch back to **AI agent** afterwards. If even that fails: show the screenshots. |
| 1:00 re-plan | "The server rejected this plan" appears | Good news for the demo: "the server refused a move that breaks a rule, and the agent revises." Wait for the card. |
| 1:20 Approve | Board doesn't move after 10 s | Reload `/workshop`: the board reads the database. `/activity` shows the moves too. |
| 1:45 options | No options cards after 20 s | Type `Show the options for the jobs that didn't fit.` If still nothing, show the options-card screenshot and skip to `/capabilities` (also skip My car: Dorin gets no message without this step). |
| 1:45 options | The J-107 card has different times | Pick the first option on the J-107 card, and say that time on My car. |
| 2:15 My car | No message | Reload once. If still nothing, show the My car screenshot; `/activity` shows "Agent moved J-107". |
| 2:40 capabilities | Page doesn't load | Show the table in the README on GitHub. |

## The 8 most likely technical questions

1. **Why is this agent-native and not a chatbot?** The agent does the front desk's work: it triages requests, offers real slots, turns a disruption into an approved re-plan and messages customers. Remove it and the workshop has no front desk.
2. **What if a plan breaks a rule?** The server checks every change against skills, shifts, lift kinds, outages and overlaps and sends problems back to the agent. Nothing reaches the board until the plan passes and the lead mechanic approves it.
3. **What stops the agent, or a customer, from doing something it shouldn't?** The capability table in `capabilities.ts`, checked by the server on every API call and every agent write tool, not by the prompt. The agent has no tool to book, cancel, approve or diagnose; bookings and approvals are a person's click that never passes through the model.
4. **How is GDPR handled?** Agent tools return references (C-1042, J-107) and make, model and year only; no agent tool reads the customers table. Messages use `{{customer_name}}`, filled in by the server after approval, and proposal texts with phones, emails or plates are refused. Known limit: what a customer types reaches the model as typed.
5. **What do AG-UI and A2UI do, and why not A2A?** AG-UI is the event stream between the agents and the browser: messages, tool calls and the approval pause. A2UI lets the agent draw the options cards from components we registered. Our two agents serve different people and never talk to each other, so A2A would add a hop for nothing.
6. **How do you know the agent doesn't diagnose?** We ran 30 labelled messages through the live front desk: 28/30 routed correctly, 4/4 safety cases and 4/4 traps sent to a mechanic, no diagnosis-like phrases. Both misses were the agent asking which car when the customer named a car that isn't on their account: no wrong route, no diagnosis.
7. **What does the agent decide, and what does the server compute?** For a broken lift, the server computes a complete plan that passes every rule, plus real options for the jobs that don't fit (`plan_around_outage`). The agent reads the request (which lift, until when, why), proposes the plan, pauses for approval, draws the options and turns the lead's choice into a new proposal. For other disruptions (a mechanic off sick, a late part) the agent works out the plan and the server checks it; either way, nothing changes until a person approves.
8. **What did you build and what's off the shelf?** Off the shelf: Next.js, shadcn, CopilotKit (agent runtime, AG-UI, A2UI), Claude, Supabase, Vercel. We built the capability table and its enforcement, the planner and plan validation, both agents' tools and rules, the approval flow, the A2UI job card, the board and the mechanic panel.

More answers in [`pitch-outline.md`](pitch-outline.md#likely-judge-questions).

## Rehearsal checklist

Run the full script **3 times on the live site**, with a stopwatch, the Driver and Speaker who will do it on Sunday. Between runs, reset the data with **Reset demo data** on `/workshop` (signed in as the lead mechanic). Fill in the table, then fix the script.

- [ ] Run 1 done, timed, notes written
- [ ] Run 2 done, timed, notes written
- [ ] Run 3 done, timed, notes written
- [ ] Every line fits its time slot; total demo ≤ 3:30
- [ ] Fallback screenshots taken (approval card, board after Approve, options cards, Dorin's My car message, activity log)
- [ ] Hotspot tested: the site loads and the chat answers over it
- [ ] Data reset after the last rehearsal, and the activity log shows only the reset
- [ ] Driver and Speaker both know the fallbacks without reading them

| Run | When | Who drove / spoke | Total time | Re-plan: send → approval card | What broke or was slow | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| 0 (dry run, one person, no speech) | Fri Dec 4, 23:30 | Claude Code for `lupudavidalexandru2006l-svg` | Not timed as a whole | ~4 min 30 s | Re-plan slow (2 server rejections); 2 different options cards; Dorin's job left out | Server-side planner (761c7d4) |
| 0b (dry run, one person, no speech) | Sat Dec 5, 00:13 | Claude Code for `lupudavidalexandru2006l-svg` | ~55 s of agent waiting in total | ~7 s | Nothing broke. The demo data was reseeded at 00:15 during the run, which wiped the bulb booking from step 1 | Nobody uses the live site between the reset and the demo (setup step 1) |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |

**Data dry run 0b left on the live site** (reset it with **Reset demo data** on `/workshop`, or `npm run seed`): the Lift 2 re-plan approved (J-102, J-104, J-111, J-115 moved; Lift 2 out until Dec 10; customer messages queued), and J-107 moved to Mon 7 Dec 10:30 on L1 with a message to Dorin. The bulb booking and the diagnostic redirect from steps 1–2 were made before the 00:15 reseed, so they're gone.

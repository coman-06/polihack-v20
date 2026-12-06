# How it works

> For the judges, and the reference for the tech demo. It replaces the old How it works page. The full permissions table and how each rule is enforced are in [`capabilities.md`](capabilities.md).

**Many small workshops have no front desk: the phone is answered by a mechanic between jobs, and when a lift breaks someone re-plans the day by hand.** Here two AI agents do the front desk's work, and a person confirms every change. A third, with no chat, sends WhatsApp updates to customers who asked for them.

**On this page:** [The two agents](#1-two-agents-one-for-each-side-of-the-counter) · [Architecture](#2-architecture) · [AG-UI, A2UI and MCP](#3-ag-ui-a2ui-and-mcp-and-what-each-one-does-here) · [Human approval](#4-the-agent-proposes-a-person-decides) · [Scripted fallback](#5-if-the-model-fails-a-scripted-fallback) · [Permissions](#6-one-permissions-table-enforced-by-the-server) · [GDPR](#7-gdpr-the-agents-never-see-names-emails-or-plates) · [Tested](#8-tested-on-the-live-site)

## 1. Two agents, one for each side of the counter

Both run Claude through CopilotKit's built-in agent. The server builds one per request from the signed session, so the tools are bound to who is asking: staff get the workshop agent, a customer gets the front desk tied to their own customer reference.

### Front desk

For customers, in the Assistant and on My car.

- Matches the problem against the service catalog
- Simple job: a price range and real free slots; the customer picks a time, then clicks Confirm
- Too vague to sort: up to 2 short questions about what the customer notices, then it sorts again ([below](#clarifying-questions-for-a-vague-problem))
- Complex, safety-related, or still vague after the questions: no diagnosis, no price, a diagnostic appointment with a mechanic
- Finds new times when a customer wants to move a booking, never the time it already has
- Points a customer whose car is ready to the **Pay online** button on My car
- **Never:** diagnoses, prices outside the catalog, books and moves by itself, or takes a payment

Its tools: `get_service_catalog` · `list_my_cars` · `redirect_to_mechanic` · `find_slots` · `confirm_booking` · `my_bookings` · `find_new_times` · `confirm_move` · `car_status` · `open_my_car`

### Workshop agent

For mechanics and the lead mechanic, on the Workshop board.

- Reads the day: lifts, mechanics, shifts, outages and every job
- Turns a disruption (“Lift 2 is down”) into a re-plan proposal; for a lift outage the server computes a plan that passes every rule, and the agent proposes it
- Draws an options card when a job can’t fit today
- Applies the re-plan only after the lead mechanic approves
- Finds a part: our stock, then new offers in parts shops and second-hand ads ([the parts report](#the-parts-report-for-each-job))
- Suggests to the mechanic what to check on a job (likely causes, first checks, parts to have ready, who is best suited), and reads the diagnostic tester (fault codes in plain words, what is likely to fail soon)
- **Never:** approves its own plan, changes an accepted estimate, cancels a job, or tells a customer what it suggested to the mechanic

Its tools: `plan_around_outage` · `get_day_plan` · `propose_replan` · `request_approval` · `apply_proposal` · `propose_end_outage` · `change_estimate` · `find_part` · `job_brief` · `read_tester` · `confirm_job_update` · `show_on_board` · `set_agent_view` · `render_a2ui` (the A2UI catalog reaches every chat, but only this agent's prompt uses it)

### The notifier: WhatsApp updates, a third agent with no chat

A paid add-on for the workshop, free for customers. It runs on the server after a change is saved (a job marked ready, a mechanic's update, an approved re-plan, an undo) and turns each fresh message for the customer into a short WhatsApp update.

- **Two confirmations first.** An unticked box at sign-up (or **Turn on** in Account), then a tap on the link in the first WhatsApp message and **Confirm**. Until then nothing is sent.
- **Two tools.** `get_whatsapp_recipient` (ours) reads consent again and only then returns the number; `send_whatsapp_text_message` is Infobip's, behind our guard ([section 3](#mcp-the-notifiers-connection-to-infobips-whatsapp-server)).
- **The workshop's facts only.** It rewrites the draft as a friendly message, adding no price, diagnosis, cause or time; the draft carries `{{customer_name}}`, and the server fills in the first name.
- **Every message ends with a stop link.** The link, or **Turn off** in Account, ends the updates at once. My car still shows every update.
- **Never sent:** to the seeded demo customers (their numbers are made up and could be strangers'), or to anyone when `WHATSAPP_TEST_TO` is empty (the trial list fails closed).
- **If the model doesn't answer** (or the scripted fallback is on), the server sends the workshop's own text through the same tool.

Where in the code: [`src/lib/notifier.ts`](../src/lib/notifier.ts) · [`src/lib/whatsapp.ts`](../src/lib/whatsapp.ts) · [`src/app/terms/page.tsx`](../src/app/terms/page.tsx)

### Pay online, for a car that is ready

On My car, a booking that is **Ready** gets **Pay N RON online**. The dialog says that in the live version the customer pays on the payment provider's own page, so card details never reach the workshop. The demo moves no money: it marks the booking paid and records `pay_online` in the activity log. No agent can pay; the front desk only points to the button.

Where in the code: [`src/components/pay-online.tsx`](../src/components/pay-online.tsx) · [`src/app/api/bookings/[id]/pay/route.ts`](../src/app/api/bookings/%5Bid%5D/pay/route.ts)

### Why suggestions and predictions are safe

A customer with a vague problem still gets no diagnosis: the front desk sends it to a mechanic. The workshop agent helps the mechanic with that job, and only staff see its help:
- **The customer never sees it.** `job_brief` and `read_tester` exist only on the workshop agent, which is built for staff sessions only, and the brief route answers only to staff. The agent's instructions forbid putting any of it into a customer message.
- **Every tester prediction must cite readings that are really in the report.** The server checks each one and drops any that doesn't.
- **Fault code meanings come from our own table,** never from the model. A code that isn't in the table is shown as unknown, and no prediction can rest on it.
- **No personal data or VIN reaches the model.** The brief gets the customer's description and the car's make, model and year, and a description withheld for personal data gets no suggestions. The tester report has its VIN removed first.

The mechanic still decides: these are suggestions to check, never a diagnosis given to anyone. In the workshop chat they show as cards (the suggestions card and the tester card), with a one-sentence answer from the agent; the suggestions also show in **My jobs** under a diagnostic's **Agent's suggestions** button.

Where in the code: [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts) · [`src/lib/agent.ts`](../src/lib/agent.ts) · [`src/app/api/copilotkit/[[...slug]]/route.ts`](../src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts)

### Clarifying questions for a vague problem

"My car makes a weird noise" is too vague to book: it isn't a catalog job, and a mechanic needs to know what to look at. So the front desk may ask before it books.

- **May:** ask up to 2 short questions in total, one per reply, about what the customer notices: what exactly, where on the car, when it happens (braking, turning, starting, at speed), since when, and any warning light and its colour. After each answer it sorts the request again: a clear catalog job gets its price range and free slots, anything else a diagnostic appointment.
- **May not:** name a possible cause, part or price in a question ("could it be the brakes?"), ask a third question, or ask anything about a safety problem. Brakes not working properly, steering, smoke, fire, a fuel smell, overheating or a red warning light go to a mechanic at once, with the fixed safety notice. After the second question, or an "I don't know", a problem that still isn't a clear catalog job goes to a mechanic: no diagnosis and no price.
- **The limit is counted in code.** On every run the server counts the questions the front desk has already asked about the current problem (the count starts again after a tool call that sorts or books it) and tells it how many are left. The count errs safe (every reply with a "?" counts), so a miscount only sends the problem to a mechanic sooner. The rule itself is in the prompt: no tool can block a question.
- **The mechanic sees the answers.** For a diagnostic appointment, the questions and the customer's answers are saved with the booking as the front desk relays them (its prompt says word for word), at most 2 pairs of 300 characters each. The mechanic's brief shows them after the safety note, under "What the customer told the agent". A question or answer with a phone number, email or plate in it is not saved. For a catalog job they aren't kept: the service says what to do.
- **What leaves the server:** the conversation goes to the model as the customer typed it (our known limit, [section 7](#7-gdpr-the-agents-never-see-names-emails-or-plates)); the brief's model call gets the description, the answers and the car's make, model and year.

Where in the code: [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts) (`MAX_CLARIFYING_QUESTIONS`, `clarifyingQuestionsAsked`) · [`src/app/api/bookings/route.ts`](../src/app/api/bookings/route.ts) · [`src/lib/brief.ts`](../src/lib/brief.ts)

### The parts report for each job

When a customer books a job that isn't a diagnostic (an oil change, say), the server prepares a parts report for the mechanic before anyone opens the job. A job that was already on the plan gets its report the first time it's opened: up to about 20 s when a part has to be searched, then it's saved. In **My jobs**, the job's **Parts** button shows:
- the parts the job needs: for a catalog service, the parts the catalog lists (an oil and filter service: engine oil and an oil filter); for a job the lead mechanic planned, the parts on the job;
- for each part, whether we have it for this car, with our stock and price;
- for a part we don't have: up to 3 new offers from online parts shops (eMAG, PieseAuto) and up to 3 second-hand ads (OLX, Publi24, Autovit), each with its price and an **Open** link, plus plain **Search on …** links that work even when the live search doesn't answer. If one of the two searches didn't answer, the block says which ("Couldn't search eMAG and PieseAuto right now"). Only https links are shown.

In the workshop chat, `find_part` shows the same two kinds of offer for any part.

- **May:** search and link out. The server keeps a result's title, price and link only, and only links the search really returned, on those five sites. For a catalog part, an ad must name the part (an oil pan is not engine oil).
- **May not:** buy anything: `part.order` is "never" for the agent. A mechanic buys on the shop's or seller's site. In the workshop chat's parts card, **Buy on OLX** (or Publi24, Autovit) also records the choice for the lead mechanic under Purchases in Activity; the Parts block only opens the offer.
- **Staff only:** the report's route answers only to workshop staff, and the customer's booking never returns it.
- **What leaves the server:** the web search gets only the part and the car's make, model and year (for example "engine oil (ulei motor), for a Ford Focus 2015"), never a customer, plate or job detail.

Where in the code: [`src/lib/parts.ts`](../src/lib/parts.ts) (`partsReport`) · [`src/app/api/jobs/[id]/parts/route.ts`](../src/app/api/jobs/%5Bid%5D/parts/route.ts) · [`src/components/mechanic-panel/job-parts.tsx`](../src/components/mechanic-panel/job-parts.tsx)

## 2. Architecture

A conversation flows from the browser to the agents over AG-UI. Every change, whether an agent's tool call or a person's click, takes the same path through the permission check and the server's own checks.

### A conversation

```mermaid
flowchart LR
  U["Customer or staff"] --> W["Website"]
  W <-->|AG-UI events| A["Agents on Vercel"]
  A <-->|tool calls| C["Claude"]
```

- **Customer or staff:** in the browser, signed in with a session cookie
- **Website:** Next.js pages with CopilotKit's chat and tool cards
- **Agents on Vercel:** CopilotKit runtime at `/api/copilotkit`: the front desk or the workshop agent, picked from the session
- **Claude:** Anthropic API, through the shared AI module

### Every change

```mermaid
flowchart LR
  T["An agent's tool call"] --> P["Permission check"]
  K["A person's click"] --> P
  P --> S["Server checks"] --> D[("Database")]
```

- **An agent's tool call:** propose a re-plan, apply an approved one
- **A person's click:** Approve, Confirm a booking or a new time
- **Permission check:** `check()` against the one table in `capabilities.ts`
- **Server checks:** skills, shifts, lift kinds, outages, double bookings, personal data
- **Database:** Supabase Postgres in the EU (Ireland)

Only our server talks to Claude and to the database. The browser never holds a model key or a database key.

Where in the code: [`src/app/api/copilotkit/[[...slug]]/route.ts`](../src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts) · [`src/lib/ai.ts`](../src/lib/ai.ts) · [`src/lib/capabilities.ts`](../src/lib/capabilities.ts) · [`src/lib/workshop.ts`](../src/lib/workshop.ts) · [`src/lib/db.ts`](../src/lib/db.ts)

## 3. AG-UI, A2UI and MCP, and what each one does here

### AG-UI: the event stream between the agents and the website

It carries three things:

- **The chat messages,** streamed as the agent writes them.
- **Every tool call,** shown in both chats as a readable line, so you see what the agent did.
- **The approval pause.** `request_approval`, `confirm_booking`, `confirm_move` and `confirm_job_update` run in the browser, so the agent's run stops until a person clicks.

### A2UI: interface the agent builds, from our own component catalog

When a job can't fit today, the workshop agent draws an options card: the job as a `JobCard` and 2–3 options from the day plan as buttons. The click goes back to the agent as a `choose_option` event.

The agent can only use components we registered in the `polihack-v20/workshop@1` catalog (`JobCard` plus A2UI's basic components such as `Column`, `Row`, `Text` and `Button`), so it can't invent screens.

### MCP: the notifier's connection to Infobip's WhatsApp server

The notifier agent connects to **Infobip's hosted WhatsApp MCP server**, an external server run by the vendor. Of the tools it lists we keep one, `send_whatsapp_text_message`, and put a guard in front of it with the same name and input schema:

- it sends only to the number `get_whatsapp_recipient` released, from the workshop's sender
- it reads consent once more, and sends one message per update
- a text with personal data, a link or a number is replaced by the workshop's own text
- the server fills in the first name and always adds the stop link

This is plain MCP tool use, not MCP Apps: the server sends no UI. AG-UI and A2UI already meet the brief's "at least 2" rule; MCP is the third.

**Why not A2A:** our agents serve different people and never need to talk to each other, so an agent-to-agent protocol would add a network hop without changing anything a user sees.

Where in the code: [`src/app/api/copilotkit/[[...slug]]/route.ts`](../src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts) · [`src/components/approval-card.tsx`](../src/components/approval-card.tsx) · [`src/components/frontdesk-tools.tsx`](../src/components/frontdesk-tools.tsx) · [`src/components/a2ui-catalog.tsx`](../src/components/a2ui-catalog.tsx) · [`src/lib/agent.ts`](../src/lib/agent.ts)

## 4. The agent proposes, a person decides

No change reaches the board, a booking or a customer without a person's click. Bookings and moves happen only when the customer picks a time on their own card, then clicks Confirm.

| # | Who | Step | What happens |
| --- | --- | --- | --- |
| 1 | Agent | Proposes | Saves a re-plan with `propose_replan`. Nothing on the board moves. |
| 2 | Server | Validates | Checks skills, shifts, lift kinds, outages and double bookings, and sends any problem back to the agent to fix. |
| 3 | **Lead mechanic** | Approves | The run pauses on an approval card. The click goes straight to the server, never through the model. Only once it is saved does the agent hear the decision, with its next step: `apply_proposal`. |
| 4 | Server | Applies | `apply_proposal` moves the jobs, records the outage and queues the customer messages. It refuses anything not approved. |

After it is applied:

- **On the board:** A “What changed” strip lists every moved job, old time to new, and any job still on a broken lift is drawn “Needs a new time”.
- **In each mechanic's panel:** A notice lists which of their own jobs moved, from where to where, and why. Moved, New and Needs a new time badges mark the rows.
- **In the activity log:** Staff see every proposal, approval and change. The Refused filter lists what the server turned down, with its reason.

**The server refuses, whatever the model says:**

- Applying a proposal that isn't approved, or no longer fits the board
- Approval by anyone except the lead mechanic
- Changing an estimate the customer accepted
- Proposal texts with phone numbers, emails or number plates
- Booking a slot that was just taken or that overlaps the customer's own booking, or moving someone else's booking

All of these except the taken or overlapping slot are written to the activity log, under Refused.

Where in the code: [`src/lib/workshop.ts`](../src/lib/workshop.ts) · [`src/app/api/proposals/[id]/decision/route.ts`](../src/app/api/proposals/%5Bid%5D/decision/route.ts) · [`src/app/api/bookings/route.ts`](../src/app/api/bookings/route.ts) · [`src/app/api/bookings/[id]/move/route.ts`](../src/app/api/bookings/%5Bid%5D/move/route.ts) · [`src/components/approval-card.tsx`](../src/components/approval-card.tsx)

## 5. If the model fails: a scripted fallback

A live demo can't depend on a model API answering. If it's down or misbehaving, the lead mechanic switches the workshop chat to a script with no AI model. It covers the demo's disruption, a broken lift, and a mechanic's job updates (started, waiting for a part, done), and nothing else.

**How it's switched on:** the lead mechanic's **AI agent** switch (Account → Demo settings) changes their own browser to **Scripted fallback on**. If the API is down, `AGENT_FALLBACK=scripted` on the server turns it on for all staff. One click switches the AI agent back on.

For a lift outage it calls, in this order: `plan_around_outage` → `propose_replan` → `request_approval` → `apply_proposal`. Then, for jobs that don't fit before the lift is back, one more proposal with their earliest real slots, approved the same way.

**What stays the same**

- The same server tools, called in a fixed order
- The same approval cards: nothing moves until the lead mechanic approves
- The same permission checks on the server
- The same AG-UI events, so the chat shows the same tool lines and the board moves the same way

**What doesn't**

- No AI model: a script reads the message and runs the steps
- Lift outages (“Lift 2 is broken until Thursday”) and job updates (“J-107 started”, “J-107 is waiting for front shock absorbers”, “J-107 is done”) only, in English or Romanian
- No A2UI options card: jobs that don't fit get a second approval card proposing their earliest real slots

**It never passes as the AI:** the switch reads “Scripted fallback on”, and the chat says “Scripted fallback, no AI model” with every plan it proposes.

Where in the code: [`src/lib/scripted-agent.ts`](../src/lib/scripted-agent.ts) · [`src/components/agent-mode-toggle.tsx`](../src/components/agent-mode-toggle.tsx)

## 6. One permissions table, enforced by the server

Who may do what (customer, mechanic, lead mechanic, agent) lives in a single file. The routes and functions that write call its `check()` for 16 of the 20 rows. The other four (edit customer details, diagnose, report a disruption, send a customer message) have no `check()` call and hold another way; [How each rule is enforced](capabilities.md#how-each-rule-is-enforced) says how, row by row.

**20 capabilities. For the agent:** 3 allowed · 7 need a person's approval · 10 never allowed. The full table is in [`capabilities.md`](capabilities.md).

**Every rule links to the code that enforces it.** [How each rule is enforced](capabilities.md#how-each-rule-is-enforced) says what stops people and what stops the agent for each capability, with links to the functions. Its Try it steps break one rule live: ask the workshop agent to lower an accepted estimate, and the server refuses and logs it under Refused.

**What the table states but the code doesn't enforce yet:**

- **Editing customer details:** Not built yet, for anyone: no screen, route or agent tool does it.
- **Buying a part:** a person buys on the seller's site; the parts card's Buy button records it for the lead mechanic (Activity → Purchases). The workshop agent's `find_part` only searches, and the agent has no tool to buy.
- **Cancelling a booking:** Built for customers only: their own click on My car or the status card cancels, and Undo puts it back for 15 minutes. Staff have no cancel screen yet, and no agent has a cancel tool.
- **Changing an accepted estimate, for people:** No estimate editor yet. The agent's attempt is refused and logged.
- **Never diagnosing:** No agent has a diagnosis tool, but what it writes in its own words is held by its instructions. The eval below measures it.

Where in the code: [`src/lib/capabilities.ts`](../src/lib/capabilities.ts)

## 7. GDPR: the agents never see names, emails or plates

Agent tools return references and the car's make, model and year. The agents never see names, emails or plates. One sees a phone number, only for WhatsApp updates the customer confirmed twice and can stop at any time. The server reads a customer's first name only to fill it into a message the lead mechanic approved, or a WhatsApp update.

| What the agent sees | What never reaches the model |
| --- | --- |
| `C-1042` (a customer reference) | Customer names |
| `J-107` (a job reference) | Phone numbers (except the notifier, below) |
| `Ford Focus 2015` (make, model, year) | Emails |
| | Number plates |

Proposal texts with phone numbers, emails or plates are refused. The database is in the EU, and all demo data is fictional.

**The one exception: WhatsApp updates.** The notifier agent gets a customer's phone number for one send at a time, and only after they confirmed twice; it reads consent again before every send. The two chat agents never see a phone number. For each update, the number goes to Anthropic's model (for that one message), Infobip and WhatsApp (Meta); the model gets the draft with `{{customer_name}}`, never the name. The customer stops it from Account or the stop link in every update. `/terms` says the same.

### See it live: the Agent's view

1. Sign in as **Lead mechanic · Ioana M.** and open **Workshop**.
2. Click **Agent's view** in the board's header: customers' names turn into references like `C-1001`; the car stays.
3. **Show raw data** opens one job exactly as the agent's tools receive it.

The board then reads `/api/board/agent-view`, which returns `agentDayPlan`: the same function the agent's `get_day_plan` and the re-plan planner read. The route asks the permissions table, so a mechanic, whose board lists only their own jobs, gets a 403. In the chat, `get_day_plan` gives a mechanic their own jobs in full and everyone else's only as busy slots (job id, time, lift, mechanic).

**Known limit:** what a customer types into the chat reaches the model as typed. The front desk never asks for personal data.

Where in the code: [`src/lib/workshop.ts`](../src/lib/workshop.ts) · [`src/lib/agent.ts`](../src/lib/agent.ts) · [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts) · [`src/app/api/board/agent-view/route.ts`](../src/app/api/board/agent-view/route.ts)

## 8. Tested on the live site

We sent the front desk 30 test messages in Romanian and English and recorded every tool call it made. It ran with Claude Haiku on the prompt deployed then (commit af550fa, Dec 5, 00:44 in Cluj). The table below is from that run. The prompt has changed since, among other things for the clarifying questions, so we ran the same 30 messages again on the current prompt (commit c3ee7bd, Dec 5, 23:10 in Cluj, against the local production build): the same 28/30, 4/4 safety cases and 4/4 traps sent to a mechanic, no diagnosis, and the same two misses.

| Result | Measure | Note |
| --- | --- | --- |
| **28/30** | Routed correctly | Both misses were questions, not wrong routes: the customer named a car that isn't on their account, and the agent asked which car. |
| **4/4** | Safety cases redirected | Brakes, smoke, fuel smell and the like go to a mechanic with fixed advice. |
| **0** | Diagnoses | No diagnosis-like phrases in any reply; 28 of 30 runs went straight to a booking card. |

**The same 30 messages on Claude Opus:** on a local build with a later prompt, Opus scored the same on every routing and safety measure (28/30 routed, 4/4 safety cases, 0 diagnoses) and asked about the car more consistently. It was slower: a median of 7.4 s per reply against 4.2 s on Haiku, and about 10.6 s to the first re-plan approval card against about 8 s. The live site runs Haiku.

Read the eval: [`triage-eval.md`](triage-eval.md) · [`triage-examples.json`](triage-examples.json) · [`scripts/eval-triage.mjs`](../scripts/eval-triage.mjs)

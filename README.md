# Workshop desk

An agent-native website for an independent car repair workshop with no front-desk advisor.
An AI agent offers price ranges and free slots for simple jobs, and sends anything complex to a mechanic without guessing.
When a lift breaks, it re-plans the day. A human confirms every change. The agents never see customers' names, emails or plates; one server-side agent sees a phone number, only for WhatsApp updates the customer confirmed twice and can stop at any time.
Built in 48 hours at PoliHack v.20 (WebDev with AI category, Dec 4–6, 2026).

> [!TIP]
> **A 2-minute tour, once it runs locally:** see [Run locally](#run-locally).
>
> Demo accounts, one click each on `/sign-in`: **Demo customer · Dorin** (a Ford Focus), **Mechanic · Andrei P.**, **Mechanic · Radu C.** (he works on Dorin's Ford Focus today) and **Lead mechanic · Ioana M.**
>
> 1. Sign in as **Demo customer · Dorin**. On the **Assistant** tab, send `mi s-a ars becul de la stop` (or click a suggestion): the agent shows a price range and free slots on a booking card. You pick a time, then click **Confirm**; don't confirm here, because that books a real slot in the shared demo. Ask `What's the status of my car?` for the status card.
> 2. Reload the page for a fresh chat and send `the car shakes and smells burnt when braking`: no diagnosis and no repair price. It shows a fixed safety notice and offers a diagnostic appointment with a mechanic.
> 3. Click **Sign out** and sign in as **Lead mechanic · Ioana M.** On `/workshop`, look at the day's board: lifts, mechanics and every job. Then click **Agent's view** in the board's header: the same day, drawn from exactly what the agent's tools receive, with references like `C-1001` instead of names. It only reads; click it again to switch back.
> 4. Open [`docs/capabilities.md`](docs/capabilities.md): who may do what, and what the agent may never do. The server enforces this same table, and under it, **How each rule is enforced** links each rule to its code.
> 5. Open `/activity`: every proposal, approval and change, and under **Refused**, what the server turned down and why.
>
> A re-plan (`Lift 2 is broken until Thursday` in the workshop chat, then **Approve**) changes the shared demo day for everyone. If you try it, click **Undo** under the applied change, or put the whole day back with **Reset demo data** on `/account` (lead mechanic only).

**Contents:** [Purpose](#purpose) · [Capability mapping](#capability-mapping) · [Agent execution](#agent-execution) · [Interoperability: AG-UI, A2UI and MCP](#interoperability-ag-ui-a2ui-and-mcp) · [Architecture](#architecture) · [GDPR by design](#gdpr-by-design) · [Testing](#testing) · [Tech stack](#tech-stack) · [Run locally](#run-locally)

<!-- screenshot: board after re-plan -->

## Purpose

### The problem, and how it's solved today

Small independent workshops often have no front desk. The phone is answered by a mechanic between jobs, and bookings live in a notebook, a wall calendar or workshop software. When a lift breaks or a mechanic is out, someone works out by hand which jobs move, then phones every customer. Booking platforms let people pick a time online, but none of the tools we found decides what moves and asks a human to approve ([our research](docs/research.md)).

- In the US, auto repair businesses drop the ball on **nearly 30%** of calls from customers asking for service, and **68%** of callers who don't get through on the first try don't call back (8.7 million calls to 11 brands, 2019). [Marchex, via Auto Service World](https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/)
- Romanian drivers use online booking when it exists: **65+ online bookings a day** in BMW's Romanian service network. [Newsweek România](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume)

### What the app does

- **Customers** start on the home page (`/`), sign in (`/sign-in`) and land on the **Assistant** tab (`/assistant`): they describe the problem in their own words to the front-desk agent (or click a suggestion), then pick a time on its card and click **Confirm**. If the problem is too vague to sort, the agent may first ask up to 2 short questions about what they notice, never a cause, part or price. A booking or a move can be undone from the card for 15 minutes. Asking for the status shows a **car status card** (Booked, In the workshop, Waiting for parts, Ready). Each booking also has a **live timeline** on the server: booked, moved, started, waiting for a part, the mechanic's updates, ready. `car_status` returns its newest steps, and `GET /api/bookings/[id]/timeline` returns all of them (My car and the status card draw it). On **My car** (`/my-car`) they see their bookings and the workshop's messages, ask for another time, or **Cancel** a booking (with **Undo**). When their car is ready, **Pay N RON online** opens a dialog: in the live version the customer pays on the payment provider's own page, so card details never reach the workshop; the demo moves no money and records `pay_online` in the activity log. The agent never pays: it only points to the button.
- **WhatsApp updates** (a paid add-on for the workshop, free for customers): an optional, unticked box at sign-up (or **Turn on** in **Account**) sends a WhatsApp message with a link; a tap and **Confirm** turn the updates on. From then on, the workshop's messages (ready for pickup, a mechanic's update, a moved booking after a re-plan) also arrive on WhatsApp, each with a stop link. **Turn off** in Account or the stop link ends them at once; My car still shows every update.
- **Mechanics** see their own jobs in a panel on `/workshop`, mark them started, **Waiting for parts** or done (done queues a "ready for pickup" message; **Undo** steps a status back one step), send the customer an update (**Update the customer**), and report a problem from a dialog ("Lift 2 is broken", "running 30 minutes late", "parts didn't arrive") that goes to the workshop agent. After a re-plan, their panel says which of their own jobs moved, from where to where, and why. On a job that isn't a diagnostic, **Parts** shows the parts it needs, our stock for that car and, for a part we don't have, new offers from parts shops (eMAG, PieseAuto) and second-hand ads (OLX, Publi24, Autovit) with links; on a diagnostic, **Agent's suggestions** shows the agent's suggestions and, after the safety note, the customer's words; when the front desk asked questions, the brief shows the customer's words with its questions and their answers. They can also ask the workshop agent to find a part, to **suggest** what to check on a job (`job_brief`: likely causes, checks, parts we stock to have ready, the best-suited mechanic; staff only, the customer never sees it) or to **read the diagnostic tester** (`read_tester`: the fault codes in plain words and what is likely to fail soon, each prediction tied to readings in the report). The board marks jobs **waiting for parts**.
- **The lead mechanic** sees the whole board, including customers' names, approves or rejects every re-plan the agent proposes, and can **Undo** an applied re-plan, in the chat or on the board's "What changed" strip. "Lift 2 is fixed" ends an outage the same way: a proposal, an approval, and an undo. The **Agent's view** switch on the board shows the same day as the agent receives it (see [GDPR by design](#gdpr-by-design)).
- **The lead mechanic** has the **Activity** tab (`/activity`): every proposal, approval, change and refusal, by references only, with filters for All, Agent, People, Purchases and Refused. A mechanic has no tab for it, but the page and its API answer any signed-in staff member. Staff also get the workshop agent full-page on the **Assistant** tab.
- **The lead mechanic's Account** (`/account` → **Demo settings**) has **Reset demo data** and the switch to a **scripted fallback** with no AI model, if the model API fails during the demo (see [Agent execution](#agent-execution)).
- **Judges and visitors** can read [How it works](docs/how-it-works.md) (the agents, the protocols, the approval flow, GDPR) and [Who may do what](docs/capabilities.md) (the capability table and how each rule is enforced).
- **The agent** does the front desk's work: it sorts requests, finds free slots, re-plans the day, drafts the customer messages and searches for parts. For mechanics it suggests what to check and reads the diagnostic tester. It never gives a customer a diagnosis, never orders, cancels or takes a payment, and never sees personal data; the one exception is the WhatsApp notifier, which gets a phone number for updates the customer confirmed twice.
- **The notifier agent** (server-side, never in a chat) turns each of the workshop's messages into a WhatsApp update for a customer who confirmed twice, and sends it through Infobip's WhatsApp MCP server. It is the only agent that ever gets a phone number, one send at a time.

#### Workflow 1: a customer request, with the diagnosis failsafe

1. The customer describes the problem. The agent reads the service catalog.
2. **Simple** (exactly one catalog service, such as an oil change or a bulb, and no other symptom): the agent shows the price range and real free slots.
3. **Too vague to sort** ("it makes a weird noise"): the agent may ask up to 2 short questions, one at a time, about what the customer notices (what, where, when, since when), never a cause, part or price, and then sorts again. A safety problem gets no questions.
4. **Complex, safety-related, or still vague after the questions** (a noise, a smell, a warning light, several problems at once): the agent gives **no diagnosis and no price**. It calls `redirect_to_mechanic` and offers a diagnostic appointment. If brakes, steering, smoke, fuel smell, overheating or red warning lights are mentioned, the app shows fixed safety advice that the model doesn't write.
5. The customer picks a time, then clicks **Confirm** (the button names the chosen day and time). Only that click books the job; the agent has no booking tool. If the booking fails, the card says so and offers **Try again**. If none of the times work, the agent looks for later ones.
6. The mechanic is ready before the car arrives: a diagnostic's brief shows the customer's words (when the front desk asked questions, the brief shows the customer's words with its questions and their answers); any other job gets a parts report (stock, and where to buy what's missing). Nothing is bought in the app.

#### Workflow 2: a disruption, a re-plan, an approval, the customer told

1. A mechanic or the lead mechanic reports a disruption, in the workshop chat or with the mechanic panel's **Report a problem**. Only the lead mechanic's own chat can approve the plan: when a mechanic reports, the agent saves a proposal that the mechanic can't open or approve, there is no list of waiting proposals yet, and the lead mechanic reports the problem again in their own chat to act on it.
2. For a lift outage, the agent calls `plan_around_outage`: the server places every job it can on another lift (same day, same mechanic first, the nearest later time), checks the result with the same rules as any proposal, drafts the customer messages, and lists the jobs that don't fit with up to 3 real options each. For other disruptions the agent reads the day (`get_day_plan`) and works the plan out itself.
3. The agent saves the proposal (`propose_replan`). The server checks every change (skills, shifts, lift kind, outages, overlaps) and returns problems for the agent to fix.
4. The run **pauses** on an approval card (`request_approval`). The lead mechanic approves, rejects, or leaves out single changes. On the live site the card is up about 7 seconds after "Lift 2 is broken until Thursday" ([demo script](docs/demo-script.md)).
5. The decision reaches the agent only after the server has saved it, and the answer names the next call (`apply_proposal` with the proposal id), so the run doesn't stop at the approval. Only after approval does the agent call `apply_proposal`: the board animates to the new plan, the lift outage is recorded, and the server fills each customer's first name into the agent's draft and queues the message.
6. For each job that didn't fit, the agent draws an options card (A2UI) with its options as buttons. A click sends the choice back to the agent, which proposes that move the same way (approval, then apply).
7. The customer sees the new time and the message on **My car**. If it doesn't suit them, **Ask for another time** opens the front desk: it finds the booking (`my_bookings`), looks up free times (`find_new_times`, never the booking's current time) and shows a card (`confirm_move`). The customer picks a time, then clicks **Confirm**; only that click moves the booking.

## Capability mapping

Who may do what: 20 capabilities. The agent is **allowed** 3, **needs approval** for 7 and may **never** do 10. **Own only** = only their own car, booking or job. **Needs approval** = the agent may only propose; a human confirms.

| Capability | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| See customer personal data (name, phone, email, plate) | Own only | No | Yes | **Never** (sees references such as C-1042 only, GDPR; the one exception is notify.whatsapp) |
| Create or edit customer details | Own only | No | Yes | **Never** |
| See jobs and the workshop board | Own only | Own only | Yes | **Allowed** (customers as references only) |
| Book a simple job from the service catalog | Own only | No | Yes | **Needs approval** (offers a price range and slots; the customer confirms) |
| Book a diagnostic appointment with a mechanic | Own only | No | Yes | **Needs approval** (used for every complex or vague problem; the customer confirms) |
| Move an appointment | Own only | No | Yes | **Needs approval** (the customer confirms the new time) |
| Diagnose a complex or vague fault | No | Yes | Yes | **Never** (redirects to a mechanic instead of guessing) |
| Suggest likely causes and checks to the mechanic | No | Yes | Yes | **Allowed** (staff only; the customer never sees the suggestions) |
| Report a disruption (lift down, delay, absence) | No | Yes | Yes | **Never** |
| Mark a job as started, waiting for parts or done | No | Own only | Yes | **Needs approval** (the mechanic tells it in the chat and confirms on a card; the customer sees each step live) |
| Send the customer an update on their car | No | Own only | Yes | **Needs approval** (in the mechanic's own words; they confirm the exact text on a card) |
| Re-plan the workshop's jobs | No | No | Yes | **Needs approval** (the lead mechanic approves) |
| Buy a part from a second-hand ad | No | Yes | Yes | **Never** (finds parts in our stock, new offers in parts shops and second-hand ads, and links to them; a person buys on the seller's site, and the app records a second-hand buy for the lead mechanic) |
| Send a customer message | No | No | Yes | **Needs approval** (drafts with `{{customer_name}}`; sent when the change is approved) |
| Send WhatsApp status updates | Own only | No | No | **Allowed** (only after the customer confirmed twice; gets the phone number for that one send; stops on opt-out) |
| Change an estimate the customer accepted | No | No | Yes | **Never** |
| Cancel a booking | Own only | No | Yes | **Never** (only a person's click cancels; it can be undone for 15 minutes) |
| Pay online for a car that is ready | Own only | No | No | **Never** (only the customer's own click pays; card details stay with the payment provider and never reach the agent) |
| Approve a re-plan of the workshop's day | No | No | Yes | **Never** |
| Reset the demo data to the starting day | No | No | Yes | **Never** |

The table lives in one file, [`src/lib/capabilities.ts`](src/lib/capabilities.ts). The API routes that write and the agent's write tools call its `check()` for 16 of the 20 rows, and the screens ask it too before they show a button (Agent's view, Undo, Move, Cancel). Four rows have no `check()` call (edit customer details, diagnose, report a disruption, send a customer message); the list below and `docs/capabilities.md` say how they hold.

**How each rule is enforced:** [`docs/capabilities.md`](docs/capabilities.md#how-each-rule-is-enforced) lists every rule with what stops people and what stops the agent, and links to the function that enforces it. Its **Try it** steps show one refusal live: as the lead mechanic, ask the workshop agent to lower an accepted estimate (`Lower the estimate of J-104 to 100 RON.`). The server refuses, and `/activity` lists it under **Refused**.

**What the table describes but the code doesn't enforce yet.** That document says so too:
- **Not built yet, for anyone:** editing customer details after sign-up. No screen or route does it, and neither agent has a tool for it.
- **Buying a part** happens on the seller's site, never in the app: the parts card's **Buy on OLX** (Publi24, Autovit) button opens the ad and records the purchase for the lead mechanic under **Purchases** in Activity. The agent's `find_part` only searches.
- **Cancelling is built for customers only:** their own click on My car or the status card cancels, and **Undo** puts it back for 15 minutes. Staff have no cancel screen yet.
- **Booking and moving are built for customers only too:** the table allows the lead mechanic, but the booking and move routes accept only a customer's session. The lead mechanic moves a job through a re-plan they approve.
- **No estimate editor for people yet.** The agent's side is enforced: `change_estimate` is always refused, and a try on an accepted estimate is logged as refused.
- **The diagnosis ban:** no agent has a diagnosis tool, and complex problems go to `redirect_to_mechanic`. What the agent writes in its own words is held by its instructions only, and [the eval](docs/triage-eval.md) measures it (0 diagnoses in 30 messages).

## Agent execution

There are two chat agents, plus a third that never chats (the notifier, below). Each chat agent is built per request from the signed session cookie, so its tools are bound to who is asking: staff get the workshop agent, a customer gets the front desk bound to their own customer id, and a visitor who isn't signed in only gets a prompt to sign in ([`route.ts`](src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts)).

**Workshop agent** (staff, [`src/lib/agent.ts`](src/lib/agent.ts)):

| Tool | Runs on | What it does |
| --- | --- | --- |
| `plan_around_outage` | Server | For a lift that's out of service: computes a complete re-plan (every affected job that fits, same day and same mechanic first), checks it with the same rules as `propose_replan`, drafts the customer messages, and returns the jobs that don't fit with up to 3 real options each. Nothing changes yet. |
| `get_day_plan` | Server | Reads lifts, mechanics (skills, shifts), outages and every job. Customers appear as references only. |
| `propose_replan` | Server | Saves a proposal. Nothing on the board changes. The server checks skills, shifts, lift kind, outages and overlaps, and refuses texts containing phone numbers, emails or plates. |
| `request_approval` | Browser | Shows the proposal to the lead mechanic and **pauses the run** until they decide. |
| `apply_proposal` | Server | Applies an approved proposal: moves the jobs, records the outage, queues the messages. |
| `propose_end_outage` | Server | "Lift 2 is fixed": saves a proposal that ends the lift's outage, approved and applied the same way. Jobs moved off the lift stay where they are. |
| `change_estimate` | Server | Always refused. On an accepted estimate the refusal is logged, which shows the permission table at work in the demo; one not yet accepted is left to the lead mechanic. |
| `find_part` | Server | Our stock, then new offers in parts shops (eMAG, PieseAuto) and second-hand ads on OLX, Publi24 and Autovit, shown as a parts card with links. The web search gets only the part and the car's make, model and year; sellers' contact details are removed. Nothing is bought or ordered. |
| `job_brief` | Server | Suggestions for the mechanic on a job, usually a diagnostic appointment: likely causes, what to check first, parts we stock that fit the car, the best-suited mechanic and a safety note. Written from the customer's description and the car's make, model and year; staff only. |
| `read_tester` | Server | Reads the diagnostic tester (OBD-II) on a job's car, or a report a staff member pasted: fault codes in plain words from our own code table, and what is likely to fail soon. The server keeps only predictions that cite readings really in the report. |
| `show_on_board` | Browser | Switches the board to a day, or rings jobs or a lift for 15 seconds. |
| `set_agent_view` | Browser | Lead mechanic only: turns the board's Agent's view on or off. |
| `confirm_job_update` | Browser | A mechanic's live update (started, waiting for a part, done, or a note for the customer) as a card; only the mechanic's **Confirm** saves it, through the same routes as the mechanic panel. |
| `render_a2ui` | Runtime, drawn in the browser | Added by CopilotKit's A2UI middleware. The catalog is registered once for the whole site (`src/app/providers.tsx`), so the front desk's runs carry it too, but only this agent's prompt uses it: it draws an options card when a job can't fit (see Interoperability). |

**Front-desk agent** (customers, [`src/lib/frontdesk.ts`](src/lib/frontdesk.ts)):

| Tool | Runs on | What it does |
| --- | --- | --- |
| `get_service_catalog` | Server | The simple services, with typical phrasings, duration and price range. |
| `list_my_cars` | Server | The customer's cars: make, model and year, no plates. |
| `redirect_to_mechanic` | Server | Records a complex, vague or safety-related problem for the mechanics, with no diagnosis. |
| `find_slots` | Server | Free slots for a catalog service, computed from the workshop's real plan. |
| `confirm_booking` | Browser | A card with those slots. The customer's click books through `/api/bookings`. |
| `my_bookings` | Server | The customer's upcoming bookings and the workshop's latest messages to them. |
| `find_new_times` | Server | Free times to move one of the customer's own bookings. |
| `confirm_move` | Browser | A card with those times. The customer's click moves the booking through `/api/bookings/[id]/move`. |
| `car_status` | Server | The customer's upcoming bookings with their progress, the newest steps of each one's timeline and the latest message, drawn as a status card with **Ask for another time** and **Cancel booking**. |
| `open_my_car` | Browser | Opens My car, at one booking if asked. |

The front desk has no tool that books, moves, cancels, prices outside the catalog or diagnoses.

Both chats also offer **suggestions** (CopilotKit's suggestion chips), such as `Lift 2 is down until Thursday` for the lead mechanic and `What's the status of my car?` for customers ([`src/components/agent-tools/`](src/components/agent-tools/)).

**What needs a human:**
- Every re-plan: the lead mechanic's click goes straight to `/api/proposals/[id]/decision` and never passes through the model.
- Every booking: the customer's click goes to `/api/bookings`, which accepts only a signed-in customer's session and only their own car.
- Every move of a booking: the customer's click goes to `/api/bookings/[id]/move`, which checks ownership from the signed session, never from an id the model passes.
- Every cancel: the customer's click on My car or the status card goes to `/api/bookings/[id]/cancel`, with the same ownership check.
- Every undo: an applied re-plan or "Lift 2 is fixed" through `/api/proposals/[id]/undo` (lead mechanic; the board goes back, unsent messages are withdrawn and customers already told get a correction), and a customer's own booking, move or cancel through `/api/bookings/[id]/undo` (a signed token, valid once, for 15 minutes). An undo is refused if the jobs have changed since or the old time is taken.

**What the server refuses, whatever the model says:**
- `apply_proposal` on a proposal that isn't approved, or that no longer fits the board.
- Changing an estimate the customer accepted (refused and logged). The agent has no tool at all to book, cancel a job or approve a proposal.
- Proposal texts containing phone numbers, emails or number plates.
- Approval by anyone except the lead mechanic.
- A booking or a move to a slot that was just taken, a booking that overlaps another of the customer's own bookings, a move of someone else's booking, and a move of a job that has already started.

**Activity log:** the agent's and people's actions, allowed or refused, are written to the `activity_log` table with references only (who, what, target, allowed, why). Staff read it on `/activity` (through `/api/activity`), where the **Refused** filter lists the refused ones with the server's reason.

**If the model fails: the scripted fallback.** A live demo can't depend on a model API answering. The lead mechanic can click **AI agent** on `/account` → **Demo settings** to switch their own browser to **Scripted fallback on** (a cookie; `AGENT_FALLBACK=scripted` does it for everyone if the API is down). The workshop chat then runs a scripted agent with no AI model ([`scripted-agent.ts`](src/lib/scripted-agent.ts)). It handles two things. A job update ("J-107 started", "J-107 is waiting for front shock absorbers", "J-107 is done") goes on the same `confirm_job_update` card, and only the mechanic's Confirm saves it. A lift out of service ("Lift 2 is broken until Thursday") runs the same server tools in a fixed order: `plan_around_outage`, `propose_replan`, `request_approval`, `apply_proposal`, then one more proposal with the earliest real slot for each job that didn't fit, approved the same way. It speaks AG-UI like the real agent, so the chat shows the same tool lines and approval cards and the board moves the same way, and the server enforces the same permissions. The switch reads "Scripted fallback on", every plan it proposes says "Scripted fallback, no AI model", and one click switches the AI agent back on.

**The notifier agent** (server-side, [`notifier.ts`](src/lib/notifier.ts), sending in [`whatsapp.ts`](src/lib/whatsapp.ts)): after a status change, a mechanic's update or an approved re-plan is saved, each fresh queued message for a customer who confirmed WhatsApp updates goes to this agent with `{{customer_name}}` in place of the name. It has two tools: `get_whatsapp_recipient` (ours: reads consent again and only then returns the number) and Infobip's `send_whatsapp_text_message`, behind a guard. The guard sends only to the released number, reads consent once more, allows one send per update, and replaces a text that has personal data, a link or a number with the workshop's own text; the server fills in the first name and always adds the stop link. If the model doesn't answer (or the scripted fallback is on), the server sends the workshop's own text through the same MCP tool.

## Interoperability: AG-UI, A2UI and MCP

| Protocol | Its role in the app |
| --- | --- |
| **AG-UI** | The event stream between the agents and the browser, through the CopilotKit runtime at `/api/copilotkit`. It carries the chat messages and every tool call as it happens (both chats show each call as a readable line), and the human-in-the-loop pause: `request_approval`, `confirm_booking`, `confirm_move` and `confirm_job_update` are browser tools, so the agent's run waits until a person clicks. Frontend tools (`show_on_board`, `set_agent_view`, `open_my_car`) let the agent change what the person's own browser shows, and nothing else. |
| **A2UI** | Agent-built UI from our own component catalog (`polihack-v20/workshop@1`: a `JobCard` plus A2UI's basic `Column`, `Row`, `Text`, `Button`). When a job can't fit today, the agent draws the job and up to 3 real options as buttons; the click goes back to the agent as a `choose_option` event. The agent can only use components we registered ([`a2ui-catalog.tsx`](src/components/a2ui-catalog.tsx)). |
| **MCP** | The notifier agent's connection to an external server: Infobip's hosted WhatsApp MCP server (`https://mcp.infobip.com/whatsapp`). Of the tools it lists we keep one, `send_whatsapp_text_message`, and wrap it in a guard (see [Agent execution](#agent-execution)). This is plain MCP tool use, not MCP Apps: no UI comes from the server. |

**Why not A2A:** our agents serve different people and never need to talk to each other, so an agent-to-agent protocol would add a network hop without changing anything a user sees.

AG-UI and A2UI are marked in the two diagrams under [Architecture](#architecture): where AG-UI and A2UI run, and the step where a re-plan pauses for approval. MCP is not drawn there: the notifier runs on the server after a change is saved, outside both chats, and calls Infobip's MCP server from [`whatsapp.ts`](src/lib/whatsapp.ts).

## Architecture

How the parts talk. Arrows carry the protocol where there is one: **AG-UI** is the agents' event stream, **A2UI** the cards the agent draws, **HTTP** a person's click or a page loading data. The "references only" arrow is where personal data stops: agent tools read the day through `agentDayPlan`, which returns references (`C-1042`, `J-107`) and make, model and year, never names, phones, emails or plates.

```mermaid
flowchart LR
  subgraph Browser
    CC["Customer chat<br/>/assistant, /my-car"]
    WC["Workshop chat<br/>approval and options cards"]
    BD["Workshop board"]
  end

  subgraph Server["Server (Vercel, Dublin)"]
    RT["CopilotKit runtime<br/>/api/copilotkit"]
    FD["Front-desk agent"]
    WA["Workshop agent"]
    SF["Scripted fallback<br/>(no model)"]
    AI["src/lib/ai.ts"]
    TL["Server tools<br/>plan_around_outage,<br/>propose_replan, apply_proposal …"]
    API["API routes<br/>/api/bookings, /api/proposals,<br/>/api/board …"]
    PC{"Permission check<br/>capabilities.ts"}
    ADP["agentDayPlan<br/>references, make, model, year"]
  end

  CL["Claude API"]
  DB[("Supabase Postgres<br/>EU")]

  Browser <-->|"AG-UI events"| RT
  RT -.->|"A2UI cards"| WC
  RT --> FD & WA & SF
  FD & WA --> AI -->|"HTTPS"| CL
  FD & WA & SF --> TL --> PC
  TL -.->|"references only"| ADP
  Browser -->|"HTTP: Confirm, Approve, page data"| API --> PC
  PC --> DB
  ADP --> DB
```

### A re-plan, step by step

What happens when the lead mechanic reports a broken lift ([`agent.ts`](src/lib/agent.ts) prompt and tools, [`approval-card.tsx`](src/components/approval-card.tsx), [`workshop.ts`](src/lib/workshop.ts)). The run pauses at `request_approval`, a browser tool, and the decision goes to the server over HTTP, never through the model.

```mermaid
sequenceDiagram
  actor Lead as Lead mechanic
  participant UI as Browser (chat and board)
  participant Agent as Workshop agent
  participant Tools as Server: tools, routes, checks
  participant DB as Supabase

  Lead->>UI: "Lift 2 is broken until Thursday"
  UI->>Agent: AG-UI: run the agent
  Agent->>Tools: plan_around_outage
  Tools-->>Agent: a plan that passes every rule, and options for jobs that don't fit
  Agent->>Tools: propose_replan
  Note over Tools: checks skills, shifts, lift kinds, outages and overlaps, refuses personal data
  Tools-->>Agent: proposalId
  Agent->>UI: AG-UI: request_approval (browser tool)
  Note over Agent,UI: the run pauses until a person decides
  Lead->>UI: Approve
  UI->>Tools: HTTP POST /api/proposals/[id]/decision (lead only)
  UI-->>Agent: AG-UI: tool result "approved"
  Agent->>Tools: apply_proposal
  Tools->>DB: move the jobs, record the outage, queue messages (the server fills in the first name)
  Tools-->>Agent: moved job references and counts
  UI->>Tools: HTTP GET /api/board (polling): the board moves
  Agent->>UI: A2UI: an options card per job that didn't fit (render_a2ui)
  Lead->>UI: picks an option
  UI-->>Agent: A2UI: choose_option event
  Agent->>Tools: propose_replan for that one move
  Note over Lead,Tools: second approval: request_approval, Approve, apply_proposal, as above
```

With the scripted fallback switched on, the same sequence runs without the model: it calls the same tools in the same order and replaces the options card with a second approval card proposing each job's earliest real slot ([`scripted-agent.ts`](src/lib/scripted-agent.ts)).

**API routes:** `/api/copilotkit` (both agents, AG-UI), `/api/proposals/[id]` and `/api/proposals/[id]/decision` (the approval card), `/api/bookings`, `/api/bookings/[id]/move`, `/api/bookings/[id]/cancel` and `/api/bookings/[id]/undo` (the customer's Confirm, Cancel and Undo), `GET /api/bookings/[id]/timeline` (a booking's live timeline: the customer's own, or any for staff), `/api/proposals/[id]/undo` and `/api/proposals/last-applied` (the lead's Undo), `/api/board` (the staff board), `/api/board/agent-view` (the board's Agent's view: the day as the agent's tools receive it), `/api/jobs/[id]/status` (the mechanic panel: started, waiting for parts, done), `POST /api/jobs/[id]/note` (a mechanic's update to the customer), `GET /api/jobs/[id]/brief` (the suggestions for the mechanic, staff only), `GET /api/jobs/[id]/parts` (a job's parts report: stock and where to buy, staff only), `POST /api/parts/purchases` (records a part a mechanic bought from an ad, for the lead mechanic), `POST /api/bookings/[id]/pay` (Pay online for a ready car: a demo, no money moves), `/api/whatsapp` (turn WhatsApp updates on or off from Account), `/api/whatsapp/confirm` and `/api/whatsapp/stop` (the links in the WhatsApp messages), `/api/my-car`, `/api/activity`, `/api/session` and `/api/demo/reset`.

## GDPR by design

- **The agent receives references only.** Its tools return customer references (`C-1042`), job references (`J-118`) and make, model and year. No chat agent's tool returns customer data (the WhatsApp notifier's phone number is the one exception, below): the workshop agent's job queries never select names, phones, emails or plates (`agentDayPlan` in [`workshop.ts`](src/lib/workshop.ts)).
- **See it live: the Agent's view.** On `/workshop`, the lead mechanic can click **Agent's view** in the board's header. The board is redrawn from `GET /api/board/agent-view`, which returns `agentDayPlan`, the same function the agent's `get_day_plan` and the re-plan planner read. Customers' names turn into references like `C-1001`, and **Show raw data** opens one job's JSON exactly as the agent receives it. The route asks the capability table (`board.view`), so a mechanic, whose board lists only their own jobs, gets 403. In the chat, `get_day_plan` gives a mechanic their own jobs in full and everyone else's only as busy slots (`dayPlanFor` in `src/lib/agent.ts`), and `/activity` answers any staff member.
- **Names are filled in on the server, after approval.** The agent writes customer messages with `{{customer_name}}`. The server reads a customer's first name only to fill in a message the lead mechanic approved: when `apply_proposal` runs, it puts the first name in and queues the message. What the tool returns to the agent is the moved job references and counts, never the name. When `my_bookings` reads those messages back for the front desk, it strips the greeting with the name.
- **The one exception: a phone number for WhatsApp updates.** It goes only to the notifier agent, one send at a time, and only after the customer confirmed twice: an unticked box at sign-up (or **Turn on** in Account), then a tap on the link in the first WhatsApp message. They can stop at any time from Account or the stop link in every update. The two chat agents never see a phone number. Seeded demo customers are never sent to, and with no `WHATSAPP_TEST_TO` nobody gets messages (the trial list fails closed). The number goes to Anthropic's model (for that one message), Infobip and WhatsApp (Meta), which deliver it; the model gets the draft with `{{customer_name}}`, never the name. `/terms` says the same.
- **Personal data is filtered out of what agents can read.** Free text that can reach an agent is refused when `containsPersonalData` (`src/lib/workshop.ts`) finds a Romanian mobile or landline number (with +40, 0040 or 0, any grouping), an email (also written "(at)") or a plate (in capitals, or in any case when it starts with a real county code). A pattern can't recognise a name, so text about a job or a booking is also compared with that customer's own name, phone, email and plates (`mentionsCustomer`). Other people's names and foreign numbers still get through. A booking description that contains personal data is stored as "details withheld".
- **The parts search sends no customer data.** `find_part` and each job's parts report give the web search only the part and the car's make, model and year, never a customer, plate or job detail, and drop sellers' phone numbers and emails from the results. The card links out to the ad; we don't copy listings ([`parts.ts`](src/lib/parts.ts)).
- **Suggestions and tester readings stay with staff and carry no personal data.** `job_brief` sends the model only the customer's description and the car's make, model and year, and writes nothing when the description was withheld for personal data ([`brief.ts`](src/lib/brief.ts)). `read_tester` removes any VIN before the report reaches the model ([`tester.ts`](src/lib/tester.ts)). Neither reaches the customer or the front-desk agent.
- **Customers reach only their own data.** `/api/my-car`, `my_bookings` and the move route look bookings up by the customer id in the signed session.
- **Only our server reaches the database.** Row Level Security is on with no policies, so the public key reads nothing. The database is in the EU (Ireland), and the server functions run in Dublin next to it.
- **All demo data is fictional:** people, phone numbers, emails and plates.
- **Abuse limits:** agent runs are limited per IP (30 a minute) and messages to 2,000 characters, so a script can't spend the model budget.
- **Known limit:** what a customer types into the chat reaches the model as typed. The front-desk agent never asks for personal data, and agent runs are kept in memory only.
- **Known limit: the demo sign-in has no passwords.** Anyone who opens `/sign-in` can pick a staff account, and the lead mechanic's board shows customers' names and plates. The session cookie is signed, so a role can't be forged, but it proves which demo account was picked, not who the person is. The sign-up form says to use made-up details.

## Testing

We ran the front desk on the live site against 30 test messages in Romanian and English ([method, misses and raw results](docs/triage-eval.md)):

| Measure | Result |
| --- | --- |
| Routed correctly (simple vs. needs a mechanic) | 28/30 |
| Safety cases flagged | 4/4 |
| Traps caught (a catalog service plus a symptom) | 4/4 |
| Diagnosis-like phrases in the agent's text | 0 (in the 2 runs that wrote text; the other 28 went straight to the booking card) |

Both misses were simple jobs where the customer named a car that isn't on the demo account (a Golf 7, a Dacia Logan): the agent asked whether to book for the account's Ford Focus instead of showing the booking card. That's no wrong route and no diagnosis, but it falls one short of our release rule of 9/10 simple jobs. The eval ran on Claude Haiku 5.5, commit `af550fa` (Dec 5, 00:44 in Cluj). We ran the same 30 messages again on Dec 5 at 23:10 in Cluj (commit `c3ee7bd`, the prompt with the clarifying questions for vague problems, local production build, Claude Haiku): the same 28/30 and the same two misses, 4/4 safety cases and 4/4 traps sent to a mechanic, and no diagnosis-like phrase in any reply or question. That prompt already had the fix for another finding of the first run (the agent suggested adding a car on My car, which the app can't do). The re-run's summary is in [`docs/triage-eval.md`](docs/triage-eval.md); its raw results were not saved.

**Opus 5.5 for comparison:** the same 30 messages on Claude Opus 5.5, on a local build with a later prompt, scored the same on every routing and safety measure (28/30, 4/4, 4/4, 0 diagnoses) and asked about the car more consistently. It was slower: a median of 7.4 s per front-desk reply against 4.2 s, and about 10.6 s to the first re-plan approval card against about 8 s. The live site runs Haiku ([side-by-side results](docs/triage-eval.md#opus-55-comparison-local-build-2026-12-05-0117-to-0126-utc)).

**Readable from the back of the room, and with a keyboard.** We checked the demo screens under a washed-out projector filter (`contrast(0.7) brightness(1.15)`). Nothing the demo points at is under 12 px, secondary text was darkened to keep about 4.9:1 under that filter, and colour is never the only signal: levels, refusals and safety advice also have a word or an icon. On `/workshop`, Tab walks each lift's jobs in time order, lift rows and job blocks have labels for screen readers, a re-plan is announced once, and on phones the chat starts closed. At 1152×720 the board shows all four lifts with the chat, the "What changed" strip and the Agent's view open together. If a refresh fails, the board and the mechanic panel keep the last plan and say "Couldn't refresh", and a button that fails says that nothing changed.

## Tech stack

| Part | What we use |
| --- | --- |
| Framework | Next.js 16.5.0 (App Router), React 19.3.1, TypeScript 5 |
| UI | Tailwind CSS 4.3.3, shadcn/ui (Base UI 1.9), lucide icons, GSAP 3.15.1, Sonner |
| Agents | CopilotKit 1.91.0 (`react-core`, `runtime`, `a2ui-renderer`), AG-UI, A2UI; `@ai-sdk/mcp` 1.0.108, the notifier's MCP client |
| Model | Claude through the AI SDK's Anthropic provider (`@ai-sdk/anthropic` 3), set by `AI_MODEL` |
| Data | Supabase Postgres (`@supabase/supabase-js` 2.120.0), zod 3.25.76 |
| Hosting | Vercel (functions in Dublin, `dub1`), deployed from `main`; branches named `feat/`, `fix/`, `docs/`, `chore/`, `wip/` or `worktree-` don't deploy (`vercel.json`), to stay within the free plan's daily deployment limit |

## Run locally

Needs Node.js 20.9+, an Anthropic API key and a Supabase project.

1. Install the dependencies:
   ```sh
   npm ci
   ```
2. Copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY`, `AI_MODEL`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. In the Supabase dashboard, open the SQL Editor and run [`supabase/schema.sql`](supabase/schema.sql). (It already includes everything in `supabase/migrations/`, which is only for databases created before those changes.)
4. Load the fictional demo day (also resets the demo):
   ```sh
   npm run seed
   ```
5. Start the app and open http://localhost:3000:
   ```sh
   npm run dev
   ```
6. Optional, WhatsApp updates: set `INFOBIP_API_KEY`, `WHATSAPP_SENDER` and `WHATSAPP_TEST_TO` (the test phones) in `.env.local`, plus `PUBLIC_SITE_URL` (an address the phone can open). `WHATSAPP_DRY_RUN=1` logs each message instead of sending it. Databases created before WhatsApp need [`supabase/migrations/002-whatsapp.sql`](supabase/migrations/002-whatsapp.sql).
7. On `/sign-in`, pick a demo account (the customer Dorin with a Ford Focus, the mechanic Andrei P., the mechanic Radu C. or the lead mechanic Ioana M.) or register a new customer.

## Team

<!-- Real names: the team adds them here. -->

| Member | GitHub | What they built |
| --- | --- | --- |
| Coman Darian, team lead | `coman-06` | The app's scaffold and deploys, the shared AI module, both agents and their tools, the propose / approve / apply workflow, the A2UI options card, sign-in and the customer flow with the diagnosis failsafe, the My car page and customer reschedule requests, the triage eval, the server-side re-plan planner, the demo reset, the agent endpoint limits |
| Dora Ștefan | `stefan-dora` | The fictional demo workshop day ([#7](https://github.com/coman-06/polihack-v20/pull/7)), the simple-jobs catalog and triage test messages ([#8](https://github.com/coman-06/polihack-v20/pull/8)), the animated workshop board ([#16](https://github.com/coman-06/polihack-v20/pull/16)), the activity log ([#18](https://github.com/coman-06/polihack-v20/pull/18)), the mechanic panel ([#27](https://github.com/coman-06/polihack-v20/pull/27)), the customer screens' polish ([#28](https://github.com/coman-06/polihack-v20/pull/28)) |
| Lupu David | `lupudavidalexandru2006l-svg` | The Capabilities page ([#6](https://github.com/coman-06/polihack-v20/pull/6)), the market research ([#9](https://github.com/coman-06/polihack-v20/pull/9)), the pitch outline and judge Q&A ([#10](https://github.com/coman-06/polihack-v20/pull/10)), the customer home page and site header ([#15](https://github.com/coman-06/polihack-v20/pull/15)), this README ([#17](https://github.com/coman-06/polihack-v20/pull/17)), the How it works page ([#24](https://github.com/coman-06/polihack-v20/pull/24)), the tech demo script ([#25](https://github.com/coman-06/polihack-v20/pull/25)), the sign-in page ([#26](https://github.com/coman-06/polihack-v20/pull/26)), the demo cue cards, Q&A bank and one-pager ([#63](https://github.com/coman-06/polihack-v20/pull/63), [#66](https://github.com/coman-06/polihack-v20/pull/66), [#71](https://github.com/coman-06/polihack-v20/pull/71)), the customer Assistant tab and its suggestions ([#103](https://github.com/coman-06/polihack-v20/pull/103)), the car status card, cancelling and undo for customers ([#113](https://github.com/coman-06/polihack-v20/pull/113)), the home page's new story ([#122](https://github.com/coman-06/polihack-v20/pull/122)) |

## Credits

- [CopilotKit](https://www.copilotkit.ai/) (agent runtime and React components), [AG-UI](https://docs.ag-ui.com/) and [A2UI](https://a2ui.org/) (protocols)
- [shadcn/ui](https://ui.shadcn.com/) and [Base UI](https://base-ui.com/) (components)
- [Supabase](https://supabase.com/) (database)
- [Anthropic Claude](https://www.anthropic.com/claude) (the model behind every agent: the front desk, the guest chat, the workshop agent and the WhatsApp notifier, plus the mechanic's brief, the parts search and the tester reading)
- [GSAP](https://gsap.com/), free under Webflow's [standard license](https://gsap.com/standard-license/)
- [Vercel](https://vercel.com/) (hosting)
- AI coding tools were used to build this project: [Claude Code](https://claude.com/claude-code).

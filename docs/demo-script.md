# Technical demo script (Sun Dec 6, 14:05)

Issue #22. Five minutes including questions: **3:30 of demo, then 1:30 of Q&A**. The organizers said the agentic workflow must work live or we score 0, so every step below runs on the live site: https://polihack-v20-afgan-king-kebab.vercel.app

Sources: [`README.md`](../README.md), [`pitch-outline.md`](pitch-outline.md), [`validation.md`](validation.md), [`brief.md`](brief.md) and a run-through on the live site on Fri Dec 4, 23:30–23:45 (timings below).

## Read this first: what the run-through found

| Flow | Worked? | Time on the live site (Fri 23:30) |
| --- | --- | --- |
| 1. Customer, simple job (bulb) | Yes | Booking card **5 s** after sending; booked **5 s** after the click; the agent's confirmation text another ~15 s later |
| 2. Customer, complex problem | Yes | Mechanic card, safety notice and diagnostic slots **8 s** after sending |
| 3. Workshop disruption (Lift 2) | Yes, but slow | First proposal **1 min 55 s** after sending (rejected by the server), approval card at **about 4 min 30 s**; board updated **~20 s** after Approve |
| Optional: Dorin's My car message | **No message in this run** | The approved plan moved J-102, J-112 and J-115. Dorin's Ford Focus (J-107) was left out for the options card, so Dorin got no message |

What this changes in the script:

1. **The re-plan is the long pole.** At ~4.5 minutes it can't run in the middle of a 3:30 demo. The script below starts it at **0:00**, shows the customer flows while the agent works, and comes back to it at 2:00. If the card is still not there at 2:30, use the fallback in step 6.
2. **The My car step is a bonus, not part of the plan.** Only show it if the approval card lists **Dorin Neagu / J-107**. Otherwise skip it.
3. **For the team lead:** the re-plan time is worth a look before Sunday (which model `AI_MODEL` is on Vercel, and why the first proposal put brake and service jobs on the alignment bay). Also, in this run the agent drew **two** options cards (one before the approval card, one after it), with different jobs in each. Both points are code and outside this issue.

## Who does what

- **Driver:** sits at the laptop, types and clicks. Says nothing except reading the typed text aloud.
- **Speaker:** stands next to the screen, says the lines below, points at the screen.
- Decide who is Driver and Speaker at the first rehearsal, and keep the same pair for Sunday.

## Setup (start at 13:35, done by 13:50)

1. **Reset the demo data.** The team lead runs `npm run seed` (it also clears the activity log). Do it after the last rehearsal, not before it.
2. **Two browser windows, because sign-in is one cookie per browser profile:**
   - **Window A (normal window), the lead mechanic.** Tabs, in this order:
     1. `/sign-in` → **Lead mechanic → Continue**, which opens `/workshop`
     2. `/activity`
   - **Window B (private/incognito window), the customer.** Tabs, in this order:
     1. `/sign-in` → **Demo customer → Continue**, which opens `/request`
     2. `/capabilities`
     3. `/how-it-works` (once that page is on `main`)
     4. `/my-car`
3. **Zoom 125%** in both windows (Ctrl and +), so the back row can read the chat. Check the workshop board still shows all four lifts.
4. **Network:** laptop on the venue Wi-Fi; a teammate's **phone hotspot on and named**, already joined once from the laptop so switching takes one click.
5. **Close everything else:** notifications off (Windows: Focus assist), no other tabs, battery charger in.
6. **Fallback screenshots** in a folder on the desktop (not in the repo): the approval card, the board after Approve, the A2UI options card, the activity log. Take them at the last rehearsal.
7. **Warm up once:** reload every tab so each page is loaded and signed in. Don't send anything in either chat: a message in Window A starts a re-plan, and one in Window B can book. If a page is slow, switch to the hotspot now, not during the demo.

## The script (3:30)

Times are from the moment the Speaker starts talking. The requirement each moment proves is in **bold** at the end of the line.

| Time | Driver: screen and exact input | Speaker says |
| --- | --- | --- |
| **0:00–0:15** | Window A, `/workshop`. Type in the chat and send: `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` | "A small workshop has no front desk. A mechanic just reported Lift 2 is down. The agent now reads the whole day: lifts, mechanics' skills and shifts, every job. That takes a few minutes, so let's book a car meanwhile." **Agent execution** |
| **0:15–0:45** | Window B, `/request`. Type and send: `mi s-a ars becul de la stop`. When the card appears, click the first slot. | "A customer writes in Romanian: a brake light bulb is out. That's in our service catalog, so the agent gives a price range, 40 to 120 lei, and real free slots from the workshop's plan. Only the customer's click books it: the agent has no booking tool." **Agent execution, human in the loop** |
| **0:45–1:20** | Reload the tab (fresh chat). Type and send: `the car shakes at 110 km/h and smells burnt when braking, what is it?` | "Now a problem with no safe answer from text. You told us on Friday an AI can misdiagnose, so the agent doesn't try: no diagnosis, no price, a fixed safety notice the model doesn't write, and a diagnostic appointment with a mechanic. In our test of 30 messages it sent all 4 safety cases to a mechanic and never diagnosed." **Capability mapping (diagnosis: never)** |
| **1:20–1:50** | Window B, tab `/capabilities`. Scroll slowly to "Diagnose a complex or vague fault" and "Approve a re-plan". | "This table is who may do what: customer, mechanic, lead mechanic, agent. It's one file the server checks on every request, and this page renders that same file. The agent is never allowed to diagnose, cancel or approve; most of what it does needs a person's OK." **Capability mapping** |
| **1:50–2:00** | Window A, `/workshop`. Scroll the chat to the first "The server rejected this plan" line. | "Back to the workshop. The agent proposed a plan and our server rejected it." (Read the red reason aloud; in the dry run it was a brake job put on the alignment bay.) "The agent read the reason and revised. That's the server's rules, not the prompt." **Agent execution, server-enforced rules** |
| **2:00–2:25** | Scroll to the options card (job cards with buttons). Don't click. | "Some jobs can't fit today. Instead of forcing them, the agent drew this card with A2UI: it composes interface from components we registered, a job card and buttons, and a click goes back to the agent as the choice." **A2UI** |
| **2:25–2:50** | Scroll to **Approve the new plan?**. Point at a customer message. Click **Approve**. Wait for the board. | "Everything streamed here over AG-UI: messages, every tool call, and this pause. The run stops until the lead mechanic decides. Look at the customer messages: the agent wrote them with a `{{customer_name}}` placeholder. The lead mechanic's screen shows the name because the lead may see it; the server puts it into the real message only after approval. I approve, and only now the board moves." **Human in the loop, AG-UI, GDPR** |
| **2:50–3:15** | Window A, tab `/activity`. Reload. | "Every action is logged, the agent's and ours, with references like J-107 and C-1006, never names. The agent never saw a name, phone, email or plate; it only gets references and make, model and year." **GDPR, auditability** |
| **3:15–3:30** | Stay on `/activity`. (Bonus, only if time is left and the approval card listed J-107: Window B, `/my-car`, point at the workshop's message.) | "So: the agent does the front desk's work, knows when not to answer, and a person approves every change. Questions?" |

## Fallbacks

| Step | If it's slow or fails | Say, and show instead |
| --- | --- | --- |
| Any step | No response after 20 s | "The model is thinking; the server never waits on it to keep data safe." Switch to the hotspot only if the page itself doesn't load. |
| 0:00 re-plan | Approval card not there by 2:25 | Do the 2:50 activity step first, then come back. If it's still not there at 3:00: show the fallback screenshots of the approval card and the board after Approve, and say "this run takes about four minutes on the live model; here's the end of this morning's run." |
| 0:00 re-plan | The run stops with an error | Send it again once. Then show `/how-it-works` (architecture and approval flow) and the screenshots. |
| 0:15 bulb | Slot already taken ("slot was just taken") | Click another slot: "the server refused a double booking; that's the point." |
| 0:15 bulb | No card, only text | Send `please show me free times`. If still nothing, move on to the complex problem: that's the more important one. |
| 0:45 complex | The agent writes a cause (a diagnosis) | Say it straight: "it shouldn't do that; that's why the price and the booking still only come from the catalog," and show the eval numbers on `/how-it-works`. |
| 1:20 capabilities | Page doesn't load | Show the table in the README on GitHub. |
| 2:25 Approve | Board doesn't move after 30 s | Reload `/workshop`: the board reads the database. Then `/activity` shows the moves. |
| 2:50 activity | Empty or stale | Reload once. Otherwise skip to the close. |

## The 8 most likely technical questions

1. **Why is this agent-native and not a chatbot?** The agent does the front desk's work: it reads the workshop's day, saves proposals, waits for approval and writes the new plan to the database. Remove it and the workshop has no front desk.
2. **What if the agent proposes an impossible plan?** The server checks every change against skills, shifts, lift kinds, outages and overlaps and sends the problems back to the agent; you saw it reject one today. Nothing reaches the board until the plan passes and the lead mechanic approves.
3. **What stops the agent, or a customer, from doing something it shouldn't?** The capability table in `capabilities.ts`, checked by the server on every API call and every agent write tool, not by the prompt. The agent has no tool to book, cancel, approve or diagnose; bookings and approvals are a person's click that never passes through the model.
4. **How is GDPR handled?** Agent tools return references (C-1042, J-107) and make, model and year only; no agent tool reads the customers table. Messages use `{{customer_name}}`, filled in by the server after approval, and proposal texts with phones, emails or plates are refused. Known limit: what a customer types reaches the model as typed.
5. **What do AG-UI and A2UI do, and why not A2A?** AG-UI is the event stream between the agents and the browser: messages, tool calls and the approval pause. A2UI lets the agent draw the options card from components we registered. Our two agents serve different people and never talk to each other, so A2A would add a hop for nothing.
6. **How do you know the agent doesn't diagnose?** We ran 30 labelled messages through the live front desk: 29/30 routed correctly, 4/4 safety cases and 4/4 traps sent to a mechanic, no diagnosis-like phrases. The one miss sent a simple AC recharge to a mechanic, the safe side.
7. **Why does the re-plan take minutes?** The agent reads the whole day, proposes, and the server rejects anything that breaks a rule, so it can take a few rounds. Slow and correct is the right trade here: nothing changes until a person approves, and the workshop keeps working meanwhile.
8. **What did you build and what's off the shelf?** Off the shelf: Next.js, shadcn, CopilotKit (agent runtime, AG-UI, A2UI), Claude, Supabase, Vercel. We built the capability table and its enforcement, the plan validation, both agents' tools and rules, the approval flow, the A2UI job card and the board.

More answers in [`pitch-outline.md`](pitch-outline.md#likely-judge-questions).

## Rehearsal checklist

Run the full script **3 times on the live site**, with a stopwatch, the Driver and Speaker who will do it on Sunday. Between runs, the team lead resets the data (`npm run seed`). Fill in the table, then fix the script.

- [ ] Run 1 done, timed, notes written
- [ ] Run 2 done, timed, notes written
- [ ] Run 3 done, timed, notes written
- [ ] Every line fits its time slot; total demo ≤ 3:30
- [ ] Fallback screenshots taken (approval card, board after Approve, options card, activity log)
- [ ] Hotspot tested: the site loads and the chat answers over it
- [ ] Data reset after the last rehearsal, and the activity log is clean
- [ ] Driver and Speaker both know the fallbacks without reading them

| Run | When | Who drove / spoke | Total time | Re-plan: send → approval card | What broke or was slow | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| 0 (dry run, one person, no speech) | Fri Dec 4, 23:30 | Claude Code for `lupudavidalexandru2006l-svg` | Not timed as a whole | ~4 min 30 s | Re-plan slow (2 server rejections); 2 different options cards; Dorin's job left out, so no My car message | Re-plan moved to 0:00; My car made a bonus; flagged to the team lead |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |

**Data the dry run changed** (the team lead resets it with `npm run seed`): Dorin booked a bulb replacement for Sat 5 Dec 10:00 (J-5146); the front desk logged a safety redirect for C-1006 (no booking); a re-plan for Lift 2 was approved (J-102, J-112 and J-115 moved to Lift 3; Lift 2 out until Dec 10; three customer messages queued).

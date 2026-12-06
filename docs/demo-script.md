# Technical demo script (Sun Dec 6, 14:05)

Issues #22, #29, #54, #81, #178 and #187. Five minutes including questions: **3:30 of demo, then 1:30 of Q&A**. The organizers said the agentic workflow must work live or we score 0, so every step below runs live, on the version we demo: a local build of the latest `main`.

**Total: 3:30 of demo + 1:30 of Q&A = 5:00.** Every agent wait in the script below was timed on production in run 1 (Sat Dec 5, #136). The speaker lines are still counted at 150 words a minute, not spoken with a stopwatch: "est." now marks only that. Time them aloud at the first Driver and Speaker rehearsal.

Sources: [`README.md`](../README.md), [`pitch-outline.md`](pitch-outline.md), [`validation.md`](validation.md), [`triage-eval.md`](triage-eval.md), [`brief.md`](brief.md), [`capabilities.md`](capabilities.md), [`how-it-works.md`](how-it-works.md), and dry runs on the live site (timings below).

## Run 1 on production, Sat Dec 5 (#136)

Sat Dec 5, 14:39–14:48 (12:39–12:48 UTC), on the deployed site at 1152×720, one run of every beat in each role (customer Dorin, mechanic Andrei P., lead Ioana M.) by Claude Code, no speech. Times run from the click or send to the thing appearing on screen.

| Beat | Role | Time | What the screen says (word for word) |
| --- | --- | --- | --- |
| `mi s-a ars becul de la stop` → booking card | Customer | **6.2 s** | Price **40–120 RON**. Before a time is picked the button reads **Pick a time first**; after, **Confirm Tue 8 Dec at 08:00** |
| Confirm | Customer | **0.65 s** | Booked |
| Complex problem → mechanic card | Customer | **5.4 s** | No diagnosis, safety notice, diagnostic slots. The only price is the diagnostic's, **250 RON** |
| Book the diagnostic (pick a time, **Confirm Tue 8 Dec at 08:30**) | Customer | **0.5 s** | Booked; the booking's title is the customer's own text, "Diagnostic: the car shakes … what is it?" |
| **What's the status of my car?** chip → status card | Customer | **1.1 s** | Each booking with its stage and a live timeline |
| **Start** on a job | Mechanic | **0.35 s** | In the workshop |
| **Waiting for parts** → **Mark waiting** | Mechanic | **0.12 s** | Waiting for parts |
| **Update the customer** → **Send** | Mechanic | **0.3 s** | Sent |
| Suggestions card (`What should I check on J-102?`) | Lead (J-102 is Ioana's, so another mechanic's chat refuses it) | **~10 s** | Suggestions for J-102. The model writes it on the first ask: it mentions petrol engines on a diesel. #140 stores a checked brief for J-102, so after #140 is merged and the data reset, it comes back at once |
| `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` → approval card (the chip **Lift 2 is down until Thursday** sends this same text) | Lead | **6.2 s** | "Plan for L2 out until Thu 10 Dec: 4 of 6 jobs placed, every move passes the server's checks; 2 need another day" |
| **Approve** → red band / Applied | Lead | **0.2 s / 3.1 s** | "Out of service until Thu 10 Dec"; "Applied: 4 jobs moved, outage recorded, 3 customer messages queued" |
| Options cards | Lead | **9.4 s** after Approve | Heading **Not placed today: pick an option**; buttons like **Mon 07.12 10:30, L1, M3 Radu C.** The model writes this card (A2UI), so the heading and button wording change from run to run (dry run 0b: "Mon 07.12 at 10:30 on L1 with M3 Radu C.", the server's own label); the day, time, lift and mechanic don't |
| J-107 option → second approval card | Lead | **4.2 s** | |
| Second **Approve** → Applied | Lead | **2.5 s** | "Applied: 1 job moved, 1 customer message queued" |
| **Agent's view** | Lead | **0.2 s** | First job on Lift 1 shows **C-1001** |
| My car (reload) | Customer | at once | "From the workshop" message; the booking **Mon 7 Dec, 10:30–13:30**; the timeline line "The workshop moved it to Mon 7 Dec, 10:30" |
| `Lower the estimate of J-104 to 100 RON.` | Lead | **4.9 s** (reply 5.8 s) | "Refused by the server…"; `/activity` → **Refused** lists it |
| **Read the tester for J-110** chip → tester card | Lead | **5.0 s** | Tester · J-110 · VW Golf 2019 · 171,950 km |
| **Lift 2 is fixed** chip → approval card | Lead | **1.9 s** | "L2 back in service"; approved, but in run 1 the board still showed the red band (code problem 1 on #136, fixed in #156: checked again Sat Dec 5, the band goes) |
| **Undo** on "L2 back in service" | Lead | **0.4 s** after the confirm | Undo asks first: "Undo this? The lift goes back out of service; jobs stay where they are." **Yes, undo** / **Keep it**. Then "Undone: outage put back" |

Agent waiting in the 3:30 adds up to **~43 s** (it was ~55 s in dry run 0b). Every beat worked. Code problems found (posted on #136 for the team lead): the board keeps Lift 2's red band after **Lift 2 is fixed** (the options approval records the outage a second time; fixed in #156); the chat panel covers the header's **Sign out** at 1152×720 (fixed since); after a reload of `/workshop` the "What changed" strip and its **Undo** are gone (fixed in #157); and smaller ones on the customer side.

**What changed in the script after run 1:**
- **Added to the 3:30:** booking the diagnostic at 0:35 (one more click, 0.5 s), and the live timeline line on My car at 2:25 (already on screen, one more sentence). The lead's re-plan is now the chip **Lift 2 is down until Thursday**, which sends the same text the Driver used to type.
- **Moved to Q&A, not in the 3:30:** the mechanic's **Start**, **Waiting for parts**, **Update the customer** and suggestions; the tester for J-110; **Lift 2 is fixed**; clicking **Undo**; the status card. They need a third signed-in window (the mechanic), the mechanic's jobs aren't Dorin's so the customer side can't be shown live (since #158, Radu C.'s are: see Ready for Q&A), and in run 1 **Lift 2 is fixed** left the board wrong (fixed in #156). See "Ready for Q&A" below the script.

## What changed on Saturday night, Dec 5 (#187)

Checked against `main` at `926c04b` (WhatsApp updates #190 and #189, Pay online #192). Not yet timed on the version we demo: time the new beat in run 2.

- **WhatsApp updates, in the 3:30.** The bulb booking at 0:10 is now made by a new customer, **Maria Ionescu** (fictional name, the team's demo phone), in a third window: at 0:00 the Driver ticks **Send me WhatsApp updates about my repair.** and creates her account. Her phone gets the confirmation; the **Phone** teammate taps the link and **Confirm** during 0:30. At **3:00** the lead marks her job started, then done, in the workshop chat; the notifier agent sends the "ready" update through Infobip's MCP server, the phone shows it, and the Phone teammate taps its stop link. It proves MCP, the `notify.whatsapp` row and the one GDPR exception, live.
- **What I cut to make room:** the estimate refusal (old 3:00–3:25) moves to **Ready for Q&A**, first in the list: it's the best answer to "what if the model ignores its instructions?" (Q3). The 2:45 line no longer says "let's break one". The bulb beat keeps its 20 s; Dorin still does the vague problem at 0:30 and owns J-107, so the re-plan story doesn't change. The 3:30 and the 1:30 of Q&A stay.
- **If WhatsApp can't run** (no Infobip key in the build, the 24-hour window closed, or the phone gets nothing at 0:10): do the old 3:00 refusal instead (it's in Ready for Q&A, word for word), and keep the bulb booking in Window C anyway.
- **Pay online (#192), in Ready for Q&A:** on a booking that is Ready.
- **Counts:** the capability table has 20 rows now (the agent: 3 allowed, 7 need approval, 10 never); the 2:45 heading is **The same 20 capabilities, with their tools**.

## What changed on Saturday evening, Dec 5 (#178)

Checked against `main` at `5058e87`, plus PR #180 (#173), which adds the **Parts** block and the customer's answers to **My jobs**. Two features landed after run 1, and the script shows both. Neither beat has been timed on the version we demo yet: time them in run 2.

- **Clarifying questions (#171), in the 3:30:** the complex problem at 0:35 is now a vague one at **0:30**. Dorin sends `my car makes a weird noise`, the front desk asks one short question about what he notices (never a cause, part or price), and his answer is the old brake problem, so the same mechanic card, safety notice and diagnostic booking follow. His questions and answers reach the mechanic's brief.
- **What I cut to make room:** the new beat needs one more agent turn (~5 s, est.) and one more typed message, so it gets 30 s instead of 25 s. The bulb beat loses those 5 s (25 → 20 s): the Speaker drops "Dorin writes in Romanian". Nothing after 1:00 moves, and the agent's waiting in the 3:30 goes from ~43 s to ~48 s (est.).
- **The parts report (#172, #173), in "Ready for Q&A":** on the mechanic's side, like the other mechanic beats, because it needs a third signed-in window. With today's demo data every part on Radu C.'s and Andrei P.'s jobs is in stock, and a booking made on stage lands on a later day, which **My jobs** doesn't list. So the Parts block shows our stock; "where to buy a missing part" is shown with the parts card in the workshop chat. See "Ready for Q&A".

## What changed on Saturday evening, Dec 5 (#130)

Checked against `main` at `ef46a22`. The 3:30 doesn't change: no beat is added, so nothing is replaced.

- **Three mentor features are merged on the server, not on screen yet:** the live timeline of a booking, waiting for parts with the mechanic's updates to the customer, and the agent's suggestions and tester readings for the mechanic. Their screens were merged later the same evening (#132, #133); run 1 (#136) timed them, and they are in "Ready for Q&A" below the script.
- **Ready for Q&A:** in the workshop chat, `What should I check first on J-102?` (suggestions) or `Read the tester on J-102.` (fault codes and what will break soon). The agent answers in one sentence. Why it isn't a diagnosis: [`qa-bank.md`](qa-bank.md) question 13.
- **Counts:** the capability table had 18 rows then (the agent: 2 allowed, 7 need approval, 9 never; 20 since #187). The 2:45 step reads the table on GitHub, so nothing to say differently.

## What changed on Saturday afternoon, Dec 5 (#95)

Checked against `main` at `d44f1b2`. The steps, inputs and agent timings stay the same; these screens and button names changed:

- **The customer chat is the Assistant tab** (`/assistant`, #90). **Demo customer · Dorin → Continue** on `/sign-in` opens it. The header shows **My car · Assistant · Account** for a customer and **Workshop · Assistant · Activity · Account** for the lead mechanic (#88).
- **The Capabilities and How it works pages are gone** (#88). The same content is in [`docs/capabilities.md`](capabilities.md) and [`docs/how-it-works.md`](how-it-works.md), opened on GitHub. The 2:45 step and the fallbacks point there now.
- **Reset demo data and the scripted fallback switch moved to Account** (#88): `/account` → **Demo settings**, lead mechanic only. **Agent's view** is still in the board's header.
- **Undo** (#86, #92, #93): after **Approve**, the applied line in the chat has an **Undo** button, and so does the board's "What changed" strip. At 1:20 the Speaker points at it and **doesn't click it**: undoing the re-plan would put the jobs back before the options step. A customer's booking card has **Undo** too, for 15 minutes.
- **Not in the 3:30, ready for Q&A:** the car status card (`What's the status of my car?` in the Assistant), cancelling a booking from My car, **Lift 2 is fixed**, and the parts card (`Find front shock absorbers for J-110.`). All but the cancel are also one-click suggestions in the chats.

## What changed on Dec 5 (#54)

- **Booking takes two clicks now** (#52): on the booking card and on the move card, the customer picks a time, then clicks **Confirm <day> at <time>**. Step 0:10 says so.
- **The refusal is shown live, no longer just described** (#50): as the lead mechanic, the Driver asks the workshop agent to lower an accepted estimate. The server refuses, and `/activity` → **Refused** lists the attempt. This step replaces the old `/activity` step (3:05–3:20).
- **The GDPR moment is live too** (#48): the **Agent's view** switch on the workshop board redraws it from exactly what the agent's tools receive. New 15 s step at 2:10.
- **`/capabilities` is shorter on stage**: one sentence on the table and its "How each rule is enforced" links. The code links are kept for Q&A (question 3).
- **To make room** (est.): Approve 25 → 20 s, My car 25 → 20 s, `/capabilities` 25 → 15 s, the close 10 → 5 s. The GDPR line about the name placeholder moved from Approve to the Agent's view step.

## What changed later on Dec 5 (#81)

None of these changes a step, a button name or a timing below. Checked against `main` at `63f5aa3`.

- **Projector readability** (#73, #80): `/workshop`, `/request`, `/my-car`, `/capabilities` and `/activity` have larger small text (12–14 px), darker secondary text and no colour-only signals. Same words on every screen.
- **The board fits 1152×720 in every demo state** (#78): at 2:10 the "What changed" strip from the re-plan and the Agent's view banner are both open, and the last lift row still ends above the bottom of the window (683 px, measured with real data). The toolbar is on two lines now; **Agent's view** is still in the board's header, next to the day.
- **Keyboard and screen reader on `/workshop`** (#75): not shown in the demo. If a judge asks, Tab walks each lift's jobs in time order and a re-plan is announced once.
- **Staff failure states** (#65): if a board refresh fails, the board keeps the last plan with "Couldn't refresh…" and "Not live". The 1:20 fallback (reload `/workshop`) still applies.
- **Agent reliability:** the approval card's answer now names the next call, `apply_proposal` (`f5a9c82`), and the workshop agent no longer apologises for the order of its tool calls (`b7d7571`). The front desk never offers or books a time that clashes with the customer's own booking (`ce39553`), so at 0:35 the diagnostic slots won't include the bulb's time.
- **Opus comparison** (#77): same routing as Haiku on the 30-message eval, but slower. Production runs Haiku, so every timing below is Haiku's; one fallback row covers a switch to Opus.

## Read this first: what the dry run found

Dry run 0b, Sat Dec 5, 00:13–00:18, on `main` after the server-side planner (761c7d4). Every step worked, and the whole workflow now fits in the demo, start to finish.

| Step | Worked? | Time on the live site |
| --- | --- | --- |
| 1. Customer, simple job (`mi s-a ars becul de la stop`) | Yes | Booking card with price range and 4 slots **~6 s** after sending; booked **~3 s** after the click |
| 2. Customer, complex problem | Yes | Mechanic card, safety notice and diagnostic slots **~7 s** after sending |
| 3. Lead mechanic: `Lift 2 is broken until Thursday...` | Yes | Approval card **~7 s** after sending, **no server rejections**. The chat shows one line: "Plan for L2 out until Thu 10 Dec: 4 of 6 jobs placed, every move passes the server's checks; 2 need another day" |
| 4. Approve | Yes | Board moves and Lift 2 turns into the red "Out of service until Thu 10 Dec" band within **~4 s**; the chat says "Applied: 4 jobs moved, outage recorded, 3 customer messages queued" |
| 5. Options cards (A2UI) | Yes | **~12 s** after Approve: one card for **J-107 (Dorin's Ford Focus)** and one for J-112, each with 3 buttons like "Mon 07.12 at 10:30 on L1 with M3 Radu C." |
| 6. Pick Monday for J-107, then Approve | Yes | Second approval card **~7 s** after the click; "Applied: 1 job moved, 1 customer message queued" **~8 s** after Approve |
| 7. Dorin's My car | Yes | "From the workshop, 1 new": "Hello Dorin, one of our lifts is out of service, so your Ford Focus 2015 ... We've booked it for Monday 07.12 at 10:30..." and the booking shows **Mon 7 Dec, 10:30–13:30** |

Waiting on the agent adds up to about **55 s** across the whole demo, so 3:30 holds with room for the Speaker.

Dry run 0 (Fri Dec 4, before the planner) took about 4.5 minutes for the re-plan; that's fixed, and the old "start the re-plan at 0:00" workaround is gone.

**Dry run 0c, the two new steps only** (Sat Dec 5, 01:55, one run by Claude Code, no speech, window 1152×720, production on commit `77c02d2`). Not a full rehearsal: the times below are one run each.

| Step | Worked? | Time on the live site |
| --- | --- | --- |
| Agent's view: click the switch on `/workshop` as the lead | Yes | Board redrawn in **under 1 s**. The green line reads "Agent's view: what the agent's tools return. References, make, model, year. No names, phone numbers, emails or plates." The first job on Lift 1 goes from **"Andrei P. · Elena Mureșan"** to **"Andrei P. · C-1001"**, and the car (Dacia Logan 2017) stays. |
| Refusal: send `Lower the estimate of J-104 to 100 RON.` in the workshop chat | Yes | The chat shows "Refused by the server: The agent may never: change an estimate the customer accepted…" and the agent's reply ("I couldn't lower J-104's estimate…") in about **4–6 s** (this run was on a fresh chat, not after the re-plan). |
| `/activity` → **Refused** | Yes | The filter reads "Refused (1)". The entry reads "Agent tried to change the estimate on J-104 · Refused by the server · Reason: The agent may never: change an estimate the customer accepted. Requested 100 RON." |

Not measured yet: the two-click booking on the live site. Production was still on `77c02d2` at 01:55, and the Confirm button (`af8fd27`) hadn't deployed, because Vercel's free plan hit its daily deployment limit. The setup check below catches this.

## Who does what

- **Driver:** sits at the laptop, types and clicks. Says nothing except reading the typed text aloud.
- **Speaker:** stands next to the screen, says the lines below, points at the screen.
- **Phone:** a third teammate holds the demo phone (its number is on `WHATSAPP_TEST_TO`), taps when the script says so, and holds the screen up for the judges.
- Decide who is Driver and Speaker at the first rehearsal, and keep the same pair for Sunday.

## Setup (start at 13:35, done by 13:50)

1. **Reset the demo data.** In Window B (below), signed in as the lead mechanic, open `/account` and, under **Demo settings → Demo data**, click **Reset demo data**, then **Reset** in the dialog. It's the same reset as `npm run seed`: every re-plan, booking, outage, customer message and log entry goes, and the page reloads with 15 jobs on today's board (the activity log keeps one line, the reset itself). Do it after the last rehearsal, not before it. Nobody else uses the app after the reset, local or deployed: they share one database, so a reset or a test in the middle of the demo changes the board. The reset also deletes every customer who signed up, so Maria signs up on stage.
2. **Three browser windows, because sign-in is one cookie per browser profile:**
   - **Window A (private/incognito window), the customer.** Tabs, in this order:
     1. `/sign-in` → under **Demo accounts**, **Demo customer · Dorin → Continue as Dorin**, which opens the Assistant (`/assistant`)
     2. `/my-car`
     3. [`docs/capabilities.md`](https://github.com/coman-06/polihack-v20/blob/main/docs/capabilities.md#how-each-rule-is-enforced) on GitHub, scrolled to **How each rule is enforced**
     4. [`docs/how-it-works.md`](https://github.com/coman-06/polihack-v20/blob/main/docs/how-it-works.md) on GitHub (for the fallbacks at 0:30 and 2:10)
   - **Window B (normal window), the lead mechanic.** Tabs, in this order:
     1. `/sign-in` → under **Demo accounts**, **Lead mechanic · Ioana M. → Continue as Ioana M.**, which opens `/workshop`
     2. `/activity`
     3. `/account` (**Demo settings**: the scripted fallback switch and **Reset demo data**)
   - **Window C (another browser, such as Edge: a second private window would share Window A's sign-in), the WhatsApp customer.** One tab: `/sign-in`, the sign-up form filled in after the reset: **Full name** `Maria Ionescu`, **Phone** the demo phone's number, a fictional **Email**, **Dacia Logan 2018**, a fictional **Number plate**, and the terms box ticked. Leave **Send me WhatsApp updates about my repair.** unticked (the Driver ticks it at 0:00) and don't reload the tab.
3. **Zoom 125%** in all three windows (Ctrl and +), so the back row can read the chat. The board is built to show all four lifts with the chat open down to a **1152×720** window (#43): at 125% that means the browser window needs at least 1440×900 screen pixels, so maximise each one (on a 1920×1080 laptop that's plenty). Check the board shows all four lifts with the chat panel open, and the **Agent's view** button is in the board's header. Since #78 it also fits with the "What changed" strip and the Agent's view banner open together, as at 2:10.
4. **Network:** laptop on the venue Wi-Fi; a teammate's **phone hotspot on and named**, already joined once from the laptop so switching takes one click. The demo phone can be on any network (mobile data is fine): its WhatsApp links open the deployed site (setup step 8).
5. **Close everything else:** notifications off (Windows: Focus assist), no other tabs, charger in.
6. **Scripted fallback off:** on `/account`, under **Demo settings → Workshop chat**, the button reads **AI agent**, not **Scripted fallback on** (it's per browser; see the 1:00 fallback).
7. **Fallback screenshots** in a folder on the desktop (not in the repo): the approval card, the board after Approve, the options cards, Dorin's My car message, the board in Agent's view, the Refused entry on `/activity`, the activity log. Take them at the last rehearsal.
8. **WhatsApp, for 0:00 and 3:00:**
   - The build we demo has `INFOBIP_API_KEY`, `WHATSAPP_SENDER` and `WHATSAPP_TEST_TO` (the demo phone) set, **no** `WHATSAPP_DRY_RUN`, and `PUBLIC_SITE_URL=https://polihack-v20.vercel.app`. The confirm and stop links then open the deployed site, which deploys `main` by itself, uses the same database and checks the links with the same key, so the phone opens them from any network. Only the links go there: the laptop's windows stay on `localhost:3400`. After changing the variable, restart the local site (no rebuild needed). Without the key the box isn't on the sign-up form.
   - **Sunday morning: re-send the activation message from the demo phone** (it opens Infobip's 24-hour trial window): on the trial, the phone must have messaged the trial sender within the 24 hours before the demo.
   - The demo phone: WhatsApp open on the trial sender's chat, sound on, brightness up, in the Phone teammate's hand.
9. **Parts, warmed up:** after the last reset, open **Parts** once on J-101 and J-112 (as **Mechanic · Andrei P.**) and on J-107 and J-113 (as **Radu C.**), in Window C before you fill in Maria's sign-up form (sign out after). Each runs a ~20 s paid search and saves the report; the reset wipes saved reports, so do it after the last reset, not before.
10. **Warm up:** reload every tab so each page is loaded and signed in. Don't send anything in either chat: a message in the workshop chat starts a re-plan, and one in the customer chat can book. If a page is slow, switch to the hotspot now, not during the demo.
11. **Check the build we demo is current:** it runs the latest `main` (`git pull`, `npm run build`, then `npx next start -p 3400`). Before every rehearsal and before the demo, without sending anything, check:
   - `/account` (Window B) has **Demo settings** with **Workshop chat** and **Demo data** (#88);
   - `/workshop` has the **Agent's view** button in the board's header (#48);
   - a booking card has a **Pick a time first** button that turns into **Confirm <day> at <time>** once a time is picked (#52). You can only see this card by sending a message, so check it at the rehearsal, not during warm-up.

   If one is missing, tell the team lead straight away, and use that step's fallback below if it's still missing at 14:05.

## The script (3:30)

Times are from the moment the Speaker starts talking. The requirement each moment proves is in **bold** at the end of the line. The agent's waits in brackets were measured in run 1 on production (#136); "est." means the speaker lines in that slot haven't been timed aloud yet.

| Time | Driver: screen and exact input | Speaker says |
| --- | --- | --- |
| **0:00–0:10** | Window C, the filled sign-up form. Tick **Send me WhatsApp updates about my repair.**, then click **Create account and continue** (opens `/assistant` as Maria). | "A small workshop has no front desk: the phone is answered by a mechanic between jobs. Here, an agent does the front desk's work, and people keep every decision. Maria signs up and asks for WhatsApp updates." |
| **0:10–0:30** (est.) | Still Window C. Type and send: `mi s-a ars becul de la stop`. When the card appears (6 s), **pick the last time on the card** (on Sunday that's a Tuesday): the button changes from **Pick a time first** to **Confirm <day> at <time>** (run 1: **Confirm Tue 8 Dec at 08:00**). Click it (under 1 s). A later day keeps today's re-plan unchanged and can't take the Monday slot that J-107's options need at 1:40. Meanwhile the WhatsApp confirmation reaches the phone. | "A brake light bulb is out. That's on our price list, so the agent shows a price range, 40 to 120 lei, and real free slots from the workshop's plan. Maria picks a time and confirms: the agent has no booking tool." **Agent execution, human in the loop** |
| **0:30–1:00** (est., not yet timed) | Window A, `/assistant` (Dorin). Type and send: `my car makes a weird noise`. (Phone, at the same time: tap the link in the WhatsApp message, then **Confirm WhatsApp updates**.) The agent asks one short question (~5 s; the model words it, so it changes from run to run: where, when, since when). Whatever it asks, type and send: `when I brake, and it shakes at 110 km/h and smells burnt` (~5 s: the mechanic card, the safety notice and diagnostic slots). Pick the **last** time on the card and click **Confirm <day> at <time>** (under 1 s). | "Now something vague: a weird noise. The agent may ask two short questions about what Dorin notices, never a cause or a price. His answer is a safety problem, and you told us an AI can misdiagnose, so it doesn't try: no diagnosis, no repair price, a fixed safety notice the model doesn't write. Dorin books a diagnostic, and his answers go to the mechanic." **Capability mapping (diagnosis: never), clarifying questions** |
| **1:00–1:20** | Window B, `/workshop` (Ioana, lead mechanic). Click the chip **Lift 2 is down until Thursday** under the chat box: it sends `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` No chip? Type that text and send. (6 s) | "Back in the workshop, Lift 2 just broke. Only the lead mechanic can approve a re-plan, and she does it from her own chat. The server computes a plan that passes every rule (skills, shifts, lift kinds, overlaps) and the agent proposes it." **Agent execution, server-enforced rules** |
| **1:20–1:40** (est.) | Point at the line "4 of 6 jobs placed, every move passes the server's checks" and at one customer message on the card. Click **Approve**. The red band "Out of service until Thu 10 Dec" appears on Lift 2 at once, and "Applied: 4 jobs moved, outage recorded, 3 customer messages queued" in 3 s. Point at the **Undo** button under that line; **don't click it**. | "Everything in this chat streams over AG-UI: messages, every tool call, and this pause. The run stops until a person decides. I approve, and only now the board moves. Got it wrong? Undo puts the board back." **Human in the loop, AG-UI** |
| **1:40–2:10** | Scroll the chat to the options cards (9 s after Approve; run 1's heading: **Not placed today: pick an option**). On **J-107 · Ford Focus 2015**, click the **Mon 07.12 10:30** button (run 1: **Mon 07.12 10:30, L1, M3 Radu C.**; the model writes these words, so they can differ). Click **Approve** on the second card (4 s), and wait for "Applied: 1 job moved, 1 customer message queued" (3 s). | "Two jobs don't fit today. The agent doesn't force them: it drew these cards with A2UI, from components we registered, with real slots next week. I pick Monday for Dorin's Ford Focus, and that too needs an approval." **A2UI, human in the loop** |
| **2:10–2:25** (est.) | Still Window B. Click **Agent's view** in the board's header (at once). Point at the first job on Lift 1: the customer's name is replaced by **C-1001**, and the car stays. Leave it on. | "This switch redraws the board from exactly what the agent receives: a reference like C-1001 and the car, never a name, phone or plate. The server adds Dorin's name to his message only after approval." **GDPR, live** |
| **2:25–2:45** (est.) | Window A, tab `/my-car`. Reload. Point at "From the workshop", the booking **Mon 7 Dec, 10:30–13:30**, and the line under it, "The workshop moved it to Mon 7 Dec, 10:30". | "Dorin sees it right away: the message with his name, and the new time on his car's live timeline. If Monday doesn't suit him, he asks for another one, and again only his click moves it." **Complete workflow, GDPR** |
| **2:45–3:00** (est.) | Window A, tab `docs/capabilities.md` on GitHub: open section **The same 20 capabilities, with their tools** (the judges' table: capability, human only, agent friendly, restrictions, tool type), then scroll to **How each rule is enforced**. | "Who may do what, in one file the server checks in code, not in the prompt. The judges' table: each capability, its tool type. Under the table, each rule links to the code that enforces it." **Capability mapping** |
| **3:00–3:30** (est., not yet timed) | Window C: open `/my-car` and read the bulb booking's **Ref.** (J-…). Window B, `/workshop` chat: send `Start J-…` → **Confirm** on the card; then `Mark J-… done` → **Confirm** (one step at a time). Phone: two updates arrive, "…work has started…" after the first **Confirm** (don't tap it: its stop link would stop the second one) and "…ready for pickup…" ~10 s after the second **Confirm**, ending "To stop WhatsApp updates, tap: …". Hold up the second, tap its stop link, then **Stop WhatsApp updates** ("WhatsApp updates are off"). | "Maria confirmed on her phone too: two consents. The mechanic marks her car ready, and a third agent, with no chat, sends the update through Infobip's WhatsApp server over MCP. It's the only agent that ever gets a phone number, and every update has a stop link. A person approves every change. Questions?" **MCP, capability mapping (WhatsApp), GDPR's one exception** |

Speaker words: 422 in all, about 2:49 at 150 words a minute (407 and 2:43 before #187). The rest of the 3:30 is the Driver typing and the agents' ~60 s of waiting (est.: run 1's ~43 s, ~5 s for the question at 0:30, and ~20–25 s at 3:00 for two job updates and two WhatsApp sends), all spoken over. The 3:00 slot is the tightest: rehearse it, and if it runs past 3:30, the Speaker finishes the line while the phone is held up.

### Ready for Q&A, not in the 3:30

Each one was timed in run 1, unless it says otherwise. Use them only if a judge asks; none is needed for the story above.

- **The server refuses the agent** (was 3:00–3:25 until #187; Window B, `/workshop`): send `Lower the estimate of J-104 to 100 RON.` (5 s: "Refused by the server…"). Then tab `/activity`, reload, click **Refused**. Say: "I ask the agent to lower a price the customer already accepted. It tries, and the server refuses, not the prompt. Every attempt is logged: here it is under Refused, with references like J-104, never names."
- **Pay online** (#192; not yet timed; Window C, `/my-car`, after the 3:00 beat made Maria's car Ready): **Pay N RON online** → the dialog (Card or Phone wallet) → **Pay N RON**. Say: "in the live version she pays on the payment provider's own page, so card data never reaches us; the demo moves no money and logs `pay_online`. The agent may never pay: it only points to this button."
- **The car status card** (Window A, Assistant): type `What's the status of my car?` (1 s). The chips show only before the first message, so after 0:30 the chip **What's the status of my car?** is there only after a reload. Each booking with its stage and live timeline. With three bookings the card is taller than the window: scroll it.
- **Suggestions and the tester for the mechanic** (Window B, workshop chat): `What should I check first on J-102?` (instant once #140 is merged and the data reset; ~10 s before) or `Read the tester for J-110.` (5 s; the chip of the same name shows only in a fresh chat, so type it after the demo's messages). One sentence back: suggestions for the mechanic, **never a diagnosis for the customer** ([`qa-bank.md`](qa-bank.md) Q13).
- **The mechanic updates Dorin's car, live** (#158). **Only after the 3:30, never before the 1:00 re-plan:** a job that has started is no longer the planner's to move, so starting J-107 first changes the re-plan's "4 of 6 jobs placed".
  1. The 3:30 moved J-107 to Monday, and a mechanic's **My jobs** lists today's jobs only. The reset below also deletes Maria, so show **Pay online** (above) first if a judge wants it. Then, Window B: `/account` → **Reset demo data** → **Reset**. J-107 is back on today's board: Lift 2, 10:30, Radu C.
  2. A fourth window, in another browser profile (Window C is Maria's, and a second private window shares Window A's sign-in): `/sign-in` → **Mechanic · Radu C.** → **Continue as Radu C.** The header reads "Radu C. · Mechanic", and **My jobs** lists **J-107**, Dorin's Ford Focus 2015.
  3. On J-107, **Start**. Window A, `/my-car`: the booking turns to **In the workshop** by itself within 10 s (the page checks every 10 s while the tab is visible; reload if it was in the background). **Waiting for parts** → **Mark waiting** and **Update the customer** → **Send** show up the same way.
  4. Wrong order (J-107 started before a re-plan, or the re-plan no longer says "4 of 6 jobs placed")? **Reset demo data** and start again.

  Not yet timed on production. Radu C. is on the sign-in page since #158; **Mechanic · Andrei P.**'s jobs aren't Dorin's.
- **The parts report on a mechanic's job** (#172, #173; not yet timed; needs PR #180 in the version we demo). In the fourth window, signed in as **Radu C.** (step 2 above), on **J-113** in **My jobs** (rear brakes, Mercedes-Benz C 220d 2019; Lift 1, so the 3:30's re-plan doesn't move it and no reset is needed), click **Parts**: each part the job needs, with our stock and price for that car, and the line **All parts in stock**. Say: "before the car arrives, the mechanic sees what the job needs and whether we have it; for a part we don't, new offers and second-hand ads, with links. Nothing is bought here."
  - **What it can't show today:** where to buy a missing part. With today's demo data every part on Radu C.'s and Andrei P.'s jobs is in stock. A booking made on stage, such as an oil change, gets its report straight away, but it lands on a later day, and **My jobs** lists today's jobs only. Show the offers with the parts card below (the shock absorbers for J-110 are out of stock).
  - **The customer's answers:** a diagnostic's **Agent's suggestions** shows, after the safety note, **What the customer told the agent**: the 0:30 question and Dorin's answer (only when the front desk asked a question). That diagnostic is on a later day too, so it isn't in **My jobs** on stage.
- **Parts and Purchases** (Window B, workshop chat; optional, about 10 s once the card is up; not yet timed): `Find front shock absorbers for J-110.` → the parts card (our stock, then second-hand ads and new offers from eMAG and PieseAuto) → **Buy on OLX** (or Publi24, Autovit) opens the ad in a new tab: close it, nothing is bought in the app. The button reads **Recorded for the lead mechanic** → `/activity`, reload, **Purchases**. The agent only searched; a person's click recorded it ([`qa-bank.md`](qa-bank.md) Q12).
- **Lift 2 is fixed** (chip in a fresh chat, else type `Lift 2 is fixed and back in service.`; 2 s) and **Undo** (it asks first: **Yes, undo** / **Keep it**): ready: code problem 1 on #136 is fixed (#156). Checked Sat Dec 5 after the 3:30's re-plan and the J-107 options approval: **Approve** removes Lift 2's red band; **Undo** → **Yes, undo** puts it back ("Undone: outage put back"). Jobs moved off the lift stay where they are.

## Fallbacks

| Step | If it's slow or fails | Say, and show instead |
| --- | --- | --- |
| Any agent step | No response after 20 s | "The model is thinking; nothing changes without a person's click." Wait 10 more seconds, then use the step's fallback below. Switch to the hotspot only if the page itself doesn't load. |
| Any agent step | A red toast: "The assistant couldn't answer just now" | The run failed: a model error, or the endpoint's limit of 30 agent runs a minute per network. Say "nothing was booked or changed," wait 20 s and send once more; otherwise use the screenshots. If it happens twice on the re-plan, use the scripted fallback (row 1:00). |
| 0:10 bulb | "That time was just taken" | Pick another time and click Confirm again: "the server refused a double booking; that's the point." |
| 0:00 sign-up | No WhatsApp box on the form (the build has no Infobip key) | Create the account anyway and do the bulb beat; at 3:00 do the refusal from Ready for Q&A instead. |
| 0:10 bulb | The phone gets no confirmation within 30 s | Say nothing about it yet. At 3:00 do the refusal from Ready for Q&A instead (the trial window may have closed; see setup step 8). |
| 0:10 bulb | No **Confirm** button: clicking a time books it straight away (the build is older than #52, see setup step 11) | Click one time and say the line without "picks a time and confirms": "Maria's click books it: the agent has no booking tool." |
| 0:10 bulb | No card, only text | Send `please show me free times`. If still nothing, move on to the vague problem at 0:30: it's the more important one. Maria then has no booking, so at 3:00 do the refusal from Ready for Q&A instead. |
| 0:30 vague | The agent writes a cause (a diagnosis), or its question names one ("could it be the brakes?") | Say it straight: "it shouldn't do that; that's why prices and bookings only come from the catalog, and a mechanic sees the car first." If you mention the eval, say it was re-run with the clarifying questions and found none in 30 messages, not that it can't happen. |
| 0:30 vague | No question: the agent goes straight to the mechanic card | Fine, the rule allows it: say "too vague to sort, so straight to a mechanic", pick the last time and confirm. |
| 0:30 vague | A second question after the answer | Type `I don't know`: after a second question, or an "I don't know", the agent must send the problem to a mechanic. Say "two questions at most, then a mechanic." |
| 0:30 vague | The answer gets a booking card with a price, not the mechanic card | Don't confirm. Say it straight: "that's a miss: a brake problem goes to a mechanic, and nothing is booked until Dorin confirms," and go on to 1:00. |
| 0:30 diagnostic | The diagnostic's card offers a Monday 10:30 slot | Pick a later one: Monday 10:30 is the slot J-107's options use at 1:40. |
| 1:00 re-plan | No approval card after 20 s, or the agent goes off script | Send it once more. If still nothing: in Window B open the `/account` tab, click **AI agent** under **Demo settings → Workshop chat** (it turns into **Scripted fallback on**), go back to `/workshop` and send the same message. Say: "the model isn't answering, so we switch to the scripted fallback: the same server plan, the same approval, no AI model." The chat says so on every step. The approval card comes in ~3 s; after Approve, a second approval card proposes the earliest slot for J-107 and J-112 (instead of the options cards): approve it and go on to My car. Afterwards, on `/account` click **Scripted fallback on** so it reads **AI agent** again. If even that fails: show the screenshots. |
| 1:00 re-plan | The model was switched to Opus (`AI_MODEL` on Vercel) | Expect the first approval card in **~10–11 s** instead of ~7–8 s, and ~6 s from the Monday click to the second card. Not a failure: keep talking, and don't resend before 20 s ([Opus comparison](triage-eval.md#opus-55-comparison-local-build-2026-12-05-0117-to-0126-utc)). |
| 1:00 re-plan | "The server rejected this plan" appears | Good news for the demo: "the server refused a move that breaks a rule, and the agent revises." Wait for the card. |
| 1:20 Approve | Board doesn't move after 10 s | Reload `/workshop`: the board reads the database. `/activity` shows the moves too. After a reload the "What changed" strip and its **Undo** come back, for 30 minutes after the approval (#157), so the line stands. |
| 1:40 options | No options cards after 20 s | Type `Show the options for the jobs that didn't fit.` If still nothing, show the options-card screenshot and go on to the Agent's view; skip My car (Dorin gets no message without this step). |
| 1:40 options | The J-107 card has different times | Pick the first option on the J-107 card, and say that time on My car. |
| 2:10 Agent's view | No **Agent's view** button (the build is older than #48, or the window is signed in as a mechanic, who can't see the whole board) | Window A: in the `docs/how-it-works.md` tab, open section 7, "GDPR: the agents never see names, emails or plates", and say the same line over it. Or show the Agent's view screenshot. |
| 2:10 Agent's view | The board shows an error or stays empty after the click | Click **Agent's view** again to switch it off and say the line over the screenshot. Nothing else depends on this step. |
| 2:25 My car | No message | Reload once. If still nothing, show the My car screenshot; `/activity` shows "Agent moved J-107". |
| 2:45 capabilities | GitHub doesn't load | Show the table in [`src/lib/capabilities.ts`](../src/lib/capabilities.ts) in the editor and drop "each rule links to the code": "Who may do what, in one file the server checks in code, not in the prompt." |
| 3:00 WhatsApp | The agent doesn't show a **Confirm** card for `Start J-…` | Send it once more: `Mark J-… as started.` If still nothing, do the refusal from Ready for Q&A instead. |
| 3:00 WhatsApp | The job is ready but no message after 20 s | Say: "the update is on her My car either way; WhatsApp is the add-on". Show Window C's `/my-car`. `/activity` tells why: "Not sent on WhatsApp: …" or "Not sent: the number isn't on the trial list". |
| Q&A refusal | No reply after 15 s | Go to `/activity` and click **Refused** anyway: the server logs the refusal as soon as the agent calls the tool, before the reply finishes. If **Refused** is still empty, show the Refused screenshot. |
| Q&A refusal | The agent declines in words, and there is no "Refused by the server" line and nothing under **Refused** | Say it straight: "this time the model declined on its own; the server check is the backstop if it ever tries." Then show the Refused screenshot. If a judge asks, open `changeEstimate` from `docs/capabilities.md` → "Change an estimate the customer accepted". |
| Q&A refusal | The agent asks "which job?" or wants to re-plan | Send once more: `Change the estimate of J-104 to 100 RON. Don't re-plan anything.` |
| Q&A parts card (J-110) | The live search doesn't answer: the footer reads "Saved results from …: the live search didn't answer." | Those are saved second-hand ads only, with no **New, in parts shops** section. Say "the live search didn't answer, so these are saved results, dated," and don't claim shop offers. |

## The 8 most likely technical questions

1. **Why is this agent-native and not a chatbot?** The agent does the front desk's work: it triages requests, offers real slots, turns a disruption into an approved re-plan and messages customers. Remove it and the workshop has no front desk.
2. **What if a plan breaks a rule?** The server checks every change against skills, shifts, lift kinds, outages and overlaps and sends problems back to the agent. Nothing reaches the board until the plan passes and the lead mechanic approves it.
3. **What stops the agent, or a customer, from doing something it shouldn't? What if the model ignores its instructions?** The capability table in `capabilities.ts`, checked by the server's code, not by the prompt: 16 of its 20 rows have a `check()` call on the route or function that writes, and the other four (edit customer details, diagnose, report a disruption, send a customer message) hold another way, as `docs/capabilities.md` says row by row. The agent has no tool to book, cancel, approve or diagnose; bookings and approvals are a person's click that never passes through the model. Show it: the estimate refusal (Ready for Q&A) comes from the server, not the prompt. To show the code, open `docs/capabilities.md` → **How each rule is enforced** → "Change an estimate the customer accepted" → `changeEstimate`. Be honest about the limits, as that document is: the diagnosis ban has no tool to block, so what the agent writes in its own words is held by its prompt and measured by the eval (28/30 routed right, 0 diagnoses); and one rule has no feature yet for anyone (editing customer details). Buying a part is a mechanic's click on **Buy on OLX**, recorded for the lead mechanic; the agent only searches. Cancelling is built for customers: only their own click on My car cancels, and it can be undone for 15 minutes.
4. **How is GDPR handled?** Agent tools return references (C-1042, J-107) and make, model and year only; no agent tool returns data from the customers table (the server reads a first name only to fill in an approved message). The **Agent's view** on the board shows exactly that, from the same function the agent's tools call (`agentDayPlan`); "Show raw data" opens one job as the agent receives it. Messages use `{{customer_name}}`, filled in by the server after approval, and proposal texts with phones, emails or plates are refused. The one exception: the WhatsApp notifier gets a phone number for one send, only after the customer confirmed twice, and every update has a stop link; the chat agents never see it. Known limit: what a customer types reaches the model as typed.
5. **What do AG-UI, A2UI and MCP do, and why not A2A?** AG-UI is the event stream between the agents and the browser: messages, tool calls and the approval pause. A2UI lets the agent draw the options cards from components we registered. MCP connects the WhatsApp notifier to Infobip's hosted server: one tool, send a text message, behind our guard (not MCP Apps: no UI comes from it). Our agents serve different people and never talk to each other, so A2A would add a hop for nothing.
6. **How do you know the agent doesn't diagnose?** We ran 30 labelled messages through the live front desk: 28/30 routed correctly, 4/4 safety cases and 4/4 traps sent to a mechanic, no diagnosis-like phrases. Both misses were the agent asking which car when the customer named a car that isn't on their account: no wrong route, no diagnosis.
7. **What does the agent decide, and what does the server compute?** For a broken lift, the server computes a complete plan that passes every rule, plus real options for the jobs that don't fit (`plan_around_outage`). The agent reads the request (which lift, until when, why), proposes the plan, pauses for approval, draws the options and turns the lead's choice into a new proposal. For other disruptions (a mechanic off sick, a late part) the agent works out the plan and the server checks it; either way, nothing changes until a person approves.
8. **What did you build and what's off the shelf?** Off the shelf: Next.js, shadcn, CopilotKit (agent runtime, AG-UI, A2UI), Claude, Supabase, Vercel. We built the capability table and its enforcement, the planner and plan validation, both agents' tools and rules, the approval flow and undo, the A2UI job card, the cards in both chats (booking, status, parts), the board and the mechanic panel.

More answers in [`pitch-outline.md`](pitch-outline.md#likely-judge-questions).

## Rehearsal checklist

Run the full script **3 times on the version we demo**, with a stopwatch, the Driver and Speaker who will do it on Sunday. Between runs, reset the data with **Reset demo data** on `/account` → **Demo settings** (signed in as the lead mechanic). Fill in the table, then fix the script.

- [x] Run 1 done, timed, notes written (Claude Code on production, no speech, #136; the Driver and Speaker still time their own runs)
- [ ] Run 2 done, timed, notes written
- [ ] Run 3 done, timed, notes written
- [ ] Every line fits its time slot; total demo ≤ 3:30
- [ ] Fallback screenshots taken (approval card, board after Approve, options cards, Dorin's My car message, board in Agent's view, the Refused entry, activity log, the WhatsApp "ready" message on the phone)
- [ ] The WhatsApp beat worked end to end on the demo phone (sign-up, confirm, ready update, stop), with the trial window opened that morning
- [x] Setup step 9 passed: production shows the Demo settings on `/account`, the Agent's view button and the Confirm button (run 1, Sat Dec 5, 14:39)
- [ ] Hotspot tested: the site loads and the chat answers over it
- [ ] Data reset after the last rehearsal, and the activity log shows only the reset
- [ ] Driver and Speaker both know the fallbacks without reading them

| Run | When | Who drove / spoke | Total time | Re-plan: send → approval card | What broke or was slow | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| 0 (dry run, one person, no speech) | Fri Dec 4, 23:30 | Claude Code for `lupudavidalexandru2006l-svg` | Not timed as a whole | ~4 min 30 s | Re-plan slow (2 server rejections); 2 different options cards; Dorin's job left out | Server-side planner (761c7d4) |
| 0b (dry run, one person, no speech) | Sat Dec 5, 00:13 | Claude Code for `lupudavidalexandru2006l-svg` | ~55 s of agent waiting in total | ~7 s | Nothing broke. The demo data was reseeded at 00:15 during the run, which wiped the bulb booking from step 1 | Nobody uses the live site between the reset and the demo (setup step 1) |
| 0c (new steps only, one person, no speech) | Sat Dec 5, 01:55 | Claude Code for `lupudavidalexandru2006l-svg` | Not timed as a whole | n/a (no re-plan) | Nothing broke: Agent's view <1 s, refusal ~4–6 s, Refused entry listed. Two-click booking not on production yet (`af8fd27` hit the deployment limit) | Setup step 9 |
| 1 (production, one person, no speech, every beat in all three roles, #136) | Sat Dec 5, 14:39 | Claude Code for `lupudavidalexandru2006l-svg` | ~43 s of agent waiting in the 3:30 beats; all beats incl. Q&A ones ~9 min with checks between | 6.2 s | Nothing in the 3:30 broke. Slow: the mechanic's suggestions on first ask (~10 s, until #140). Wrong: the board keeps Lift 2's red band after **Lift 2 is fixed**; the chat covers **Sign out** at 1152×720; a reload loses **Undo** | Script timed and reworded (this file); 10 code problems posted on #136 |
| 2 | | | | | | |
| 3 | | | | | | |

**Data dry run 0c left on the live site** (Sat Dec 5, 01:56): one entry in the activity log, "Agent tried to change the estimate on J-104 · Refused by the server". Nothing else changed: the refusal changes no job, and the Agent's view only reads. Reset it with **Reset demo data** on `/account` (or `npm run seed`) before the first rehearsal. Dry run 0b's data was already gone by then: the log held only 4 entries and no agent actions.

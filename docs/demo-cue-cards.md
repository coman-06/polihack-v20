# Demo cue cards (Sun Dec 6, 14:05)

From [`demo-script.md`](demo-script.md) (#62): same times, order and typed text. If the script changes, change these too. Waits in brackets were timed on production in run 1 (#136); "est." = speaker line not yet timed aloud. Each card is shorter than one A4 page, but GitHub's print adds its header and doesn't start a card on a new page: to print one card alone, paste it into a doc, or read it on a phone.

## Driver card

**Setup, 13:35–13:50**
- [ ] **B** (normal window): `/sign-in` → **Lead mechanic · Ioana M.** Tabs `/workshop`, `/activity`, `/account`. On `/account`: **Reset demo data** → **Reset**; then nobody uses the app (local or deployed: one database).
- [ ] **B** `/account` → **Demo settings → Workshop chat** reads **AI agent**, not **Scripted fallback on**.
- [ ] **A** (private window): `/sign-in` → **Demo customer · Dorin** (opens `/assistant`). Tabs `/assistant`, `/my-car`, GitHub `docs/capabilities.md` (at **How each rule is enforced**; **The same 20 capabilities, with their tools** is just above it), GitHub `docs/how-it-works.md`.
- [ ] **Parts warm-up** (after the last reset; ~20 s paid search each): **Parts** once on J-101, J-112 (**Andrei P.**) and J-107, J-113 (**Radu C.**), in C; sign out after.
- [ ] **C** (another browser, e.g. Edge): `/sign-in`, sign-up form filled: `Maria Ionescu`, the demo phone's number, a fictional email, Dacia Logan 2018, a fictional plate, terms ticked. **WhatsApp box unticked. Don't reload.**
- [ ] **WhatsApp:** build has the Infobip key, sender, `WHATSAPP_TEST_TO` (demo phone), `PUBLIC_SITE_URL=https://polihack-v20.vercel.app` (the phone opens the links there, from any network), no dry run. **Sunday morning: re-send the activation message from the demo phone** (opens Infobip's 24-hour trial window).
- [ ] All three maximised, **zoom 125%**: 4 lifts visible with the chat open.
- [ ] **Build current:** the latest `main`; **Demo settings** on `/account`, **Agent's view** on `/workshop`, **Pick a time first** → **Confirm <day> at <time>** on a booking card (at rehearsal). Missing → team lead.
- [ ] Hotspot on and joined once; notifications off; screenshots folder ready. Reload every tab, **send nothing**.

**Run** (time · tab · do → wait for)
1. **0:00** C sign-up form · tick **Send me WhatsApp updates about my repair.** → **Create account and continue** (opens `/assistant`).
2. **0:10** est. C `/assistant` · `mi s-a ars becul de la stop` → card (6 s) → the **last** time on the card (Sunday: a Tuesday) → **Confirm <day> at <time>**.
3. **0:30** est., not timed · A `/assistant` · `my car makes a weird noise` → one question (~5 s, wording varies) → `when I brake, and it shakes at 110 km/h and smells burnt` → mechanic card (~5 s) → the **last** time (not Mon 10:30) → **Confirm <day> at <time>**. A second question → `I don't know`.
4. **1:00** B `/workshop` · chip **Lift 2 is down until Thursday** (no chip: type `Lift 2 is broken until Thursday. Re-plan today's jobs on it.`) → approval card (6 s).
5. **1:20** est. B · point at "4 of 6 jobs placed…" → **Approve** → red band on Lift 2 (at once), "Applied: 4 jobs moved…" (3 s) → point at **Undo**, **don't click**.
6. **1:40** B · options cards (9 s; run 1: **Not placed today: pick an option**) → J-107: the **Mon 07.12 10:30** button (model-written, wording varies) → **Approve** (4 s) → "Applied: 1 job moved, 1 customer message queued" (3 s).
7. **2:10** est. B · **Agent's view** (at once) → point at **C-1001**, first job on Lift 1. Leave it on.
8. **2:25** est. A `/my-car` · reload → point at "From the workshop", **Mon 7 Dec, 10:30–13:30**, "The workshop moved it to Mon 7 Dec, 10:30".
9. **2:45** est. A GitHub `docs/capabilities.md` · open section **The same 20 capabilities, with their tools** (the judges' table: capability, human only, agent friendly, restrictions, tool type), then scroll to **How each rule is enforced**.
10. **3:00** est., not timed · C `/my-car` · read the bulb booking's **Ref.** (J-…) → B `/workshop` chat · `Start J-…` → **Confirm** → `Mark J-… done` → **Confirm**. The Phone teammate does the rest.

**If stuck:** 20 s, no answer → wait 10 s, then the fallback. Model on Opus → first approval card ~10–11 s, not a failure. Board stuck → reload `/workshop` (the "What changed" strip and its Undo come back, #157). Re-plan fails twice → B `/account` → **AI agent** (→ **Scripted fallback on**), back to `/workshop`, resend, approve both cards, then `/account` → **Scripted fallback on** (→ **AI agent** again; staying on the scripted fallback is fine too: it handles `Start J-…` and `Mark J-… done` at 3:00). No options → `Show the options for the jobs that didn't fit.` No Agent's view → A GitHub `docs/how-it-works.md`, section 7. No WhatsApp box at 0:00, or no confirmation on the phone by 0:30 → at 3:00 do the refusal (Ready for Q&A). Else → screenshots.

## Phone card

- **Setup:** WhatsApp open on the trial sender's chat (activation message re-sent Sunday morning), sound on, brightness up.
- **0:10–0:30:** the confirmation arrives ("…Tap to confirm: …").
- **0:30:** tap the link → **Confirm WhatsApp updates** ("You're all set").
- **3:00:** two updates arrive. The first, "…work has started…", comes after the Driver's first **Confirm**: don't tap it (its stop link would stop the second). The second, "…ready for pickup…", comes ~10 s after the second **Confirm** → hold it up → tap **its** stop link → **Stop WhatsApp updates** → "WhatsApp updates are off" → hold it up.

## Speaker card

| Time | Cue | Proves |
| --- | --- | --- |
| 0:00 | No front desk; an agent does its work, **people keep every decision**. Maria signs up, **asks for WhatsApp updates**. | |
| 0:10 est. | Bulb: **40 to 120 lei**, real slots. Maria confirms: **no booking tool**. | **Agent execution, human in the loop** |
| 0:30 est. | Vague: **at most two questions**, never a cause or price. His answer is a safety problem: **no diagnosis, no repair price**, safety notice. Diagnostic booked; **his answers go to the mechanic**. | **Capability mapping (diagnosis: never), clarifying questions** |
| 1:00 | Lift 2 broke. Only the lead approves. **The server's plan passes every rule.** | **Agent execution, server-enforced rules** |
| 1:20 est. | Streams over **AG-UI**; **the run pauses for a person**. Only now the board moves. **Undo** puts it back. | **Human in the loop, AG-UI** |
| 1:40 | Two don't fit: **A2UI** cards, real slots. Monday for Dorin: **another approval**. | **A2UI, human in the loop** |
| 2:10 est. | What the agent receives: **C-1001 and the car, never a name**. Name added after approval. | **GDPR, live** |
| 2:25 est. | His name, his new time on the **live timeline**. Another time? **Only his click moves it.** | **Complete workflow, GDPR** |
| 2:45 est. | **One file, checked by the server's code, not the prompt.** The judges' table: **each capability, its tool type**. Each rule links to its code. | **Capability mapping** |
| 3:00 est. | Maria confirmed on her phone: **two consents**. Car ready: **a third agent, no chat**, sends it through Infobip's WhatsApp server **over MCP**. **The only agent that ever gets a phone number**; every message has **a stop link**. A person approves every change. Questions? | **MCP, capability mapping (WhatsApp), GDPR's one exception** |

**If it goes wrong, say:**
- **Slow (20 s):** "The model is thinking; nothing changes without a person's click."
- **Re-plan fails twice, scripted fallback on:** "The model isn't answering, so we switch to the scripted fallback: the same server plan, the same approval, no AI model."
- **No WhatsApp message at 3:00:** "The update is on her My car either way; WhatsApp is the add-on."
- **Refusal declined in words, nothing under Refused:** "This time the model declined on its own; the server check is the backstop if it ever tries."

**Ready for Q&A, not in the 3:30** (timed in run 1):
- B `/workshop`: `Lower the estimate of J-104 to 100 RON.` → "Refused by the server…" (5 s) → `/activity`, reload, **Refused**. **The server refuses, not the prompt**; logged under Refused (was 3:00 until #187).
- C `/my-car` (after 3:00, Maria's car is Ready; not timed): **Pay N RON online** → **Pay N RON**. Live version: **the payment provider's page, card data never reaches us**; demo: no money moves, `pay_online` logged. **The agent never pays.**
- A: type `What's the status of my car?` (chips show only in a fresh chat) (1 s): stages and live timeline; scroll if three bookings.
- B: `What should I check first on J-102?` (instant after #140 + reset, else ~10 s) or type `Read the tester for J-110.` (5 s). Suggestions for the mechanic, **never a diagnosis for the customer** (qa-bank Q13).
- Mechanic, live for Dorin (**only after the 3:30**: J-107 started before the re-plan breaks "4 of 6"; the reset deletes Maria, so show Pay online first): B `/account` → **Reset demo data** → **Reset** (J-107 back on today) → fourth window (another browser profile; C is Maria's) → **Mechanic · Radu C.** → J-107 **Start** → A `/my-car`: **In the workshop** (≤10 s). Then **Mark waiting**, **Update the customer** → **Send**. Wrong order → **Reset demo data**, start again.
- Parts (optional, ~10 s, not timed): B `Find front shock absorbers for J-110.` → **Buy on OLX** (close the ad's tab) → **Recorded for the lead mechanic** → `/activity`, reload, **Purchases**. **The agent only searched; a person bought** (qa-bank Q12).
- B: **Lift 2 is fixed** (chip in a fresh chat, else type it) → **Approve**: the red band goes (fixed in #156). **Undo** → **Yes, undo**: "Undone: outage put back". Moved jobs stay where they are.

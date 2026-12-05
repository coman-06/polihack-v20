# Demo cue cards (Sun Dec 6, 14:05)

From [`demo-script.md`](demo-script.md) (#62): same times, order and typed text. If the script changes, change these too. "est." = not yet timed aloud. Each card is shorter than one A4 page, but GitHub's print adds its header and doesn't start a card on a new page: to print one card alone, paste it into a doc, or read it on a phone.

## Driver card

**Setup, 13:35–13:50**
- [ ] **B** (normal window): `/sign-in` → **Lead mechanic · Ioana M.** Tabs `/workshop`, `/activity`, `/account`. On `/account`: **Reset demo data** → **Reset**; then nobody uses the site.
- [ ] **B** `/account` → **Demo settings → Workshop chat** reads **AI agent**, not **Scripted fallback on**.
- [ ] **A** (private window): `/sign-in` → **Demo customer · Dorin** (opens `/assistant`). Tabs `/assistant`, `/my-car`, GitHub `docs/capabilities.md` (at **How each rule is enforced**), GitHub `docs/how-it-works.md`.
- [ ] Both maximised, **zoom 125%**: 4 lifts visible with the chat open.
- [ ] **Live site current:** **Demo settings** on `/account`, **Agent's view** on `/workshop`, **Confirm** on a booking card (at rehearsal). Missing → team lead.
- [ ] Hotspot on and joined once; notifications off; screenshots folder ready. Reload every tab, **send nothing**.

**Run** (time · tab · do → wait for)
1. **0:00** A `/assistant` · nothing, the Speaker opens.
2. **0:10** est. A `/assistant` · `mi s-a ars becul de la stop` → card (~6 s) → the **last** time on the card (Sunday: a Tuesday) → **Confirm**.
3. **0:35** A `/assistant` · reload, `the car shakes at 110 km/h and smells burnt when braking, what is it?` → mechanic card (~7 s).
4. **1:00** B `/workshop` · `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` → approval card (~7 s).
5. **1:20** est. B · point at "4 of 6 jobs placed…" → **Approve** → red band on Lift 2 (~4 s) → point at **Undo**, **don't click**.
6. **1:40** B · options cards (~12 s) → J-107: **Mon 07.12 at 10:30 on L1 with M3 Radu C.** → **Approve** (~7 s) → "Applied: 1 jobs moved…" (~8 s).
7. **2:10** est. B · **Agent's view** → point at **C-1001**, first job on Lift 1. Leave it on.
8. **2:25** est. A `/my-car` · reload → point at "From the workshop", **Mon 7 Dec, 10:30–13:30**.
9. **2:45** est. A GitHub `docs/capabilities.md` · at **How each rule is enforced**; scroll up to the table once, then back.
10. **3:00** est. B `/workshop` · `Lower the estimate of J-104 to 100 RON.` → "Refused by the server…" (~4–6 s) → `/activity`, reload, **Refused**.
11. **3:25** est. B `/activity` · stay.

**If stuck:** 20 s, no answer → wait 10 s, then the fallback. Model on Opus → first approval card ~10–11 s, not a failure. Re-plan fails twice → B `/account` → **AI agent** (→ **Scripted fallback on**), back to `/workshop`, resend, approve both cards, then `/account` → **AI agent** again (the 3:00 refusal needs the model). No options → `Show the options for the jobs that didn't fit.` No Agent's view → A GitHub `docs/how-it-works.md`, section 7. Slow refusal → **Refused** anyway. Else → screenshots.

## Speaker card

| Time | Cue | Proves |
| --- | --- | --- |
| 0:00 | No front desk; an agent does its work, **people keep every decision**. | |
| 0:10 est. | Bulb, in Romanian: **40 to 120 lei**, real slots. Dorin confirms: **no booking tool**. | **Agent execution, human in the loop** |
| 0:35 | No safe answer from text: **no diagnosis, no price**, safety notice, a mechanic. | **Capability mapping (diagnosis: never)** |
| 1:00 | Lift 2 broke. Only the lead approves. **The server's plan passes every rule.** | **Agent execution, server-enforced rules** |
| 1:20 est. | Streams over **AG-UI**; **the run pauses for a person**. Only now the board moves. **Undo** puts it back. | **Human in the loop, AG-UI** |
| 1:40 | Two don't fit: **A2UI** cards, real slots. Monday for Dorin: **another approval**. | **A2UI, human in the loop** |
| 2:10 est. | What the agent receives: **C-1001 and the car, never a name**. Name added after approval. | **GDPR, live** |
| 2:25 est. | His name, his new time. Another time? **Only his click moves it.** | **Complete workflow, GDPR** |
| 2:45 est. | **One file, checked on every request.** Each rule links to its code: let's break one. | **Capability mapping** |
| 3:00 est. | Lower an accepted price: **the server refuses, not the prompt.** Logged under Refused. | **Capability mapping enforced, auditability** |
| 3:25 est. | A person approves every change. Questions? | |

**If it goes wrong, say:**
- **Slow (20 s):** "The model is thinking; nothing changes without a person's click."
- **Re-plan fails twice, scripted fallback on:** "The model isn't answering, so we switch to the scripted fallback: the same server plan, the same approval, no AI model."
- **Refusal declined in words, nothing under Refused:** "This time the model declined on its own; the server check is the backstop if it ever tries."

**Ready for Q&A, not in the 3:30:** in B's workshop chat, `What should I check first on J-102?` or `Read the tester on J-102.` One sentence back: suggestions for the mechanic, **never a diagnosis for the customer** (qa-bank Q13).

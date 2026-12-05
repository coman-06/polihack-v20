# Demo cue cards (Sun Dec 6, 14:05)

Two one-page cards made from [`demo-script.md`](demo-script.md) (issue #62): the **Driver** clicks and types, the **Speaker** talks. Same times, order and typed text as the script. If the script changes, change these cards too. "est." = not yet timed aloud on the live site. Print only your own card: it starts at its heading.

## Driver card

**Setup, 13:35–13:50** (script: Setup)

- [ ] **Window B** (normal window): `/sign-in` → **Workshop staff → Lead mechanic · Ioana M. → Continue**. Tabs: `/workshop`, `/activity`.
- [ ] **Reset:** `/workshop` header → **Reset demo data** → **Reset** (15 jobs). After the last rehearsal; nobody uses the site after it.
- [ ] `/workshop` header button reads **AI agent**, not **Scripted fallback on**.
- [ ] **Window A** (private window): `/sign-in` → **Customers → Demo customer · Dorin → Continue** (opens `/request`). Tabs: `/request`, `/my-car`, `/capabilities`.
- [ ] Both windows maximised, **zoom 125%**. Board shows all 4 lifts with the chat open (window ≥ 1440×900 screen px).
- [ ] **Production current:** `/capabilities` has **How each rule is enforced** + **Try it**; `/workshop` has **Agent's view**; a booking card has **Pick a time** + **Confirm** (check at rehearsal). Missing → tell the team lead now.
- [ ] Venue Wi-Fi on; phone hotspot on and joined once. Notifications off, charger in, no other tabs.
- [ ] Fallback screenshots in a desktop folder. Reload every tab; **send nothing** in either chat.

**Run** (time · window and tab · action · wait for)

1. **0:00** · A `/request` · nothing, the Speaker opens.
2. **0:10** (est.) · A `/request` · send `mi s-a ars becul de la stop` · card (~6 s) → pick a time **not today** (e.g. Mon 7 Dec 10:00) → **Confirm Mon 7 Dec at 10:00** · "Booked for…".
3. **0:35** · A `/request` · reload, send `the car shakes at 110 km/h and smells burnt when braking, what is it?` · mechanic card + safety notice (~7 s).
4. **1:00** · B `/workshop` · send `Lift 2 is broken until Thursday. Re-plan today's jobs on it.` · approval card (~7 s).
5. **1:20** (est.) · B `/workshop` · point at "4 of 6 jobs placed…" and one customer message → **Approve** · red band on Lift 2, "Applied: 4 jobs moved…" (~4 s).
6. **1:40** · B `/workshop` · scroll to options cards (~12 s) → on **J-107 · Ford Focus 2015** click **Mon 07.12 at 10:30 on L1 with M3 Radu C.** → **Approve** (~7 s) · "Applied: 1 jobs moved…" (~8 s).
7. **2:10** (est.) · B `/workshop` · click **Agent's view** · first job on Lift 1 shows **C-1001**; point at it, leave it on.
8. **2:25** (est.) · A `/my-car` · reload · point at "From the workshop" and **Mon 7 Dec, 10:30–13:30**.
9. **2:45** (est.) · A `/capabilities` · scroll past the table to **How each rule is enforced**.
10. **3:00** (est.) · B `/workshop` · send `Lower the estimate of J-104 to 100 RON.` · "Refused by the server…" (~4–6 s) → tab `/activity`, reload, click **Refused**.
11. **3:25** (est.) · B `/activity` · stay. Questions.

**If stuck:** no answer after 20 s → wait 10 s, then the step's fallback. Re-plan fails twice → click **AI agent** (→ **Scripted fallback on**), send the same message, approve both cards. No options cards → send `Show the options for the jobs that didn't fit.` No Agent's view → A: `/how-it-works#gdpr`. Refusal slow → `/activity` → **Refused** anyway. Anything else → screenshots.

## Speaker card

| Time | Cue (the key phrase) | Proves |
| --- | --- | --- |
| 0:00 | No front desk: the phone is answered by a mechanic between jobs. An agent does the front desk's work; people keep every decision. | |
| 0:10 (est.) | Bulb in Romanian → on the price list: **40 to 120 lei**, real free slots. Dorin picks and confirms: **no booking tool**. | **Agent execution, human in the loop** |
| 0:35 | No safe answer from text: **no diagnosis, no price**, fixed safety notice, a mechanic's appointment. | **Capability mapping (diagnosis: never)** |
| 1:00 | Lift 2 broke. A mechanic reports, only the lead approves. **The server computes a plan that passes every rule**; the agent proposes it. | **Agent execution, server-enforced rules** |
| 1:20 (est.) | All of this streams over **AG-UI**; the run **pauses until a person decides**. Approve: only now the board moves. | **Human in the loop, AG-UI** |
| 1:40 | Two jobs don't fit: cards drawn with **A2UI**, real slots next week. Monday for Dorin, and **that too needs an approval**. | **A2UI, human in the loop** |
| 2:10 (est.) | Exactly what the agent receives: **C-1001 and the car, never a name, phone or plate**. Name added after approval. | **GDPR, live** |
| 2:25 (est.) | Dorin sees the message with his name and the new time. Another time? **Only his click moves it.** | **Complete workflow, GDPR** |
| 2:45 (est.) | **One file the server checks on every request.** Each rule links to its code, so let's break one. | **Capability mapping** |
| 3:00 (est.) | Lower an accepted price: **the server refuses, not the prompt.** Logged under Refused, references only. | **Capability mapping enforced, auditability** |
| 3:25 (est.) | A person approves every change. Questions? | |

**If it goes wrong, say:**

- **An agent step is slow (20 s):** "The model is thinking; nothing changes without a person's click."
- **The re-plan fails twice, and the Driver switches to the scripted fallback:** "The model isn't answering, so we switch to the scripted fallback: the same server plan, the same approval, no AI model."
- **The refusal: the agent declines in words, nothing under Refused:** "This time the model declined on its own; the server check is the backstop if it ever tries."

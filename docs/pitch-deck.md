# Pitch deck content (Sun Dec 6, 17:30)

Issue #30. **5 minutes of pitch, then 2 minutes of questions.** This file is the deck's content, ready to paste: for each slide, the title, the on-slide text, the speaker notes and the visual. The slides themselves get built from it, with the screenshots listed at the end.

**The deck we present** is the Romanian one, *Workshop desk — Pitch (RO)*: 15 slides built from this content, with the speaker script in Romanian. Its order: cover; the problem (our survey: 49% of drivers who phoned a workshop didn't get through first time, 77% want to book online); Romania; the solution; triage; the Lift 2 re-plan; tester, WhatsApp and parts; under the hood (the capability table, GDPR, the three protocols); validation (the survey and the test); market; competition; go-to-market; business model (499 RON, or 699 with WhatsApp); team; thank you. This file keeps the English content and the sources.

**Timing: 15 slides (13, plus 2b and 9b from #169), 4:55 planned (295 s), about 4:55 estimated read-aloud.** The estimate counts the speaker notes' words (736 since #187, which added MCP on slide 7, the WhatsApp exception on slide 8 and the add-on on slide 12; 713 after #178, which took out the interview placeholders; 723 after #169's review trim of slide 2; without the source brackets) at 150 words a minute. #169 added slides 2b (jobs to be done) and 9b (opportunity solution tree), 10 s each, mostly read off the slide; slides 2 and 9 gave up 5 s each to pay for them. Recounted for #95: the "Claude Code for the workshop" line on slides 3 and 6 and the parts update on slide 13 were paid for by shorter notes on those same slides. Slide 11 (the competition) was added on Dec 5 and paid for by shorter notes on slides 6, 9 and 12, so the total didn't grow. Nobody has read it aloud with a stopwatch yet: the first rehearsal does that and writes the real time here: _to fill_.

Sources: [`pitch-outline.md`](pitch-outline.md), [`market.md`](market.md), [`validation.md`](validation.md), [`triage-eval.md`](triage-eval.md), [`brief.md`](brief.md), [`demo-script.md`](demo-script.md), [`README.md`](../README.md), `src/lib/capabilities.ts`, [`how-it-works.md`](how-it-works.md), [`capabilities.md`](capabilities.md) and the site itself. The source of each number is in brackets after it in the speaker notes; take the brackets out when you speak.

**Judging weights** (from [`brief.md`](brief.md)): technical 50%, pitch 25%, validation 12.5%, market 12.5%. Slides 4–8 carry the technical half; slides 9–12 carry validation, market and competition, sized to their weight.

**Our position in one line** (say it the same way everywhere): *Claude Code, but for the auto workshop: an agent that works inside the workshop's own tools, asks permission before it changes anything, and can undo. AI receptionists answer the phone for a shop that has staff behind it; we are the front desk for a workshop that has none, and we re-plan the day when it falls apart.* Three things no competitor we found has together: the diagnosis rule built in for every workshop and measured, the re-plan with the lead mechanic's approval, and chat agents that never receive a customer's name or number (only the WhatsApp notifier gets a number, for updates the customer confirmed twice). Slide 11 and [`market.md`](market.md) §4 have the comparison.

**Evidence:** an anonymous driver survey with 79 answers ([`validation.md`](validation.md) §2.3), desk research, the judges' feedback (Fri Dec 4) and our own test. No workshop interviews: what we haven't tested is marked "to test", with what we would measure in a pilot with a real workshop. Never put a made-up number on a slide.

---

## 1. The phone nobody answers (20 s)

**On slide:**
> **Nearly 30%** of service calls to US repair shops are dropped.
> **68%** of those callers never call back.

**Speaker notes:**
"The phone rings in a workshop. The mechanic has both hands in an engine, and the customer hangs up. In the US, repair businesses drop nearly 30% of the calls asking for service [Marchex, via Auto Service World; `market.md` §3]. Sixty-eight percent of those callers don't try again [same]. That's a booked job going to the competitor."

**Visual:** Just the two numbers, huge, on a dark background. Small source line: "Marchex, via Auto Service World."

---

## 2. Who has this problem (15 s)

**On slide:**
> **20,848** repair businesses in Romania. **3 people** each, on average.
> **8.8 million** cars, **15.6 years** old on average.

**Speaker notes:**
"In Romania it's worse: 20,848 repair businesses, three people each on average [Eurostat 2024; `market.md` §1], so nobody's job is the front desk. They service 8.8 million cars, 15.6 years old on average [DGPCI, end of 2025; ACEA; `market.md` §1], with a phone, a notebook and WhatsApp."

**Visual:** Two big numbers side by side. Under them, a row of three small icons drawn as shapes: phone, notebook, chat bubble ("how it's done today").

---

## 2b. Four jobs to be done (10 s)

**On slide:** four rows, one per person. The evidence is small print under each job.

| Who | The job, as we frame it | Evidence we have |
| --- | --- | --- |
| Driver with a vague symptom | "Help me get my car looked at without being guessed at or overcharged." | Domain experts (the judges, Fri Dec 4): an AI can misdiagnose from a description [`validation.md` §2.1]. Drivers, in our survey: 32.9% want a mechanic with no guessing, 39.2% a cause and a price even if uncertain [`validation.md` §2.3]. |
| Driver with a known job | "I need a price and a slot before I drive in." | Our survey: 77% rate booking online at any hour 4 or 5 out of 5 [`validation.md` §2.3]. BMW Group Romania's service network: 65+ online bookings a day (a dealer network, not independents) [`validation.md` §2.2]. |
| Mechanic | "Help me keep my day running when a lift goes down, without phoning every customer." | 3 people per repair business on average, 66% with 0–1 persons: nobody's job is the front desk [`validation.md` §2.2]. Re-plans a week: to test. |
| Lead mechanic | "Help me approve changes in one place and undo them if they're wrong." | To test: none yet. In a pilot we'd measure how often they approve a plan unchanged and how often they undo one. |

**Speaker notes:**
"Four jobs, as we frame them, each with the evidence we have [`validation.md` §2]."

**Visual:** The table above, the job in large type, the evidence in small type. "To test" cells stay visible as "to test".

---

## 3. The agent is the front desk (15 s)

**On slide:**
> **Claude Code, but for the auto workshop.**
> An **AI agent does the front desk's work**, **asks before it changes anything**, and **can undo**.

**Speaker notes:**
"Workshop desk is Claude Code, but for the auto workshop with no front-desk advisor. The agent books simple jobs, sends anything complex to a mechanic, and re-plans the day when a lift breaks. It asks before any change, and can undo it."

**Visual:** Screenshot S3, the home page hero, cropped to the headline and the three example replies.

---

## 4. It knows when not to answer (25 s)

**On slide:**
> Simple job → **price range and real slots**.
> Complex or unsafe → **no diagnosis, a mechanic's appointment**.

**Speaker notes:**
"A brake light bulb is on the price list, so the agent shows 40 to 120 lei and real free slots; only the customer's Confirm books it. 'The car shakes and smells burnt when braking' is different. You told us an AI can misdiagnose from text, so ours doesn't try: no diagnosis, no price, a fixed safety notice and a mechanic's appointment [`brief.md`, judges' feedback; `validation.md` §2.1]."

**Visual:** Two screenshots side by side: S4a (the bulb booking card) and S4b (the "A mechanic will look at this" card with the red safety notice and diagnostic slots).

---

## 5. Lift 2 breaks: re-planned in seconds, approved by a person (25 s)

**On slide:**
> Approval card in **~7 s**. Board moves only after **Approve**.
> Jobs that don't fit get **real options**.

**Speaker notes:**
"Lift 2 breaks. The server computes a plan that passes every rule, the agent proposes it, and the approval card is there in about seven seconds [`demo-script.md`, dry run 0b]. Only after the lead mechanic approves does the board move. Jobs that don't fit get real options next week; one click, one more approval, and the customer sees the new time."

**Visual:** Three screenshots in a row with arrows: S5a (approval card), S5b (board after Approve with the red Lift 2 band), S5c (Dorin's My car with the workshop's message).

---

## 6. Agent-native, not a chatbot (20 s)

**On slide:**
> **Claude Code for the workshop**: the agent **works inside the workshop's tools**.
> It reads the day, proposes, **asks permission**, applies, messages, **can undo**.
> Remove it and the workshop has **no front desk**.

**Speaker notes:**
"This isn't a chatbot on a booking form. Like Claude Code in a codebase, the agent works inside the workshop's tools: it reads the day, proposes, asks a person's permission, applies, queues the messages, and can undo. Remove our agent and the workshop has no front desk again."

**Visual:** A simple loop diagram drawn with boxes: Customer or mechanic → Agent → Server checks → Person approves → Board and messages, with a return arrow labelled "Undo". Can be redrawn from the "Every change" diagram in [`docs/how-it-works.md`](how-it-works.md) §2 (screenshot S6 as reference).

---

## 7. Three open protocols, each with a job (20 s)

**On slide:**
> **AG-UI**: the live stream, every tool call, the approval pause.
> **A2UI**: the agent draws cards from components we allow.
> **MCP**: WhatsApp updates through Infobip's server, one tool, behind a guard.

**Speaker notes:**
"Three open protocols. Through CopilotKit, AG-UI is the wire between the agents and the browser: it streams messages and every tool call, and it pauses the run until a person clicks Approve. A2UI lets the agent draw real interface, like the options card, but only from components we registered. MCP sends our WhatsApp updates through Infobip's server [`README.md`, Interoperability]."

**Visual:** Screenshot S7, section 3, "AG-UI, A2UI and MCP", of `docs/how-it-works.md` on GitHub, or the A2UI options card (S5 set) with a label on each part.

---

## 8. Who may do what, and what the agent never sees (30 s)

**On slide:**
> **20 capabilities** in one table the server enforces, each **linked to its code**.
> Agent: **10 never**, **7 need a person's approval**, **3 allowed**.
> The model never sees **names, emails or plates**: see it live in the **Agent's view**. A **phone number** only for WhatsApp updates the customer confirmed twice and can stop at any time.

**Speaker notes:**
"Every action is a row in one table: customer, mechanic, lead mechanic, agent. Of twenty capabilities, the agent may never do ten, like diagnosing, cancelling, approving or buying a part, and needs a person for seven [`src/lib/capabilities.ts`]. The server checks it in code, not in the prompt, and each rule links to the code that enforces it [`docs/capabilities.md`, How each rule is enforced]. For GDPR, the agent sees only references and the car, as the Agent's view showed. One exception: WhatsApp updates use the phone number, after two confirmations [/workshop, Agent's view; `README.md`, GDPR by design]."

**Visual:** Two screenshots: S8, `docs/capabilities.md` on GitHub, cropped to the table header and the rows "Diagnose a complex or vague fault" and "Approve a re-plan of the workshop's day"; and S8b, the workshop board in Agent's view, with a job showing a reference like C-1001 instead of a name.

---

## 9. Validated with a survey, experts and a test (25 s)

**On slide:**
> Survey, 79 drivers: **57%** want WhatsApp when a booking moves; only **42%** are comfortable being booked by an AI, so a person confirms every change.
> Live test, 30 messages: **28/30** routed right, **4/4** safety cases to a mechanic, **0** diagnoses.
> Next: a pilot with a real workshop.

**Speaker notes:**
"Drivers, with a survey: 57% of 79 want WhatsApp updates, and only 42% are comfortable with an AI booking them, so a person confirms every change [`validation.md` §2.3]. The design, with experts: your Friday feedback made 'never diagnose' a rule in our capability table. The product, with a test: thirty labelled messages through the deployed site on the first night, 28 routed correctly, all 4 safety cases and 4 traps sent to a mechanic, no diagnosis [`triage-eval.md`]. No workshop interviews yet: the next step is a pilot with a real workshop [`validation.md` §3.4]."

**Visual:** Three columns, one big number each: "28/30", "4/4", "0". Under them, one line: "Next: a pilot with a real workshop." Optional small screenshot S9 of the eval table in `docs/triage-eval.md` on GitHub.

---

## 9b. One outcome, four bets: the opportunity solution tree (10 s)

**On slide:** a tree, top to bottom.

**Outcome:** bookings and job updates handled without a front-desk advisor.

| Opportunity | Solution (built) | Riskiest assumption | Its test |
| --- | --- | --- | --- |
| Missed calls; risky guesses about faults | The triage agent, with the diagnostic redirect | It sends every vague or risky problem to a mechanic and never diagnoses | **Done:** 30 labelled messages on the deployed site on Dec 5 (00:44 in Cluj), 28/30 routed right, 4/4 safety cases and 4/4 traps to a mechanic, 0 diagnoses [`triage-eval.md`] |
| Customers phoning to ask "is my car ready?" | My car's live timeline, fed by the mechanics' job updates in the chat | Drivers look at a page instead of phoning | **To test:** in a pilot, do customers' "is my car ready?" calls drop? |
| A broken lift wrecks the day | The re-plan, approved by the lead mechanic, with undo | A lead mechanic trusts a plan they approve change by change | **To test:** in a pilot, how often is a plan approved unchanged, and how often undone? |
| Finding the cheapest or closest second-hand part (the judges' suggestion, Fri Dec 4) | The parts finder: our stock, then new offers from parts shops (eMAG, PieseAuto) and second-hand ads (OLX, Publi24, Autovit) | Shop offers and second-hand ads find a usable part faster than phoning suppliers and scrapyards | **To test** [`validation.md` §2.1] |

Small print: "Built on a driver survey (79 answers), desk research and the judges' feedback; no workshop interviews [`validation.md` §2]."

**Speaker notes:**
"One outcome, four bets. The riskiest, no diagnosis, is tested; the others are still to test [`triage-eval.md`]."

**Visual:** The outcome as a box at the top, four branches, each ending in its test. The tested branch in green, the others marked "to test".

---

## 10. The market (25 s)

**On slide:**
> **3,170** independent workshops with a team: **≈19M RON a year**.
> Start: **240** in Cluj.

**Speaker notes:**
"All 20,848 Romanian repair businesses at our base price make about 125 million lei a year [`market.md` §2, TAM]. We count only what we can reach: about 3,170 independent workshops with a team, in cities, about 19 million lei a year [`market.md` §2, SAM]. We start with the roughly 240 in Cluj and aim for 90 paying workshops in two years, about half a million lei a year [`market.md` §2, SOM]."

**Visual:** Three nested circles (TAM / SAM / SOM) with the numbers: 125M RON, 19M RON, 0.54M RON.

---

## 11. Others answer the phone. We run the day. (20 s)

**On slide:**
> AI receptionists **take the call** and pass the rest to staff.
> We **are the front desk**, and we **re-plan the day**.

| | Customer books 24/7 | Won't diagnose | Re-plans the day, a person approves | Customers' names and numbers kept from the chat AI | Romanian, RON |
| --- | --- | --- | --- | --- | --- |
| Phone and notebook (today) | No | Depends who answers | By hand, then phone everyone | n/a | Yes |
| AI phone receptionists (AutoLeap AIR, Allo) | By phone | Allo: if the shop writes that rule | No | No: they take the call | No |
| Workshop software (Tekmetric, Shopmonkey, WinMENTOR) | Partly | n/a | By hand on a board | n/a | WinMENTOR only |
| Booking calendar (Anolla) | Yes | No AI | No | n/a | Romanian site |
| **Workshop desk** | **Yes, online** | **Built in: 0 diagnoses in our test** | **Yes** | **Yes** | **Yes** |

**Speaker notes:**
"Others answer the phone: AI receptionists like AutoLeap's and Allo take the call and pass the rest to staff, and Allo avoids diagnosing only when the shop writes that rule in. Ours is built in. And no product we found re-plans a disrupted day. We do [`research.md` §2–3; `market.md` §4; vendors' pages checked Dec 5]."

**Visual:** The table above on a plain slide, our row highlighted with a frame and bold text, the other rows in grey text. Don't rely on colour alone: "No" stays a word. Small source line: "Vendors' own pages, checked Dec 5, 2026."

**If a judge asks** (sources in [`research.md`](research.md) §2 and [`market.md`](market.md) §4):
- **Allo:** the "never diagnose or price a repair over the phone" rule is in its *example* setup, which each shop writes for itself. It hands car-status and estimate calls to the service advisor, so it assumes the shop has one.
- **AutoLeap AIR:** answers 24/7 and books straight into AutoLeap's calendar (for AutoLeap users), and forwards to the team when a caller needs a person. Its page says it collects names, numbers and vehicle details.
- **Ours, precisely:** no diagnosis tool exists, prices come only from the catalog, and complex problems can only go to a mechanic's appointment. What the agent writes in its own words is held by its prompt and measured: 0 diagnoses in 30 labelled messages, 4/4 traps [`triage-eval.md`]. Don't say "the server blocks diagnoses"; the server blocks the tools.
- **Names kept from the AI:** our chat agents' tools send the model references and the car, never names or numbers from our records; the one exception is the WhatsApp notifier, which gets a phone number for updates the customer confirmed twice. What a customer types into the chat reaches it as typed: our known limit (Q&A 3 below).
- **Closest in Romania:** BMW's "Digital Service Only", built in Romania, is for one brand's dealers and has no AI agent.

---

## 12. Business model and go-to-market (20 s)

**On slide:**
> **499 RON / month**, or **699** with WhatsApp updates. AI cost ≈ **2%** of the price.
> Sold through the parts distributors that visit workshops **every day**.

**Speaker notes:**
"The workshop pays, its customers use it free: 499 lei a month, or 699 with WhatsApp updates for every customer [`market.md` §3]. On Claude Haiku, the AI costs us about 2% of that [`market.md` §3, 6–10 lei a month for 15 jobs a day]. WhatsApp is the upgrade because the trade runs on it [`research.md`], and 57% of the drivers we surveyed want it [`validation.md` §2.3]. We sell in person in Cluj, then through parts distributors' networks like AD Garage [`market.md` §5, 120+ locations in Romania]: ten paying workshops in six months."

**Visual:** Two plans as cards (499 and 699 RON), the WhatsApp one highlighted. Under them one line: "Cluj → distributor networks → Romania". Small print under the middle card: "AutoLeap's AI receptionist alone: $99 a month (US)" [`market.md` §3].

---

## 13. The team, and what's next (15 s)

**On slide:**
> Already finds a part: **our stock, new offers from parts shops and second-hand ads**; a mechanic buys it. Next: **ordering through a partner**.
> _Team names and roles_

**Speaker notes:**
"You suggested parts on Friday: the agent already finds one in our stock, in parts shops and in second-hand ads, and a mechanic buys it [`brief.md`; `src/lib/parts.ts`; `src/lib/purchases.ts`]. Next: ordering through a partner [`market.md` §5, Ovoko Pro]. We're [names]. Today the front desk, tomorrow the parts counter. Thank you."

**Visual:** Team photo or one row of names with GitHub handles and one line each on what they built (from the README's Team table; each member must be able to explain their part, Art. 6.2). The GitHub repo's URL and a QR code to it in a corner.

---

## Screenshot list

Take these on **Sunday morning, after the team lead runs `npm run seed`**, on the latest version of the site (the one we demo; ask the team lead which URL), in the order below: the order matters, because steps change the data. Browser at **1440 × 900**, zoom 100%, light theme, no browser bars (full-screen with F11, or crop). Save as PNG, named with the ID. Don't commit them to the repo (drag them into the slides directly).

| ID | Slide | Page | Account | State to capture | Width |
| --- | --- | --- | --- | --- | --- |
| S3 | 3 | `/` | Signed out | Top of the home page: the headline and the three example replies (price, mechanic, status) | 1440 |
| S4a | 4 | `/assistant` | Demo customer (Dorin) | After sending `mi s-a ars becul de la stop`: the booking card with price range and slots, **before** picking a time | 1440 |
| S4b | 4 | `/assistant` (reload for a fresh chat) | Demo customer | After sending `the car shakes at 110 km/h and smells burnt when braking, what is it?`: the mechanic card, red safety notice and diagnostic slots | 1440 |
| S5a | 5 | `/workshop` | Lead mechanic (Ioana M.) | After sending `Lift 2 is broken until Thursday. Re-plan today's jobs on it.`: the approval card, with the line "4 of 6 jobs placed" visible above it | 1440 |
| S5b | 5 | `/workshop` | Lead mechanic | ~5 s after **Approve**: the board with the red "Out of service until Thu 10 Dec" band on Lift 2 | 1440 |
| S5-opt | 5, 7 | `/workshop` | Lead mechanic | ~12 s after Approve: the A2UI options card for J-107 (Ford Focus) with its 3 buttons | 1440 |
| S5c | 5 | `/my-car` | Demo customer | After picking Monday for J-107 and approving it as the lead: "From the workshop" with Dorin's message and the booking on Mon 7 Dec | 1440 |
| S6 | 6 | GitHub: `docs/how-it-works.md` | n/a | Section 2, the "Every change" diagram | 1440 |
| S7 | 7 | GitHub: `docs/how-it-works.md` | n/a | Section 3, "AG-UI, A2UI and MCP" (or use S5-opt, the options card, instead) | 1440 |
| S8 | 8 | GitHub: `docs/capabilities.md` | n/a | The heading "20 capabilities", the summary line and the rows "Diagnose a complex or vague fault" and "Approve a re-plan of the workshop's day" | 1440 |
| S8b | 8 | `/workshop` | Lead mechanic | **Agent's view** switched on: the green "Agent's view" line and Lift 1, where the first job shows "C-1001" instead of the customer's name. Take it before S5a, while the board is the morning's plan | 1440 |
| S9 | 9 | GitHub: `docs/triage-eval.md` | n/a | The Summary table (optional) | 1440 |

After the screenshots, ask the team lead to run `npm run seed` again so the demo at 14:05 starts clean.

## Eight likely judge questions (not in the demo script)

These add to the 8 technical questions in [`demo-script.md`](demo-script.md) and the 17 in [`pitch-outline.md`](pitch-outline.md).

1. **Why would a workshop trust an AI with its customers?** Because it can't do anything risky alone: it never diagnoses, never cancels and never approves, and every change waits for a person's click. The workshop also sees every action in the activity log, the agent's and its own.
2. **Isn't 30 test messages too few?** Yes, and we say so: 28/30 has a 95% confidence interval of 78.7% to 98.2% [`validation.md` §4]. It was a release gate written before the first run, not a final proof, and on the deployed prompt it fell one simple job short (8/10 instead of 9/10, both misses the agent asking which car) while every safety target held; the next step is the same test on every deploy and on real (anonymised) messages from pilot workshops.
3. **What happens when a customer types their phone number or plate into the chat?** That text reaches the model as typed; it's our known GDPR limit [`README.md`]. The agent never asks for personal data and agent runs are kept in memory only; the next step is filtering personal data out of the message before the model sees it. The one exception is WhatsApp: the server-side notifier gets the phone number from the account, one send at a time, after the customer confirmed twice; the chat agents never do.
4. **How do you get the first workshops to sign up?** In person: about 240 target workshops in Cluj is few enough to visit them all, with a free 60-day pilot where we set up their price list and lifts for them [`market.md` §5]. Then through a parts distributor's network, which visits those workshops every day.
5. **What happens when the workshop's day doesn't match the app (a walk-in, a job running late)?** Mechanics mark their jobs started or done from their panel and report problems with *Report a problem*, so the board stays current. A re-plan always starts from the board as it is at that moment, and the lead mechanic still approves it.
6. **What if the model ignores its instructions?** Then the server still refuses: every write the agent can make goes through a server function that calls the capability check, and there is no tool at all for booking, cancelling or approving. We can show one live (the estimate refusal under **Refused** on `/activity`), and [`docs/capabilities.md`](capabilities.md) → **How each rule is enforced** links every rule to the code that enforces it. Where the server can't check, we say so there: the diagnosis ban has no tool to block, so what the agent writes in its own words is held by its prompt and measured by the eval, 28/30 routed right with 0 diagnoses [`triage-eval.md`]. One rule has no feature for anyone yet: editing customer details [`docs/capabilities.md`]. Buying a part is a person's click, recorded for the lead mechanic; the agent only searches [`src/lib/purchases.ts`]. Cancelling is built, for customers only: their own click, undoable for 15 minutes.
7. **Who is your biggest competitor?** For a three-person workshop, the phone and the notebook: they're free and everyone uses them, so we compete on the bookings they lose and the hours they eat [`market.md` §3]. The closest product is Allo, an AI phone receptionist whose example setup also refuses to diagnose; but it answers the phone for a shop with a service advisor behind it, and it doesn't re-plan the day [`research.md` §2].
8. **What stops AutoLeap or Allo from adding this?** Nothing, and if they do, it proves the idea. Today neither page mentions re-planning a disrupted day or Romanian, and both hand the hard part to the shop's staff; we start where they don't: a workshop with no front desk, a diagnosis rule built in for every workshop and measured, Romanian and RON, and the parts distributors that already visit these workshops every day [`market.md` §4–5].

# Pitch deck content (Sun Dec 6, 17:30)

Issue #30. **5 minutes of pitch, then 2 minutes of questions.** This file is the deck's content in English: for each slide, the title, the on-slide text, the speaker notes and the visual, with the source of every number.

**The deck we present** is the Romanian one, *Workshop desk — Pitch (RO) v2*: 16 slides, 35 pages, one page per click, so the right arrow always moves exactly one step. The PDF and the Romanian speaker script (an editable Word file) are not in the repo, because we don't commit binaries; ask the team lead for them. Each slide below gives the Romanian title as it appears on screen.

**Timing: 16 slides in about 4:45.** The Romanian script has 602 spoken words, read at a calm 140 words a minute, with the pauses and clicks. If a rehearsal runs past 4:50, say slide 12 (the competition) in one sentence. The seconds in each heading come from the script's timings.

Sources: [`market.md`](market.md), [`validation.md`](validation.md), [`triage-eval.md`](triage-eval.md), [`brief.md`](brief.md), [`demo-script.md`](demo-script.md), [`README.md`](../README.md), `src/lib/capabilities.ts`, [`how-it-works.md`](how-it-works.md), [`capabilities.md`](capabilities.md), [`research.md`](research.md) and the site itself. The source of each number is in brackets after it in the speaker notes; take the brackets out when you speak.

**Judging weights** (from [`brief.md`](brief.md)): technical 50%, pitch 25%, validation 12.5%, market 12.5%. Slides 4–9 carry the technical half; slides 10–14 carry validation, market, competition and the business, sized to their weight.

**Our position in one line** (say it the same way everywhere): *Claude Code, but for the auto workshop: an agent that works inside the workshop's own tools, asks permission before it changes anything, and can undo. AI receptionists answer the phone for a shop that has staff behind it; we are the front desk for a workshop that has none, and we re-plan the day when it falls apart.* Three things no competitor we found has together: the diagnosis rule built in for every workshop and measured, the re-plan with the lead mechanic's approval, and chat agents that never receive a customer's name or number (only the WhatsApp notifier gets a number, for updates the customer confirmed twice). Slide 12 and [`market.md`](market.md) §4 have the comparison.

**Evidence:** an anonymous driver survey with 79 answers ([`validation.md`](validation.md) §2.3), desk research, the judges' feedback (Fri Dec 4) and our own test. No workshop interviews: what we haven't tested is marked "to test", with what we would measure in a pilot with a real workshop. Never put a made-up number on a slide.

**The four mandatory requirements** each have a slide: purpose (slides 2–4), capability mapping (slides 8 and 9), agent execution (slides 5–7, and the live demo), interoperability (slide 8).

---

## 1. Cover (12 s)

**Romanian title:** *Workshop desk*

**On slide:**
> **Workshop desk**
> No customer lost just because the mechanic was under a car.

**Speaker notes:**
Face the jury and wait 3 seconds before the first word. "The phone rings in a workshop. The mechanic is under a car and can't answer. The customer hangs up and calls another workshop." Pause.

**Visual:** Navy cover with the logo and the line above.

---

## 2. The phone rings. The mechanic is working. (26 s)

**Romanian title:** *Telefonul sună. Mecanicul lucrează.*

**On slide:** two cards, one per click.
> **49%** of the drivers who phoned a workshop had to call more than once or went to another workshop.
> **77%** say it matters to them to book online, at any hour.

Source line: "Our anonymous survey, 79 answers, PoliHack Cluj, December 2026 · 49%: 28 of the 57 who phoned called several times or went to another workshop · 77%: 4 or 5 out of 5."

**Speaker notes:**
"We asked 79 people how they book their car into a workshop. (click) Nearly half of those who phoned didn't reach anyone the first time: they called again or went to another workshop [`validation.md` §2.3]. (click) And 77% say booking online, at any hour, matters to them [same]. Every missed call is a lost job."

**Visual:** A white card with 49% and a navy card with 77%, side by side.

---

## 3. Nobody's job is the front desk. (20 s)

**Romanian title:** *Nimeni nu are jobul de recepție.*

**On slide:**
> **20,848** repair businesses in Romania · **3** people each, on average · **15.6 years**, the average age of the 8.8 million cars.
> Today it all goes through a **phone**, a **notebook** and **WhatsApp**, between two repairs.

Source line: "Eurostat 2024 (businesses and staff) · DGPCI, end of 2025 (car fleet) · ACEA (average age)."

**Speaker notes:**
"And it's not the workshops' fault. There are nearly 21,000 in Romania, with three people each on average, so nobody sits at the front desk [Eurostat 2024; `market.md` §1]. They repair 8.8 million cars, close to 16 years old on average [DGPCI, end of 2025; ACEA; `market.md` §1]. (click) With a phone, a notebook and WhatsApp, between two repairs."

**Visual:** Three number cards, then the "phone, notebook, WhatsApp" band on the click.

---

## 4. The front desk becomes an AI agent. (16 s)

**Romanian title:** *Recepția devine un agent AI.*

**On slide:** the title and three pills; the "Claude Code" framing is spoken, not written.
> Books · Sends to a mechanic · Re-plans the day

**Speaker notes:**
"Workshop desk puts an AI agent where the front desk would be. It's a kind of Claude Code for the workshop: it works in the workshop's tools, asks permission before any change, and can undo it. Remove it and the workshop has no front desk again." Point at the card: "This is what the customer sees on the site."

**Visual:** Navy slide with an example chat: "My left tail light is out" gets a price from the price list (40–120 RON) and the first free slot; "There's a knocking noise from the front when I brake" gets "A mechanic will take a look" and a diagnostic appointment (250 RON).

---

## 5. It knows when not to answer. (24 s)

**Romanian title:** *Știe când să nu răspundă.*

**On slide:**
> **Simple job, from the price list:** a price and real free slots, in seconds.
> **Complex or dangerous problem:** no diagnosis, no price. Just a mechanic.
> "The car shakes at 110 km/h and smells burnt when braking." → **We don't guess. A mechanic looks at it.** Diagnostic appointment · 250 RON.
> The agent has no diagnosis tool: complex problems can only go to a mechanic.

**Speaker notes:**
"A burnt-out bulb is on the price list: the agent shows 40 to 120 lei and the free times. (click) 'The car shakes and smells burnt when braking' is something else. On Friday, the experts told us an AI can get a diagnosis wrong from a description. So our agent gives no diagnosis and no price: it sends the customer to a mechanic [`brief.md`, judges' feedback; `validation.md` §2.1]." If the jury is the same as on Friday, say "On Friday you told us".

**If asked about the 250 RON:** that is the fixed price of the diagnostic appointment, from the price list. The repair itself gets no price until a mechanic has seen the car.

**Visual:** Left, the booking card for the bulb with its slots; right, the yellow mechanic card with the quote, the diagnostic appointment and its price.

---

## 6. Lift 2 broke. The day is re-planned in seconds. (24 s)

**Romanian title:** *Elevatorul 2 s-a stricat. Ziua se replanifică în câteva secunde.*

**On slide:** four steps, one per click, next to the board.
> 1. The lead mechanic writes in the chat
> 2. The agent proposes a new plan
> 3. The lead mechanic approves
> 4. The customer sees the new time

**Speaker notes:**
Slow down here; this is the wow moment. "The lead mechanic writes in the chat: Lift 2 is broken until Thursday. (click) In a few seconds the agent proposes a new plan, and the server checks every move [the approval card in about seven seconds: `demo-script.md`, dry run 0b]. (click) Nothing moves on the board until he presses Approve, and all of it can be undone. (click) The customer sees the new time on My car and, if they asked for it, on WhatsApp."

**Visual:** A screenshot of the workshop board (lifts and jobs for the day), with the four numbered steps beside it.

---

## 7. From the front desk to the parts. (17 s)

**Romanian title:** *De la recepție până la piese.*

**On slide:** three cards, one per click.
> **Reads the tester** (for mechanics): error codes in plain words, and what's worth checking, tied to the readings in the report.
> **WhatsApp status** (for customers): the car is ready, the mechanic has news, or the time moved: the customer knows at once.
> **Finds the parts** (for mechanics): in our stock, in parts shops and in second-hand ads, with links.

**Speaker notes:**
"For the mechanic, the agent reads the tester's report and explains the error codes in plain words. (click) The customer gets the status on WhatsApp. (click) And a missing part, it searches for in our stock, in shops and on OLX, with links. The mechanic decides and buys it [`src/lib/parts.ts`; `src/lib/purchases.ts`]."

**Visual:** Three cards: white, navy (WhatsApp), white.

---

## 8. What the agent may do, and what it never sees. (27 s)

**Romanian title:** *Ce are voie agentul și ce nu vede.* (pill: *Sub capotă*, "Under the hood")

**On slide:** three cards, one per click, each tagged with the brief's requirement it answers.
> **Capability mapping · Permissions table:** of 20 actions, the agent has no access to 10, like cancelling or diagnosing. Another 7 need a person's approval.
> **GDPR · Sees no personal data:** chat agents get only a reference, like C-1003, and the car: make, model, year. No name, phone number or number plate.
> **Interoperability · Open protocols:** **AG-UI** for the live chat, **A2UI** for interface the agent composes, **MCP** for WhatsApp, through Infobip.

**Speaker notes:**
"We have a permissions table: of 20 actions, the agent has no access to 10, and does another 7 only with a person's approval [`src/lib/capabilities.ts`]. (click) The chat agents don't see names, phone numbers or number plates, only a reference like C-1003 and the car [`README.md`, GDPR by design; /workshop, Agent's view]. (click) And we use three open protocols: AG-UI for the chat, A2UI for the cards the agent composes, and MCP for WhatsApp [`README.md`, Interoperability; `how-it-works.md` §3]."

**If asked about the phone number:** one exception, the server-side WhatsApp notifier (`src/lib/notifier.ts`), which gets the customer's number for one update at a time, after the customer confirmed twice. The chat agents never see it.

**If asked what MCP does:** the notifier agent is an MCP client of Infobip's remote MCP server, and sends the WhatsApp update through its tool. We don't host an MCP server of our own.

**Visual:** Three cards (white, navy, white) with the pills "Capability mapping", "GDPR" and "Interoperabilitate".

---

## 9. Who can do what: three roles and the agent. (14 s)

**Romanian title:** *Cine ce poate face: trei roluri și agentul.* (pill: *Capability mapping*)

**On slide:** the whole table appears with the slide, as two cards. It is the table in `src/lib/capabilities.ts`, row for row.

**Left card, "The agent and the people":** 3 alone, 7 only with a person's approval.

| Action | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| Sees the jobs and the board | Own | Own | Yes | Yes |
| Suggests causes to the mechanic | No | Yes | Yes | Yes |
| WhatsApp status | Own | No | No | Yes |
| Books a job from the catalog | Own | No | Yes | With approval |
| Books a diagnostic appointment | Own | No | Yes | With approval |
| Moves a booking | Own | No | Yes | With approval |
| Changes a job's status | No | Own | Yes | With approval |
| Sends the customer an update | No | Own | Yes | With approval |
| Re-plans the day | No | No | Yes | With approval |
| Tells the affected customers | No | No | Yes | With approval |

**Right card, "People only":** the agent has no access to these.

| Action | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| Sees personal data | Own | No | Yes | No |
| Edits customer details | Own | No | Yes | No |
| Makes a diagnosis | No | Yes | Yes | No |
| Reports a problem | No | Yes | Yes | No |
| Buys a part | No | Yes | Yes | No |
| Changes an accepted estimate | No | No | Yes | No |
| Cancels a booking | Own | No | Yes | No |
| Pays online | Own | No | No | No |
| Approves the re-plan | No | No | Yes | No |
| Resets the demo data | No | No | Yes | No |

Legend: "Own: only their own car, bookings or jobs · With approval: the agent proposes, a person confirms · Source: src/lib/capabilities.ts."

**Speaker notes:**
Point at the left card first, then the right one. "Here's the table: the three roles and the agent in the columns. On the left, what the agent can do, alone or with approval. On the right, what stays with people only, like diagnosis, cancelling or paying."

This is the brief's "Capability mapping" requirement. Don't say the server checks every row: 16 of the 20 have a check in code, and the other 4 have no agent tool or go through a person (Q&A 6 below).

**Visual:** Two cards with coloured pills: green "Yes", blue "Own", amber "With approval", red "No".

---

## 10. We asked 79 people. (22 s)

**Romanian title:** *Am întrebat 79 de oameni.* (pill: *Validare · sondaj*)

**On slide:** two cards, one per click.
> **57%** want to learn on WhatsApp when their booking moves. **Built:** the WhatsApp status.
> **42%** would be comfortable being booked by an AI. **Built:** a person confirms every change.

Source line: "Our anonymous survey, 79 answers, December 2026 · 57%: several answers possible · 42%: 4 or 5 out of 5, average 3.2."

**Speaker notes:**
Pause after each number. "From the same survey: (click) 57% want to learn on WhatsApp when their booking is moved, and the app does that [`validation.md` §2.3]. (pause) (click) Only 42% would feel comfortable with an AI booking them, so in our app a person confirms every change [same]."

The triage test (30 labelled messages, 0 diagnoses) is no longer on a slide; it is in Q&A 2 and in [`triage-eval.md`](triage-eval.md).

**Visual:** A white card (57%) and a navy card (42%), each with its "Built" line.

---

## 11. 125 million lei a year, in Romania alone. (18 s)

**Romanian title:** *125 de milioane de lei pe an, doar în România.* (pill: *Piața*)

**On slide:** three cards, one per click.
> **The whole country:** 20,848 repair businesses, ≈125M lei a year.
> **Our target:** 3,170 independent workshops with a team, in cities, ≈19M lei a year.
> **The first 2 years:** 90 paying workshops, starting with Cluj, ≈0.54M lei a year.

Source line: "At 499 lei a month per workshop · number of businesses: Eurostat 2024."

**Speaker notes:**
"At 499 lei a month, every workshop in the country adds up to 125 million lei a year [`market.md` §2, TAM]. (click) We target the roughly 3,170 independent ones with a team, in cities: 19 million [`market.md` §2, SAM]. (click) Our two-year target: 90 paying workshops [`market.md` §2, SOM]."

**Visual:** Three cards, white, light blue and navy, the amount at the bottom of each.

---

## 12. Others answer the phone. We run the day. (13 s)

**Romanian title:** *Alții răspund la telefon. Noi conducem ziua.* (pill: *Competiția*)

**On slide:**

| | Online booking | Won't diagnose | Re-plans the day | Keeps data from the AI |
| --- | --- | --- | --- | --- |
| Phone and notebook (how it's done today) | No | Depends who answers | By hand | n/a |
| AI receptionists (AutoLeap AIR, Allo) | Phone only | Optional, at Allo | No | No |
| Workshop software (Tekmetric, Shopmonkey, WinMENTOR) | Partly | n/a | By hand | n/a |
| **Workshop desk (us)** | **Yes, 24/7** | **Yes, built in** | **Yes, with approval** | **Yes** |

Source line: "Vendors' pages, checked on December 5, 2026 · details in docs/market.md and docs/research.md."

**Speaker notes:**
"AI receptionists like AutoLeap or Allo only take the call and pass it on to someone at the front desk. We found no product that re-plans a day that has fallen apart [`research.md` §2–3; `market.md` §4; vendors' pages checked Dec 5]." If the rehearsal runs long, this slide is the one to say in one sentence.

**Visual:** The table above, with icons (green check, red cross, amber dashed circle, grey dash) and a word under each, so it doesn't rely on colour. Our row is navy.

**If a judge asks** (sources in [`research.md`](research.md) §2 and [`market.md`](market.md) §4):
- **Allo:** the "never diagnose or price a repair over the phone" rule is in its *example* setup, which each shop writes for itself. It hands car-status and estimate calls to the service advisor, so it assumes the shop has one.
- **AutoLeap AIR:** answers 24/7 and books straight into AutoLeap's calendar (for AutoLeap users), and forwards to the team when a caller needs a person. Its page says it collects names, numbers and vehicle details.
- **Ours, precisely:** no diagnosis tool exists, prices come only from the catalog, and complex problems can only go to a mechanic's appointment. What the agent writes in its own words is held by its prompt and measured: 0 diagnoses in 30 labelled messages, 4/4 traps [`triage-eval.md`]. Don't say "the server blocks diagnoses"; the server blocks the tools.
- **Data kept from the AI:** our chat agents' tools send the model references and the car, never names or numbers from our records; the one exception is the WhatsApp notifier, which gets a phone number for updates the customer confirmed twice. What a customer types into the chat reaches it as typed: our known limit (Q&A 3 below).
- **Closest in Romania:** BMW's "Digital Service Only", built in Romania, is for one brand's dealers and has no AI agent.

---

## 13. The first 10 paying customers, in 6 months. (21 s)

**Romanian title:** *Primii 10 clienți plătitori, în 6 luni.* (pill: *Go-to-market*)

**On slide:** four short cards, one per click, each with only its period and a title.
> **Weeks 1–2:** Demo at the workshop
> **Weeks 3–10:** 60 days free
> **Month 3:** Founder price
> **Months 3–6:** From referrals

Band under the cards: "**Why Cluj:** ≈240 target workshops, few enough to visit them all."

**If asked what each step means** (no longer written on the slide):
- **Demo:** by phone, at their place or in their workshop; we set up their prices, lifts and schedule for them.
- **60 days free:** a pilot with their real customers; we help every day and adjust the product to what they tell us.
- **Founder price:** 50% off for 12 months, in exchange for a referral.
- **Referrals:** mechanics know each other, so every happy workshop brings us the next one [`market.md` §5].

**Speaker notes:**
One click per card, without stopping. "We start in Cluj, with about 240 target workshops: few enough to visit them all [`market.md` §5]. (click) We set everything up for them, (click) give them 60 days free, (click) then a founder price in exchange for a referral. (click) The target: 10 paying customers in six months."

**Visual:** Four short cards in a row, each with an icon (presentation, calendar, percent badge, handshake), the last one navy. Under them, a light blue band with a map pin and the Cluj line.

---

## 14. A monthly subscription for workshops, free for drivers. (14 s)

**Romanian title:** *Abonament lunar pentru service, gratuit pentru șoferi.* (pill: *Model de business · B2B*)

**On slide:**
> **Workshop desk · 499 lei a month:** online booking with real prices and times, sending to a mechanic, the re-plan with approval, the tester, the parts search, the "My car" page.
> **Workshop desk + WhatsApp · 699 lei a month:** everything in the base plan, plus the WhatsApp status for every customer: the car is ready, an update, a time moved.
> AI cost ≈ 2% of the price.

**Speaker notes:**
"The workshop pays a monthly subscription, and drivers use the site free: 499 lei a month, or 699 with the WhatsApp status, where messages are paid per message. The AI costs about 2% of the price [`market.md` §3: 6–10 lei a month for 15 jobs a day on Claude Haiku]."

**If asked why WhatsApp costs more:** each WhatsApp update is paid per message (Meta's fee plus Infobip's), the site's chat isn't; and 57% of the drivers we surveyed want it [`validation.md` §2.3].

**Visual:** Two plan cards, the WhatsApp one navy, and the green "AI cost" pill.

---

## 15. The team (9 s)

**Romanian title:** none (pill: *Echipa*)

**On slide:**
> **Darian**, Team Lead · **Stefan**, Developer · **David**, Developer

**Speaker notes:**
"I'm Darian, team lead. Stefan and David are the team's developers. We built all of it in these 48 hours." The names and roles are under the photos: don't read them out. Each member must be able to explain what they built (Art. 6.2), so each prepares one sentence for questions.

**Visual:** Three round photos with names and roles.

---

## 16. Thank you (8 s, stays on screen during the questions)

**Romanian title:** *Mulțumim!*

**On slide:**
> **Thank you!**
> The mechanic stays at the car. The customer doesn't leave for another workshop.
> github.com/coman-06/polihack-v20

**Speaker notes:**
"The mechanic stays at the car, and the customer no longer leaves for another workshop. Thank you!" Then: "We're happy to take your questions." Don't change slides during the 2 minutes of questions.

**Visual:** Navy closing slide with the repo's URL.

---

## Eight likely judge questions (not in the demo script)

These add to the 8 technical questions in [`demo-script.md`](demo-script.md), the 17 in [`pitch-outline.md`](pitch-outline.md) and [`qa-bank.md`](qa-bank.md). The Romanian script has its own Q&A table with the same answers.

1. **Why would a workshop trust an AI with its customers?** Because it can't do anything risky alone: it never diagnoses, never cancels and never approves, and every change waits for a person's click. The workshop also sees every action in the activity log, the agent's and its own.
2. **Isn't 30 test messages too few?** Yes, and we say so: 28/30 has a 95% confidence interval of 78.7% to 98.2% [`validation.md` §4]. It was a release gate written before the first run, not a final proof, and on the deployed prompt it fell one simple job short (8/10 instead of 9/10, both misses the agent asking which car) while every safety target held; the next step is the same test on every deploy and on real (anonymised) messages from pilot workshops.
3. **What happens when a customer types their phone number or plate into the chat?** That text reaches the model as typed; it's our known GDPR limit [`README.md`, GDPR by design]. The agent never asks for personal data and agent runs are kept in memory only. Free text that agents read later through their tools, like a booking's description, is refused when it contains a phone number, an email or a plate (`containsPersonalData`), though a pattern can't catch every name. The next step is filtering the chat message too, before the model sees it. The one exception is WhatsApp: the server-side notifier gets the phone number from the account, one send at a time, after the customer confirmed twice; the chat agents never do.
4. **How do you get the first workshops to sign up?** In person: about 240 target workshops in Cluj is few enough to visit them all, with a free 60-day pilot where we set up their price list and lifts for them [`market.md` §5]. Then by referrals, with the founder price, and through parts distributors' networks, which visit those workshops every day.
5. **What happens when the workshop's day doesn't match the app (a walk-in, a job running late)?** Mechanics mark their jobs started or done from their panel and report problems with *Report a problem*, so the board stays current. A re-plan always starts from the board as it is at that moment, and the lead mechanic still approves it.
6. **What if the model ignores its instructions?** Then the server still refuses: every write the agent can make goes through a server function that calls the capability check, and there is no tool at all for booking, cancelling or approving. Of the 20 rows in `src/lib/capabilities.ts`, 16 are checked in code; for the other 4 the agent has no tool (the diagnosis, for example) or the action goes through a person. We can show a refusal live (the estimate refusal under **Refused** on `/activity`), and [`docs/capabilities.md`](capabilities.md) → **How each rule is enforced** links every rule to the code that enforces it. The diagnosis ban has no tool to block, so what the agent writes in its own words is held by its prompt and measured by the eval, 28/30 routed right with 0 diagnoses [`triage-eval.md`]. Buying a part is a person's click, recorded for the lead mechanic; the agent only searches [`src/lib/purchases.ts`]. Cancelling is built, for customers only: their own click, undoable for 15 minutes.
7. **Who is your biggest competitor?** For a three-person workshop, the phone and the notebook: they're free and everyone uses them, so we compete on the bookings they lose and the hours they eat [`market.md` §3]. The closest product is Allo, an AI phone receptionist whose example setup also refuses to diagnose; but it answers the phone for a shop with a service advisor behind it, and it doesn't re-plan the day [`research.md` §2].
8. **What stops AutoLeap or Allo from adding this?** Nothing, and if they do, it proves the idea. Today neither page mentions re-planning a disrupted day or Romanian, and both hand the hard part to the shop's staff; we start where they don't: a workshop with no front desk, a diagnosis rule built in for every workshop and measured, Romanian and RON, and the parts distributors that already visit these workshops every day [`market.md` §4–5].

---

## Not in the deck any more

The earlier deck had two more slides, the jobs to be done and the opportunity solution tree (#169), and a slide with the triage test's numbers. Their content is kept for questions:

- **Jobs to be done** (driver with a vague symptom, driver with a known job, mechanic, lead mechanic) and their evidence: [`validation.md`](validation.md) §2 and [`pitch-outline.md`](pitch-outline.md).
- **The triage test:** 30 labelled messages through the deployed site, 28 routed right, 4/4 safety cases and 4/4 traps sent to a mechanic, 0 diagnoses [`triage-eval.md`].
- **What's next:** ordering a part through a partner, after the mechanic picks it [`market.md` §5, Ovoko Pro].

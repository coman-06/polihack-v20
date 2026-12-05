# Q&A bank: the 24 hardest judge questions

Issue #64. For Sunday's two Q&A rounds: 1:30 after the tech demo (14:05) and 2:00 after the pitch (17:30). Drill these on Saturday. Issue #95 added questions 11 (mistakes and undo) and 12 (is the parts search scraping?) and updated what is now 17 (what next) now that the parts search is built. Issue #130 added question 13 (suggestions to the mechanic are not a diagnosis). Issue #164 folded "why not an OLX MCP server?" into 12, added who buys a part, and the Undo after a reload in 11. Issue #169 rewrote 4 as "Do your agents use A2A or MCP Apps?".

**How to use it:**
- **Sources:** each answer is at most two sentences, with its source in brackets, as in [`pitch-deck.md`](pitch-deck.md). Drop the brackets when you speak.
- **Show:** the page or tab to point at, when there is one.
- **Shared wording:** "(also in demo-script Q3)" means the same question is answered in [`demo-script.md`](demo-script.md) or [`pitch-deck.md`](pitch-deck.md). Keep one wording; if you change an answer, change it in both places.

**Grouping:** by judging criterion, weighted as in [`brief.md`](brief.md): technical 50% (13 questions), pitch 25% (4), validation 12.5% (3), market 12.5% (4, with the competition).

**Length:** the 24 answers come to about 1,050 spoken words, about 7:00 at 150 words a minute, counting only the answer lines (with 12's "Who buys the part?") without the brackets and **Show:** lines. Nobody has read them aloud with a stopwatch yet.

## Technical (50%)

**1. Isn't this just a chatbot?** (also in demo-script Q1)
No: the agent does the front desk's work, triaging requests, offering real slots, re-planning a broken lift and messaging customers. Remove it and the workshop has no front desk [`demo-script.md` Q1; `pitch-deck.md` slide 6].
**Show:** the approval card and the board moving on `/workshop`.

**2. What if the model ignores its instructions?** (also in demo-script Q3, pitch-deck Q&A 6)
The server refuses: every change the agent makes to jobs calls the capability check, and no tool can book, cancel or approve [`src/lib/capabilities.ts`]. The exception is the diagnosis ban: the prompt holds it, the eval measured 0 diagnoses [`triage-eval.md`].
**Show:** [`docs/capabilities.md`](capabilities.md) → How each rule is enforced → `changeEstimate`; `/activity` → Refused.

**3. What does GDPR compliance actually mean here?** (also in demo-script Q4)
The model gets references like C-1042 and the car, never names, phones, emails or plates; the server adds a first name after approval [`README.md`, GDPR by design]. Known limit: what a customer types reaches the model as typed [same].
**Show:** the Agent's view on `/workshop` (Show raw data); [`docs/how-it-works.md`](how-it-works.md) §7.

**4. Do your agents use A2A or MCP Apps?** (A2A also in demo-script Q5 and pitch-outline Q10)
No: the front desk and the workshop agent serve different people and never talk to each other, so A2A would add a hop for nothing; it's our route to a parts supplier's agent later [`src/lib/frontdesk.ts`, `createFrontDeskAgent`; `src/lib/agent.ts`, `createWorkshopAgent`]. MCP Apps serve UI from an MCP server in an iframe, but our cards are our own components drawing tool results (generative UI), registered once in `src/components/agent-tools/`, or A2UI from our catalog (`src/components/a2ui-catalog.tsx`, passed to CopilotKit in `src/app/providers.tsx`). For an OLX MCP server, see 12.
**Show:** [`docs/how-it-works.md`](how-it-works.md) §3.

**5. What happens when the API is down?**
The workshop chat switches to a scripted fallback with no AI model, for broken lifts, with the same approvals [`README.md`, Agent execution]. The customer chat has none: it says so, and nothing is booked [`src/app/providers.tsx`].
**Show:** the **AI agent** switch on `/account` → **Demo settings** (lead mechanic); [`docs/how-it-works.md`](how-it-works.md) §5.

**6. What if the agent books a complex problem as a simple job?**
It can only price closed-catalog jobs, as a range, and a mechanic sees the car first [`validation.md` §2.1]. Our live test had 0 dangerous misses [`triage-eval.md`].
**Show:** [`docs/how-it-works.md`](how-it-works.md) §8.

**7. What if the agent proposes a plan that breaks a rule?** (also in demo-script Q2)
The server checks every change against skills, shifts, lift kinds, outages and overlaps, and sends problems back to the agent [`demo-script.md` Q2]. Nothing reaches the board until it passes and the lead approves [same].
**Show:** the "every move passes the server's checks" line on the approval card.

**8. If the server computes the plan, what does the agent actually decide?** (also in demo-script Q7)
For a broken lift, it proposes the server's plan, pauses for approval and draws the options [`demo-script.md` Q7]. For other disruptions it works the plan out, and the server checks it [same].

**9. What did you build, and what's off the shelf?** (also in demo-script Q8)
Off the shelf: Next.js, shadcn, CopilotKit, Claude, Supabase, Vercel [`demo-script.md` Q8]. We built the capability table and its enforcement, the planner, both agents' tools, the approval flow and the A2UI job card [same].

**10. What if a customer types their phone number or plate into the chat?** (also in pitch-deck Q&A 3)
It reaches the model as typed: our known GDPR limit [`README.md`, GDPR by design]. The agent never asks for personal data, runs are kept in memory only, and filtering it out first is our next step [`pitch-deck.md` Q&A 3].

**11. What if the agent makes a mistake?**
It can't change anything alone: every re-plan waits for the lead's approval, and an applied one can be undone with one click, which puts the board back, withdraws the messages not yet sent and sends a correction to customers already told [`src/lib/workshop.ts`, `undoProposal`]. What can't be undone: a message that already went out (it gets a correction instead), a re-plan whose jobs have moved again since (the server refuses and names them), and a customer's booking, move or cancel after 15 minutes [same; `src/lib/undo-token.ts`].
**Show:** the **Undo** button under "Applied" in the workshop chat, or on the board's "What changed" strip, which comes back after a reload for 30 minutes [`src/components/board/change-strip.tsx`, `RestoredChangeStrip`].

**12. Isn't searching OLX scraping? Why not connect an OLX MCP server?** (MCP also in 4)
No: we search the web index limited to olx.ro, publi24.ro and autovit.ro and link to the ad, keeping only the title, price and link, with sellers' contact details removed; the search gets only the part and the car's make, model and year [`src/lib/parts.ts`; `src/lib/ai.ts`]. An MCP server wouldn't help: OLX's only official API manages your own adverts and can't search others', the community OLX servers scrape the pages or call the internal API that olx.ro's `robots.txt` disallows (`Disallow: /api/`) and mostly run only on a laptop, and Publi24 and Autovit have none for parts [`research.md`, OLX, Publi24 and Autovit].
**Who buys the part?** The mechanic: one click on **Buy on OLX** opens the ad and records the choice for the lead mechanic under Purchases in Activity; they buy on the seller's site. The agent never buys: `part.order` is "never" for it [`src/lib/capabilities.ts`; `src/lib/purchases.ts`].
**Show:** the parts card: `Find front shock absorbers for J-110.` in the workshop chat.

**13. You say the AI never diagnoses, so why does it suggest causes to the mechanic?**
The customer still gets no diagnosis: the suggestions go only to the mechanic, who checks before anything is said, and the customer never sees them [`src/lib/brief.ts`; `docs/how-it-works.md`, Why suggestions and predictions are safe]. Tester predictions must cite readings really in the report, and fault code meanings come from our own table, never the model [`src/lib/tester.ts`].
**Show:** in the workshop chat, `What should I check first on J-102?` or `Read the tester on J-102.` (the agent answers in one sentence; the cards are not built yet).

## Pitch (25%)

**14. Aren't you just replacing the front-desk person?**
Most never had one: Romania's 20,848 repair businesses have three people each on average, so a mechanic answers the phone [`market.md` §1]. Mechanics keep every real decision [`pitch-outline.md` Q4].

**15. Why would a workshop trust an AI with its customers?** (also in pitch-deck Q&A 1)
It can't do anything risky alone: it never diagnoses, cancels or approves, and every change waits for a person's click [`pitch-deck.md` Q&A 1]. Everything is in the activity log [same].
**Show:** `/activity`.

**16. Isn't "the AI won't diagnose" already done by others?** (also in pitch-outline Q7)
Yes: Allo's AI receptionist has "never diagnose" in its example setup, which each shop writes for itself [`market.md` §4]. Ours is built in for every workshop (no diagnosis tool, prices only from the catalog) and measured at 0 diagnoses in 30 messages, inside a front desk that also re-plans the day [`pitch-deck.md` slide 11].

**17. What would you build next?**
The parts finder the judges suggested is built: our stock plus second-hand ads on OLX, Publi24 and Autovit, on a card in the workshop chat [`src/lib/parts.ts`]. The mechanic buys on the seller's site with the card's Buy button, and the purchase is recorded for the lead mechanic under Purchases in Activity [`src/lib/purchases.ts`]. The agent never buys [`src/lib/capabilities.ts`, `part.order`]. Ordering through a partner is next, and Ovoko Pro is the first one we'd approach [`market.md` §5].

## Validation (12.5%)

**18. Your eval is 28/30: why does the release rule say 9/10 simple jobs, and you got 8/10?**
We set the rule before the run and missed by one: both misses named a car not on the account, and the agent asked which car [`validation.md` §4]. Every safety target held, with 0 dangerous misses [same].
**Show:** [`docs/how-it-works.md`](how-it-works.md) §8, or [`docs/triage-eval.md`](triage-eval.md).

**19. Isn't 30 test messages too few?** (also in pitch-deck Q&A 2)
Yes: the 95% interval for 28/30 is 78.7% to 98.2% [`validation.md` §4]. It's a release gate; next, the test on every deploy and on anonymised pilot messages [`pitch-deck.md` Q&A 2].

**20. How did you validate this with real workshops?**
Fill in before Sunday: "We interviewed _N_ workshops in Cluj and surveyed _n_ drivers: _result_" [`validation.md` §3.4]. If not, say so: "the judges' feedback changed our design; interviews are next" [`validation.md` §1].

## Market (12.5%)

**21. Who pays, and why would a 3-mechanic shop pay 499 RON a month?** (price also in pitch-deck slide 12)
The workshop: 249, 499 or 899 RON a month; AutoLeap's AI receptionist alone is $99 [`market.md` §3]. One or two extra bookings a month cover it (an oil service is 350–750 RON in our demo catalog); Saturday's interviews check the price [same].

**22. How big is the market, really?** (also in pitch-deck slide 10)
About 3,170 independent workshops with a team in Romanian cities: about 19 million RON a year [`market.md` §2]. We start with about 240 in Cluj and aim for 90 paying in two years [same].

**23. What does the AI cost you, and does the margin hold?** (also in pitch-deck slide 12)
On Claude Haiku, about 6.5–10.2 RON of AI a month per workshop, about 2% of the price [`market.md` §3]. On Opus it would be up to 407 RON, so the failsafe had to hold on Haiku, and it did [same; `validation.md` §4].

**24. Who is your biggest competitor, and why would a workshop pick you?** (also in pitch-deck Q&A 7–8)
The phone and the notebook, because they're free; the closest product is Allo, an AI phone receptionist that hands the hard calls to a service advisor [`research.md` §2]. We are the front desk for a workshop with no advisor, and no product we found re-plans the day with a person's approval [`pitch-deck.md` slide 11].
**Show:** slide 11's table, or `/workshop` after a re-plan.

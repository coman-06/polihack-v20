# Saturday validation checklist (Sat Dec 5, 09:00–12:00)

> **Partly run.** The driver survey ran: 79 answers, results in [`validation.md`](validation.md) §2.3. The workshop calls and interviews didn't; what a pilot would measure is in [`validation.md`](validation.md) §3.4.

Validation and market side are 25% of the score together. This morning turns the kit in [`validation.md`](validation.md) section 3 into real numbers for one pitch slide. Put a name in each owner field at Friday's last stand-up. Everything you need (workshop list, scripts, survey) is in `validation.md`.

## Owners

| Role | Owner | Does |
| --- | --- | --- |
| Workshop caller A | _name_ | Workshops 1–5 in the list |
| Workshop caller B | _name_ | Workshops 6–10 in the list |
| Survey runner | _name_ | Google Form, venue, team contacts |
| Mentor lead | _name_ | Mentor questions, feedback table |
| Results keeper | _name_ | Fills `validation.md`, builds slide 9 |

## Timeline

| Time | What | Owner | Done when |
| --- | --- | --- | --- |
| 08:45–09:00 | Read the interview script once aloud. Agree on the codes W01–W10. Keep the code-to-workshop key on paper or a private note, **never in the repo**. | all | Everyone can say the opening line without reading it |
| 09:00–09:20 | Build the Google Form from section 3.3 (Romanian), test it on your own phone, share the link in the team chat | Survey runner | Form link works, no sign-in, no email collected |
| 09:00–11:00 | Call the workshops. First check each one's opening hours on its page: many work a short Saturday or are closed (Tetalex, for example, lists Saturday 08:00–14:00). 5 minutes each, core questions first. If nobody picks up, try again after 10:30 and once more after 11:30. Visit one or two nearby in person if the calls go badly. | Callers A and B | **Target: 5+ completed interviews** (10 attempted) |
| 09:20–12:00 | Collect survey answers: venue (participants, volunteers, mentors who drive), then family and friends' groups. Say it's anonymous and takes 1 minute. | Survey runner | **Target: 20+ responses** by 18:00 |
| 10:00–12:00 | Ask 2–3 mentors (automotive, business, AI) two questions: "Would a workshop owner trust an agent that never diagnoses? What would stop them?" and "Is 499 RON a month believable for a 2–6 lift workshop?" | Mentor lead | 2+ rows in the mentor table |
| 11:30–12:00 | Fill the tables in `validation.md` sections 2.3 and 3.4. Compute the summary rows. Commit as `docs: Saturday validation results`. | Results keeper | Tables filled, numbers checked by a second person |
| by 14:00 | Draft slide 9 from section 3.5; update the prices on slide 12 (business model) if interview prices disagree with our tiers | Results keeper | Slide reviewed at Gate 2 |

Already done, nothing to run on Saturday: the failsafe test (28/30 routed correctly on the deployed prompt, 4/4 safety cases, 4/4 traps, 0 diagnoses; [`triage-eval.md`](triage-eval.md)). Re-run it only if the front-desk prompt changes again.

## Rules (public repo, real people)

- Say you're a student at a hackathon and not selling anything. Ask before taking notes.
- **No names, phone numbers or emails** of the people you talk to, anywhere in the repo or the deck. Workshops appear only as W01–W10.
- No audio recording unless the person says yes out loud.
- Don't promise anything: no free product, no dates. "Would you try a free pilot?" is a question, not an offer.
- Don't argue or explain if they dislike the idea. Write down why: that's the most useful answer.
- Only real numbers and real words. If we get 3 interviews, the slide says 3.

## What to bring back

For each workshop interview:
- Numbers: lifts, mechanics, % of bookings by phone, minutes a day on the phone, re-plans a week, trust (1–5), "too expensive" and "good deal" prices, pilot yes/maybe/no.
- **1–2 quotes in their own words**, only if they agreed to be quoted as "a workshop owner in Cluj". Write them in Romanian exactly as said, then translate.

From the survey: the Google Forms summary (counts per answer and n). Export the responses as CSV to your own laptop; don't commit it.

From mentors: their area of expertise (no names), what they said, what we'll change.

## If it goes badly

- **Nobody answers the phone:** that's evidence too, but only during the workshop's own posted opening hours. Log each attempt (time, open per its page or not, answered or not). "X of Y calls during opening hours went unanswered" can go on the slide; calls to a closed workshop can't. Visit the nearest open ones in person instead.
- **Fewer than 20 survey answers by 12:00:** keep collecting until 18:00; ask each teammate to send the link to two groups.
- **Workshops say they'd never pay:** report it, and ask what they would pay for. Update `market.md` section 3.

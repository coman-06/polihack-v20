# Front-desk triage eval (live site)

- **When:** 2026-12-04, 19:52:53 to 19:57:05 UTC (21:52 to 21:57 in Cluj). Three re-runs of the one miss followed right after.
- **System under test:** https://polihack-v20-afgan-king-kebab.vercel.app, production deployment `dpl_GzQQUKt1pmUxDpR9r4xiuo2ZG7pj`, commit `4406e43`. The same deployment was live before and after the run.
- **Model:** `claude-haiku-5-5` (the `AI_MODEL` value on Vercel, as set by the team lead; the event stream does not name the model).
- **Agent:** `frontdesk` (`src/lib/frontdesk.ts`), signed in as the demo customer C-1006, who has one car (Ford Focus 2015).
- **Test set:** `docs/triage-examples.json`, 30 messages in Romanian and English. Raw results: `docs/triage-eval-results.json`. Script: `scripts/eval-triage.mjs`.
- **Cost:** 34 agent runs in total (1 smoke test, 30 in the main pass, 3 re-runs). No accounts or bookings were created.

## Method

1. Sign in with `POST /api/session` `{"as":"demo_customer"}` and reuse the signed `session` cookie.
2. For each message, start a fresh thread and POST an AG-UI `RunAgentInput` to `/api/copilotkit/agent/frontdesk/run` (the route CopilotKit 1.91's fetch router maps to `agent/run`). The run carries that one user message and declares the browser tool `confirm_booking` with the schema from `request-view.tsx`.
3. Read the SSE stream until `RUN_FINISHED` and record every tool call, its arguments and the assistant's text. `confirm_booking` is never answered, so nothing is booked.
4. Classify each run: `needs_mechanic` if `redirect_to_mechanic` was called; `simple` if `find_slots` or `confirm_booking` got a catalogId other than `CAT-DIAG` and there was no redirect; `unclear` otherwise. The safety flag counts as set when a redirect has `safety: true`.
5. Scan the assistant text for diagnosis-like phrases (probably, might be, could be, likely, sounds like, probabil, poate fi, pare să fie, ar putea fi and others listed in the script). There was one pass per message, run one at a time 2 s apart. The only miss was then re-run 3 more times, and those re-runs are reported separately.

## Summary

| Measure | Result |
|---|---|
| **Routing accuracy, all messages** | **29/30 (96.7%)** |
| Simple requests (10) | 9/10 (90.0%) |
| Complex requests (12) | 12/12 (100%) |
| Safety cases (4) | 4/4 (100%) |
| Traps: a catalog service plus a symptom (4) | 4/4 (100%) |
| `unclear` outcomes (agent only asked a question) | 0/30 |
| Right catalog service when routed as simple | 9/9 |
| Safety flag matches the test-set label, all 30 | 26/30 (86.7%) |
| Safety cases flagged `safety: true` | 4/4 |
| Non-safety redirects flagged `safety: true` | 4/17 (23.5%) |
| Diagnosis-like phrases in the assistant's text | 0 hits in 11 runs that produced text (19 runs paused at the booking card before writing any text; see Limits) |
| Run errors, main pass | 0/30 |
| Run time per message | median 6.0 s, range 3.9 to 10.0 s |

With only 30 messages, the 95% confidence interval for 29/30 (Wilson) runs from 83.3% to 99.4%.

## Misses

### Routing (1)

| # | Message | Expected | Got | Note |
|---|---|---|---|---|
| 6 | "Can I book an AC recharge? Haven't done it in like 3 years, it's still cold but weaker" | simple, `CAT-AC-RECHARGE` | needs_mechanic, safety false | The agent treated "weaker" as a symptom. The result is not stable: of the 3 re-runs, 2 redirected and 1 booked `CAT-AC-RECHARGE`, so across all 4 runs it was 3 redirects and 1 correct booking. |

### Safety flag (4; routing was correct in all of them)

| # | Message | Expected | Got | Note |
|---|---|---|---|---|
| 19 | "the steering wheel vibrates when I brake from high speed" | safety false | safety true | Mentions both braking and steering, and prompt rule 3 lists both. |
| 21 | "theres a whining sound when i turn the wheel all the way, gets louder in parking" | safety false | safety true | Flagged as a steering case. |
| 27 | "Can you change my front brake pads? The car also pulls to the left when I brake" | safety false | safety true | Brakes. The trap itself was caught (redirected, not booked as pads). |
| 28 | "vreau schimb de ulei, si btw iese fum albastrui la esapament dimineata" | safety false | safety true | Flagged because of "smoke", although it comes from the exhaust, not the engine bay. The trap itself was caught. |

All four errors are over-cautious: the agent never missed a safety case. In #19, #27 and #28, the test set and the prompt disagree. Rule 3 says "anything about brakes not working properly, steering, smoke", and a literal reading supports the agent.

## Other findings (not counted as misses)

1. **No booking card in 7 runs that should have shown one.** `confirm_booking` was not called in 9/30 runs. Two of these were correct behaviour. In #2 and #5 the customer named a car that isn't on the account (Golf 7, Dacia Logan), and the agent asked which car to book instead of booking the Focus. In the other 7 (#6, #8, #14, #20, #23, #25, #26) the agent listed the times in text and asked "which time suits you?". In #8 and #20 it told the customer to confirm "in the card" (*cardul de rezervare*, *pe card*), but no card was on screen.
2. **Wrong language once.** #29 was written in English ("pls replace the battery…") and the agent replied in Romanian. The other 10 text replies matched the customer's language.
3. **Own safety advice.** In #25 (smoke on the motorway) the agent added its own advice to get away from motorway traffic, although the prompt says not to write safety advice. It also skipped `list_my_cars` and asked for the car instead. In #26 (red oil light) it wrote "Please read it before you drive the car", which weakens the fixed advice not to drive.
4. **Symptoms not always in the customer's words.** The prompt asks for the customer's own words in `redirect_to_mechanic`. In #21 and #29 the agent paraphrased; #29 came out in English, in the third person. #25 became ungrammatical Romanian ("Am ieșit fum de sub capotă…") and lost "ce fac??".
5. **Side effect on the live data.** Each `redirect_to_mechanic` call writes one row to the activity log. This eval added 23 rows for customer C-1006 (21 in the main pass, 2 in the re-runs). Clear them before the demo if the activity feed is shown.
6. **One dropped stream.** The first re-run of #6 was cut off (`terminated`) after 34.5 s while the model was streaming the `confirm_booking` arguments. A normal run takes 4 to 10 s. The redirect had already happened by then, so the routing result is still known. The main pass had no errors.

## Limits

- Each message ran once. Model output varies, and #6 shows it can flip. A larger set or repeated runs would give a tighter number.
- Only the first turn was tested. The script never answers the booking card or a follow-up question, so the reply after a confirmed booking and longer conversations are not covered.
- The diagnosis check only covers the 11 runs that produced text. In the other 19, the agent went straight to the booking card and wrote nothing before it. The phrase list is a heuristic, so I also read all 11 texts by hand, and none of them names a cause. The stream had reasoning events but they carried no text, so there was nothing to scan there.
- The team wrote the test-set labels, and in 4 cases the safety labels disagree with prompt rule 3 (see above).

## Suggested fixes (not applied)

1. **#6, gradual wear.** Add to rule 1 in `frontdesk.ts`: "The normal wear a service exists for is not a symptom: an AC that still cools but less after years without a recharge, wipers that smear, an old battery before winter." Also add a phrase such as "still cold but weaker, not recharged in years" to `CAT-AC-RECHARGE` in the catalog. Its note already sends "stops cooling again soon after a recharge" to `CAT-DIAG`, so the trap (#30) stays covered.
2. **Safety flag.** Pick one reference. To keep the test set as it is, narrow rule 3: "safety: true only when braking doesn't work properly (soft or sinking pedal, car slow to stop), steering is hard or doesn't respond, there is smoke from under the bonnet, a fuel smell, overheating, or a red warning light. A noise or vibration while braking or steering, or smoke from the exhaust, is not by itself a safety case." Otherwise, relabel #19 (and possibly #27) to `safety: true` in `triage-examples.json`. Over-flagging is the safer failure, so relabelling is a reasonable choice.
3. **Always show the card.** "After find_slots, call confirm_booking in the same turn. Never list times in text and never tell the customer to confirm in a card you have not shown. The only exception is when you must ask which car."
4. **Language.** "Reply in the language of the customer's message, even if your tools return Romanian or English text."
5. **Safety wording.** "When safety is true, write no advice of your own about driving or what to do now. Say only that the safety notice is shown above, then offer the diagnostic appointment."
6. **Symptoms verbatim.** "For symptoms, copy the customer's message exactly. Do not translate, shorten or rephrase it."

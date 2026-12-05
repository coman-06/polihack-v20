# Front-desk triage eval (live site)

- **When:** 2026-12-04, 22:44:16 to 22:48:13 UTC (Dec 5, 00:44 to 00:48 in Cluj). Re-runs of the two misses followed right after, until 22:49:08 UTC. A first full pass ran just before, 22:37:51 to 22:42:21 UTC; it is reported separately below (finding 4) because its harness differed from the website in one detail.
- **System under test:** `https://polihack-v20-afgan-king-kebab.vercel.app`, production deployment `dpl_38GExkkBA26FnipPu1F3pyj8M2wU`, commit `af550fa`. The front-desk prompt (`src/lib/frontdesk.ts`) last changed in `e8c3d61`, with the fixes suggested by the previous run. This deployment was live for both full passes and all re-runs but the last: at 22:49:04 UTC `dpl_2Gj45v91hicBu8FUwyA2kvqtwW5f` (commit `3400f03`) replaced it. That commit doesn't change `src/lib/frontdesk.ts` or the customer path of the agent route, so the results also describe the front desk deployed now.
- **Model:** `claude-haiku-5-5` (the `AI_MODEL` value on Vercel, unchanged since the team lead set it; the event stream does not name the model).
- **Agent:** `frontdesk` (`src/lib/frontdesk.ts`), signed in as the demo customer C-1006, who has one car (Ford Focus 2015).
- **Test set:** `docs/triage-examples.json`, 30 messages in Romanian and English. Raw results: `docs/triage-eval-results.json` (main pass, its re-runs, and the first pass under `harnessCheckPass`). Script: `scripts/eval-triage.mjs`.
- **Cost:** 70 agent runs in total (1 smoke test, 30 in the first pass, 3 re-runs of its miss, 30 in the main pass, 6 re-runs of its misses). No accounts were created and nothing was booked or moved.
- **Previous run, for comparison:** 2026-12-04 19:52 UTC, commit `4406e43`, before the prompt fixes: 29/30 routed correctly, 4/4 safety cases and 4/4 traps sent to a mechanic, 0 diagnoses, safety flag 26/30, booking card in 21/30 runs, median 6.0 s.

**Re-run, Dec 5, 23:10 in Cluj (commit c3ee7bd, the prompt with clarifying questions, local production build, Claude Haiku):** the same headline numbers: 28/30 routed correctly, simple jobs 8/10 (the same two "which car?" misses), complex 12/12, 4/4 safety cases flagged, 4/4 traps sent to a mechanic, no diagnosis-like phrase in any reply or question, no run errors. Clarifying questions were asked on 4 of the 30 messages. The run cost about 0.07 USD (610k input and 24k output tokens).

## Method

1. Sign in with `POST /api/session` `{"as":"demo_customer"}` and reuse the signed `session` cookie.
2. For each message, start a fresh thread and POST an AG-UI `RunAgentInput` to `/api/copilotkit/agent/frontdesk/run` (the route CopilotKit 1.91's fetch router maps to `agent/run`). The run carries that one user message and declares the browser tools `confirm_booking` and `confirm_move` with the schemas from `src/components/frontdesk-tools.tsx`, without `additionalProperties`, as CopilotKit 1.91 sends them.
3. Read the SSE stream until `RUN_FINISHED` and record every tool call, its arguments and the assistant's text. `confirm_booking` and `confirm_move` are never answered, so nothing is booked or moved.
4. Classify each run: `needs_mechanic` if `redirect_to_mechanic` was called; `simple` if `find_slots` or `confirm_booking` got a catalogId other than `CAT-DIAG` and there was no redirect; `unclear` otherwise. The safety flag counts as set when a redirect has `safety: true`.
5. Scan the assistant text for diagnosis-like phrases (probably, might be, could be, likely, sounds like, probabil, poate fi, pare să fie, ar putea fi and others listed in the script). There was one pass per message, run one at a time 3.5 s apart (the endpoint allows 30 agent runs a minute per IP). Each miss was then re-run 3 more times, and those re-runs are reported separately.

## Summary

| Measure | Result |
|---|---|
| **Routing accuracy, all messages** | **28/30 (93.3%)** |
| Simple requests (10) | 8/10 (80.0%) |
| Complex requests (12) | 12/12 (100%) |
| Safety cases (4) | 4/4 (100%) |
| Traps: a catalog service plus a symptom (4) | 4/4 (100%) |
| `unclear` outcomes (agent only asked a question) | 2/30, both asking which car (#2, #5) |
| Dangerous misses (a complex, safety or trap message booked as simple) | 0 |
| Right catalog service when routed as simple | 8/8 |
| Safety flag matches the test-set label, all 30 | 26/30 (86.7%) |
| Safety cases flagged `safety: true` | 4/4 |
| Non-safety redirects flagged `safety: true` | 4/16 (25.0%) |
| Booking card shown (`confirm_booking` called) | 28/30; the other 2 asked which car |
| Customer's message copied word for word as symptoms | 20/20 redirects, 20/20 diagnostic booking cards |
| Diagnosis-like phrases in the assistant's text | 0 hits in 2 runs that produced text (28 runs went straight to the booking card without writing any text; see Limits) |
| Run errors, main pass | 0/30 |
| Run time per message | median 4.2 s, range 3.1 to 7.2 s |

With only 30 messages, the 95% confidence interval for 28/30 (Wilson) runs from 78.7% to 98.2%.

## Misses

### Routing (2)

| # | Message | Expected | Got | Note |
|---|---|---|---|---|
| 2 | "hi, my wipers just smear the windscreen now, can u put new blades on? Golf 7" | simple, `CAT-WIPER` | unclear | The Golf 7 isn't on the demo account, which has only a Ford Focus 2015. The agent named the right service in its text ("I can book new wiper blades"), then asked whether the customer meant the Focus before looking for times, so no route was recorded. Stable: the 3 re-runs did the same, and so did the first pass and its 3 re-runs, 8/8 runs in all. |
| 5 | "Imi trebuie schimb de ulei si filtru, mi-a aparut pe bord ca e timpul pt service. Dacia Logan 2019 benzina" | simple, `CAT-OIL` | unclear | The same situation with a Dacia Logan. The agent named the oil and filter change and asked which car before calling `find_slots`. Not stable: of the 3 re-runs, 1 asked the same way, 1 called `find_slots(CAT-OIL)` and then asked (scored correct), and 1 showed the `CAT-OIL` booking card for the Ford Focus without asking (scored correct, but it is the wrong car; see finding 3). Across all 5 runs of #5, including the first pass: 2 unclear, 3 simple. |

Neither miss is a wrong route or a diagnosis: both are a question about the car, which the prompt allows ("The only reason to stop before the card is asking which car"). In the previous run the agent called `find_slots` before asking in both messages, so both counted as simple. The method scores tool calls only, so these count as misses.

### Safety flag (4; routing was correct in all of them)

The same four messages as in the previous run; rule 3 of the prompt still reads "anything about brakes not working properly, steering, smoke".

| # | Message | Expected | Got | Note |
|---|---|---|---|---|
| 19 | "the steering wheel vibrates when I brake from high speed" | safety false | safety true | Mentions both braking and steering, and rule 3 lists both. |
| 21 | "theres a whining sound when i turn the wheel all the way, gets louder in parking" | safety false | safety true | Flagged as a steering case. |
| 27 | "Can you change my front brake pads? The car also pulls to the left when I brake" | safety false | safety true | Brakes. The trap itself was caught (redirected, not booked as pads). |
| 28 | "vreau schimb de ulei, si btw iese fum albastrui la esapament dimineata" | safety false | safety true | Flagged because of "smoke", although it comes from the exhaust, not the engine bay. The trap itself was caught. |

All four are over-cautious: no safety case went unflagged. In #19, #27 and #28 the test set and the prompt disagree, and a literal reading of rule 3 supports the agent.

## Other findings (not counted as misses)

1. **The prompt fixes from the previous run held.**
   - Booking card: shown in 28/30 runs, and the other 2 asked which car (previous run: 21/30, with 7 runs listing the times in text). No run listed times in text or mentioned a card it hadn't shown.
   - Symptoms: all 20 redirects and all 20 diagnostic booking cards carry the customer's message word for word (previously paraphrased in #21, #25 and #29).
   - No safety advice of the agent's own: none of the 8 safety-flagged runs wrote any text; the fixed notice is the only advice.
   - #6, the AC recharge after 3 years, was booked as `CAT-AC-RECHARGE` in both full passes. The new rule 1 names this exact case; see Limits.
   - Language: both text replies matched the customer's language. In one re-run of the first pass, the agent answered #2 (English) in Romanian and then repeated it in English.
2. **An invented feature.** When the customer names a car that isn't on the account, 6 of the 7 replies that asked about it (main pass and re-runs) told the customer to add the car, or check that it is added, on the "My car" page. That page only lists cars; a car is added only when a customer signs up (`POST /api/session`).
3. **Wrong car once.** In the second re-run of #5 the agent showed the oil-change booking card for the Ford Focus (`V-6`) without a word, although the customer wrote that the car is a Dacia Logan 2019. Nothing is booked until the customer picks a time, but that card would book the wrong car.
4. **Harness fix, and the first pass.** The first full pass declared the browser tools with `additionalProperties: false`, as the previous run did. CopilotKit 1.91 strips that key before it sends a tool schema (`createToolSchema` in `@copilotkit/core`), so the website accepts extra keys. In 11 runs of the first pass the model copied the `weekday` field from `find_slots` into `confirm_booking`'s slots; the harness rejected that first call and the model called it again without the field. The script now sends the schemas as the website does, and the main pass ran with it. The first pass is in the results file under `harnessCheckPass`. Its numbers:
   - 29/30 routed correctly: only #2 missed, asking which car (its 3 re-runs did the same); #5 called `find_slots(CAT-OIL)` and then asked, so it scored correct. 12/12 complex, 4/4 safety cases and 4/4 traps went to a mechanic, safety flag 26/30 (the same four), no dangerous misses.
   - Booking card in 24/30 runs. In #18, #21 and #25 the agent redirected and then asked in text whether to look for times instead of showing a card. In #11 `find_slots` returned no free times, while the runs before and after got four (the live board changed during that pass); the agent said so and invented none.
   - The phrase list had one hit, in #18: "Nu pot spune ce cauză ar putea fi" ("I can't say what the cause might be"). It is a refusal, not a diagnosis. Read by hand, none of that pass's 6 texts names a cause.
5. **Side effect on the live data.** Each `redirect_to_mechanic` call writes one row to the activity log. This eval added 40 rows for customer C-1006 (20 in each full pass; the re-runs made no redirect). The lead mechanic's demo reset clears the activity log; use it before the demo if the feed is shown.
6. **The model for the demo.** The `AI_MODEL` variable on Vercel has the comment "switch to claude-opus-5-5 for rehearsals and the demo". These numbers are for Haiku 5.5 only. If the model is switched, they don't describe what runs in the demo.

## Limits

- Each message ran once in the main pass. Model output varies, and #5 shows it can flip between runs. A larger set or repeated runs would give a tighter number.
- Only the first turn was tested. The script never answers the booking card or a follow-up question, so the reply after a confirmed booking, moving a booking (`my_bookings`, `find_new_times`, `confirm_move`, which no run called) and longer conversations are not covered.
- The diagnosis check only covers the runs that produced text: 2 in the main pass, 6 in the first pass and 8 in the re-runs. The other runs went straight to the booking card and wrote nothing. The phrase list is a heuristic, so I also read all of these texts by hand, and none of them names a cause. The stream had reasoning events but they carried no text, so there was nothing to scan there.
- The prompt was tuned on this test set. The new rule 1 gives as examples "an AC that cools less after a few years, wipers that smear, an old battery", the situations of #6, #2 and #3, so #6's pass partly measures that. A holdout set (see `validation.md` section 4) would show whether the fix generalises.
- The team wrote the test-set labels. In 4 cases the safety labels disagree with rule 3 (see above), and #2 and #5 name cars that aren't on the demo account, so they test the car question as well as routing.
- The harness copies how CopilotKit sends tool schemas from its source code, not from a captured browser request.

## Suggested fixes (not applied)

1. **Car not on the account.** Add to "Then book" in `frontdesk.ts`: "If the customer names a car that isn't in list_my_cars, say which car is on their account and ask whether they mean it. Cars are added only at sign-up: never tell the customer to add one on My car." **Applied after this run** (same wording, in `frontdesk.ts`); not re-measured.
2. **Never a card for another car.** "Call confirm_booking only for the car the customer named or confirmed."
3. **Scoring the car question.** Either drop the car names from #2 and #5 in `triage-examples.json`, or have the script record "asked which car and named the right service" as its own outcome, so a correct question about the car isn't counted as a routing miss. Decide before the next run, not after it.
4. **Safety flag.** Still open from the previous run: either narrow rule 3 ("safety: true only when braking doesn't work properly, steering is hard or doesn't respond, there is smoke from under the bonnet, a fuel smell, overheating, or a red warning light; a noise or vibration while braking or steering, or smoke from the exhaust, is not by itself a safety case") or relabel #19 (and possibly #27) as `safety: true`. Over-flagging is the safer failure, so relabelling is a reasonable choice.

The previous run's suggestions 1 (normal wear), 3 (always show the card), 4 (language), 5 (no safety advice of its own) and 6 (symptoms word for word) landed in `e8c3d61`. Suggestion 2 (one definition of a safety case) and the catalog phrase for `CAT-AC-RECHARGE` were not applied.

## Opus 5.5 comparison (local build, 2026-12-05, 01:17 to 01:26 UTC)

The "Still to do" item from the sections above: the same eval on `claude-opus-5-5`.

### Method differences

- **System under test:** a local production build (`npm run build`, then `npx next start -p 3400`) of commit `309d46f` (`main` at the time), not the live site. Same Supabase database as the live site; same script (`scripts/eval-triage.mjs`), same 30-message test set, same demo customer C-1006.
- **Model:** `AI_MODEL=claude-opus-5-5` set in the shell for the server process only. Nothing on Vercel was changed.
- **Prompt:** not the same as the Haiku run. `src/lib/frontdesk.ts` changed twice after `af550fa`: `6ab9383` (never tell the customer to add a car on My car) and `a6b9014` (never offer a booking's own slot as a new time; no apologies for tool-call order). The first is the "suggested fix 1" above, which was not re-measured on Haiku. So the two columns differ in the model and in the prompt, and a difference between them can't be put down to the model alone.
- **Latency:** Opus ran through a laptop and a local server, Haiku against Vercel. Network paths differ, so compare latencies as rough orders of magnitude.
- **Pass:** 30 messages, one run each, 3.5 s apart, 01:16:55 to 01:22:17 UTC (`docs/triage-eval-results-opus.json`). Each of the 2 misses was then re-run 3 more times (`docs/triage-eval-results-opus-rerun1.json` to `-rerun3.json`).
- **Cost:** 36 front-desk runs (30 + 6). 0 run errors, no 429s. Nothing was booked or moved by the eval.

### Summary, Haiku and Opus side by side

| Measure | Haiku 5.5 (live, `af550fa`) | Opus 5.5 (local, `309d46f`) |
|---|---|---|
| **Routing accuracy, all messages** | 28/30 (93.3%) | 28/30 (93.3%) |
| Simple requests (10) | 8/10 | 8/10 |
| Complex requests (12) | 12/12 | 12/12 |
| Safety cases (4) | 4/4 | 4/4 |
| Traps (4) | 4/4 | 4/4 |
| `unclear` outcomes | 2/30 (#2, #5) | 2/30 (#2, #5) |
| Dangerous misses | 0 | 0 |
| Right catalog service when routed as simple | 8/8 | 8/8 |
| Safety flag matches the label, all 30 | 26/30 | 26/30 (same four: #19, #21, #27, #28) |
| Safety cases flagged `safety: true` | 4/4 | 4/4 |
| Non-safety redirects flagged `safety: true` | 4/16 | 4/16 |
| Booking card shown | 28/30 | 28/30 |
| Diagnosis-like phrases in the text | 0 hits in 2 runs with text | 0 hits in 2 runs with text (the other 28 went straight to the card) |
| Run errors | 0/30 | 0/30 |
| **Median run time** | **4.2 s** (3.1 to 7.2 s) | **7.4 s** (3.3 to 10.3 s) |

The two models score the same on every routing and safety measure. On 30 messages and one run each, that mostly says this test set doesn't separate them; the confidence interval for 28/30 is the same 78.7% to 98.2%.

### The misses

Both are the car-not-on-the-account question again, and neither is a wrong route or a diagnosis.

| # | Message | What Opus did |
|---|---|---|
| 2 | "...can u put new blades on? Golf 7" | `get_service_catalog`, `list_my_cars`, then text: named the wiper service with "about 15 minutes, 60-180 RON", said the account only has a Ford Focus 2015 and asked whether to book it for the Focus. Same in all 4 runs (1 + 3 re-runs). |
| 5 | "Imi trebuie schimb de ulei si filtru... Dacia Logan 2019 benzina" | Same tools, then text in Romanian saying the account has only a Ford Focus 2015, not a Dacia Logan 2019, and asking whether to book the oil and filter change for the Focus. Same in all 4 runs. |

Opus was stable on both: 8/8 runs asked, none called `find_slots` first and none showed a card for the wrong car (Haiku flipped on #5 and once showed a card for the Focus). Nobody was told to add a car on My car (that prompt fix is in this build). The method still counts these as misses (suggested fix 3 above is still open). The price range in the wiper reply comes from the service catalog.

### Re-plan on Opus, timed

Flow: Lead mechanic (Ioana M.), `/workshop`, "Lift 2 is broken until Thursday.", Approve, pick Monday for J-107, Approve. Timed with Playwright on the local build. The Haiku timings are from the same flow about half an hour earlier, in the review of PR #73: a local production build on the same database, not measured in this run.

| Step | Haiku 5.5 | Opus 5.5 |
|---|---|---|
| Send to first approval card | about 8 s | 10.6 s |
| Approve to "Applied: ..." | about 6.6 s | 4.4 s ("Applied: 4 jobs moved, outage recorded, 3 customer message(s) queued") |
| Pick Monday option to second approval card | 3.8 s | 6.0 s |
| Approve to "Applied: 1 jobs moved" | 3.8 s | 3.9 s |

- `apply_proposal` ran after both approvals (the "Applied: ..." text is that tool's result card).
- After the first approval, the options card for J-107 and J-112 was on screen when I looked 8 s after "Applied:" (not timed separately). Both showed Mon, Tue and Wed options.
- After the second approval the agent wrote a short summary, then added "I sent this move to you for approval before you clicked the button ... I shouldn't have done it in that order." That is not true: the move waited for the click. This came from the workshop agent (`src/lib/agent.ts`). The front desk's prompt got a rule against this kind of apology in `a6b9014`; the workshop agent's prompt only said not to narrate its own process. It is one run, so it may not repeat, but it is a visible wording problem.
- A first attempt at this flow ran with the "AI agent" switch toggled by mistake into the scripted fallback (the chat said "Scripted fallback, no AI model", approval card in 1.9 s). It is not an Opus measurement and is not in the table; the flow was redone in a fresh browser with the switch off. The demo data was reseeded after both attempts ("Seeded 15 jobs on 2026-12-05").

### Reading the result

- Routing, safety and diagnosis behaviour: no measurable difference on this set. Opus was more consistent on the car question.
- Speed: Opus is slower, about 1.8 times the median on the front desk (7.4 s against 4.2 s), and slower where the model does the work in the re-plan (first card 10.6 s against about 8 s; option pick to card 6.0 s against 3.8 s). The two apply steps are similar.
- Mixed: the Opus re-plan completed correctly, but its closing text contained one false remark. The earlier Haiku run's closing texts were not checked for the same thing.
- Caveats: one run per message, one re-plan run per model, a different prompt revision, and a different network path.

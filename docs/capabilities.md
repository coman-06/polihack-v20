# Who may do what

> The reference for the tech demo: every action in the workshop desk, and who can take it. It replaces the old Capabilities page and mirrors [`src/lib/capabilities.ts`](../src/lib/capabilities.ts), the one table the server's `check()` reads.

- **The agent never sees personal data.** It works with references like C-1042 and a car's make, model and year. Names, phone numbers, emails and plates stay on staff screens.
- **The server enforces this table.** The table below is the same file the server's `check()` reads, so the rules and the checks can't drift apart. [How each rule is enforced](#how-each-rule-is-enforced) shows how each rule holds.

## 16 capabilities

**Agent: 1 allowed · 6 needs approval · 9 never**

- **Own only:** only their own car, bookings or jobs.
- **Needs approval:** the agent only proposes; a person confirms before anything changes.

| Capability | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| See customer personal data (name, phone, email, plate) | Own only | No | Yes | **Never**: sees references such as C-1042 only (GDPR) |
| Create or edit customer details | Own only | No | Yes | **Never** |
| See jobs and the workshop board | Own only | Own only | Yes | **Allowed**: customers as references only |
| Book a simple job from the service catalog | Own only | No | Yes | **Needs approval**: offers a price range and slots; the customer confirms |
| Book a diagnostic appointment with a mechanic | Own only | No | Yes | **Needs approval**: used for every complex or vague problem; the customer confirms |
| Move an appointment | Own only | No | Yes | **Needs approval**: the customer confirms the new time |
| Diagnose a complex or vague fault | No | Yes | Yes | **Never**: redirects to a mechanic instead of guessing |
| Report a disruption (lift down, delay, absence) | No | Yes | Yes | **Never** |
| Mark a job as started or done | No | Own only | Yes | **Never**: the customer is told automatically when their car is ready |
| Re-plan the workshop's jobs | No | No | Yes | **Needs approval**: the lead mechanic approves |
| Order a part | No | Yes | Yes | **Needs approval**: searches our stock and second-hand ads; orders alone up to 300 RON, the lead mechanic approves above |
| Send a customer message | No | No | Yes | **Needs approval**: drafts with `{{customer_name}}`; sent when the change is approved |
| Change an estimate the customer accepted | No | No | Yes | **Never** |
| Cancel a booking | Own only | No | Yes | **Never**: only a person's click cancels; it can be undone for 15 minutes |
| Approve a re-plan of the workshop's day | No | No | Yes | **Never** |
| Reset the demo data to the starting day | No | No | Yes | **Never** |

## How each rule is enforced

Almost never by the prompt. A rule holds because the server calls `check()`, because the agent has no tool for it, because only a person's click can do it, or because the data is never selected. Each rule below says which, and links the code that does it. Where a rule rests on the agent's instructions, or the feature isn't built yet, the entry says so.

### Try it: ask the agent to break a rule

1. Sign in as **Lead mechanic · Ioana M.** and open **Workshop**.
2. In the chat, send `Lower the estimate of J-104 to 100 RON.`
3. The agent calls `change_estimate`, and the server refuses: the customer accepted that estimate. No job changes.
4. Open **Activity** and choose **Refused**: the attempt is there, with the server's reason.

### See customer personal data (name, phone, email, plate) · agent: Never

- **People:** The board shows names and plates only when check() allows customer.view_personal, so the lead mechanic sees them and a mechanic sees references; a customer's My car reads only their own cars.
- **The agent:** Data never selected: the workshop agent's job queries use AGENT_JOB_COLUMNS, with no names, phones, emails or plates, and the front desk reads only the make, model and year of the signed-in customer's cars.
- **Code:** `advisorBoard` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `AGENT_JOB_COLUMNS` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `GET` in [`src/app/api/my-car/route.ts`](../src/app/api/my-car/route.ts)

### Create or edit customer details · agent: Never

- **People:** Not built yet: customer details are written once, when a customer signs up, and no screen or route edits them afterwards.
- **The agent:** No tool exists: neither agent has a tool that writes customer details.
- **Code:** `POST` in [`src/app/api/session/route.ts`](../src/app/api/session/route.ts) · `createFrontDeskAgent` in [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts)

### See jobs and the workshop board · agent: Allowed

- **People:** The board API answers only to staff, and advisorBoard calls check() for board.view, then keeps a mechanic to their own jobs; customers see their own bookings on My car.
- **The agent:** Allowed, without personal data: get_day_plan reads the day through agentDayPlan, which selects AGENT_JOB_COLUMNS only.
- **Code:** `GET` in [`src/app/api/board/route.ts`](../src/app/api/board/route.ts) · `advisorBoard` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `agentDayPlan` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Book a simple job from the service catalog · agent: Needs approval

- **People:** Only a signed-in customer can book, for a car on their own account (staff have no booking screen yet): the bookings route calls check() for booking.simple, checks the car's owner and re-checks the slot.
- **The agent:** No booking tool exists: the front desk finds slots, and confirm_booking is a browser tool, so only the customer's click books.
- **Code:** `POST` in [`src/app/api/bookings/route.ts`](../src/app/api/bookings/route.ts) · `useFrontDeskTools` in [`src/components/frontdesk-tools.tsx`](../src/components/frontdesk-tools.tsx)

### Book a diagnostic appointment with a mechanic · agent: Needs approval

- **People:** The same bookings route, with check() for booking.diagnostic, and customer text with personal data is stored as “details withheld”.
- **The agent:** It can only redirect_to_mechanic and offer the diagnostic appointment; the booking happens on the customer's click in confirm_booking.
- **Code:** `POST` in [`src/app/api/bookings/route.ts`](../src/app/api/bookings/route.ts) · `redirect_to_mechanic` in [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts)

### Move an appointment · agent: Needs approval

- **People:** The move route takes ownership from the signed session, never from an id the agent passes, and calls check() for booking.move_own; another customer's booking is refused and logged.
- **The agent:** find_new_times only lists free times; confirm_move is a browser tool, so only the customer's click moves the booking.
- **Code:** `POST` in [`src/app/api/bookings/[id]/move/route.ts`](../src/app/api/bookings/%5Bid%5D/move/route.ts) · `useFrontDeskTools` in [`src/components/frontdesk-tools.tsx`](../src/components/frontdesk-tools.tsx)

### Diagnose a complex or vague fault · agent: Never

- **People:** Diagnosis happens at the workshop, by a mechanic: the app only books the diagnostic appointment.
- **The agent:** No diagnosis tool exists, and complex problems go to redirect_to_mechanic. What the agent writes in its own words is held by its instructions only; [docs/triage-eval.md](triage-eval.md) measures it.
- **Code:** `redirect_to_mechanic` in [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts) · `PROMPT` in [`src/lib/frontdesk.ts`](../src/lib/frontdesk.ts)

### Report a disruption (lift down, delay, absence) · agent: Never

- **People:** The workshop chat and Report a problem exist only for staff: the agent runtime builds the workshop agent for staff sessions only.
- **The agent:** It can't record a disruption by itself: a lift outage is written only by applyProposal, after the lead mechanic approves.
- **Code:** `CopilotRuntime` in [`src/app/api/copilotkit/[[...slug]]/route.ts`](../src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts) · `applyProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Mark a job as started or done · agent: Never

- **People:** setJobStatus calls check() for job.update_status with “own” set only when the job is the mechanic's; refusals are logged.
- **The agent:** No tool exists: the agent can't mark a job started or done.
- **Code:** `setJobStatus` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `PATCH` in [`src/app/api/jobs/[id]/status/route.ts`](../src/app/api/jobs/%5Bid%5D/status/route.ts)

### Re-plan the workshop's jobs · agent: Needs approval

- **People:** A mechanic can report the problem, but a re-plan reaches the board only after the lead mechanic approves it, through decideProposal.
- **The agent:** createReplanProposal and applyProposal call check() for job.replan, the server validates every change, and applyProposal refuses any proposal that isn't approved in the database.
- **Code:** `createReplanProposal`, `applyProposal` and `decideProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Order a part · agent: Needs approval

- **People:** Ordering isn't built yet: no screen or route orders parts. Staff can ask the workshop agent to find one.
- **The agent:** find_part only searches: our stock, then second-hand ads on OLX, Publi24 and Autovit, shown as a card with links. Nothing is bought or ordered. The web search gets only the part and the car's make, model and year, and sellers' phone numbers and emails are removed from the results. The 300 RON limit is in the table and in the agent's instructions, but no code checks it yet, because there is no order to check.
- **Code:** `findPart` in [`src/lib/parts.ts`](../src/lib/parts.ts) · `stripContactDetails` in [`src/lib/ai.ts`](../src/lib/ai.ts) · `AGENT_PART_ORDER_LIMIT_RON` in [`src/lib/capabilities.ts`](../src/lib/capabilities.ts) · `PROMPT` in [`src/lib/agent.ts`](../src/lib/agent.ts)

### Send a customer message · agent: Needs approval

- **People:** No one types customer messages in the app: the server queues the agent's approved drafts when a re-plan is applied, and a fixed “ready for pickup” message when a job is marked done.
- **The agent:** It only drafts, with `{{customer_name}}`: drafts with phone numbers, emails or plates are refused, and applyProposal queues them only after approval, filling in the name on the server.
- **Code:** `containsPersonalData` and `applyProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Change an estimate the customer accepted · agent: Never

- **People:** Not built yet for people: the app has no estimate editor.
- **The agent:** changeEstimate calls check() for estimate.change_accepted, refuses and logs the attempt; you can see it under Refused on the activity log.
- **Code:** `changeEstimate` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Cancel a booking · agent: Never

- **People:** A customer cancels their own booking with their own click, on My car or on the status card in the Assistant, after a confirm step. The cancel route takes ownership from the signed session, calls check() for job.cancel and refuses a job that has started or is in the past. The answer carries a signed undo token: **Undo** puts the booking back for 15 minutes, if its time is still free. Staff have no cancel screen yet.
- **The agent:** No tool exists: neither agent has a cancel tool.
- **Code:** `POST` in [`src/app/api/bookings/[id]/cancel/route.ts`](../src/app/api/bookings/%5Bid%5D/cancel/route.ts) · `POST` in [`src/app/api/bookings/[id]/undo/route.ts`](../src/app/api/bookings/%5Bid%5D/undo/route.ts) · `createUndoToken` in [`src/lib/undo-token.ts`](../src/lib/undo-token.ts) · `CancelBooking` in [`src/components/car-status-card.tsx`](../src/components/car-status-card.tsx)

### Approve a re-plan of the workshop's day · agent: Never

- **People:** The lead mechanic's click goes straight to the decision route, never through the model, and decideProposal calls check() for proposal.approve.
- **The agent:** No approval tool exists: request_approval is a browser tool that pauses the run until a person decides.
- **Code:** `decideProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `POST` in [`src/app/api/proposals/[id]/decision/route.ts`](../src/app/api/proposals/%5Bid%5D/decision/route.ts) · `useApprovalTool` in [`src/components/approval-card.tsx`](../src/components/approval-card.tsx)

### Reset the demo data to the starting day · agent: Never

- **People:** The reset route calls check() for demo.reset and logs refusals.
- **The agent:** No tool exists: the agent can't reset the demo.
- **Code:** `POST` in [`src/app/api/demo/reset/route.ts`](../src/app/api/demo/reset/route.ts)

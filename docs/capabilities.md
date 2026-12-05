# Who may do what

> The reference for the tech demo: every action in the workshop desk, and who can take it. It replaces the old Capabilities page and mirrors [`src/lib/capabilities.ts`](../src/lib/capabilities.ts), the one table the server's `check()` reads.

- **The agent never sees names, emails or plates.** It works with references like C-1042 and a car's make, model and year; names and plates stay on staff screens. It sees a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time: the server-side notifier agent gets it for one send, and the two chat agents never do.
- **The server enforces this table.** The table below is copied by hand from the file the server's `check()` reads, [`src/lib/capabilities.ts`](../src/lib/capabilities.ts). If the two differ, the file is what runs. [How each rule is enforced](#how-each-rule-is-enforced) shows how each rule holds.

## 20 capabilities

**Agent: 3 allowed · 7 needs approval · 10 never**

- **Own only:** only their own car, bookings or jobs.
- **Needs approval:** the agent only proposes; a person confirms before anything changes.

| Capability | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| See customer personal data (name, phone, email, plate) | Own only | No | Yes | **Never**: sees references such as C-1042 only (GDPR); the one exception is notify.whatsapp |
| Create or edit customer details | Own only | No | Yes | **Never** |
| See jobs and the workshop board | Own only | Own only | Yes | **Allowed**: customers as references only |
| Book a simple job from the service catalog | Own only | No | Yes | **Needs approval**: offers a price range and slots; the customer confirms |
| Book a diagnostic appointment with a mechanic | Own only | No | Yes | **Needs approval**: used for every complex or vague problem; the customer confirms |
| Move an appointment | Own only | No | Yes | **Needs approval**: the customer confirms the new time |
| Diagnose a complex or vague fault | No | Yes | Yes | **Never**: redirects to a mechanic instead of guessing |
| Suggest likely causes and checks to the mechanic | No | Yes | Yes | **Allowed**: staff only; the customer never sees the suggestions |
| Report a disruption (lift down, delay, absence) | No | Yes | Yes | **Never** |
| Mark a job as started, waiting for parts or done | No | Own only | Yes | **Needs approval**: the mechanic tells it in the chat and confirms on a card; the customer sees each step live |
| Send the customer an update on their car | No | Own only | Yes | **Needs approval**: in the mechanic's own words; they confirm the exact text on a card |
| Re-plan the workshop's jobs | No | No | Yes | **Needs approval**: the lead mechanic approves |
| Buy a part from a second-hand ad | No | Yes | Yes | **Never**: finds parts in our stock, new offers in parts shops and second-hand ads, and links to them; a person buys on the seller's site, and the app records a second-hand buy for the lead mechanic |
| Send a customer message | No | No | Yes | **Needs approval**: drafts with `{{customer_name}}`; sent when the change is approved |
| Send WhatsApp status updates | Own only | No | No | **Allowed**: only after the customer confirmed twice; gets the phone number for that one send; stops on opt-out |
| Change an estimate the customer accepted | No | No | Yes | **Never** |
| Cancel a booking | Own only | No | Yes | **Never**: only a person's click cancels; it can be undone for 15 minutes |
| Pay online for a car that is ready | Own only | No | No | **Never**: only the customer's own click pays; card details stay with the payment provider and never reach the agent |
| Approve a re-plan of the workshop's day | No | No | Yes | **Never** |
| Reset the demo data to the starting day | No | No | Yes | **Never** |

## The same 20 capabilities, with their tools

This is the table the judges asked every team to fill in. It has the same rows as the table above, and adds the tools that carry each capability.

**Tool types:**
- **Backend tool:** runs on the server (`defineTool` in `src/lib/agent.ts` and `src/lib/frontdesk.ts`) and returns references, never personal data.
- **Frontend tool:** runs in the browser (`useFrontendTool`) and changes what the person sees.
- **Human-in-the-loop card:** a `useHumanInTheLoop` card that waits for a person's click. The click calls the route that writes, with the person's own session.
- **Generative UI:** our own component draws a backend tool's result as a card (`useRenderTool`), so prices and statuses are never retyped by the model.
- **A2UI:** the agent composes a card from our component catalog (`render_a2ui`).
- **MCP:** a tool from an external MCP server, here Infobip's hosted WhatsApp server, wrapped in our guard.
- **None:** a button on a screen; the agent has no tool for it.

| Capability | Human only | Agent friendly | Restrictions | Tool type |
| --- | --- | --- | --- | --- |
| See customer personal data | **Yes** | No | The customer sees their own data; the lead mechanic sees everyone's; mechanics see none. Agent tools return C-1042 and make, model and year only (GDPR). | None |
| Create or edit customer details | **Yes** | No | The rule allows the customer (their own details) and the lead mechanic. The demo has no edit screen yet. | None |
| See jobs and the workshop board | No | **Yes**, read only | Customers see their own bookings, mechanics their own jobs, the lead mechanic everything. Customer tools only see the signed-in customer. | Backend: `get_day_plan`, `my_bookings`, `list_my_cars`. Generative UI: `car_status` (status card). Frontend: `show_on_board`, `set_agent_view`, `open_my_car` |
| Book a simple job from the service catalog | No | **Yes, with confirmation** | Only the 15 catalog jobs, each with a price range. The server re-checks the slot and the customer's other bookings. The customer's click books, and it can be undone for 15 minutes. | Backend: `get_service_catalog`, `find_slots`. Human-in-the-loop: `confirm_booking` |
| Book a diagnostic appointment with a mechanic | No | **Yes, with confirmation** | Used for every complex, vague or safety problem, at a fixed 250 RON. A safety problem gets fixed advice that the model doesn't write. | Backend: `redirect_to_mechanic`, `find_slots`. Human-in-the-loop: `confirm_booking` |
| Move an appointment | No | **Yes, with confirmation** | The customer's own bookings only. The server re-checks the new time. | Backend: `my_bookings`, `find_new_times`. Human-in-the-loop: `confirm_move` |
| Diagnose a complex or vague fault | **Yes** | No | Mechanics and the lead mechanic only. The agent names no cause and no price outside the catalog: 0 diagnoses in our 30-message eval. | None: the agent calls `redirect_to_mechanic` instead |
| Suggest likely causes and checks to the mechanic | No | **Yes**, staff only | Staff only; the customer never sees the suggestions. Built from the symptoms and the car's make, model and year. | Backend + generative UI: `job_brief`, `read_tester` |
| Report a disruption (lift down, delay, absence) | **Yes** | No | Mechanics and the lead mechanic report it, in the chat or with the mechanic panel's "Report a problem". The agent then plans around it (next rows). | None |
| Mark a job as started, waiting for parts or done | No | **Yes, with confirmation** | A mechanic's own jobs; the lead mechanic, any job. One step at a time. The customer sees each step on My car. | Human-in-the-loop: `confirm_job_update` (Confirm calls `PATCH /api/jobs/[id]/status`) |
| Send the customer an update on their car | No | **Yes, with confirmation** | The mechanic's own words, up to 200 characters. The server refuses phone numbers, emails and plates. | Human-in-the-loop: `confirm_job_update` (Confirm calls `POST /api/jobs/[id]/note`) |
| Re-plan the workshop's jobs | No | **Yes, with confirmation** | The lead mechanic approves. The server checks skills, shifts, lift kind, outages and overlaps, refuses a plan that isn't approved, and keeps an undo. | Backend: `plan_around_outage`, `propose_replan`, `propose_end_outage`, `apply_proposal`. Human-in-the-loop: `request_approval`. A2UI: options card for jobs that don't fit. Frontend: `show_on_board` |
| Buy a part from a second-hand ad | **Yes** | Finds it only | The agent searches our stock, new offers in parts shops (eMAG, PieseAuto) and second-hand ads (OLX, Publi24, Autovit) with only the part and the car's make, model and year, and links to them. A person buys on the seller's site; the app records it for the lead mechanic. | Backend + generative UI: `find_part` (parts card). Buying: None |
| Send a customer message | No | **Yes, with confirmation** | Drafts say `{{customer_name}}`, never a real name. They are sent only when the lead mechanic approves the change, and the server fills in the name. | Inside `propose_replan`. Human-in-the-loop: `request_approval` |
| Send WhatsApp status updates | No | **Yes** | Only the server-side notifier agent, only for a customer who confirmed twice, one message per update, with the workshop's facts only. It gets the phone number for that one send; a stop link in every update ends it at once. The chat agents never get these tools. | Backend: `get_whatsapp_recipient`. MCP: Infobip's `send_whatsapp_text_message`, behind a guard |
| Change an estimate the customer accepted | **Yes** | No | The lead mechanic only, with the customer. | Backend: `change_estimate` exists so the demo can show the server refusing it and logging the attempt |
| Cancel a booking | **Yes** | No | The customer's own bookings, before work starts. It can be undone for 15 minutes. The table also allows the lead mechanic, but staff have no cancel screen or route yet. | None: the Cancel button on My car and on the status card |
| Pay online for a car that is ready | **Yes** | No | The customer only, for their own car once it is ready. In the live version they pay on the payment provider's page, so card details never reach us; the demo moves no money. | None: the Pay online button on My car |
| Approve a re-plan of the workshop's day | **Yes** | No | The lead mechanic only. | The lead mechanic's answer on the `request_approval` card |
| Reset the demo data to the starting day | **Yes** | No | The lead mechanic only, from Account. | None |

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
- **The agent:** Allowed, without personal data: get_day_plan reads the day through agentDayPlan, which selects AGENT_JOB_COLUMNS only. The lead mechanic gets the whole day; a mechanic gets their own jobs in full and everyone else's only as busy slots (job id, time, lift, mechanic), the same “own only” as on the board and in My jobs. job_brief, read_tester and find_part refuse another mechanic's job and log the refusal, and the brief, parts and timeline routes answer 403 for it. One exception: when a mechanic reports a lift outage, plan_around_outage shows the jobs on that lift (reference, car and work, no personal data), because the re-plan needs them.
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

### Suggest likely causes and checks to the mechanic · agent: Allowed

- **People:** The brief route answers only to staff and calls check() for diagnosis.suggest_to_mechanic; a customer gets 401, so the suggestions never reach them.
- **The agent:** Only the workshop agent, built for staff sessions only, has job_brief and read_tester; the front desk has neither. The model gets the customer's description and the car's make, model and year, never personal data or a VIN. A description withheld for personal data gets no suggestions. Fault code meanings come from our own table, and the server drops any tester prediction that doesn't cite a reading really in the report. The agent's instructions forbid writing any of it into a customer message.
- **Code:** `GET` in [`src/app/api/jobs/[id]/brief/route.ts`](../src/app/api/jobs/%5Bid%5D/brief/route.ts) · `mechanicBrief` in [`src/lib/brief.ts`](../src/lib/brief.ts) · `readTester` in [`src/lib/tester.ts`](../src/lib/tester.ts) · `createWorkshopAgent` in [`src/lib/agent.ts`](../src/lib/agent.ts)

### Report a disruption (lift down, delay, absence) · agent: Never

- **People:** The workshop chat and Report a problem exist only for staff: the agent runtime builds the workshop agent for staff sessions only.
- **The agent:** It can't record a disruption by itself: a lift outage is written only by applyProposal, after the lead mechanic approves.
- **Code:** `CopilotRuntime` in [`src/app/api/copilotkit/[[...slug]]/route.ts`](../src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts) · `applyProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Mark a job as started, waiting for parts or done · agent: Needs approval

- **People:** setJobStatus calls check() for job.update_status with “own” set only when the job is the mechanic's; refusals are logged. The part a job waits for is at most 80 characters and is refused if it contains a phone number, email or plate. Each step appears in the customer's timeline, which the timeline route shows only to the booking's own customer, or to staff. The mechanic panel has Start, Done, Resume and Undo, and on a job in progress a Waiting for parts button that asks which part (optional).
- **The agent:** It has no tool that changes a job. When a mechanic gives it an update in the chat, it shows the `confirm_job_update` card; the mechanic's Confirm calls the same `PATCH` route as the buttons in My jobs, with the mechanic's own session, so `setJobStatus` applies every rule above.
- **Code:** `setJobStatus` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `PATCH` in [`src/app/api/jobs/[id]/status/route.ts`](../src/app/api/jobs/%5Bid%5D/status/route.ts) · `GET` in [`src/app/api/bookings/[id]/timeline/route.ts`](../src/app/api/bookings/%5Bid%5D/timeline/route.ts)

### Send the customer an update on their car · agent: Needs approval

- **People:** addJobNote calls check() for job.note with “own” set only when the job is the mechanic's, and logs refusals. An update is at most 200 characters, is refused if it contains a phone number, email or plate, and can't be added to a cancelled job. A mechanic sends one from the chat: the agent puts their words on the `confirm_job_update` card, and their Confirm calls this route.
- **The agent:** It can only put the mechanic's words on the `confirm_job_update` card; the mechanic sees the exact text and their Confirm calls the `POST` route below with their own session.
- **Code:** `addJobNote` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `POST` in [`src/app/api/jobs/[id]/note/route.ts`](../src/app/api/jobs/%5Bid%5D/note/route.ts)

### Re-plan the workshop's jobs · agent: Needs approval

- **People:** A mechanic can report the problem, but a re-plan reaches the board only after the lead mechanic approves it, through decideProposal. The approval card works only in the lead mechanic's own chat: the proposal route asks for proposal.approve, so a proposal that starts in a mechanic's chat can't be opened there, and there is no list of waiting proposals yet.
- **The agent:** createReplanProposal and applyProposal call check() for job.replan, the server validates every change, and applyProposal refuses any proposal that isn't approved in the database.
- **Code:** `createReplanProposal`, `applyProposal` and `decideProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Buy a part from a second-hand ad · agent: Never

- **People:** Nothing is bought inside the app. On the parts card, **Buy on OLX** (or Publi24, Autovit) opens the ad in a new tab, where the mechanic buys, and records that choice: the purchase route calls check() for part.order, accepts only https links to olx.ro, publi24.ro or autovit.ro, and writes one activity log row with the ad's title, price as listed, site, link and the staff member's name. The lead mechanic sees it under **Purchases** on the activity log. A second click on the same ad within 10 minutes writes nothing new; a customer's attempt is refused and logged.
- **The agent:** No tool exists: find_part only searches our stock, then new offers on eMAG and PieseAuto and second-hand ads on OLX, Publi24 and Autovit, and shows them as a card with links. Only a person's click records a purchase. The web search gets only the part and the car's make, model and year, and sellers' phone numbers and emails are removed from the results. The agent's instructions say it never buys or orders parts.
- **Code:** `recordPartPurchase` in [`src/lib/purchases.ts`](../src/lib/purchases.ts) · `POST` in [`src/app/api/parts/purchases/route.ts`](../src/app/api/parts/purchases/route.ts) · `BuyButton` in [`src/components/parts-card.tsx`](../src/components/parts-card.tsx) · `findPart` in [`src/lib/parts.ts`](../src/lib/parts.ts) · `stripContactDetails` in [`src/lib/ai.ts`](../src/lib/ai.ts)

### Send a customer message · agent: Needs approval

- **People:** Customer messages come from three places. The server queues the agent's approved drafts when a re-plan is applied, and a correction when one is undone. It queues a fixed message when a job is started, waits for a part or is marked done. And a mechanic can type one for their own job with **Update the customer** (the job.note row above): up to 200 characters, refused if it has a phone number, email or plate.
- **The agent:** It only drafts, with `{{customer_name}}`: drafts with phone numbers, emails or plates are refused, and applyProposal queues them only after approval, filling in the name on the server.
- **Code:** `containsPersonalData` and `applyProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Send WhatsApp status updates · agent: Allowed

- **People:** Only the customer turns them on, for themselves, and it takes two steps: an unticked box at sign-up (or **Turn on** in Account), then a tap on the link in the first WhatsApp message and **Confirm**. **Turn off** in Account or the stop link in any message ends them at once. Staff have no switch for a customer's updates.
- **The agent:** Allowed only for the notifier, a server-side agent with no chat. get_whatsapp_recipient reads consent again and returns the number only to a confirmed customer; the guard around Infobip's send tool checks the number, reads consent once more, sends one message per update, and replaces a text with personal data, links or numbers with the workshop's own text. Seeded demo customers are never sent to, and with no `WHATSAPP_TEST_TO` nobody is. The chat agents never get these tools or a phone number.
- **Code:** `notifierTools` in [`src/lib/notifier.ts`](../src/lib/notifier.ts) · `deliverOne`, `guardedSend` and `deliverable` in [`src/lib/whatsapp.ts`](../src/lib/whatsapp.ts) · `runNotifier` in [`src/lib/ai.ts`](../src/lib/ai.ts)

### Change an estimate the customer accepted · agent: Never

- **People:** Not built yet for people: the app has no estimate editor.
- **The agent:** changeEstimate calls check() for estimate.change_accepted, refuses and logs the attempt; you can see it under Refused on the activity log.
- **Code:** `changeEstimate` in [`src/lib/workshop.ts`](../src/lib/workshop.ts)

### Cancel a booking · agent: Never

- **People:** A customer cancels their own booking with their own click, on My car or on the status card in the Assistant, after a confirm step. The cancel route takes ownership from the signed session, calls check() for job.cancel and refuses a job that has started or is in the past. The answer carries a signed undo token: **Undo** puts the booking back for 15 minutes, if its time is still free. Staff have no cancel screen yet.
- **The agent:** No tool exists: neither agent has a cancel tool.
- **Code:** `POST` in [`src/app/api/bookings/[id]/cancel/route.ts`](../src/app/api/bookings/%5Bid%5D/cancel/route.ts) · `POST` in [`src/app/api/bookings/[id]/undo/route.ts`](../src/app/api/bookings/%5Bid%5D/undo/route.ts) · `createUndoToken` in [`src/lib/undo-token.ts`](../src/lib/undo-token.ts) · `CancelBooking` in [`src/components/car-status-card.tsx`](../src/components/car-status-card.tsx)

### Pay online for a car that is ready · agent: Never

- **People:** A customer pays for their own car with their own click, once it is ready: the pay route takes ownership from the signed session, calls check() for job.pay and refuses a car that isn't ready or is already paid. A demo: no money moves and the app has no card fields; the payment is one `pay_online` row in the activity log. In the live version the route would send the customer to the payment provider's own page, so card details never reach the workshop, its database or its agents.
- **The agent:** No tool exists: the front desk's instructions say it never takes payments or asks for card details, and only points to the Pay online button.
- **Code:** `POST` in [`src/app/api/bookings/[id]/pay/route.ts`](../src/app/api/bookings/%5Bid%5D/pay/route.ts) · [`src/components/pay-online.tsx`](../src/components/pay-online.tsx)

### Approve a re-plan of the workshop's day · agent: Never

- **People:** The lead mechanic's click goes straight to the decision route, never through the model, and decideProposal calls check() for proposal.approve.
- **The agent:** No approval tool exists: request_approval is a browser tool that pauses the run until a person decides.
- **Code:** `decideProposal` in [`src/lib/workshop.ts`](../src/lib/workshop.ts) · `POST` in [`src/app/api/proposals/[id]/decision/route.ts`](../src/app/api/proposals/%5Bid%5D/decision/route.ts) · `useApprovalTool` in [`src/components/approval-card.tsx`](../src/components/approval-card.tsx)

### Reset the demo data to the starting day · agent: Never

- **People:** The reset route calls check() for demo.reset and logs refusals.
- **The agent:** No tool exists: the agent can't reset the demo.
- **Code:** `POST` in [`src/app/api/demo/reset/route.ts`](../src/app/api/demo/reset/route.ts)

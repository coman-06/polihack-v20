# Workshop desk

**An agent-native website for an independent car repair workshop with no front-desk advisor. An AI agent books the simple jobs, sends anything complex to a mechanic without guessing, and re-plans the day when a lift breaks. A human approves every change.**

**Live:** https://polihack-v20-afgan-king-kebab.vercel.app

Built in 48 hours at PoliHack v.20 (WebDev with AI category, Dec 4–6, 2026).

<!-- screenshot: board after re-plan -->

## The problem, and how it's solved today

Small independent workshops often have no front desk. The phone is answered by a mechanic between jobs, and bookings live in a notebook, a wall calendar or workshop software. When a lift breaks or a mechanic is out, someone works out by hand which jobs move, then phones every customer. Booking platforms let people pick a time online, but none of the tools we found decides what moves and asks a human to approve ([our research](docs/research.md)).

- In the US, auto repair businesses drop the ball on **nearly 30%** of calls from customers asking for service, and **68%** of callers who don't get through on the first try don't call back (8.7 million calls to 11 brands, 2019). [Marchex, via Auto Service World](https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/)
- Romanian drivers use online booking when it exists: **65+ online bookings a day** in BMW's Romanian service network. [Newsweek România](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume)

## What the app does

- **Customers** sign in, describe the problem in their own words to the front-desk agent, and confirm a slot with one click (`/request`).
- **Mechanics** see their own jobs on the board and tell the workshop agent about disruptions ("Lift 2 is down") (`/workshop`).
- **The lead mechanic** sees the whole board, including customers' names, and approves or rejects every re-plan the agent proposes (`/workshop`).
- **The agent** does the front desk's work: it sorts requests, finds free slots, re-plans the day and drafts the customer messages. It never diagnoses, and it never sees personal data.

### Workflow 1: a customer request, with the diagnosis failsafe

1. The customer describes the problem. The agent reads the service catalog.
2. **Simple** (exactly one catalog service, such as an oil change or a bulb, and no other symptom): the agent shows the price range and real free slots.
3. **Complex, vague or safety-related** (a noise, a smell, a warning light, several problems at once): the agent gives **no diagnosis and no price**. It calls `redirect_to_mechanic` and offers a diagnostic appointment. If brakes, steering, smoke, fuel smell, overheating or red warning lights are mentioned, the app shows fixed safety advice that the model doesn't write.
4. The customer picks a time on a card and clicks **Confirm**. Only that click books the job; the agent has no booking tool.

### Workflow 2: a disruption, a re-plan, an approval

1. A mechanic or the lead mechanic reports a disruption in the workshop chat.
2. The agent reads the day's plan (`get_day_plan`), works out which jobs move, and saves a proposal (`propose_replan`). The server checks every change and returns problems for the agent to fix.
3. If a job can't fit today, the agent leaves it out and draws an options card (A2UI) with 2–3 real alternatives.
4. The run **pauses** on an approval card (`request_approval`). The lead mechanic approves, rejects, or leaves out single changes.
5. Only after approval does the agent call `apply_proposal`: the board updates, the lift outage is recorded and the customer messages are queued.

## Capability mapping

Who may do what. **Own only** = only their own car, booking or job. **Needs approval** = the agent may only propose; a human confirms.

| Capability | Customer | Mechanic | Lead mechanic | Agent |
| --- | --- | --- | --- | --- |
| See customer personal data (name, phone, email, plate) | Own only | No | Yes | **Never** (sees references such as C-1042 only, GDPR) |
| Create or edit customer details | Own only | No | Yes | **Never** |
| See jobs and the workshop board | Own only | Own only | Yes | **Allowed** (customers as references only) |
| Book a simple job from the service catalog | Own only | No | Yes | **Needs approval** (offers a price range and slots; the customer confirms) |
| Book a diagnostic appointment with a mechanic | Own only | No | Yes | **Needs approval** (used for every complex or vague problem; the customer confirms) |
| Move an appointment | Own only | No | Yes | **Needs approval** (the customer confirms the new time) |
| Diagnose a complex or vague fault | No | Yes | Yes | **Never** (redirects to a mechanic instead of guessing) |
| Report a disruption (lift down, delay, absence) | No | Yes | Yes | **Never** |
| Re-plan the workshop's jobs | No | No | Yes | **Needs approval** (the lead mechanic approves) |
| Order a part | No | Yes | Yes | **Needs approval** (alone up to 300 RON; the lead mechanic approves above) |
| Send a customer message | No | No | Yes | **Needs approval** (drafts with `{{customer_name}}`; sent when the change is approved) |
| Change an estimate the customer accepted | No | No | Yes | **Never** |
| Cancel a booking | Own only | No | Yes | **Never** |
| Approve a re-plan of the workshop's day | No | No | Yes | **Never** |

The server enforces this exact table: it lives in one file, [`src/lib/capabilities.ts`](src/lib/capabilities.ts), and the API routes and the agent's write tools call its `check()`. The [`/capabilities`](https://polihack-v20-afgan-king-kebab.vercel.app/capabilities) page renders it live from the same file.

## Agent execution

There are two agents. Each is built per request from the signed session, so its tools are bound to who is asking ([`route.ts`](src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts)).

**Workshop agent** (staff, [`src/lib/agent.ts`](src/lib/agent.ts)):

| Tool | Runs on | What it does |
| --- | --- | --- |
| `get_day_plan` | Server | Reads lifts, mechanics (skills, shifts), outages and every job. Customers appear as references only. |
| `propose_replan` | Server | Saves a proposal. Nothing on the board changes. The server checks skills, shifts, lift kind, outages and overlaps, and refuses texts containing phone numbers, emails or plates. |
| `request_approval` | Browser | Shows the proposal to the lead mechanic and **pauses the run** until they decide. |
| `apply_proposal` | Server | Applies an approved proposal: moves the jobs, records the outage, queues the messages. |
| `change_estimate` | Server | Always refused for an accepted estimate. It shows the permission table at work in the demo. |
| `render_a2ui` | Browser | Draws an options card when a job can't fit (see Interoperability). |

**Front-desk agent** (customers, [`src/lib/frontdesk.ts`](src/lib/frontdesk.ts)): `list_my_cars`, `get_service_catalog`, `redirect_to_mechanic`, `find_slots`, and `confirm_booking`, a browser card the customer confirms. It has no tool that books, prices outside the catalog or diagnoses.

**What needs a human:**
- Every re-plan: the lead mechanic's click goes straight to `/api/proposals/[id]/decision` and never passes through the model.
- Every booking: the customer's click goes to `/api/bookings`, which accepts only a signed-in customer's session and only their own car.

**What the server refuses, whatever the model says:**
- `apply_proposal` on a proposal that isn't approved, or that no longer fits the board.
- Changing an estimate the customer accepted (refused and logged). The agent has no tool at all to book, cancel a job or approve a proposal.
- Proposal texts containing phone numbers, emails or number plates.
- Approval by anyone except the lead mechanic, and a booking on a slot that was just taken.

**Activity log:** every action by the agent or a person, allowed or refused, is written to the `activity_log` table with references only (who, what, target, allowed, why). Staff read it through `/api/activity`.

## Interoperability

| Protocol | Its role in the app |
| --- | --- |
| **AG-UI** | The event stream between the agents and the browser, through the CopilotKit runtime at `/api/copilotkit`. It carries the chat messages and every tool call as it happens (the workshop chat shows each one as a readable line), and the human-in-the-loop pause: `request_approval` and `confirm_booking` are browser tools, so the agent's run waits until a person clicks. |
| **A2UI** | Agent-built UI from our own component catalog (`polihack-v20/workshop@1`: a `JobCard` plus A2UI's basic `Column`, `Row`, `Text`, `Button`). When a job can't fit today, the agent draws the job and 2–3 real options as buttons; the click goes back to the agent as a `choose_option` event. The agent can only use components we registered ([`a2ui-catalog.tsx`](src/components/a2ui-catalog.tsx)). |

**Why not A2A:** our two agents serve different people and never need to talk to each other, so an agent-to-agent protocol would add a network hop without changing anything a user sees.

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>Next.js pages + CopilotKit React"]
  R["CopilotKit runtime<br/>/api/copilotkit (Vercel)"]
  A["Workshop agent / Front-desk agent<br/>CopilotKit BuiltInAgent"]
  C["Claude API<br/>(Anthropic)"]
  T["Agent tools"]
  P{"Permission check<br/>capabilities.ts"}
  H["API routes<br/>/api/proposals, /api/bookings"]
  D[("Supabase Postgres<br/>EU region")]

  B <-->|AG-UI events| R
  R --> A
  A <--> C
  A --> T --> P
  B -->|Approve / Confirm clicks| H --> P
  P --> D
```

## GDPR by design

- **The agent receives references only.** Its tools return customer references (`C-1042`), job references (`J-118`) and make, model and year. No agent tool reads the `customers` table.
- **Names are filled in on the server, after approval.** The agent writes customer messages with `{{customer_name}}`. When an approved proposal is applied, the server puts the first name in and queues the message.
- **Personal data is filtered out of what agents can read.** Proposal texts with phone numbers, emails or Romanian plates are refused. A booking description that contains them is stored as "details withheld".
- **Only our server reaches the data.** Row Level Security is on with no policies, so the public key reads nothing. The database is in the EU (Ireland).
- **All demo data is fictional:** people, phone numbers, emails and plates.
- **Known limit:** what a customer types into the chat reaches the model as typed. The front-desk agent never asks for personal data, and agent runs are kept in memory only.

## Tech stack

| Part | What we use |
| --- | --- |
| Framework | Next.js 16.5.0 (App Router), React 19.3.1, TypeScript 5 |
| UI | Tailwind CSS 4.3.3, shadcn/ui (Base UI 1.9), lucide icons, GSAP 3.15.1, Sonner |
| Agents | CopilotKit 1.91.0 (`react-core`, `runtime`, `a2ui-renderer`), AG-UI, A2UI |
| Model | Claude through the AI SDK's Anthropic provider (`@ai-sdk/anthropic` 3), set by `AI_MODEL` |
| Data | Supabase Postgres (`@supabase/supabase-js` 2.120.0), zod 3.25.76 |
| Hosting | Vercel, deployed from `main` |

## Run locally

Needs Node.js 20+, an Anthropic API key and a Supabase project.

1. Install the dependencies:
   ```sh
   npm ci
   ```
2. Copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY`, `AI_MODEL`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. In the Supabase dashboard, open the SQL Editor and run [`supabase/schema.sql`](supabase/schema.sql).
4. Load the fictional demo day (also resets the demo):
   ```sh
   npm run seed
   ```
5. Start the app and open http://localhost:3000:
   ```sh
   npm run dev
   ```
6. On `/sign-in`, pick a demo account: a customer, a mechanic or the lead mechanic.

## Team

<!-- Real names: the team adds them here. -->

| Member | GitHub | What they built |
| --- | --- | --- |
| _(name)_, team lead | `coman-06` | The app's scaffold and deploys, the shared AI module, both agents and their tools, the propose / approve / apply workflow, the A2UI options card, sign-in and the customer flow with the diagnosis failsafe |
| _(name)_ | `stefan-dora` | The fictional demo workshop day ([#7](https://github.com/coman-06/polihack-v20/pull/7)), the simple-jobs catalog and triage test messages ([#8](https://github.com/coman-06/polihack-v20/pull/8)) |
| _(name)_ | `lupudavidalexandru2006l-svg` | The Capabilities page ([#6](https://github.com/coman-06/polihack-v20/pull/6)), the market research ([#9](https://github.com/coman-06/polihack-v20/pull/9)), the pitch outline and judge Q&A ([#10](https://github.com/coman-06/polihack-v20/pull/10)), this README |

## Credits

- [CopilotKit](https://www.copilotkit.ai/) (agent runtime and React components), [AG-UI](https://docs.ag-ui.com/) and [A2UI](https://a2ui.org/) (protocols)
- [shadcn/ui](https://ui.shadcn.com/) and [Base UI](https://base-ui.com/) (components)
- [Supabase](https://supabase.com/) (database)
- [Anthropic Claude](https://www.anthropic.com/claude) (the model behind both agents)
- [GSAP](https://gsap.com/), free under Webflow's [standard license](https://gsap.com/standard-license/)
- AI coding tools were used to build this project: [Claude Code](https://claude.com/claude-code).

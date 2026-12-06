# Workshop desk

**A car repair workshop's front desk, run by an AI agent: it books simple jobs, sends anything complex to a mechanic without guessing, and re-plans the day when a lift breaks. A person approves every change.** PoliHack v.20, WebDev with AI, Dec 4–6, 2026.

**The problem.** US repair businesses drop **nearly 30%** of calls asking for service [Marchex, via Auto Service World]. Romania's **20,848** repair businesses have three people each on average: nobody's job is the front desk [Eurostat 2024; `market.md` §1].

**What it does**
- **Customers** describe the problem in their own words on the Assistant tab. A price-list job gets a price range and real slots (pick a time, then Confirm); anything complex gets **no diagnosis and no price**, and a mechanic's appointment.
- **The agent** sorts requests, finds slots, turns a broken lift into a re-plan that passes the server's rules, and drafts the customer messages.
- **The lead mechanic** approves every re-plan; only then does the board move and customers see their new time. A wrong change can be undone with one click, and customers get a correction.

**Why agent-native:** the agent does the work (reads the day, proposes, pauses for approval, applies, messages); without it the workshop has no front desk [`README.md`, Purpose].

**Why us, not an AI receptionist.** AI phone receptionists (AutoLeap AIR, Allo) take the call and pass the rest to the shop's staff. We are the front desk for a workshop with no staff to pass it to: the diagnosis rule is built in and measured (0 diagnoses in 30 messages), the agent re-plans the day with the lead mechanic's approval (no product we found does this), and our records reach the chat agents without customers' names or numbers (only the WhatsApp notifier gets a number, after two consents) [`research.md` §2–3; `market.md` §4].

| Mandatory item | What we built | Where to see it |
| --- | --- | --- |
| Purpose | Today: phone and notebook. Here: the agent's front desk | `/` · README → Purpose |
| Capability mapping | 20 capabilities, one file the server enforces; the agent: 10 never, 7 need approval, 3 allowed | [`docs/capabilities.md`](capabilities.md) → How each rule is enforced |
| Agent execution | Re-plan → approval → board moves → customer messaged, all logged | `/workshop` chat · `/activity` |
| Interoperability | **AG-UI**: tool calls and the approval pause. **A2UI**: the options card. **MCP**: WhatsApp updates through Infobip's server | [`docs/how-it-works.md`](how-it-works.md) §3 · README → Architecture |
| GDPR | The agent gets references (C-1042) and the car, never names, emails or plates. It sees a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time | **Agent's view** on `/workshop` · [`docs/how-it-works.md`](how-it-works.md) §7 |

**Validation.** Anonymous survey, 79 drivers: of those who had phoned a workshop, **49%** didn't get through first time; **77%** want to book online; **57%** want WhatsApp updates [`validation.md` §2.3]. 30 labelled messages through the live front desk (Claude Haiku 5.5): **28/30** routed right, 4/4 safety cases and 4/4 traps to a mechanic, **0 diagnoses**. Honest miss: our release rule asked for 9/10 simple jobs, we got **8/10**; both times the agent asked which car [`triage-eval.md`; `validation.md` §4].

**Market.** About **3,170** independent workshops with a team in Romanian cities, about 19M RON a year; we start with about 240 in Cluj [`market.md` §2]. **499 RON a month**, or **699** with WhatsApp updates, AI about 2% of the price; WhatsApp because the trade runs on WhatsApp and the phone [`market.md` §3; `research.md`].

**Try it:** run it locally ([Run locally](../README.md#run-locally)), then one-click accounts on `/sign-in`.
1. **Demo customer · Dorin**: send `mi s-a ars becul de la stop` (price and slots); reload, then `the car shakes and smells burnt when braking` (no diagnosis).
2. **Lead mechanic · Ioana M.**: `/workshop`, then click **Agent's view**.
3. `/activity` → **Refused**, and [`docs/capabilities.md`](capabilities.md) on GitHub.

**Team:** _(name)_, team lead (`coman-06`) · _(name)_ (`stefan-dora`) · _(name)_ (`lupudavidalexandru2006l-svg`) [`README.md`, Team] · github.com/coman-06/polihack-v20

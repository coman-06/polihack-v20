# Workshop desk

**An agent-native website for a car repair workshop with no front desk: an AI agent does the front desk's work, and a person approves every change.** PoliHack v.20, WebDev with AI, Dec 4–6, 2026.

**The problem.** In the US, repair businesses drop **nearly 30%** of calls asking for service, and 68% of those callers don't call back [Marchex, via Auto Service World]. Romania has **20,848** repair businesses with three people each on average: nobody's job is the front desk [Eurostat 2024; `market.md` §1].

**What it does**
- **Customers** describe the problem in their own words. A job from the price list gets a price range and real free slots; they pick a time and click Confirm. Anything complex goes to a mechanic: **no diagnosis, no price**.
- **The agent** sorts requests, finds slots and, when a lift breaks, proposes a re-plan that passes the server's rules, then drafts the customer messages.
- **The lead mechanic** approves or rejects every re-plan; only then does the board move and the customers get their new time.

**Why agent-native:** the agent does the work (reads the day, proposes, pauses for approval, applies, messages), so without it the workshop has no front desk again [`README.md`, Purpose].

**The mandatory items, and where to see them** (live site, or the README section)

| Item | What we built | Where to see it |
| --- | --- | --- |
| Purpose | The problem, today's way (phone, notebook) and the agent's way | `/` · README → Purpose |
| Capability mapping | 16 capabilities; the agent: 9 never, 6 need a person's approval, 1 allowed. One file the server enforces | `/capabilities` → How each rule is enforced |
| Agent execution | Re-plan → approval card → board moves → customer messaged; every action logged | `/workshop` chat · `/activity` → Refused |
| Interoperability | **AG-UI** streams every tool call and the approval pause; **A2UI** draws the options card | `/how-it-works` §3 · README → Architecture |
| GDPR | The agent gets references (C-1042) and the car, never names, phones, emails or plates | Agent's view on `/workshop` · `/how-it-works` §7 |

**Validation.** 30 labelled messages through the live front desk on Claude Haiku 5.5: **28/30** routed right, 4/4 safety cases and 4/4 traps sent to a mechanic, **0 diagnoses**, 0 dangerous misses. Our release rule asked for 9/10 simple jobs and we got **8/10**: in both misses the customer named a car not on their account, and the agent asked which car [`triage-eval.md`; `validation.md` §4].

**Market.** About **3,170** independent workshops with a team in Romanian cities, about 19 million RON a year, starting with about 240 in Cluj [`market.md` §2]. **499 RON a month** (249 to 899 by size); the AI costs about 2% of it [`market.md` §3].

**Try it in 2 minutes:** https://polihack-v20-afgan-king-kebab.vercel.app (one-click demo accounts on `/sign-in`)
1. **Demo customer · Dorin** → send `mi s-a ars becul de la stop`: price range and slots. Reload, send `the car shakes and smells burnt when braking`: no diagnosis, a mechanic's appointment.
2. **Lead mechanic · Ioana M.** → `/workshop`: the day's board; click **Agent's view** to see what the agent receives.
3. `/capabilities` (who may do what, and the code that enforces it) and `/activity` → **Refused**.

**Team:** _(name)_, team lead (`coman-06`) · _(name)_ (`stefan-dora`) · _(name)_ (`lupudavidalexandru2006l-svg`) [`README.md`, Team]. Code: https://github.com/coman-06/polihack-v20

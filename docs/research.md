# Research: how it's done today, and the market

Issue #4. Researched on Fri Dec 4, 2026. Every fact below links to a page that was opened on that day. Prices are from each vendor's own pricing page. Where a number is a vendor's marketing claim, it says so. Where no solid number exists, this file says so instead of guessing.

## 1. How it's done today

### How a customer books a repair

**Conventional path (our description, not a measured study):** the driver phones the workshop, or walks in, or messages it on WhatsApp or Facebook. Someone at the workshop, often a mechanic with dirty hands since small shops have no front desk, picks up between jobs. They ask about the symptom, guess at a time, write it in a notebook, a wall calendar, a spreadsheet or the workshop software, and call back when the car is ready.

What the sources show:
- **Calls get lost.** Marchex analysed more than 8.7 million calls to 11 US auto service brands: repair businesses "drop the ball" on nearly 30% of calls from potential customers asking for service. The call goes unanswered, no appointment is offered, or the person answering doesn't understand what the customer needs. 68% of callers who don't reach the business on the first try don't call back. ([Marchex Institute, via Auto Service World, Nov 2019](https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/))
- **Another Marchex release says the same.** Across large multi-location automotive service operators that use Marchex, missed or failed call rates exceeded 20%, and even the best-performing locations averaged nearly 10% missed calls. The page gives no date and doesn't name a country. ([Marchex press release, undated](https://www.marchex.com/up-to-21-percent-of-automotive-service-customer-calls-go-unanswered-creating-significant-revenue-leakage/))
- **In Romania the trade runs on WhatsApp and the phone.** The used-parts sites that workshops buy from send their offers back "pe WhatsApp sau telefonic" ([dez.ro](https://www.dez.ro/)) or check part compatibility on WhatsApp ([dezmembrareonline.ro](https://dezmembrareonline.ro/)).
- **Romanian drivers use digital booking when it exists.** In BMW Group Romania's service network, more than 65 bookings a day are made online. The share of digital interactions for booking and handing over the car doubled in a year and is 50% above the regional average (BMW's own figures, in [Newsweek România, Feb 2025](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume)). That is a premium dealer network, not an independent workshop.

**Gap:** I found no published survey of how customers of *independent* Romanian workshops book (phone vs WhatsApp vs walk-in), so we ran our own with 79 drivers ([`validation.md`](validation.md) §2.3). There is also no official count of independent workshops. The press quotes RAR and trade associations with figures that conflict and are years old, so this file doesn't repeat them.

### How an independent workshop plans the day

Conventional path (our description): the owner or lead mechanic keeps the day's plan in their head, on a whiteboard, in a notebook or in the workshop software's calendar. Jobs are matched to lifts and mechanics by hand.

What the tools offer:
- **Romanian ERP:** WinMENTOR's Auto Service module is built around the service order ("fișa de comandă"): labour charges, parts consumption, invoicing, supplier orders, and the vehicle's repair history. Its product page does not mention online booking or scheduling. ([WinMENTOR Auto Service](https://portal.winmentor.ro/wme/en/products/car-service-station/))
- **Booking platforms:** Anolla sells online booking 24/7 with a calendar of mechanics, bays and equipment, and says this reduces phone calls and manual calendar work (vendor claim). ([Anolla, RO page](https://anolla.com/ro/software-pentru-reparatii-auto)) Odoo Appointments is a generic booking app with calendar sync and reminders, not specific to car repair. ([Odoo Appointments](https://www.odoo.com/ro_RO/app/appointments))
- **US workshop software:** Tekmetric's top plans add a "Technician Board" and a "Real-Time Shop Dashboard". ([Tekmetric pricing](https://www.tekmetric.com/pricing))

### How a workshop handles a disruption

When a lift breaks, a mechanic is out sick or a part arrives late, the person in charge works out by hand which jobs move, then phones each affected customer. **No product I found re-plans the affected jobs on its own and asks a human to approve** (see section 2). The tools above let a person move jobs on a calendar or board; deciding what moves, and telling customers, is still manual.

## 2. Market check

### US workshop software

| Product | Entry price (own site) | AI front desk |
| --- | --- | --- |
| [Tekmetric](https://www.tekmetric.com/pricing) | Start: $179/month billed annually, $199 month to month. Unlimited users. | Not on the pricing page. |
| [Shopmonkey](https://www.shopmonkey.io/pricing) | Basic: $215/month billed annually, $239 month to month, 3 user licences. | "AI Smart Replies" in the Message Center, on web and mobile ([Shopmonkey release notes, July 2026](https://support.shopmonkey.io/hc/en-us/articles/51641158860180-Mobile-Updates-July-2026)). These suggest replies; they don't book or re-plan. |
| [AutoLeap](https://autoleap.com/pricing/) | Essentials: $179/month billed annually, $199 month to month. | [AutoLeap AIR](https://autoleap.com/air/), an AI phone receptionist that answers calls 24/7, books into AutoLeap's calendar during the call (for AutoLeap users) and forwards callers who need a person to the team. |

The issue's starting figures check out: Shopmonkey from $215/month and AutoLeap from $179/month (both on annual billing). Tekmetric also starts at $179/month.

### "AI service advisors"

- **Podium**, "Jerry": an AI employee for **car dealerships** that, in Podium's words, answers every sales and service lead 24/7 and books test drives and service appointments. Podium says 6,000+ dealerships trust it. ([Podium Automotive](https://automotive.podium.com/))
- **Carly**: a general-purpose AI assistant (formerly CalBot), not an auto product. Through a Shopmonkey API key it books and moves appointments, creates repair orders after a call, follows up on declined work and answers "is my car ready?". Its own example sends the customer's full name to the AI ("Dana Lee's 2019 Civic"). ([Carly × Shopmonkey](https://www.usecarly.com/integrations/shopmonkey/), [Carly home](https://www.usecarly.com/))
- **Allo**: an AI phone receptionist for repair shops at $32 a seat per month billed yearly ($45 month to month). In the example setup on its page (a fictional shop), it quotes only fixed-price services, answers anything else with "we'll put it on the lift first", **books a drop-off for any problem** (noting make, model, year and the symptom), and transfers car-status and estimate calls to the service advisor. Its "Never" rule: **"Never diagnose a problem or price a repair over the phone."** ([Allo for auto repair](https://www.withallo.com/ai-receptionist/auto-repair-shops)) Checked again on Dec 5: the page presents this as an example each shop writes in its own words, not a fixed product rule; booking goes into the shop's calendar (Google Calendar, Outlook, Cal.com, Calendly) with no web booking or customer page; it keeps a recording, transcript and summary of each call; no languages are listed.
- **AutoLeap AIR** (above).

### Romania

- **WinMENTOR Auto Service**: ERP module for service orders and invoicing (above). No online booking or AI on the product page.
- **Anolla**: online booking for workshops, with a Romanian site and an "AI contextual assistant" that answers routine support questions (vendor claim). ([Anolla](https://anolla.com/ro/software-pentru-reparatii-auto))
- **Odoo**: generic Appointments app (above). Odoo also has a Repairs app, but its page returned 404 when I checked, so I haven't verified it.
- **The Romanian app in the Newsweek article** is BMW's **"Digital Service Only"**, built in Romania with the dealer BMW Auto Cobălcescu (Bucharest, opened early 2025, €500,000+ investment). Customers book online, drop off and collect keys from an automatic safe at any hour, get video explanations from the mechanic ("Smart Video Communication"), pick the work they want from a digital estimate and pay through a link. BMW is rolling it out to its service units in Central and Eastern Europe. The article says complex engine or bodywork repairs still need direct contact with the customer. **It is for one brand's dealers, not independent workshops, and it has no AI agent.** ([Newsweek România](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume))
- **Unverified leads:** search results mention Autopia, a Romanian driver app plus web app for partner garages (Forbes România). I couldn't open the source, so treat it as unconfirmed.

### Parts

| Site | What it is | API or workshop programme? |
| --- | --- | --- |
| [PartsTech](https://partstech.com/api-agreement-terms/) | US, new parts catalog and ordering | **Yes:** the "PartsTech API" for developers under a signed order form, used by shop management software. |
| [Ovoko](https://about.ovoko.com/) | Used-parts marketplace that calls itself Europe's largest: 47M listings, 7,500+ sellers, 25+ markets (Ovoko's own figures) | **Seller side only:** [scrapyards integrate their inventory by API](https://join.ovoko.com/). Ovoko's timeline lists "Launched Ovoko Pro for B2B customers" (2026), but I found no public details on a buyer API. |
| [pieseauto.ro](https://www.pieseauto.ro/) | New and used parts, 25M+ listings; customers can request offers | None found on the site. It has a "Service-uri & Manoperă" directory. |
| [piese.ro](https://piese.ro/) | Online parts market, 500+ shops and scrapyards | None found. |
| [dez.ro](https://www.dez.ro/) | Request a part; scrapyards reply by WhatsApp or phone | None found. |
| [dezmembrareonline.ro](https://dezmembrareonline.ro/) | Used parts shop, compatibility check on WhatsApp | None found. |
| [bursadepiese.ro](https://bursadepiese.ro/) | Used parts, search by VIN or OE code, 366,884 parts listed when checked | None found. |

**For the later parts feature:** no Romanian used-parts site offers a public API for workshops. The realistic routes are a partner agreement (Ovoko Pro looks like the first to ask) or a manual "request offers" flow. Scraping would likely break the sites' terms; I haven't checked the terms.

### OLX, Publi24 and Autovit (checked Sat Dec 5, #164)

Why the parts finder searches the web instead of connecting an OLX MCP server:
- **OLX:** the only official API (Partner API v2) manages your own account: your adverts, buyer messages and invoices. It can't search other people's adverts.
- **Community OLX MCP servers:** they either call OLX's internal search API, which olx.ro's `robots.txt` disallows (`Disallow: /api/`, rechecked Dec 5), or scrape the pages. Most run only as a local process next to Claude Desktop, not on a server.
- **Publi24:** no MCP server for parts (the one we found covers rentals only). **Autovit:** none.
- **So:** after our stock, `findPart` searches the web index limited to olx.ro, publi24.ro and autovit.ro and links to the ad, keeping only the title, price and link [`src/lib/parts.ts`]. A person buys on the seller's site; **Buy on OLX** records it for the lead mechanic [`src/lib/purchases.ts`].

### Does anyone re-plan the day after a disruption, or refuse to diagnose?

- **Re-plan after a disruption, with human approval: none found.** No product page I opened, and nothing in search results, describes proposing a new plan when a lift, mechanic or part falls through and having a person approve it. The AI products answer the phone and book appointments; workshop software lets a person move jobs by hand.
- **Refuse to diagnose and book the car in: yes, as a prompt rule.** Allo's example setup says "Never diagnose a problem or price a repair over the phone" and books a drop-off for any problem. That is close to our diagnostic appointment, so we should **not** pitch "the AI refuses to diagnose and books an inspection" as new. What we add: the rule is built in for every workshop rather than written by each shop (the agent has no diagnosis tool and no tool that prices anything outside the catalog; what it writes in its own words is held by its prompt and measured by the eval), it works with **no service advisor** behind it, and it's one part of a front desk that also re-plans the day with the lead mechanic's approval.

## 3. Where we fit

US workshop software is a system of record that a person drives; AI receptionists (AutoLeap AIR, Allo, Podium, Carly) bolt onto it and answer the phone. Romanian options are an ERP for invoicing (WinMENTOR), a booking calendar (Anolla, Odoo), or a premium dealer's own app (BMW). None of them does the front desk's whole job for an independent workshop that has no front desk. Ours does: it books simple catalog jobs, sends anything uncertain to a diagnostic appointment instead of guessing, and when the day falls apart it proposes the new plan, gets the lead mechanic's approval and tells the customers. It does this under a permission table the server enforces, and without sending customers' personal data to the model.

**Slide table** ("not stated" = the vendor's own pages don't say):

| | Online booking 24/7 | Won't diagnose, books a diagnostic | Re-plans the day, human approves | Personal data kept from the AI | Built for Romania |
| --- | --- | --- | --- | --- | --- |
| Phone, WhatsApp, notebook | No | Depends on who answers | By hand | n/a | Yes |
| Workshop software (Tekmetric, Shopmonkey, WinMENTOR) | Partly (calendar, reminders) | n/a | By hand on a board | n/a | WinMENTOR only |
| AI receptionists (AutoLeap AIR, Allo, Podium, Carly) | Yes | Allo: won't diagnose; books a drop-off (prompt rule) | No | Not stated (Carly's example sends full names) | No |
| Booking platforms (Anolla, BMW Digital Service) | Yes | No AI diagnosis; BMW: mechanic explains by video | No | Not stated | Anolla: Romanian site; BMW: built in Romania |
| **Our app** | **Yes** | **Yes, built in: no diagnosis tool, catalog prices only (0 diagnoses in the eval)** | **Yes: agent proposes, lead mechanic approves** | **Yes: references only** | **Yes (RON, Romanian workshops)** |

## 4. Numbers for slides

1. **In the US, auto repair businesses drop the ball on nearly 30% of calls from customers asking for service** (unanswered, no appointment offered, or the need misunderstood), and **68% of callers who don't get through on the first try don't call back.** (8.7M+ calls to 11 US brands, 2019.) [Marchex via Auto Service World](https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/)
2. **Even the best-performing service locations miss nearly 10% of calls; missed or failed call rates exceeded 20% across locations.** (Large multi-location operators; undated.) [Marchex](https://www.marchex.com/up-to-21-percent-of-automotive-service-customer-calls-go-unanswered-creating-significant-revenue-leakage/)
3. **Romanian drivers already book online:** 65+ online bookings a day in BMW's Romanian service network, with digital interactions 50% above the regional average. [Newsweek România](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume)

**Vendor claims, use with "according to":** Podium says 30–50% of service calls go unanswered ([Podium](https://automotive.podium.com/)). AutoLeap says 85% of callers don't call back after the first attempt and each missed call loses $250 ([AutoLeap AIR](https://autoleap.com/air/)). Neither page gives a method.

**AI misdiagnosis: no solid number found.** I found consumer tests and mechanics' anecdotes, not a measured study. Don't put a percentage on a slide. What we *can* say: the judges flagged this risk, and at least one AI receptionist vendor (Allo) writes "never diagnose" into its own setup.

## 5. Capability table review

Reviewed `src/lib/capabilities.ts` on `main` (a6541c0). I didn't edit it; the team lead applies changes.

### Row by row

| Capability | Agree? | Notes |
| --- | --- | --- |
| `customer.view_personal` | Yes | Edge case: the mechanic can't see the number plate, but needs to find the car in the yard. Either show the plate to the mechanic for their own jobs (`own`), or tag the keys with the job reference (`J-118`). |
| `customer.edit` | Yes | |
| `board.view` | Yes, rename | For a customer, "own" means their own job only, never the board. Suggest the label "See jobs (customers: only their own car)". |
| `booking.simple` | Yes | Mechanic is `no`: in a shop with no front desk, who books a walk-in? Suggest mechanic `yes`, or say the lead does it. |
| `booking.diagnostic` | Yes | |
| `booking.move_own` | Yes, with limits | Block moving a booking once the car is in the workshop. The label "Move an appointment" doesn't say "own"; the table shows that, so this is fine. |
| `diagnosis.give` | Yes, strongly | `check()` can't enforce this on its own: the agent can still *write* a diagnosis in chat. It also needs a system-prompt rule, and no tool that outputs a diagnosis or a price for anything outside the catalog. Worth saying in the demo. |
| `disruption.report` | Question | If a mechanic tells the agent "Lift 2 is down" in chat, the agent has to record it, but the agent is `never`. Either make it `allowed` ("records what a mechanic reported"), or have the mechanic use a form. |
| `job.replan` | Yes | |
| `part.order` | Resolved (#162) | The agent is now `never`: it only finds parts and links to the ad, a person buys on the seller's site, and **Buy on OLX** records it for the lead mechanic (Activity → Purchases) [`src/lib/purchases.ts`]. Still open: a used part should appear on the estimate the customer accepts. |
| `message.send` | Yes | The `{{customer_name}}` placeholder is good GDPR design; mention it in the pitch. |
| `estimate.change_accepted` | Yes | |
| `job.cancel` | Yes, with limits | What happens when the car is already on the lift, or a customer cancels at the last minute? If a customer asks the agent to cancel, the agent should show the customer a cancel button, since it can't cancel itself. |
| `proposal.approve` | Yes, gap | If the lead mechanic is the one who is absent, nobody can approve and the re-plan is stuck. Add a deputy, or let the owner approve. |

### Missing capabilities and edge cases

1. **Someone else's booking.** `check()` trusts the caller's `own: true`. The server must work out ownership from the session (customer C-1042 owns J-118), never from the agent's tool arguments. Otherwise a customer could type "move J-119" (someone else's booking), or a prompt injection could, and get through.
2. **Whose behalf the agent acts on.** `Actor` is just `"agent"`. In a customer's chat it should get that customer's scope (their own jobs, free/busy slots only); in the lead's chat it gets the whole board. Suggest `check("agent", cap, { onBehalfOf: "customer", own })`.
3. **Who approves.** `needsApproval: true` doesn't say *who* confirms: the customer (`booking.*`), the lead mechanic (`job.replan`), or the mechanic (`job.update_status`, `job.note`, confirmed on a card in the chat). Suggest an `approver: "customer" | "mechanic" | "lead"` field, so the server can refuse a customer approving a re-plan.
4. **Personal data in free text.** A customer may type "I'm Ion Popescu, plate B-123-ABC, call 07…" in the problem description. That text reaches the model unless the server strips names, plates, phone numbers and emails first. This is the biggest GDPR hole in the current design.
5. **Missing rows:**
   - `job.update_status` (mechanic: own; lead: yes; agent: never). The "my car" page depends on it.
   - `estimate.create` and `estimate.accept` (customer: own; agent: never accepts for the customer). The mechanic finds extra work; the customer has to agree.
   - `catalog.edit` (lead only). The agent's price ranges come from the catalog.
   - `schedule.edit` (lead only): opening hours, lifts, mechanics' shifts.
   - `customer.export_data` and `customer.delete_data` (customer: own; lead: yes; agent: never). These are GDPR's rights of access and erasure.
   - `audit.view` (lead): what the agent proposed, who approved it and when. Good for the demo and for "under clearly defined permissions".

## Sources (all opened Dec 4, 2026)

- Newsweek România, BMW "Digital Service Only": https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume
- Marchex 2019 report, via Auto Service World: https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/
- Marchex press release, missed call rates: https://www.marchex.com/up-to-21-percent-of-automotive-service-customer-calls-go-unanswered-creating-significant-revenue-leakage/
- Tekmetric pricing: https://www.tekmetric.com/pricing
- Shopmonkey pricing: https://www.shopmonkey.io/pricing
- Shopmonkey mobile updates, July 2026 (AI Smart Replies): https://support.shopmonkey.io/hc/en-us/articles/51641158860180-Mobile-Updates-July-2026
- AutoLeap pricing: https://autoleap.com/pricing/
- AutoLeap AIR: https://autoleap.com/air/
- Podium Automotive: https://automotive.podium.com/
- Carly home: https://www.usecarly.com/
- Carly × Shopmonkey: https://www.usecarly.com/integrations/shopmonkey/
- Allo AI receptionist for auto repair: https://www.withallo.com/ai-receptionist/auto-repair-shops
- WinMENTOR Auto Service: https://portal.winmentor.ro/wme/en/products/car-service-station/
- Anolla (RO): https://anolla.com/ro/software-pentru-reparatii-auto
- Odoo Appointments: https://www.odoo.com/ro_RO/app/appointments
- PartsTech API agreement: https://partstech.com/api-agreement-terms/
- Ovoko, who we are: https://about.ovoko.com/
- Ovoko, partnership (sellers): https://join.ovoko.com/
- pieseauto.ro: https://www.pieseauto.ro/
- piese.ro: https://piese.ro/
- dez.ro: https://www.dez.ro/
- dezmembrareonline.ro: https://dezmembrareonline.ro/
- bursadepiese.ro: https://bursadepiese.ro/

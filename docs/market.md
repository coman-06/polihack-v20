# Market side: size, business model, go-to-market

Researched on Fri Dec 4, 2026, for the "market side" criterion (12.5% of the score). Every number links to a page that was opened that day. Lines marked **estimate** are our own assumptions, shown so anyone can recompute them. Exchange rates are the BNR reference rates for Dec 4, 2026: **1 EUR = 5.3489 RON, 1 USD = 4.9545 RON** ([BNR XML feed](https://curs.bnr.ro/nbrfxrates.xml)). Prices are without VAT.

## 1. The market in numbers

### Romania

| What | Number | Source |
| --- | --- | --- |
| Businesses in NACE 45.20 / CAEN 4520 "Maintenance and repair of motor vehicles", 2024 | **20,848** | Eurostat SBS, [`sbs_sc_ovw`](https://ec.europa.eu/eurostat/databrowser/view/sbs_sc_ovw/default/table?lang=en) ([API query used](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sbs_sc_ovw?geo=RO&nace_r2=G452&format=JSON&lang=en)) |
| ... with 0–1 persons employed | 13,816 (66%) | same |
| ... with 2–9 persons | 6,217 | same |
| ... with 10–19 persons | 539 | same |
| ... with 20–49 persons | 231 | same |
| ... with 50+ persons | 45 | same |
| People employed in the sector, 2024 | 53,156 (3 per business on average) | same |
| Net turnover of the sector, 2024 | **€2.85 billion** (≈15.3 billion RON), up from €1.96 billion in 2021 | same |
| Passenger cars registered, end of 2025 | **8,774,808** | DGPCI data, via [gadget.ro, Feb 2026](https://gadget.ro/romania-are-un-parc-auto-total-de-peste-8-7-milioane-de-autoturisme-iar-aproape-40-dintre-acestea-sunt-rable-cu-o-vechime-de-peste-20-de-ani/) |
| Cars older than 20 years | 3,423,394 (≈39%); about 80% are older than 10 years | same |
| Average age of a car in Romania vs the EU | **15.6 years vs 12.7 years** (Romania 14.9 in 2023, 15.4 in 2024) | ACEA report, via [gadget.ro, Jan 2026](https://gadget.ro/masina-medie-din-romania-are-o-vechime-de-15-6-ani-avem-un-parc-auto-destul-de-imbatranit/) |
| Average hourly labour rate in insurer repair estimates, top counties, 2023 | Brăila 226 RON, Tulcea 187, Satu Mare 183, Bucharest 179 (bodywork, no VAT) | [BAAR report, Feb 2024](https://baar.ro/wp-content/uploads/2024/02/evolutie-tarif-ora-manopera-pe-judete-2020-2023-2024-02-05.pdf) |

Note on the count: NACE 45.20 covers all repair businesses, including body shops, tyre shops and car washes, not only mechanical workshops. Car dealers that also run a service are usually classified under 45.11 (sale of cars), so they are mostly outside this count. Termene.ro and ListaFirme block automated access, so we used Eurostat, which is official and dated.

### Cluj

| What | Number | Source |
| --- | --- | --- |
| Passenger cars registered in Cluj county | **344,550** (413,863 vehicles in all), Nov 2025 | DGPCI / SPCRPCIV Cluj, via [Actual de Cluj, Nov 2025](https://actualdecluj.ro/numarul-masinilor-inmatriculate-in-cluj-se-apropie-de-jumatatea-de-milion/) |
| Cars registered in Cluj county in 2025 | 23,587 (5,246 new, 18,341 used imports): **2nd in Romania** after Bucharest | INS, via [Actual de Cluj, Mar 2026](https://actualdecluj.ro/clujul-cimitir-de-masini-23-000-de-masini-nou-inmatriculate-trei-sferturi-sunt-second-hand-numarul-total-de-inmatriculari-de-masini-in-2025-pe-2-dupa-bucuresti-peste-ilfov-si-restul-judetelor/) |
| Population, 2021 census (provisional) | Cluj-Napoca 286,598; Cluj county 679,141 | [Actual de Cluj, Jan 2023](https://actualdecluj.ro/primele-date-ale-recensamantului-la-cluj-populatia-a-scazut-cu-aproape-12-000-in-zece-ani/) |
| Repair businesses in Cluj county | **≈820** (estimate) | 20,848 × Cluj's share of Romania's cars (344,550 / 8,774,808 = 3.93%) |

We found no free, dated count of CAEN 4520 firms per county: Eurostat stops at the national level, and the company databases that list firms by county (Termene.ro, ListaFirme) block automated access. Hence the estimate.

### EU, for the expansion story

The EU-27 had **514,712** businesses in NACE 45.20 in 2024, with **€171 billion** in net turnover ([Eurostat `sbs_sc_ovw`](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sbs_sc_ovw?geo=EU27_2020&nace_r2=G452&indic_sbs=ENT_NR&indic_sbs=NETTUR_MEUR&size_emp=TOTAL&format=JSON&lang=en)). Romania is about 4% of EU workshops.

## 2. TAM, SAM, SOM

All three use our core price, **499 RON a month (5,988 RON a year)**; see section 3.

| | Workshops | Per year | How we got it |
| --- | --- | --- | --- |
| **TAM**: every repair business in Romania | 20,848 | **≈125 million RON (≈€23 million)** | Eurostat count × 5,988 RON |
| **SAM**: independent workshops with a team (≈2–10 lifts) in cities | **≈3,170** (estimate) | **≈19 million RON (≈€3.6 million)** | see the lines below |
| **SOM**: what we can win in 2 years, starting in Cluj | **90** paying workshops by month 24 | **≈0.52 million RON ARR (≈€98,000)** | see the plan below |

**SAM, line by line:**
1. Start from the 6,756 businesses with **2–19 persons employed** (6,217 + 539, Eurostat). **Assumption:** about one or two people per lift, so this band is the 2–10 lift workshop. One-person businesses (13,816) are too small to need a front desk; 20+ person businesses are larger, often body shops or fleet services.
2. Keep **90%** as independent. **Estimate:** about 10% are brand-authorized service partners or captive fleet workshops that must use the brand's own booking.
3. Keep **52.2%**, the share of Romanians living in towns and cities (2021 census, provisional: [Bursa, Dec 2022](https://www.bursa.ro/ins-populatia-rezidenta-a-romaniei-numara-19-05-milioane-de-persoane-din-care-51-5-procente-sunt-femei-84256849)). This is conservative: workshops cluster in cities more than people do.
4. 6,756 × 0.90 × 0.522 ≈ **3,170 workshops**.

Sanity check: our SAM revenue (≈€3.6 million a year) is about 0.12% of the sector's €2.85 billion turnover.

**SOM, line by line (estimates):**
- Cluj county has about **240** workshops in our SAM band: 6,756 × 3.93% (Cluj's share of cars) × 0.90.
- **Month 12:** 30 paying workshops in Cluj (≈13% of Cluj's ≈240).
- **Month 24:** 50 in Cluj (≈21%) plus 40 in two more cities reached through a parts distributor's workshop network (section 5). 90 in all, **≈2.8% of the national SAM**.
- Average revenue per workshop: **484 RON a month**, assuming 30% Start, 55% Workshop, 15% Pro (tiers below).
- 90 × 484 × 12 ≈ **522,700 RON a year**.

## 3. Business model and pricing

A monthly subscription per workshop (SaaS), with no setup fee, no per-call fee and no long contract. Proposed tiers, without VAT:

| Tier | For | Price | Included |
| --- | --- | --- | --- |
| **Start** | 1–2 lifts | **249 RON/month** (≈€47, ≈$50) | Online front desk: catalog bookings with price ranges and real slots, the diagnostic redirect, the "my car" page. Up to 200 agent conversations a month. |
| **Workshop** (core) | 2–6 lifts | **499 RON/month** (≈€93, ≈$101) | Everything in Start, plus disruption re-planning with the lead mechanic's approval and automatic customer messages. Up to 800 conversations. |
| **Pro** | 6–10 lifts or 2 sites | **899 RON/month** (≈€168, ≈$181) | Everything in Workshop, plus the parts finder (for each job: our stock, then new offers from parts shops and second-hand ads, with links), several sites, priority support. Up to 2,000 conversations. |

**Add-on, any tier: WhatsApp status updates.** _price: team lead_ a month, paid by the workshop; customers get it free. The workshop's updates (ready for pickup, a mechanic's note, a moved booking) also reach the customer on WhatsApp, for customers who confirmed twice, each with a stop link. Why WhatsApp: in Romania the trade runs on WhatsApp and the phone ([`research.md`](research.md), "In Romania the trade runs on WhatsApp and the phone"). Sent through Infobip's WhatsApp service.

Pilot offer: free for 60 days, then 50% off for the first 12 months for the first 10 workshops.

### What competitors charge (from their own pages, opened Dec 4, 2026; AutoLeap AIR and Allo checked again Dec 5)

| Product | Price | What you get |
| --- | --- | --- |
| [AutoLeap](https://autoleap.com/pricing/) (US shop software) | $179/month billed yearly ($199 monthly), up to $409/month | Shop management. The AI receptionist is not included. |
| [AutoLeap AIR](https://autoleap.com/air/) (US AI receptionist) | $99/month for 200 calls, $199/month for 500 calls, or $1 per call; possible $100 setup fee | Answers the phone 24/7, books into AutoLeap's calendar during the call (for AutoLeap users) and forwards callers who need a person to the team. $0.75 per call over the plan. |
| [Allo](https://www.withallo.com/ai-receptionist/auto-repair-shops) (AI receptionist) | $32 per seat per month billed yearly ($45 monthly); the receptionist takes a seat, and so does each person on the team | Answers calls; its example setup, which each shop writes for itself, says it never diagnoses or prices a repair over the phone, and hands car-status and estimate calls to the service advisor. |
| [Tekmetric](https://www.tekmetric.com/pricing) (US shop software) | $179/month billed yearly ($199 monthly), up to $409/month | No AI receptionist on the pricing page. |
| [Shopmonkey](https://www.shopmonkey.io/pricing) (US shop software) | $215/month billed yearly ($239 monthly), 3 user licences | No AI front desk on the pricing page. |
| [Anolla](https://anolla.com/ro/software-pentru-reparatii-auto) (booking, Romanian site) | Free plan at 0 EUR; paid features priced per feature, [not listed on the page](https://anolla.com/ro/functionalitati) | Online booking calendar for mechanics, bays and equipment. |
| [Zarina ERP, car service edition](https://www.zarinacrm.ro/erp-servicii/service-auto/) (Romanian ERP) | One-off licence: €2,990 (PRO) or €3,990 (BUSINESS), no subscription | Work orders, vehicle history, stock, e-Factura invoicing. No AI on the page. |

Our core tier (≈$101) costs about the same as AutoLeap's AI receptionist alone ($99) and about half of US shop software. Zarina's one-off PRO licence (≈16,000 RON) equals 32 months of our core tier.

### Our AI cost per conversation

Prices from [Anthropic's pricing page](https://platform.claude.com/docs/en/about-claude/pricing): **Claude Haiku 5.5** $0.10 per million input tokens and $0.50 per million output tokens (for prompts up to 100,000 tokens; ours are far smaller); **Claude Opus 5.5** $4 and $20.

**Assumptions (estimates):** one customer conversation uses 15,000–30,000 input tokens (the system prompt, tools and catalog are re-sent on every turn) and 2,000 output tokens. A re-plan run uses 50,000 input and 5,000 output tokens. **To replace the estimate with a measurement:** the triage eval made 34 agent runs on Haiku 5.5 between 21:52 and 21:58 Cluj time on Dec 4 ([`triage-eval.md`](triage-eval.md)); the token totals for that window in the Anthropic Console's usage page, divided by 34, give the real tokens per first turn.

| | Haiku 5.5 | Opus 5.5 |
| --- | --- | --- |
| One customer conversation (15k–30k in, 2k out) | **$0.0025–$0.004** (≈1–2 bani) | **$0.10–$0.16** (≈0.50–0.79 RON) |
| One re-plan run (50k in, 5k out) | $0.0075 | $0.30 |

**A workshop doing 15 jobs a day (estimate):** 15 jobs × 22 working days = 330 jobs a month. We assume 1.5 agent conversations per job (bookings, reschedules, status questions, and enquiries that end in a diagnostic appointment), so **≈495 conversations**, plus about **10 re-plans** a month.

| Model choice | AI cost per month | Share of the 499 RON price |
| --- | --- | --- |
| Haiku for everything | **$1.31–$2.06 (≈6.5–10.2 RON)** | ≈2% |
| Haiku for customer chats, Opus for re-plans | ≈$5.0 (≈25 RON) | ≈5% |
| Opus for everything | $52.50–$82.20 (≈260–407 RON) | 52–82% |

### Gross margin at 499 RON a month (the 15-jobs-a-day workshop)

| Cost per workshop per month | Haiku only | Haiku + Opus for re-plans | Opus only |
| --- | --- | --- | --- |
| AI (upper bound from the table above) | 10 RON | 25 RON | 407 RON |
| Hosting, database, email (**estimate**, shared Vercel and Supabase costs) | 25 RON | 25 RON | 25 RON |
| Card and billing fees (**estimate**, 2%) | 10 RON | 10 RON | 10 RON |
| **Gross margin** | **≈91%** | **≈88%** | ≈11% |

**What this means:** the product only works as a business with the small model on the customer side, so the failsafe has to hold **on Haiku**. It does: the live test in [`validation.md`](validation.md) section 4 ran on Haiku 5.5 and routed 28/30 messages correctly, with 4/4 safety cases and 4/4 traps sent to a mechanic and no diagnosis. If a later version of Haiku misses safety cases, we send only the messages Haiku flags as uncertain to Opus; the margin stays at about 80% or more as long as that share is 10% of conversations or less (≈49 Opus conversations at $0.16, plus Haiku for the rest and Opus for re-plans: ≈$12.7, ≈63 RON a month). Prompt caching would lower these costs further; we haven't counted it.

### Why a workshop would pay

- **One recovered job covers the month.** In our demo catalog, an oil service costs 350–750 RON and a diagnostic appointment 250 RON, so one or two extra bookings a month pay for the Workshop tier. These are our demo prices; a pilot with a real workshop would check them against real ones.
- **Mechanic time.** If answering the phone and re-planning take one hour a day, that is about 22 hours a month. At the 179 RON/hour BAAR reports for Bucharest (2023, bodywork rates in insurer estimates; mechanical rates may differ), that's about 3,900 RON of workshop time a month. How many hours a day it really takes is the first thing a pilot would measure.
- **Lost calls.** In the US, repair businesses drop nearly 30% of service calls, and 68% of callers who don't get through don't call back ([Marchex, via Auto Service World](https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/)). That's US data; we have no Romanian equivalent yet.

## 4. Competition and our moat

**In one line:** AI receptionists answer the phone for a shop that has staff behind it; we are the front desk for a workshop that has none, and we re-plan the day when it falls apart.

| | Online booking 24/7 | AI agent books on its own | Won't diagnose, books a mechanic instead | Re-plans the day, a human approves | Built for Romania | Price |
| --- | --- | --- | --- | --- | --- | --- |
| Phone, WhatsApp, notebook (today) | No | No | Depends who answers | By hand | Yes | Free, costs mechanic time |
| AutoLeap + AIR (US) | Yes | Yes (phone) | Not stated | No | No | $179 + $99/month |
| Allo (AI receptionist) | By phone | Yes (phone) | If the shop writes the rule (it's in the example setup) | No | No | $32–45 per seat per month |
| Tekmetric, Shopmonkey (US) | Partly | No | n/a | By hand on a board | No | $179–239/month |
| Anolla (booking) | Yes | No | No | No | Romanian site | Free plan + paid features |
| Zarina ERP, WinMENTOR (Romanian ERP) | Not on the product pages | No | n/a | No | Yes | Zarina €2,990 one-off; WinMENTOR price not public |
| **Our app** | **Yes** | **Yes (web)** | **Yes, built in: no diagnosis tool, catalog prices only, 0 diagnoses in our test** | **Yes** | **Yes** | **249–899 RON/month** |

BMW's "Digital Service Only" app, built in Romania, is the closest local product, but it serves one brand's dealers and has no AI agent (see [`research.md`](research.md)).

**Our moat, in three bullets:**
- **Safe by construction.** "Never diagnose" is a row in the capability table, built in for every workshop: the agent has no diagnosis tool, prices come only from the catalog, and complex problems can only go to a mechanic's appointment. What it writes in its own words is held by its prompt and measured: on 30 labelled messages run through the live site it routed 28/30 correctly, sent 4/4 safety cases to a mechanic and gave 0 diagnoses ([`triage-eval.md`](triage-eval.md)). Allo has the rule only if the shop writes it into its setup.
- **We run the day, not just the phone.** The re-plan with the lead mechanic's approval becomes part of the workshop's daily routine, which is harder to replace than a phone line. Every day also adds data on real job durations and disruptions, so the slots get more accurate over time.
- **Local and private.** Romanian language, RON, the agent never sees names, emails or plates (a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time), and EU hosting. The phone receptionists hear the caller by design: AutoLeap AIR's page says it collects names, numbers and vehicle details, and Allo keeps a recording and transcript of each call; neither page mentions Romanian. We sell through the parts distributors that already visit these workshops every day (section 5); the US AI receptionists sell in the US.

## 5. Go-to-market

### Why Cluj first
The team is here, Cluj county has 344,550 cars and registered the second-most cars in Romania in 2025, and the parts distributor Unix Auto opened its first Romanian branch in Cluj-Napoca and now has 61 stores in Romania ([Unix Auto history](https://www.unixauto.com/about-us/our-history)).

### Channels

| Channel | Why it works | First step |
| --- | --- | --- |
| **Direct: visits and calls** | ≈240 target workshops in Cluj county, so the founders can visit them all in person. | The 10 workshops listed in [`validation.md`](validation.md) section 3.1, as pilot candidates. |
| **Parts distributors' workshop networks** | Distributors visit workshops daily and run branded networks: AD Garage has 120+ locations in Romania ([AD Garage partner in Cluj](https://niklas-service.ro/ad-garage-cluj-niklas-service/)); Automeister is in Cluj ([Service Auto Util](https://autoutil-service.ro/en/service-auto-util/)); Unix Auto runs a UNIX Partner Service network ([Unix Auto](https://www.unixauto.com/about-us/our-history)). | Pitch one network to offer us as a perk to its Cluj partner workshops. |
| **Workshop associations** | The Patronatul Operatorilor de Service Auto represents repair businesses ([Agerpres, May 2025](https://agerpres.ro/economic/2025/05/30/patronatul-operatorilor-de-service-auto-solicita-actualizarea-tarifelor-de-manopera--1454668)). | Ask for a slot in its newsletter or at a members' meeting. |
| **Ovoko Pro (later, for the parts finder)** | Ovoko calls itself Europe's largest used-parts marketplace and launched Ovoko Pro for business buyers in 2026 ([Ovoko](https://about.ovoko.com/)). | Partnership talk now that the parts finder exists. |
| **Dealer networks (later)** | BMW's Romanian network already takes 65+ online bookings a day, so dealers know the value ([Newsweek România](https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume)). Multi-brand dealer groups could license the re-plan module. | After 30 independent customers. |

### The first 10 customers

| When | What | Target |
| --- | --- | --- |
| Sat Dec 5 | Call or visit the 10 Cluj workshops (validation kit); ask the interested ones for a 15-minute demo slot | 3+ demo slots |
| Weeks 1–2 | Demo at the workshop on a phone; set up their catalog (their 10–15 most common jobs and prices), lifts and opening hours for them | 5 pilots signed |
| Weeks 3–10 | 60-day free pilot: the booking link goes on their Google Business profile, Facebook page and WhatsApp status; weekly check-in | Bookings through the agent, hours saved, re-plans approved |
| Month 3 | Convert pilots at the founder price (50% off for 12 months); ask each for one referral and a short case study | 4 paying |
| Months 3–6 | Referrals, plus one distributor network (AD Garage, Automeister or Unix Auto) introducing us to its Cluj partners | **10 paying** |

**Pilot success metrics:** at least 30% of bookings come through the agent; at least 3 hours a week of phone time saved (the owner's own estimate); no safety case booked as a simple job.

## 6. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| The agent books a dangerous or complex problem as a simple job | The catalog is closed and every price is a range; safety words always lead to a diagnostic; the mechanic sees the car before any work. Release rule: 4/4 safety cases redirected in the failsafe test on the production model (met on Haiku 5.5 on Dec 4 and again on Dec 5: 4/4, 0 dangerous misses). |
| Workshops don't adopt software (66% of repair businesses are one person) | We target the 2–19 person band, set the workshop up ourselves, keep the staff screen to one board, and sell through the distributors they already trust. |
| Drivers still prefer to phone | The booking link goes everywhere they already look (Google, Facebook, WhatsApp); a pilot would measure phone vs online bookings; voice comes later. |
| AI costs or prices change | Haiku on the customer side (≈2% of revenue); Opus only for re-plans; conversation caps per tier; caching not yet used. |
| GDPR and liability | The model never receives names, emails or plates (references only; a phone number only for WhatsApp updates the customer confirmed twice and can stop), EU hosting, an activity log of the agent's proposals, changes and refusals, and a fixed safety notice the model doesn't write. Terms that say a booking is not a diagnosis are still to write. |

## Sources (all opened Dec 4, 2026)

- Eurostat SBS by size class, NACE G45.2, Romania: https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sbs_sc_ovw?geo=RO&nace_r2=G452&format=JSON&lang=en
- Eurostat SBS, NACE G45.2, EU-27: https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sbs_sc_ovw?geo=EU27_2020&nace_r2=G452&indic_sbs=ENT_NR&indic_sbs=NETTUR_MEUR&size_emp=TOTAL&format=JSON&lang=en
- BNR exchange rates, Dec 4, 2026: https://curs.bnr.ro/nbrfxrates.xml
- Romanian car fleet, end of 2025 (DGPCI): https://gadget.ro/romania-are-un-parc-auto-total-de-peste-8-7-milioane-de-autoturisme-iar-aproape-40-dintre-acestea-sunt-rable-cu-o-vechime-de-peste-20-de-ani/
- Average car age, Romania vs EU (ACEA): https://gadget.ro/masina-medie-din-romania-are-o-vechime-de-15-6-ani-avem-un-parc-auto-destul-de-imbatranit/
- Cluj county car fleet: https://actualdecluj.ro/numarul-masinilor-inmatriculate-in-cluj-se-apropie-de-jumatatea-de-milion/
- Cluj county registrations in 2025: https://actualdecluj.ro/clujul-cimitir-de-masini-23-000-de-masini-nou-inmatriculate-trei-sferturi-sunt-second-hand-numarul-total-de-inmatriculari-de-masini-in-2025-pe-2-dupa-bucuresti-peste-ilfov-si-restul-judetelor/
- Census 2021, Cluj: https://actualdecluj.ro/primele-date-ale-recensamantului-la-cluj-populatia-a-scazut-cu-aproape-12-000-in-zece-ani/
- Census 2021, urban share: https://www.bursa.ro/ins-populatia-rezidenta-a-romaniei-numara-19-05-milioane-de-persoane-din-care-51-5-procente-sunt-femei-84256849
- BAAR labour rates by county, 2020–2023: https://baar.ro/wp-content/uploads/2024/02/evolutie-tarif-ora-manopera-pe-judete-2020-2023-2024-02-05.pdf
- Anthropic pricing: https://platform.claude.com/docs/en/about-claude/pricing
- AutoLeap pricing: https://autoleap.com/pricing/
- AutoLeap AIR: https://autoleap.com/air/
- Allo for auto repair: https://www.withallo.com/ai-receptionist/auto-repair-shops
- Tekmetric pricing: https://www.tekmetric.com/pricing
- Shopmonkey pricing: https://www.shopmonkey.io/pricing
- Anolla: https://anolla.com/ro/software-pentru-reparatii-auto and https://anolla.com/ro/functionalitati
- Zarina ERP, car service: https://www.zarinacrm.ro/erp-servicii/service-auto/
- Unix Auto history: https://www.unixauto.com/about-us/our-history
- AD Garage partner in Cluj (network size): https://niklas-service.ro/ad-garage-cluj-niklas-service/
- Service Auto Util (Automeister partner): https://autoutil-service.ro/en/service-auto-util/
- Patronatul Operatorilor de Service Auto, Agerpres: https://agerpres.ro/economic/2025/05/30/patronatul-operatorilor-de-service-auto-solicita-actualizarea-tarifelor-de-manopera--1454668
- Marchex, via Auto Service World: https://www.autoserviceworld.com/phone-fails-lead-to-missed-automotive-service-revenue-report/
- Ovoko: https://about.ovoko.com/
- Newsweek România, BMW Digital Service Only: https://newsweek.ro/auto/o-aplicatie-inventata-si-dezvoltata-in-romania-digitalizeaza-serviceurile-auto-din-intreaga-lume

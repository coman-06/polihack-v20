# Întrebări tehnice „din cod”, cu răspunsuri

Pentru Q&A-ul de după demo-ul tehnic. Completează [`qa-bank.md`](qa-bank.md) (care e mai mult pe produs și pitch) cu întrebările care intră în cod: protocoale, cum merge live-ul, securitate, date, fallback. Fiecare răspuns are fișierul în paranteze drepte, ca să-l poți deschide dacă juriul cere „arată-mi”.

**Cum îl folosești:** citește întâi răspunsul scurt (în **bold**), detaliile de sub el sunt pentru întrebarea de follow-up.

---

## 1. Stack și arhitectură

**1. Ce tehnologii folosiți?**
**Next.js 16.5 (App Router, TypeScript) + React 19, Tailwind 4 și shadcn pentru UI, CopilotKit 1.91 pentru agenți, Claude (Haiku 5.5 implicit) prin Vercel AI SDK, Supabase Postgres în UE (Irlanda), găzduit pe Vercel.**
- Agenți: `BuiltInAgent` din `@copilotkit/runtime/v2`, care vorbește AG-UI cu browserul.
- Model: `@ai-sdk/anthropic`, doar prin modulul comun [`src/lib/ai.ts`]. Variabila `AI_MODEL` schimbă modelul fără cod.
- MCP: `@ai-sdk/mcp` (clientul MCP din AI SDK) pentru serverul WhatsApp al Infobip.
- Validare: `zod` 3 (CopilotKit cere zod 3). Animații: GSAP (Flip pe tablă). Toast-uri: `sonner`.

**2. Cum arată arhitectura, pe scurt?**
**Browser → (AG-UI, SSE) → runtime-ul CopilotKit pe Vercel la `/api/copilotkit` → Claude. Orice scriere, fie de la agent fie de la un click, trece prin `check()` din tabelul de permisiuni și prin validările serverului, apoi în Postgres.**
- Doar serverul vorbește cu Claude și cu baza de date. Browserul nu are nicio cheie de model sau de DB [`src/lib/db.ts` are `import "server-only"`].
- Pe lângă chat există rute REST obișnuite (`/api/board`, `/api/bookings`, `/api/proposals/[id]/decision` etc.) pe care le folosesc paginile și cardurile.

**3. Câți agenți aveți?**
**Trei agenți cu model + unul scriptat:**
| Agent | Pentru cine | Unde e |
|---|---|---|
| Front desk | clienți (Assistant, My car) | [`src/lib/frontdesk.ts`] `createFrontDeskAgent` |
| Workshop agent | mecanici și lead | [`src/lib/agent.ts`] `createWorkshopAgent` |
| Notifier (fără chat) | trimite update-uri WhatsApp | [`src/lib/notifier.ts`] + [`src/lib/whatsapp.ts`] |
| Scripted fallback (fără model) | staff, când API-ul pică | [`src/lib/scripted-agent.ts`] |

Un vizitator nelogat primește un „guest agent” cu `maxSteps: 1` care doar îl trimite la sign-in.

**4. Cum alege serverul ce agent primește un utilizator?**
**Agenții se construiesc per request, din cookie-ul de sesiune semnat.** În [`src/app/api/copilotkit/[[...slug]]/route.ts`], `agents: ({ request }) => …` citește userul: staff → `workshop` (sau scriptat dacă e pornit fallback-ul), client → `frontdesk` legat de `customerId`-ul lui, altfel guest. Deci uneltele sunt „legate” de cine întreabă: un client nu poate cere bookingurile altui client, pentru că tool-ul primește `customerId` din sesiune, nu de la model.

**5. De ce Next.js și nu un backend separat?**
**Un singur deploy pe Vercel: paginile, rutele API și runtime-ul de agenți stau în același proiect.** Route handlers din App Router țin și runtime-ul CopilotKit (catch-all `[[...slug]]`), deci nu avem CORS, nici al doilea server.

---

## 2. Protocoale: AG-UI, A2UI, MCP (și de ce nu A2A)

**6. Ce protocoale din cerință folosiți?**
**Trei: AG-UI, A2UI și MCP.** Cerința era minim 2.
- **AG-UI:** fluxul de evenimente dintre agenți și site (chat, tool calls, pauza de aprobare).
- **A2UI:** agentul desenează un card de opțiuni din catalogul nostru de componente.
- **MCP:** notifierul trimite WhatsApp prin serverul MCP găzduit de Infobip.

**7. Ce e AG-UI concret și cum circulă?**
**Un protocol de evenimente agent ↔ UI. Browserul face `POST /api/copilotkit/agent/<agentId>/run` cu un `RunAgentInput` (mesajele, tool-urile frontend), iar răspunsul e un stream SSE de evenimente:** `RUN_STARTED`, `TEXT_MESSAGE_START/CONTENT/END` (textul vine pe bucăți), `TOOL_CALL_START/ARGS/END`, `TOOL_CALL_RESULT`, `RUN_FINISHED` / `RUN_ERROR`.
- Pe client, `<CopilotKit runtimeUrl="/api/copilotkit">` din [`src/app/providers.tsx`] consumă streamul.
- Garda noastră din route verifică exact ruta `…/run` (rate limit, lungime mesaj) [`route.ts`, `guard`].

**8. La ce vă folosește AG-UI dincolo de „chat”?**
**Trei lucruri:** (1) textul vine în streaming; (2) fiecare tool call apare în chat ca un card sau o linie citibilă (`useRenderTool`); (3) **pauza human-in-the-loop**: `request_approval`, `confirm_booking`, `confirm_move`, `confirm_job_update` sunt tool-uri care rulează în browser (`useHumanInTheLoop`), așa că run-ul agentului se oprește până dă omul click.

**9. Ce e A2UI și unde îl folosiți?**
**A2UI = UI construit de agent, dar doar din componente pe care le-am înregistrat noi.** Când un job nu mai încape azi după un re-plan, workshop agentul apelează `render_a2ui` și desenează un `JobCard` + 2–3 `Button`-uri cu opțiuni. Click-ul se întoarce la agent ca eveniment `choose_option` cu opțiunea aleasă.
- Catalogul: [`src/components/a2ui-catalog.tsx`], `createCatalog(...)` cu `catalogId: "polihack-v20/workshop@1"` și `includeBasicCatalog: true` (Column, Row, Text, Button).
- E dat lui CopilotKit în [`src/app/providers.tsx`]: `a2ui={{ catalog: workshopCatalog }}`.
- Pe fir, suprafața A2UI vine ca eveniment AG-UI (`ACTIVITY_SNAPSHOT` de tip `a2ui-surface`).

**10. De ce A2UI și nu lăsați modelul să genereze HTML/React?**
**Siguranță și consistență: agentul poate compune doar componente din catalog, cu props validate de schema zod.** Nu poate inventa ecrane, nu poate injecta HTML, iar `JobCard` primește doar referințe (job id, mașină, lucrare, oră), niciodată nume de client (scrie și în descrierea componentei).

**11. Care e diferența între cardurile voastre de tool (generative UI) și A2UI?**
**Cardurile de tool sunt componentele noastre React care desenează rezultatul unui tool** (de ex. cardul de piese, cardul de tester, cardul de sloturi) prin `useRenderTool`. **A2UI e layout decis de agent** la runtime, din catalog. Le folosim pe amândouă: generative UI pentru rezultate fixe, A2UI pentru opțiuni al căror număr și conținut le decide agentul.

**12. Cum folosiți MCP?**
**Notifierul se conectează la serverul MCP găzduit de Infobip (`https://mcp.infobip.com/whatsapp`) prin `createMCPClient` din `@ai-sdk/mcp`, transport HTTP, cu header `Authorization: App <INFOBIP_API_KEY>`** [`src/lib/whatsapp.ts`]. Din toate tool-urile listate de server păstrăm unul: `send_whatsapp_text_message`, pe care îl învelim într-un guard cu același nume și aceeași schemă.

**13. Ce face guard-ul pus în fața tool-ului MCP?**
**Modelul crede că apelează tool-ul Infobip, dar apelează funcția noastră, care:**
- trimite doar la numărul eliberat de `get_whatsapp_recipient`, de la expeditorul atelierului;
- recitește consimțământul înainte de trimitere și trimite un singur mesaj per update;
- dacă textul modelului are date personale, un link sau un număr, îl înlocuiește cu textul atelierului;
- pune serverul prenumele în locul lui `{{customer_name}}` și adaugă mereu linkul de stop.
[`src/lib/whatsapp.ts`, `guardedSend`]

**14. Folosiți MCP Apps?**
**Nu. E MCP simplu (tool use), serverul Infobip nu trimite UI.** UI-ul generat de agent îl facem cu A2UI și cu cardurile noastre de tool.

**15. De ce nu A2A?**
**Agenții noștri servesc oameni diferiți și nu au nevoie să vorbească între ei.** Front desk-ul și workshop agentul comunică prin baza de date (un booking făcut de client apare pe tablă), nu prin mesaje agent-agent. A2A ar adăuga un hop de rețea fără să schimbe ce vede utilizatorul. Ar avea sens mai târziu, cu agentul unui furnizor de piese.

**16. De ce nu un server MCP pentru OLX la căutarea de piese?**
**Nu există unul oficial care să caute anunțuri:** API-ul OLX gestionează doar anunțurile tale, iar serverele „community” fac scraping sau lovesc `/api/`, interzis în `robots.txt`. Noi folosim tool-ul de web search al Anthropic, restrâns la domeniile permise (detalii la întrebarea 37).

---

## 3. Status și notificări live pe site

**17. Cum se actualizează live tabla atelierului, „My jobs”, „My car”?**
**Prin polling HTTP scurt, nu WebSocket.** Fiecare ecran cere periodic un endpoint cu `cache: "no-store"`:
| Ecran | Endpoint | Interval | Fișier |
|---|---|---|---|
| Tabla atelierului | `/api/board` sau `/api/board/agent-view` | 4 s | [`src/components/board/use-board.ts`] |
| Activity log | `/api/activity` | 4 s | [`src/components/activity-log.tsx`] |
| My jobs (mecanic) | lista lui de joburi | 5 s | [`src/components/mechanic-panel/use-my-jobs.ts`] |
| Timeline-ul mașinii (client) | `/api/bookings/[id]/timeline` | 10 s | [`src/components/booking-timeline.tsx`] |
| My car | `/api/my-car` | 10 s | [`src/app/my-car/my-car-view.tsx`] |

**18. De ce polling și nu WebSocket-uri sau Supabase Realtime?**
**Trei motive:**
1. **Vercel rulează funcții serverless**, care nu țin conexiuni WebSocket deschise; polling-ul merge pe orice hosting, fără infrastructură în plus.
2. **Toate datele trec prin server.** Supabase Realtime ar cere cheia publică în browser și politici RLS pentru fiecare rol. Noi avem RLS pornit pe toate tabelele, fără nicio politică, deci cu cheia publică nu se citește nimic; doar serverul, cu service role, citește. Polling-ul păstrează toate verificările (`check()`, filtrarea GDPR) pe server.
3. **La scara unui atelier** (câteva ecrane deschise) 4–10 s înseamnă puține request-uri mici, iar o schimbare apare în câteva secunde, suficient pentru un atelier.
Pasul următor, dacă ar fi nevoie: SSE sau Realtime pe un canal care trimite doar „s-a schimbat ceva”, iar datele se cer tot prin server.

**19. Nu e risipă să faci polling continuu?**
**Polling-ul e „inteligent”:**
- timeline-ul clientului merge **doar cât tab-ul e vizibil** (`visibilitychange`) și **se oprește când jobul e gata sau anulat**; reîncepe imediat dacă pagina vede o schimbare [`booking-timeline.tsx`];
- `/api/my-car` întoarce `updatedAt` al timeline-ului, ca să știm când merită cerut timeline-ul [`src/app/api/my-car/route.ts`];
- activity log-ul reîncarcă la revenirea pe tab.

**20. Ce vede utilizatorul când polling-ul pică?**
**Ultimul plan bun rămâne pe ecran, cu un mesaj care spune cât de vechi e; dispare singur când un poll reușește.** După 2 poll-uri eșuate la rând (`OUTAGE_POLLS = 2`), următorul plan bun e tratat ca „revenire”, desenat fără animație, ca să nu pară că totul s-a mutat [`use-board.ts`; `board.tsx`].

**21. Cum își dă seama tabla ce s-a schimbat după un re-plan?**
**Compară două poll-uri consecutive:** joburile mutate (lift, oră, mecanic sau zi) și cele noi [`src/components/board/model.ts`]. Pe baza diferenței:
- joburile alunecă în noua poziție cu **GSAP Flip** (`Flip.getState` înainte, animație după), iar cu `prefers-reduced-motion` nu se animă [`src/components/board.tsx`];
- apare banda **„What changed”** cu fiecare job mutat, ora veche → ora nouă, cu buton de **Undo**; după reload revine 30 de minute [`src/components/board/change-strip.tsx`, `RestoredChangeStrip`].

**22. De unde vine statusul „live” pe care îl vede clientul (booked, started, waiting for parts, ready)?**
**Din activity log.** Fiecare booking, mutare și pas de status e scris acolo cu ora lui, iar [`src/lib/timeline.ts`] construiește timeline-ul pe server, în cuvinte pentru client. **Modelul nu scrie textul timeline-ului** și nu scapă nimic intern (lifturi, id-uri de mecanici). Evenimentele noi apar animate și sunt anunțate o dată pentru cititoarele de ecran.

**23. Cum ajunge un update de la mecanic la client?**
1. Mecanicul scrie în chat „J-107 is waiting for front shocks” sau apasă un buton în My jobs.
2. Workshop agentul pune un card `confirm_job_update` (human-in-the-loop); doar click-ul pe **Confirm** al mecanicului salvează.
3. Serverul scrie statusul + nota în DB și în activity log și pune un mesaj în `messages_outbox`.
4. Clientul îl vede pe My car la următorul poll (≤10 s); dacă a confirmat WhatsApp, primește și mesaj (întrebarea 25).

**24. Ce sunt notificările de tip toast?**
**`sonner`, montat o dată în `Providers`.** De exemplu, [`src/app/providers.tsx`] se abonează la erorile CopilotKit (`copilotkit.subscribe({ onError })`) și, dacă un run pică, arată „The assistant couldn't answer just now… Nothing was booked or changed.”, iar la `agent_thread_locked` spune că asistentul încă lucrează. Erorile reluate din istoricul unui thread vechi (`phase === "replay"`) sunt ignorate.

**25. Cum pleacă un mesaj WhatsApp după o schimbare?**
**Pattern de outbox + `after()` din Next.js:**
1. Schimbarea (status, notă, re-plan aprobat, undo) pune mesajul în tabela `messages_outbox` cu `status = 'queued'`.
2. Ruta apelează `deliverWhatsAppAfter(request)`, care folosește `after()`: livrarea rulează **după ce răspunsul a plecat**, deci utilizatorul nu așteaptă WhatsApp-ul [`src/lib/whatsapp.ts`].
3. `deliverPendingWhatsApp` ia mesajele din ultimele 10 minute (maxim 5) și, pentru fiecare, le **revendică atomic** cu un `UPDATE … SET status='sending' WHERE status='queued'`. Doar cine reușește update-ul trimite, deci două instanțe nu trimit același mesaj de două ori.
4. Mesajele blocate în `sending` mai mult de 10 minute sunt repuse în coadă ca eșuate.

---

## 4. Human-in-the-loop și aprobări

**26. Cum funcționează aprobarea unui re-plan?**
| Pas | Cine | Ce se întâmplă |
|---|---|---|
| 1 | Agent | `propose_replan`: salvează propunerea, nimic nu se mișcă pe tablă |
| 2 | Server | verifică competențe, ture, tipuri de lift, avarii, suprapuneri și trimite problemele înapoi agentului |
| 3 | Lead mechanic | `request_approval` pune un card în chat și run-ul stă în pauză |
| 4 | Server | `apply_proposal` mută joburile, înregistrează avaria, pune mesajele în coadă; refuză orice neaprobat |

**27. Decizia de aprobare trece prin model? Poate modelul să „aprobe singur”?**
**Nu.** Click-ul pe Approve face `fetch` direct la `POST /api/proposals/[id]/decision` [`src/components/approval-card.tsx`], care apelează `decideProposal(id, user.role, …)` cu rolul din cookie [`src/app/api/proposals/[id]/decision/route.ts`]. Abia după ce decizia e salvată, cardul apelează `respond({ decision: "approved" })` și agentul află. Iar `proposal.approve` e „never” pentru agent în tabelul de permisiuni, deci nici un tool nu poate aproba.

**28. Ce se întâmplă dacă un mecanic obișnuit (nu lead) dă click pe Approve?**
**Serverul refuză (403) și scrie în activity log, la Refused.** Cardul îi spune agentului `needs_lead_mechanic`, iar agentul îi zice mecanicului că trebuie lead-ul.

**29. Ce înseamnă `useHumanInTheLoop` tehnic?**
**Un tool definit în frontend.** Când modelul îl apelează, CopilotKit desenează componenta noastră și **run-ul nu continuă până când componenta apelează `respond(rezultat)`**; rezultatul devine output-ul tool-ului pentru model. Le înregistrăm o singură dată, la rădăcină, în [`src/components/agent-tools/`], ca un card de aprobare să rămână valid când utilizatorul trece de la tab-ul Assistant la tablă.

**30. Clientul poate face booking doar din chat?**
**Nu, agentul nu poate face booking singur.** `confirm_booking` și `confirm_move` sunt human-in-the-loop: clientul alege ora pe cardul lui și apasă Confirm, iar cardul cheamă ruta `/api/bookings` (sau `/move`), care verifică din nou dacă slotul mai e liber și dacă nu se suprapune cu alt booking al lui [`src/app/api/bookings/route.ts`; `src/lib/slots.ts`].

---

## 5. Permisiuni și securitate

**31. Cum sunt impuse permisiunile?**
**Un singur tabel, [`src/lib/capabilities.ts`]: 20 de capabilități, fiecare cu acces per rol (`yes` / `own` / `no`) și nivel pentru agent (`allowed` / `needs_approval` / `never`). Funcția `check(actor, capabilityId, { own })` e apelată în rutele și funcțiile care scriu** (de ex. de 12 ori în [`src/lib/workshop.ts`]). Pentru agent: 3 allowed, 7 needs approval, 10 never. Tabelul complet și cum e impusă fiecare regulă sunt în [`docs/capabilities.md`].

**32. Ce oprește agentul dacă modelul ignoră promptul?**
**Serverul, nu promptul.** Tool-urile cheamă funcții de server care fac `check()` și validări; dacă modelul încearcă ceva interzis, primește un refuz și refuzul e logat. Exemplu live: cere-i workshop agentului să scadă un estimate acceptat de client: `change_estimate` e refuzat (`estimate.change_accepted` e „never”) și apare în Activity → Refused. **Excepția sinceră:** „nu da diagnostic” e ținută de prompt (nu există tool de diagnostic, dar textul liber nu poate fi blocat de cod), de aceea am măsurat-o cu eval-ul (0 diagnostice).

**33. Cum funcționează autentificarea?**
**Sign-in demo cu conturi alese pe `/sign-in`, sesiune într-un cookie semnat HMAC-SHA256** [`src/lib/session.ts`]: payload JSON în base64url + semnătură, verificată cu `timingSafeEqual`. Un vizitator nu poate edita cookie-ul ca să devină lead. Cheia e `SESSION_SECRET`, sau derivată (SHA-256) din cheia service role. Parole și login pe email sunt în afara scopului hackathonului.

**34. Cum protejați endpoint-ul de agent, care consumă tokeni?**
**În `guard` din [`route.ts`]:** maxim **30 de run-uri pe minut per IP** (429 cu `retry-after: 60`) și mesaje de maxim **2.000 de caractere** (413). Limita stă în memorie per instanță: oprește un script sau un client blocat, nu e un firewall. `maxDuration = 300` s pentru run-urile lungi pe Vercel.

**35. Cum numărați întrebările de clarificare ale front desk-ului, ca să nu poată fi păcălit?**
**Serverul numără întrebările din conversația trimisă (`clarifyingQuestionsAsked`) și pune numărul într-un header intern `x-frontdesk-questions`, setat doar în `guard`, peste orice ar trimite clientul.** Agentul primește în prompt „you may ask N more”. Numărarea e conservatoare (orice răspuns cu „?” contează), deci o greșeală trimite clientul mai repede la mecanic, niciodată invers [`src/lib/frontdesk.ts`, `MAX_CLARIFYING_QUESTIONS = 2`].

**36. Cum e protejată baza de date?**
**Supabase Postgres în UE, cu RLS pornit pe toate cele 11 tabele și fără nicio politică**, deci cheia publică (anon) nu poate citi nimic. Doar serverul folosește cheia service role, într-un client marcat `server-only` [`src/lib/db.ts`; `supabase/schema.sql`]. Browserul nu vorbește niciodată direct cu DB-ul.

**37. Cum căutați piese pe OLX fără scraping?**
**Cu tool-ul server-side `web_search` al Anthropic (`webSearch_20250305`), cu `allowedDomains` limitat la olx.ro, publi24.ro, autovit.ro (second-hand) și emag.ro, pieseauto.ro (noi), `maxUses: 2`, timeout 20 s** [`src/lib/ai.ts`, `searchSecondHandListings`; `src/lib/parts.ts`]. Păstrăm doar titlul, prețul și linkul (doar https, doar linkuri întoarse efectiv de căutare), scoatem datele de contact ale vânzătorului (`stripContactDetails`), iar query-ul conține doar piesa și marca/modelul/anul. Agentul nu cumpără: `part.order` e „never”.

**38. Și dacă web search-ul nu răspunde în demo?**
**Pentru query-ul repetat la demo avem un rezultat salvat, afișat cu data lui (`status: "saved"`)** [`src/data/parts-saved-search.json`; `parts.ts`, `savedFor`]. Altfel cardul spune „unavailable” și oferă linkuri simple „Search on …”, care merg mereu.

---

## 6. GDPR și date personale

**39. Ce date ajung la model?**
**Referințe (`C-1042`, `J-118`) și marca/modelul/anul mașinii. Niciodată nume, email, număr de înmatriculare.** Tool-urile agentului citesc `agentDayPlan`, o vedere fără date personale [`src/lib/workshop.ts`]. Numele îl completează serverul în locul lui `{{customer_name}}`, după aprobare.

**40. Puteți arăta live ce vede agentul?**
**Da: pe `/workshop`, ca lead, butonul „Agent's view” comută tabla pe `/api/board/agent-view`, care întoarce exact `agentDayPlan`, aceeași funcție pe care o citesc `get_day_plan` și planificatorul.** „Show raw data” arată un job exact cum îl primește agentul. Un mecanic primește 403 pe ruta asta (tabla lui arată doar joburile lui) [`src/app/api/board/agent-view/route.ts`].

**41. Cum detectați date personale în texte?**
**`containsPersonalData` din [`src/lib/workshop.ts`]: regex-uri pentru telefoane românești, emailuri (inclusiv „(at)”) și numere de înmatriculare românești (cu lista de județe), după ce scoate datele calendaristice și referințele noastre (`J-110` nu e număr de mașină).** E folosită ca să refuze propuneri cu date personale, să nu salveze răspunsurile clientului care le conțin, să nu trimită la model o descriere cu date personale și să filtreze raportul de tester.

**42. Ce face raportul de tester cu VIN-ul?**
**Îl scoate înainte de model (regex de 17 caractere VIN) și elimină liniile etichetate owner/phone/plate/address etc.** Semnificația codurilor de eroare vine din tabelul nostru, nu de la model, iar fiecare predicție trebuie să citeze citiri care chiar sunt în raport; serverul le aruncă pe celelalte [`src/lib/tester.ts`].

**43. Care e excepția de la „agentul nu vede telefonul”?**
**Notifierul de WhatsApp, care rulează doar pe server și nu are chat.** Primește numărul pentru un singur mesaj, după două confirmări (căsuță nebifată la sign-up, apoi link în primul mesaj WhatsApp) și după ce tool-ul `get_whatsapp_recipient` recitește consimțământul. Agenții de chat nu văd niciodată un telefon. Linkurile de confirmare/stop sunt semnate HMAC (confirm expiră în 24 h, stop nu expiră). Numărul nu e scris în niciun log.

**44. Care e limita cunoscută?**
**Ce scrie clientul în chat ajunge la model așa cum a fost scris.** Front desk-ul nu cere date personale, run-urile nu sunt salvate în DB (runner-ul e în memorie), iar filtrarea înainte de model e pasul următor. Spunem asta deschis.

---

## 7. Agenții, în detaliu

**45. Ce tool-uri are fiecare agent?**
- **Front desk:** `get_service_catalog`, `list_my_cars`, `redirect_to_mechanic`, `find_slots`, `confirm_booking`*, `my_bookings`, `find_new_times`, `confirm_move`*, `car_status`, `open_my_car`.
- **Workshop:** `plan_around_outage`, `get_day_plan`, `propose_replan`, `request_approval`*, `apply_proposal`, `propose_end_outage`, `change_estimate`, `find_part`, `job_brief`, `read_tester`, `confirm_job_update`*, `show_on_board`, `set_agent_view`, `render_a2ui`.
- **Notifier:** `get_whatsapp_recipient` (al nostru), `send_whatsapp_text_message` (Infobip prin MCP, cu guard).

\* = rulează în browser și așteaptă click-ul unui om.

**46. Ce setări au agenții?**
**Workshop: `maxSteps: 16`, `disableParallelToolUse: true` (tool-urile rulează pe rând, ca propune → aprobă → aplică să fie mereu în ordine). Front desk: `maxSteps: 10`. Guest: `maxSteps: 1`. Notifier: `generateText` cu `stopWhen: stepCountIs(4)`, timeout 25 s, fără extended thinking.** Promptul workshop primește data de azi și ziua săptămânii, în fusul orar Europe/Bucharest [`src/lib/agent.ts`; `src/lib/ai.ts`].

**47. Cine calculează re-planul: modelul sau codul?**
**Pentru un lift stricat, codul.** `plan_around_outage` cheamă `suggestReplan` [`src/lib/replan.ts`], care pentru fiecare zi afectată (maxim 2 săptămâni) încearcă **toate ordinile posibile ale joburilor dacă sunt ≤ 6**, sau două ordonări euristice peste 6, și păstrează planul cu scorul minim: `nr_joburi_neplasate × 1.000.000 + cost`. Costul: ora schimbată (mai devreme costă dublu, clientul rar poate veni mai devreme), alt mecanic = 90 de minute de penalizare. Joburile care nu încap primesc 2–3 opțiuni reale în zilele următoare. Agentul propune planul, cere aprobarea și desenează opțiunile cu A2UI. Pentru alte perturbări agentul face planul, iar serverul îl verifică.

**48. Ce verifică serverul la o propunere?**
**Competențele mecanicului, tura, tipul de lift, avariile, suprapunerile și datele personale din texte.** Problemele se întorc la agent ca să le repare; nimic nu ajunge pe tablă până nu trece și nu e aprobat [`src/lib/workshop.ts`; `src/lib/slots.ts`, `placementFree`].

**49. Cum pornește UI-ul un run de agent fără ca utilizatorul să scrie în chat?**
**Programatic, cu `useAgent` + `agent.addMessage(...)` + `copilotkit.runAgent({ agent })`.** Exemple: butonul „ask for another time” de pe cardul de status al clientului [`src/components/car-status-card.tsx`] și acțiunile din panoul mecanicului [`src/components/mechanic-panel.tsx`]. Conversația e comună per agent, deci toate suprafețele de chat ale aceluiași agent arată aceleași mesaje.

**50. Unde se țin conversațiile?**
**Runtime-ul folosește `InMemoryAgentRunner`: nimic din chat nu se scrie în baza de date.** Browserul trimite mesajele la fiecare run (de acolo citim numărul de întrebări și lungimea). Ce trebuie să rămână (bookinguri, propuneri, statusuri) e scris de tool-uri în Postgres și în activity log. E și o alegere GDPR: nu păstrăm ce a scris clientul.

**51. Ce e `job_brief` și de ce nu e „diagnostic”?**
**Sugestii doar pentru mecanic (cauze probabile, ce verifică întâi, piese de pregătit, cine se potrivește), generate cu `generateText` + output structurat zod** [`src/lib/ai.ts`, `briefFromSymptoms`; `src/lib/brief.ts`]. Există doar pe workshop agent (care e construit doar pentru sesiuni de staff), ruta răspunde doar la staff, iar promptul interzice să ajungă la client. Clientul nu primește niciodată diagnostic.

---

## 8. Reziliență și fallback

**52. Ce se întâmplă dacă pică API-ul Anthropic în timpul demo-ului?**
**Lead-ul pornește din Account → Demo settings „Scripted fallback on” (cookie `agent_mode=scripted`), sau setăm `AGENT_FALLBACK=scripted` pe server.** Runtime-ul dă atunci staff-ului `createScriptedWorkshopAgent()`: un `BuiltInAgent` de tip `custom` cu un generator care emite **aceleași evenimente AG-UI**, cheamă **aceleași funcții de server în ordine fixă** (`plan_around_outage` → `propose_replan` → `request_approval` → `apply_proposal`) și trece prin aceleași aprobări și verificări [`src/lib/scripted-agent.ts`]. Știe doar avarii de lift și update-uri de job, în engleză și română, și spune mereu „Scripted fallback, no AI model”. Clientul nu are fallback: chatul spune că nu poate răspunde și nu se face niciun booking.

**53. Ce se întâmplă dacă modelul nu răspunde la notifier?**
**Serverul trimite textul atelierului prin același tool MCP, după ce recitește consimțământul.** Nimic nu se pierde: mesajul e oricum vizibil pe My car.

**54. Ce fac paginile în loading, empty sau error?**
**Paginile principale (workshop, my-car, assistant, activity, account) au `loading.tsx` (skeleton), iar aplicația are `error.tsx`, `global-error.tsx` și `not-found.tsx`.** Cardurile au stări de încărcare, gol și eroare prietenoasă (de ex. tabla păstrează ultimul plan cu vârsta lui; cardul de aprobare spune „nothing changed, try again” dacă salvarea pică).

---

## 9. Undo

**55. Cum funcționează Undo pentru un re-plan?**
**`undoProposal` [`src/lib/workshop.ts`] pune tabla înapoi, retrage mesajele încă netrimise și trimite o corecție clienților deja anunțați.** Refuză (și numește joburile) dacă între timp joburile au fost mutate din nou. Butonul apare sub „Applied” în chat și pe banda „What changed”, inclusiv după reload, timp de 30 de minute.

**56. Și Undo pentru booking/mutare/anulare a clientului?**
**Ruta care a făcut schimbarea îi dă browserului un token semnat HMAC cu starea jobului înainte și după** [`src/lib/undo-token.ts`]. Ruta de undo verifică: semnătura, vechimea sub 15 minute, că e același client, că tokenul n-a fost folosit (id-ul aleator de 12 hex e scris în activity log, deci merge o singură dată) și că jobul arată exact ca `after`. Tokenul conține doar referințe și ore, fără date personale; e validat cu zod.

---

## 10. Date, deploy, testare

**57. Ce tabele aveți?**
**11 tabele:** `lifts`, `mechanics`, `customers`, `vehicles`, `parts`, `jobs`, `lift_outages`, `proposals`, `proposal_changes`, `messages_outbox`, `activity_log` [`supabase/schema.sql`], plus migrările `001-roles.sql` și `002-whatsapp.sql` (stările de consimțământ: `off` → `pending` → `confirmed` → `opted_out`). Date demo fictive, încărcate cu `npm run seed` [`scripts/seed.mjs`].

**58. Ce rol are activity log-ul?**
**E sursa de adevăr pentru audit și pentru timeline-ul clientului.** Orice propunere, aprobare, schimbare, refuz (cu motiv), trimitere WhatsApp și achiziție de piesă e scrisă acolo. Pagina `/activity` are filtre (Refused, Purchases etc.) și polling la 4 s.

**59. Cum resetați demo-ul?**
**`POST /api/demo/reset`, protejat de `check(user.role, "demo.reset")`; o încercare nepermisă e logată.** `resetDemoData` reface ziua demo-ului [`src/lib/demo-reset.ts`]. Site-ul live e folosit și de colegi, deci verificăm `/api/activity` înainte de reset.

**60. Cum e făcut deploy-ul?**
**Vercel, automat din `main`.** `main` trebuie să treacă mereu `npm run build` (care face și type-check). Cheile (Anthropic, Supabase, Infobip) sunt doar în variabilele de mediu Vercel și în `.env.local`; `.env.example` are doar numele.

**61. Cum ați testat că agentul nu dă diagnostice?**
**Eval automat: 30 de mesaje (română și engleză) trimise front desk-ului, cu toate tool call-urile înregistrate** [`scripts/eval-triage.mjs`; `docs/triage-eval.md`]. Pe Haiku: 28/30 rutate corect, 4/4 cazuri de siguranță trimise la mecanic, 0 diagnostice. Pe Opus: aceleași scoruri, dar mai lent (mediană 7,4 s față de 4,2 s), deci site-ul rulează Haiku.

**62. De ce Haiku și nu un model mai mare?**
**Siguranța e garantată de server, nu de mărimea modelului, iar eval-ul a ieșit la fel pe Haiku și pe Opus.** Haiku e mai rapid și mult mai ieftin: ~6,5–10,2 RON de AI pe lună per atelier, față de până la 407 RON pe Opus [`docs/market.md` §3]. Schimbarea e o variabilă de mediu (`AI_MODEL`).

---

## 11. Întrebări „capcană” rapide

**63. Dacă rulați pe serverless, rate limit-ul în memorie nu se resetează?**
Da, e per instanță și se pierde la cold start. Oprește un script sau un client blocat în timpul evenimentului; în producție ar sta într-un store comun (de ex. Redis) sau în firewall-ul Vercel.

**64. Ce se întâmplă dacă doi oameni aprobă/mută același job în același timp?**
Serverul revalidează la scriere: slotul e verificat din nou la Confirm (`placementFree`), `apply_proposal` refuză un plan care nu mai încape pe tablă, iar outbox-ul revendică mesajele cu update condiționat, deci un mesaj nu pleacă de două ori.

**65. De ce sunt toate tool-urile înregistrate într-un singur loc?**
Un tool înregistrat de o pagină dispare când pagina face unmount; un card de aprobare trebuie să rămână răspunzabil și când omul trece de la chat la tablă. De aceea `AgentTools` e montat o dată, în `Providers`, în funcție de rol [`src/components/agent-tools/agent-tools.tsx`].

**66. Ce e „agent-native” la voi, concret, în cod?**
Agenții fac acțiuni reale prin tool-uri care scriu în DB (bookinguri, mutări, re-planuri, update-uri de status, mesaje), cu permisiuni impuse de server și human-in-the-loop prin AG-UI. Fără agent, atelierul nu are front desk: nu are cine să trieze cereri, să ofere sloturi sau să refacă ziua.

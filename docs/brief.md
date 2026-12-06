# PoliHack v.20 — brief

## Theme, word for word

**WebDev with AI: Build an Agent-Native Web Application**

**1. The Challenge**
Build a web application in which **AI agents are an essential part of the architecture and the user experience**, not just a chatbot added to a classic application.
The goal is to solve a real problem by effectively replacing one or more application usage workflows that heavily consume various user resources.
**The domain is up to the team:** education, healthcare, automotive, environment, productivity, commerce, or any other domain.

**2. What Agent-Native applications mean?**
Applications designed from the ground up so that one or more AI agents can interpret goals, use tools, execute actions, and collaborate with the users or with each other, under clearly defined permissions.

**3. Mandatory Requirements**
- **Purpose:** Define the problem and how it is solved conventionally, and how the user can solve it with the help of an agent-native application.
- **Capability Mapping:** Create a table for the application's capabilities, indicating which capabilities can be exercised by both agent and user and which only by the regular user. Another important topic is to map the rights and roles for each user and agent in this table.
- **Agent Execution:** Implement at least one agent that performs a real, demonstrable action, not just generating text responses (e.g., performs a CRUD operation in the application, HITL, a complete workflow, etc.).
- **Interoperability:** Functionally integrate at least 2 of the **AG-UI, A2UI, A2A, or MCP (via MCP Apps)** protocols and explain their role in the app.

**Added by the organizers on Friday evening:** GDPR — agents should not save clients' personal information.

**Tip from the organizers:** the agentic workflow inside the application must work properly, or the project scores 0.

## Judging weights (announced by the organizers)

| Criterion | Weight |
| --- | --- |
| Technical | 50% |
| Pitch | 25% |
| Validation | 12.5% |
| Market side | 12.5% |

## Schedule (Romania time)

| When | What |
| --- | --- |
| Fri Dec 4, 17:00 | Hacking starts |
| Sun Dec 6, 14:05 | Technical demo (5 minutes, Q&A included) |
| Sun Dec 6, 17:00 | Hacking ends: code on GitHub |
| Sun Dec 6, 17:30 | Pitch (5 minutes + 2 minutes Q&A) |

Our internal milestones: Gate 1 Fri 23:30 (first approved agent write, live), Gate 2 Sat 14:00 (demo path on the deployed URL), no feature freeze on Saturday night (team lead's call, Sat 18:00: keep building, `main` stays demo-ready), demo freeze Sun 12:30, final push Sun 16:00.

## Decisions

- **Idea:** an agent-native website for an auto repair workshop, with no front-desk advisor. Customers describe their problem online; the agent books simple catalog jobs and redirects anything complex or vague to a mechanic, never guessing a diagnosis. When a lift, a mechanic or a parts delivery falls through, the agent re-plans the day and the lead mechanic approves.
- **Judges' feedback (Fri evening):** AI can misdiagnose problems described in natural language, so the agent must recognise when the risk of misinformation is too high and hand over to a mechanic. Suggested for later: help mechanics find the cheapest or closest second-hand parts. (Sat Dec 5: the workshop agent now searches our stock, new offers on eMAG and PieseAuto and second-hand ads on OLX, Publi24 and Autovit, and links out; it never orders.)
- **Protocols:** AG-UI and A2UI. Since Sat Dec 5 (#185) also MCP: the WhatsApp notifier agent uses Infobip's hosted WhatsApp MCP server (one tool, behind a guard). Not MCP Apps; A2A is not used.
- **Stack:** Next.js 16 (App Router, TypeScript, Tailwind, shadcn), CopilotKit (built-in agent), Claude through the Anthropic API, Supabase Postgres (EU region, Ireland), Vercel.
- **Permissions:** one file, `capabilities.ts`, is enforced by the server. Since Sat Dec 5 (#88) the table and how each rule is enforced are in [`capabilities.md`](capabilities.md), not on a page of the site.
- **GDPR:** the agent works only with references (job and customer IDs). Names, emails and number plates never reach the model, and all demo data is fictional. It sees a phone number only for WhatsApp updates the customer confirmed twice and can stop at any time: the server-side notifier gets it for one send (#185), and the chat agents never do.
- **WhatsApp updates (Sat Dec 5, #185):** a paid add-on the workshop pays for (the 699 RON plan instead of 499); customers get it free.
- **Positioning (Sat Dec 5):** "Claude Code, but for the auto workshop": an agent that works inside the workshop's own tools, asks permission before it changes anything, and can undo. We say it on deck slide 4, and it is at the top of [`pitch-deck.md`](pitch-deck.md).

## Open questions for the organizers

- [ ] Judging criteria and their weights
- [ ] Who the judges are
- [ ] GDPR: is the concern what the agent stores, what is sent to the model, or both?
- [ ] Where the mandatory items must appear (app, README, deck)
- [ ] When the deck upload form closes
- [ ] Whether the demo runs on our own laptop and may use the deployed URL

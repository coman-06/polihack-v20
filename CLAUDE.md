# PoliHack v.20 — team repo instructions for Claude

This repo belongs to a team in the **WebDev with AI** category of PoliHack v.20 (48-hour hackathon, Dec 4–6, 2026). Several teammates each use their own Claude Code on their own laptop. Follow this file in every session. When this file changes on `main`, tell your human to pull and start a new Claude Code session, so you load the new version.

## Status and hackathon rules
- **The hackathon is running (Fri Dec 4 17:00 to Sun Dec 6 17:00).** The theme, the mandatory requirements and the schedule are in `docs/brief.md`. Read it once per session.
- Each team member must be able to explain their own contribution (Art. 6.2). Keep commits and PRs honest and attributed.

## The app
An agent-native website for an auto repair workshop, with **no front-desk advisor**:
- **Customers** describe their car problem on the website, pick a slot and follow their car on a "my car" page.
- The **agent** does the front desk's work. A simple problem that matches the service catalog gets a price range and free slots. **A complex or vague problem gets no diagnosis and no price:** the agent redirects it to a mechanic and offers a diagnostic appointment (the judges' feedback: never risk misinformation).
- **Mechanics** see their own jobs, take diagnostic appointments and report disruptions ("Lift 2 is down"). The agent re-plans the affected jobs, and the **lead mechanic** approves. Affected customers see their new time and can ask for another.

Rules, enforced in code:
- **GDPR:** the agent never receives customers' personal data (names, phone numbers, emails, number plates). Agent tools return references (`C-1042`, `J-118`) and make/model/year only. All demo data is fictional. **One exception:** the server-side notifier agent (`src/lib/notifier.ts`) receives a customer's phone number for one WhatsApp update, and only after the customer confirmed twice (#185). The chat agents never see a phone number.
- **Permissions:** `src/lib/capabilities.ts` is the single table of who may do what (customer, mechanic, lead mechanic, agent). The server enforces it; `docs/capabilities.md` describes it.

## Roles
- **Team lead (`coman-06`)**: their Claude is the orchestrator. It creates task issues, reviews and merges PRs, owns the shared AI module, shared types, dependencies and deploys.
- **Teammates**: each teammate's Claude is a worker. It takes tasks from GitHub issues assigned to its human and delivers them as PRs (protocol below).

## Stack
- **Next.js 16.5** (App Router, TypeScript, Tailwind 4), React 19. Cache Components is **off** (it conflicts with CopilotKit); keep the `turbopack` block in `next.config.ts`, it loads Tailwind.
- **UI kit:** shadcn (`base-nova` style, Base UI primitives, lucide icons) in `src/components/ui/`. `cn()` comes from the `cn` package via `src/lib/utils.ts`; don't replace it.
- **Agent:** CopilotKit 1.91 (`@copilotkit/react-core/v2`, `@copilotkit/runtime/v2`), its `BuiltInAgent`, speaking AG-UI. A2UI for agent-built UI. Pinned versions; don't upgrade.
- **Model:** Claude through `src/lib/ai.ts` (the shared AI module). `AI_MODEL` picks the model.
- **Validation:** `zod` 3.25 (CopilotKit needs zod 3; don't import zod 4 APIs).
- **Hosting:** Vercel, deployed from `main`.

**Folder layout:**
- `src/app/page.tsx`: the home page; `src/app/workshop/`: the board (staff); `src/app/my-car/`: the customer's bookings
- `src/app/assistant/`: the Assistant tab, the full-page chat (customer: `frontdesk` agent; staff: `workshop` agent)
- `src/components/agent-tools/`: **the only place chat tools are registered.** It is mounted once at the root, by role, and calls every hook that registers a tool card, frontend tool, approval card or suggestion (those hooks may live in other component files, e.g. `car-status-card.tsx`). Never call `useFrontendTool`, `useRenderTool`, `useHumanInTheLoop`, `useConfigureSuggestions` or such a hook from a page view: a tool registered by a page disappears when the page unmounts.
- `src/app/api/copilotkit/[[...slug]]/route.ts`: the agent runtime (team lead only)
- `src/lib/ai.ts`: the shared AI module (team lead only)
- `src/components/ui/`: shadcn components
- `docs/brief.md`: theme, requirements, schedule, decisions

**Commands:**
- install: `npm ci`
- dev: `npm run dev` (http://localhost:3000)
- build: `npm run build` (also type-checks)
- lint: `npm run lint`

**Env:** copy `.env.example` to `.env.local` and ask the team lead which values you need. You need your own `ANTHROPIC_API_KEY` only if your issue runs the agent; ask the team lead.

## Rules for every session
- **Look up current docs before writing library or framework code.** Use Context7 (`resolve-library-id`, then `query-docs`); training data may be outdated.
- **All AI provider calls go through the shared AI module** (`src/lib/ai.ts`). Never call a model provider directly from pages or components.
- **Never commit secrets.** Keys live only in local env files, which are ignored. `.env.example` lists variable names only.
  - If GitHub push protection rejects a push because of a secret, **never bypass it**. Remove the key from the commit and tell your human, who tells the team lead to rotate the key.
- **Don't add dependencies yourself.** Ask on the issue; the team lead adds them, so the lockfile has one owner. After pulling, if `package-lock.json` changed, run `npm ci` (not `npm install`).
- **Touch only the files your issue lists under "Files you own".** If you need anything else, ask on the issue.
- **Import paths must match file-name case exactly.** Windows and macOS ignore case; the Linux build server doesn't.
- **`main` must always build and deploy.** Unfinished work stays on your branch.
- **Never commit screenshots or other large binaries.** If a screenshot helps, ask your human to drag it into the PR on github.com.

## Priorities and quality bar
We're judged on a 5-minute live demo and a 5-minute pitch. Everything serves that:
- **The demo path comes first.** The issue tells you how your task fits into it. Make it work end to end before making it fancy.
- **No blank or broken screens, ever.** Every UI you build needs:
  - a loading state (skeletons, or streaming for AI output)
  - an empty state
  - a friendly error state
  If an AI call fails, fall back to the demo data the AI module provides.
- **Polish is part of done.** For UI tasks, use the Impeccable skill (`/impeccable polish`, `harden`, `adapt` for mobile) on your screens before opening the PR. Use shadcn components where the stack is React-based.
- **Realistic sample data**, never lorem ipsum.
- **Speed over ceremony.** No big abstractions, no refactors outside your task, no test suites unless the issue asks.
- **Stuck for more than 20 minutes?** Comment on the issue with what you tried and what you need, then move on.

## Team task protocol (workers)

**On Windows, run every `git` and `gh` command with the Bash tool (Git Bash), never PowerShell.** PowerShell drops an unquoted `@me` and rejects `&&`. Always write `"@me"` in quotes. Run one command per line.

**Hard rules:**
- never push to `main`
- never merge PRs
- never force-push
- never bypass push protection
- one Claude session per clone

### "next task"
When your human says **"next task"**:

1. **Pick a task.** Run:
   ```
   gh issue list --assignee "@me" --label ready --state open
   ```
   Take the lowest-numbered issue whose "Depends on" issues are all closed. If there is none, tell your human and stop. Right before starting, run `gh issue view <n> --json labels,assignees`. If it's no longer `ready` or no longer assigned to you, pick another.

2. **Claim it:**
   ```
   gh issue comment <n> --body "Starting"
   gh issue edit <n> --remove-label ready --add-label in-progress
   ```

3. **Get a clean branch:**
   - If `git status` shows uncommitted changes, stop and ask your human.
   - Run `git switch main`, then `git pull --ff-only`. If `package-lock.json` changed, run `npm ci`.
   - Run `git ls-remote --heads origin "feat/<n>-*"`. If a branch for this issue exists, `git switch` to it and continue from it. Otherwise run `git switch -c feat/<n>-<short-slug>`.

4. **Implement only within the issue's "Files you own".** If you need to change anything else, add a dependency, or change shared types or the AI module, stop and comment on the issue explaining what you need.

5. **Verify before opening a PR,** following the issue's "How to verify":
   - the build passes
   - no runtime errors
   - the flow works in the browser

6. **Open the PR:**
   ```
   git push -u origin HEAD
   gh pr create --base main --title "<issue title> (#<n>)" --body "Closes #<n>. <what changed, and how you verified it>"
   gh issue edit <n> --remove-label in-progress --add-label review
   ```

7. **Tell your human the PR is up,** with its URL. The team lead reviews and merges.

### Other situations
- **"fix PR #<m>" (changes requested):**
  1. Run `gh pr view <m> --comments`, then switch to the PR's branch and `git pull`; the team lead may have pushed fixes.
  2. Make the changes and re-verify.
  3. `git push`, then `gh pr comment <m> --body "Updated"`.
  4. Never open a second PR for the same issue.
- **Conflicts, or `main` changed near your code:**
  1. `git fetch origin`, then `git merge origin/main` (merge, not rebase, so no force-push is needed).
  2. Resolve the conflicts, rebuild, then `git push`.
  3. If the conflicts touch files you don't own, stop and ask.
- **Blocked:**
  1. Comment on the issue with exactly what you need.
  2. Run `gh issue edit <n> --remove-label in-progress --add-label blocked`.
  3. Tell your human, then go to the next ready issue.
- **"pause", or you're about to run out of usage or time:**
  1. Commit with the message `wip: #<n> <what>`, then `git push -u origin HEAD`.
  2. Comment on the issue what's done and what's left, and leave it `in-progress`.
- **After your PR is merged:**
  ```
  git switch main
  git pull --ff-only
  git branch -D feat/<n>-<slug>
  git fetch --prune
  ```

### "keep going"
When your human says **"keep going"**, repeat "next task" until no ready issues are left, then stop and report what you did.

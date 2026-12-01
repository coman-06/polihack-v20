# PoliHack v.20 — team repo instructions for Claude

This repo belongs to a team in the **WebDev with AI** category of PoliHack v.20 (48-hour hackathon, Dec 4–6, 2026). Several teammates each use their own Claude Code on their own laptop. Follow this file in every session.

## Status and hackathon rules
- **Before kickoff (Fri Dec 4) this repo holds only setup files.** All project code must be written during the event (regulations, Art. 5.3), so never add project code before kickoff.
- Each team member must be able to explain their own contribution (Art. 6.2). Keep commits and PRs honest and attributed.

## Roles
- **Team lead (`coman-06`)**: their Claude is the orchestrator. It creates task issues, reviews and merges PRs, owns the shared AI module, shared types, dependencies and deploys.
- **Teammates**: each teammate's Claude is a worker. It takes tasks from GitHub issues assigned to its human and delivers them as PRs (protocol below).

## Stack
**Decided at kickoff.** The team lead fills this section in with the framework, folder layout and commands (install, dev, build, lint/typecheck). Until then there is nothing to build.

## Rules for every session
- **Look up current docs before writing library or framework code.** Use Context7 (`resolve-library-id`, then `query-docs`); training data may be outdated.
- **All AI provider calls go through the shared AI module** (path set at kickoff). Never call a model provider directly from pages or components.
- **Never commit secrets.** Keys live only in local env files, which are ignored. Commit an env example file with variable names only.
- **Don't add dependencies yourself.** Ask on the issue; the team lead adds them, so the lockfile has one owner.
- **Touch only the files your issue lists under "Files you own".** If you need anything else, ask on the issue.
- **`main` must always build and deploy.** Unfinished work stays on your branch.
- Small commits, clear messages, pull `main` often.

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

When your human says **"next task"**:
1. Run `gh issue list --assignee @me --label ready --state open`. Take the lowest-numbered issue whose "Depends on" issues are all closed. If there is none, tell your human and stop.
2. Comment `Starting` on the issue, then swap labels: `gh issue edit <n> --remove-label ready --add-label in-progress`.
3. `git switch main && git pull`, then `git switch -c feat/<n>-<short-slug>`.
4. Implement **only within the issue's "Files you own"**. If you need to change anything else, add a dependency, or change shared types or the AI module, stop and comment on the issue explaining what you need.
5. Verify before opening a PR, following the issue's "How to verify":
   - the build passes
   - no runtime errors
   - the flow works in the browser
6. Push the branch and open a PR that follows the PR template:
   `gh pr create --base main --title "<issue title> (#<n>)" --body "Closes #<n> ..."`
   Then swap the issue's label `in-progress` → `review`.
7. Tell your human the PR is up, with its URL. **Never merge PRs.** The team lead merges.

Other situations:
- **Blocked:** comment on the issue with exactly what you need, swap the label to `blocked`, tell your human, then go to the next ready issue.
- **Changes requested on your PR:** fix them on the same branch, push, and comment on the PR when done.
- **Running low on usage or time:** commit and push your work in progress to the branch, comment progress on the issue, and tell your human.
- **`main` moved under you:** `git pull --rebase origin main` on your branch before pushing. If conflicts touch files you don't own, stop and ask.

When your human says **"keep going"**, repeat "next task" until no ready issues are left, then stop and report what you did.

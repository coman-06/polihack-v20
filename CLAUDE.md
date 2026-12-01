# PoliHack v.20 — team repo instructions for Claude

This repo belongs to a team in the **WebDev with AI** category of PoliHack v.20 (48-hour hackathon, Dec 4–6, 2026). Several teammates each use their own Claude Code on their own laptop. Follow this file in every session. When this file changes on `main`, tell your human to pull and start a new Claude Code session, so you load the new version.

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

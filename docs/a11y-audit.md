# Accessibility audit: the public pages

Issue #36, Sat Dec 5, 2026. Pages: `/`, `/how-it-works`, `/capabilities`, `/activity` (signed in as Lead mechanic) and `/sign-in`. The chat pages (`/request`, `/my-car`, `/workshop`) are out of scope.

> **Note, Sat Dec 5, 2026 (#88, #95):** `/how-it-works` and `/capabilities` were removed after this audit; their content is now in [`how-it-works.md`](how-it-works.md) and [`capabilities.md`](capabilities.md) on GitHub, so their rows below are history. `/request` became the Assistant tab, `/assistant`. The findings for `/`, `/activity` and `/sign-in` describe those pages as audited; changes made to them since were not re-audited.

## How we checked

- **axe-core** (the copy already in `node_modules`, no new dependency) injected with Playwright, rules tagged `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `best-practice`, at **1280 px and 375 px**. First on the live site (before the fixes), then on this PR's Vercel preview (after).
- **Keyboard walk** with Playwright: Tab through every page, record each focus stop and check it shows a focus ring (outline or ring). Also pressed **Enter** and **Space** on a sign-in button and checked that the sign-in request goes out.
- **Headings:** listed every `h1`–`h4` inside `main` per page.
- **375 px:** a visual check of every page and `scrollWidth == clientWidth` (no sideways scrolling of the page).

## Findings

| Page | Issue | WCAG | Severity (axe) | Status |
| --- | --- | --- | --- | --- |
| `/capabilities` | The "Never" badge's red text on its pink tint was 4.0:1 (9 badges) | 1.4.3 Contrast (minimum) | Serious | **Fixed:** `text-red-700` (dark mode `text-red-300`) instead of the `destructive` token, in `capability-table.tsx` |
| `/capabilities` (375 px) | The table scrolls sideways on a phone, but its scroll area couldn't be reached with the keyboard | 2.1.1 Keyboard | Serious | **Fixed:** the table now sits in its own scroll region with `tabIndex={0}`, `role="region"`, the name "Capabilities table" and a focus ring. The column headers also got `scope="col"` (rows already had `scope="row"`) |
| `/how-it-works` | Grey detail text in the diagram's blue "Database" box was 4.44:1 | 1.4.3 Contrast (minimum) | Serious | **Fixed:** the diagram's box details use `neutral-600` (`neutral-300` in dark mode), in `architecture-diagram.tsx` |
| All pages, local dev only | `region` and `label-content-name-mismatch` on Next.js's dev overlay and CopilotKit's web inspector | 1.3.1, 2.5.3 | Moderate / serious | **Left:** these elements exist only in `npm run dev`; they aren't in the production build, and neither shows up on the live site or the preview |
| `/` | No findings | | | Headings h1 → h2 → h3, no skips. 12 focus stops at 1280 px, all with a visible ring |
| `/how-it-works` | No other findings | | | One h1, then h2 per section. 18 focus stops, all with a ring |
| `/sign-in` | No findings | | | h1 → h2 (Customers, Workshop staff) → h3 (Create an account). Form fields have labels and inline errors (from #23). Enter and Space both trigger the sign-in buttons |
| `/activity` | No findings | | | Checked signed in as Lead mechanic |

Nothing critical was found. After the fixes, the PR's preview has **zero serious or critical findings** on these five pages at both widths (results in the PR).

## Not changed

- No copy changes and no layout changes, as the issue asks.
- `src/components/ui/table.tsx` (the shadcn wrapper that caused the keyboard finding) isn't in this issue's files, so the capability table now uses its own wrapper instead of editing the shared component. Nothing else in the app uses `<Table>` today; if something does later, it gets the same keyboard problem on narrow screens.

---
name: run-app
description: Use to launch the Listo PWA and look at it in a real browser: after any UI change under src/, when asked to run, start, screenshot or check the app, or to confirm a story works beyond its tests. Covers starting the Vite dev server or the production preview (needed for the service worker and offline), useful routes, seeding IndexedDB from a backup file, faking the date, mobile/iPhone/exact-viewport/dark/greyscale/reduced-motion/offline checks, axe scans, keyboard and click checks, comparing with the design, and reading screenshots and the accessibility tree with the bundled look.mjs script.
---

# Run and look at the app

E2E tests prove the journeys they cover. They don't prove a view looks right at 360 px, reads well with a screen reader, or works in dark mode. Use this skill to **look**. It works headless, with no browser tools: `look.mjs` drives Playwright, which the repo already depends on (from LST-01).

Before LST-01 is merged there is no app to run: say so and stop.

## 1. Start the app

**Dev server** (fast reload; no service worker), as a **background** command from the repo root:
```sh
npm run dev -- --port 5173 --strictPort
```
**Production preview** (service worker, offline, the real CSP headers): needed for `--offline`, PWA, install and header checks:
```sh
npm run build && PORT=4173 npm run preview -- --strictPort
```
Wait until it answers (no `sleep`):
```sh
curl -s -o /dev/null -w "%{http_code}\n" --retry 30 --retry-connrefused --retry-delay 1 http://localhost:5173/
```
`200` means ready. If the port is taken, another server is probably running: reuse it, or use another port and pass `--base`. In a worktree, use a unique port (`5200 + story number` for dev, `4200 + story number` for preview).

**Stop it when you're done** (stop the background task). Servers started in a git worktree outlive the worktree and block the port. Before finishing:
```sh
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(5173|4173|5[0-9]{3}|4[0-9]{3}) ' || echo "no servers"
lsof -p <pid> -a -d cwd      # whose is it?
```
Stop one only if its folder is your checkout or worktree; otherwise leave it and mention it.

Browsers missing: `npx playwright install chromium` (and `webkit` for `--iphone`).

## 2. Look at pages

```sh
node .claude/skills/run-app/look.mjs [options] <route> [<route> ...]
```
Routes are history-mode paths: `/`, `/library`, `/lists/list-active`, `/import#1.<code>`. For each route it prints the final URL, the `data-theme` attribute, the screenshot path (full-page PNG) with a `.aria.yml` accessibility tree next to it, the focused element, the first 60 lines of the tree, and **problems**: console errors/warnings (including CSP violations), page errors, failed requests, and **any request to another origin** (PLAN §14.1 forbids them). Exit code 1 if there were problems.

**Open each screenshot with the Read tool and actually look at it.** Check layout, overflow, truncation with ellipsis, contrast, 44 px targets, and that ticked/disabled states differ without colour.

| Option | Use it to check |
|---|---|
| `--viewport 360x640` | the smallest phone (PLAN §8.1); **always** for UI changes |
| `--viewport 800x900` | navbar range (768–1023 px): top navbar, in-page header, still one 720 px column |
| `--viewport 1280x820` | desktop (≥ 1024 px): navbar, Lists card grid, list build + library column, Library master-detail, centred dialogs |
| `--mobile` / `--iphone` | Pixel 7 (Chromium) / iPhone 14 (WebKit) with touch; Safari-specific layout and safe areas |
| `--dark` | dark theme (the default theme follows the system) |
| `--reduced-motion` | nothing animates |
| `--grayscale` | states still distinguishable without colour |
| `--seed <file>` | load data from a Listo backup file into IndexedDB first (see 3) |
| `--date 2026-12-09` | fixed clock: default list names ("Shopping 9 Dec"), backup reminder (30 days), archive dates |
| `--click "button=Add from library"` | open a sheet, menu or dialog by role and name before the screenshot (e.g. `button=Menu` for the nav panel below 768 px); repeatable |
| `--keys Tab,Tab,Enter` | keyboard paths; reports what has focus |
| `--offline` | loads online, waits for the service worker, reloads offline; needs `--base http://localhost:4173` |
| `--axe` | axe WCAG 2.1 A/AA; serious/critical count as problems |
| `--out <dir>` | screenshot folder: the session scratchpad, never the repo |
| `--base <url>` | another server (preview on 4173, a worktree's port) |

## 3. Routes and test data

| Route | What it shows |
|---|---|
| `/` | Lists: empty state without data; lists, banners (backup reminder with `--date` ≥ 30 days after the seed's data) |
| `/lists/list-active` | build mode with the seed: grouped view (Dinner, Breakfast, "Fruit/Veg" orphan group, Other), merged Parmesan ×2 with two sources, a long note |
| `/lists/list-active/shop` | shopping mode: one ticked item in "In cart", progress "1 of 6" |
| `/lists/list-empty` | an empty active list |
| `/lists/list-archived` | archived read-only view; `/lists/list-archived/shop` must redirect |
| `/archive` | archived lists |
| `/library`, `/library/sec-dinner`, `/library/sec-empty` | library; a section with subsections; an empty section |
| `/import`, `/import#1.<code>` | import page; a share link arriving (get a code from the share sheet's Copy link, or the codec tests' fixtures) |
| `/import#1.garbage` | must show "This code couldn't be read. Ask for a new one." |
| `/settings` | backup, theme, install help, delete all data, about |
| `/lists/does-not-exist`, `/nope` | "This list no longer exists." / not-found view |

**Seed data:** `.claude/skills/run-app/fixtures/sample-backup.json` is an invented backup (PLAN §10.1 format) with the IDs used above: 4 sections (one empty), 2 subsections, Unicode and emoji names, an orphan source "Fruit/Veg", an ad-hoc item with a long note, an empty list and an archived list. Use it with `--seed`. For other states, copy it to the session scratchpad and edit the copy; never edit user-facing fixtures in `tests/`. Seeding writes straight into IndexedDB (no validation), so keep records valid against PLAN §5.1. Use `--seed` with a file whose `data` tables are empty to get a first visit after earlier seeding. Theme: use `--dark` (system) or set it in Settings with `--click`.

Camera scanning, the install prompt, the share sheet and wake lock can't be checked headless: they're on the manual checklist (PLAN §15.3). Say so instead of claiming them.

## 4. What to check for a UI change

- **Renders right:** `--viewport 360x640` and `--viewport 1280x820` screenshots read and inspected, light and `--dark`; nothing overlaps, overflows or is cut off; long names and notes truncate with an ellipsis.
- **No problems:** `problems: none` on every route you touched (no console errors, no CSP violations, no other-origin requests).
- **Accessible:** the tree names every control ("Add Rice", "Increase quantity of Rice", "More actions for Dinner"); one `h1` per view; toasts appear as `status`.
- **Keyboard:** reach and use the feature with `--keys` only (Enter adds, Escape closes, Move up/down in menus); focus is visible in the screenshot.
- **Without colour:** `--grayscale` still shows ticked, disabled and error states.
- **Motion:** with `--reduced-motion`, nothing animates.
- **States:** empty, one item, many items (seed), archived, error; sheets and menus opened with `--click`.
- **Offline** (PWA or data stories): `--offline` against the preview; the view loads and data is intact.
- **axe:** `--axe` reports no serious or critical issues on the routes you touched.
- **Matches the design:** screenshot at the frame's size (390x844, 360x640 or 1280x820) and compare with the story's "Design refs" boards (see `ui-components` → `reference/reading-the-design.md`). Differences PLAN §8.7 or the story asks for are fine; anything else is a bug or a question.

## 5. Report

Say what you looked at (routes and options), what you saw, and the screenshot paths (full absolute paths). If you couldn't run it (no app yet, server failed, browser missing), say so plainly. **Don't claim a visual check you didn't do.**

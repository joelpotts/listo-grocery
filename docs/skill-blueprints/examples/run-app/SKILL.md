---
name: run-app
description: Use to launch the Balloons web app and look at it in a real browser: after any UI change under apps/web, when asked to run, start, screenshot or check the app, or to confirm a story works beyond its tests. Covers starting the Vite dev server, useful routes and test puzzles, faking the date for daily puzzles, mobile/exact-viewport/dark/greyscale/reduced-motion/time-zone checks, preset localStorage states, axe accessibility scans, keyboard checks, comparing with the design, and reading screenshots and the accessibility tree with the bundled look.mjs script.
---

# Run and look at the web app

Passing E2E tests proves the journeys the tests cover. It doesn't prove the page looks right, reads well with a screen reader, or works on a phone. Use this skill to **look**. It works headless, with no browser tools needed: `look.mjs` drives Playwright's Chromium, which `apps/web` already depends on.

## 1. Start the dev server

Run it as a **background** command (it never exits), from the repo root:
```sh
pnpm --filter @game/web dev --port 5173 --strictPort
```
Then wait until it answers (no `sleep`):
```sh
curl -s -o /dev/null -w "%{http_code}\n" --retry 30 --retry-connrefused --retry-delay 1 http://localhost:5173/
```
`200` means ready. If port 5173 is taken, the server exits with an error. Another dev server is probably running already: reuse it, or pick another port and pass `--base` to the script.

The dev server reloads on save, so you can keep it running while you edit. **Stop it when you're done** (stop the background task); don't leave it running at the end of your turn.

A server started inside a git worktree keeps running after the worktree is removed, and then blocks port 5173 for everyone. Before you finish, check nothing of yours is still listening:
```sh
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(5173|4173|51[0-9][0-9])' || echo "no dev servers"
```
For any match, check whose it is (`lsof -p <pid> -a -d cwd`). Stop it only if its folder is your checkout or worktree; otherwise leave it and mention it.

If Chromium is missing: `pnpm --filter @game/web exec playwright install chromium`.

## 2. Look at pages

```sh
node .claude/skills/run-app/look.mjs [options] <route> [<route> ...]
```
Routes are hash routes **without** the `#`: `/`, `/p/AQUFEBEAGACANCFCNDIt`. For each route the script prints:
- the final URL (shows redirects)
- the screenshot path (a full page PNG), plus a `.aria.yml` file next to it holding the full accessibility tree
- the focused element, after any `--keys`
- the first 60 lines of the **accessibility tree**: roles, names and headings, which is what a screen reader announces
- **problems**: console errors and warnings, uncaught page errors, failed requests, and any request to another origin (CLAUDE.md forbids those). The exit code is 1 if there were any.

**Open each screenshot with the Read tool and actually look at it.** Check layout, overflow, contrast, and that states differ without colour.

| Option | Use it to check |
|---|---|
| `--mobile` | iPhone-sized viewport with touch: layout at 390 px, tap targets |
| `--dark` | `prefers-color-scheme: dark` (only matters once the app supports dark mode) |
| `--reduced-motion` | `prefers-reduced-motion: reduce`: no animation should run |
| `--date 2026-12-09` | fixes the browser clock at 12:00 local time on that day, for daily-puzzle and timer features; the daily of that date is always playable from 2026-12-07 on |
| `--tz Pacific/Auckland` | time zone, for "today is the player's local date" bugs |
| `--keys Tab,Tab,Enter` | presses keys after load, then reports what has focus: keyboard play |
| `--viewport 360x640` | an exact size. The stories test at **360x640** (smallest phone), 390x844 (the design's phone frames) and **1280x820** (the design's desktop frame). With `--mobile` it keeps touch and changes only the size |
| `--grayscale` | takes the screenshot in greyscale: piece, clue, calendar and choice states must still be told apart |
| `--storage <file>` | sets localStorage before each page loads, from a JSON object of `bp:v1:*` keys (see below). An empty object `{}` gives a **first visit** |
| `--axe` | runs an axe-core WCAG 2.2 A/AA scan. Serious and critical issues count as problems (exit code 1); minor and moderate ones are listed |
| `--out <dir>` | where screenshots go. Use the session scratchpad, never the repo |
| `--base <url>` | another server, e.g. `http://localhost:4173` for `vite preview` |

## 3. Useful routes and puzzles

| Route | What it shows |
|---|---|
| `/` | today's daily (the home page): the app generates it in the worker from the date, so it works from `DAILY_EPOCH` (2026-12-07) on. Combine with `--date` |
| `/new` | the puzzle generator: Continue, New puzzle panel, import a code |
| `/p/AQUFEBEAGACANCFCNDIt` | the PLAN §3.3 5×5 example (solution keep `01101001001011`, i.e. keep B C E H K M N). The main test puzzle for board, input, hints and win |
| `/p/AQUFEBEAGACANCFCNDIu` | the same code with a broken checksum: must show a friendly error, not crash |
| `/daily`, `/daily/2026-12-09` | `/daily` redirects to `/`; `/daily/<date>` is an archive daily, from `DAILY_EPOCH` to today (earlier, future or malformed dates redirect to `/`). Generated on the device, there are no daily files |
| `/stats`, `/help`, `/settings` | the other screens. Help must include the PLAN §13.3 credit text word for word |
| `/anything-else` | must redirect to `/` |

### Preset states with `--storage`
Write the file to the session scratchpad, never the repo. Values may be objects, which the script JSON-encodes for you. The shapes are in `src/persistence/` and `src/stores/settingsStore.ts`, so check them there, because they change as stories land. Useful cases:
- `{}`: a first visit. The first-run invitation shows on `/`.
- `{"bp:v1:settings": {...}}`: another theme (`"themeId": "plain"`), cycle input (`"inputMode": "cycle"`), the timer off, or later settings such as grid lines.
- A finished puzzle: solve one in the app, then copy its `bp:v1:game:*` and `bp:v1:daily` entries out of the browser's localStorage. Use it to check that a solved puzzle opens without the win moment playing again.

More puzzles: the technique fixtures in `packages/engine/test/fixtures/techniques/*.json` are small puzzle files. Once the CLI exists (BP-19), `pnpm exec balloons generate …` prints share codes for any size and tier.

## 4. What to check for a UI change

Go through the parts that apply:
- **Renders right:** desktop and `--mobile` screenshots, read and inspected. Nothing overlaps, overflows or is cut off.
- **No problems:** the script reports `problems: none` on every route you touched.
- **Accessible:** the accessibility tree names every piece and clue (1-based: "row 3", not "row 2"). Buttons have names. There's one `h1` per screen.
- **Keyboard:** reach and use the feature with `--keys` only. Focus is visible in the screenshot.
- **Without colour:** the `--grayscale` screenshot still tells every state apart (shape, pattern or text).
- **Motion:** with `--reduced-motion`, nothing animates.
- **Theme seam:** no theme wording appears outside what `useTheme().strings` provides. For anything themed, look at it with at least two themes (via `--storage`).
- **Sizes:** `--viewport 360x640` (a 10×10 board and its controls fit without scrolling), and `--viewport 1280x820` for desktop layouts.
- **axe:** `--axe` on every route you touched reports no serious or critical issues.
- **Matches the design** (UI redesign stories): screenshot at the board's frame size and compare it side by side with the design board named in the story's "Design refs" (see the `ui-components` skill for how to read the boards). Differences the story asks for are fine. Anything else is a bug or a question for the user.

## 5. Report

In your report, say what you looked at (routes and options), what you saw, and the screenshot paths (full absolute paths). If you couldn't run it (server failed, Chromium missing), say so plainly. Don't claim a visual check you didn't do.

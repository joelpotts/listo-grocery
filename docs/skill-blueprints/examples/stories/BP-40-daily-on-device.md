# BP-40 · Daily generated on the device; daily is the home page

| Field | Value |
|---|---|
| Milestone | M7 (design change, 2026-12-10) |
| Size | **L** |
| Model | **Sonnet 5.5** (many moving parts but no new algorithms; escalate to Opus 5.5 if the routing or save logic gets messy) |
| Depends on | BP-30, BP-31, BP-37 |
| Plan refs | PLAN §0, §6.1, §6.2, §6.6, §6.7, §7 (all of it, rewritten 2026-12-10), §8 "Golden and determinism tests", §11 Q9 |

## Goal
Every player gets the same daily puzzle on any device without any server or files: the app generates it from the date. The daily is the first thing you see; the puzzle generator moves to its own page.

## Background
The first design (BP-22, BP-30) pre-generated dailies into `apps/web/public/daily/` and the app fetched them. The product owner chose in-device generation on 2026-12-10. PLAN §7 now describes the new design and its trade-offs: read it first. The weekday schedule does **not** change (Mon easy 6×6 … Sun expert 10×10), so this story needs **no `GENERATOR_VERSION` bump**.

## Spec

### Engine
- `DAILY_EPOCH` becomes `'2026-12-07'` (a Monday), keeping the `OPEN-QUESTION Q9` comment. This changes only `dailyNumber`, not `generate` output. Update tests and README values that depend on it.
- `test/golden/daily.test.ts` (replaces the file-based daily golden): pin the share code and grade score of the daily for **14 consecutive dates starting on a Monday** (e.g. 2027-01-04 … 2027-01-17), generated with `generate(dailySeed(d), dailyParams(d))`. Add it to the browser-mode config so it runs in Chromium, WebKit and Firefox (`pnpm --filter @game/engine test:browser`). Regenerating these values goes through `golden:update` like the other goldens (as built: `test/golden/daily.json`; `golden:update daily` rewrites only that file).
- A **NIGHTLY** test generates every daily from `DAILY_EPOCH` to `DAILY_EPOCH + 400 days` and checks each succeeds, is unique (`countSolutions` limit 2 = 1) and has the weekday's tier and `minScore`. The default run keeps the existing one-week check.

### Web: daily from the worker
- Replace the fetch path (`src/daily/dailyRepository.ts`, the manifest) with generation in the worker: `generate(dailySeed(date), dailyParams(date))` through the existing worker RPC (`src/engine/`). Show the existing generating overlay while it runs. Keep the result in memory per date for the session.
- Load it with its solution so Check and Hint work. (As built: through `LoadOptions.known`, `{ solution, grade }`, which is what the worker returns and what free play already uses; `LoadOptions.solution` is kept for callers that have only a solution. A resumed save has no solution, so the store analyses its code like an imported code.)
- **Saves:** a daily save also stores the puzzle's share code. When a save exists for the date, resume **that** puzzle without generating, so an app update during the day never swaps the puzzle. If the stored code is missing or invalid, generate.
- **Failure:** if generation fails, show "Today's puzzle couldn't be made" with **Retry** and **Play a random puzzle** (reuse/rename `DailyUnavailable.vue`).
- Archive: `#/daily/:date` allows `DAILY_EPOCH` … today (no manifest any more). Earlier, future or malformed dates redirect to `#/`. Stats calendar bounds use `DAILY_EPOCH`.

### Web: routes and pages (PLAN §6.1, §6.2)
- `#/` is **today's daily** (PlayView). `#/daily` redirects to `#/` (old links and BP-31 share text keep working). `#/daily/:date` stays.
- New `#/new` **NewPuzzleView**: `ContinueCard`, `NewPuzzlePanel`, `ImportCodeField` (moved from Home). Starting a puzzle still navigates to `#/p/<code>`.
- Remove HomeView and `DailyCard`. Their daily information moves into a small **DailyHeader** above the board on daily routes: date ("Thu 10 Dec"), `#number`, tier and size, streak with the theme's `streakGlyph`.
- `FirstRunCard` shows above the daily board on first visit (dismissible, as now).
- Header nav: **Daily** (`#/`), **New puzzle** (`#/new`), Stats, Help, Settings. The app title links to `#/`. Update every link and E2E that pointed at the old Home (`'/'` as "home" in WinDialog "Home"/"New puzzle", DailyUnavailable, tutorial exits, etc.): "New puzzle" goes to `#/new`.

### Remove the static-file pipeline
- Delete the root scripts `daily:build` and `daily:check` (`scripts/dailyBuild.ts`, `scripts/checkDailies.ts` and their tests) and the `daily-files` job in `.github/workflows/ci.yml`.
- Keep the CLI command `balloons daily` (PLAN §7.2: support and testing). Drop its special refusal to overwrite past dates (`--today`) and the manifest, which only existed for the committed files; keep `--out` writing to any folder.
- Service worker (`apps/web/src/sw/sw.js`): drop the daily manifest and daily file caching rules. Remove `e2e/support/copyDailyFixtures.mjs` and its webServer step, and the "Deploy a fresh build only" warning in `docs/deploy.md` if nothing copies fixtures any more. Update `pwa.spec.ts`: offline, **today's daily opens even if it was never opened before**.
- E2E that served CLI fixtures through `page.route` (`daily.spec.ts`, share tests) now let the app generate: fix the clock with `page.clock` and solve using the generated solution (read it via the same helper approach, or from `generate` in Node with the engine dist). CLI test fixtures under `packages/cli/test/fixtures/daily/` stay only if CLI tests still use them; regenerate them if their `number` changed with the epoch.

### Docs and skills
- Update `packages/engine/README.md` (epoch), `docs/deploy.md`, `.claude/skills/run-app/SKILL.md` (daily routes, no daily files; `--date` now always gives a playable daily from 2026-12-07) and `.claude/skills/generator-version-bump/SKILL.md` (no committed daily files to protect; instead: every daily changes, say so in PR and CHANGELOG, PLAN §7.5).
- `stories/README.md` already lists this story; mark BP-22's file pipeline and BP-30's fetch path as superseded in those stories' "as built" notes.

## Acceptance criteria
- [ ] Opening `#/` on any day from `DAILY_EPOCH` shows that day's daily, generated in the worker; with the clock at 2027-01-04 the board's share code equals the pinned golden for 2027-01-04.
- [ ] Engine daily goldens (14 dates) pass in Node and in `test:browser` (Chromium, WebKit, Firefox). The NIGHTLY 400-day test passes; report its run time.
- [ ] E2E: solve today's daily from `#/` → result recorded, streak 1; advance the clock one day → `#/` shows the next daily (different code, #number + 1); `#/daily` redirects to `#/`; a future date redirects to `#/`; the generator works at `#/new` and its puzzle opens at `#/p/<code>`.
- [ ] E2E: an in-progress daily saved under one puzzle code resumes that code even if generation would give another (simulate by seeding the save).
- [ ] E2E (PWA): offline, a never-opened daily opens.
- [ ] No reference to `public/daily`, `daily:build`, `daily:check` or `dailyRepository` remains outside story history and CHANGELOG (`grep -rn`).
- [ ] `generate()` output unchanged: existing generate goldens pass without `golden:update`.

## As built (BP-40)
- Engine: `DAILY_EPOCH` `'2026-12-07'`; `test/golden/daily.test.ts` + `daily.json` + `dailyCases.ts` (14 dates from 2027-01-04, also in `vitest.browser.config.mjs`); the NIGHTLY 400-day test is in `test/daily.test.ts`. `scripts/updateGolden.ts` takes an optional `generate` or `daily` argument.
- Web: `daily/dailyPuzzles.ts` (`generateDaily(date)`, cached per session, shared in-flight call), `daily/savedDaily.ts` (`findSavedDailyBoard`), `useDailyPuzzle` (`isOverlayVisible`, `retry`, `cancel`; statuses `idle | loading | ready | unavailable | notStarted`), `DailyHeader`, `useFirstRun`, `NewPuzzleView` at `#/new`. `components/home/` is now `components/newPuzzle/`; `FirstRunCard` moved to `components/`.
- `GameSave` has an optional `code`, written for daily saves only. Older daily saves (no code) are generated afresh, and their marks restore when the piece count matches.
- A tab left open past midnight moves to the new daily when `#/` is open and the player is not mid-game (no marks); otherwise the next visit to `#/` shows it.
- Win dialog: "New puzzle" goes to `#/new`; the old "Home" button became "Today's daily", shown when the dialog is not for today's daily.
- Cancelling the generating overlay shows the "couldn't be made" panel (Retry, Play a random puzzle).

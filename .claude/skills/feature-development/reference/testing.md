# Testing conventions

Tools: **Vitest** + **fake-indexeddb** (unit), **@vue/test-utils** + **happy-dom** (components), **Playwright** (E2E, Pixel 7 / iPhone 14 / Desktop Chrome projects), **@axe-core/playwright** (accessibility). Strategy: PLAN §15.

## Where tests go

| Code | Test | Notes |
|---|---|---|
| `src/domain/merge.ts` | `tests/unit/domain/merge.test.ts` | mirrors `src/` |
| `src/db/listsRepo.ts` | `tests/unit/db/listsRepo.test.ts` | fake-indexeddb, fresh DB per test |
| `src/sharing/decode.ts` | `tests/unit/sharing/decode.test.ts` | |
| `src/composables/useUndo.ts` | `tests/unit/composables/useUndo.test.ts` | |
| `src/components/QuantityStepper.vue` | `tests/unit/components/QuantityStepper.test.ts` | `@vue/test-utils`, happy-dom environment |
| user journeys | `tests/e2e/<area>.spec.ts` (`library.spec.ts`, `lists.spec.ts`, `shopping.spec.ts`, `sharing.spec.ts`, `offline.spec.ts`, `pwa.spec.ts`) | PLAN §15.2 journey number in the test title: `test('J3: merging parmesan offers +1', …)` |
| fixtures | `tests/fixtures/` | invented data only |

## Shared helpers and fixtures (check before writing one)

Planned owners; once they exist, list their real API here (the orchestrator updates this file after merges):
- `tests/unit/helpers/db.ts` (exists, LST-07): `resetDb()` deletes and reopens the Dexie db between tests; `fixedClock(startMs)` returns `{ now, advance(ms) }` wired through `src/db/clock.ts` `setClock`; call `resetClock()` from `@/db/clock` in `afterEach`. `readDataTables()` (LST-17) returns all five data tables, for "tables unchanged" deep-equal checks. `tests/unit/setup.ts` already imports `fake-indexeddb/auto`.
- Tests under `tests/unit/composables/` (and anything outside `components/` / `views/`) run in the `node` project. One that needs a DOM (`document`, `localStorage`) starts with the docblock `// @vitest-environment happy-dom` instead of changing `vitest.config.ts` (as `useTheme.test.ts` does, LST-02).
- `tests/unit/helpers/builders.ts` (`seedLibrary` exists, LST-08; `seedList` LST-09): `seedLibrary({ Dinner: { Risotto: ['Rice', 'Chicken stock', 'Parmesan'], Pasta: ['Spaghetti', 'Parmesan'] } })`, `seedList(name, items)`, returning the created records.
- `tests/unit/components/mockMatchMedia.ts` (exists, LST-04/LST-03): `mockMatchMedia(matches)` gives every query the same answer; `mockViewport(widthPx, { isStandalone })` answers `min-width`/`max-width` queries by width and the standalone display mode, for tests that need two breakpoints.
- `tests/fixtures/backup-v1.json` (exists, LST-20): a small invented backup with readable fixed ids; `tests/fixtures/share-codes.ts` (exists, LST-16): known envelopes and their codes.
- `tests/e2e/helpers/library.ts` (exists, LST-10: `createSection(page, name)`, `sectionLinks(page)`; LST-11 adds `addSubsection(page, section, name, items)`), `tests/e2e/helpers/lists.ts` (exists, LST-12: `createList(page)`; since LST-13 it ends on the new list's build page after pressing Done, so `page.goto('/')` to check the Lists screen), `tests/e2e/helpers/share.ts` (exists, LST-18: `captureCopiedText(page)` before the first `goto`, then `copyShareLink(page, menuButtonName)` returns the copied link), `tests/e2e/helpers/seed.ts` (exists, LST-10: `seedDatabase(page, data)` writes PLAN §5.1 records straight into IndexedDB, never `addInitScript`); pointer drags use stepwise `page.mouse` moves, not `dragTo` (SortableJS); `tests/e2e/helpers/guards.ts` + `tests/e2e/fixtures.ts` (exists, LST-23): every spec imports `test` and `expect` from `./fixtures` (ESLint enforces it); the guard fails on console errors, CSP violations and other-origin requests; opt out of the console check only with `test.use({ allowConsoleErrors: true })`. Contexts from `browser.newContext()` are not guarded.

Extend a helper rather than adding a near-copy with a similar name.

## How to write a test

- `describe` the unit by its exported name; `it` states the behaviour: `it('keeps quantity and checked state when merging')`.
- Arrange / act / assert with blank lines between. One behaviour per `it`.
- **Table-driven** (`it.each`) for limits, error codes, month names, size thresholds.
- Assert **meaningful values**: `Result` codes, exact records, exact toast text from `copy.ts` (import the function; PLAN §13 wording is part of the spec).
- **Repos:** assert the database state after the call (read the tables), not only the return value. For transactions, test that a failure part-way leaves the tables unchanged.
- **Undo:** after `restoreSnapshot`, tables are deep-equal to before the action (same IDs, order, timestamps).
- Snapshots (`toMatchInlineSnapshot`) only for specified text formats (envelope JSON, file names); review every change.

## Determinism

- Time: inject `now` into repos/domain functions; `vi.useFakeTimers()` for toasts and debounces; Playwright `page.clock` for default list names and the 30-day backup reminder.
- IDs: don't assert on UUID values; assert on relationships and names.
- No network at all. E2E fails on any request to another origin.
- Locale: date and name formatting don't use `Intl` (PLAN P3), so no time-zone setup is needed; still fix the clock in E2E at noon.

## What to cover

- Every acceptance criterion → at least one named test, or a documented manual check (PLAN §15.3).
- Every `Result` error code a function returns.
- **Every limit at, below and above:** names 79/80/81 chars, notes 199/200/201, quantity 1/99 (−/+ disabled, +1 toast at 99), 2,000/2,001 import items, link 1,800/1,801 and 30,000/30,001 characters, code 100,000 chars, decompressed 2,000,000 chars, 10 MB files, backup reminder at 30 days ± 1 ms, `firstFreeName` at 80 chars.
- **Merge rules** (PLAN §5.3) on every add path: library item, subsection, ad hoc, import, backup merge.
- **Round trips:** envelope encode → decode for list, section, subsection with Unicode (ñ, é, emoji), names containing `/`, empty optional fields; backup export → Replace-all import gives deep-equal tables; re-merging the same backup changes nothing.
- **Components:** rendered roles and names, emitted events, disabled states, keyboard (Enter/Escape/arrows).
- **E2E:** only user journeys (PLAN §15.2). Locators by role and label (`page.getByRole('button', { name: 'Add Risotto' })`), never CSS classes. Run on all three projects. With a fresh context per journey (IndexedDB starts empty).
- **Offline/PWA E2E** run against the production build (`npm run test:e2e` builds and serves on `PORT`); wait for `navigator.serviceWorker.controller` before going offline.

## Running

```sh
npm run test                                       # all unit and component tests
npm run test -- tests/unit/domain/merge.test.ts    # one file
npm run test -- -t "keeps quantity"                # by name
PORT=4207 npm run test:e2e                         # E2E; unique PORT per worktree (4200 + story number)
PORT=4207 npm run test:e2e -- --project="iPhone 14" tests/e2e/lists.spec.ts
```

## Never

- Change an expected value to match a failing implementation without proving the expectation wrong (cite PLAN).
- Commit `.only` or skipped tests, or delete failing ones.
- Depend on test order or state left by another test (reset the DB in `beforeEach`).
- Use real personal data, real names or real shopping lists in fixtures.

## Self-review checklist (tests)

- [ ] Every acceptance criterion has a named test or a documented manual check.
- [ ] Test names are behaviour sentences; E2E titles carry the journey number.
- [ ] Limits tested at, below and above; every error code covered.
- [ ] DB state asserted after repo calls; failed transactions leave tables unchanged; undo restores exactly.
- [ ] Fake timers / injected clock; no network; fresh DB per test.
- [ ] Reused existing helpers and fixtures; fixtures are invented.
- [ ] Role/label locators in E2E; no `.only`, no skips, no weakened expectations.

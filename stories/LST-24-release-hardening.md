# LST-24 · Release hardening

| Field | Value |
|---|---|
| Milestone | M6 Release |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-14, LST-15, LST-19, LST-21, LST-23, LST-26, LST-27, LST-28, LST-29 |
| Plan refs | PLAN §15 (all), §8.1, §8.5, §8.6, §14.1, §14.3, D4, D12 |
| Design refs | "Listo design" boards — every board, for the responsive check only (frames at 390 × 844, 360 × 640, 1280 × 820; no frame shows 768 px, PLAN §8.1) |

## Goal
Prove the whole app meets PLAN §15 before release: every E2E journey passes on all three Playwright projects, every main view passes axe, Lighthouse meets its thresholds, and every main view works at 360, 768 and 1280 px.

## Spec

### 1. E2E journeys 1–12 on all three projects
- Journeys and their owners and spec files:

  | Journey | Owner | Spec |
  |---|---|---|
  | 1, 8 | LST-11, LST-10 | `tests/e2e/library.spec.ts` |
  | 2, 3, 4, 6 | LST-14, LST-13, LST-26 | `tests/e2e/lists.spec.ts` |
  | 5 | LST-15 | `tests/e2e/shopping.spec.ts` |
  | 7, 11 | LST-19, LST-27 | `tests/e2e/sharing.spec.ts` |
  | 9 | LST-22 (app part), this story (data part) | `tests/e2e/offline.spec.ts` |
  | 10 | LST-22 | `tests/e2e/pwa.spec.ts` |
  | 12 | LST-23 (CSP and console guard), this story (axe) | `tests/e2e/csp.spec.ts`, `tests/e2e/a11y.spec.ts` |

  Also run, as part of the suite: `settings.spec.ts` (LST-21), `backup.spec.ts` (LST-28), `nav.spec.ts` (LST-03), `theme.spec.ts` (LST-02) and every other spec in `tests/e2e/`.
- Read each journey spec, confirm its title starts with `J<n>:` and that it does what PLAN §15.2 says, step by step. Fill a gap in the owner's spec file. Known gaps to fill:
  - **Journey 9, data part**, a new test `J9: data survives offline` in `tests/e2e/offline.spec.ts` (skipped in WebKit like LST-22's offline test): `createSection(page, 'Dinner')` (LST-10 `tests/e2e/helpers/library.ts`); `const listName = await createList(page)` (LST-12 `tests/e2e/helpers/lists.ts`, clock fixed at 2026-12-09 12:00 per the E2E clock rule, so it is "Shopping 9 Dec"); `goto('/')`, `await page.evaluate(() => navigator.serviceWorker.ready)`, `page.reload()`; `context.setOffline(true)`; reload `/library`: the "Dinner" row shows; `goto('/')`: the card for `listName` shows.
  - **Journey 6, ticked items**, a new test `J6: a duplicate of a ticked archived list is unticked` in `tests/e2e/shopping.spec.ts` (LST-15's spec, because it needs shopping mode): create a list with 2 typed items ("Milk", "Bread"), open shopping mode, tick both, Finish & archive, open Archive and the archived list, Duplicate as new list: the new active list opens with "Milk" and "Bread" and both checkboxes are unchecked in its shopping mode.
- Run `PORT=4224 npm run test:e2e -- --repeat-each=3` on "Pixel 7", "iPhone 14" and "Desktop Chrome", with `retries: 0`. Every journey passes on all three projects in all three runs. Skips that an owner story already declares in its spec (for example LST-22's "Playwright WebKit has no service worker support") are allowed and listed in the report; no new skips.
- Every spec imports `test` from LST-23's `tests/e2e/fixtures.ts`, so every journey fails on a console error, a `securitypolicyviolation` or a request to another origin (PLAN §14.1, §14.3).

### 2. Accessibility (journey 12, axe part)
`tests/e2e/a11y.spec.ts` with `@axe-core/playwright` (dev dependency, already installed and pinned on `main` after LST-02/LST-08; don't add it again), tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. Fails on any violation with impact `serious` or `critical`. Data: `seedDatabase(page, sampleBackup.data)` (LST-10 `tests/e2e/helpers/seed.ts`) with `.claude/skills/run-app/fixtures/sample-backup.json` at the start of each test; clock fixed at 2026-12-09 12:00. Scan, in light and in dark (`page.emulateMedia({ colorScheme })`), on the Desktop Chrome and Pixel 7 projects:

| View | Route / state |
|---|---|
| Lists | `/` (sample data: active lists and "Archive (1)") |
| Lists with the backup reminder | `/` after `page.clock.setFixedTime(new Date('2027-01-09T12:00:00'))` and a reload, with "You haven't backed up your lists in a while." showing (the seed has no `firstDataAt`, so the test first calls `createList(page)` at 2026-12-09) |
| List build | `/lists/list-active`, and with the picker open (Add from library) |
| Shopping | `/lists/list-active/shop` after ticking one item |
| Archive | `/archive` |
| Archived list | `/lists/list-archived` |
| Library | `/library` |
| Section | `/library/sec-dinner` with Risotto expanded |
| Share sheet | open on Dinner (its ⋮ menu → Share) |
| Import | `/import`, and the preview of a share link of Dinner built with LST-18's `copyShareLink(page, 'More actions for Dinner')` (`tests/e2e/helpers/share.ts`, with `captureCopiedText(page)` first) |
| Backup preview | Settings → Import backup with `tests/fixtures/backup-v1.json` (LST-20) set on the file input |
| Settings | `/settings` |
| Not found | `/nope` |
| Navigation | menu panel open at 390 × 844 (Pixel 7 project only) |

### 3. Lighthouse (PLAN §15.4)
`npm run lighthouse` = `npm run build && playwright test --config playwright.lighthouse.config.ts`. `lighthouse` (Node API) is a dev dependency (PLAN §4.1).
- `playwright.lighthouse.config.ts`: `testDir: 'tests/lighthouse'`, one project (Chromium), `workers: 1`, `retries: 0`, `timeout: 180_000`, `webServer` = `PORT=4299 npm run preview` on port 4299 (no rebuild). The preview server already sends LST-23's headers.
- `tests/lighthouse/lighthouse.spec.ts`:
  1. `chromium.launchPersistentContext(<a temp dir from testInfo.outputPath('profile')>, { args: ['--remote-debugging-port=9229'] })`. A persistent context is the browser's default context, so the tab Lighthouse opens sees the same IndexedDB.
  2. `seedDatabase(page, sampleBackup.data)` with `.claude/skills/run-app/fixtures/sample-backup.json` (LST-10's helper; not through Import backup, because Replace downloads a backup first).
  3. For `/` and `/library`: `lighthouse(url, { port: 9229, output: 'json', onlyCategories: ['performance', 'accessibility', 'best-practices'], formFactor: 'mobile', disableStorageReset: true })` (default mobile screen emulation and throttling).
  4. Write `docs/lighthouse.md`: the date (`YYYY-MM-DD`), the Lighthouse version, and a table of the three scores (0–100) per page. LST-25 copies it into the README.
  5. `expect` Accessibility ≥ 95, Performance ≥ 90 and Best Practices ≥ 95 on both pages (after writing the file, so failing scores are recorded too).
- `tests/lighthouse/` is excluded from the normal `playwright.config.ts` (`testDir: 'tests/e2e'` already does that) and from Vitest. Not part of the check command (needs Chrome; PLAN §15.4).

### 4. Responsive check
- `tests/e2e/responsive.spec.ts` (Desktop Chrome project only; `test.skip(testInfo.project.name !== 'Desktop Chrome', 'viewports are set in the test')`), with the sample data seeded through `seedDatabase`. For each **route** in the axe table (sheets, menus and previews excluded) at 360 × 640, 768 × 1024 and 1280 × 820 (`page.setViewportSize`):
  - no horizontal overflow: `document.documentElement.scrollWidth <= window.innerWidth`;
  - navigation: below 768 px the app bar's Menu button (accessible name "Menu") is visible and no navbar; at 768 and 1280 px the navbar (`nav` with the Lists, Library, Import, Settings links) is visible and no Menu button; on `/lists/list-active/shop` neither, at every width (LST-03 `hideNav`).
- Look at every main view with `run-app` at 360x640, 768x1024 and 1280x820, light and dark; compare with the design frames (`ui-components` → `reference/reading-the-design.md`, "Checking fidelity"). List every difference kept on purpose in the report.

### 5. Definition of done (PLAN §15.5)
`npm run build`, `npm run lint`, `npm run typecheck`, `npm run test` and `npm run test:e2e` all pass on `main` plus this branch.

### Fixing what you find
- A failure caused by app code: fix it in the owner's files, one commit per fix, with a test that fails before the fix. A failure caused by test code (a wrong selector, a race in the test): fix the test, one commit per fix. Don't change behaviour or wording that PLAN specifies.
- Anything that needs a product decision, a new feature, or more than half a day to fix: don't fix it; list it as a follow-up in the report, and leave the affected acceptance criterion unticked with the failing output. The story is then not done until the user decides.

### Existing code to build on
- E2E specs and helpers from LST-10 to LST-28: `tests/e2e/helpers/library.ts` (`createSection`, `addSubsection`), `lists.ts` (`createList`), `seed.ts` (`seedDatabase`), `share.ts` (`captureCopiedText`, `copyShareLink`), `guards.ts`, `tests/e2e/fixtures.ts`.
- `.claude/skills/run-app/fixtures/sample-backup.json` (ids `sec-breakfast`, `sec-dinner`, `sec-cleaning`, `sec-empty`, `sub-risotto`, `sub-pasta`, `list-active`, `list-empty`, `list-archived`) and `tests/fixtures/backup-v1.json` (LST-20).
- `run-app` skill and `look.mjs` (`--seed`, `--viewport`, `--dark`, `--axe`), unchanged by this story.

### Out of scope
- The README and the manual checks on real devices (LST-25 lists them; the owner runs them).
- New features or redesigns.

### As built in LST-23 (read before starting)
- Every spec imports `test` and `expect` from `./fixtures` (`tests/e2e/fixtures.ts`); an ESLint rule rejects `test` from `@playwright/test` in `tests/e2e/**/*.spec.ts`. The auto guard fails a test on any console error (including "Failed to load resource" for a 404), `pageerror`, CSP violation or request to another origin (`data:`/`blob:` allowed). A spec that triggers console errors on purpose uses `test.use({ allowConsoleErrors: true })` (CSP and origin checks stay on).
- The preview server sends the `vercel.json` headers, including the CSP (`style-src 'self'`, no `'unsafe-eval'`): no `style="…"` attributes in templates, no injected `<style>`; Vue `:style` bindings are fine (CSSOM).
- Pages in contexts made with `browser.newContext()` are not watched by the guard; extend `tests/e2e/helpers/guards.ts` if a journey needs it.
- `vite.config.ts` has a `listo-no-eval-global` plugin that replaces vuedraggable's `new Function("return this")()` with `globalThis` (the CSP blocks eval). The vendor chunk (`useLiveQuery-*.js`, ~194 KB) also contains Vue template-compiler code pulled in by vuedraggable's UMD build; check bundle size here and consider resolving vuedraggable to an ESM build or aliasing `vue` if it matters for Lighthouse.

### As built in LST-13 and LST-21 (read before starting)

- `createList(page)` in `tests/e2e/helpers/lists.ts` ends on the new list's build page (LST-13) and finishes the name with Done. To check the Lists screen afterwards, `page.goto('/')` first, as `settings.spec.ts` does.
- Zod is configured with `jitless: true` (`src/domain/zodSetup.ts`) so that it never calls `new Function` under the CSP. The CSP self-test in `csp.spec.ts` must keep passing.

### As built in LST-14 and LST-15 (read before starting)

- An empty list shows two "Add from library" buttons (header and empty state). The e2e helper `openPicker(page)` in `tests/e2e/helpers/lists.ts` taps the first one.
- Nobody has watched shopping mode's tick animation or its reduced-motion behaviour in a real browser yet. Check both here.

### As built in LST-18 to LST-28 (read before starting)

- Journey 11 is `J11: a QR picture` in `tests/e2e/sharing.spec.ts`. It deletes `window.BarcodeDetector` before the page loads, because headless Chromium's `detect()` never answers; `qr-scanner` then uses its worker. Keep that; the native path is a manual check in LST-25.
- `/import` calls `hasCamera()` on mount (`src/import/qrScanner.ts`), which loads the `qr-scanner` chunk (about 16 KB, precached) once per session; the 44 KB worker loads only when scanning. Both are outside the entry chunk. The library logs decode failures with `console.log` (not `console.error`, so the guard allows it).
- `tests/e2e/contrast.spec.ts` (Desktop Chrome only) already checks button hover contrast with axe in light and dark. `tests/e2e/layout.spec.ts` (LST-29) already checks the 720 px column from 768 to 1023 px; reuse its approach in `responsive.spec.ts` rather than duplicating it.
- Import backup is on Settings (LST-28): BackupCard's Import backup button opens a hidden file input; the preview is `src/components/import/BackupPreviewPage.vue`. `tests/e2e/backup.spec.ts` shows how to set the file.
- `lighthouse` is not yet in `package.json` and there is no `lighthouse` script: add both (pin an exact version, as the other dev dependencies are).
- **Known gap to fill, Journey 7, sources without matching sections:** a new test `J7: an imported list groups items under sections the recipient doesn't have` in `tests/e2e/sharing.spec.ts`. Share a list whose items come from "Dinner" › "Risotto" (build it with the helpers), capture the link with `captureCopiedText`/`copyShareLink`, then clear the data (Settings → Delete all data, or a fresh context watched by the guard), open the link, import as a new list, open it in Grouped view: the items show under a group headed "Dinner" (orphan group, PLAN D3) and Library still has no "Dinner" section (import never creates sections).

## Acceptance criteria
- [ ] Journeys 1–12 pass on "Pixel 7", "iPhone 14" and "Desktop Chrome" with `--repeat-each=3` and `retries: 0`; only owner-declared skips, listed — `npm run test:e2e` summary in the report
- [ ] `J9: data survives offline` (`offline.spec.ts`), `J6: a duplicate of a ticked archived list is unticked` (`shopping.spec.ts`) and `J7: an imported list groups items under sections the recipient doesn't have` (`sharing.spec.ts`) exist and pass — E2E
- [ ] Every E2E spec imports `test` from `tests/e2e/fixtures.ts`; a deliberate `console.error` in a scratch test fails it (then removed) — manual check in the report
- [ ] `tests/e2e/a11y.spec.ts` scans every row of the table in light and dark with no serious or critical violations — E2E
- [ ] `npm run lighthouse` passes: Accessibility ≥ 95, Performance ≥ 90, Best Practices ≥ 95 on `/` and `/library`; `docs/lighthouse.md` holds the date and scores — measured numbers in the report
- [ ] `tests/e2e/responsive.spec.ts` passes at 360 × 640, 768 × 1024 and 1280 × 820 for every route in the axe table — E2E
- [ ] Every fix has its own commit, and every app-code fix has a test that failed before it — commit list in the report
- [ ] `npm run build` passes
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass

### As built in LST-24 (read before LST-25)

- `docs/lighthouse.md` is written by `npm run lighthouse` (date, Lighthouse version, a Performance / Accessibility / Best Practices table for `/` and `/library`); copy it into the README. `lighthouse` 13.8.0 is pinned; `playwright.lighthouse.config.ts` previews the build on port 4299.
- `tests/e2e/a11y.spec.ts` waits for `document.getAnimations()` to finish before each axe scan: a scan during the tick animation or a sheet transition reads blended colours and reported false contrast failures.
- `tests/e2e/responsive.spec.ts` covers the ten routes of the axe table at 360, 768 and 1280 px (Desktop Chrome only).
- Shopping mode's tick animation was watched in Chromium: 80 ms fill, then a 120 ms fade and collapse (200 ms in total, PLAN §8.6 #4); with `prefers-reduced-motion: reduce` it finishes within one frame.

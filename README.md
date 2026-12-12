# Listo

Listo is an offline-first Progressive Web App for building shopping lists from reusable, pre-made sections, with no accounts and no backend: all data lives on the device in IndexedDB.

## Requirements

Node 24

## Setup

`npm ci`, then `npm run setup:e2e` once for the Playwright browsers.

## Scripts

| Script      | Command                                          |
| ----------- | ------------------------------------------------ |
| `dev`       | `vite`                                           |
| `build`     | `vue-tsc --noEmit && vite build`                 |
| `preview`   | `vite preview` (port from `PORT`, default 4173)  |
| `lint`      | `eslint src tests && prettier --check .`         |
| `format`    | `prettier --write .`                             |
| `typecheck` | `vue-tsc --noEmit`                               |
| `test`      | `vitest run`                                     |
| `test:e2e`  | `playwright test`                                |
| `setup:e2e` | `playwright install --with-deps chromium webkit` |
| `icons`     | `node scripts/generate-icons.mjs`                |

## Decisions

- LST-01: Dependencies are pinned to exact versions (.npmrc save-exact).
- LST-02: Icons are copied from Lucide 1.90.0 (ISC License, with parts derived from Feather under the MIT License) into src/components/icons.ts; licence in src/components/icons.LICENSE.txt.
- LST-05: `ToastHost` centres over the last `[data-toast-anchor]` element on every width (the page container is full width on phones); `restoreSnapshot` refuses a restore whose name is taken in its scope (D15) with `UndoConflictError`.
- LST-10: With no sections, the wide Library is only the empty state, except on `/library/:sectionId` (the detail column stays so the section screen can say a section no longer exists). Deleting the section shown in the detail column replaces the route with `/library` before the delete; `useDeleteSection` is shared with the section screen (LST-11).
- LST-12: Lists shows a list's Delete confirmation only when it has items; focus after Archive or Delete goes to the next list's link (else the previous one, else the empty state's New list), and after Undo to the restored list's link. `createList` in `tests/e2e/helpers/lists.ts` leaves the test on the Lists screen, because build mode shows no name until LST-13.
- LST-20: The backup format and `validateBackup` live in `src/domain/backupFormat.ts` (pure, so `src/sharing/decode.ts` can use them without importing `src/db`); `src/db/backup.ts` re-exports them next to build, Replace all and Merge. Backup Merge starts each section and list step from a Dexie promise (`runInOrder`), because Dexie loses its transaction zone after several nested native `await`s.
- LST-22: A new service worker never takes over open pages or reloads them (`registerType: 'prompt'`, no `skipWaiting`, no `clientsClaim`, no update UI); it activates once every Listo window is closed, so the next launch runs the new version. Updates are checked on start and when the page becomes visible, at most once an hour. The icons are generated with `npm run icons` from `scripts/icon-sources/` and committed.
- LST-23: `vite preview` takes its headers from `vercel.json` through `scripts/vercelHeaders.ts` (one source, no copy). Every E2E spec imports `test` from `tests/e2e/fixtures.ts`, whose guard fails a test on a console error, page error, CSP violation or request to another origin; ESLint enforces the import. `vite.config.ts` replaces the `new Function("return this")()` in vuedraggable's bundled webpack shim with `globalThis`, because the CSP blocks eval (no `'unsafe-eval'`, no hash).
- LST-21: Zod is configured with `jitless: true` (`src/domain/zodSetup.ts`, imported first by `backupFormat.ts` and `envelope.ts`), because its eval probe (`new Function('')`) is a CSP violation once a screen imports a schema. Delete all data clears all six tables in one transaction, then resets the theme and goes to `/`. Settings has two column wrappers (Backup, Appearance, Install | Data, About) laid out as a grid from 1024 px, so the DOM order stays Backup to About and Firefox needs no multicol. The Lists banner reads `now()` once when the screen mounts.

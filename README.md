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
- LST-11: `SectionView` renders `SectionContent` keyed by section id, so a new section starts collapsed and an empty one focuses its add input on arrival. After a create, delete or move, focus is applied once the live query shows the result, in a later task so the sheet's own focus restore doesn't win. `AppSheet` has no `returnFocus` prop (LST-13 owns basics in this run): the create path focuses the new subsection's add input after the sheet's restore instead.
- LST-12: Lists shows a list's Delete confirmation only when it has items; focus after Archive or Delete goes to the next list's link (else the previous one, else the empty state's New list), and after Undo to the restored list's link.
- LST-13: Build mode keeps one row button holding only the item name (its `::after` covers the note and source line, which sit beside it and describe it), because axe fails a button whose visible text is not in its accessible name. `useListData` hides results of a previous list id, so switching lists never flashes the old one. Menu actions that open a field or dialog wait two ticks for the menu to give focus back to its ⋮ button first. `createList` in the E2E helper finishes the new list's name with Done, not Escape: with a frozen clock Vue 3.5 skips the second of two nested listeners for one event.
- LST-14: The picker keeps its search text and expanded rows in `LibraryPicker` (not the sheet), so closing and reopening the sheet keeps them. A section or subsection toggle needs a real space between its name and count, or its accessible name reads "Dinner5 items". `ListBuildView` wraps the list in `.list-build__list` (the toast anchor) with the library column beside it; the empty state also has an "Add from library" button, so E2E uses the first button of that name.
- LST-15: Shopping mode ticks with `setChecked` straight from the click handler; the row's `filling` class and the `TransitionGroup` leave/enter/move classes (80 ms fill, 120 ms collapse after an 80 ms delay) only animate what the live query then shows. Keyboard ticking (a click with `detail` 0) sets the item id to focus, and the row that mounts in its new place takes focus. Finish & archive reuses `useListBuildActions().archive` (replace to `/`, archive, Undo). `useWakeLock` fails silently, with a dev-only `console.warn`.
- LST-18: `QrCode` renders with `qrcode`'s `toDataURL` into an `<img>` (no canvas element, no eval; the built bundle has no `new Function`). The share sheet reads its envelope(s) once per opening (`useShareEnvelopes`) and names itself from the envelope's own name; before they resolve its title is just "Share". Menus open the sheet through `useShareSheet().openFor`, which waits two ticks for the menu to hand focus back to its ⋮ button, so closing the sheet returns focus there. The full-screen QR is not an `AppSheet`: a fixed layer on the layer stack, white with black controls from the `--color-qr-*` tokens in both themes. Save as file shares the file when `canShare({ files })` allows it, otherwise downloads it through an object URL revoked after 1 s.
- LST-19: The Import page's state is the transient `importSession` store; `ImportView` shows the input page or `ImportPreviewPage` and resets the session when it unmounts, never when it mounts. `ImportErrorKind` is the three codes the decoders return (`unreadable`, `newer_version`, `too_large`), not all of `AppErrorCode`, so `copy.importErrors` needs no text for codes that can't occur there. The preview header uses `PageHeader` `inPage` with a new `eyebrow` prop for the type label, so the name is the 26 px page title on phones too. The "Keep both" name and the clash are looked up on open and when the target section changes (`useImportClash`, `keepBothName`), not live; the importer re-checks inside its transaction. The pasted-code field allows twice `MAX_CODE_LENGTH` characters (counter hidden) so an oversized code reaches `decodeCode` and gets the "too large" text instead of being cut by the field.
- LST-20: The backup format and `validateBackup` live in `src/domain/backupFormat.ts` (pure, so `src/sharing/decode.ts` can use them without importing `src/db`); `src/db/backup.ts` re-exports them next to build, Replace all and Merge. Backup Merge starts each section and list step from a Dexie promise (`runInOrder`), because Dexie loses its transaction zone after several nested native `await`s.
- LST-21: Zod is configured with `jitless: true` (`src/domain/zodSetup.ts`, imported first by `backupFormat.ts` and `envelope.ts`), because its eval probe (`new Function('')`) is a CSP violation once a screen imports a schema. Delete all data clears all six tables in one transaction, then resets the theme and goes to `/`. Settings has two column wrappers (Backup, Appearance, Install | Data, About) laid out as a grid from 1024 px, so the DOM order stays Backup to About and Firefox needs no multicol. The Lists banner reads `now()` once when the screen mounts.
- LST-22: A new service worker never takes over open pages or reloads them (`registerType: 'prompt'`, no `skipWaiting`, no `clientsClaim`, no update UI); it activates once every Listo window is closed, so the next launch runs the new version. Updates are checked on start and when the page becomes visible, at most once an hour. The icons are generated with `npm run icons` from `scripts/icon-sources/` and committed.
- LST-23: `vite preview` takes its headers from `vercel.json` through `scripts/vercelHeaders.ts` (one source, no copy). Every E2E spec imports `test` from `tests/e2e/fixtures.ts`, whose guard fails a test on a console error, page error, CSP violation or request to another origin; ESLint enforces the import. `vite.config.ts` replaces the `new Function("return this")()` in vuedraggable's bundled webpack shim with `globalThis`, because the CSP blocks eval (no `'unsafe-eval'`, no hash).
- LST-26: The Archive screen and the read-only archived list share `useArchiveActions` (duplicate, restore, delete; `removeAndLeave` navigates to `/archive` before deleting) and the menu in `archiveMenu.ts`. `ListItemRow` and `ListItems` take `readonly`: plain `<li>` text with a check icon and a visually hidden " ticked" for ticked items, and Flat view without `DragList`. `ListBuildView` moves focus to its `<h1>` when an archived list becomes active (Restore); `focusPageHeading` makes the `<h1>` focusable with `tabindex="-1"` for the other focus moves.
- LST-29: AppShell caps `.app-shell__page` at `--content-max` plus both gutters below 1024 px and at `--page-max` from 1024 px; BottomBar wraps its slot in a 720 px centred inner element, so its background still spans the screen. `LibraryLayout` no longer caps itself.
- LST-28: A chosen JSON file is read by `useImportFile` (Import page and Settings > Import backup share it; Settings then goes to `/import`, which shows whatever the session holds). `BackupPreviewPage` runs Replace as `replaceAllData(backup, () => exportBackup({ silent: true }))`: a `backupFailed` outcome or a rejected write shows "Nothing was replaced…" and keeps the preview. File errors reuse PLAN §9.7's texts ("This code couldn't be read…"); no file-specific wording was added.

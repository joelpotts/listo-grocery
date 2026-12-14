# Listo

Listo is an offline-first Progressive Web App for building shopping lists from reusable, pre-made sections. It has no accounts and no backend: all data lives on the device in IndexedDB, and lists move between people as QR codes, links or text codes. Listo keeps the items you buy every few weeks in a library, so they come to mind while you build a list.

## Motives & Goals

> **TL;DR:** This is a small follow-up to [Diamond Accords](https://github.com/joelpotts/diamond-accords) and [Balloons](https://github.com/joelpotts/balloon-puzzle), where I keep experimenting with AI in a development workflow. The goal was simple: take the workflow from Balloons and reuse it here. Along the way I tested turning my skills into reusable blueprints, designing the UX before building anything, and planning the product together with Claude so that it would make fewer decisions without me.

Continuing my experiments with integrating AI into a development workflow, the goal of this small project was simple: take the workflow I used in my last project, [Balloons](https://github.com/joelpotts/balloon-puzzle), and reuse it here.

### What I tested

**Turning skills into blueprints.** By the end of Balloons I had a few skills that were very useful and had evolved over the span of the project, but they were very project specific. The first thing I did here was turn those skills into blueprints ([`docs/skill-blueprints/`](docs/skill-blueprints/README.md)). After making the plan for this project, I had Claude take the blueprints and tailor them into skills for this project.

**Designing the UX up front.** In Balloons I wrote that I wanted to design the UX earlier. Before, I let Claude design it as it went, then redesigned it and implemented the new design. This time, once Claude had made the implementation plan, I had it create a design specification and decide everything it would need in the UX beforehand. This sped things up and meant I didn't have to spend time and tokens redoing or undoing work that had already been done.

**Planning the product together.** I also added a small step before the implementation plan: a much more collaborative session with Claude, which resulted in the [`Product & Technical Specification`](<Listo — Product & Technical Specification.md>). It was a back and forth of me describing the end product and my implementation ideas, followed by Claude questioning me on specific details, features or doubts it had. The objective was to involve myself more in Claude's decision making, which I hoped would reduce the number of hidden features it injected into the project.

### How the planning step went

From the specification, Claude made the implementation plan, split it into stories, and together we implemented the whole project. Once it was done, I came across a feature I didn't remember asking for or discussing: duplicating an archived list as a starting point for a new list. I realized I could ask Claude where that feature came from and at what point it was added to the project. Claude had the receipts: while I didn't ask for it, it did suggest the feature to me and I approved it. And not with a throwaway one-line "approved": I commented on its suggestion and added to it. So it seems I simply forgot that I approved this feature.

I suspect that because I am much less involved in actually writing the technical document, and in some cases I am passively approving Claude's ideas instead of coming up with original ideas of my own, those decisions don't sink in and I am less likely to remember them. I have seen some studies showing that people who use an LLM to perform a task experience much less cognitive load, and that this seems to continue when they repeat the task without the LLM ([MIT Media Lab](https://www.media.mit.edu/publications/your-brain-on-chatgpt/), [The New York Times](https://www.nytimes.com/2026/08/17/us/student-writing-essays-ai.html)). This could be the same issue: because I am not actively involved and thinking proactively, the knowledge and decisions aren't retained.

After that, I had Claude audit our conversations and find any broad features or decisions it made that I was not involved in at all. It only found a few small things: adding a light and dark theme, how to handle naming conflicts, and decisions about deleting and clearing data. Despite these features I didn't ask for, I still think adding this step helped a lot and got me more involved in planning the product.

### Outcome

Together with Claude, I completed all 29 stories, built over two days. Claude recommended Sonnet for 25 of them, Opus for only 3 (the merge rules, the importer and the backup module, the places where a bug could lose someone's data) and Haiku for 1, the story that wrote this README.

The result is an app I wanted to use myself: a library of sections and subsections holding the items I buy regularly, which I build shopping lists from, a shopping mode for ticking items off in the store, and an archive of past lists. Lists and sections can be shared as a QR code, a link or a text code, and imported by scanning the code with the camera. All data stays on the device, with no backend and no accounts, so backups are a file you export and import. The app can be installed and used offline, and it scores 100 in Lighthouse for performance, accessibility and best practices.

### What I still want to improve

**Make decisions, not approvals.** Part of the appeal of using an LLM is that you can offload this mental work to it. But I think it is worth exploring other ways of using one that make me think proactively and actively make decisions, instead of passively approving the suggestions it makes. A workflow like that would probably be slower, but it would also give me more agency in the planning phase.

Another option would be to be as strict as possible about Claude using only my own ideas: build the project from those alone, and let myself discover new features organically as I test and use the app. After all, it should be straightforward for Claude to add those features after the fact. It would probably take longer to end up with exactly the app I want, but I would have as much agency as possible in deciding which features go into it.

### Closing thoughts

So overall, adding the planning step did what I intended: Claude made fewer feature decisions without my input. But it had a side effect: I didn't retain that information, and I was still (pleasantly) surprised by some features.

## Setup

Use Node 24 (see `.nvmrc`).

```sh
npm ci
npm run setup:e2e   # once, to install the Playwright browsers
npm run dev         # starts the Vite dev server
```

Before a change is merged, run `npm run lint && npm run typecheck && npm run test`.

## Scripts

| Script       | What it does                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| `dev`        | Starts the Vite dev server.                                                                                     |
| `build`      | Type-checks, then builds the production app into `dist`.                                                        |
| `preview`    | Serves the production build on the port in `PORT` (default 4173).                                               |
| `lint`       | Runs ESLint over `src` and `tests`, then Prettier's check.                                                      |
| `format`     | Formats the files with Prettier. Review what it changed.                                                        |
| `typecheck`  | Type-checks with `vue-tsc`.                                                                                     |
| `test`       | Runs the Vitest unit and component tests.                                                                       |
| `test:e2e`   | Builds, then runs the Playwright journeys against the preview server on `PORT` (default 4173). Use a free port. |
| `lighthouse` | Builds, serves and runs Lighthouse (mobile) against the thresholds in the Lighthouse section. Needs Chrome.     |
| `icons`      | Regenerates the PNG app icons from `scripts/icon-sources/`.                                                     |
| `setup:e2e`  | Installs the Chromium and WebKit browsers for Playwright.                                                       |

## Project structure

| Folder              | What it holds                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `src/`              | The app entry points (`main.ts`, `App.vue`, `router.ts`, `pwa.ts`).                          |
| `src/components/`   | Shared UI, grouped by feature (import, library, lists, settings, sharing, shopping).         |
| `src/composables/`  | Vue composables, such as `useLiveQuery`, `useToast` and `useUndo`.                           |
| `src/db/`           | The Dexie schema and the repositories. The only code that touches the database.              |
| `src/domain/`       | Pure rules and types: merging, naming, validation, grouping, the backup format and the copy. |
| `src/import/`       | The camera QR scanner, loaded only when it is needed.                                        |
| `src/sharing/`      | The share format (envelope v1), encoding, decoding and the importer.                         |
| `src/stores/`       | Pinia stores for toasts, undo, the picker, the import session and the page header.           |
| `src/styles/`       | Design tokens and base CSS.                                                                  |
| `src/views/`        | One component per screen.                                                                    |
| `public/`           | Files served as they are: `theme-init.js`, the app icons and the favicon.                    |
| `scripts/`          | Icon generation (`npm run icons`) and the header helper that `vite preview` uses.            |
| `tests/unit/`       | Vitest unit and component tests, mirroring `src/`.                                           |
| `tests/e2e/`        | Playwright journeys, with their fixtures and helpers.                                        |
| `tests/fixtures/`   | Invented sample backups and share codes.                                                     |
| `tests/lighthouse/` | The Lighthouse run (`npm run lighthouse`).                                                   |
| `docs/`             | Project documents: the design brief, skill blueprints and the Lighthouse scores.             |
| `stories/`          | The implementation stories and their index.                                                  |

## How sharing works

- **One link per share.** A list, a section or a subsection becomes one link, `https://<host>/import#1.<compressed>`. The data sits in the URL fragment, so it is never sent to the server. The QR code, the copied code and the share message are all that same link.
- **Format.** The payload is envelope v1: JSON with short keys, compressed with `lz-string` (`compressToEncodedURIComponent`). See `src/sharing/envelope.ts` and PLAN §9.1.
- **Limits.** A link of up to 1,800 characters shows a QR code. From 1,801 to 30,000 characters it is a link only, with no QR code. Beyond 30,000 characters the share is a file only. An import is capped at 2,000 items; a bigger one is rejected, not cut short.
- **Import.** Scan the code with the camera, upload a picture of it, paste the code or choose the file. Nothing is saved until you confirm the preview.
- **iOS caveat.** A link opened from a messaging app on an iPhone opens in Safari, whose storage is separate from the installed home-screen app. The preview then offers "Copy code for the installed app". The in-app scanner avoids the problem altogether.

PLAN §9.1 to §9.7 has the full rules.

## Deployment

Listo is a static site, deployed to Vercel.

1. The owner connects the repository to Vercel ([Vercel documentation](https://vercel.com/docs)).
2. Set the framework preset to Vite, the build command to `npm run build` and the output directory to `dist`.
3. `vercel.json` holds the rewrites (every path goes to `index.html`), the caching rules and the security headers: the Content-Security-Policy, `Permissions-Policy`, `Referrer-Policy` and `X-Content-Type-Options`.

HTTPS is required for the service worker and for the camera. Vercel provides it.

## Manual test checklist

Run these by hand on real devices before a release.

- [ ] Install and use offline on a real iPhone and a real Android phone.
- [ ] Scan a QR code from another phone's screen with the in-app scanner.
- [ ] Scan a QR screenshot via upload.
- [ ] Open a share link from a messaging app on iOS with the app installed: the "Copy code for the installed app" flow works.
- [ ] Chrome DevTools → Application → Manifest shows no installability errors (D4).
- [ ] A new deploy does not reload an open shopping list; the next launch runs the new version (P1).
- [ ] iPhone (real device): Settings → Export backup opens the share sheet. The share call happens after IndexedDB reads, so Safari may refuse it as no longer user-activated and fall back to a download.
- [ ] Desktop Safari: an exported backup downloads as the full file.
- [ ] Real phone (Android Chrome and iPhone Safari): Import → Scan with camera reads a Listo QR shown on another screen, the rear camera is used, and the camera light goes off after success, Cancel, and switching apps.
- [ ] Desktop or Android Chrome: scanning works with the native `BarcodeDetector` (the E2E journey removes it because headless Chromium's hangs, so only a person checks this path).

## Lighthouse

Latest scores (Lighthouse 13.8.0, mobile, 2026-12-12, production build with sample data), from `docs/lighthouse.md`:

| Page       | Performance | Accessibility | Best Practices |
| ---------- | ----------- | ------------- | -------------- |
| `/`        | 100         | 100           | 100            |
| `/library` | 100         | 100           | 100            |

Thresholds: Accessibility at least 95, Performance at least 90, Best Practices at least 95. Run them with `npm run lighthouse`, which needs Chrome.

## Known platform limitations

- iOS Safari may delete a website's storage after 7 days without use. Apps added to the home screen are exempt. Export a backup regularly.
- Links open in Safari on iOS, whose storage is separate from the installed app.
- The camera needs HTTPS.
- Some optional features are missing on some browsers, so the app detects them first: the share sheet, the wake lock, reading the clipboard and the install prompt.

## Decisions

Each line is one decision from PLAN §2 (D1–D16 are owner decisions, P1–P24 are planner decisions), then the decisions taken during the stories, in story order.

- D1 Sources in the share format: List-item sources are sent as arrays, `[section]` or `[section, subsection]`, not as "Section/Subsection" strings, and names may contain `/`.
- D2 Undo scope: Deletes, import Replace, Finish & archive, Archive from a menu and Move to… of a library item show an Undo toast, while Sort A–Z and Replace all my data are not undoable.
- D3 Grouped view, orphan sources: An item whose first source names a section that no longer exists keeps that saved name as its group heading, after the library-ordered groups and before "Other".
- D4 PWA installability check: Lighthouse 12+ has no PWA category, so an automated Playwright test and a manual Chrome DevTools check replace it.
- D5 Replace all my data (backup): There is no Undo; the app first saves a backup of the current data, then replaces it after a confirm dialog.
- D6 Backup reminder, first time: If no backup was ever made, the reminder first appears 30 days after the first data was saved.
- D7 List name clashes: Only active lists count as a clash, for import conflicts and for the default name of a new list.
- D8 Section "Sort items A–Z": It sorts a section's direct items and the items inside each of its subsections, and leaves the order of the subsections unchanged.
- D9 Visual design: The "Listo design" artifact is the visual reference; its foundations replace the §8.2 starting tokens and its ten visual decisions are adopted, while this plan wins on behaviour and wording.
- D10 Keyboard reordering: Every drag list has a keyboard handle (Space lifts and drops, the arrow keys move, Escape cancels) and row menus keep Move up and Move down; flat-view rows rely on the handle.
- D11 Design conflicts kept as planned: There is no Undo for Sort A–Z, import and backup Merge follow D2, `nameKey` ignores case but not accents, and grouped view keeps the list's own order inside a group.
- D12 Navigation and wide layouts: There is no tab bar and no sidebar; below 768 px an app bar opens a Menu panel, from 768 px a top navbar is shown, and from 1024 px pages use up to 1200 px with several columns.
- D13 Settled while writing the stories: Sort A–Z shows no toast, a subsection import creates a "New section…" only when it is confirmed, and the import, delete and keyboard wording follows §13.4.
- D14 Settled while reviewing the stories: Editing a library item with a new name and a new Move to… target saves both in one transaction or neither, and backup Merge keeps the ticked state of the active lists it adds.
- D15 Undo conflicts: Undo never creates a second record with a name that is already taken in its scope; the restore is refused, nothing changes and the toast says "Couldn't undo that.".
- D16 One column below 1024 px: Below 1024 px the app shell caps each page's content at 720 px, centred, and the bottom bar's content lines up with that column.
- P1 Service-worker updates: A new service worker waits and takes over at the next launch; open pages are never reloaded and there is no update prompt.
- P2 Node version: Node 24 LTS is used (`.nvmrc` is 24, `engines.node` is `>=24`), because Node 20 reached end of life in April 2026.
- P3 Default list name: Month names come from a fixed English array (Jan to Dec), not `Intl`, because some ICU versions print "Sept".
- P4 Archived list route: An archived list opens read-only at `/lists/:id`, and `/lists/:id/shop` for it redirects there; there is no extra route.
- P5 Payload cap: A shared payload with more than 2,000 items is rejected with "This code is too large to import.", not truncated.
- P6 Duplicates inside one payload: Duplicate names inside an imported container collapse by `nameKey`, keeping the first, under the normal merge rules.
- P7 Library merge and notes: A library merge never changes an existing note; the fill-an-empty-note rule applies to lists only.
- P8 Backup merge of archived lists: Archived lists in a backup are added as archived lists, skipped if a list with the same `id` exists, and importing the same backup twice changes nothing.
- P9 Toasts for adds: Adding from the library picker shows a toast, while quick add shows one only when it merged.
- P10 Archive from a menu: Archiving from a menu asks for no confirmation and shows an Undo toast, while Finish & archive keeps its confirmation when unticked items remain.
- P11 "In cart" order: The most recently ticked item comes first, right below the unticked items.
- P12 Duplicate an active list: It works like duplicating an archived list: a new default name, all items unticked, and quantities, notes and sources kept.
- P13 Theme without flash: The theme is stored in `meta` and mirrored to `localStorage['listo.theme']`, and `public/theme-init.js` applies it before first paint, because an inline script would break the CSP.
- P14 Picker search: The search matches item names only, ignoring case and accents, so "creme" finds "Crème fraîche".
- P15 Moving library items: "Move to…" appends the item at the end of the target container; gaps left in the source container are fine.
- P16 Backup file contents: The backup holds the data tables with their IDs, and no preferences (`meta`).
- P17 Typed confirmation word: "Delete all data" requires typing `delete`, case-insensitive and trimmed.
- P18 TypeScript strictness: `strict` is on, plus `noUncheckedIndexedAccess`.
- P19 Toast durations: A toast with an action (Undo or +1) stays for 5 s, and a toast without one for 3 s.
- P20 Shopping an empty list: `/lists/:id/shop` for a list with no items redirects to `/lists/:id`.
- P21 Merges that change nothing: A merge writes a record and its `updatedAt` only when something besides `updatedAt` changes.
- P22 Limits and sizes: "10 MB" means 10,485,760 bytes of UTF-8, the 2,000-item cap counts raw entries, and an archived list is read-only (adding returns `invalid`, reordering throws and deleting returns the empty snapshot).
- P23 Tooling packages: Dev-only packages that run the listed tools are allowed, and the E2E browsers come from `npm run setup:e2e`.
- P24 Navigate first: An action that removes or archives the record the current view shows navigates away first, then writes, then offers Undo.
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
- LST-27: `qr-scanner` 1.4.2 is imported only by `src/import/qrScanner.ts` (dynamic import, ESLint rule). The library loads its worker from a `blob:` URL built from the emitted `qr-scanner-worker` chunk (`worker-src 'self' blob:`, precached in `sw.js`); the CSP is unchanged. Its only inline `style=""` markup belongs to the optional code-outline overlay, which Listo never turns on. `QrScannerPanel` is its own full-screen layer (not an `AppSheet`); on `start()` failure the Import page keeps `isCameraUnavailable` until it is left. J11 removes `BarcodeDetector` in the page so every browser takes the worker path (headless Chromium's `detect()` never answers).
- LST-28: A chosen JSON file is read by `useImportFile` (Import page and Settings > Import backup share it; Settings then goes to `/import`, which shows whatever the session holds). `BackupPreviewPage` runs Replace as `replaceAllData(backup, () => exportBackup({ silent: true }))`: a `backupFailed` outcome or a rejected write shows "Nothing was replaced…" and keeps the preview. File errors reuse PLAN §9.7's texts ("This code couldn't be read…"); no file-specific wording was added.
- LST-29: AppShell caps `.app-shell__page` at `--content-max` plus both gutters below 1024 px and at `--page-max` from 1024 px; BottomBar wraps its slot in a 720 px centred inner element, so its background still spans the screen. `LibraryLayout` no longer caps itself.
- Licences (2026-12-12): the build writes `dist/third-party-licenses.txt` from the module graph plus a fixed list in `vite.config.ts` (Workbox modules, build helpers, jsQR, Lucide). When a new library is added it is picked up automatically; code that reaches the app outside the module graph (vendored files, the service worker) must be added to that list. `tests/e2e/licenses.spec.ts` checks that every Workbox module in the build is listed.

## Review

All AI-generated code in this repository was reviewed by a person before it was merged.

## Licences

- Listo has no licence yet. `package.json` sets `"private": true`, and no licence is granted.
- The icon set in `src/components/icons.ts` is copied from Lucide 1.90.0. Its licence is the ISC License, with the copyright line "Copyright (c) 2026 Lucide Icons and Contributors". Parts are derived from Feather under the MIT License. Both licence texts are in `src/components/icons.LICENSE.txt`. See the [Lucide project](https://lucide.dev).
- The PWA app icons in `public/icons/` and the header logo are a white check in a green rounded square, drawn from Lucide's `check` icon (Feather-derived, so the MIT and ISC notices above apply), generated from `scripts/icon-sources/` by `npm run icons`.
- Every third-party component that ships in the app has its licence text in `third-party-licenses.txt`, which `npm run build` writes to `dist/` and the site serves at `/third-party-licenses.txt`. It covers every npm package in the bundle (read from the build's module graph), the Workbox modules in the service worker, the build's own runtime helpers (Vite, Rolldown, the Vue and PWA plugins), jsQR (vendored inside `qr-scanner`, Apache-2.0) and the Lucide icons. The build fails if a bundled package ships no licence text. The plugin is `scripts/thirdPartyLicenses.ts`; vendored licence texts live in `scripts/licenses/`.
- No other third-party assets are bundled as files.

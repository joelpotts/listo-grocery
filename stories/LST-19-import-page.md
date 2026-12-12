# LST-19 · Import page

| Field | Value |
|---|---|
| Milestone | M4 Sharing |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | LST-17, LST-18, LST-22 |
| Plan refs | PLAN §9.3, §9.6, §9.7, §9.8, §5.4, §7.10, §8.1, §8.6, §8.7, §13.4, D7, D12, D13 |
| Design refs | "Listo design" boards — Import: Import page, Error (pasted code), Error variants, Preview, no clash, Preview, clash, Subsection import, Opened from a link in Safari; Desktop: Import; Components: Text field / text area, Button, Page header |

## Goal
The `/import` page turns a pasted code, an opened share link or a chosen share file into a preview, and saves it with the right choice (new, Merge, Replace, Keep both). After this story a link copied from the share sheet can be opened on another device and imported (journey 7).

## Spec

### `src/stores/importSession.ts` (Pinia, transient)
```ts
/** Every error the Import page can show. LST-27 widens it with its local kinds ('notListoQr', 'noQrFound'). */
export type ImportErrorKind = Extract<AppErrorCode, 'unreadable' | 'newer_version' | 'too_large'>;
type ImportErrorSlot = 'paste' | 'alert';     // under Paste code, or the alert under the buttons
interface ImportSessionState {
  envelope: Envelope | null;
  code: string | null;          // the "1.<compressed>" code, kept for "Copy code for the installed app"
  fromLink: boolean;            // opened via /import#1.…
  error: { kind: ImportErrorKind; message: string; slot: ImportErrorSlot } | null;
}
// actions: showPreview(envelope, code, { fromLink }), showError(kind, slot), clearError(), reset()
```
`showError` looks the text up in `copy.ts` (`copy.importErrors[kind]`, with one key per `ImportErrorKind`, so a new kind without text fails `typecheck`). When `kind === 'newer_version'` it also calls `checkForUpdate()`, whatever the source (paste, link, file, and later LST-27's scanner and upload).

`ImportView` shows the **input page** when `envelope` is null and the **preview** when it isn't. The session is `reset()` when leaving `/import` (route leave) and after a successful import, **never on entering** `/import` (LST-28 fills the session from Settings and then navigates here). LST-27 (scanner, image upload) and LST-28 (backups) extend this store; keep it small and documented.

### Input page
Order on phones (PLAN §9.7): a slot for the scanner and image-upload cards (empty until LST-27), then the **Paste code** card, then **Choose a file**. From 1024 px the cards sit side by side in one row (the scanner and upload cards come first once LST-27 adds them) and **Choose a file** moves into the page header (D12). Page title "Import" (`PageHeader`, no back button; the `<h1>` has `tabindex="-1"` so focus can be moved to it).

**Choose a file** is one hidden `<input type="file">` with one visible trigger (`AppButton` secondary, which calls `input.click()`). `useBreakpoints()` decides where the trigger renders: below 1024 px in the page body, from 1024 px in the `PageHeader` `actions` slot. Only one trigger is in the DOM at any width, so there is one "Choose a file" button for screen readers and tests.

| Control | Behaviour |
|---|---|
| Paste code | `TextArea` labelled "Paste code". Accepts a full link, a bare `1.<compressed>` or a message containing either. Editing the text clears a `paste` error. |
| Paste | `AppButton` secondary, shown only when `useClipboard().canRead`. Reads the clipboard (a user gesture) into the field. `null` → nothing happens. |
| Continue | Disabled until the trimmed text is not empty. `extractCode(text)` → `null` gives `unreadable`; otherwise `decodeCode(code)`. Errors go to the `paste` slot. |
| Choose a file | File input `accept=".json,application/json"`. File larger than 10 MB (`10 * 1024 * 1024` bytes) → `too_large` before reading. Otherwise read it with `await file.text()` and call `parseEnvelopeJson(text)` (LST-16). If `file.text()` rejects → `unreadable`. Errors go to the `alert` slot. Put this in one named function in `ImportView`, `onFileChosen(file: File)` (LST-28 moves it into `useImportFile`). The input's value is reset after each pick, so choosing the same file again fires `change`. Until LST-28, a backup file fails `parseEnvelopeJson` and shows the `unreadable` text; that's expected. |

Errors (exact text from `copy.ts`, PLAN §9.7):
| Kind | Text |
|---|---|
| `unreadable` | "This code couldn't be read. Ask for a new one." |
| `newer_version` | "This was shared from a newer version of Listo. Update the app and try again." Also calls `checkForUpdate()` (below). |
| `too_large` | "This code is too large to import." |

The `paste` error shows under the text area (`TextArea` `error` prop, `aria-invalid`, `aria-describedby`). The `alert` error shows under the buttons as an alert (`role="alert"`). There is at most one error at a time. `clearError()` (either slot) runs when the user starts another input: typing in the text area, pressing Paste, Continue, or the Choose a file trigger (and, from LST-27, Scan or Upload).

`checkForUpdate()` comes from `src/pwa.ts` (LST-22, a dependency of this story). Don't create another one.

### Opening a share link (`/import#1.…`)
- `handleHash()`: read `window.location.hash`. If it contains a code (`extractCode`), clear the hash with `window.history.replaceState(window.history.state, '', '/import')` (keep `history.state`: Vue Router stores its navigation state there; PLAN §9.7's `null` would break back navigation), then `reset()` (a new link replaces whatever preview or error was showing) and decode. Success → preview with `fromLink: true`. Failure → the input page with the error in the `alert` slot.
- Run `handleHash()` in `onMounted`, and on `window` `hashchange` while the view is mounted (a second link opened in the same tab while on `/import`; remove the listener in `onUnmounted`).
- A hash without a code is ignored and left as it is.

### Preview
Uses a 720 px column on wide screens (PLAN §9.7). `PageHeader` with `title` = the imported name, `showBack: true`, `backLabel` "Back" and no `backTo`; its `back` emit cancels: `reset()`, stay on `/import` (no navigation), nothing is saved, and focus moves to the input page's `<h1>` after the next render. Type label ("List", "Section", "Subsection") above the name; the name is the page title (`--type-page-title`, 26 px on phones); counts: list `formatItemCount`, section `formatContents` ("2 subsections · 5 items"), subsection `formatItemCount`.

Read-only contents, as text only (PLAN §9.8, never `v-html`). Every row is rendered (no virtualisation; a decoded envelope holds at most 2,000 items, PLAN §9.5 / P5). Notes (`o`) show as secondary text under the item name; list items with sources show a second secondary line, the same as build mode: map each `SharedSource` tuple to `{ sectionName, subsectionName }` and call `sourceLine` (LST-07 `format.ts`) → "Risotto, Pasta"; no line for items without sources.
- List: each item's name, "×2" when quantity > 1, note, source.
- Section: direct items (name and note), then each subsection: its name, then its items. When a clash is shown, each subsection collapses to one line "Risotto · 3 items" (the count from `formatItemCount`: "No items", "1 item", "3 items") so the choices stay in view (design "Preview, clash").
- Subsection: its items (name and note).

#### Choices
`findClash(envelope, targetSectionId?)` (LST-17) decides which buttons show. Each choice is one button that acts at once (the tap is the confirmation).

- While `findClash` is pending (on open and after each target change), the choice area shows the buttons for the last known result, all `disabled`; on first open, before any result, it shows the no-clash button disabled.
- After one tap, every choice button (and the target select, Name field and Back) is `disabled` until the import has finished (success navigates away; failure re-enables them). A second tap never starts a second import.

| Imported | No clash | Clash |
|---|---|---|
| List | **Save as new list** (primary) | Clash line + **Merge**, **Replace**, **Keep both** |
| Section | **Add to library** (primary) | Clash line + **Merge**, **Replace**, **Keep both** |
| Subsection | Target select + **Add** (primary) | Target select, clash line + **Merge**, **Replace**, **Keep both** |

Clash wording (PLAN §13.4; each button shows its label with the explanation under it):
| | Section | List | Subsection |
|---|---|---|---|
| Clash line | "You already have a section called Dinner." | "You already have a list called Shopping 9 Dec." | "You already have a subsection called Risotto in Dinner." |
| Merge | "Add the new items to your Dinner and keep everything already there." | "Add the new items to your Shopping 9 Dec and keep everything already there." | "Add the new items to your Risotto and keep everything already there." |
| Replace | "Swap your Dinner for this one." | "Swap your Shopping 9 Dec for this one." | "Swap your Risotto for this one." |
| Keep both | "Add this one as a new section, "Dinner (2)"." | "Add this one as a new list, "Shopping 9 Dec (2)"." | "Add this one as a new subsection, "Risotto (2)"." |

Names in these texts: the clash line, Merge and Replace texts use the **existing** entry's name as stored (from `findClash`, so "dinner" imported over "Dinner" says "Dinner"); the subsection clash line uses the target section's name. The "(2)" name is the real result of `firstFreeName` (PLAN §5.4): active lists for lists (D7), all sections for sections, the target section's subsections for subsections. The subsection clash line and the subsection Keep both text are in PLAN §13.4 (D14); the rest is PLAN §13.4 as well.

Replace uses the `danger` button variant; Merge and Keep both are secondary. Focus moves to the page title when the preview opens.

#### Subsection target (D13)
- A `<select>` labelled "Add to section": every section in library order, then "New section…". Default: the first section; "New section…" when the library has no sections.
- Choosing "New section…" shows a `TextField` "Name" under the select, prefilled with the subsection's name, validated with `validateName` and against existing section names (`nameKey`): empty → "Enter a name."; taken → "There is already a section called Dinner." The section is created **only** when the import runs (`importSubsection(e, { newSectionName }, 'new')`), never before.
- Changing the target re-runs `findClash(envelope, sectionId)`; with "New section…" there is never a clash.

#### After a choice
- `await` `importList`, `importSection` or `importSubsection` with the choice (`'new'` for the no-clash button). They return (LST-17) `{ listId, name, snapshot? }`, `{ sectionId, name, snapshot? }`, `{ sectionId, subsectionId, name, sectionName, snapshot? }`; `name` is the name as saved (the imported name for new, Replace and Keep both; the existing name for Merge). The importer re-checks the clash inside its transaction: if the clash vanished, Merge and Replace save as new; if a clash appeared, New saves as Keep both. The results don't say which action ran (they keep the PLAN §9.6 shapes), so the page works out the **effective choice** for the toast by comparing the result with the clash it showed (user decision, LST-17 review):
  - Tapped **Merge**: the returned id (`listId`, `sectionId`, or `subsectionId`) equals the clash's `id` → `'merge'`; otherwise → `'new'`. Compare ids, not only names: when the imported name equals the stored name exactly, the names can't tell the two apart.
  - Tapped **Replace**: a `snapshot` is returned → `'replace'`; otherwise → `'new'`.
  - Tapped **New** or **Keep both**: use the tapped choice. (The two toasts have the same pattern with the returned `name`, so a New saved as "Dinner (2)" already reads right.)
  - Build the toast with `copy.importToast(kind, effectiveChoice, result.name, result.sectionName)`. Undo is offered only when a `snapshot` is returned.
- Then `await router.push(...)` (list → `/lists/:listId`; section → `/library/:sectionId`; subsection → `/library/:sectionId`), then the toast. The route leave runs `reset()`.
- Toast (PLAN §9.6, exact): 

  | | List | Section | Subsection |
  |---|---|---|---|
  | New / Add | "Saved Shopping 9 Dec" | "Added Dinner to the library" | "Added Risotto to Dinner" |
  | Merge | "Merged into Shopping 9 Dec" | "Merged into Dinner" | "Merged into Risotto" |
  | Replace | "Replaced Shopping 9 Dec" + Undo | "Replaced Dinner" + Undo | "Replaced Risotto" + Undo |
  | Keep both | "Saved Shopping 9 Dec (2)" | "Added Dinner (2) to the library" | "Added Risotto (2) to Dinner" |

  Every name in a toast comes from the importer's result: `name`, and `sectionName` for subsections ("Added Risotto (2) to Dinner"). Toasts without Undo last 3 s (`useToast().show({ message })`). Replace offers Undo through `useUndo().offer(snapshot, message)` (5 s, P19) when `snapshot` is returned; no other import toast has Undo (D11).
- If the importer throws (a failed transaction leaves the tables unchanged), keep the preview and show the toast "Nothing was imported. Try again." (PLAN §13.4, D14).

### iOS caveat (PLAN §9.7)
When the preview came from a link (`fromLink`) and `useStandalone().isStandalone` is false, the choice buttons are replaced by:
- the hint "Using Listo from your home screen? Copy the code, open Listo and paste it on the Import page.";
- **Import here** (primary): shows the normal choices (for the rest of this preview);
- **Copy code for the installed app** (secondary): copies `buildShareLink(code)`; toast "Code copied".

### Wording (`copy.ts`, Import group)
Everything quoted above, plus labels "Import", "Paste code", "Paste", "Continue", "Choose a file", "Back", "List", "Section", "Subsection", "Save as new list", "Add to library", "Add to section", "Add", "New section…", "Merge", "Replace", "Keep both", "Import here", "Copy code for the installed app".

### Existing code to build on
- Planned in LST-16: `extractCode`, `decodeCode`, `parseEnvelopeJson`, `buildShareLink`.
- Planned in LST-17: `findClash`, `importList`, `importSection`, `importSubsection`, `ImportChoice`.
- Planned in LST-18: `useClipboard`; `tests/e2e/helpers/share.ts` `copyShareLink`, `captureCopiedText`.
- Planned in LST-03: `useStandalone`, `PageHeader`; LST-04: `TextArea`, `TextField`, `AppButton`; LST-05: `useToast`, `useUndo`; LST-07: `naming.ts`, `format.ts`, `validation.ts`; LST-08: `getSectionsWithCounts` for the target select.

### Out of scope
- Camera scanning and QR image upload (LST-27): leave the slot.
- Backup files and their preview (LST-28).
- Service-worker registration and hourly checks (LST-22).

### As built in LST-03 and LST-16 (read before starting)
- `src/sharing/envelope.ts`: `Envelope`, `ListEnvelope`, `SectionEnvelope`, `SubsectionEnvelope`, `SharedListItem`, `SharedLibItem`, `SharedSection`, `SharedSubsection`, `SharedSource`, `MAX_IMPORT_ITEMS` (2000), `validateEnvelope(json): Result<Envelope>` (structure checked with Zod 4, then cleaned in plain functions: trims and cuts names, de-duplicates, strips unknown keys).
- `src/sharing/encode.ts`: `listToEnvelope`, `sectionToEnvelope(sectionId)`, `subsectionToEnvelope(subsectionId)` (async, read through repos), `encodeEnvelope(envelope): string`, `buildShareLink(code, origin = window.location.origin)`.
- `src/sharing/decode.ts`: `extractCode(input): string | null`, `decodeCode(code): Result<Envelope>`, `parseEnvelopeJson(text): Result<Envelope>`, constants `MAX_CODE_LENGTH`, `MAX_DECOMPRESSED_LENGTH`, `MAX_JSON_FILE_BYTES` (10 MiB). Errors are `AppError` codes `unreadable`, `newer_version`, `too_large` with the copy keys `importUnreadable`, `importNewerVersion`, `importTooLarge` (Import group of `copy.ts`). `Result` is `{ ok: true; value } | { ok: false; error }` from `src/domain/types.ts`.
- Fixtures: `tests/fixtures/share-codes.ts` holds known envelopes and their codes.
- `ImportView` is a placeholder on route `import`; replace it. Route names and the `PageHeader` API are in the `ui-components` catalogue ("exists (LST-03)").

### As built in LST-05, LST-17 and LST-22 (read before starting)
- `src/sharing/importer.ts`: `findClash(e, targetSectionId?): Promise<ImportClash | null>` (`{ id, name }`), `importList(e, choice)`, `importSection(e, choice)`, `importSubsection(e, target, choice)`; result types `ListImportResult`, `SectionImportResult`, `SubsectionImportResult` are exported from the same file. `SubsectionTarget = { sectionId } | { newSectionName }` is exported from `@/db/importRepo` (or write the union inline). A choice that doesn't fit the clash (`'new'` with a clash, `'merge'` without one) **throws** before any write: offer only valid choices.
- `ImportChoice` is in `src/domain/types.ts`. `copy.importToast(kind, choice, name, sectionName?)` is in the Import group of `copy.ts`; `sectionName` is typed optional but is **required** for `kind === 'subsection'` with `'new'`/`'keepBoth'` (otherwise the text ends "to "). Always pass `result.sectionName` for subsections.
- `useToast().show({ message, action?, durationMs? })` (`src/composables/useToast.ts`) and `useUndo().offer(snapshot, message)` (`src/composables/useUndo.ts`); `ToastHost` is mounted in `App.vue`. Undo can fail with `UndoConflictError` (D15); `useUndo` already shows "Couldn't undo that.".
- `checkForUpdate()` is in `src/pwa.ts`; it resolves and does nothing in dev or before registration, so call it freely.

### As built in LST-23 (read before starting)
- Every spec imports `test` and `expect` from `./fixtures` (`tests/e2e/fixtures.ts`); an ESLint rule rejects `test` from `@playwright/test` in `tests/e2e/**/*.spec.ts`. The auto guard fails a test on any console error (including "Failed to load resource" for a 404), `pageerror`, CSP violation or request to another origin (`data:`/`blob:` allowed). A spec that triggers console errors on purpose uses `test.use({ allowConsoleErrors: true })` (CSP and origin checks stay on).
- The preview server sends the `vercel.json` headers, including the CSP (`style-src 'self'`, no `'unsafe-eval'`): no `style="…"` attributes in templates, no injected `<style>`; Vue `:style` bindings are fine (CSSOM).
- J7 opens the link in a fresh browser context: the guard only watches the test's own `context`. Open the fresh page with `browser.newContext()` **and** attach the guard to it, or create it from a fixture-provided context, so the import page is checked too; say which in the report.

### As built in LST-18 (read before starting)

- `src/composables/useClipboard.ts`: `useClipboard()` returns `{ canRead, write(text): Promise<boolean>, read(): Promise<string | null> }`. Call `read` only from a user gesture.
- `tests/e2e/helpers/share.ts`: `captureCopiedText(page)` (call it before the first `page.goto`; the copied text lands on `window.__copiedText`) and `copyShareLink(page, menuButtonName)`, which opens that ⋮ menu (for example "More actions for Dinner"), chooses Share, presses Copy link, waits for "Link copied" and returns the link. It leaves the share sheet open. From 1024 px the Library has two "More actions for Dinner" buttons; the helper takes the first.
- `src/sharing/encode.ts` now also has `shareMode`, `QR_MAX_LINK_LENGTH` (1,800), `LINK_MAX_LENGTH` (30,000) and `shareFileName(name)`. A file saved by the share sheet is the pretty-printed envelope JSON, which `parseEnvelopeJson` reads.
- `src/components/sharing/ShareSheet.vue` and `src/composables/useShareSheet.ts` are mounted by each menu owner. The import page doesn't need them.

## Acceptance criteria
- [ ] J7: share "Dinner" (Risotto + Pasta) with `copyShareLink`, open the link in a fresh browser context: the preview shows "Section", "Dinner", "2 subsections · 5 items" and the iOS caveat (Playwright is never standalone); the test clicks **Import here**, then **Add to library** creates it and shows "Added Dinner to the library"; opening the link again (and clicking **Import here**) shows "You already have a section called Dinner." with Merge / Replace / Keep both — E2E `tests/e2e/sharing.spec.ts`, all three projects
- [ ] Opening `/import#1.<code>` clears the hash (`location.hash === ''`) and the browser Back button still works; setting a second code's hash while on `/import` replaces the preview with the new one — E2E
- [ ] Continue is disabled for empty and whitespace-only text; a message containing a link is accepted — component test `tests/unit/views/ImportView.test.ts`
- [ ] Each error kind shows its exact text in the right slot; typing, Paste and Choose a file each clear an error in either slot; `newer_version` calls `checkForUpdate` once whether it came from paste, link or file; a `File` whose `text()` rejects gives the `unreadable` text — component test with fixtures from `tests/fixtures/share-codes.ts`
- [ ] Choose a file: exactly one button named "Choose a file" exists at 360 px (in the body) and at 1280 px (in the header) — component test with `useBreakpoints` stubbed
- [ ] A 10 MB file is read; 10 MB + 1 byte gives "This code is too large to import." without reading — component test with a stubbed `File`
- [ ] List, section and subsection previews show the right type label, counts and contents (notes, the source line "Risotto, Pasta", "×2"; collapsed subsections "Risotto · 3 items", "Pasta · No items", counts from `formatItemCount`); a 2,000-item list renders 2,000 rows; Back saves nothing (tables unchanged), stays on `/import` and focuses the input page's `<h1>` — component test + fake-indexeddb
- [ ] Choice buttons are disabled while `findClash` is pending; a double tap on any choice calls the importer once; after a failed import the buttons are enabled again and "Nothing was imported. Try again." shows — component test (importer and `findClash` stubbed with deferred promises)
- [ ] Each choice calls the importer with the right arguments, shows the exact toast from the table built from the returned `name`/`sectionName` (Merge of "dinner" into "Dinner" says "Merged into Dinner"), navigates before the toast, and Replace's Undo restores the old entry; a Replace result without `snapshot` shows the **new** toast ("Saved Shopping 9 Dec" / "Added Dinner to the library") with no Undo; a Merge result whose id differs from the clash's id (the clash vanished) shows the new toast, not "Merged into …", including when the imported name equals the stored name exactly — component tests (importer stubbed) + one repo-backed test for Replace + Undo
- [ ] Keep both buttons show the real free name ("Dinner (2)", "Shopping 9 Dec (2)" with only an archived "Shopping 9 Dec (2)" ignored per D7) — component test
- [ ] Subsection target: default first section; "New section…" shows Name prefilled; empty and taken names show their errors; cancelling (Back) creates no section — component test + DB check
- [ ] iOS caveat shows only when `fromLink` and not standalone; Copy code toasts "Code copied" and copies the full link — component test with `useStandalone` stubbed
- [ ] Imported names containing `<b>` render as text — component test asserts `textContent`
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, `--axe` clean on `/import` and on a preview (`/import#<fixture code>`)
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass

### As built in LST-19

- Files: `src/stores/importSession.ts` (also exports `toImportErrorKind(code)`), `src/views/ImportView.vue`, `src/components/import/` (`PasteCodeCard`, `ImportPreviewPage`, `ImportContents`, `ImportChoices`, `SubsectionTarget`, `subsectionTarget.ts`; the heading focus uses `src/composables/focusPageHeading.ts`), `src/composables/useImportClash.ts` and `useImportRun.ts`, `src/sharing/importNames.ts` (`keepBothName`) and `importOutcome.ts` (`effectiveChoice`). `copy.ts` Import group: `importErrors`, `importTypeLabel`, the choice, clash, caveat and toast helper strings.
- `ImportErrorKind` is `Extract<AppErrorCode, 'unreadable' | 'newer_version' | 'too_large'>` (the story said `AppErrorCode`, which has five codes that can never reach this page). LST-27 widens it with `| 'notListoQr' | 'noQrFound'` and adds their texts to `copy.importErrors`.
- `PageHeader` got an optional `eyebrow` prop (small label above the title, in the page). The preview uses `inPage`, so its name is the 26 px page title on phones. LST-28's "Type label 'Backup' above the title" uses the same prop.
- The page's `<h1>` gets `tabindex="-1"` when `focusPageHeading()` (`src/composables/focusPageHeading.ts`) focuses it (it queries `document.querySelector('h1')`, because below 768 px the input page's title sits in the app bar).
- `ImportView` unmounting resets the session (an `onUnmounted`, not a route guard); entering never resets it.
- Clash and Keep both name are looked up on open and when the target changes (not live). After a failed import they are looked up again.
- `PasteCodeCard` lets the field hold `2 * MAX_CODE_LENGTH` characters and hides its counter, so an oversized pasted code reaches `decodeCode` and shows "This code is too large to import."
- Tests: `tests/unit/views/ImportView.test.ts` (importer spied with `vi.fn(actual)` so a test can swap in a deferred promise; real fake-indexeddb for repo-backed cases), `tests/unit/stores/importSession.test.ts`, `tests/unit/sharing/importOutcome.test.ts`, `tests/e2e/sharing.spec.ts` (J7 and the link journeys). J7 opens the link in `browser.newContext()` and attaches `startGuards` to that context itself, so the other device's console, CSP and origin are checked too.

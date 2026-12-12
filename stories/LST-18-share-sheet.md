# LST-18 · Share sheet and menu wiring

| Field | Value |
|---|---|
| Milestone | M4 Sharing |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-11, LST-13, LST-16 |
| Plan refs | PLAN §9.2, §9.4, §8.3 (`QrCode`, `ShareSheet`), §8.4 (`useShare`, `useClipboard`), §8.6 #9, §7.2, §7.3, §7.4, §7.5.1, §13.4, §14.1, D12 |
| Design refs | "Listo design" boards — Share: Normal, List with ticked items, Too large for QR, Too large for a link, Full-screen QR, Nothing to share, NormalDark; Components: QR code block, Bottom sheet / dialog, Row menu; Desktop: List build + library (header Share), Library (sections + section) (popover with Share) |

## Goal
Every list, section and subsection can be shared from its menu: a sheet shows the QR code of the share link, the system share sheet, Copy link and Save as file, with the size limits from PLAN §9.4. This is the sending half of sharing; LST-19 imports what it produces.

## Spec

### Where Share appears (add the item; order as listed)
| Place | Menu items after this story | Owner of the menu |
|---|---|---|
| Library row menu (`library/SectionRow`) | Edit, **Share**, Sort items A–Z, Move up, Move down, Delete | LST-10 |
| Section header menu (`SectionView`) | Edit, **Share**, Sort items A–Z, Delete | LST-11 |
| Subsection row menu (`library/SubsectionRow`) | Edit, **Share**, Sort A–Z, Move up, Move down, Delete | LST-11 |
| Lists row menu (`lists/ListRow`) and card menu (`lists/ListCard`) | **Share**, Duplicate, Archive, Move up, Move down, Delete | LST-12 |
| Build-mode menu (`ListBuildView`) | Rename, Duplicate, **Share**, Archive, Delete | LST-13 |
| Build-mode page header ≥ 1024 px | **Share** button (`AppButton` secondary, share icon) between Start shopping and ⋮ (PLAN §7.5.1) | LST-13 |

Archived lists and the Archive screen get no Share (PLAN §7.7–§7.8). Only add the item and open the sheet; don't change anything else in those components.

### `src/composables/useShare.ts`
```ts
export function useShare(): {
  canShare: Readonly<Ref<boolean>>;               // typeof navigator.share === 'function'
  canShareFiles: (files: File[]) => boolean;       // navigator.canShare?.({ files }) === true
  share: (data: ShareData) => Promise<'shared' | 'cancelled' | 'failed'>; // AbortError → 'cancelled'
};
```

### `src/composables/useClipboard.ts`
```ts
export function useClipboard(): {
  canRead: Readonly<Ref<boolean>>;                 // typeof navigator.clipboard?.readText === 'function'
  write: (text: string) => Promise<boolean>;       // clipboard.writeText; fallback: hidden textarea + document.execCommand('copy')
  read: () => Promise<string | null>;              // only call from a user gesture; null on failure
};
```
If both write paths fail, `write` returns `false`; the caller shows no toast and calls `console.warn` in dev builds only. (Every browser in PLAN §11.7 supports `writeText` on HTTPS with a user gesture, so this is a safety net.)

### `src/components/QrCode.vue` (shared basic; update its catalogue entry to these props)
```ts
interface Props { text: string; label: string; size?: number }   // label → the button's accessible name; size in CSS px
// emits: expand
```
- Renders with `qrcode` `toDataURL(text, { errorCorrectionLevel: 'M', margin: 4, width: 640, color: { dark: '#000000', light: '#FFFFFF' } })` into an `<img alt="">` inside a `<button>` (CSP allows `img-src data:`). Displayed size: `size` px square when given; otherwise the container's width, capped at 320 px (`width: 100%; max-width: 320px; aspect-ratio: 1`). The component sizes itself; the sheet only places it.
- Always black on white with the quiet zone, in both themes; on the dark sheet the white block has no border (PLAN §8.6 #9). These two colours are the only raw values allowed (PLAN §8.2 says the QR is always `#000000` on `#FFFFFF`); define them as named constants.
- Click / Enter / Space → `expand`.

### `src/components/sharing/ShareSheet.vue`
```ts
type ShareTarget =
  | { kind: 'list'; id: ID }
  | { kind: 'section'; id: ID }
  | { kind: 'subsection'; id: ID };
interface Props { open: boolean; target: ShareTarget | null }
// emits: update:open, close
```
Built on `AppSheet` (bottom sheet < 1024 px, centred 480 px dialog ≥ 1024 px; from 1024 px `AppSheet` adds its Cancel button, which closes the sheet). Closing returns focus to the ⋮ (or Share button) that opened it (`AppSheet` behaviour).

**Loading (once per opening).** When the sheet opens for a target it reads the data once and keeps it frozen until it closes (no `useLiveQuery`):
- list: `listToEnvelope(id, { onlyUnticked: false })` and `listToEnvelope(id, { onlyUnticked: true })` in parallel, plus the list name; "has ticked items" = the two item counts differ. The checkbox switches between the two envelopes in memory (no further reads).
- section: `sectionToEnvelope(id)`; subsection: `subsectionToEnvelope(id)`.
- Until the reads resolve, the sheet shows only its title bar (no summary, QR or buttons). The link is a `computed` of the chosen envelope (`buildShareLink(encodeEnvelope(envelope))`).
- **Names:** `<name>` is the target's own name: list name, section name, or the subsection's own name (a subsection "Pasta" in "Dinner" gives "Share Pasta", share title "Listo: Pasta", text "Pasta, shared from Listo", file `listo-pasta.json`).

| Part | Behaviour |
|---|---|
| Title | `Share <name>` ("Share Dinner"). |
| Summary | List: `formatItemCount(n)` of the items being shared ("6 items", "5 items" with only unticked). Section: `formatContents` ("2 subsections · 5 items"). Subsection: `formatItemCount` ("3 items"). Not shown in the "Nothing to share" state. |
| "Only unticked items" | Checkbox, **lists with at least one ticked item only**, on by default each time the sheet opens. Toggling re-encodes; summary and QR update. It stays visible even when nothing unticked is left, so the user can switch it off. |
| QR | `QrCode` with `label` "Show QR code full screen". Hidden when the link is longer than 1,800 characters. |
| Buttons | In the sheet body under the QR (not in the footer), full width, stacked in this order: **Share…**, **Copy link**, **Save as file**. Exactly one is primary: Share… when shown; else Copy link; in `fileOnly` mode Save as file. The others are `secondary`. |
| Share… | Hidden when `navigator.share` is missing. Calls `share({ title: 'Listo: Dinner', text: 'Dinner, shared from Listo', url: link })`. `'cancelled'` does nothing; `'failed'` does nothing visible (`console.warn` in dev only). |
| Copy link | Writes the link; on success toast "Link copied" (3 s). On `false`, no toast. |
| Save as file | File `listo-<slug>.json`, content = the **uncompressed** envelope as `JSON.stringify(envelope, null, 2)`, type `application/json`. If `canShareFiles([file])`: `share({ files: [file], title: 'Listo: Dinner' })`; otherwise a download through an object URL on an `<a download>` (revoke the URL afterwards). No toast in either case (the system share sheet or the browser's download UI is the feedback); `'failed'` → `console.warn` in dev only. |
| Size text | Link 1,801–30,000 characters: no QR, text "Too large for a QR code, share the link or file instead." Link > 30,000: QR, Share… and Copy link hidden; text "Too large to share as a link, save it as a file instead."; Save as file becomes the primary button. |
| Nothing to share | Zero items in the chosen envelope (empty list; a section whose direct items and subsections hold no item at all, even if it has subsections; an empty subsection; or "Only unticked items" on and everything ticked): text "There is nothing to share." and no summary, QR, Share…, Copy link or Save as file. The checkbox stays where it applies. |

- `<slug>`: name lower-cased, every run of characters outside `[a-z0-9]` replaced by one `-`, leading and trailing `-` removed; an empty slug gives `listo.json`. "Shopping 9 Dec" → `listo-shopping-9-dec.json`; "Crème brûlée" → `listo-cr-me-br-l-e.json`. Put this in a pure function `shareFileName(name)` in `src/sharing/encode.ts` with unit tests.
- The link is `buildShareLink(encodeEnvelope(envelope))` from LST-16, using `window.location.origin` (never a hard-coded domain, PLAN §9.2). Lengths are measured on the whole link.
- Constants: `QR_MAX_LINK_LENGTH = 1800`, `LINK_MAX_LENGTH = 30000` in `src/sharing/encode.ts`; a pure `shareMode(linkLength): 'all' | 'noQr' | 'fileOnly'` with table tests.
- Re-encoding when the checkbox toggles must not lag (PLAN feature-development hot path): the two list envelopes are already loaded; the link is a `computed`, no debounce needed for 2,000 items.

### Full-screen QR (`src/components/sharing/QrFullScreen.vue`, a feature component of this story)
- `expand` opens it above the sheet. It is not an `AppSheet`: a fixed full-viewport layer, `position: fixed; inset: 0`, background `#FFFFFF` in **both** themes (PLAN §8.6 #9), registered on LST-04's layer stack with `useLayer({ open, panel, onEscape: close })` (defaults: focus trapped, scroll lock counted, focus restored to the QR button; it is the top layer, so Escape closes only it; z-index `--z-popover`), `role="dialog"`, `aria-modal="true"`, `aria-label` "QR code".
- Content: `QrCode` with `size` = min(viewport width, viewport height) − 48 px, and in the top-right corner a close `IconButton` (label "Close", icon `close`) drawn black on white in both themes: its colour uses the QR constants (`#000000`), the only raw colour allowed here.
- Tap anywhere, Escape or Close closes it; focus returns to the QR button. Navigation is untouched (the layer covers it).

### Wording (`copy.ts`, Sharing group)
`Share <name>`, "Only unticked items", "Share…", "Copy link", "Save as file", "Link copied", "Too large for a QR code, share the link or file instead.", "Too large to share as a link, save it as a file instead.", "There is nothing to share.", "Show QR code full screen", share-sheet text `<name>, shared from Listo` and title `Listo: <name>`.

### E2E helper `tests/e2e/helpers/share.ts`
- `captureCopiedText(page)`: must be called **before the first `page.goto`** of the test. `page.addInitScript` that wraps both copy paths and stores the text on `window.__copiedText`: `navigator.clipboard.writeText` (store, then call the original and swallow its rejection so a permission problem doesn't fail the copy) and `document.execCommand` (when the command is `'copy'`, store the value of the focused `<textarea>`). Works on all three projects without clipboard permissions.
- `copyShareLink(page, menuButtonName: string): Promise<string>`: opens the menu by its accessible name ("More actions for Dinner"), chooses Share, presses Copy link, waits for the "Link copied" toast and returns `window.__copiedText`. It does not call `captureCopiedText` itself. LST-19 uses it for journey 7.
- Data for component tests and `run-app`: `.claude/skills/run-app/fixtures/sample-backup.json` (ids `sec-dinner`, `sub-risotto`, `sub-pasta`, `list-active`, `list-empty`).

### Existing code to build on
- Planned in LST-16: `listToEnvelope`, `sectionToEnvelope`, `subsectionToEnvelope`, `encodeEnvelope`, `buildShareLink` (`src/sharing/encode.ts`).
- Planned in LST-04: `AppSheet`, `AppButton`, `IconButton`, `RowMenu`; LST-05: `useToast`; LST-07: `format.ts`, `copy.ts`.
- Menus in LST-10, LST-11, LST-12, LST-13 (see the table).

### Out of scope
- Importing (LST-19), backups (LST-20, LST-28).
- New menu behaviour beyond the Share item; restyling the owners' rows.
- Sharing archived lists.

### As built in LST-16 (read before starting)
- `src/sharing/envelope.ts`: `Envelope`, `ListEnvelope`, `SectionEnvelope`, `SubsectionEnvelope`, `SharedListItem`, `SharedLibItem`, `SharedSection`, `SharedSubsection`, `SharedSource`, `MAX_IMPORT_ITEMS` (2000), `validateEnvelope(json): Result<Envelope>` (structure checked with Zod 4, then cleaned in plain functions: trims and cuts names, de-duplicates, strips unknown keys).
- `src/sharing/encode.ts`: `listToEnvelope`, `sectionToEnvelope(sectionId)`, `subsectionToEnvelope(subsectionId)` (async, read through repos), `encodeEnvelope(envelope): string`, `buildShareLink(code, origin = window.location.origin)`.
- `src/sharing/decode.ts`: `extractCode(input): string | null`, `decodeCode(code): Result<Envelope>`, `parseEnvelopeJson(text): Result<Envelope>`, constants `MAX_CODE_LENGTH`, `MAX_DECOMPRESSED_LENGTH`, `MAX_JSON_FILE_BYTES` (10 MiB). Errors are `AppError` codes `unreadable`, `newer_version`, `too_large` with the copy keys `importUnreadable`, `importNewerVersion`, `importTooLarge` (Import group of `copy.ts`). `Result` is `{ ok: true; value } | { ok: false; error }` from `src/domain/types.ts`.
- Fixtures: `tests/fixtures/share-codes.ts` holds known envelopes and their codes.
- Not built yet, add them here as the Spec says: `QR_MAX_LINK_LENGTH`, `LINK_MAX_LENGTH` and `shareMode(linkLength)` in `encode.ts`.

### As built in LST-10 and LST-12 (read before starting)
- Lists screen menu: add Share to `listMenuItems()` in `src/components/lists/listMenu.ts` and extend `ListMenuAction`; `ListsView.vue` handles the action.
- Library section menu: add Share to the `menuItems` array in `src/components/library/SectionRow.vue`, with an emitted event that `SectionsScreen.vue` handles.

### As built in LST-11 and LST-13 (read before starting)

- List build menu: `src/components/lists/listBuildMenu.ts` exports `ListBuildMenuAction` (`'rename' | 'duplicate' | 'archive' | 'delete'`), `isListBuildMenuAction` and `LIST_BUILD_MENU_ITEMS`. Add `'share'` to all three, in PLAN §7.5.1 order, and handle it in `ListBuildView.vue`.
- Section menu: `MENU_ITEMS` in `src/views/SectionView.vue` (Edit, Sort A–Z, Delete). Subsection menu: the `menuItems` computed in `src/components/library/SubsectionRow.vue` (Edit, Sort A–Z, Move up, Move down, Delete). Add Share to each in the order this story gives.

## Acceptance criteria
- [ ] Share appears in the six places above, in the listed order, and opens the sheet for that list, section or subsection — component tests per menu owner + E2E below
- [ ] `shareMode` returns `all` at 1,800, `noQr` at 1,801 and 30,000, `fileOnly` at 30,001 — unit test `tests/unit/sharing/encode.test.ts`
- [ ] The sheet shows the matching texts and controls for each mode and for "There is nothing to share." — component test `tests/unit/components/ShareSheet.test.ts` (encode functions stubbed to return links of 1,800 / 1,801 / 30,000 / 30,001 characters)
- [ ] "Only unticked items" shows only for lists with ticked items, is on when the sheet opens, and switching it changes the summary from "5 items" to "6 items" and changes the link — component test
- [ ] `shareFileName` gives `listo-shopping-9-dec.json`, `listo-cr-me-br-l-e.json`, `listo-dinner-pasta.json` for a name containing a slash ("Dinner / Pasta"), and `listo.json` for "ñ" — unit test
- [ ] Sharing subsection "Pasta" shows "Share Pasta" and saves `listo-pasta.json` — component test
- [ ] The sheet reads the envelope(s) once when it opens (encode functions called once per opening; twice for a list, with `onlyUnticked` false and true) and shows only the title bar until they resolve — component test
- [ ] A section with 2 subsections and no items shows "There is nothing to share." with no summary and no buttons — component test
- [ ] Exactly one button is primary in each state: Share… when `navigator.share` exists, Copy link without it, Save as file in `fileOnly` — component test
- [ ] Save as file content parses back to the same envelope (`JSON.parse` deep-equals) — component test with the download path
- [ ] Share… is hidden without `navigator.share`; an `AbortError` shows no toast and no error — component test with a stubbed `navigator.share`
- [ ] Copy link shows "Link copied"; the copied text equals the link and starts with `window.location.origin + '/import#1.'` — E2E `tests/e2e/sharing.spec.ts` "share sheet: copy a section link" (uses `copyShareLink`)
- [ ] `QrCode` without `size` is capped at 320 px (`max-width: 320px` in its style) and with `size` renders that size — component test
- [ ] The QR image has black modules on white with a 4-module margin in light and dark; the full-screen view is white in dark mode and closes with Escape (the sheet underneath stays open), returning focus to the QR button — component test + `run-app` dark screenshot
- [ ] Closing the sheet returns focus to the ⋮ that opened it — component test
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, `--axe` clean on `/library/sec-dinner` and `/lists/list-active` with the sheet open (`--click`)
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass

# LST-14 · Library picker

| Field | Value |
|---|---|
| Milestone | M3 Lists |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-11, LST-13 |
| Plan refs | PLAN §7.5.2, §7.5.3, §7.5.5, §5.3 (merging, quantity), §6.1, §6.3, §8.1, §8.2, §8.5, §8.6, §13.4, D12, P9, P14, P19 |
| Design refs | "Listo design" boards. **Picker:** Accordion, Search "parm", No results, Empty library, Add focused. **Desktop:** List build + library. **List build:** Toasts, Empty list. **Components · Light / Dark:** Collapsible row, Bottom sheet / dialog (full-screen sheet), Toast |

## Goal
From a list's build mode, the user browses or searches the whole library and adds one item, or a whole subsection in one tap. Merges and toasts follow PLAN's rules. On phones the picker is a full-screen sheet; from 1024 px it is a library column that stays open beside the list.

## Spec

### Where it lives
- `src/components/lists/LibraryPicker.vue`, mounted by `ListBuildView` (LST-13) for **active** lists only.
- This story edits `ListBuildView` to mount the picker, add the two **Add from library** buttons (below), and add the two-column layout from 1024 px.
- `src/stores/picker.ts` (Pinia, transient, not persisted):
  ```ts
  // state
  isSheetOpen: boolean   // < 1024 px; default false
  isColumnOpen: boolean  // ≥ 1024 px; default true, kept for the session
  // actions
  open(): void    // isWide (useBreakpoints) ? isColumnOpen = true : isSheetOpen = true
  close(): void   // isWide ? isColumnOpen = false : isSheetOpen = false
  toggle(): void  // wide only: isColumnOpen = !isColumnOpen
  ```
- `ListBuildView` watches: a route change (`route.fullPath`) sets `isSheetOpen = false`; `isWide` becoming `true` while `isSheetOpen` sets `isSheetOpen = false` and `isColumnOpen = true` (the sheet turns into the column); `isWide` becoming `false` leaves the sheet closed.

### Add from library buttons (owned here, PLAN §7.5.2)
- **Header button:** `AppButton` secondary, label "Add from library", Library icon, on the same row as LST-13's quick-add input, to its right (the input takes the remaining width). Below 390 px the icon is dropped (label only), so the input keeps room at 360 px.
  - < 1024 px: opens the sheet (`open()`).
  - ≥ 1024 px: `toggle()`, with `aria-pressed` = `isColumnOpen`. Opening moves focus to the column's search box.
- **Empty-state button:** in LST-13's empty state, under the sentence, `AppButton` primary "Add from library" → `open()`; on wide, if the column is already open it focuses the column's search box.

| Width | Shape |
|---|---|
| < 1024 px | `AppSheet` with `fullScreen` (LST-04): it covers the viewport, so the app bar, navigation and Menu are hidden behind it; no route `hideNav`. Title "Add from library" on the left, **Done** on the right (closes). Focus moves into the sheet on open and returns to the button that opened it on close. Escape closes. |
| ≥ 1024 px | A 400 px (`--library-column`) column to the right of the list column (720 px, `--content-max`), gap `--space-24`, inside the 1200 px page (D12); whatever width is left is page padding. Header "Add from library" (`<h2>`) with an × `IconButton` ("Close") that sets `isColumnOpen = false` and returns focus to the header **Add from library** button. Open by default whenever build mode opens during the session, until the user hides it. |

- Put the `data-toast-anchor` attribute on the list column at every width (LST-05's `ToastHost` centres over the last element carrying it), so toasts never sit under the library column (PLAN §8.6 #5).

### Content
- **Search box** at the top: `type="search"`, placeholder "Search your library", visually hidden label "Search your library", a clear button × ("Clear search") shown when non-empty; clearing moves focus back to the search box.
- **Data:** `useLiveQuery(getLibraryTree)` (LST-08) returns `SectionTree[]` in library order (sections by `order`; within a section, direct items, then subsections by `order`, each with items by `order`). While `undefined`, render the search box only.
- **On-list state:** `useLiveQuery(() => getListItems(listId))` gives a map `nameKey → quantity`.

**Accordion** (empty search), all rows are `CollapsibleRow` (LST-04: `leading` slot, toggle `<button>` with `summary` + chevron, `actions` slot):
- **Section rows:** collapsed at first; summary = name and `formatItemCount(itemCount)` ("5 items", "No items"). Expanded, a section shows its direct items, then its subsections.
- **Subsection rows:** collapsed at first; summary = name and its item count; `actions` slot = **Add** (`AppButton` secondary, small), accessible name `copy.addSubsectionLabel(name)` "Add Risotto", disabled when the subsection has no items. Expanded, it shows its items.
- **Item rows** (plain rows, not collapsible): name, note in `--type-small` muted, one line; a **+** `IconButton` with accessible name `copy.addItemLabel(name)` "Add Rice". When the item's `nameKey` is on the list the row also shows "✓ ×2" (the list item's quantity; "✓ ×1" at 1) with accessible text `copy.onListLabel(q)` "On the list, quantity 2" (PLAN §13.4); **+** still adds and merges.
- Expanded/collapsed state lives in the component for as long as it is mounted. Clearing the search restores the accordion exactly as it was.

**Search** (non-empty after trim):
- A flat list of every library item whose `searchKey(name)` contains `searchKey(query)` (P14; "creme" finds "Crème fraîche"; names only), in library order.
- Each result shows the name; its path (`sourcePath`: "Dinner › Risotto", or "Dinner" for a direct item); the on-list "✓ ×2"; a **+** ("Add Parmesan").
- No match: `copy.noLibraryMatch(q)` → `Nothing in your library matches "xyz".` with the trimmed query as typed.

**Empty library** (no sections):
- "Your library is empty. Add sections in your Library." with [Go to library] (`AppButton` with `to` `/library`).
- [Go to library] closes the picker (`close()`: on wide this sets `isColumnOpen = false`), then navigates to `/library`.

### Adding (PLAN §7.5.3, P9, P19)

| Action | Call | Toast |
|---|---|---|
| **+** on an item not on the list | `addLibraryItem(listId, itemId)` → `{ kind: 'added', item }` | `useToast().show({ message: copy.addedToast(item.name) })` "Added Rice" (3 s) |
| **+** on an item already on the list | → `{ kind: 'merged', item, existingSourceLabel }` | `useMergeToast().showMergeToast(result)` (LST-13): "Parmesan is already on the list (from Risotto)" with **+1** (5 s), using the existing item's saved name; +1 disabled at quantity 99 |
| **Add** on a subsection | `addSubsection(listId, subsectionId)` → `{ added, merged, subsectionName }` | `copy.subsectionAddedToast(result)` (3 s, no action), see below |

`subsectionAddedToast({ added, merged, subsectionName })`, owned here:
- `added > 0` and `merged > 0`: "Added 4 from Risotto · 2 already on the list"
- `merged === 0`: "Added 4 from Risotto" ("Added 1 from Risotto")
- `added === 0`: "All 6 from Risotto are already on the list"; with `merged === 1`: "1 from Risotto is already on the list"

- A `Result` error from `addLibraryItem` (e.g. the list was archived in another tab) shows its message as a 3 s toast when non-empty; otherwise nothing.
- `addSubsection` throws instead (LST-09: `not found`, `list is archived`, e.g. after a change in another tab): catch it, show no toast, and leave the picker as it is; nothing was written.
- Merges never change quantity or the ticked state, except through an explicit **+1** tap (PLAN §19).
- Focus stays on the button that was pressed. The picker stays open after an add.
- Picker toasts replace each other (one toast at a time, LST-05).

### Keyboard (Picker board, "Add focused")
- Tab order: Done (or × on wide) → search → each row's toggle → that row's Add, or an item's + .
- Enter or Space on a toggle expands or collapses it.
- Focus ring per PLAN §8.2.

### Wording (add to `src/domain/copy.ts`, Lists group)
Add: "Add from library", "Search your library", "Clear search", `addItemLabel(name)` "Add Rice", `addSubsectionLabel(name)` "Add Risotto", `onListLabel(q)` "On the list, quantity 2", `noLibraryMatch(q)`, "Your library is empty. Add sections in your Library.", "Go to library", `subsectionAddedToast(result)`.

Reuse, don't redefine: `addedToast`, `mergedToast`, "+1", `useMergeToast` (LST-13); "Done", "Close" (LST-04).

### E2E helper (`tests/e2e/helpers/lists.ts`, extends LST-12's file)
`openPicker(page)`: on a build-mode page, if the viewport is ≥ 1024 px the column is already open (it waits for its "Search your library" box); otherwise it taps **Add from library** and waits for the sheet. Tests locate item buttons with `getByRole('button', { name: 'Add Rice', exact: true })` so "Add Rice" never matches "Add Rice vinegar".

### Existing code to build on
- LST-13: `ListBuildView`, the quick-add row and empty state, `useMergeToast`, `copy.addedToast`, `copy.mergedToast`.
- LST-10 / LST-11: `tests/e2e/helpers/library.ts` (`createSection`, `addSubsection`), `tests/e2e/helpers/seed.ts` (`seedDatabase`).
- LST-12: `tests/e2e/helpers/lists.ts` (`createList`).
- LST-08 / LST-09 (PLAN §6.1–6.3): `getLibraryTree`, `getListItems`, `addLibraryItem`, `addSubsection`, `changeQuantity`.
- LST-03 / LST-04 / LST-05 / LST-07: `useBreakpoints`; `AppSheet` (`fullScreen`), `CollapsibleRow`, `IconButton`, `AppButton` (with `to`); `useToast`; `copy`, `searchKey`, `nameKey`, `sourcePath`, `formatItemCount`.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Adding to archived lists: there is no picker on the read-only view.
- Editing the library from the picker.
- Quick add (LST-13).

### As built in LST-03 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.

### As built in LST-13 (read before starting)

- `src/views/ListBuildView.vue` wraps everything in `.list-build` (a flex column, `max-width: var(--content-max)`, centred below 1024 px and left-aligned from 1024 px). The library column goes beside it from 1024 px; the CSS comment there marks the spot.
- `src/composables/useMergeToast.ts`: `useMergeToast().showMergeToast({ item, existingSourceLabel })` shows "Parmesan is already on the list (from Risotto)" with **+1** (disabled at quantity 99). Use it for a picker add that returns `merged`, instead of a second copy.
- `src/composables/useListData.ts` gives the list, its items and the sections live, and hides the previous list's results when the id changes. `useListBuildActions.ts` holds the build-mode actions.
- The toast centres over the last `[data-toast-anchor]` element (LST-05). Today only `AppShell`'s page has one. If the toast should sit over the list column when the picker is open, put `data-toast-anchor` on `.list-build`.
- Duplicate and merge messages name the stored item ("Parmesan", not the typed "parmesan"; user decision after LST-13).

## Acceptance criteria
- [ ] The accordion shows sections collapsed with counts. Expanding Dinner shows its direct items, then Risotto and Pasta. The subsection's **Add** is outside its toggle button and disabled for an empty subsection — component test `tests/unit/components/LibraryPicker.test.ts`.
- [ ] Search "parm" lists both Parmesans with paths "Dinner › Risotto" and "Dinner › Pasta". "creme" finds "Crème fraîche". "xyz" shows `Nothing in your library matches "xyz".`. Clearing restores the previously expanded rows — component test.
- [ ] An item on the list with quantity 2 shows "✓ ×2" with accessible text "On the list, quantity 2" — component test.
- [ ] Toasts: "Added Rice" (3 s); merged with and without "(from …)" via `showMergeToast`, **+1** raises the quantity by 1 and is disabled at 99; subsection cases "Added 4 from Risotto · 2 already on the list", "Added 4 from Risotto", "All 6 from Risotto are already on the list", "1 from Risotto is already on the list" — unit test for `subsectionAddedToast` plus component test with LST-09's repo.
- [ ] Empty library shows "Your library is empty. Add sections in your Library."; [Go to library] closes the picker (on wide `isColumnOpen` becomes false) and routes to `/library` — component test.
- [ ] < 1024 px: **Add from library** opens a full-screen sheet with Done; Escape and Done close it and focus returns to the button that opened it; a route change closes it; widening to 1024 px with the sheet open closes it and shows the column — component tests with mocked `matchMedia`.
- [ ] ≥ 1024 px: the column is open on arrival and **Add from library** has `aria-pressed="true"`; × hides it, sets `aria-pressed="false"` and focuses the button; pressing the button brings it back and focuses the search box; it stays hidden when opening another list in the same session — component test.
- [ ] The empty state of an empty list shows the sentence and an **Add from library** button that opens the picker — component test.
- [ ] Layout at 1280 px: list column 720 px, gap 24 px, library column 400 px; at 360 px the header button shows no icon; a toast centres over the list column — `run-app` screenshots plus an E2E bounding-box check on Desktop Chrome.
- [ ] E2E journey 2 (`tests/e2e/lists.spec.ts`, "J2: Add next to Risotto adds three items"): build Dinner › Risotto (Rice, Chicken stock, Parmesan) and Dinner › Pasta (Parmesan, …) with `createSection` and `addSubsection`, `createList(page)`, `openPicker(page)`, tap **Add** next to Risotto: Rice, Chicken stock, Parmesan appear with quantity 1. All three projects.
- [ ] E2E journey 3 ("J3: merging Parmesan offers +1"): continuing, add Parmesan from Pasta. There is still one Parmesan row with quantity 1 and source line "Risotto, Pasta". The toast "Parmesan is already on the list (from Risotto)" offers +1; tapping it makes the quantity 2. All three projects.
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820 (`--click "button=Add from library"` on phones), light and dark, sample backup seeded; `--axe` clean on `/lists/list-active` with the picker open.
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes.

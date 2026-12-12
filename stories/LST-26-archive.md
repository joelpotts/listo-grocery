# LST-26 · Archive screen and archived list

| Field | Value |
|---|---|
| Milestone | M3 Lists |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-13 |
| Plan refs | PLAN §7.7, §7.8, §7.4 (Archive link), §7.10, §7.5.4 (grouping), §6.3, §8.5, §8.6 (Archive rows have a ⋮ menu), §8.7 (archived delete text), §13.2, §13.4, D2, D12, D13, P4, P12, P19 |
| Design refs | "Listo design" v2. **Archive:** Archive, Archive empty, Archived list (read-only). **Components:** Row menu, Confirm dialog, Banner, List row (build mode). |

## Goal
Finished lists can be found again: `/archive` lists them newest first, each opens as a read-only list at `/lists/:id`, and from either place a list can be duplicated as a new list, restored, or deleted.

## Spec

### Archive screen (`src/views/ArchiveView.vue`)
Replace the placeholder for `/archive`.
- `PageHeader` title "Archive", `backTo` `/`.
- Data: `useLiveQuery(getArchivedLists)` (LST-09), ordered by `archivedAt` **newest first**.
- One card of rows (`<ul>`), no drag handles. Row: a `RouterLink` to `/lists/:id` that contains both the name (`--type-body`) and the meta line "Archived 9 Dec 2026 · 12 items" (`archivedMeta`: `formatDate(archivedAt)` + `formatItemCount(itemCount)`; "Archived 9 Dec 2026 · 1 item", "Archived 9 Dec 2026 · No items"), so its accessible name is "Shopping 2 Dec Archived 2 Dec 2026 · 2 items" and two lists with the same name stay distinguishable; then the ⋮ button.
- Row menu (`RowMenu`, `label` "More actions for Shopping 2 Dec"): **Duplicate as new list**, **Restore**, **Delete** (divider before Delete, danger).
  - Duplicate as new list → `duplicateList(id)` (P12: default name, all unticked, quantities, notes and sources kept) → `router.push('/lists/<new id>')` (no `editName` state) → toast "Made a new list from Shopping 2 Dec" (`duplicatedToast`, 3 s).
  - Restore → `restoreList(id)` (active, at the end, ticks kept) → toast "Restored Shopping 2 Dec" (3 s, no Undo, PLAN §7.10). Stay on `/archive`; the row disappears. Focus moves to the next row's link, else the previous row's link, else the page `<h1>`.
  - Delete → with items, `ConfirmDialog` title "Delete list", message `deleteListConfirm` "Delete Shopping 2 Dec and its 2 items?" ("…and its 1 item?"), confirm "Delete", focus on Cancel (PLAN §8.7 overrules the design's shorter text); with no items, no confirm. Then `deleteList(id)`, stay on `/archive`, `useUndo().offer(snapshot, deletedToast("Shopping 2 Dec"))` → "Deleted Shopping 2 Dec" (5 s). Focus moves to the next row's link, else the previous row's link, else the page `<h1>` (made focusable with `tabindex="-1"`).
- Loading: no rows and no empty state until the first emission.
- Empty: `EmptyState` "Lists you finish shopping end up here." (no button).
- From 1024 px: one centred column (`--content-max`), same rows.

### Archived list, read-only (PLAN §7.8, P4)
Fill the archived branch LST-13 left in `src/views/ListBuildView.vue`, as `src/components/lists/ArchivedList.vue`.
- Loading: while `getList(id)` or `getListItems(id)` hasn't emitted (`undefined`), render nothing below the header. `null` → LST-13's `MissingState` branch (unchanged).
- `PageHeader` (LST-03 API): `title` = list name (`editable` not set), `meta` = `formatItemCount(itemCount)` ("2 items"), `backTo` `/archive`, `backLabel` "Archive", and in its `actions` slot a ⋮ `RowMenu` with `label` "More actions for Shopping 2 Dec" and the items **Duplicate as new list**, **Restore**, **Delete** (divider before Delete, danger). No view toggle, no quick add, no picker, no Start shopping, no Share.
- Primary action **Duplicate as new list** (`AppButton` primary, large): below 1024 px in the `BottomBar` (LST-03); from 1024 px in the `PageHeader` `actions` slot, before the ⋮.
- Under the header a non-dismissible banner "Archived 2 Dec 2026" (`archivedBanner(formatDate(archivedAt))`). Use LST-04's `AppBanner` with `dismissible: false`: no close button, no `dismissLabel`, static text with no `role` and no live region.
- Items: grouped or flat following `useListView()` (LST-13), the same group headings and cards as build mode, with ticks as they were at finish. Use `ListItemRow` with a new `readonly` prop (add it to LST-13's component): no stepper, no handle, not interactive (plain `<li>` content: no button, no click handler, not focusable); shows "×2" when quantity > 1, the note and the source line. A ticked item shows a filled check icon (`aria-hidden="true"`), its name struck through, and a visually hidden text " ticked" after the name (`copy.tickedSuffix`, so a screen reader reads "Rice ticked"). Ticked items stay in their group (no "In cart" group here).
- An archived list with **no items** shows, under the banner, one card with the text "No items" (`formatItemCount(0)`, secondary text); Duplicate as new list stays available.
- Actions (from the ⋮ menu or the primary button):
  - Duplicate as new list → as on the Archive screen (`router.push` to the new list, no `editName`, toast "Made a new list from Shopping 2 Dec").
  - Restore → `restoreList(id)` → toast "Restored Shopping 2 Dec" (3 s); stay on `/lists/:id`, which now renders build mode because the list is active (no edit mode on the name); focus moves to build mode's `<h1>`.
  - Delete → same confirm rule and text as above; then, navigate first (so the missing state never flashes): `await router.replace('/archive')`, `snapshot = await deleteList(id)`, `useUndo().offer(snapshot, deletedToast(name))`. Focus lands on the Archive page `<h1>`.
- `/lists/:id/shop` for an archived list redirects here (LST-15 owns and tests that redirect).

### Wording (`src/domain/copy.ts`, Archive group; reuse what exists)
"Archive", `archivedMeta(date, count)` "Archived 9 Dec 2026 · 12 items", "Lists you finish shopping end up here.", "Duplicate as new list", "Restore", `restoredListToast(name)` "Restored Shopping 2 Dec", `archivedBanner(date)` "Archived 2 Dec 2026", `tickedSuffix` " ticked" (visually hidden). Reuse `duplicatedToast` and `deleteListConfirm` and the title "Delete list" from LST-12, and `deletedToast` from LST-07.

### Existing code to build on
- Planned in LST-13: `ListBuildView` archived branch, `ListItemRow`, `useListView`, group card styling. LST-12: `duplicatedToast`, `deleteListConfirm`, "Delete list". LST-07: `deletedToast`.
- Planned in LST-09: `getArchivedLists` (`ListSummary[]`), `duplicateList`, `restoreList`, `deleteList`, `getList`, `getListItems`, `groupListItems`, `seedList` builder.
- Planned in LST-12: the Lists screen's "Archive (N)" link (hidden at 0), `createList(page)` E2E helper. LST-13: build-mode list menu **Archive**.
- Planned in LST-03/04/05: `PageHeader`, `MissingState`, `RowMenu`, `ConfirmDialog`, `EmptyState`, `AppBanner`, `AppButton`, `useToast`, `useUndo`.

### Out of scope
- Archiving itself (LST-13 menu, LST-15 Finish & archive) and the Archive link on Lists (LST-12).
- Ticking items before archiving in journey 6: LST-24 adds `J6: a duplicate of a ticked archived list is unticked` to LST-15's `tests/e2e/shopping.spec.ts`, because it needs shopping mode; until then "all items unticked after duplicate" is proven by LST-09's unit tests (P12).

### As built in LST-12 (read before starting)
- The Lists screen links to `/archive` with "Archive (n)". Reuse `copy.listMeta`, `copy.deleteListConfirm`, `copy.deleteListTitle`, `copy.duplicatedToast`, `copy.deletedToast` and `useListActions()` (`src/composables/useListActions.ts`) where they fit.

### As built in LST-13 (read before starting)

- `src/views/ListBuildView.vue` already has an archived branch: for a list with `status === 'archived'` it shows only a `PageHeader` with the list name and a back link to `/archive`, labelled `copy.archiveBackLabel`. Replace that branch with the read-only list. Don't add a second route.
- `src/components/lists/ListItemRow.vue` has no read-only mode yet (its props are `item` and an optional `handle`). Add one, or render rows without the edit button, so the archived list opens no edit sheet.

### As built in LST-14 and LST-15 (read before starting)

- Shopping mode (`src/views/ListShopView.vue`) redirects an archived list from `/lists/:id/shop` to `/lists/:id`, so the read-only view only has to exist at that path.
- `ListBuildView.vue` now wraps the active list in `.list-build__list` (it carries `data-toast-anchor`) with `LibraryPicker` beside it. The picker is mounted only for active lists. The archived branch is unchanged.

### As built in LST-18 (read before starting)

- Active lists have Share in `LIST_BUILD_MENU_ITEMS` (`src/components/lists/listBuildMenu.ts`) and a header Share button from 1024 px in `ListBuildView.vue`. Archived lists get no Share (PLAN §9.4 / story out of scope): the read-only view uses its own menu (Duplicate as new list, Restore, Delete), not the active list's.
- The Lists screen's row menu (`listMenu.ts`) gained Share too. The Archive screen's rows need their own menu items.

## Acceptance criteria
- [ ] Archive lists archived lists newest `archivedAt` first with "Archived 9 Dec 2026 · 12 items" (also "1 item", "No items") — component test `tests/unit/views/ArchiveView.test.ts`
- [ ] Empty archive shows "Lists you finish shopping end up here." with no button; loading shows neither rows nor the empty state — component test
- [ ] Row menu Duplicate as new list opens the new active list and toasts "Made a new list from Shopping 2 Dec" (3 s); Restore toasts "Restored Shopping 2 Dec" (3 s, no action) and the row leaves the archive, focus moving to the next row's link — component tests plus repo assertions, fake timers for durations
- [ ] Each row link's accessible name includes the meta line ("Shopping 2 Dec Archived 2 Dec 2026 · 2 items") — component test
- [ ] Deleting an archived list with 2 items asks "Delete Shopping 2 Dec and its 2 items?" with focus on Cancel; with no items it deletes at once; the toast "Deleted Shopping 2 Dec" has Undo and lasts 5 s; Undo restores the list as archived with its items and ticks; after the delete focus is on the next row's link, or on the `<h1>` when the archive is empty — component tests plus repo assertions
- [ ] `/lists/:id` for an archived list shows the name (not editable), "Archived 2 Dec 2026", read-only rows with ticks as stored (a ticked row's text reads "Rice ticked"), the ⋮ menu with Duplicate as new list / Restore / Delete, the Duplicate as new list button, and no stepper, handle, quick add, toggle or Start shopping; rows contain no button and no focusable element — component test
- [ ] While `getList` hasn't emitted nothing renders below the header; an archived list with no items shows "No items" and still offers Duplicate as new list — component test
- [ ] Restore from the read-only view keeps the URL and shows build mode; Delete from it calls `router.replace('/archive')` before `deleteList` (call order asserted) and offers Undo — component tests
- [ ] E2E journey 6 (`tests/e2e/lists.spec.ts`, title "J6: …"): create a list with 2 typed items, archive it from its menu, open Archive, choose Duplicate as new list: a new active list opens with the same 2 items — all three Playwright projects
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, against the Archive frames; `--axe` clean on `/archive` and an archived `/lists/<id>`
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

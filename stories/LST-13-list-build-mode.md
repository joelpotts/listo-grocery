# LST-13 · List build mode

| Field | Value |
|---|---|
| Milestone | M3 Lists |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | LST-12 |
| Plan refs | PLAN §7.5.1–§7.5.4, §7.1 (missing list, bottom bar), §7.10, §5.3 (quantity, merge, validation), §6.3, §8.1, §8.5, §8.6 #2 #5 #6 #7, §8.7, §13.4, D2, D10, D12, D13, P9, P10, P12, P19 |
| Design refs | "Listo design" v2. **List build:** Grouped view, Flat view, Editing the name, Edit sheet, Edit sheet typed-in item, Toasts, Grouped 360 × 640, Flat 360 × 640, Dragging in flat view, Empty list, List menu, Grouped view Dark. **Desktop:** List build + library (the list column and page header only), Edit dialog. **Components:** List row (build mode), Quantity stepper, Page header, Segmented control, Bottom sheet / dialog, Toast. |

## Goal
An active list can be built and edited at `/lists/:id`: rename it inline, type items in, change quantities, edit or remove items, switch between Grouped and Flat view, reorder in Flat view, and duplicate, archive or delete the list from its menu. This is the screen people spend most time on before going to the shop.

## Spec

### Route and states (`src/views/ListBuildView.vue`)
Replace the placeholder for `/lists/:id` (route created in LST-03). Data through `useLiveQuery` only: `getList(id)` and `getListItems(id)` from `listsRepo`, `getSectionsWithCounts()` from `libraryRepo` (section order for grouping), all re-subscribed when `route.params.id` changes. A change made in another tab shows up without a reload. `useLiveQuery` returns `undefined` while loading; `getList` resolves to `null` for an unknown id.

| State | What renders |
|---|---|
| Loading (`list` is `undefined`) | Nothing inside `<main>`: no header, no empty state flash |
| List not found (`list` is `null`) | `MissingState` (LST-03) with "This list no longer exists." and [Go to lists] → `/` |
| List is archived (`list.archivedAt` set) | Only the `PageHeader` with the list name (not editable), `backTo` `/archive`, `backLabel` "Archive". LST-26 fills this branch; leave one clearly named `v-if` branch for it |
| Active, no items | Header, quick add, the empty state with the sentence "Add things from your library, or type them above." only (LST-14 adds its button), Start shopping disabled |
| Active, with items | Header, quick add, view toggle, the items in Grouped or Flat view, Start shopping enabled |

### Header (`PageHeader`, PLAN §7.5.1, §8.6 #7)
Uses the canonical `PageHeader` API (LST-03) exactly:
- `title` = list name, `backTo` `/`, `backLabel` "Lists", `meta` = `copy.listMeta(itemCount, checkedCount)` (LST-12): "6 items · 1 in cart", "1 item", "No items".
- `editable`, `editLabel` "List name", `editError`, `v-model:editing`. On phones the name sits in the `AppBar` with a pencil; from 768 px it is the page title with a pencil (LST-03 does this).
- **Inline name editing** (LST-03 renders the field with the whole name selected, the **Done** button, Escape cancel and the blur rules):
  - On `rename(name)`: call `renameList(id, name)`. Success → `editError = undefined`, `editing = false`. A `Result` error → `editError = error.message` ("Enter a name." for `'required'`), `editing` stays `true`, the old name stays saved.
  - Escape → `editing = false`, nothing saved. Blur with an empty name reverts silently (PageHeader). Whenever `editing` becomes `false`, clear `editError`.
  - Input `maxlength="80"`; the "8 / 80" counter follows TextField behaviour (shown while focused or within 10 characters of the limit, PLAN §8.6).
- **Arriving with `history.state.editName === true`** (set by LST-12's New list and Duplicate, and by this story's Duplicate): set `editing = true`, then clear the flag with `history.replaceState({ ...history.state, editName: false }, '')` so a reload doesn't re-open it. Check this when the view mounts **and** when `route.params.id` changes (Duplicate goes from one list to another in the same view instance), once the list has loaded.
- **List menu** (`RowMenu`, `label` `copy.moreActionsFor(name)` "More actions for Shopping 9 Dec"), in the header `actions` slot on every size. Items in this order: **Rename**, **Duplicate**, **Archive**, **Delete** (divider before Delete, danger). **Share** is added by LST-18 between Duplicate and Archive (design order: Rename, Duplicate, Share, Archive, Delete).
  - Rename → `editing = true`.
  - Duplicate → `duplicateList(id)` (P12), toast `copy.duplicatedToast(name)` "Made a new list from Shopping 9 Dec" (3 s, no action), then `router.push({ path: '/lists/' + newId, state: { editName: true } })` (same arrival as LST-12).
  - Archive (no confirm, P10) → `await router.replace('/')`, then `archiveList(id)`, then `useUndo().offer(snapshot, copy.listArchived)` ("List archived", LST-12). Undo puts it back as active at its old position.
  - Delete → if the list has items, `ConfirmDialog` title "Delete list", message `copy.deleteListConfirm(name, itemCount)` ("Delete Shopping 9 Dec and its 12 items?", "…and its 1 item?" for one), confirm label "Delete", danger, initial focus on Cancel; Cancel does nothing else. With no items: no confirm. Then `await router.replace('/')`, `deleteList(id)`, `useUndo().offer(snapshot, copy.deletedToast(name))` ("Deleted Shopping 9 Dec", LST-07). Undo restores the list and its items.

### Quick add (PLAN §7.5.2, P9)
- `AddItemInput` at the top, placeholder "Add an item…", accessible name "Add an item".
- Enter with text → `addAdHocItem(listId, name)`; on success the input clears and keeps focus.
  - `kind: 'added'` → no toast (P9). The new row appears at the end (Flat) or at the end of "Other" (Grouped).
  - `kind: 'merged'` → `showMergeToast(result)` (below).
  - `Result` error → `error.message` under the input ("Enter a name." for `'required'`), text kept.
- Enter with an empty or whitespace-only input does nothing (no error, no write).
- The **Add from library** button (next to quick add) and the empty state's button are owned by LST-14. Leave their places in the layout empty: no placeholder markup.

### Merge toast and +1 (PLAN §7.5.3, §5.3, P19)
`src/composables/useMergeToast.ts`, owned here and reused by LST-14:
```ts
export function useMergeToast(): {
  showMergeToast(result: { item: ListItem; existingSourceLabel?: string }): void;
};
```
- `result.item` is the existing list item after the merge; the toast uses its **saved** name, not the typed text. Message `copy.mergedToast(item.name, existingSourceLabel)`: "Parmesan is already on the list (from Risotto)"; without " (from …)" when `existingSourceLabel` is undefined (the existing item is ad hoc): "Milk is already on the list".
- `useToast().show({ message, action: { label: '+1', run: () => changeQuantity(item.id, 1), disabled: item.quantity >= 99 } })`. It has an action, so it lasts 5 s (LST-05 default; no `durationMs`).
- Also add `copy.addedToast(name)` "Added Rice" here (used by LST-14).

### View toggle (PLAN §7.5.1, §7.5.4)
- `SegmentedControl` with options Grouped / Flat, `label` "List view". Shown only when the list has items.
- `src/composables/useListView.ts` (owned here): `useListView(): { listView: Readonly<Ref<ListView>>; setListView(v: ListView): Promise<void> }`, live from `meta.listView` (default `'grouped'`), writes with `setMeta('listView', v)`. One global setting for every list and shopping mode (LST-15 and LST-26 reuse it).

### Grouped view (PLAN §7.5.4, §8.6 #6, D3)
- `groupListItems(items, sections)` (LST-09). Each group: a heading (`--type-group-heading`, 14 px bold, secondary text, as typed) **above** its own card of rows. Orphan groups (D3) and "Other" look exactly like the rest.
- No drag handles in Grouped view.

### Flat view (PLAN §7.5.4, D10)
- One card, all items in `order`, inside `DragList` (`label` "Reorder items", `itemName: i => i.name`). The `item` slot's `handle` bindings are passed to the row, which renders `<DragHandle v-bind="handle" />` (LST-06; accessible name "Reorder Rice", keyboard per D10, announcements from §13.4 done by `DragList`). `reorder(ids)` → `reorderListItems(listId, ids)`; the order shown always comes from the live query.
- List item rows have **no** row menu (PLAN §7.5.4).

### Row (`src/components/lists/ListItemRow.vue`, PLAN §7.5.3, §8.6 #2)
```ts
interface Props { item: ListItem; handle?: HandleBindings }  // HandleBindings from LST-06 DragList; handle only in Flat view
// emits: edit(), changeQuantity(delta: 1 | -1)
```
- Content: name (`--type-body`, wraps to at most 2 lines, then ellipsis); note (`--type-small`, 1 line, ellipsis); source line (`--type-small`, ↳ icon, 1 line, ellipsis) with `sourceLine(item.sources)` ("Risotto, Pasta"); no source line for ad-hoc items. `QuantityStepper` (LST-06) on the right with `itemName` (accessible names "Decrease quantity of Rice" / "Increase quantity of Rice"), fixed 112 px, never shrinks; note and source truncate first.
- Stepper `update:modelValue` → emit `changeQuantity(±1)`; the view calls `changeQuantity(id, delta)`. − disabled at 1, + at 99 (the stepper does this). No toast for stepper changes.
- The rest of the row is one `<button>` whose accessible name is the item name; activating it emits `edit`. With `handle` set, `<DragHandle v-bind="handle" />` sits on the left (40 px); the text column keeps at least 150 px at 360 px wide.
- LST-26 will add a `readonly` prop.

### Edit sheet (`src/components/lists/ListItemEditSheet.vue`, PLAN §7.5.3)
```ts
interface Props { open: boolean; item: ListItem | null }
// emits: update:open(value), deleted(snapshot: Snapshot, name: string)
```
- `AppSheet` titled "Edit item" (bottom sheet < 1024 px; centred 480 px dialog with an extra Cancel ≥ 1024 px). The sheet loads its fields from `item` each time it opens.
- Fields: `TextField` "Name" (`maxlength` 80, counter), `TextArea` "Note" (`maxlength` 200, counter), "Quantity" with a `QuantityStepper`, "Sources": read-only list of `sourcePath(source)` ("Dinner › Risotto"), or "Added by hand" when there are none. Long notes wrap fully here. Counters follow TextField behaviour (while focused or near the limit).
- Focus order: Name → Note → − → + → Delete → Save → Close (×). Focus starts in Name.
- **Save** → if name (trimmed), note and quantity are unchanged, close without a write. Else `updateListItem(id, { name, note, quantity })`. A `Result` error shows `error.message` under Name (`'required'` "Enter a name.", `'duplicate'` "Rice is already on this list.") and focus moves to Name. Success closes the sheet; focus returns to the row's button.
- **Delete** (`AppSheet` `footer-start` slot, danger; **Save** primary in the `footer` slot) → `deleteListItem(id)`, emit `deleted(snapshot, item.name)` and close. The view calls `useUndo().offer(snapshot, copy.removedToast(name))` ("Removed Rice") and moves focus to the next row in **visual order** (the order on screen: in Grouped view across groups, top to bottom; in Flat view by `order`), else the previous row, else the quick-add input (PLAN §8.5). Focus goes to that row's main button. After Undo, focus goes to the restored row's button.
- Escape, the scrim, × or Cancel close without saving.
- Quantity in the sheet is held locally and saved with Save, not on each tap.

### Start shopping (PLAN §7.5.1, §7.1, D12)
- `AppButton` primary, large, label "Start shopping", icon "Start shopping", `to` `/lists/:id/shop` (LST-04: a link when enabled, a disabled `<button>` when the list has no items, still visible).
- Below 1024 px it sits in the `BottomBar`; from 1024 px it sits in the page header `actions`, before the ⋮ menu.

### Layout
- One column, max `--content-max` (720 px), cards on `--color-page`, spacing from tokens. From 1024 px the page is up to `--page-max` 1200 px and the list column stays ≤ 720 px; leave the right-hand space empty (LST-14 adds the library column and the list column's `data-toast-anchor`). Toasts are positioned by `ToastHost`.
- Light and dark from tokens only; no motion beyond the shared components (reduced motion respected by them).

### Wording (`src/domain/copy.ts`, Lists group; reuse what exists)
Add: "Add an item…", "Add an item", "Add things from your library, or type them above.", "List view", "Grouped", "Flat", "Start shopping", "Rename", "Duplicate", "Archive", "List name", "Edit item", "Name", "Note", "Quantity", "Sources", "Added by hand", "+1", `mergedToast(name, from?)`, `addedToast(name)` "Added Rice", `removedToast(name)` "Removed Rice".

Reuse, don't redefine: `listMeta`, `duplicatedToast`, `deleteListConfirm`, `listArchived`, "Delete list" (LST-12); `deletedToast` (LST-07); `moreActionsFor(name)` "More actions for Shopping 9 Dec" (LST-04); "Done", "Cancel", "Close", "Save", "Delete", "Back" (LST-04); `copy.reorderHandle` (LST-06); the `'duplicate'` and `'required'` messages come from the repo's `Result` (LST-09).

### Existing code to build on
- Planned in LST-03: `PageHeader` (`title`, `meta`, `backTo`, `backLabel`, `editable`, `editLabel`, `editError`, `v-model:editing`, emits `rename`, slot `actions`), `BottomBar`, `MissingState`, `useBreakpoints`, routes.
- Planned in LST-04: `AddItemInput`, `AppSheet`, `ConfirmDialog`, `RowMenu`, `SegmentedControl`, `TextField`, `TextArea`, `EmptyState`, `AppButton` (with `to`).
- Planned in LST-05: `useToast().show({ message, action?: { label, run, disabled? }, durationMs? })`, `useUndo().offer(snapshot, message)`.
- Planned in LST-06: `DragList` (`label`, `itemName`, slot `handle` bindings), `DragHandle`, `QuantityStepper`.
- Planned in LST-09: `listsRepo` (`getList`, `getListItems`, `renameList`, `duplicateList`, `archiveList`, `deleteList`, `addAdHocItem`, `changeQuantity`, `updateListItem`, `reorderListItems`, `deleteListItem`), `groupListItems`, `seedList` builder.
- Planned in LST-08: `getSectionsWithCounts()`.
- Planned in LST-07: `formatItemCount`, `sourceLine`, `sourcePath`, `copy`, `deletedToast`, `metaRepo`.
- Planned in LST-12: `copy.listMeta`, `duplicatedToast`, `deleteListConfirm`, `listArchived`; `tests/e2e/helpers/lists.ts` `createList(page)` (presses Escape, returns the name); New list and Duplicate set `history.state.editName`.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- The picker, the "Add from library" buttons, the library column and its toast anchor (LST-14). Shopping mode (LST-15). Share menu item and the desktop Share button (LST-18). The archived read-only view (LST-26).
- Don't create UI kit look-alikes; a missing variant goes into the owning component (note it in the report).

### As built in LST-03 and LST-06 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.
- `DragList`, `DragHandle` and `QuantityStepper` exist (catalogue, "exists (LST-06)"). `DragList` renders each slot inside an `<li data-item-id>` it owns: the slot content must not be another `<li>`. Escape during a keyboard lift stops propagation. Pointer dragging is not covered by any test yet: this story's E2E must drag one row with the mouse (Playwright `dragTo` on the handle) and check the saved order.
- `QuantityStepper` has `v-model`, `itemName` and `disabled?` only; the range is fixed at 1–99 (no `min`/`max` props).
- **Handle column:** `DragHandle` is 44 px wide, but PLAN §8.6 #2 gives flat-view items a 40 px handle column. Lay the column out at 40 px in `ListItemRow` with a scoped style (the handle keeps its 44 px hit target and overlaps the row padding by 4 px); do not change `DragHandle`.
- The inline list name uses `PageHeader` with `editable`, `editLabel` "List name", `editError` and `v-model:editing`; it emits `rename(name)`, and the field has `maxlength` 80 and no counter.

### As built in LST-12 (read before starting)
- New list and Duplicate on the Lists screen navigate with `router.push({ path: '/lists/' + id, state: { editName: true } })`; read `history.state.editName` on arrival and open the name field.
- `tests/e2e/helpers/lists.ts` `createList(page)` currently ends on the Lists screen and reads the name from the new list's link (build mode had no heading yet). Once this story's heading exists, simplify it as the original LST-12 spec describes (Escape, read the heading).
- `copy.moveUp` / `copy.moveDown` are in the Common group.

## Acceptance criteria
- [ ] States: with `list` `undefined` nothing renders inside `<main>` (no header, no empty state); `null` shows "This list no longer exists." with [Go to lists] → `/`; an archived list shows only the header with Back → `/archive`; an empty active list shows the sentence and no button — component tests `tests/unit/views/ListBuildView.test.ts` with mocked repos
- [ ] Meta reads "6 items · 1 in cart" with 6 items and 1 ticked, and "No items" for an empty list (from `copy.listMeta`) — component test
- [ ] Rename: `rename("  Weekend  ")` saves "Weekend" and sets `editing` false; `rename("")` sets `editError` "Enter a name.", keeps `editing` true and the old name saved; Escape saves nothing; the Rename menu item sets `editing` true; an 80-character name saves and the field accepts no 81st character — component tests
- [ ] Arriving with `history.state.editName === true` sets `editing` true and replaces the state with `editName: false`; mounting again with that state does not — component test
- [ ] Menu: Duplicate toasts "Made a new list from Shopping 9 Dec" and pushes `/lists/<new id>` with `editName: true`; Archive calls `router.replace('/')` **before** `archiveList` and offers "List archived" with Undo, and Undo makes it active at its old position; Delete of a list with 12 items asks "Delete Shopping 9 Dec and its 12 items?" with focus on Cancel; with 1 item "…and its 1 item?"; an empty list deletes without asking; `router.replace('/')` runs before `deleteList`; Undo ("Deleted Shopping 9 Dec") restores list and items — component tests plus repo-level assertions
- [ ] Quick add: Enter adds an ad-hoc item with quantity 1 and no toast, the input clears and keeps focus; typing "milk" when "Milk" is on the list shows "Milk is already on the list" with +1; whitespace-only Enter writes nothing — component tests
- [ ] `useMergeToast`: message uses the existing item's saved name; "(from Risotto)" appears only when `existingSourceLabel` is set; "+1" raises quantity 98 → 99; with quantity 99 the action has `disabled: true`; the toast lasts 5 s — unit tests with fake timers
- [ ] Stepper on a row: − disabled at 1, + disabled at 99, each tap calls `changeQuantity` with ±1 — component test
- [ ] Edit sheet: focus order Name → Note → − → + → Delete → Save → Close; Save with nothing changed writes nothing and closes; Save with an empty name shows "Enter a name." and focuses Name; renaming to another item's name shows "Rice is already on this list."; Sources lists "Dinner › Risotto" lines, or "Added by hand" — component tests
- [ ] Delete from the sheet removes the item and toasts "Removed Rice" with Undo; focus moves to the next row in visual order (in Grouped view the first row of the next group when the deleted row was last in its group), else the previous row, else quick add; after Undo focus is on the restored row's button — component tests
- [ ] Grouped view uses `groupListItems` order (library order, orphan groups A–Z, "Other" last), one card per group with its heading above, no handles; Flat view is one card with "Reorder Rice" handles and keyboard reorder that calls `reorderListItems` with the new order — component tests
- [ ] The Grouped/Flat choice is stored in `meta.listView` and survives a reload; default is Grouped — unit test for `useListView`
- [ ] Start shopping is a disabled `<button>` with no items and a link to `/lists/:id/shop` otherwise — component test; it is in the bottom bar below 1024 px and in the header from 1024 px — `run-app` screenshots
- [ ] E2E journey 4 (`tests/e2e/lists.spec.ts`, title "J4: …"): with `page.clock.setFixedTime(new Date('2026-12-09T12:00:00'))`, `createList(page)`, quick-add "Batteries", it appears under the "Other" heading in Grouped view without any prompt — all three Playwright projects
- [ ] Row layout at 360 px: for an item with an 80-character name, a note and a source, the row's `QuantityStepper` bounding box is 112 px wide and the name's text column is at least 150 px wide (`boundingBox()`), the same at 1280 px for the stepper — E2E in `tests/e2e/lists.spec.ts` (Pixel 7 project for 360-ish widths, or `page.setViewportSize({ width: 360, height: 640 })`)
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, against the List build frames (a 2-line name with a stepper at 360 px; note and source truncate first; text column ≥ 150 px at 360 px); `--axe` clean on `/lists/list-active` (sample backup seeded)
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

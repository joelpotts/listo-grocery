# LST-11 · Section screen

| Field | Value |
|---|---|
| Milestone | M2 Library |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | LST-10 |
| Plan refs | PLAN §7.1, §7.3, §7.10, §5.3, §6.1, §6.2, §8.1, §8.2, §8.5, §8.6, §8.7, §13.4, D2, D8, D10, D11, D12, D13, P15, P19 |
| Design refs | "Listo design" boards. **Section:** Dinner, Fast entry, Inline error, Edit item sheet, Moved toast, Empty section (Garden), Dinner 360 × 640. **Desktop:** Library (sections + section). **Components · Light / Dark:** Collapsible row, Add-item input, Drag handle row, Row menu, Bottom sheet / dialog, Confirm dialog, Text field |

## Goal
The section screen at `/library/:sectionId`. It shows a section's direct items, then its subsections. The user can type many items in a row, edit and move items, manage subsections, reorder everything and delete with Undo. Below 1024 px it is its own screen; from 1024 px it fills the detail column of LST-10's master-detail page.

## Spec

### Data
- `useLiveQuery(() => getSectionTree(sectionId), () => route.params.sectionId)` (PLAN §6.1). `getSectionTree` (LST-08) resolves to `null` for an unknown id, so the value is `SectionTree | null | undefined`.
- `undefined` (before the first emission): render nothing.
- `null` (the section doesn't exist, for example deleted in another tab): render `MissingState` (LST-03) with "This section no longer exists." and [Go to library] (→ `/library`).
- **Move to… options:** a second `useLiveQuery(getLibraryTree)` (LST-08, `SectionTree[]` in library order, each with its subsections in order). It is the only source for the options.
- When `sectionId` changes (the view is reused in the detail column), the expanded-subsection state resets to all collapsed.

### Header (`PageHeader`)
- `PageHeader` (LST-03 API): `title` = the section name; `meta` = the section note, when there is one; `level` = 2 when `useBreakpoints().isWide` (LST-10's master column holds the page's `<h1>`), else 1.
- **Back:**
  - Below 1024 px: `backTo: '/library'`, `backLabel: 'Library'` (accessible name "Back" in the app bar on phones; visible "Library" from 768 px).
  - From 1024 px: no Back, because the master column is visible.
- **⋮** with accessible name "More actions for Dinner": `RowMenu` with **Edit**, **Sort items A–Z**, **Delete**. Share is added by LST-18.
  - **Edit** opens `SectionFormSheet` (LST-10) in edit mode.
  - **Sort items A–Z** calls `sortSectionItemsAZ(id)`: it sorts direct items and each subsection's items; the subsection order is kept (D8). No toast (D13).
  - **Delete** calls LST-10's `useDeleteSection().deleteSection(section, { navigateTo: '/library' })`: confirm "Delete Dinner and its 2 subsections and 5 items?" when there is content, then `router.replace('/library')` **before** the delete (so `MissingState` never flashes), then "Deleted Dinner" with Undo.
- **+ Subsection** primary button: a + icon, the label "Subsection" and the accessible name "Add subsection".
  - Below 1024 px it sits in the `BottomBar`.
  - From 1024 px it sits in the detail column's header actions.

### Body
Layout (Section board "Dinner"):

1. If the section has **no items and no subsections** (Section board, "Empty section (Garden)"):
   - `EmptyState` text "Add items here, or group them in subsections like a recipe." with no button of its own.
   - Then the direct-items `AddItemInput`. It gets focus **on arrival only**: when the first non-`undefined` value for this `sectionId` is an empty section. A section that becomes empty while open doesn't move focus.
   - **+ Subsection** stays in the bottom bar or header.
   - No headings.
2. Otherwise:
   - **Heading "Items"** (h2, `--type-group-heading`).
   - A card with the direct items in a `DragList`, ending in an `AddItemInput` (placeholder "Add item…", accessible name "Add item to Dinner").
   - When there is at least one subsection: **heading "Subsections"**, then the subsections in a `DragList`. Each subsection is a card built from `CollapsibleRow` (LST-04), whose layout is: `leading` slot → toggle button (`summary` + chevron, `aria-expanded`, one tab stop) → `actions` slot.
   - **Subsection row:**
     - Collapsed by default.
     - `leading`: `<DragHandle v-bind="handle" />` (LST-06), accessible name "Reorder Risotto".
     - `summary`: "Risotto · 3 items" (`copy.subsectionSummary(name, count)` using `formatItemCount`, so "Pasta · No items" when empty), with the note on a second line when present.
     - `actions`: ⋮ with accessible name "More actions for Risotto".
     - Expanded, it shows its items in a `DragList` ending in an `AddItemInput` (placeholder "Add item…", accessible name "Add item to Risotto", PLAN §13.4).
     - Expanded state is local to the view and survives live-query updates.
   - **Library item row** (`library/LibraryItemRow.vue`, props `item: LibraryItem`, `handle: HandleBindings`; emits `edit`):
     - `<DragHandle v-bind="handle" />`, accessible name "Reorder Rice".
     - Name on one line with ellipsis (no stepper here, Section board, "Dinner 360 × 640").
     - Note in `--type-small`, muted, one line.
     - The rest of the row (name and note) is one `<button>` that emits `edit` and opens the item edit sheet.
     - **No row menu** on item rows: keyboard reordering is on the handle (D10).
- **Reorder:**
  - Items: within their container, `reorderItems(container, orderedIds)`.
  - Subsections: within the section, `reorderSubsections(sectionId, orderedIds)`.
  - Items can't be dragged between containers; moving uses Move to….
- The page scrolls while the app bar stays (phones).

### Fast entry (PLAN §7.3)
- Enter in an `AddItemInput` calls `createItem(container, { name })`.
- On success:
  - The input clears and keeps focus.
  - The new row is tinted with `--color-accent-subtle` for 1 s, then fades out. With reduced motion, no tint.
- On `duplicate` the text is kept and the error shows inline under the input with a red outline. It clears on the next edit.
  - Direct items: "Rice is already in this section."
  - In a subsection: "Parmesan is already in Risotto."
- Item duplicate messages echo the name as typed (the repo's `duplicateItemInSection(name)`), so adding "rice" next to "Rice" shows "rice is already in this section.".
- Duplicate matching uses `nameKey`: case-insensitive, **accent-sensitive** (D11). This overrules the design's "ignores case and accents" note (PLAN §8.7).
- Enter on an empty or whitespace-only input does nothing (no error, no write).
- The note is added later through the edit sheet.

### Subsection menu (`RowMenu`)

| Item | Action |
|---|---|
| Edit | `SubsectionFormSheet` in edit mode |
| Sort A–Z | `sortItemsAZ({ sectionId, subsectionId })`. No toast (D13). |
| Move up / Move down | `reorderSubsections`. Disabled at the first / last subsection. |
| Delete | If it has items: `ConfirmDialog` with title "Delete subsection", message "Delete Risotto and its 3 items?" ("its 1 item" at 1), confirm label "Delete", focus on Cancel. With no items it deletes without asking. `deleteSubsection(id)`, then `useUndo().offer(snapshot, copy.deletedToast('Risotto'))`. Focus then moves to the next subsection's toggle, else the previous one's, else the direct-items `AddItemInput`. After Undo, focus goes to the restored subsection's toggle. |

Share is added by LST-18.

### `library/SubsectionFormSheet.vue`
```ts
interface Props { open: boolean; sectionId: ID; subsection?: Pick<Subsection, 'id' | 'name' | 'note'> } // no subsection = new
// emits: update:open, saved: [subsection: Subsection, created: boolean]
```
- Same pattern as `SectionFormSheet` (LST-10). Title "New subsection" or "Edit subsection" (PLAN §13.4). Fields Name (`maxlength` 80) and Note (`maxlength` 200); counters are `TextField`/`TextArea` behaviour (shown while focused or near the limit, PLAN §8.6).
- Save calls `createSubsection(sectionId, input)` (added at the end) or `updateSubsection(id, input)`.
- Errors under the field named by `error.field`: `required` "Enter a name.", `duplicate` "There is already a subsection called Risotto here." (PLAN §5.3); focus to that field.
- After **creating**, the view expands the new subsection and focuses its `AddItemInput`. `AppSheet` must not return focus to the opener in that case: `AppSheet` has no `returnFocus` prop and LST-11 doesn't change basics, so the view focuses the new subsection's add input after the sheet's own focus restore (in a later task). After editing, focus returns to the opener as usual.

### Item edit sheet (`library/ItemEditSheet.vue`)
```ts
interface Props { open: boolean; item: LibraryItem; containers: { container: Container; label: string; name: string }[] } // name = subsection or section name, for the toast
// emits: update:open, moved: [snapshot: Snapshot, target: Container, targetName: string, itemName: string], deleted: [snapshot: Snapshot] // itemName = the name as saved
```
- `AppSheet` titled "Edit item". The view builds `containers` from `getLibraryTree()` and offers the toasts.
- Fields:
  - Name: 80, counter.
  - Note: 200, counter.
  - **Move to…**: a native `<select>`. It lists every container in library order: each section in `order`, then its subsections in `order`, labelled "Dinner" or "Dinner › Risotto" (`sourcePath`). The current container is selected.
- Buttons: [Delete] (danger) in `AppSheet`'s `footer-start` slot, [Save] (primary) in its `footer` slot. From 1024 px a centred 480 px dialog with an added Cancel.
- Focus order: Name → Note → Move to… → Delete → Save → Close (×).
- **Save:**
  1. If the container changed: `moveItem(id, target, { name, note })` (D14: move and rename in one transaction).
     - On `required`, show "Enter a name." under Name; on `duplicate`, show the target's message under Move to… ("Rice is already in Pasta." / "Rice is already in Breakfast."). **Nothing is saved**, and the sheet stays open.
  2. Else, if name or note changed: `updateItem(id, { name, note })`.
     - On `required`, show "Enter a name." under Name; on `duplicate`, show the item's own container message under Name ("Rice is already in Risotto." / "Rice is already in this section."). The sheet stays open.
  3. If container, name and note are all unchanged: Save just closes the sheet (no write).
  4. On a move: offer the move snapshot with `copy.movedToast(newName, targetLabel)` — "Moved Rice to Pasta", using the item's name **as saved** (the new name when it was renamed) and the target label = subsection name, else section name — with Undo (D2, P19).
     - If the target is in this section, it is expanded and the moved item is tinted for 1 s (none with reduced motion).
     - If the target is in another section, the item leaves this screen and nothing expands.
  5. Close the sheet; focus returns to the item row (or, after a move away, to the source container's `AddItemInput`).
- **Delete:** `deleteItem(id)`, then `copy.deletedToast('Rice')` ("Deleted Rice") with Undo. No confirm (PLAN §7.10). Focus moves to the next row, else the previous, else the container's add input.
- Escape or the scrim closes the sheet without saving.

### Wording (add to `src/domain/copy.ts`, Library group)
- "Items"
- "Subsections"
- "Subsection"
- "Add subsection"
- "New subsection"
- "Edit subsection"
- "Delete subsection"
- "Edit item"
- "Move to…"
- "Add item…"
- `addItemTo(name)` → "Add item to Risotto"
- "Add items here, or group them in subsections like a recipe."
- `deleteSubsectionConfirm(name, items)`
- `subsectionSummary(name, count)` → "Risotto · 3 items", "Pasta · No items"
- "Deleted …" toasts use LST-07's `deletedToast(name)`.
- `movedToast(item, target)` → "Moved Rice to Pasta"

Item duplicate texts come from LST-07 validation.

### E2E helpers
Extend `tests/e2e/helpers/library.ts` (LST-10) with `addSubsection(page, sectionName, subsectionName, itemNames)`. It may start on any page: it goes to `/library`, opens the section by its row link (works at every width), taps + Subsection (accessible name "Add subsection"), saves the name, then types each item into "Add item to <subsection>" with Enter. It ends on `/library/:sectionId` with the subsection expanded.

### Existing code to build on
- LST-10: `LibraryLayout` (this view renders in its detail slot from 1024 px), `SectionFormSheet`, `useDeleteSection` (`src/composables/useDeleteSection.ts`), `createSection` in `tests/e2e/helpers/library.ts`, `seedDatabase` in `tests/e2e/helpers/seed.ts`.
- Planned in LST-08 (PLAN §6.2): `getSectionTree`, `createSubsection`, `updateSubsection`, `deleteSubsection`, `reorderSubsections`, `createItem`, `updateItem`, `moveItem`, `deleteItem`, `reorderItems`, `sortItemsAZ`, `sortSectionItemsAZ`, `countSectionContents`, and `getLibraryTree()` (PLAN §6.1, `SectionTree[]` in library order) for the Move to… options. `getSectionTree` resolves to `null` for an unknown id (review decision 1).
- Planned in LST-03, LST-04, LST-05, LST-06, LST-07: `PageHeader`, `BottomBar`, `MissingState`, `useBreakpoints`; `AddItemInput`, `CollapsibleRow` (slots `leading`, `summary`, `actions`, `default`), `RowMenu`, `AppSheet`, `ConfirmDialog`, `TextField`, `TextArea`, `EmptyState`; `useUndo`; `DragList`, `DragHandle`; `copy`, `deletedToast`, `formatItemCount`, `sourcePath`.
- Sample data for `run-app`: `.claude/skills/run-app/fixtures/sample-backup.json` (ids `sec-dinner`, `sec-empty`, `sub-risotto`, `sub-pasta`).

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Moving a subsection to another section (PLAN §3.2).
- Share items in the menus: LST-18.
- Dragging items between containers.
- Undo for Sort (D13).

### As built in LST-10 (read before starting)
- `src/components/library/LibraryLayout.vue` (props `isEmpty`; slots `master` and default) is rendered by `LibraryView`; the child `<RouterView>` (this story's `SectionView`) goes in its default slot. Below 1024 px only the child route renders; from 1024 px it is the detail column. Use `PageHeader` `level` 2 when `useBreakpoints().isWide`. On `/library/:sectionId` with no sections, the detail column stays so `MissingState` can show.
- `library/SectionFormSheet.vue`: props `section?: Pick<Section, 'id' | 'name' | 'note'>`, `v-model:open` (required), emits `saved(section)`. Use it for the section header's Edit.
- `useDeleteSection()` (`src/composables/useDeleteSection.ts`) returns `{ deleteSection(section, { navigateTo? }): Promise<'deleted' | 'cancelled'>, confirm }`; render one `<ConfirmDialog v-bind="confirm.props" v-on="confirm.handlers" />` in the view. Deleting the section shown in the detail column needs `navigateTo` (it replaces the route before the delete).
- Duplicate-name errors name the **stored** record: typing "risotto" when "Risotto" exists shows "There is already a subsection called Risotto here." (user decision after LST-10). Item messages still echo the typed name.
- `copy.moveUp` / `copy.moveDown` ("Move up" / "Move down") are in the Common group; reuse them for subsection and item menus. `copy.edit`, `copy.sortItemsAZ`, `copy.nameLabel`, `copy.noteLabel` exist (Library group).
- E2E: `tests/e2e/helpers/library.ts` has `createSection(page, name)` and `sectionLinks(page)`; add `addSubsection` there. `tests/e2e/helpers/seed.ts` has `seedDatabase(page, data: SeedData)` (waits for the app to create the `listo` database, `put`s records in one IDB transaction, reloads).
- Pointer drag e2e: Playwright's `dragTo` doesn't trigger SortableJS; `tests/e2e/library.spec.ts` uses stepwise `page.mouse` moves (Desktop Chrome) and CDP touch (Pixel 7), skipped on iPhone 14.

## Acceptance criteria
- [ ] Direct items render first under "Items", then subsections under "Subsections", collapsed, reading "Risotto · 3 items" — component test `tests/unit/views/SectionView.test.ts`.
- [ ] An empty section shows "Add items here, or group them in subsections like a recipe." and a focused add input, with no headings — component test.
- [ ] Before the first emission nothing renders; a missing section id (`null`) shows "This section no longer exists." and [Go to library] — component test.
- [ ] Changing `sectionId` collapses all subsections; an empty section focuses its add input on arrival but not when it becomes empty while open — component test.
- [ ] Fast entry: Enter adds "Rice", clears the input and keeps focus. Adding "rice" again in the same container keeps the text and shows "rice is already in this section." (the typed name is echoed). "Parmesan" in Risotto when Risotto has "Parmesan" shows "Parmesan is already in Risotto.". "Créme" next to "Creme" is accepted (accent-sensitive, D11). An empty Enter writes nothing — component test.
- [ ] Names stop at 80 characters and notes at 200 in the sheets; the Name counter shows "8 / 80" while focused — component test.
- [ ] Subsection sheet creates "Risotto" at the end, expanded with focus in "Add item to Risotto"; a second "risotto" shows "There is already a subsection called Risotto here." — component test.
- [ ] Item edit sheet: Move to… lists "Dinner", "Dinner › Risotto", "Dinner › Pasta", "Breakfast" in library order with the current one selected. Moving Rice from Risotto to Pasta appends it at the end of Pasta and shows "Moved Rice to Pasta" with Undo. Undo puts it back at its old position. Moving into a container that has "Rice" shows the error and changes nothing. Renaming Rice to "Arborio rice" and moving it to Pasta in one Save gives "Moved Arborio rice to Pasta"; renaming to a name Pasta already has saves nothing (D14). Saving with nothing changed closes without a write — component test.
- [ ] Deleting the section from the header calls `router.replace('/library')` before `deleteSection`, so `MissingState` never renders — component test.
- [ ] Deleting an item shows "Deleted Rice" with Undo and moves focus to the next row; deleting a subsection with items asks "Delete Risotto and its 3 items?", focus on Cancel; an empty subsection deletes without asking — component test.
- [ ] Section menu Sort items A–Z sorts direct items and each subsection's items but keeps the subsection order, with no toast — component test.
- [ ] Subsection Move up / Move down are disabled at the ends; handles reorder by keyboard (Space, ↓, Space) and the new order persists — component test plus E2E.
- [ ] From 1024 px the screen renders inside LST-10's detail column with no back link and its title as an `<h2>`; below 1024 px its title is the `<h1>` and Back returns to `/library` — component test.
- [ ] E2E journey 1 (`tests/e2e/library.spec.ts`, "J1: build Dinner with Risotto and Pasta"): create section "Dinner", subsection "Risotto" with Rice, Chicken stock, Parmesan and subsection "Pasta" with Spaghetti, Parmesan, all by fast entry. Library then shows "Dinner" with "5 items". On all three projects.
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, `--reduced-motion` (no tint), with the sample backup seeded; `--axe` clean on `/library/sec-dinner` and `/library/sec-empty`.
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes.

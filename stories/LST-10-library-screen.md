# LST-10 · Library screen and master-detail frame

| Field | Value |
|---|---|
| Milestone | M2 Library |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-03, LST-04, LST-05, LST-06, LST-08 |
| Plan refs | PLAN §7.1, §7.2, §7.10, §5.3 (section name rule), §6.1, §6.2, §8.1, §8.2, §8.5, §8.6, §8.7, §13.4, D2, D10, D12, D13, P19 |
| Design refs | "Listo design" boards. **Library:** Empty, With sections, Section menu, New section sheet, Name error, Delete confirm, Toast after delete. **Desktop:** Library (sections + section). **Components · Light / Dark:** Row menu, Drag handle row, Bottom sheet / dialog, Confirm dialog, Empty state, Button |

## Goal
The Library screen at `/library`: the user sees their sections, creates, edits, reorders, sorts and deletes them (with Undo). From 1024 px wide, `/library` and `/library/:sectionId` become one master-detail page. The detail column is a slot that LST-11 fills with the section screen.

## Spec

### Routes and layout (`src/views/LibraryView.vue`, `src/components/library/LibraryLayout.vue`)
LST-03 created `/library` (`LibraryView`) with the child route `:sectionId` (named `section`, `SectionView`). This story makes `LibraryView` render `LibraryLayout`:

| Width | `/library` | `/library/:sectionId` |
|---|---|---|
| < 1024 px | The sections screen (below) | Only the child `<RouterView>` (the section screen, LST-11). The sections screen is not rendered. |
| ≥ 1024 px | Master column (`--master-width`, 360 px) with the page header and the sections card, plus a detail column showing the text "Choose a section to see what's in it." centred in the free space. With no sections: only the empty state, centred in the page (no master or detail column). | Master column plus detail column with the child `<RouterView>`. The selected row has `aria-current="page"` and the current-item tint (`--color-accent-subtle` background). |

- Columns: master `--master-width`, gap `--space-24` between master and detail, detail takes the rest; the detail content is at most `--content-max` wide. The page is at most `--page-max` (1200 px) wide and centred.
- **Headings (one `<h1>` per page, PLAN §8.5):** ≥ 1024 px the master column's `PageHeader` (title "Library", `level` 1) is the page's `<h1>`, with Sort A–Z and + Section in its `actions` slot; the detail column's `PageHeader` (LST-11) uses `level: 2`. LST-11 reads `useBreakpoints().isWide` to choose the level. Below 1024 px only one screen renders, so each has its own `<h1>`. Below 1024 px the content column is at most `--content-max` (720 px), as on every phone screen (PLAN §8.1).
- Use `useBreakpoints().isWide` (LST-03) to pick the layout in script. Use the `BREAKPOINT_WIDE_PX` constant (LST-02, `src/styles/breakpoints.ts`) in the CSS media query as a literal `64rem` with a comment naming the constant. Media queries can't read custom properties (PLAN §8.2).
- Rows link to `/library/:sectionId` with `<RouterLink>`, so Back and deep links work at every width.

### Sections screen
- **Header:** `PageHeader` (LST-03 API) with `title` "Library", no Back. Below 768 px it renders into the app bar (logo, title, Menu); from 768 px it renders in the page (LST-03).
- **Sort A–Z** (ghost button). It sits above the sections card below 1024 px and in the page header's actions from 1024 px. It calls `sortSectionsAZ()`, shows **no toast** (D13) and has no Undo (D2). It is disabled with fewer than 2 sections.
- **+ Section** primary button: a + icon, the visible label "Section" and the accessible name "Add section" (PLAN §7.2, §13.4).
  - Below 1024 px it sits in the `BottomBar` (LST-03, full width, 52 px, `--radius-lg`).
  - From 1024 px it sits in the page header's actions, after Sort A–Z.
  - With no sections there is no bottom bar and no header + Section at any width: the empty state holds the only button.
- **Sections card:** one card (`--color-card`, hairline `--color-border`, `--radius-card`, no shadow) holding a `DragList` (LST-06) of section rows (`library/SectionRow.vue`) in `order`:
  - Drag handle: `<DragHandle v-bind="handle" />` from `DragList`'s `item` slot (LST-06; never a hand-made handle), accessible name "Reorder Dinner" (PLAN §8.7).
  - Name: one line, ellipsis.
  - Note: `--type-small`, `--color-text-muted`, one line, ellipsis, left out when empty.
  - Count: `formatItemCount(itemCount)`, giving "24 items" / "1 item" / "No items" (LST-07 `format.ts`; `itemCount` counts direct + subsection items).
  - ⋮ `RowMenu` button: accessible name "More actions for Dinner" (PLAN §8.7).
  - Rows are at least `--row-min` (52 px) tall. The whole row, except the handle and ⋮, is the link.
- **Reorder:** `DragList` `reorder(orderedIds)` → `reorderSections(orderedIds)`. Keyboard reordering and its announcements come from `DragList` (D10).
- **Row menu** (`RowMenu`, a popover anchored to ⋮ on every size):

  | Item | Action |
  |---|---|
  | Edit | Opens `SectionFormSheet` in edit mode for this section |
  | Sort items A–Z | `sortSectionItemsAZ(id)` (D8). No toast (D13). |
  | Move up | Moves the section up one place via `reorderSections`. Disabled for the first row. |
  | Move down | Moves it down one place. Disabled for the last row. |
  | Delete | The delete flow below. Red, after a divider (`RowMenu` `danger`). |

  Share is added to this menu by LST-18. Leave it out.
- **Empty state** (no sections): `EmptyState` with "Group the things you buy into sections like Breakfast or Cleaning." and the **+ Section** button (label "Section", accessible name "Add section"). Sort A–Z is hidden.
- **Loading:** until `useLiveQuery(getSectionsWithCounts)` has emitted once (value `undefined`), render neither the card nor the empty state, so the empty state doesn't flash.

### `library/SectionFormSheet.vue` (new and edit; LST-11 reuses it for the section header's Edit)
```ts
interface Props { open: boolean; section?: Pick<Section, 'id' | 'name' | 'note'> } // no section = new
// emits: update:open, saved: [section: Section]
```
- `AppSheet`: a bottom sheet below 1024 px, a centred 480 px dialog with an added Cancel from 1024 px (LST-04). Title "New section" or "Edit section" (PLAN §13.4).
- Fields:
  - `TextField` "Name": `maxlength` 80.
  - `TextArea` "Note": `maxlength` 200.
  - The counters ("6 / 80", "0 / 200") are `TextField`/`TextArea` behaviour (LST-04): shown while the field has focus or is within 10 characters of the limit, red at the limit (PLAN §8.6).
  - Edit mode pre-fills both fields.
- Focus starts in Name. Enter in Name saves. Save calls `createSection({ name, note })` (added at the end) or `updateSection(id, { name, note })`.
- Errors show inline under Name with a red outline and icon (`TextField` `error`), and focus goes back to Name (Library board, "Name error"). The repo returns `Result` errors with `code`, `message` and `field` (LST-07/LST-08): show `error.message` under the field named by `error.field` (`'name'` for both cases below) and focus that field:
  - `required` → "Enter a name."
  - `duplicate` → "There is already a section called Dinner." (PLAN §5.3; the message names the existing section as stored, user decision after LST-10)
- On success the sheet closes and focus returns to the opener. No toast. The user stays on the Library screen.

### Delete flow (`src/composables/useDeleteSection.ts`, reused by LST-11)
```ts
/** Asks (when there is content), deletes a section and offers Undo (PLAN §7.2, §7.10). */
export function useDeleteSection(): {
  deleteSection(section: Pick<Section, 'id' | 'name'>, opts?: { navigateTo?: RouteLocationRaw }): Promise<'deleted' | 'cancelled'>;
  confirm: ConfirmState; // drives one <ConfirmDialog v-bind="confirm.props" v-on="confirm.handlers" /> rendered by the calling view
}
```
1. `countSectionContents(id)` gives `{ subsections, items }`.
2. If either is above 0: open the `ConfirmDialog`.
   - Title: "Delete section".
   - Confirm label: "Delete" (danger). Initial focus on Cancel.
   - Message from `copy.deleteSectionConfirm(name, counts)`, leaving out a zero part and using singulars at 1:

     | subsections | items | Message |
     |---|---|---|
     | 3 | 24 | "Delete Dinner and its 3 subsections and 24 items?" |
     | 0 | 6 | "Delete Breakfast and its 6 items?" |
     | 2 | 0 | "Delete Dinner and its 2 subsections?" |
     | 1 | 1 | "Delete Dinner and its 1 subsection and 1 item?" |

   Cancel → `'cancelled'`, focus back on the opener. With no content, delete without asking.
3. If `opts.navigateTo` is set, `await router.replace(opts.navigateTo)` **first** (navigate, then mutate: review decision, so the view never flashes `MissingState`). The Library row menu passes `navigateTo: '/library'` only when the deleted section is the one shown in the detail column (≥ 1024 px); LST-11's header menu always passes `'/library'`.
4. `deleteSection(id)` (repo) → `useUndo().offer(snapshot, copy.deletedToast(name))`: "Deleted Dinner" with Undo for 5 s (D13, P19). Undo restores the section with all its subsections and items ("Restored"); the route is not changed by Undo.
5. Focus (Library screen): after the delete, the next row's link, else the previous row's, else the empty state's button (PLAN §8.5). After Undo, focus goes to the restored section's row link.

### Wording (add to `src/domain/copy.ts`, Library group)
- "Library"
- "Sort A–Z"
- "Section"
- "Add section"
- "New section"
- "Edit section"
- "Delete section"
- "Group the things you buy into sections like Breakfast or Cleaning."
- "Choose a section to see what's in it."
- `deleteSectionConfirm(name, counts)`
- `deletedToast(name)` → "Deleted Dinner" already comes from LST-07 (Common group); reuse it.
- "There is already a section called Dinner." already comes from LST-07 validation.

### E2E helpers (`tests/e2e/helpers/library.ts`, `tests/e2e/helpers/seed.ts`)
- `createSection(page, name)`: from any page, goes to `/library`, taps + Section (header or bottom bar, by accessible name "Add section"), types the name, saves, and waits for the row. It ends on `/library`. LST-11 extends this file with `addSubsection`.
- `seedDatabase(page, data: { sections?, subsections?, items?, lists?, listItems? })` (records in the PLAN §5.1 shapes, invented data): `page.goto('/')`, wait for the app's `<h1>`, then `page.evaluate` opens the existing IndexedDB `listo` **without a version argument** (so it uses the schema the app created) and `put`s every record in one IDB transaction, then `page.reload()`. Idempotent per call (`put`, not `add`). Never `addInitScript`. Journey 8 uses it because the section screen may not exist yet.

### Existing code to build on
- `.claude/skills/run-app/fixtures/sample-backup.json` (exists): ids `sec-breakfast`, `sec-dinner`, `sec-cleaning`, `sec-empty`, `sub-risotto`, `sub-pasta`, `list-active`, `list-empty`, `list-archived`.
- Planned in LST-08 (PLAN §6.1–6.2): `getSectionsWithCounts(): Promise<SectionSummary[]>`, `createSection`, `updateSection`, `deleteSection`, `reorderSections`, `sortSectionsAZ`, `sortSectionItemsAZ`, `countSectionContents`.
- Planned in LST-03: `PageHeader` (props `title`, `meta`, `backTo`, `backLabel`, `level`, slot `actions`), `BottomBar`, `useBreakpoints`, the router with the `section` child route.
- Planned in LST-04: `AppButton`, `IconButton`, `TextField`, `TextArea`, `AppSheet`, `ConfirmDialog`, `RowMenu`, `EmptyState`.
- Planned in LST-05: `useUndo`.
- Planned in LST-06: `DragList`.
- Planned in LST-07: `useLiveQuery`, `copy`, `formatItemCount`.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- The section screen itself (detail content, subsections, items): LST-11.
- The Share menu item and share sheet: LST-18.
- New shared components. If a variant is missing (for example a `RowMenu` disabled item), add it to the owning component and note it in the report.

### As built in LST-03 and LST-06 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.
- `LibraryView` currently renders its `PageHeader` plus `<RouterView />` and hides its header below 1024 px when the route name is `section`; `SectionView` is a placeholder with an `<h2>` "Section" (`level: 2`). Replace both with `LibraryLayout` as specified here.
- `DragList`, `DragHandle` and `QuantityStepper` exist (catalogue, "exists (LST-06)"). `DragList` renders each slot inside an `<li data-item-id>` it owns: the slot content must not be another `<li>`. Escape during a keyboard lift stops propagation. Pointer dragging is not covered by any test yet: this story's E2E must drag one row with the mouse (Playwright `dragTo` on the handle) and check the saved order.
- `QuantityStepper` has `v-model`, `itemName` and `disabled?` only; the range is fixed at 1–99 (no `min`/`max` props).

## Acceptance criteria
- [ ] Pointer drag (handed over from LST-06): dragging "Dinner" by its handle below "Cleaning" saves the new order and it survives a reload — E2E in `tests/e2e/library.spec.ts` with mouse on Desktop Chrome and touch on Pixel 7.
- [ ] Sections show in `order` with name, one-line note and count ("24 items", "1 item", "No items") — component test `tests/unit/views/LibraryView.test.ts`.
- [ ] Before the first live-query emission neither the empty state nor the card renders; with no sections the empty state and its "Add section" button show, with no bottom bar and no Sort A–Z — component test.
- [ ] New section: saving "Dinner" adds it at the end. Saving an empty name shows "Enter a name." with focus in Name. The "6 / 80" counter shows while Name has focus and is hidden after blur with 6 characters. Saving "dinner" when "Dinner" exists shows "There is already a section called Dinner." (the stored name, user decision after LST-10). Names at 80 characters save; the field stops at 80 (`maxlength`). Notes stop at 200 — component test `SectionFormSheet.test.ts`.
- [ ] Edit pre-fills name and note and saves through `updateSection`; the title reads "Edit section" — component test.
- [ ] Sort A–Z orders sections A–Z, shows no toast, and is disabled with 0 or 1 sections — component test.
- [ ] Menu Move up is disabled on the first row and Move down on the last; using them calls `reorderSections` with the new order — component test.
- [ ] Delete confirm texts match all four rows of the table. An empty section deletes without a dialog. Focus starts on Cancel — component test.
- [ ] After a delete, "Deleted Dinner" with Undo shows; Undo brings back the section, its subsections and items with the same IDs and order; focus moves to the next row after the delete and to the restored row after Undo — component test `tests/unit/composables/useDeleteSection.test.ts` and `LibraryView.test.ts` (with LST-08's fake-indexeddb repo).
- [ ] ≥ 1024 px: `/library` shows the master column and "Choose a section to see what's in it."; `/library/<id>` marks that row `aria-current="page"` and renders the child route in the detail column; deleting the selected section calls `router.replace('/library')` before `deleteSection`; exactly one `<h1>` ("Library") exists at ≥ 1024 px; with no sections ≥ 1024 px shows only the empty state. Below 1024 px `/library/<id>` shows only the child route — component test with a mocked `useBreakpoints`.
- [ ] E2E journey 8 (`tests/e2e/library.spec.ts`, "J8: deleting a section with content asks first and Undo restores it"): seed "Dinner" with subsections "Risotto" (Rice, Chicken stock, Parmesan) and "Pasta" (Spaghetti, Parmesan). Delete it from the row menu, see "Delete Dinner and its 2 subsections and 5 items?", confirm, tap Undo: "Dinner" is back with "5 items". Runs on all three Playwright projects.
- [ ] Keyboard path: Tab to a handle, Space, ↓, Space moves a section, and the order survives a reload — E2E in `library.spec.ts`.
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, with `--seed .claude/skills/run-app/fixtures/sample-backup.json`; `--axe` clean on `/library` and `/library/sec-dinner`; matches the Library and Desktop boards, apart from differences listed in the report.
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes.

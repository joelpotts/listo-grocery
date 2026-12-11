# LST-12 · Lists screen

| Field | Value |
|---|---|
| Milestone | M3 Lists |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-03, LST-04, LST-05, LST-06, LST-09 |
| Plan refs | PLAN §7.1, §7.4, §7.10, §5.4, §6.1, §6.3, §8.1, §8.2, §8.5, §8.6, §8.7, §13.2, §13.4, D2, D7, D10, D12, D13, P10, P12, P19 |
| Design refs | "Listo design" boards. **Lists:** Empty, With lists, Row menu, Toast after archiving, Dragging a row, With lists Dark. **Desktop:** Lists, Lists Dark. **Components · Light / Dark:** Drag handle row, Row menu, Empty state, Button, Toast, Confirm dialog |

## Goal
The start screen `/`. The user sees their active lists, creates a new one, reorders, duplicates, archives and deletes lists (with Undo), and reaches the Archive. Phones get one card of rows; from 1024 px lists become a 3-column card grid with progress and a direct Start shopping button.

## Spec

### Data
- `useLiveQuery(getActiveLists)` returns `ListSummary[]` (active, in `order`, with `itemCount` and `checkedCount`; PLAN §6.1, LST-09).
- `useLiveQuery(getArchivedLists)` is used only for its length, the Archive count.
- Before the first emission (`undefined`) render neither the lists nor the empty state.

### Header and primary action
- `PageHeader` (LST-03 API) with `title` "Lists", no Back. Below 768 px it renders into the app bar (logo, "Lists", Menu); from 768 px in the page. From 1024 px its `actions` slot holds the Archive link (hidden at 0) and New list.
- **New list** primary button:
  - Below 1024 px: in the `BottomBar` (full width, 52 px).
  - From 1024 px: top right in the page header actions, after the Archive link.
  - With no active lists there is no bottom bar and no header New list or header Archive link at any width: the empty state holds the only New list button (PLAN §7.4), and the Archive link (when the archived count is above 0) sits under the empty state.
- **New list** calls `createList()` (default name "Shopping 9 Dec", first free name among active lists, D7). It then navigates to the new list's build mode with `router.push({ path: '/lists/' + id, state: { editName: true } })`. LST-13 reads `history.state.editName` on arrival and sets its `PageHeader`'s `v-model:editing` to `true` (name field open, text selected). `createList` takes its date from `now()` in `src/db/clock.ts` (LST-07), so component tests pin it with `fixedClock`.

### Phone and tablet layout (< 1024 px)
- One card (`--color-card`, hairline, `--radius-card`, no shadow) with a `DragList` of `lists/ListRow.vue`:
  - Drag handle: accessible name "Reorder Shopping 9 Dec".
  - Name: one line, ellipsis.
  - Meta (`--type-secondary`, muted): `copy.listMeta(itemCount, checkedCount)` = `formatItemCount(itemCount)` plus " · 3 in cart" when `checkedCount > 0`. So "6 items · 1 in cart", "1 item", "No items". LST-13 and LST-26 reuse `listMeta`.
  - ⋮: accessible name "More actions for Shopping 9 Dec".
  - Row min height `--row-min`. The row is a link to `/lists/:id`, except the handle and ⋮.
- **Archive link** under the card: "Archive (1)", where the number is the archived count. It links to `/archive` (built in LST-26). Hidden when there are no archived lists (PLAN §8.6).

### Wide layout (≥ 1024 px, D12)
- The page is at most `--page-max` (1200 px). Header actions top right: the Archive link (hidden at 0), then New list.
- Lists are `lists/ListCard.vue` cards in a 3-column CSS grid (gap `--space-16`), ordered by `order`, inside a `DragList` with `layout="grid"` (LST-06; this story puts the grid CSS on the `DragList` root through a class) and `itemName = l => l.name`. Each card has:
  - a drag handle `<DragHandle v-bind="handle" />` (LST-06), accessible name "Reorder Shopping 9 Dec"
  - the name in `--type-card-title` (17 px, LST-02)
  - the same meta line as the rows
  - a thin progress bar (4 px, `--radius-full`) showing `checkedCount / itemCount` in `--color-accent` on `--color-surface-2`. It is `aria-hidden`, because the meta line already says "1 in cart". It is **not rendered** when `itemCount === 0`.
  - a **Start shopping** `AppButton` (secondary, `to: '/lists/' + id + '/shop'`, LST-04's link-capable button): an icon plus "Start shopping"; `disabled` when `itemCount === 0` (then a disabled `<button>`, not a link)
  - ⋮ with the same menu as the rows
- The card body (name and meta) links to `/lists/:id`.
- Keyboard reordering in the grid: on a lifted handle ← or ↑ moves one place earlier in `order`, → or ↓ one place later (LST-06 grid layout). The pointer drop indicator is a 3 px vertical bar. Announcements come from `DragList`.

### Row and card menu (`RowMenu` popover, every size)

| Item | Action |
|---|---|
| Duplicate | `duplicateList(id)` (P12). Toast `copy.duplicatedToast('Shopping 9 Dec')` = "Made a new list from Shopping 9 Dec" (3 s, no action), then `router.push({ path: '/lists/' + newId, state: { editName: true } })` (same arrival as New list). |
| Archive | `archiveList(id)` with no confirmation (P10). `useUndo().offer(snapshot, copy.listArchived)` ("List archived"): Undo makes it active again at its old position (D2). |
| Move up / Move down | `reorderLists`. Disabled at the first / last list. |
| Delete | If `itemCount > 0`: `ConfirmDialog` with title "Delete list", message "Delete Shopping 9 Dec and its 12 items?" ("its 1 item" at 1), confirm "Delete", focus on Cancel. With no items it deletes without asking. `deleteList(id)`, then `useUndo().offer(snapshot, copy.deletedToast('Shopping 9 Dec'))` ("Deleted Shopping 9 Dec", D13). Red, after a divider. |

Share is added to this menu by LST-18. After Archive or Delete, focus moves to the next row's (or card's) link, else the previous one's, else the empty state's New list. After Undo, focus goes to the restored list's link.

### Empty state
`EmptyState`: "Make a list, then add things from your library or type them in." [New list]. There is no Archive link when the archived count is 0. When archived lists exist, the Archive link still shows under the empty state.

### Banners
Out of scope. LST-21 adds the backup-reminder and install banners above the first card. Leave no placeholder markup.

### Wording (add to `src/domain/copy.ts`, Lists group)
- "Lists"
- "New list"
- `archiveLink(n)` → "Archive (1)"
- "Make a list, then add things from your library or type them in."
- `listArchived` "List archived"
- `duplicatedToast(name)` → "Made a new list from Shopping 9 Dec"
- "Delete list"
- `deleteListConfirm(name, items)`
- `listMeta(itemCount, checkedCount)` → "6 items · 1 in cart"
- "Start shopping"

Reuse `deletedToast(name)` from LST-07. LST-13 and LST-26 reuse `deleteListConfirm` and `duplicatedToast`.

### E2E helper (`tests/e2e/helpers/lists.ts`)
`createList(page)`: from any page, `page.goto('/')`, taps New list (by role and name, in the bottom bar, header or empty state), waits for `/lists/<id>`, presses Escape to leave the name field, and returns the list name. Specs that depend on the default name call `await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'))` before their first `goto` (it survives reloads), giving "Shopping 9 Dec". Tests return to Lists with `page.goto('/')`.

### Existing code to build on
- Planned in LST-09 (PLAN §6.3): `getActiveLists`, `getArchivedLists`, `createList`, `reorderLists`, `duplicateList`, `archiveList`, `deleteList`.
- Planned in LST-03: `PageHeader`, `BottomBar`, `useBreakpoints`; routes `/lists/:id`, `/lists/:id/shop`, `/archive` exist as placeholders.
- Planned in LST-04, LST-05, LST-06, LST-07: `AppButton` (with `to`), `RowMenu`, `ConfirmDialog`, `EmptyState`; `useUndo().offer(snapshot, message)`, `useToast().show({ message, action?, durationMs? })`; `DragList` (`layout`, `itemName`), `DragHandle`; `copy`, `deletedToast`, `formatItemCount`; `fixedClock` (`tests/unit/helpers/db.ts`).
- Sample data for `run-app`: `.claude/skills/run-app/fixtures/sample-backup.json` (ids `list-active`, `list-empty`, `list-archived`).

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Build mode and its name editing: LST-13.
- Shopping mode: LST-15.
- The Archive screen: LST-26.
- Banners: LST-21.
- Share: LST-18.

### As built in LST-03 and LST-06 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.
- `DragList`, `DragHandle` and `QuantityStepper` exist (catalogue, "exists (LST-06)"). `DragList` renders each slot inside an `<li data-item-id>` it owns: the slot content must not be another `<li>`. Escape during a keyboard lift stops propagation. Pointer dragging is not covered by any test yet: this story's E2E must drag one row with the mouse (Playwright `dragTo` on the handle) and check the saved order.
- `QuantityStepper` has `v-model`, `itemName` and `disabled?` only; the range is fixed at 1–99 (no `min`/`max` props).

## Acceptance criteria
- [ ] Pointer drag (handed over from LST-06): dragging a list row by its handle below another saves the new order and it survives a reload — E2E in `tests/e2e/lists.spec.ts` with mouse on Desktop Chrome (card grid) and touch on Pixel 7 (rows).
- [ ] Active lists render in `order` with "6 items · 1 in cart", "1 item" and "No items" meta lines; archived lists don't appear — component test `tests/unit/views/ListsView.test.ts`.
- [ ] The Archive link reads "Archive (1)" with one archived list and is hidden with none — component test.
- [ ] Empty: "Make a list, then add things from your library or type them in." with exactly one New list button and no bottom bar, at < 1024 and ≥ 1024 px; with one archived list the "Archive (1)" link shows under the empty state — component test.
- [ ] New list with `fixedClock` at 2026-12-09 12:00 creates "Shopping 9 Dec"; a second creates "Shopping 9 Dec (2)". Both navigate to `/lists/<id>` with `history.state.editName === true` — component test with LST-09's repo.
- [ ] Duplicate shows "Made a new list from Shopping 9 Dec" and opens the new list with `history.state.editName === true` — component test.
- [ ] Archive shows "List archived" with Undo; Undo puts the list back at its old position — component test.
- [ ] Delete of a list with 12 items asks "Delete Shopping 9 Dec and its 12 items?" with focus on Cancel; a list with no items deletes at once; both show "Deleted Shopping 9 Dec" with Undo — component test.
- [ ] Move up / Move down are disabled at the ends and reorder the lists — component test.
- [ ] ≥ 1024 px: card grid; Start shopping is a disabled `<button>` for a list with no items and a link to `/lists/<id>/shop` otherwise; the progress bar is absent at 0 items; New list and Archive sit in the header and there is no bottom bar — component test with mocked `useBreakpoints`. The 3 columns themselves are checked with `run-app` at 1280x820.
- [ ] Focus after Archive moves to the next list's link, and after Undo to the restored list's link — component test.
- [ ] E2E (`tests/e2e/lists.spec.ts`, "Lists: create, reorder, archive with Undo, delete"), all three projects:
  - with the clock fixed at 2026-12-09 12:00, create two lists with `createList` ("Shopping 9 Dec", "Shopping 9 Dec (2)") and return with `page.goto('/')`
  - move the second above the first with the keyboard (handle, Space, ↑, Space); the order survives a reload
  - archive one from its menu, see "List archived", tap Undo: it is back in place
  - delete an empty list with no dialog and see "Deleted Shopping 9 Dec"
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, with the sample backup seeded; `--axe` clean on `/`.
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes.

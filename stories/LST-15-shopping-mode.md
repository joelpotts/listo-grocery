# LST-15 · Shopping mode

| Field | Value |
|---|---|
| Milestone | M3 Lists |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-13 |
| Plan refs | PLAN §7.6, §7.5.4 (grouping), §7.1 (navigation hidden, bottom bar), §7.10, §8.1, §8.4 (`useWakeLock`), §8.5, §8.6 #4, §11.6, D2, D12, P4, P10, P11, P19, P20 |
| Design refs | "Listo design" v2. **Shopping:** In progress, Ticking (pressed), All ticked, Confirm, In progress Dark, In progress 360 × 640. **Desktop:** Shopping. **Components:** Checkbox (shopping), Confirm dialog. |

## Goal
At `/lists/:id/shop` the list becomes a big tick-off screen for one hand in a supermarket aisle: tap a row to put it in the cart, see progress, keep the screen awake, and finish by archiving the list.

## Spec

### Route and redirects (`src/views/ListShopView.vue`)
Replace the placeholder for `/lists/:id/shop`. Data through `useLiveQuery`: `getList(id)`, `getListItems(id)`, `getSectionsWithCounts()`; `useListView()` (LST-13) for Grouped/Flat.

| Case | Result |
|---|---|
| List not found (`getList` resolved `null`) | `MissingState` "This list no longer exists." [Go to lists] → `/` |
| List archived | `router.replace('/lists/:id')` (P4) |
| List active with no items | `router.replace('/lists/:id')` (P20) |
| Loading (`list` or items still `undefined`) | Nothing inside `<main>`: no header, no rows, no redirect |
| Active with items | The screen below |

### Header and navigation (PLAN §7.6, §8.6 #4, D12)
- Navigation is hidden on every size (`AppShell` `hideNav` route meta, LST-03): no app bar, no Menu button, no navbar.
- Header: LST-03's `PageHeader` with exactly these props: `title` = list name, `backTo` = `/lists/:id`, `backLabel` = "Edit list", `inPage: true` (renders in the page on every size: title 26/32 below 768 px, `--type-page-title` 30/38 from 768 px). The visible back text "Edit list" is shown on every size (with `inPage`, `backLabel` is visible below 768 px too).
- Progress: in `PageHeader`'s `aside` slot (top right): the text "1 of 6" (ticked of total) in an element with `aria-live="polite"`. Directly under the header, a full-width 4 px progress bar (track `--color-surface-2`, fill `--color-accent`, width = ticked ÷ total, radius `--radius-full`), `aria-hidden="true"`; the text carries the meaning.
- From 768 px the page (header, rows, Finish & archive) is one centred column, max `--content-max` (720 px).

### Rows (`src/components/shopping/ShopRow.vue`, PLAN §7.6, §8.6 #4)
- Each row is one `<button>` with `aria-pressed` (true when ticked), min height `--row-shop` (60 px), full width: a round 30 px checkbox, the name (`--type-shop-item`), "×2" only when quantity > 1, and the note (one line, ellipsis). No source lines, steppers, handles or menus. Its accessible name is the visible text (name, "×2" when shown, note).
- Unticked rows: high contrast. Ticked rows: in the "In cart" card (`--color-surface`), name struck through, secondary text colour, checkbox filled grey with a check.
- Tap anywhere on a row (`click`, so keyboard Enter/Space work too) → `setChecked(id, !checked)` is called **immediately**; the animation never delays the write.
- **Motion** (§8.6 #4): `:active` tints the row (`--color-surface-2`). On a tick, `ShopRow` sets a local `filling` class at once: the circle fills in 80 ms (CSS transition). The lists are rendered with `<TransitionGroup>`: when the live query re-emits, the leaving row fades and collapses in 120 ms with an 80 ms delay (`transition-delay`), and the "In cart" entry appears at its top (move transition 120 ms) — 200 ms in total. Unticking: no fill; the row leaves "In cart" and reappears in its place with the same 120 ms move/enter, no delay. With `prefers-reduced-motion: reduce` every duration and delay is 0.
- **Focus** (§8.5): after ticking or unticking with the keyboard, focus follows the item: when the item's new row mounts, it receives focus (by item id, `nextTick` after the live-query update). Pointer taps don't move focus. The progress live region announces the new count; no other announcement.

### Grouping and order (PLAN §7.6, §7.5.4, P11)
- Unticked items follow the Grouped/Flat setting: Grouped uses `groupListItems(uncheckedItems, sections)` with the same group headings above group cards as build mode; Flat is one card in `order`.
- Ticked items are one flat group with the heading "In cart", below the unticked ones, ordered by `checkedAt` **newest first** (P11). The group is hidden when nothing is ticked.
- An unticked item returns to its place given by grouping and `order`.

### Finish & archive (PLAN §7.6, §7.10, D2)
- `AppButton` large, label "Finish & archive". **Secondary** while any item is unticked; **primary** when every item is ticked.
- When every item is ticked, the text "Everything is in the cart." (`--type-secondary`, centred) shows directly above the button, **inside the same container as the button** (the `BottomBar` below 1024 px), so `AppShell`'s bottom padding (it measures the `BottomBar`, LST-03) covers it and the last row is never hidden. The list is **never** archived automatically.
- Tap with unticked items left: `ConfirmDialog` title "Finish & archive", message "3 items not ticked. Archive anyway?" ("1 item not ticked. Archive anyway?"), confirm label "Archive", Cancel; initial focus on Cancel. The count is computed **when the dialog opens** and not updated while it is open.
- Tap with everything ticked, or Archive in the dialog (navigate first, so the archived-redirect rule never fires on this screen):
  1. Read the current list from the live query; if it is now `null` or archived (changed in another tab), close the dialog and do nothing else (the route table's rules take over).
  2. `await router.replace('/')`.
  3. `snapshot = await archiveList(id)`.
  4. `useUndo().offer(snapshot, "List archived")` (5 s). Undo makes the list active again at its previous position with its ticks.
- Position: below 1024 px in the `BottomBar` (the list scrolls under it); from 1024 px no `BottomBar`: the button sits at the bottom right of the 720 px column, `position: sticky; bottom: var(--space-24)`.

### Wake lock (`src/composables/useWakeLock.ts`, PLAN §7.6, §11.6)
```ts
/** Keeps the screen on while the calling component is mounted, where supported. */
export function useWakeLock(): { isActive: Readonly<Ref<boolean>> };
```
- On mount: if `'wakeLock' in navigator`, `navigator.wakeLock.request('screen')` and keep the returned sentinel. `isActive` is `true` while a sentinel is held; listen to the sentinel's `release` event and set `isActive` to `false` (and drop the sentinel) when it fires.
- On `visibilitychange` to `visible`: if a sentinel is still held and not released, do nothing; otherwise request a new one.
- On unmount: release the held sentinel (if any) and remove the `visibilitychange` listener.
- Missing API, a rejected request, or a release error: fail silently (no toast; `console.warn` only when `import.meta.env.DEV`). On browsers without the API (Playwright WebKit, some Chromium builds) the composable is a no-op and the page works the same.

### Live updates
A tick or edit made in another tab (or from build mode in another window) updates this screen through `useLiveQuery`. If the list is archived or deleted elsewhere, the redirect/missing rules above apply.

### Wording (`src/domain/copy.ts`, Shopping group)
"Edit list", `shopProgress(ticked, total)` "1 of 6", "In cart", "Everything is in the cart.", "Finish & archive", `notTickedConfirm(n)` "3 items not ticked. Archive anyway?" / "1 item not ticked. Archive anyway?", "Archive"; reuse "List archived" (LST-12/13).

### Existing code to build on
- Planned in LST-13: `useListView`, the "Start shopping" button that links here, group heading styling in build mode (reuse the same CSS pattern; extract a shared `lists/ItemGroupCard` component only if it removes duplication, and note it).
- Planned in LST-09: `setChecked`, `archiveList`, `getList`, `getListItems`, `groupListItems`.
- Planned in LST-03: `AppShell` `hideNav`, `BottomBar`, `MissingState`, `useBreakpoints`. LST-04: `AppButton`, `ConfirmDialog`. LST-05: `useUndo`.
- Planned in LST-12: `tests/e2e/helpers/lists.ts` `createList(page)`; the Lists screen's "Archive (1)" link.

### Out of scope
- The Archive screen (LST-26); journey 5 checks archiving through the Lists screen's "Archive (1)" link.
- Changing quantities, notes or order in shopping mode.

### As built in LST-03 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.
- The `shop` route has `hideNav`: no app bar, menu or navbar. `ListShopView` uses `PageHeader` with `inPage`, so it must supply Back itself (`backTo` to the list, or `showBack` plus a `back` handler).

### As built in LST-13 (read before starting)

- `src/composables/useListView.ts`: `useListView()` returns `{ listView, setListView }`, live from `meta.listView`, default `'grouped'`. Shopping mode reads the same setting; don't add a second one.
- `src/composables/useListData.ts` (list, items, sections, live; ignores a stale list id) and `src/components/lists/ListItems.vue` (grouped and flat rendering in build mode) are there to reuse or follow.

### As built in LST-15
- Components are `shopping/ShopRow`, `ShopList` and `ShopFinish` (no `ShopProgress`: the progress text and bar are in the view). The "In cart" heading is `copy.inCartHeading`, because `copy.inCart(count)` ("3 in cart", list meta) already exists; "Archive" in the dialog is `copy.menuArchive`. Finish & archive reuses `useListBuildActions().archive`.

## Acceptance criteria
- [ ] An archived list and an empty active list both redirect to `/lists/:id`; an unknown id shows "This list no longer exists." — component tests `tests/unit/views/ListShopView.test.ts`
- [ ] No Menu button and no navbar on this route at 360x640, 800x900 and 1280x820 — component test plus `run-app` screenshots
- [ ] Tapping a row sets `checked` and moves it into "In cart"; tapping it there unticks it and it returns to its group and order — component test
- [ ] `setChecked` is called synchronously in the click handler (before any timer) — component test with fake timers
- [ ] Ticking with the keyboard (focus a row, press Enter) leaves focus on the same item's row inside "In cart"; unticking it the same way leaves focus on its row back in its group — component test
- [ ] "In cart" lists the most recently ticked first (ticks at t, t+1, t+2 show in reverse) — component test with a fixed clock
- [ ] Grouped setting shows group headings for unticked items; Flat shows one card in `order`; "In cart" is always one flat group — component test
- [ ] "×2" shows for quantity 2 and 99, not for 1; each row is a button with `aria-pressed` and min height 60 px — component test plus `run-app` check
- [ ] Progress reads "0 of 6", "1 of 6", "6 of 6" and sits in an `aria-live="polite"` element — component test
- [ ] With everything ticked "Everything is in the cart." shows and the button is primary; nothing is archived until the button is tapped — component test
- [ ] Finish & archive calls `router.replace('/')` before `archiveList` (call order asserted with spies); if the list was archived in another tab while the dialog was open, Archive closes the dialog and calls nothing — component tests
- [ ] Finish & archive with 3 unticked asks "3 items not ticked. Archive anyway?" (1 unticked: "1 item not ticked. Archive anyway?") with focus on Cancel; Cancel keeps the list active; Archive goes to `/` with "List archived" + Undo, and Undo restores it active at its old position with ticks kept — component tests plus repo assertions
- [ ] `useWakeLock` requests on mount; releases on unmount; on `visibilitychange` to visible requests again only after the sentinel fired `release`; `isActive` follows the sentinel's `release` event; does nothing (no throw) when `navigator.wakeLock` is missing or the request rejects — unit tests `tests/unit/composables/useWakeLock.test.ts` with a mocked `navigator.wakeLock`
- [ ] With `prefers-reduced-motion: reduce` ticking moves the row with no transition — `run-app --reduced-motion` check
- [ ] E2E journey 5 (`tests/e2e/shopping.spec.ts`, title "J5: …"): a list with 3 items; tick 2, they show under "In cart"; tick the third, the list is not archived and "Everything is in the cart." shows; Finish & archive returns to Lists, where the link with accessible name "Archive (1)" is shown and the list is no longer in the active lists — all three Playwright projects (wake lock is not asserted; it is a no-op where the API is missing)
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, against the Shopping frames; `--axe` clean on `/lists/<id>/shop`
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

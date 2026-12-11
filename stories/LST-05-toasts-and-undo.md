# LST-05 · Toasts and undo

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-04, LST-07, LST-08, LST-09 |
| Plan refs | PLAN §7.10, §6.5, §8.1 (Feedback), §8.2 (toast colours, Elevation), §8.4, §8.5, §8.6 #5, P19, D2, D11, D15 |
| Design refs | "Listo design" Components · Light and Components · Dark: Toast; Lists: Toast after archiving; List build: Toasts, Grouped view Dark (+1 toast); Desktop: List build + library (toast over the list column) |

## Goal
One place that shows short messages at the bottom of the screen, with at most one action (Undo or +1). Undo restores exactly what a delete, archive, move or import Replace changed. Every later story uses this instead of its own toast.

## Spec

### Behaviour (PLAN §7.10, §8.1, P19)
- **One toast at a time.** Showing a new toast replaces the current one immediately.
- **Duration:** a toast **with an action** (Undo or +1) stays **5,000 ms**; a toast **without an action** stays **3,000 ms** (P19). A caller may pass `durationMs` to override (not needed by any planned story).
- The timer **pauses** while the pointer is over the toast or focus is inside it, and resumes on leave/blur.
- A toast **never takes focus** when it appears. It is announced politely: the host is `role="status"` with `aria-live="polite"`.
- The action button is a real `<button>`, reachable by Tab. Pressing it runs the action and closes the toast.
- **Undo:** `useUndo().offer(snapshot, message)` shows `message` with an "Undo" action. Pressing Undo calls `restoreSnapshot(snapshot)` (LST-07, one transaction) and then shows "Restored" (no action, 3 s). Only the **latest** snapshot is kept: when another toast (of any kind) replaces an undo toast, that snapshot is dropped and can no longer be restored. When the undo toast times out, the snapshot is dropped too.
- If `restoreSnapshot` rejects, show "Couldn't undo that." (no action, 3 s) and log `console.warn` in dev builds only. The database is unchanged because the restore is one transaction.
- **Name clashes (PLAN D15, §6.5):** this story also extends `restoreSnapshot` in `src/db/snapshots.ts` (LST-07). Inside its transaction, before any delete or put, it checks every record in `put.sections`, `put.subsections`, `put.items` and `put.listItems`: if another record in the same scope has the same `nameKey(name)` (list items: the stored `nameKey`), it throws `UndoConflictError` (exported from `snapshots.ts`, `name = 'UndoConflictError'`, message `restoreSnapshot: <table> name taken`) and writes nothing. Scopes: sections — all sections; subsections — the subsections with the same `sectionId`; items — the items with the same `sectionId` and `subsectionId`; listItems — the items with the same `listId`. "Another record" excludes records with the same id (the record itself, e.g. an archive or move snapshot), records listed in `remove` for that table, and other records in the same `put`. Lists are not checked (list names need not be unique, PLAN §5.3). The UI needs nothing extra: a rejection already shows "Couldn't undo that.".
- The toast survives route changes: `ToastHost` is mounted once in `App.vue`, outside `<RouterView>`.
- **Position:** bottom centre. On phones (< 1024 px) it sits `--space-16` above the `BottomBar` (LST-03) using `bottom: calc(max(var(--bottom-bar-height, 0px), env(safe-area-inset-bottom)) + var(--space-16))` (`--bottom-bar-height` is set by LST-03's `AppShell` and already includes the bottom safe area; it is `0px` when no bar is shown). From 1024 px it centres over the main column, never under a side column such as the library column on List build (PLAN §8.1, §8.6 #5). Implementation: `ToastHost` centres over the bounding box of the **last** element in the document with the attribute `data-toast-anchor` (LST-03's `AppShell` puts it on the main column; a view with a side column, such as List build in LST-14, puts it on its list column), re-measured on show and on resize; with no such element it centres in the viewport.
- **Look:** inverted in both themes: background `--color-toast-bg`, radius `--radius-card`, text `--color-toast-text`, action `--color-toast-action` (`--type-button` with weight 700, `--button-height` tall, transparent background), `--border-width` outline `--color-toast-outline` (transparent in light, `#C9CEC8` in dark), shadow `--shadow-toast` (none in dark), `z-index: var(--z-toast)`: all these tokens exist from LST-02; don't add tokens here. Min height `--row-min` (52 px), max width `--dialog-width` (480 px), `--type-secondary`, message wraps to 2 lines max.
- Reduced motion: no slide/fade; it just appears and disappears.

### Wording (add to `src/domain/copy.ts`)

| Key | Group | Text |
|---|---|---|
| `copy.undo` | Common | "Undo" |
| `copy.restored` | Common | "Restored" |
| `copy.undoFailed` | Common | "Couldn't undo that." |

"Restored" comes from PLAN §7.10. "Couldn't undo that." is in PLAN §13.4 (D14).

### API

```ts
// src/stores/toast.ts (Pinia, transient state only)
interface ToastAction { label: string; run: () => void | Promise<void>; disabled?: boolean }
interface Toast { id: number; message: string; action?: ToastAction; durationMs: number }
// state: current: Toast | null
// actions: show(input), dismiss(id?)

// src/composables/useToast.ts
export function useToast(): {
  show(input: { message: string; action?: ToastAction; durationMs?: number }): number; // returns the toast id
  dismiss(id?: number): void;
};

// src/stores/undo.ts (Pinia): holds { toastId: number; snapshot: Snapshot } | null

// src/composables/useUndo.ts
export function useUndo(): {
  offer(snapshot: Snapshot, message: string): void; // shows `message` + "Undo" for 5 s
};
```
- `ToastAction.disabled` exists for the +1 action at quantity 99 (PLAN §5.3: "The +1 toast action does nothing at 99 (button disabled)"). The button renders `disabled`.
- Durations are constants in `src/stores/toast.ts`: `TOAST_ACTION_MS = 5000`, `TOAST_PLAIN_MS = 3000`.

### `src/components/ToastHost.vue`
- No props. Renders `useToast` state. Container `role="status"` `aria-live="polite"` `aria-atomic="true"` is **always in the DOM** (empty when no toast) so screen readers pick up changes.
- Mounted in `App.vue` by this story.

### Existing code to build on
- `Snapshot`, `restoreSnapshot` in `src/db/snapshots.ts`, `copy` in `src/domain/copy.ts`: exist (LST-07, PLAN §6.5); extend `restoreSnapshot` as above.
- For the clash tests: `seedLibrary` / `seedList` in `tests/unit/helpers/builders.ts`, `src/db/libraryRepo.ts` (LST-08) and `src/db/listsRepo.ts` (LST-09), all merged. Reads in both repos already sort by `order`, then `createdAt` (D15).
- `AppButton` (ghost variant for the action), `AppIcon`: LST-04 / LST-02.
- `App.vue`, `AppShell` with the main column (`data-toast-anchor`) and `BottomBar`: planned in LST-03. If LST-03 has not merged, mount `ToastHost` in `App.vue` and centre in the viewport; note it in the report.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Calling `offer` from any feature: every delete, archive, move and import story wires its own undo.
- The +1 behaviour itself (LST-13/LST-14 pass the action).

### As built in LST-03 (read before starting)
- The shell exists (catalogue: `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, all "exists (LST-03)"). Route names: `lists`, `list`, `shop`, `archive`, `library`, `section` (child of `library`), `import`, `settings`, `not-found`; `RouteMeta { area; hideNav? }` is declared in `src/router.ts`. Placeholder views under `src/views/` render only a `PageHeader` with a plain-string title: replace the whole placeholder, and move its title into `copy.ts`.
- `PageHeader` props: `title`, `meta?`, `backTo?`, `backLabel?`, `showBack?` (emits `back`), `editable?`, `editLabel?`, `editError?`, `v-model:editing`, `level?: 1 | 2`, `inPage?`; emits `rename(name)`; slots `actions`, `aside`. Views never use its store (`usePageHeaderStore`). `BottomBar` has a default slot only and renders nothing from 1024 px.
- `useBreakpoints()` (`src/composables/useBreakpoints.ts`) and `useStandalone()` exist. In unit tests, `mockViewport(widthPx, { isStandalone })` from `tests/unit/components/mockMatchMedia.ts` answers each media query by width.
- `App.vue` now renders only `<AppShell />`. Mount `ToastHost` in `App.vue` next to it (outside `<RouterView>`, as this story says). `AppShell` puts `data-toast-anchor` on the page container and sets `--bottom-bar-height` on `<html>` (`72px`, or `0px` with no bar).

## Acceptance criteria
- [ ] `show` without an action hides after 3,000 ms and not at 2,999 ms; with an action after 5,000 ms and not at 4,999 ms (fake timers) — `tests/unit/composables/useToast.test.ts`
- [ ] A second `show` replaces the first immediately; the first one's timer no longer hides the second — `useToast.test.ts`
- [ ] Hover/focus pauses the timer and leaving resumes it with the remaining time — `tests/unit/components/ToastHost.test.ts`
- [ ] `offer` then Undo: `restoreSnapshot` is called once with the snapshot, the toast becomes "Restored" without an action, and the tables (fake-indexeddb, a deleted record put back by the snapshot) are deep-equal to before the delete — `tests/unit/composables/useUndo.test.ts`
- [ ] `offer` then any other `show`: the old snapshot can't be restored (Undo button gone, store cleared) — `useUndo.test.ts`
- [ ] `restoreSnapshot` rejecting shows "Couldn't undo that." — `useUndo.test.ts`
- [ ] Name clashes (D15), each leaving all tables deep-equal to before and rejecting with `UndoConflictError` — `tests/unit/db/snapshots.test.ts` (it.each, built with `seedLibrary` / `seedList` and the repos): delete list item "Rice", add ad hoc "rice", restore; delete library item "Rice" from Risotto, create "Rice" in Risotto, restore; delete section "Dinner", create "dinner", restore; delete subsection "Risotto", create "Risotto" in the same section, restore; move "Rice" from Risotto to Pasta, create "Rice" in Risotto, restore the move snapshot
- [ ] No false clashes: restoring an archive snapshot (the list record itself), a move snapshot with no new same-named item, a deleted section with its subsections and items, and a snapshot whose `remove` deletes the clashing record (import Replace shape) all succeed — same file
- [ ] Host is `role="status"` `aria-live="polite"`, present while empty; showing a toast does not move `document.activeElement`; the action button is a `<button>` with the action label; `disabled: true` renders a disabled button — `ToastHost.test.ts`
- [ ] With two `data-toast-anchor` elements (outer 0–1200 px, inner 0–720 px, mocked bounding boxes) the toast's centre is at 360 px; with none, at the viewport centre — `ToastHost.test.ts`
- [ ] With reduced motion emulated there are no transitions (computed `transition-duration` 0s) — `ToastHost.test.ts`
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes (the existing smoke and nav journeys still pass with `ToastHost` mounted)

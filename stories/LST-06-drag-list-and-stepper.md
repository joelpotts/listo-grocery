# LST-06 · Drag list and quantity stepper

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-04 |
| Plan refs | PLAN §8.3 (`DragList`, `QuantityStepper`), §8.5, §5.3 (Quantity, Order values), §7.5.3 (stepper labels), §8.6 #2, §8.7 (accessible names), §13.4 (Keyboard drag announcements), D10, D13 |
| Design refs | "Listo design" Components · Light and Components · Dark: Drag handle row, Quantity stepper, List row (build mode); Lists: Dragging a row; List build: Dragging in flat view, Flat 360 × 640 |

## Goal
Two shared components: a reorderable list whose rows move by a drag handle with touch, mouse **and keyboard**, and the −/+ quantity stepper. Sections, subsections, library items, lists and flat-view list items all reorder with `DragList`; every list row uses `QuantityStepper`.

## Spec

### `src/components/DragList.vue`
```ts
interface Props<T extends { id: string }> {
  items: readonly T[];
  label: string;               // accessible name of the list, e.g. "Sections"
  itemName: (item: T) => string; // name used in handle labels and announcements, e.g. s => s.name
  disabled?: boolean;          // no dragging; DragHandle renders nothing; moveUp/moveDown do nothing
  tag?: 'ul' | 'ol';           // default 'ul'
  layout?: 'list' | 'grid';    // default 'list'; 'grid' only changes the drop indicator (LST-12 cards)
}
// emits: reorder(orderedIds: string[])  — once per completed move (pointer drop, keyboard drop, moveUp/moveDown)
// scoped slot `item`: { item: T; index: number; handle: HandleBindings; moveUp(): void; moveDown(): void; isFirst: boolean; isLast: boolean }
```
- Generic component (`<script setup lang="ts" generic="T extends { id: string }">`). Renders `<ul aria-label="label">` (or `<ol>`), one `<li>` per item, the slot inside. With `layout: 'grid'` the consumer styles the list as a grid; `DragList` adds no grid CSS.
- Wraps `vuedraggable` (the Vue 3 line, 4.1.0, already installed and pinned in `dependencies` before this story; don't change `package.json`) with `handle: '.drag-handle'`, `animation: 150` (0 under `prefers-reduced-motion: reduce`), `delay: 150` with `delayOnTouchOnly: true` (mouse starts at once, touch after a 150 ms press), `forceFallback: false`. `vuedraggable` must be wrapped here only: no other file imports it (PLAN §18). It ships its own type declarations; if they don't type-check under `strict`, add the smallest declaration needed in `src/types/vuedraggable.d.ts` (no `any`) and note it in the report.
- **Renders from `items` only.** `DragList` never keeps its own copy of the order after a move: a pointer drop or keyboard drop emits `reorder` with the full new id order, and the row order shown is `items` again until the parent's repo write comes back through `useLiveQuery`. If the write fails, the old order simply stays. (During a keyboard lift a temporary order is shown; it is dropped on drop or cancel.)
- **`items` change while an item is lifted** (keyboard or pointer): the lift is cancelled, nothing is emitted, and the temporary order is dropped. If the lifted item still exists, `dragCancelled` is announced with its position in the new `items`; if it was removed, nothing is announced.
- **Pointer drag look:** the lifted row uses the raised look (`--shadow-raised` in light, `--border-raised` and `--color-sheet` in dark, PLAN §8.2). The drop indicator is a `--color-accent` line `calc(3 * var(--border-width))` thick: horizontal between rows for `layout: 'list'`, a vertical bar beside the target card for `layout: 'grid'`. Neighbours slide in 150 ms (none with reduced motion).

### `src/components/DragHandle.vue` (the only handle)
```ts
// src/components/dragTypes.ts
export interface HandleBindings {
  itemName: string;            // "Rice"
  lifted: boolean;             // keyboard lift active on this item
  disabled: boolean;           // DragList's disabled
  hintId: string;              // id of DragList's visually hidden hint
  onKeydown: (event: KeyboardEvent) => void;
  onBlur: (event: FocusEvent) => void;
}
```
- Consumers render `<DragHandle v-bind="handle" />` from the `item` slot, wherever the row puts it (e.g. `CollapsibleRow`'s `leading` slot). There is no other way to make a handle.
- Renders nothing when `disabled`. Otherwise a `<button type="button" class="drag-handle">` with the `drag-handle` icon, a `--tap-min` × `--tap-min` hit area (40 px visible column at 360 px, PLAN §8.6 #2), `aria-label` = `copy.reorderHandle(itemName)` (**"Reorder Rice"**, PLAN §8.7), `aria-describedby` = `hintId`, `aria-pressed` = `lifted`, and the given `keydown`/`blur` handlers.
- `DragList` renders the hint once (`copy.dragHint`, visually hidden, `id` = `hintId`).

#### Keyboard (D10)
Focus on a handle, then:

| Key | Not lifted | Lifted |
|---|---|---|
| Space or Enter | lift the item; announce "Picked up Rice. Use the arrow keys to move it, Space to drop, Escape to cancel." | drop; emit `reorder` if the position changed; announce "Dropped Rice at position 3 of 6." |
| ↑ / ← | nothing (default) | move to the previous place (stop at the first); announce "Rice, position 2 of 6." |
| ↓ / → | nothing (default) | move to the next place (stop at the last); announce "Rice, position 4 of 6." |
| Escape | nothing | put it back where it was lifted; announce "Cancelled. Rice is back at position 2 of 6."; no `reorder` |
| Tab, or focus moves to another element | — | same as Escape (cancel) |

- The same keys apply with `layout: 'grid'` (order is linear: ←/↑ previous, →/↓ next).
- While lifted, the row shows the lifted look and `aria-pressed="true"` is set on the handle. After each move the handle is re-focused once the DOM has moved (`nextTick`). **Programmatic re-focus never cancels:** `DragList` ignores the `blur` that its own move causes (a flag set around the move); only a blur to another element (or to nothing) cancels.
- Arrow keys while lifted call `preventDefault()` (no page scroll).
- **Announcements** go to one visually hidden `aria-live="polite"` region owned by `DragList`. Positions are 1-based. Texts (PLAN §13.4), added to `src/domain/copy.ts` under `// --- Common ---`:

| Key | Text |
|---|---|
| `copy.reorderHandle(name)` | "Reorder Rice" |
| `copy.dragHint` | "Press Space to pick up, then use the arrow keys to move it." |
| `copy.dragPickedUp(name)` | "Picked up Rice. Use the arrow keys to move it, Space to drop, Escape to cancel." |
| `copy.dragPosition(name, position, total)` | "Rice, position 3 of 6." |
| `copy.dragDropped(name, position, total)` | "Dropped Rice at position 3 of 6." |
| `copy.dragCancelled(name, position, total)` | "Cancelled. Rice is back at position 2 of 6." |

#### Move up / Move down helpers
`moveUp()` / `moveDown()` in the slot emit `reorder` with the item swapped one place and announce `copy.dragPosition(name, newPosition, total)` in the same live region. At the first (`moveUp`) and last (`moveDown`) item, and when `disabled`, they do nothing (no emit, no announcement). Rows with a ⋮ menu put **Move up** / **Move down** items in their `RowMenu` (disabled at the ends) and call these (D10). After a menu move, focus returns to the row's ⋮ button (`RowMenu` already does this).

### `src/components/QuantityStepper.vue`
```ts
interface Props {
  modelValue: number;          // integer 1–99
  itemName: string;            // used in labels
  disabled?: boolean;
}
// emits: update:modelValue(value: number)  — shown value ± 1; never emitted beyond 1–99
```
- − value + in a fixed `--stepper-width` (112 px) box that never shrinks (`flex: none`); the buttons are `IconButton`s with `circle` (LST-04: a `--stepper-circle` 32 px circle inside the `--tap-min` target); value centred, `--type-body`, `aria-live="polite"` on the value.
- Labels **"Decrease quantity of Rice"** / **"Increase quantity of Rice"** (PLAN §7.5.3, §8.7). Add `copy.decreaseQuantity(name)` and `copy.increaseQuantity(name)` under Common.

| Value | − | + |
|---|---|---|
| 1 | disabled | enabled |
| 2–98 | enabled | enabled |
| 99 | enabled | disabled |

Limits come from `MIN_QUANTITY` / `MAX_QUANTITY` in `src/domain/validation.ts` (LST-07). **It never throws.** A `modelValue` that isn't an integer in 1–99 is shown clamped: `Math.min(99, Math.max(1, Math.round(value)))` (`NaN` → 1), the buttons follow the shown value, and in dev only (`import.meta.env.DEV`) it logs `console.warn('QuantityStepper: modelValue must be an integer 1–99', value)`.

### Existing code to build on
- `IconButton` (with `circle`), `RowMenu`, `CollapsibleRow` (`leading` slot): LST-04. `AppIcon` (`drag-handle`, `add`, `remove`), tokens `--stepper-width`, `--stepper-circle`, `--border-width`, `--shadow-raised`, `--border-raised`: LST-02. `copy`, `MIN_QUANTITY`, `MAX_QUANTITY`: LST-07.
- `vuedraggable` 4.1.0 is already in `dependencies` (added before this story; PLAN §4.1 allows it). Don't change `package.json`.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Calling repos and the rows that use these components (LST-10, LST-11, LST-12, LST-13).
- Removing an item at quantity 1 (PLAN §8.7: − stays disabled; removing is Delete in the edit sheet).

## Acceptance criteria
- [ ] Stepper at 1, 2, 98 and 99 disables the right buttons (table above); clicking + at 98 emits 99; clicking − at 2 emits 1; nothing is emitted from a disabled button — `tests/unit/components/QuantityStepper.test.ts`
- [ ] Stepper buttons are named "Decrease quantity of Rice" / "Increase quantity of Rice" — `QuantityStepper.test.ts`
- [ ] `modelValue` 0 shows 1 (− disabled), 100 shows 99 (+ disabled), 2.6 shows 3; none of them throws; `console.warn` is called in dev — `QuantityStepper.test.ts`
- [ ] The stepper box is 112 px wide and doesn't shrink inside a 150 px wide flex row with a long name beside it — `run-app` at 360x640 on a temporary page (removed before commit), measured with the accessibility tree / bounding box; manual check described in the report. LST-13's E2E re-checks it on a real list row
- [ ] Keyboard: with items A, B, C, D and focus on B's handle: Space announces "Picked up B. …"; ↓ announces "B, position 3 of 4."; Space emits `reorder(['A','C','B','D'])` and announces "Dropped B at position 3 of 4." — `tests/unit/components/DragList.test.ts`
- [ ] Keyboard: lift B, ↓, Escape → no `reorder`, announcement "Cancelled. B is back at position 2 of 4.", order unchanged; focus moving to another button while lifted behaves the same; the re-focus after ↓ does **not** cancel — `DragList.test.ts`
- [ ] Lift B, ↓, then the parent changes `items` to A, B, C, D, E: the lift ends, nothing is emitted, "Cancelled. B is back at position 2 of 5." is announced and the rows follow the new `items`; after a keyboard drop the rows show `items` (still A, B, C, D) until the parent passes the new order — `DragList.test.ts`
- [ ] Keyboard: ↑ on the first item and ↓ on the last while lifted keep the position; ← and → behave like ↑ and ↓ — `DragList.test.ts`
- [ ] The handle (`DragHandle` in the test's slot) keeps focus after each keyboard move; `aria-pressed` is true only while lifted; it is named "Reorder B" and described by the hint text — `DragList.test.ts`
- [ ] `moveUp` on the first item and `moveDown` on the last emit nothing; `moveDown` on A emits `['B','A','C','D']` and announces "A, position 2 of 4." — `DragList.test.ts`
- [ ] `disabled`: `DragHandle` renders nothing and `moveDown` on A emits nothing — `DragList.test.ts`
- [ ] `layout: 'grid'`: ← and → move like ↑ and ↓; the drop indicator element has the vertical-bar class — `DragList.test.ts`
- [ ] Only `src/components/DragList.vue` imports `vuedraggable` (`grep -r "vuedraggable" src` lists that file only)
- [ ] Pointer drag (mouse and touch) can't be exercised reliably in happy-dom, and no screen uses `DragList` yet: the report states that the pointer-drag check moves to the first screen stories that use it (LST-10 sections, LST-12 lists), which drag a row by its handle on all three Playwright projects. Only `src/components/DragHandle.vue` renders the handle (`grep -rn 'class="drag-handle"' src` lists that file only)
- [ ] `npm run lint && npm run typecheck && npm run test` pass

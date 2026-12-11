# LST-04 · Shared UI kit

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-02 |
| Plan refs | PLAN §8.1, §8.2, §8.3, §8.5, §8.6 (#3 and "Also adopted"), §8.7, §5.3 (limits), §13.4, D12, D13 |
| Design refs | "Listo design" Components · Light and Components · Dark: Button, Icon button, Text field / text area, Add-item input, Bottom sheet / dialog (New section, Edit item), Confirm dialog (Delete section, Delete all data), Row menu, Segmented control, Collapsible row, Banner, Empty state; Foundations: Focus ring, Elevation (decision 8) |

## Goal
The basic components every screen is built from: buttons, icon buttons, text fields, the Enter-to-add input, sheets and dialogs, confirmations, the ⋮ row menu, the segmented control, the collapsible row, empty states and banners, plus the layer stack (focus trap, Escape, scroll lock) and `useMediaQuery` they rely on. Later stories compose these instead of writing their own markup, so the app looks and behaves the same everywhere and stays accessible.

## Spec

All components live in `src/components/`, use `<script setup lang="ts">`, scoped CSS with **tokens only** (`src/styles/tokens.css`, PLAN §8.2), and have no data access, no stores and no domain words in their API (they don't know about sections or lists). Visible text comes in through props or slots; the components themselves contain no user-facing wording except the fixed labels listed below, which go into `src/domain/copy.ts` under the `// --- Common ---` heading.

Shared rules for every component:
- Sizes come from the LST-02 tokens (`--tap-min`, `--button-height`, `--button-height-lg`, `--field-height`, `--segment-height`, `--stepper-circle`, `--icon-size`, `--border-width`, `--confirm-width`, `--dialog-width`); no raw px sizes except `0`, and spacing uses `--space-*`. If a needed size has no token, add it at the end of its group in `tokens.css`, update `tests/unit/styles/tokens.test.ts`, and list it in the report.
- Interactive targets at least 44 × 44 px (`--tap-min`).
- Focus: `:focus-visible` 2 px ring in `--color-focus` with a 2 px gap in the page colour, following the element's radius; text inputs show a 2 px focus border instead of the ring (PLAN §8.2 Focus).
- Transitions (all `--duration`, 150 ms, `ease-out`; LST-02 makes them 0 ms under reduced motion): scrims fade; bottom sheets slide up from `translateY(100%)`; dialogs and `ConfirmDialog` fade and scale from `0.98`; `RowMenu` fades. Nothing else animates.
- Hover and pressed: `@media (hover: hover)` `:hover` sets `opacity: 0.92` on filled buttons and `--color-surface-2` background on plain icon buttons and menu items; `:active` sets `opacity: 0.85`. Disabled controls have neither.
- Light and dark: raised layers (sheet, dialog, popover) follow PLAN §8.2 Elevation: light = soft shadow; dark = 1 px `--color-border` border plus the lighter `--color-sheet` surface, popovers add a deep shadow. No shadows on content cards.
- Width checks in script use `useMediaQuery(\`(min-width: ${BREAKPOINT_WIDE_PX}px)\`)` (below) with the constant from `src/styles/breakpoints.ts` (LST-02). CSS uses `@media (min-width: 64rem)` for 1024 px with a comment naming the constant. (`useBreakpoints` is LST-03's; this story doesn't use it.)
- Test hooks: tests find elements by role and accessible name. Visual states that tests must check are classes in BEM style on the root element, e.g. `.app-button--danger`, `.text-field__counter--limit`; no `data-testid`.

### `useMediaQuery` (`src/composables/useMediaQuery.ts`)
```ts
export function useMediaQuery(query: string): Readonly<Ref<boolean>>; // matchMedia + 'change' listener, removed on scope dispose
```

### Layers (`src/composables/useLayer.ts`, `src/composables/useFocusTrap.ts`)
One stack for everything that sits over the page: `AppSheet`, `ConfirmDialog`, `TypedConfirmDialog`, `RowMenu`, and later `NavMenu` (LST-03) and the full-screen QR (LST-18).
```ts
export function useLayer(options: {
  open: Ref<boolean>;              // the layer registers while true
  panel: Ref<HTMLElement | null>;  // the layer's root element
  onEscape: () => void;            // called when Escape is pressed and this is the top layer
  trapFocus?: boolean;             // default true: useFocusTrap(panel) while open and top
  lockScroll?: boolean;            // default true
  restoreFocus?: boolean;          // default true: on close, focus the element that had focus when it opened (if still in the document)
}): { isTop: Readonly<Ref<boolean>> };
export function useFocusTrap(panel: Ref<HTMLElement | null>, active: Ref<boolean>): void; // Tab/Shift+Tab cycle inside panel
```
- One `keydown` listener on `document` handles Escape for the whole stack: only the top layer's `onEscape` runs.
- Scroll lock is counted: `document.body` gets `overflow: hidden` while at least one layer with `lockScroll` is open and gets its old value back when the count reaches 0.
- A layer's content is rendered only while open (`v-if` inside `<Teleport to="body">`), so a layer opened later comes later in `<body>` and paints above an earlier one at the same z-index (`--z-sheet` for sheets and dialogs, `--z-popover` for `RowMenu`). A `ConfirmDialog` opened from inside an `AppSheet` therefore sits on top; Escape closes the dialog first, then the sheet.

### Fixed labels (add to `copy.ts`, Common group)

| Key | Text |
|---|---|
| `copy.close` | "Close" |
| `copy.cancel` | "Cancel" |
| `copy.done` | "Done" |
| `copy.save` | "Save" |
| `copy.delete` | "Delete" |
| `copy.back` | "Back" |
| `copy.charCount(n, max)` | "8 / 80" (`${n} / ${max}`) |
| `copy.moreActionsFor(name)` | "More actions for Dinner" (`More actions for ${name}`); the `RowMenu` `label` every ⋮ button uses (PLAN §8.7) |

If LST-07 already defined any of these keys, reuse them; don't duplicate.

### `AppButton.vue`
```ts
interface Props {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'neutral'; // default 'secondary'
  size?: 'md' | 'lg';          // md = 44 px tall (inline), lg = 52 px tall, full width (bottom action); default 'md'
  type?: 'button' | 'submit';  // default 'button'
  disabled?: boolean;
  pressed?: boolean;           // sets aria-pressed (e.g. "Add from library" while the library column is open)
  to?: RouteLocationRaw;       // link: a RouterLink styled as the button when enabled; a disabled <button> when `disabled`
}
// slots: default (label), icon (leading icon, rendered before the label)
// emits: click (not emitted when disabled)
```
Looks (Components board, Button): primary = `--color-accent` fill, `--color-on-accent` text; secondary = `--color-accent-subtle` fill, `--color-accent-text`; danger = `--color-danger-fill` fill, `--color-on-danger` text; ghost = text only in `--color-accent-text`; neutral = `--color-surface-2` fill, `--color-text`. Disabled = `--color-disabled-bg` / `--color-disabled-text` (ghost: `--color-disabled-text` only), `disabled` attribute set. Height `--button-height` (md) and `--button-height-lg` (lg); padding `0 var(--space-16)`; radius `--radius-control` (md) and `--radius-lg` (lg). Text `--type-button` (md); lg uses `font: var(--type-body); font-weight: 600`. The class `app-button--<variant>` is on the root.

### `IconButton.vue`
```ts
interface Props {
  label: string;               // required → aria-label
  icon: IconName;              // AppIcon name (LST-02)
  variant?: 'plain' | 'accent' | 'danger'; // default 'plain'
  disabled?: boolean;
  expanded?: boolean;          // when set, renders aria-expanded (menu buttons)
  pressed?: boolean;           // when set, renders aria-pressed
  circle?: boolean;            // draws a --stepper-circle (32 px) circle with a --border-width --color-control border inside the 44 px hit area (QuantityStepper)
}
// emits: click (not emitted when disabled)
```
Hit area `--tap-min` × `--tap-min`, icon `--icon-size`. Colours: plain = `--color-text`, accent = `--color-accent-text`, danger = `--color-danger`; disabled = `--color-disabled-text`. No tooltip; the label is only the accessible name.

### `TextField.vue` and `TextArea.vue`
```ts
interface Props {
  modelValue: string;
  label: string;               // visible label above the control (<label for>)
  maxlength: number;           // names 80, notes 200 (MAX_NAME_LENGTH / MAX_NOTE_LENGTH from src/domain/validation.ts)
  error?: string;              // shown under the control with an error icon; sets aria-invalid="true" and aria-describedby
  placeholder?: string;
  autofocus?: boolean;         // focus on mount
  hideLabel?: boolean;         // label stays in the DOM but is visually hidden (.visually-hidden)
  type?: 'text' | 'search' | 'url'; // TextField only, default 'text'
  inputmode?: 'text' | 'search' | 'url'; // TextField only
  autocomplete?: string;       // default 'off'
  enterkeyhint?: string;       // TextField only
}
// emits: update:modelValue, enter (TextField only: Enter pressed)
// expose: focus(), select()
```
- Control `--field-height` tall (TextArea grows with content, min 3 lines), text `--type-body`, `--border-width` border in `--color-control`, error border `--color-danger`, radius `--radius-control`.
- **Counter** "8 / 80" (`copy.charCount`) shows while the field is focused, or when the length is at least `maxlength − 10`; at `maxlength` it turns `--color-danger`. The native `maxlength` attribute stops typing at the limit. The counter is `aria-hidden` (the limit is enforced, nothing to announce).
- The error message has its own `id`; `aria-describedby` points to it only when `error` is set.

### `AddItemInput.vue`
```ts
interface Props {
  label: string;               // accessible name, e.g. "Add item to Risotto"
  placeholder: string;         // e.g. "Add item…"
  error?: string;              // inline error under the input (owner clears it)
  maxlength?: number;          // default MAX_NAME_LENGTH (80)
}
// emits: submit(text: string)   — on Enter, with the trimmed text; never emitted for empty/whitespace-only text
//        input(text: string)    — every edit (owners use it to clear `error`)
// expose: clear(), focus()
```
- Row-shaped input with a green + icon (Components board, Add-item input).
- On Enter with non-empty text: emit `submit` and **keep focus**. The owner calls `clear()` on success, or sets `error` and leaves the text (PLAN §7.3 "Duplicate name → inline error, text kept").
- `error` renders like `TextField` errors (`aria-invalid`, `aria-describedby`).

### `AppSheet.vue`
```ts
interface Props {
  open: boolean;               // v-model:open
  title: string;
  fullScreen?: boolean;        // below 1024 px: full-screen sheet, title left, Done right; from 1024 px: same as a dialog
  showCancel?: boolean;        // default true: from 1024 px add a Cancel button in the footer
}
// emits: update:open, close   — close fires on ×, Done, Cancel, Escape and backdrop click (each also emits update:open false)
// slots: default (body), footer-start (left side of the footer, e.g. Delete), footer (right side, e.g. Save)
```
- **Footer:** one row, `--space-8` gap: `footer-start` on the left; on the right, from 1024 px with `showCancel` a neutral **Cancel** (`copy.cancel`), then the `footer` slot. No footer row when both slots are empty and Cancel isn't shown.
- **Below 1024 px:** bottom sheet with a title bar (`--type-sheet-title`), × `IconButton` ("Close"), body, footer; no grab handle; radius `--radius-sheet` on the top corners; scrim `--color-scrim`. `fullScreen`: covers the viewport, title left, "Done" `AppButton` (ghost) right instead of ×.
- **From 1024 px:** centred dialog, width `--dialog-width` (480 px, max `100vw − 2 × --gutter`), radius `--radius-sheet`, same content and footer (above).
- Uses `<Teleport to="body">`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby` = the title; title in `--type-sheet-title`. Registers with `useLayer` (focus trap, Escape, scroll lock, focus restore).
- **Focus:** on open, focus moves to the first element with `autofocus` inside, else the first focusable element.
- Respects `env(safe-area-inset-bottom)`.
- **On-screen keyboard:** the sheet's `max-height` is `100dvh` (full screen: `height: 100dvh`). Where `window.visualViewport` exists, the sheet's `bottom` is set to `innerHeight − visualViewport.height − visualViewport.offsetTop` (min 0), updated on its `resize` and `scroll` events while open, so the focused field stays above the keyboard.

### `ConfirmDialog.vue`
```ts
interface Props {
  open: boolean;               // v-model:open
  title: string;               // e.g. "Delete section"
  message: string;             // e.g. "Delete Dinner and its 2 subsections and 5 items?"
  confirmLabel: string;        // e.g. "Delete", "Archive"
  danger?: boolean;            // confirm button uses variant 'danger'
}
// emits: confirm, cancel, update:open
```
- Centred dialog at every width: `--confirm-width` wide (max `100vw − 2 × --gutter`), radius `--radius-sheet`, `role="alertdialog"`, `aria-labelledby` = the title (`--type-sheet-title`), `aria-describedby` = the message. Registers with `useLayer`.
- Buttons, right-aligned in one row: [Cancel] (`copy.cancel`, neutral) then [confirmLabel] (`danger` variant when `danger`, else `primary`). **Initial focus on Cancel** (PLAN §8.6). Escape and backdrop click = cancel. Focus returns to the opener.

### `TypedConfirmDialog.vue`
As `ConfirmDialog`, plus:
```ts
interface Props { /* ConfirmDialog props */ word: string; fieldLabel: string } // word "delete", fieldLabel "Type delete"
```
- A `TextField` (label `fieldLabel`, `maxlength` 80) under the message; **initial focus in the field**.
- The confirm button is disabled until `input.trim().toLowerCase() === word.toLowerCase()` (PLAN P17, §12.5).

### `RowMenu.vue`
```ts
interface RowMenuItem { id: string; label: string; icon?: IconName; danger?: boolean; disabled?: boolean }
interface Props {
  label: string;               // accessible name of the ⋮ button, e.g. "More actions for Dinner" (PLAN §8.7)
  items: RowMenuItem[];
}
// emits: select(id: string)
```
- A ⋮ `IconButton` (icon More, `aria-haspopup="menu"`, `aria-expanded`) that opens a **popover anchored to it on every screen size** (PLAN §8.3, D12): `role="menu"`, items `role="menuitem"`, `--tap-min` tall, radius `--radius-card`, `--color-sheet` background, `--shadow-popover`. The panel is as wide as its longest item (icon, `--space-12` gap, label) plus `--space-16` padding on each side.
- The panel is teleported to `body` (`position: fixed`, `z-index: var(--z-popover)`) and placed from the button's `getBoundingClientRect()`: below the button, right edges aligned; if it doesn't fit above the bottom of the viewport, above it (flip). Kept within the viewport horizontally with `--gutter` margin.
- Registers with `useLayer({ trapFocus: false, lockScroll: false })`. It closes on page scroll (any `scroll` event in capture phase outside the panel) and on window `resize`, returning focus to ⋮.
- A divider (`role="separator"`) is rendered before the first `danger` item; danger items use `--color-danger`.
- Keyboard: on open, focus the first enabled item; ↑/↓ move (wrapping), Home/End, Enter/Space selects, Escape closes; Tab closes. On close (any way) focus returns to the ⋮ button. Disabled items are skipped and have `aria-disabled="true"`.
- Clicking outside closes it. Selecting an item emits `select(id)` and closes the menu.
- Only one `RowMenu` open at a time (opening one closes any other).
- The trigger is a plain `IconButton` (not `circle`).

### `SegmentedControl.vue`
```ts
interface Props<T extends string> {
  modelValue: T;
  options: { value: T; label: string }[];
  label: string;               // accessible name of the group, e.g. "View", "Theme"
}
// emits: update:modelValue
```
- `role="radiogroup"` with `aria-label`; each segment `role="radio"` + `aria-checked`; roving tabindex (only the selected segment is in the Tab order); ←/→ (and ↑/↓) move and select, wrapping.
- `--tap-min` track (`--color-surface-2`, padding `calc((var(--tap-min) - var(--segment-height)) / 2)`), `--segment-height` segments; selected segment raised (light: `--color-card` with `--shadow-raised`) or lighter (dark: `--color-card`, no shadow).

### `CollapsibleRow.vue`
```ts
interface Props { expanded: boolean } // v-model:expanded; the toggle has no aria-label: its name is the visible summary text (WCAG 2.5.3; changed after LST-04, see "As built")
// slots: leading (e.g. <DragHandle>), summary (name, note, count), actions (buttons next to the summary, e.g. Add, ⋮), default (content shown when expanded)
// emits: update:expanded
```
- Row layout, in order: `leading` slot, then the toggle `<button aria-expanded aria-controls>` (fills the free width; contains the `summary` slot and a chevron: Chevron right collapsed, Chevron down expanded; the whole summary toggles; one tab stop), then the `actions` slot. `leading` and `actions` sit outside the toggle button (no nested buttons). Row min height `--row-min`.
- The content region has the id referenced by `aria-controls` and is not rendered when collapsed.

### `EmptyState.vue`
```ts
interface Props { message: string } // slot: action (at most one button)
```
One sentence plus at most one button, centred in the free space, no illustration (PLAN §8.1).

### `AppBanner.vue`
```ts
interface Props {
  message: string;
  dismissible?: boolean;       // default true: shows the × IconButton
  dismissLabel?: string;       // aria-label of ×; required when dismissible (the consuming story passes its text from copy.ts)
}
// slot: action (at most one button)   emits: dismiss
```
Information banner with an `info` icon that sits above the first card (PLAN §8.6). When `dismissible`, it has `role="status"`; a non-dismissible banner is static text with no role and no live region (e.g. LST-26's "Archived 2 Dec 2026"). `dismissible` with no `dismissLabel` logs a dev-only `console.warn`. Uses `--color-card` with a `--border-width` `--color-border` hairline and `--radius-card`; the × is a plain `IconButton`. One look only (no error or warning variant: errors in Listo are inline or toasts).

### Existing code to build on
- `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/breakpoints.ts`, `AppIcon` and its icon names, `useTheme`: planned in LST-02 (PLAN §8.2).
- `MAX_NAME_LENGTH`, `MAX_NOTE_LENGTH` in `src/domain/validation.ts` and `copy` in `src/domain/copy.ts`: planned in LST-07 (it lands before this story in every track, because LST-02 depends on it).
- Component test setup (`@vue/test-utils`, `happy-dom` for `tests/unit/components/**`): LST-01.

### Out of scope
- `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`, `MissingState`, `useBreakpoints` (LST-03; LST-03 depends on this story); `ToastHost` (LST-05); `DragList`, `QuantityStepper` (LST-06); `QrCode`, `ShareSheet` (LST-18).
- Feature components with domain wording (rows, sheets with fields for sections or items): the screen stories own them.
- No gallery or demo route.

## Acceptance criteria
- [ ] `AppButton`: each variant renders with its `app-button--<variant>` class; `disabled` sets the attribute and suppresses `click`; `pressed` renders `aria-pressed="true"`; with `to` it renders an `<a>` with the resolved `href` (memory router), and with `to` + `disabled` a `<button disabled>` and no link — `tests/unit/components/AppButton.test.ts`
- [ ] `IconButton` renders `aria-label` from `label`, `aria-expanded` only when `expanded` is set, and the circle class with `circle`; the test file contains `// @ts-expect-error label is required` above `const p: InstanceType<typeof IconButton>['$props'] = { icon: 'add' };`, so `npm run typecheck` fails if `label` ever becomes optional — `tests/unit/components/IconButton.test.ts`
- [ ] `TextField`: `hideLabel` keeps the `<label for>` with the `visually-hidden` class; `type`, `inputmode` and `autocomplete` reach the input (`autocomplete="off"` by default) — `TextField.test.ts`
- [ ] `TextField` with `maxlength` 80: counter hidden when unfocused at 69 chars, shown at 70 (limit − 10) and when focused; "80 / 80" has the danger class at 80; the input has `maxlength="80"`; same for `TextArea` at 189/190/200 with `maxlength` 200 — `tests/unit/components/TextField.test.ts`, `TextArea.test.ts`
- [ ] `TextField` with `error` sets `aria-invalid="true"` and `aria-describedby` pointing at the message element; without `error` neither attribute is present — `TextField.test.ts`
- [ ] `AddItemInput`: Enter with "  Rice " emits `submit("Rice")`; Enter with "   " emits nothing; focus stays on the input after submit; `clear()` empties it — `tests/unit/components/AddItemInput.test.ts`
- [ ] `AppSheet`: opening moves focus inside; Tab from the last focusable element wraps to the first; Escape and backdrop click emit `close` and return focus to the opener; at 1024 px (mocked `matchMedia`) a "Cancel" button is present after the `footer-start` content and before the `footer` content, below it is not; `fullScreen` shows "Done" instead of × below 1024 px; with a mocked `visualViewport` of height 400 in a 800 px window, the sheet's `bottom` is `400px` — `tests/unit/components/AppSheet.test.ts`
- [ ] Layers: a `ConfirmDialog` opened from inside an open `AppSheet` comes later in `body`; the first Escape closes only the dialog (focus back on its opener in the sheet), the second closes the sheet; `body` has `overflow: hidden` until the last layer closes and then its previous value — `tests/unit/composables/useLayer.test.ts`
- [ ] `useMediaQuery` follows `matchMedia` changes and removes its listener on scope dispose — `tests/unit/composables/useMediaQuery.test.ts`
- [ ] `ConfirmDialog`: initial focus on Cancel; Escape emits `cancel`; the confirm button has `app-button--danger` when `danger` and `app-button--primary` otherwise — `tests/unit/components/ConfirmDialog.test.ts`
- [ ] `TypedConfirmDialog` with `word` "delete": confirm disabled for "", "delet", "deletes"; enabled for "delete", " DELETE ", "Delete"; initial focus in the field — `tests/unit/components/TypedConfirmDialog.test.ts`
- [ ] `RowMenu`: ⋮ has `aria-haspopup="menu"` and toggles `aria-expanded`; on open the first enabled item has focus; ↓ from the last item wraps to the first; disabled items are skipped; a separator precedes the first danger item; Enter emits `select` with the item id and closes; Escape closes and returns focus to ⋮; opening a second menu closes the first; the panel is a child of `body`; a `scroll` event on the page and a window `resize` close it — `tests/unit/components/RowMenu.test.ts`
- [ ] `SegmentedControl`: `role="radiogroup"` with the label; → moves selection and emits `update:modelValue`; only the selected segment has `tabindex="0"` — `tests/unit/components/SegmentedControl.test.ts`
- [ ] `CollapsibleRow`: toggle has `aria-expanded` and `aria-controls`; content is absent when collapsed; the DOM order is `leading` content, toggle button, `actions` content, and neither slot's buttons are inside the toggle button — `tests/unit/components/CollapsibleRow.test.ts`
- [ ] `EmptyState` and `AppBanner` render message and action slot; the banner's × is named `dismissLabel` and emits `dismiss`; with `dismissible: false` there is no × and no `role`, and no warning is logged without `dismissLabel` — `tests/unit/components/EmptyState.test.ts`, `AppBanner.test.ts`
- [ ] No hex colours and no raw px sizes in component styles: `grep -nE "#[0-9A-Fa-f]{3,8}\b" src/components/*.vue` finds nothing, and `grep -nE "[1-9][0-9]*px" src/components/*.vue` finds only lines that are media-query comments — manual check in the report
- [ ] Visual fidelity: there is no route to look at yet, so the first screen stories (LST-03, LST-10, LST-12) compare these components with the Components boards using `run-app`. This story's report lists every token it added and every difference from the Components boards it chose on purpose
- [ ] `npm run lint && npm run typecheck && npm run test` pass

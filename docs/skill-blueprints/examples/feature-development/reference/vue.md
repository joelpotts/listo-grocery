# Vue conventions (`apps/web`)

Vue 3.5+, `<script setup lang="ts">`, Pinia, vue-router (hash history), Vite. No UI library. Read PLAN §6 for the app design.

## Single-file component layout

Blocks always come in this order (lint: `vue/block-order`), and the script is always `<script setup lang="ts">`:
```vue
<script setup lang="ts">
// 1. imports (external, then @game/engine, then relative)
// 2. interface Props / types
// 3. defineProps, defineEmits, defineModel (in that order; lint: vue/define-macros-order)
// 4. composables and stores (useTheme(), useGameStore(), …)
// 5. local state (ref, reactive)
// 6. computed values
// 7. functions (event handlers named handleX)
// 8. watchers and lifecycle hooks
</script>

<template>
  …
</template>

<style scoped>
…
</style>
```

### Props and emits
- **Type-based props**, declared with an interface named `Props` (lint: `vue/define-props-declaration`). Defaults use destructuring (Vue 3.5+, reactive):
  ```ts
  interface Props {
    pieceId: number;
    isHighlighted?: boolean;
  }
  const { pieceId, isHighlighted = false } = defineProps<Props>();
  ```
- **Emits** use the named-tuple form (lint: `vue/define-emits-declaration`). Event names are **camelCase** verbs or nouns describing what happened:
  ```ts
  const emit = defineEmits<{
    pieceAction: [pieceId: number, action: PieceAction];
    pieceFocus: [pieceId: number];
  }>();
  ```
- **Never mutate props.** Emit an event, or use `defineModel` for true two-way values (settings toggles).
- **Refs** always have an explicit type parameter when the initial value doesn't make the type obvious (lint: `vue/require-typed-ref`): `const hint = ref<Step | null>(null);`.

### Templates
- **One attribute per line** once an element has more than one (lint: `vue/max-attributes-per-line`; Prettier `singleAttributePerLine`):
  ```vue
  <!-- ✅ -->
  <PieceView
    :pieceId="piece.id"
    :state="marks[piece.id]"
    @pieceAction="handlePieceAction"
  />
  <button type="button">Undo</button>

  <!-- ❌ -->
  <PieceView :pieceId="piece.id" :state="marks[piece.id]" @pieceAction="handlePieceAction" />
  ```
- **camelCase** for props and events in templates too (`:pieceId`, `@pieceAction`). Lint: `vue/attribute-hyphenation`, `vue/v-on-event-hyphenation`. Native `aria-*` and `data-*` attributes stay hyphenated.
- **PascalCase** component tags (`<BoardView />`), self-closing when there's no content.
- **Keep logic out of templates.** Anything more than a property access, a simple comparison or a function call goes into a `computed` or a function in the script.
- `v-for` always has a stable `:key` from the data (`piece.id`), never the loop index. Never put `v-if` and `v-for` on the same element.
- **No `v-html`** (lint error). User-provided strings must never be rendered as HTML.
- Event handlers are named `handleX` (`handleUndo`, `handlePieceAction`). Use inline arrow functions only for trivial argument passing.

### Size and splitting
- A component should do one thing. If the script grows past about **100 lines** or the template past about **80 lines**, extract a child component or a composable.
- **Logic that isn't about rendering** (calculations, timers, keyboard navigation, storage) lives in a **composable** (`src/composables/useX.ts`) or a plain `.ts` module, where it can be unit-tested without mounting.
- Composables are named `useX`, return an object of refs, computeds and functions, and clean up after themselves (`onScopeDispose` for listeners and timers).

## Reusable components (required)

Build UI from **shared components**, not one-off markup. If a page needs a button, a card, a toggle or a piece, it uses the shared component. It never restyles a raw `<button>` or `<div>` on the spot. The **`ui-components`** skill holds the catalogue and the steps for adding a component. Read it before any UI work.

There are three layers, and each may use only the layers below it:

| Layer | Folder | Examples | Rules |
|---|---|---|---|
| **UI basics** | `src/components/ui/` | `UiButton`, `UiIconButton`, `UiCard`, `UiChoiceGroup`, `UiSwitch`, `UiChip`, `UiToast`, `UiSheet` | No game logic, no stores, no theme words. Props, slots and events only. Prefix `Ui`. |
| **Game components** | `src/components/<area>/` | `BoardView`, `PieceView`, `ClueCell`, `TopBar`, `WinSheet` | Use UI basics. They may read stores and composables. Theme-neutral: words from `useTheme().strings`. |
| **Theme parts** | `src/themes/<id>/` | `BalloonSkin`, `BubbleSkin`, logos, win effects | Visuals only, behind the theme interface (`PieceSkin`, …). The only place "balloon" may appear. |

- **The piece is one core component.** `PieceView` is theme-neutral and draws the state overlays (kept, removed, mistake, hint, focus). Each theme's skin draws only the body, so a "Balloon" is `PieceView` plus `BalloonSkin`. Don't create a core `Balloon` component, because lint rejects the word outside `src/themes/`.
- **Check before you build.** Look in `src/components/ui/` and the catalogue first. Extend an existing component (a new `variant` or `size`, or a slot) rather than adding a near-copy.
- **Twice means shared.** The second time a pattern appears, move it into a component, and update the first place to use it.
- **The contract of a UI basic:**
  - `variant` and `size` props, using `as const` string unions; content in slots
  - an accessible name it enforces (required `label` prop for icon-only controls)
  - visible focus, a disabled state that keeps the semantics (`disabled` or `aria-disabled`)
  - honours reduced motion
  - a unit test for each variant and state, and an entry in the catalogue
- **Parallel stories don't add UI basics.** Only the story that owns them adds them (BP-42 for the first set). If you need a new one in a parallel story, compose it locally from existing basics and list it under "Follow-ups". Two agents adding `UiBadge` side by side gives a merge mess.

## State (Pinia)

- **Setup-style stores** only:
  ```ts
  export const useGameStore = defineStore('game', () => {
    const marks = ref<Marks>([]);
    const evaluation = computed(() => evaluate(board.value, marks.value));
    function act(pieceId: number, action: PieceAction): void { … }
    return { marks, evaluation, act };
  });
  ```
- **Stores hold state and call engine functions.** No game rules in stores or components: if you're writing puzzle logic, it belongs in `@game/engine`.
- State is changed only through store actions, never by assigning store state from a component.
- **Persistence** goes only through `src/persistence/storage.ts` (keys `bp:v1:*`). Components never touch `localStorage` directly.

## Engine use

- Import only from `@game/engine` (lint).
- **Cheap calls** (`evaluate`, `applyBatch`, history, `encodeCode`/`decodeCode`, `findMistakes`, `nextStep`) can run on the main thread.
- **Heavy calls** (`generate`, `countSolutions`, `grade`) run **only through the worker** (`useEngineWorker()`).

## Theme seam

- Core components never contain theme words ("balloon", "pop", "popped") or theme visuals. Get wording from `useTheme().strings` and colours from CSS custom properties (`var(--piece-fill-0)`).
- Piece visuals come from the theme's `PieceSkin` component.
- Anything theme-specific (text, SVG, animation, sounds, share glyphs) lives in `src/themes/<id>/`.

## Styling

- `<style scoped>` in components. Global styles only in `src/styles/` (reset, tokens, typography).
- Colours, borders, radii, shadows and spacing come from **design tokens** (`src/styles/tokens.css`, from BP-42: `--color-ink`, `--color-accent`, `--border`, `--shadow-control`, …).
  - **No hex, `rgb()` or named colours** in components. The only places they're allowed are `tokens.css` and `src/themes/`.
  - The design artifact is full of inline hex values: map each one to its token, never paste it.
  - If no token fits, add one to `tokens.css` (and to PLAN §6.12) rather than a one-off value.
- **No inline `style` attributes** for looks. Use them only for values computed from data (grid placement, `--n`, `--cell`).
- **Fonts and images are self-hosted.** Never link Google Fonts or any CDN (PLAN §6.11), even if the design does.
- Class names are **kebab-case** and describe the role (`.board-grid`, `.clue-cell--exact`). Use BEM-style modifiers (`--exact`) for states.
- Use `rem` for type and spacing, and `var(--cell)` for board geometry. Design mobile-first, and add `@media (min-width: …)` for larger screens.
- Animate only `transform` and `opacity`, and always honour reduced motion (`@media (prefers-reduced-motion: reduce)` plus the app setting class).

## Accessibility (required for every component)

- Use **semantic elements**:
  - `<button type="button">` for anything clickable (never a clickable `div`)
  - `<a>` for navigation
  - `<dialog>` or `role="dialog"` with focus trap for dialogs
- Every interactive element has an accessible name: visible text, an `aria-label` built from theme strings, or `aria-labelledby`. Screen-reader text is 1-based ("row 3").
- **State is never shown by colour alone**: add a shape, icon, pattern or text.
- **Visible focus:** don't remove outlines without a `:focus-visible` replacement (3 px, contrast ≥ 3:1).
- Everything works with the keyboard. Test with Tab, arrows, Space and Enter.
- Announce dynamic changes through the shared live region (`useAnnouncer()`), not ad-hoc `aria-live` elements.
- **A visible copy of an announcement** (a status line under the board, a desktop "Focused:" card, a toast that `useAnnouncer` also speaks) gets `aria-hidden="true"`. Screen readers then hear it once. The exception is a toast inside a modal: that one has `role="status"`, because the page behind the modal is inert.
- **Don't trust the design's `aria-*`.** It's a starting point. The story's spec and these rules win.

## Self-review checklist (Vue)

- [ ] `<script setup lang="ts">` → template → `<style scoped>`; macros in order; type-based props and emits.
- [ ] One attribute per line when there's more than one; camelCase props and events; PascalCase tags; stable `:key`s.
- [ ] No logic beyond simple expressions in the template; non-render logic is in a composable or engine function.
- [ ] No game rules in components or stores; heavy engine calls only via the worker.
- [ ] No theme words or hard-coded theme colours outside `src/themes/`.
- [ ] Built from shared components: no restyled raw `<button>`, card or toggle; no near-copy of an existing `Ui*` component; any new shared component has tests and a catalogue entry in the `ui-components` skill.
- [ ] No hex, `rgb()` or named colours and no decorative inline styles in components; tokens only; nothing loaded from another origin.
- [ ] Visible copies of announcements are `aria-hidden`; nothing is announced twice.
- [ ] Semantic elements, accessible names, focus visible, state not colour-only, keyboard works.
- [ ] Listeners and timers cleaned up; no direct `localStorage` access.

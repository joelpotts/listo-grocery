# Vue conventions

Vue 3 (Composition API only), `<script setup lang="ts">`, Vue Router 5 (HTML5 history), Pinia, Vite. No UI library, no CSS framework. App design: PLAN §7 and §8.

## Single-file component layout

Blocks in this order; the script is always `<script setup lang="ts">` (no Options API, no `defineComponent`):
```vue
<script setup lang="ts">
// 1. imports (external, then @/…, then relative)
// 2. interface Props / local types
// 3. defineProps, defineEmits, defineModel (in that order)
// 4. composables and stores (useToast(), usePickerStore(), …)
// 5. local state (ref)
// 6. computed
// 7. functions (event handlers named handleX)
// 8. watchers and lifecycle hooks
</script>

<template>…</template>

<style scoped>…</style>
```

### Props, emits, models
- Type-based props with an interface named `Props`; defaults by destructuring:
  ```ts
  interface Props { item: ListItem; isReadOnly?: boolean }
  const { item, isReadOnly = false } = defineProps<Props>();
  ```
- Emits in named-tuple form, camelCase in the script: `defineEmits<{ reorder: [orderedIds: string[]]; moveUp: [id: string] }>()`.
- **Templates use kebab-case** for props and events (`:item-count="…"`, `@move-up="…"`), the ESLint `vue/attribute-hyphenation` and `vue/v-on-event-hyphenation` defaults. `aria-*`/`data-*` as usual.
- Never mutate props: emit, or `defineModel` for true two-way values (inputs, segmented control, theme radio).
- Typed refs when the initial value doesn't say it: `ref<Section | null>(null)`.

### Templates
- One attribute per line once there's more than one (Prettier `singleAttributePerLine`).
- PascalCase component tags, self-closing when empty.
- No logic beyond a property access, a comparison or a call: move it into a `computed` or function.
- `v-for` keys come from data (`item.id`), never the index. Never `v-if` with `v-for` on the same element.
- **No `v-html`** (lint error). Imported and user strings are rendered with `{{ }}` only.
- Handlers are `handleX`; inline arrows only for passing an argument.

### Size and splitting
- Script past ~100 lines or template past ~80 lines → extract a child component or composable.
- Non-render logic (grouping, merging, limits, timers, browser APIs) lives in `src/domain`, `src/db` or a composable, where it's unit-testable without mounting.

## Data access (required)

- **Views and components never import Dexie or `@/db/schema`** (lint `no-restricted-imports`). They read with `useLiveQuery(() => repo.getX(id), () => route.params.id)` and write with repo functions (PLAN §6).
- Writes return `Result`: show `error.message` inline on the field (`TextField` `error` prop), keep the user's text.
- Destructive or movable writes return a `Snapshot`; pass it to `useUndo().offer(snapshot, message)` (PLAN §7.10).
- Handle `undefined` from `useLiveQuery` (first load) without flashing an empty state: render nothing or the previous value until the first emission.
- A route whose record no longer exists shows the "no longer exists" state (PLAN §7.1).

## Composables

- Named `useX`, in `src/composables/`, return an object of refs, computeds and functions, explicit return type.
- Feature-detect browser APIs (`'wakeLock' in navigator`, `navigator.canShare?.(…)`); fail silently or expose `isSupported`.
- Clean up listeners, timers and wake locks with `onScopeDispose`.

## State (Pinia)

- Setup-style stores only, and **only transient UI state** (PLAN §4.1): `toast`, `undo`, `picker`, `importSession`. Never mirror IndexedDB data in a store.
- State changes only through store actions.

## Routing

- All routes are defined in `src/router.ts` (LST-03) with lazy views: `component: () => import('@/views/ListBuildView.vue')`.
- Route params are read with `useRoute()` and passed as `deps` to `useLiveQuery`.
- Redirects in route guards: archived list `/lists/:id/shop` → `/lists/:id` (PLAN P4).

## Reusable components (required)

Build UI from shared components, never one-off markup. The `ui-components` skill holds the catalogue and the steps.

| Layer | Folder | Examples | Rules |
|---|---|---|---|
| **Basics** | `src/components/` | `AppButton`, `IconButton`, `AppSheet`, `RowMenu`, `DragList`, `QuantityStepper`, `ToastHost` | No data access, no stores (except `ToastHost`), no domain words in props. Props, slots, events only. |
| **Feature components** | `src/components/<area>/` (`library/`, `lists/`, `sharing/`, `settings/`) | `SectionRow`, `ListItemRow`, `LibraryPicker`, `ShareSheet` | Built from basics; may use repos via `useLiveQuery`, stores and composables. |
| **Views** | `src/views/` | `ListBuildView`, `SectionView` | One per route. Compose feature components; minimal logic. |

- Find before you build; extend (a `variant`, slot or optional prop) before you copy; **twice means shared**.
- Only LST-04/05/06 add basics. Other stories compose locally and list "Promote X" as a follow-up.
- Every basic: typed `variant`/`size` unions, an enforced accessible name, visible focus, reduced motion, component tests, a catalogue entry in the same branch.

## Styling

- `<style scoped>` in components; globals only in `src/styles/` (`tokens.css`, `base.css`).
- **Tokens only** (PLAN §8.2): `var(--color-*)`, `--type-*`, `--space-*`, `--radius-*`, layout tokens (`--tap-min`, `--row-shop`, `--stepper-width`, …). No hex, `rgb()` or named colours outside `tokens.css`. If nothing fits, add a token (and note it).
- No inline `style` attributes for looks; only for values computed from data. No inline `<style>` in `index.html` (CSP).
- Class names kebab-case by role with BEM-style modifiers (`.list-row`, `.list-row--checked`).
- Mobile-first, two breakpoints (PLAN §8.1, D12): `@media (min-width: 48rem)` (768 px: navbar, in-page header) and `@media (min-width: 64rem)` (1024 px: multi-column pages, dialogs). In script use `useBreakpoints()`. Safe areas with `env(safe-area-inset-*)`.
- Content sits on cards (`--color-card`, hairline, `--radius-card`) over `--color-page`; cards never have shadows. Raised layers per theme (PLAN §8.2): shadow in light, lighter surface + 1 px border in dark (popovers may add a deep shadow); toasts inverted.
- Animate only `transform` and `opacity`, ≤ 200 ms, none under `prefers-reduced-motion: reduce`.
- System font stack only; content and inputs 17 px (`--type-body`), never below 16 px so iOS doesn't zoom.

## Accessibility (every component)

- Semantic elements: `<button type="button">` for actions, `<a>`/`RouterLink` for navigation, `<ul>`/`<li>` for lists, `<dialog>` or `role="dialog"` with focus trap for sheets.
- Every control has an accessible name; icon buttons need `label` ("Add Rice", "Increase quantity of Rice", "More actions for Dinner").
- Visible `:focus-visible` ring (`--color-focus`). Targets ≥ 44 px; shopping-mode rows ≥ 56 px.
- Keyboard: Enter adds in add inputs, Escape closes sheets/menus/dialogs, focus returns to the trigger; drag handles work with Space/arrows/Space, and rows with a menu also offer Move up/Move down (PLAN D10).
- State isn't colour-only (ticked = check icon + strike-through; disabled = attribute).
- Announcements: toasts via `ToastHost` (`role="status"`), shopping progress `aria-live="polite"`. Don't add ad-hoc live regions.

## Self-review checklist (Vue)

- [ ] `<script setup lang="ts">` → template → `<style scoped>`; macros in order; typed props/emits.
- [ ] Kebab-case attributes and events in templates; one attribute per line; stable keys; no `v-html`.
- [ ] No Dexie or `db` imports in views/components; data via `useLiveQuery` + repos; undo via snapshots.
- [ ] Stores hold only transient UI state.
- [ ] Built from shared components; no restyled raw controls; new basics only in the owning story.
- [ ] Tokens only; no hex/inline looks; reduced motion honoured; mobile-first, 768 and 1024 px breakpoints.
- [ ] Names on every control; focus visible and managed; keyboard alternative to drag; state not colour-only.
- [ ] Listeners, timers and wake locks cleaned up.

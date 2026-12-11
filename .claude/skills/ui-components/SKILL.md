---
name: ui-components
description: Use for any Listo UI work under src/components, src/views or src/styles: building or changing a component, view, sheet, layout or style, implementing a story with UI (library, lists, picker, shopping mode, share sheet, import page, settings), or reading the Listo design artifact once it exists. Covers the component layers (basics, feature components, views), the component catalogue, when to reuse vs extend vs create a component, the contract and tests a shared component needs, design tokens from PLAN §8, and how to read the design and what never to copy from it.
---

# UI components

Listo's UI is built from **shared components**. A view puts shared pieces together; it doesn't invent its own buttons, sheets, rows or menus. That keeps the look consistent in light and dark themes, keeps accessibility (names, focus, 44 px targets) in one place, and stops parallel stories from building three versions of the same control.

The code rules (SFC layout, tokens, accessibility checklist) are in `feature-development` → `reference/vue.md`. This skill adds the **catalogue**, the **steps** for reusing, extending or creating a component, and **how to read the design**.

| File | Read when |
|---|---|
| `reference/catalogue.md` | **Always**, before writing markup. Every shared and feature component, its props and when to use it. |
| `reference/reading-the-design.md` | The story has a "Design refs" row, or you need the design ("Listo design" artifact: boards, how to open them, mapping to tokens). |

## 1. The layers

1. **Basics** (`src/components/*.vue`, PLAN §8.3): `AppButton`, `IconButton`, `AppIcon`, `TextField`, `AddItemInput`, `AppSheet`, `ConfirmDialog`, `RowMenu`, `DragList`, `QuantityStepper`, `SegmentedControl`, `CollapsibleRow`, `ToastHost`, `EmptyState`, `AppBanner`, `QrCode`, plus the shell (`AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar`, `PageHeader`). No data access, no stores (except `ToastHost` reading the toast store), no domain words in their API. Owned by LST-03/04/05/06 (and `QrCode` by LST-18).
2. **Feature components** (`src/components/<area>/`: `library/`, `lists/`, `shopping/`, `sharing/`, `import/`, `settings/`): rows, the picker, the share sheet, banners with wording. Built from basics; may use repos through `useLiveQuery`, stores and composables. Wording from `src/domain/copy.ts`.
3. **Views** (`src/views/`): one per route (PLAN §7.1). Compose feature components; minimal logic.

Each layer uses only the layers below it.

## 2. Reuse, extend or create

Before writing any markup:
1. **Find it** in `reference/catalogue.md`, then `src/components/`. Most "new" needs are an existing component with a prop (a destructive menu item is `RowMenu` with `danger: true`, not a new menu).
2. **Reuse it** as it is if it does the job.
3. **Extend it** if it's close: add a `variant`, `size`, slot or optional prop; keep default behaviour unchanged; add a test for the new case.
4. **Create it** only if nothing fits and the story asks for it or the pattern now appears **twice** ("twice means shared": move it into a component and update the first use). Choose the layer: does it know about sections and lists? → feature component. Is it generic? → basic, but see 5.
5. **Only the owning stories add basics** (LST-03/04/05/06). In any other story, compose locally from existing basics and list "Promote X to a basic" as a follow-up. Two agents adding `AppBadge` side by side is a merge mess.

## 3. The contract of a shared component

Every basic, and every feature component used in more than one place:
- **Typed API:** `interface Props` with `variant`/`size` as string-literal unions and defaults by destructuring; named-tuple emits; slots for rich content (`default`, `icon`, `actions`) instead of HTML string props.
- **Accessible by construction:**
  - It forces a name: icon-only controls require a `label` prop (→ `aria-label`); fields require a visible `label`.
  - Right semantics: native `<button type="button">`, `role="radiogroup"` with arrow keys for `SegmentedControl`, `aria-expanded` for `CollapsibleRow` and `RowMenu`, a dialog with focus trap and focus return for `AppSheet`/`ConfirmDialog`.
  - Visible `:focus-visible` ring, ≥ 44 px targets (`--tap-min`), disabled via the `disabled` attribute, no motion under `prefers-reduced-motion`.
- **Tokens only** (PLAN §8.2): no hex, `rgb()` or named colours; no decorative inline styles; nothing from another origin; system fonts.
- **Works in both themes** and at 360, 800 and 1280 px wide: app bar + Menu below 768 px, navbar from 768 px, multi-column pages and centred dialogs from 1024 px (PLAN §8.1, D12).
- **Tested:** a component test per variant and state that matters (role, name, disabled, emitted events, keyboard).
- **Catalogued:** entry added or updated in `reference/catalogue.md` **in the same branch**.

## 4. Changing a shared component

- Grep every use first (`grep -rn "<AppSheet" src`).
- Keep old props working unless the story says otherwise; if a prop must change, update every use in the same branch.
- Run all component tests and E2E, then look at two or three views that use it with `run-app`, light and dark.

## 5. Working from the design

The design is the **"Listo design"** claude.ai artifact (`reference/reading-the-design.md`). Read PLAN §8.6 (adopted visual decisions) and §8.7 (where PLAN overrules the design) first.
- It's a reference for **look and layout**. The story is the spec; PLAN wins over both.
- Map every colour, radius and spacing to a token; every repeated block to a catalogue component.
- Never copy its fonts/CDN links, hex values, inline styles, demo scripts, sample data or `aria-*` as the spec.
- Compare your result with the board using `run-app` at the board's frame size.

## 6. Report

Add to the `feature-development` report:
- **Components:** reused; extended (what you added); created (with catalogue entry); local patterns to promote.
- **Design differences:** what differs from the design (or, before it exists, notable visual choices within PLAN §8) and why.

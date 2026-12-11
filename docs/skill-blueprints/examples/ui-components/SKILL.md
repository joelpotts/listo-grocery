---
name: ui-components
description: Use for any UI work in apps/web — building or changing a component, page, layout or style, implementing a story with a "Design refs" row (the M9 UI redesign, BP-42 to BP-53), or reading the "Balloons UI redesign" design artifact. Covers the reusable component layers (Ui* basics, game components, theme skins), the component catalogue, when to reuse vs extend vs create a component, the contract and tests a shared component needs, design tokens, and how to read the design boards and what never to copy from them.
---

# UI components

Balloons' UI is built from **reusable components**. A page puts shared pieces together. It doesn't invent its own buttons, cards or toggles. This keeps the look consistent across the three themes, keeps accessibility in one place, and keeps parallel stories from building three versions of the same control.

The code rules (layers, tokens, accessibility, checklist) are in `feature-development` → `reference/vue.md`. This skill adds the **catalogue**, the **steps** for reusing, extending or creating a component, and **how to read the design**.

| File | Read when |
|---|---|
| `reference/catalogue.md` | **Always**, before writing markup. Every shared and game component, with its props and when to use it. |
| `reference/reading-the-design.md` | The story has a "Design refs" row, or you need to look at the design. |

## 1. The three layers (summary)

1. **UI basics** (`src/components/ui/Ui*.vue`): button, icon button, card, choice group, switch, chip, toast, sheet. No game logic, no stores, no theme words.
2. **Game components** (`src/components/<area>/`): board, piece, clue, top bar, hint sheet, win sheet, calendar… Built from UI basics. Theme-neutral: words come from `useTheme().strings`.
3. **Theme parts** (`src/themes/<id>/`): piece skins, logo, illustrations, win effect. They are the only place "balloon", "bubble" and the like may appear.

A "Balloon" on screen is the core `PieceView` (states, focus, hint and mistake overlays, input) plus the Balloons theme's `BalloonSkin` (the body). Never make a core `Balloon` component.

## 2. Reuse, extend or create

Before writing any markup:
1. **Find it.** Search `reference/catalogue.md`, then `src/components/`. Many "new" needs are an existing component with a prop.
2. **Reuse it** if it does the job as it is.
3. **Extend it** if it's close: add a `variant`, a `size`, a slot or an optional prop. Keep the default behaviour unchanged, and add a test for the new case. Prefer this to a near-copy.
4. **Create it** only if nothing fits and either the story asks for it, or the pattern now appears **twice**. Then:
   - Choose the layer. Ask: does it know about the game? Does it need theme words?
   - In a story that runs in parallel with others, **don't add a `Ui*` basic**. Compose locally, and list "Promote X to a UI basic" as a follow-up. Only the story that owns the basics adds them (BP-42 for the first set).

## 3. The contract of a shared component

Every `Ui*` basic, and every game component used in more than one place:
- **Typed API:**
  - `interface Props` with `variant` and `size` as `as const` string unions, defaults by destructuring
  - named-tuple emits
  - slots for content (`default`, `icon`, `actions`…) rather than string props for rich content
- **Accessible by construction:**
  - It forces a name: an icon-only control needs a `label` prop.
  - It uses the right semantics: `<button type="button">`, `role="switch"`, `role="radiogroup"` with arrow-key movement, `<dialog>`.
  - It has visible focus, a disabled state that keeps the element focusable or uses the `disabled` attribute on purpose, and honours reduced motion.
- **Styled with tokens only:** `var(--color-*)`, `--border`, `--radius-*`, `--shadow-*`. No hex values, no decorative inline styles, nothing from another origin.
- **Tested:** a unit test for each variant and state that matters (rendered roles, names, disabled, keyboard), using `@vue/test-utils`. Visual checks go through `run-app`.
- **Listed:** an entry in `reference/catalogue.md` (name, layer, props, slots, events, when to use, the story that added it), updated **in the same PR**.
- **Shown in the gallery:** once BP-42 has built the dev-only gallery route, every `Ui*` basic appears there in every variant and state, so `run-app` can check them all from one page.

## 4. Changing a shared component

- Grep for every use first (`grep -rn "<UiButton" apps/web/src`). A change to a shared component changes every page.
- Keep the old props working unless the story says otherwise. If a prop must change, update every use in the same PR.
- Run the full web unit tests and E2E. Then look at two or three pages that use it with `run-app`, in two themes.

## 5. Working from the design

See `reference/reading-the-design.md`. In short:
- The design is a reference for **look and layout**. The story is the spec. Where they differ, the story wins.
- Map every colour, border, radius and shadow to a token. Map every repeated block to a catalogue component.
- Never copy the design's Google Fonts link, its hex values, its demo JavaScript, or its hard-coded theme words.
- Compare your result with the board: `run-app` at the board's frame size, side by side.

## 6. Report

In the feature-development report, add:
- **Components:** which shared components you reused, extended (what you added) or created (with the catalogue entry), and any follow-ups to promote local patterns.
- **Design differences:** the differences from the design you kept on purpose, and why (the story section, an accessibility rule, the theme seam).

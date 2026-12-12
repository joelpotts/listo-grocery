# LST-29 · One 720 px column below 1024 px

| Field | Value |
|---|---|
| Milestone | M6 Release |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | LST-03, LST-10, LST-12, LST-21 |
| Plan refs | PLAN §8.1 (Layout), D12, D16, §8.2 (Layout tokens) |
| Design refs | "Listo design" has no frame between 768 and 1023 px (see `ui-components` → `reference/reading-the-design.md`, "Frame sizes"); PLAN §8.1 and D16 decide this range. |

## Goal
Below 1024 px every page is one centred column of at most 720 px, as PLAN §8.1 says. The shell applies the cap once, so views don't each have to. Today at 800 px Lists and Settings fill the full 768 px content width, while Library is a centred 720 px column. After this story every page has the same column, and the bottom bar's button lines up with it.

## Spec

### `src/components/AppShell.vue`
- Below 1024 px, `.app-shell__page` is centred and its **content box** is at most `var(--content-max)` (720 px). It keeps its padding: `max(var(--gutter), env(safe-area-inset-*))` left and right, as now. Because of `box-sizing: border-box` (`src/styles/base.css`), write it as `max-width: calc(var(--content-max) + 2 * var(--gutter))`. When a safe-area inset is bigger than the gutter, the content gets narrower than 720 px. That's fine, because 720 px is a maximum.
- From 1024 px (`@media (min-width: 1024px)`, the wide breakpoint in `src/styles/breakpoints.ts`), `max-width: var(--page-max)` as now. The views keep laying out their own columns there (Lists grid, List build + library column, Library master-detail, Settings two columns up to `--settings-max`, Import side by side).
- `data-toast-anchor` stays on `.app-shell__page`. Toasts then centre over the 720 px column below 1024 px without any other change.
- `.app-shell__page` needs `width: 100%`, so that the column really fills the space up to the cap. Check that `flex` and `min-height` still work.

### `src/components/BottomBar.vue`
- The bar's background and top border still span the screen (fixed, `left: 0; right: 0` in `AppShell`).
- Its content (the slot: New list, Start shopping, + Section, + Subsection, Duplicate as new list, Finish & archive) lines up with the page column: centred, and at most 720 px wide inside the same left and right padding. Wrap the slot in an inner element with `width: 100%; max-width: var(--content-max); margin: 0 auto` and the existing `flex`/`gap` rules, or use equivalent CSS. At 800 px, a full-width button in the bar starts at x = 40 and is 720 px wide.

### Remove the per-view cap that the shell now provides
- `src/components/library/LibraryLayout.vue`: the narrow `.library-layout` has `max-width: var(--content-max); margin: 0 auto`. That is now redundant: remove those two declarations from `.library-layout`. Keep `.library-layout--wide` and `.library-layout__content` (the wide detail column's 720 px cap) unchanged.
- `src/views/ListBuildView.vue` `.list-build` keeps its `max-width: var(--content-max)`. It is the list column's cap **from 1024 px** (PLAN §8.1: list column ≤ 720). LST-14 is building the library column next to it, so don't touch this file.
- Shopping mode (LST-15) is always one 720 px column on its own. Its route hides navigation but still renders inside `.app-shell__page`, so the shell cap applies below 1024 px and the view's own cap applies from 1024 px.

### Unchanged
- `NavBar.vue` keeps its full width (`max-width: var(--page-max)`). Its logo sits at the screen gutter, not at the column edge, from 768 to 1023 px. This is how Library already looks today.
- `PageHeader.vue` needs no change. From 768 px it renders inside the page, so the shell cap applies to it. Below 768 px its title is teleported into the app bar.
- No new tokens: `--content-max`, `--page-max` and `--gutter` exist (PLAN §8.2).

### Existing code to build on
- `src/components/AppShell.vue` (LST-03): `.app-shell__page`, `#bottom-bar-slot`, and `--bottom-bar-height` measured with a `ResizeObserver`.
- `src/components/BottomBar.vue` (LST-03): teleports its slot into `#bottom-bar-slot` below 1024 px (`useBreakpoints().isWide`).
- `src/styles/breakpoints.ts`: `BREAKPOINT_NAVBAR_PX` (768), `BREAKPOINT_WIDE_PX` (1024). CSS media queries repeat these as literals; follow the existing `@media (min-width: 1024px)` in `AppShell.vue`.
- `tests/e2e/helpers/seed.ts`: `seedDatabase(page, data)`, which takes PLAN §5.1 records. `tests/e2e/fixtures.ts`: import `test`/`expect` from there (ESLint enforces this).
- `.claude/skills/run-app/look.mjs` with `--viewport 800x900` (the navbar range).

### Out of scope
- No new components or tokens. No change to the NavBar, the app bar, sheets or dialogs.
- Don't touch `src/views/ListBuildView.vue`, `src/views/ListShopView.vue` or `src/views/ArchiveView.vue` (LST-14, LST-15 and LST-26 own them).
- Don't change layouts from 1024 px.

## Acceptance criteria
- [ ] New `tests/e2e/layout.spec.ts`, title prefix "layout:". It runs on the Desktop Chrome project only: `test.skip(testInfo.project.name !== 'Desktop Chrome', 'viewports are set in the test')`. It seeds one active list "Shopping 9 Dec" with one item "Rice", and one section "Dinner", with `seedDatabase`. Then it checks:
  - At 800 × 900, on `/`, `/library`, `/settings`, `/import` and `/archive`, the page's `<h1>` bounding box starts at x = 40.
  - At 800 × 900, on `/`, `/library` and `/settings`, the first card's box is x = 40, width 720. `/import` and `/archive` are still placeholders with only a heading (LST-19 and LST-26 build them).
  - These two checks use user-facing locators (role, heading, list), not `.app-shell__page`.
  - At 800 × 900 on `/`, the bottom bar's **New list** button box is x = 40, width 720.
  - At 760 × 900 (app bar range) on `/settings`, the first card is x = 20, width 720.
  - At 360 × 640 on `/settings`, the first card is x = 16, width 328.
  - At 1280 × 820, the Lists screen's three-column grid is wider than 720 px (unchanged from 1024 px).
  - Allow ±1 px for rounding.
- [ ] At 800 × 900 a toast (Archive a list from its ⋮ menu on `/`: "List archived") is centred at x = 400 ± 1 — same spec.
- [ ] Every existing E2E spec still passes on all three projects. That includes LST-10's Library master-detail and LST-21's Settings two-column grid from 1024 px.
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, `--axe` clean, on `/`, `/library`, `/library/<section id>`, `/settings`, `/import`, `/archive` and a list's build page, using `--seed .claude/skills/run-app/fixtures/sample-backup.json`. No horizontal overflow at any of these sizes.
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass.

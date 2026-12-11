# LST-03 · App shell, router and navigation

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-02, LST-04 |
| Plan refs | PLAN §7.1, §8.1, §8.3 (shell rows, `PageHeader`), §8.4 (`useMediaQuery`, `useBreakpoints`, `useStandalone`), §8.5, §8.6 (#7, #10), §13.4 (Navigation), D12, D13 |
| Design refs | "Listo design" Components · Light and Components · Dark: Navigation: app bar, collapsible menu, navbar (App bar · top-level page, App bar · sub-page with actions, App bar · editable name, App bar · editing, Navbar (desktop, Lists current), Navbar (Library current)); Page header. Lists: Empty, Menu open, Menu openDark. Desktop: Lists (navbar), ListsDark. List build: Editing the name |

## Goal
Every route exists and is reachable, and every screen sits in the same frame: a 56 px app bar with a collapsible Menu on phones, a 64 px top navbar from 768 px, a bottom bar for the screen's primary action on phones, safe areas, and one `PageHeader` that later views use for back, title (inline-editable), meta line and actions. Later stories only replace placeholder views.

## Spec

### Routes (`src/router.ts`)
History mode (`createWebHistory()`), `scrollBehavior` → top of the page (or the saved position on Back). Every view is lazy-loaded (`() => import(...)`). Route meta: `{ area: 'lists' | 'library' | 'import' | 'settings' | null; hideNav?: true }`.

| Path | Name | View | `area` | `hideNav` |
|---|---|---|---|---|
| `/` | `lists` | `ListsView` | `lists` | — |
| `/lists/:id` | `list` | `ListBuildView` | `lists` | — |
| `/lists/:id/shop` | `shop` | `ListShopView` | `lists` | `true` |
| `/archive` | `archive` | `ArchiveView` | `lists` | — |
| `/library` | `library` | `LibraryView` (parent) | `library` | — |
| `/library/:sectionId` | `section` | `SectionView` (child of `library`) | `library` | — |
| `/import` | `import` | `ImportView` | `import` | — |
| `/settings` | `settings` | `SettingsView` | `settings` | — |
| `/:pathMatch(.*)*` | `not-found` | `NotFoundView` | `null` | — |

- `/library/:sectionId` is a **child route** of `/library` so LST-10 can show master-detail from 1024 px (PLAN §7.1). In this story the placeholder `LibraryView` renders its own placeholder content plus `<RouterView />`; below 1024 px, when the child route is active, `LibraryView` shows only the child.
- Placeholder views (`ListsView`, `ListBuildView`, `ListShopView`, `ArchiveView`, `LibraryView`, `SectionView`, `ImportView`, `SettingsView`) render a `PageHeader` with the title "Lists", "List", "Shopping", "Archive", "Library", "Section", "Import", "Settings" and nothing else, except: `ListBuildView` passes `backTo="/"` and `backLabel` = `copy.navLists`; `ListShopView` passes `inPage`; `SectionView` passes `backTo="/library"`, `backLabel` = `copy.navLibrary` and `:level="isWide ? 2 : 1"` (`useBreakpoints`). Each later story replaces only its own view file (hot-file rule for `router.ts`). `ListsView` replaces LST-01's placeholder of the same name.
- **Headings in the library placeholder:** from 1024 px `LibraryView` renders its `PageHeader` ("Library", the page's `<h1>`) and `<RouterView />` beside it, and the child `SectionView` header is an `<h2>` (`level: 2`); below 1024 px, when the child route is active, `LibraryView` renders only `<RouterView />`, so the section's header is the page's only `<h1>`.
- `document.title` stays "Listo" on every route (set once in `index.html`; no per-route titles).
- `NotFoundView` is final: `MissingState` with `copy.pageNotFound` ("This page doesn't exist.") and the button `copy.goToLists` ("Go to lists") → `/`.

### `MissingState.vue`
Props `message: string`, `actionLabel: string`, `to: RouteLocationRaw`. Renders no `PageHeader`: the `message` is the page's `<h1>` (`--type-page-title-compact`, centred in the free space, `--color-text`), followed by one `AppButton` (`variant="primary"`, `:to`, label `actionLabel`). Because no `PageHeader` is mounted, the app bar shows the logo, no title and the Menu button. Used by NotFound here, and later for "This list no longer exists." [Go to lists] and "This section no longer exists." [Go to library] (PLAN §7.1, D13; strings already in `copy.ts` from LST-07).

### Composables
`useMediaQuery(query)` comes from LST-04 (`src/composables/useMediaQuery.ts`). This story adds:
```ts
// src/composables/useBreakpoints.ts (built on useMediaQuery)
export function useBreakpoints(): { isNavbar: Readonly<Ref<boolean>>; isWide: Readonly<Ref<boolean>> };
// isNavbar = (min-width: 768px), isWide = (min-width: 1024px), from src/styles/breakpoints.ts
// src/composables/useStandalone.ts
export function useStandalone(): Readonly<Ref<boolean>>;
// matchMedia('(display-mode: standalone)') || (navigator as { standalone?: boolean }).standalone === true
```

### `AppShell.vue` (used once in `App.vue`)
- Structure: `AppBar` (below 768 px, and not on `hideNav` routes) or `NavBar` (from 768 px, not on `hideNav` routes), then `<main id="main">` with `<RouterView />`, then the bottom-bar target. Content width: `<main>` centres its page content at `--page-max` (1200 px) in an inner wrapper with the attribute `data-toast-anchor` (LST-05 centres toasts over it from 1024 px); views decide their own columns (one column of `--content-max` 720 px unless the view says otherwise).
- Teleport targets owned by the shell: `#app-bar-title` and `#app-bar-actions` (inside `AppBar`) and `#bottom-bar-slot` (fixed at the bottom, below 1024 px).
- **`hideNav` (shopping mode):** no app bar, no Menu button and no navbar at any width. The page's `PageHeader` uses `inPage` and carries Back itself (LST-15).
- Layers use the LST-02 tokens: app bar, navbar and bottom bar `z-index: var(--z-bar)`; `NavMenu` panel and scrim `var(--z-menu-panel)`. Sheets, row menus and toasts (LST-04, LST-05) sit above with their own tokens.
- Safe areas (PLAN §8.1): app bar and navbar pad `env(safe-area-inset-top)`, left and right insets; the bottom bar pads `env(safe-area-inset-bottom)`.
- Page background `--color-page`; bars use `--color-card` with a `--border-width` `--color-border` hairline (app bar/navbar bottom edge, bottom bar top edge).

### `stores/pageHeader.ts` (internal to this story; views never use it)
A Pinia store that tells `AppBar` what the page's header wants in the bar:
```ts
interface AppBarBack { to?: RouteLocationRaw; onBack?: () => void } // exactly one is set
// state: entries: { id: symbol; back: AppBarBack | null }[]
// register(id, back), update(id, back), unregister(id); the last registered entry is the active one
```
`PageHeader` registers on mount (unless `inPage`), updates when `backTo`/`showBack` change and unregisters on unmount. `AppBar` shows Back when the active entry has `back`, else the logo. With no entry (e.g. `MissingState`), the logo shows.

### `AppBar.vue` (below 768 px)
- 56 px (`--app-bar-height`) plus the top safe area. Left: the **logo** (`AppLogo`, wrapped in a link to `/` with accessible name "Listo"), or **Back** when the store's active entry has `back`: an `IconButton` (`icon="back"`, `label` = `copy.back` "Back") that calls `router.push(back.to)` or `back.onBack()`. Middle: `#app-bar-title` (the page title in `--type-app-bar`, one line, ellipsis, teleported by `PageHeader`). Right: `#app-bar-actions`, then the **Menu** button.
- Menu button: `IconButton` with `icon="menu"` and `label` = `copy.menu` ("Menu") when closed, `icon="close"` and `copy.closeMenu` ("Close menu") when open (PLAN §13.4); `expanded` bound (renders `aria-expanded`) and `aria-controls` pointing at the panel.

### `NavMenu.vue` (the collapsible panel, below 768 px)
- Expands down from the app bar (height/opacity transition `--duration` 150 ms; none under reduced motion), `--color-card` background, `--shadow-raised` in light and `--border-raised` in dark (PLAN §8.2), over a `--color-scrim` scrim that covers the page below.
- Four items, in order: **Lists** (`/`), **Library** (`/library`), **Import** (`/import`), **Settings** (`/settings`), each a `RouterLink` at least 44 px tall with its icon (`lists`, `library`, `import`, `settings`) and label. The item whose area equals the route's `meta.area` is marked: `aria-current="page"`, `--color-accent-subtle` background, `--color-accent-text` text.
- **Layer:** registers on LST-04's layer stack with `useLayer({ open, panel, onEscape: close, trapFocus: false, lockScroll: true })` (PLAN §7.1: no focus trap), so Escape closes it only when it is the top layer and scroll lock is shared with sheets.
- Behaviour (PLAN §7.1): on open, focus moves to the first item. Tapping an item navigates and closes. The Close (×) button, a tap on the scrim, and Escape close it; Escape (and ×) return focus to the Menu button. A route change by any means closes it.
- Inside a `<nav>` element.

### `NavBar.vue` (from 768 px)
- 64 px (`--navbar-height`) plus the top safe area, `--color-card`, hairline bottom border. Content row max `--page-max`, centred, with `--gutter` padding.
- Left: `AppLogo` + the word "Listo" (`--type-app-bar`), together one link to `/` named "Listo". Then the four area links (same labels and order as `NavMenu`), each ≥ 44 px tall. The current area: `aria-current="page"`, `--color-accent-subtle` background (it stays tinted in dark too, per Desktop: ListsDark), `--color-accent-text` text.
- Inside a `<nav>`. Not rendered when `hideNav`.

### `BottomBar.vue`
- Slot for the screen's primary action(s). Below 1024 px it teleports into `#bottom-bar-slot`: full width, `--color-card`, top hairline, `--space-12` / `--gutter` padding plus the bottom safe area. From 1024 px it renders nothing: views put the same action in their `PageHeader` actions instead (PLAN §7.1).
- **`--bottom-bar-height`:** `AppShell` watches `#bottom-bar-slot` with a `ResizeObserver` and sets `--bottom-bar-height` on `<html>` to the slot's border-box height in px (`0px` when it is empty or hidden). `<main>` has `padding-bottom: var(--bottom-bar-height, 0px)` so content scrolls clear of the bar; toasts (LST-05) sit above it using the same property.

### `PageHeader.vue` (the canonical API; every view uses exactly this)
```ts
interface Props {
  title: string;
  meta?: string;                    // meta line under the title ("6 items · 1 in cart")
  backTo?: RouteLocationRaw;        // Back as a link
  backLabel?: string;               // visible back text from 768 px ("Lists", "Library", "Edit list"); accessible name "Back" when absent
  showBack?: boolean;               // Back without a route: emits 'back' (import preview)
  editable?: boolean;               // pencil + inline field
  editLabel?: string;               // accessible name of the pencil and the field ("List name"); required when editable
  editError?: string;               // shown under the field (aria-invalid, aria-describedby)
  level?: 1 | 2;                    // heading level, default 1 (2 for the master-detail detail column)
  inPage?: boolean;                 // render in the page even below 768 px, title --type-page-title-compact (26/32)
}
// v-model:editing (boolean, default false) opens/closes edit mode
// emits: rename(name: string) — trimmed, non-empty; the parent saves, then sets editing=false on success,
//                              or sets editError and leaves editing=true on a Result error
//        back() — only with showBack
// slots: actions (right side of the title row), aside (top-right content, e.g. the shopping progress)
```
- **Below 768 px (and not `inPage`):** the title (or the edit field) teleports into `#app-bar-title` and the `actions` slot into `#app-bar-actions` (`<Teleport defer>`, disabled from 768 px); Back comes from the store (above). The heading in the app bar is the `<h{level}>`. The `meta` line and `aside` slot render at the top of the page content (`meta` in `--type-secondary`, `--color-text-muted`).
- **From 768 px, or with `inPage`:** renders in the page above the content: the back link when `backTo` (an `AppButton` `variant="ghost"` with `to`, `back` icon and `backLabel` as text; without `backLabel` the text is visually hidden "Back") or a Back button when `showBack` (same look, emits `back`); the title as `<h{level}>` in `--type-page-title` with `--tracking-page-title` (`inPage` below 768 px: `--type-page-title-compact`); the `meta` line; the `actions` slot right-aligned on the title row; `aside` at the top right. With `inPage` the visible `backLabel` shows below 768 px too.
- **Inline editing** (PLAN §7.5.1, §8.6 #7; Components: App bar · editable name / editing): with `editable`, the title text is followed by a pencil `IconButton` (`icon="edit"`, `label` = `editLabel`). The title text itself is **not** inside the button: it is plain text with a click handler (tapping it also enters edit mode); the pencil is the keyboard path. Setting `editing` to true (pencil, title tap, or the parent: the Rename menu item, or `history.state.editName` on arrival) replaces the title with a text input (`maxlength="80"`, accessible name `editLabel`, text selected, focused) and a **Done** `AppButton` (`copy.done`, LST-04). No character counter (the `maxlength` stops typing). In the app bar the field takes the title's place.
  - Enter or Done: trimmed value non-empty → emit `rename(value)` (the parent closes edit mode); empty → show `copy.enterName` ("Enter a name.") under the field, stay in edit mode, keep the old title.
  - `editError` (from the parent) shows under the field like the empty-name message: the input gets `aria-invalid="true"` and `aria-describedby` pointing at the message.
  - Escape: set `editing` to false, nothing emitted, old title kept.
  - Blur (focus leaves both the field and Done): non-empty and changed → emit `rename`; empty → revert silently and set `editing` to false.
  - Focus returns to the pencil only after Enter, Done or Escape closes edit mode (not after blur: focus already went where the user put it).
- Adds the strings `menu` ("Menu"), `closeMenu` ("Close menu"), `navLists` ("Lists"), `navLibrary` ("Library"), `navImport` ("Import"), `navSettings` ("Settings") to the Common group of `copy.ts`. `done` and `back` already exist (LST-04).

### `App.vue`
`<AppShell />` only (LST-05 adds `<ToastHost />` next to it).

### Updating LST-01's tests
- `tests/unit/components/App.test.ts`: mounts `App.vue` with Pinia and a memory-history router built from the new routes at `/`, with `matchMedia` mocked to 390 px, and finds the heading "Lists".
- `tests/e2e/smoke.spec.ts`: on every project, `/` shows the heading "Lists", the document title is still "Listo", and no console error is logged.

### Existing code to build on
- LST-01: `src/router.ts` with one route, `src/views/ListsView.vue` placeholder, `main.ts`, `App.vue`, `App.test.ts`, `smoke.spec.ts`, Playwright projects "Pixel 7", "iPhone 14", "Desktop Chrome".
- LST-02: tokens (`--app-bar-height`, `--navbar-height`, `--page-max`, `--content-max`, `--gutter`, colours, `--shadow-raised`, `--border-raised`, `--duration`, `--border-width`, `--z-bar`, `--z-menu-panel`, `--type-page-title-compact`), `base.css`, `src/styles/breakpoints.ts`, `AppIcon` (`menu`, `close`, `back`, `edit`, `lists`, `library`, `import`, `settings`), `AppLogo`.
- LST-04: `AppButton` (with `to`), `IconButton` (with `expanded`), `useLayer`, `useMediaQuery`, Common copy `done`, `back`, `cancel`, `close`.
- LST-07: `copy.ts` (`pageNotFound`, `goToLists`, `goToLibrary`, `listMissing`, `sectionMissing`, `enterName`).

### As built in LST-01 (read before starting)
- Installed versions are recent majors: Vue 3.5, **Vue Router 5**, **Pinia 4**, **Vite 8**, **TypeScript 6**, **ESLint 10**, **Vitest 5**, Playwright 1.66, happy-dom 21. Exact versions are pinned in `package.json`; check that package's current docs, not older ones.
- `src/router.ts` exports `routes` (array of `RouteRecordRaw`) and `router` (`createWebHistory()`); `App.test.ts` builds its own router from `routes` with `createMemoryHistory()` and waits one tick after `router.isReady()` for the lazy view.
- `tsconfig.json` maps `"@/*": ["./src/*"]` (TypeScript 6 needs the `./`). `vitest.config.ts` imports `./vite.config.ts` with the extension and uses the `verbose` reporter so the `unit` / `dom` project names show.

### As built in LST-04 (read before starting)
- The basics exist in `src/components/` with the props in `.claude/skills/ui-components/reference/catalogue.md` (now marked "exists"). Notable: `AppButton` defaults to `variant: 'secondary'` (pass `primary` for the main action) and has `neutral`, `pressed` and `to`; `IconButton` has `expanded`, `pressed`, `circle`; `ConfirmDialog` has `confirmDisabled` and a default slot.
- Overlays use `useLayer({ open, panel, onEscape, trapFocus?, lockScroll?, restoreFocus? })` from `src/composables/useLayer.ts` (one Escape handler for the stack, counted scroll lock, focus restore). With `trapFocus` it focuses the first `[autofocus]` element in the panel, else the first tabbable one. `useMediaQuery(query)` is in `src/composables/useMediaQuery.ts`.
- `CollapsibleRow` has no `label` prop: its toggle's accessible name is the visible `summary` text (WCAG 2.5.3), so put the name first in `summary`.
- Component tests that mock `matchMedia` can reuse `tests/unit/components/mockMatchMedia.ts`.

### Out of scope
- Real view content (LST-10 onwards), the library master-detail layout (LST-10), toasts (LST-05), the PWA (LST-22).
- Changes to LST-04's kit components; if one is missing something, note it in the report instead of building a one-off.
- No "skip to content" link (not in PLAN). No per-route `document.title`.

## Acceptance criteria
- [ ] Every route in the table resolves to its view with the right `area` and `hideNav`; an unknown path shows the `<h1>` "This page doesn't exist." and a "Go to lists" link that leads to `/` — `tests/unit/router.test.ts` and `tests/e2e/nav.spec.ts`
- [ ] `useBreakpoints` at 767/768 and 1023/1024 px widths gives the right `isNavbar`/`isWide`; `useStandalone` is true for each of the two signals and false otherwise — `tests/unit/composables/useBreakpoints.test.ts`, `useStandalone.test.ts`
- [ ] Phone (Pixel 7): the app bar shows the logo link "Listo", the heading "Lists" and a button named "Menu" with `aria-expanded="false"`; opening it names the button "Close menu", sets `aria-expanded="true"`, moves focus to "Lists", and marks Lists with `aria-current="page"`; choosing Library navigates and closes; on Library, Escape after opening returns focus to "Menu"; a tap on the scrim closes — `tests/e2e/nav.spec.ts` (unnumbered journey "nav")
- [ ] Phone (Pixel 7): on `/lists/x` the app bar shows a button named "Back" instead of the logo, and it leads to `/`; on `/nope` the app bar shows the logo and no title — `tests/e2e/nav.spec.ts`
- [ ] Desktop Chrome (1280 px): no Menu button; the navbar has links Lists, Library, Import, Settings with the current one `aria-current="page"`; `/library/x` has exactly one `<h1>` ("Library") and an `<h2>` "Section" — `tests/e2e/nav.spec.ts`
- [ ] `/lists/x/shop` shows no app bar, no Menu button and no navbar on "Pixel 7" and "Desktop Chrome", and its heading "Shopping" is in `<main>` — `tests/e2e/nav.spec.ts`
- [ ] `PageHeader` (mocked `matchMedia`): below 768 px the title and `actions` render inside `#app-bar-title` / `#app-bar-actions` and the store's active entry has `back` when `backTo` or `showBack` is set (and none with `inPage`); from 768 px the title is an in-page heading with the back link text `backLabel`; `level: 2` renders `<h2>`; `showBack` emits `back` on click; unmounting removes the store entry — `tests/unit/components/PageHeader.test.ts`
- [ ] `PageHeader` editing: the title text is not inside the pencil button; the pencil and the title text each set `editing` to true; the field has the text selected and `maxlength="80"`; Enter with "Party" emits `rename('Party')`; Enter with "   " shows "Enter a name." and emits nothing; `editError` "That name is taken." sets `aria-invalid="true"` and `aria-describedby` on the field; Escape emits nothing, sets `editing` false and focuses the pencil; blur with an empty value reverts and does not move focus to the pencil; mounting with `editing` true opens edit mode — `tests/unit/components/PageHeader.test.ts`
- [ ] `AppShell` sets `--bottom-bar-height` on `<html>` from the `ResizeObserver` entry of `#bottom-bar-slot` (mocked observer: 72 → `72px`, empty → `0px`); `BottomBar` renders its slot into `#bottom-bar-slot` below 1024 px and nothing from 1024 px — `tests/unit/components/AppShell.test.ts`, `BottomBar.test.ts`
- [ ] `NavMenu` is registered as a layer: with an `AppSheet` opened on top (test harness), Escape closes only the sheet; a second Escape closes the menu — `tests/unit/components/NavMenu.test.ts`
- [ ] LST-01's tests are updated: `App.test.ts` finds the heading "Lists"; `smoke.spec.ts` checks the heading "Lists" and the title "Listo" — `npm run test`, `npm run test:e2e`
- [ ] Layout with `run-app` at 360x640, 800x900 and 1280x820, light and `--dark`, on `/`, `/lists/x`, `/lists/x/shop`, `/library/x` and `/nope`, plus `--click "button=Menu"` at 360x640 and `--reduced-motion`: bars, menu panel and navbar match the design frames listed above; page content isn't hidden behind the bars; `--axe` reports no serious or critical issues — manual check, screenshots described in the report
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

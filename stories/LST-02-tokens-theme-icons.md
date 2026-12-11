# LST-02 · Design tokens, base CSS, theme and icons

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-01, LST-07 |
| Plan refs | PLAN §8.1, §8.2, §8.5, §8.6 (#1, #8, #9), §12.3, §14.3, §4.1 (icons), P13, D9, D12 |
| Design refs | "Listo design" Foundations: Colours, Type scale, Spacing, radii and layout, Elevation (decision 8), Focus ring, Icon set, App icon (decision 1); Components · Light and Components · Dark: Toast (inverted colours), Button (danger) |

## Goal
The visual foundation every component uses: all design tokens for light and dark, base CSS, a theme that applies before first paint and can be changed at runtime, the bundled icon set and the Listo mark. No component ever needs a raw colour, size or font after this story.

## Spec

### `src/styles/tokens.css`
Custom properties on `:root` (light) with a dark set, grouped with comment headings in this order: Colour, Type, Spacing, Radii, Layout, Sizes, Layers, Elevation, Motion. A later story may add a token at the end of its group; it then updates the expected list in `tests/unit/styles/tokens.test.ts` and notes it in its report.

**Colour:** every row of PLAN §8.2's table with its light and dark value, named exactly as there (`--color-page`, `--color-card`, `--color-bg`, `--color-surface`, `--color-surface-2`, `--color-sheet`, `--color-border`, `--color-control`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-on-accent`, `--color-accent-text`, `--color-accent-subtle`, `--color-danger`, `--color-danger-fill`, `--color-danger-subtle`, `--color-focus`, `--color-toast-bg`, `--color-scrim`, `--color-disabled-bg`, `--color-disabled-text`). Plus these, read from the Foundations and Components boards (PLAN §8.2 says to):

| Token | Light | Dark |
|---|---|---|
| `--color-toast-text` | `#F0F2EF` | `#141714` |
| `--color-toast-action` | `#7DDFA0` | `#0D6A30` |
| `--color-toast-outline` | `transparent` | `#C9CEC8` |
| `--color-on-danger` | `#FFFFFF` | `#200605` |
| `--color-qr-dark` | `#000000` | `#000000` |
| `--color-qr-light` | `#FFFFFF` | `#FFFFFF` |
| `--color-brand` | `#12813C` | `#12813C` (app mark, not themed) |
| `--color-on-brand` | `#FFFFFF` | `#FFFFFF` |

**Type** (system font stack `--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; each `--type-*` is a `font` shorthand usable as `font: var(--type-body)`):

| Token | Value |
|---|---|
| `--type-page-title` | `800 30px/38px var(--font-sans)` |
| `--type-page-title-compact` | `800 26px/32px var(--font-sans)` (import previews and shopping mode on phones) |
| `--tracking-page-title` | `-0.015em` |
| `--type-app-bar` | `700 18px/24px var(--font-sans)` |
| `--type-card-title` | `700 17px/22px var(--font-sans)` (card titles only) |
| `--type-shop-item` | `600 20px/26px var(--font-sans)` |
| `--type-sheet-title` | `700 19px/25px var(--font-sans)` (sheet and dialog titles) |
| `--type-body` | `400 17px/22px var(--font-sans)` |
| `--type-button` | `600 16px/20px var(--font-sans)` |
| `--type-secondary` | `400 15px/20px var(--font-sans)` |
| `--type-small` | `400 14px/19px var(--font-sans)` |
| `--type-group-heading` | `700 14px/18px var(--font-sans)` |

There is no `--type-tab` (PLAN §8.7).

**Spacing:** `--space-4` … `--space-48` as PLAN §8.2, plus `--gutter: 16px`.
**Radii:** `--radius-sm` 6px, `--radius-control` 8px, `--radius-lg` 10px, `--radius-card` 12px, `--radius-sheet` 16px, `--radius-full` 999px.
**Layout:** exactly the PLAN §8.2 list (`--tap-min` 44px, `--row-min` 52px, `--row-shop` 60px, `--app-bar-height` 56px, `--navbar-height` 64px, `--page-max` 1200px, `--content-max` 720px, `--library-column` 400px, `--master-width` 360px, `--settings-max` 960px, `--dialog-width` 480px, `--stepper-width` 112px), plus `--confirm-width` 340px.
**Sizes:** `--border-width` 1px, `--field-height` 48px, `--button-height` 44px, `--button-height-lg` 52px, `--segment-height` 40px, `--stepper-circle` 32px, `--checkbox-shop` 30px, `--icon-size` 22px (icon inside icon buttons).
**Layers** (z-index, plain numbers): `--z-bar` 10 (app bar, bottom bar, navbar), `--z-menu-panel` 20, `--z-sheet` 30 (sheets, dialogs and their scrim), `--z-popover` 40 (row menus), `--z-toast` 50.
**Elevation** (from the Foundations board):

| Token | Light | Dark |
|---|---|---|
| `--shadow-sheet` | `0 -6px 24px rgba(16, 24, 16, 0.10)` | `none` |
| `--shadow-raised` (menu panel, dialogs) | `0 10px 30px rgba(16, 24, 16, 0.16), 0 0 0 1px rgba(16, 24, 16, 0.06)` | `0 0 0 1px var(--color-border)` |
| `--shadow-popover` | same as `--shadow-raised` | `0 0 0 1px #3A413A, 0 12px 30px rgba(0, 0, 0, 0.5)` |
| `--shadow-toast` | `0 6px 20px rgba(16, 24, 16, 0.22)` | `none` |
| `--border-raised` | `none` | `1px solid var(--color-border)` |

Content cards never use a shadow (PLAN §8.2).
**Motion:** `--duration: 150ms`, `--duration-tick-fill: 80ms`, `--duration-tick-collapse: 120ms`, `--duration-highlight: 1000ms` (item tint after adding, PLAN §8.6); all `0ms` under `@media (prefers-reduced-motion: reduce)`.

**Theme selectors** (PLAN §8.2, P13):
- Light values on `:root`. Dark values in `:root[data-theme="dark"]` and in `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } }`, so "system" (no attribute) follows the OS live.
- `color-scheme: light` / `dark` set in the same selectors.

### `src/styles/breakpoints.ts`
```ts
export const BREAKPOINT_NAVBAR_PX = 768;  // top navbar from here (D12)
export const BREAKPOINT_WIDE_PX = 1024;   // multi-column pages, dialogs
```
CSS can't use custom properties in media queries: components write `@media (min-width: 768px)` / `(min-width: 1024px)` and cite this file in a comment. `useBreakpoints` (LST-03) imports these constants.

### `src/styles/base.css`
Imported once in `main.ts` after `tokens.css`:
- `*, *::before, *::after { box-sizing: border-box }`; `body { margin: 0; background: var(--color-page); color: var(--color-text); font: var(--type-body); -webkit-text-size-adjust: 100%; -webkit-tap-highlight-color: transparent }`.
- Form controls inherit the font; inputs, selects and textareas are at least 16 px (PLAN §8.1, iOS zoom).
- Focus (PLAN §8.2): `:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px }` (the offset is the 2 px gap) and no outline for `:focus:not(:focus-visible)`; text inputs, textareas and selects use `outline: none; border-color: var(--color-focus); box-shadow: inset 0 0 0 1px var(--color-focus)` (a 2 px focus border) instead.
- Reduced motion: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important } }`.
- A `.visually-hidden` utility class (for live regions and labels).
- No other global component styles.

### Theme (`public/theme-init.js`, `src/composables/useTheme.ts`, P13, PLAN §12.3)
- `public/theme-init.js`: plain script, no module, no other code: reads `localStorage.getItem('listo.theme')`; if it is `'light'` or `'dark'`, sets `document.documentElement.dataset.theme` to it; anything else (missing, `'system'`, unknown) sets nothing. Wrapped in `try { … } catch {}` (storage may be blocked).
- `index.html` loads it with `<script src="/theme-init.js"></script>` in `<head>`, **before** any stylesheet. No inline script (PLAN §14.3).
- `useTheme()` returns `{ theme: Readonly<Ref<Theme>>, setTheme(theme: Theme): Promise<void>, applyTheme(theme: Theme): void }`:
  - The shared `theme` ref starts **synchronously** from `localStorage['listo.theme']` (`'light'`/`'dark'`, anything else or blocked storage → `'system'`), so it matches what `theme-init.js` applied.
  - `initTheme(): Promise<void>` (exported from the same file) then reads `meta.theme` (`getMeta`, default `'system'` from `META_DEFAULTS`). `meta` is the source of truth: if it differs from the ref, the ref, `localStorage['listo.theme']` and `data-theme` are updated to match. If `getMeta` rejects (IndexedDB unavailable), the localStorage value stays and `console.warn` is logged in dev only; it never throws.
  - `setTheme`: writes `meta.theme` (`setMeta`), writes `localStorage['listo.theme']`, sets `data-theme` to `light`/`dark`, or removes the attribute for `system`. Immediately, no reload.
  - `applyTheme`: updates the ref, `localStorage['listo.theme']` (removed for `system`) and `data-theme` without writing `meta` (used by "Delete all data" in LST-21 after the tables are cleared). `setTheme` = `setMeta` then `applyTheme`.
  - One shared state for the whole app (module-level ref), so every caller sees the same value.
- `main.ts` calls `void initTheme()` once before mount and does **not** await it: the page already has the right theme from `theme-init.js`, and mounting isn't delayed by IndexedDB.
- The Settings radio group is LST-21; "Delete all data" resetting the theme is LST-21 (it calls `setTheme('system')`).

### Icons (`src/components/AppIcon.vue`, `src/components/icons.ts`)
- **Source:** Lucide. Get the SVG files from the `lucide-static` package of the latest version, downloaded with `npm pack lucide-static@<version>` into a temporary folder **outside the repo** (it is not added to `package.json`; PLAN §4.1 allows no new runtime dependency). Copy only the icons below. A throwaway script (also outside the repo, not committed) may convert the SVG files into the `ICONS` data; the result is checked by the tests below.
- **Licence:** copy the package's `LICENSE` file verbatim to `src/components/icons.LICENSE.txt` and put the Lucide version and licence name in a header comment of `icons.ts`. Lucide is **ISC** licensed (with parts from Feather under MIT); record the licence exactly as the file states it. PLAN §4.1 records ISC; if the downloaded `LICENSE` says otherwise, record what it says in the README "Decisions" line below.
- **No `v-html`** (PLAN §4.3): `icons.ts` stores each icon as data, not markup:
  ```ts
  export type IconElement = readonly [tag: 'path' | 'circle' | 'ellipse' | 'rect' | 'line' | 'polyline' | 'polygon', attrs: Readonly<Record<string, string>>];
  export const ICONS = { … } as const satisfies Record<string, readonly IconElement[]>;
  export type IconName = keyof typeof ICONS;
  ```
  `AppIcon.vue` renders `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">` and the elements with `h()` / `<component :is>`.
- `AppIcon` props: `name: IconName` (required), `size?: number` (px, default 24). Always `aria-hidden`; meaning comes from the button's label.
- **The set** (app name → Lucide icon). Keys are in alphabetical order in `ICONS` (hot-file rule):

| App name | Lucide | Used for |
|---|---|---|
| `add` | `plus` | add buttons, + Section |
| `archive` | `archive` | Archive |
| `back` | `arrow-left` | Back |
| `backup` | `database-backup` | Backup |
| `camera` | `camera` | Scan with camera |
| `check` | `check` | ticks, on-list mark |
| `chevron-down` | `chevron-down` | expanded rows |
| `chevron-right` | `chevron-right` | collapsed rows, links |
| `close` | `x` | Close, Close menu |
| `copy` | `copy` | Copy link, Duplicate |
| `delete` | `trash-2` | Delete |
| `drag-handle` | `grip-vertical` | drag handles |
| `edit` | `pencil` | Edit, inline name pencil |
| `error` | `circle-alert` | inline errors |
| `export` | `file-down` | Export backup, Save as file |
| `file` | `file` | Choose a file |
| `image` | `image` | Upload a QR image |
| `import` | `download` | Import area |
| `info` | `info` | banners |
| `install` | `monitor-down` | Install |
| `library` | `library` | Library area |
| `link` | `link` | Copy link |
| `lists` | `list-checks` | Lists area |
| `menu` | `menu` | Menu |
| `more` | `ellipsis-vertical` | ⋮ row menus |
| `move-down` | `arrow-down` | Move down |
| `move-to` | `folder-input` | Move to… |
| `move-up` | `arrow-up` | Move up |
| `paste` | `clipboard-paste` | Paste |
| `qr-code` | `qr-code` | QR |
| `remove` | `minus` | stepper − |
| `restore` | `archive-restore` | Restore |
| `search` | `search` | picker search |
| `section` | `folder` | section rows |
| `settings` | `settings` | Settings area |
| `share` | `share-2` | Share |
| `sort` | `arrow-down-a-z` | Sort A–Z |
| `source` | `corner-down-right` | ↳ source line |
| `start-shopping` | `shopping-cart` | Start shopping |
| `upload` | `upload` | uploads |

  If a Lucide name above is not in the downloaded version (Lucide renames icons now and then), use the icon the Lucide site lists as its new name and record the mapping in the `icons.ts` header comment.

### The Listo mark (`src/components/AppLogo.vue`)
- PLAN §8.6 #1: a white check (`#FFFFFF`) in a rounded square of the light accent `#12813C`, **the same in both themes** (a brand mark, not themed). Drawn as inline SVG elements (no `v-html`), `viewBox="0 0 24 24"`:
  - `<rect x="0" y="0" width="24" height="24" rx="6" fill="var(--color-brand)" />`
  - `<path d="M16.8 8.4 10.2 15 7.2 12" fill="none" stroke="var(--color-on-brand)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` (Lucide's `check` scaled to 60 % around the centre).
- Props: `size?: number` (default 28). `aria-hidden="true"`; the link around it carries the name (LST-03).
- LST-22 draws `public/icons/icon.svg` and the PNGs from the same geometry and colours (`#12813C`, `#FFFFFF`); it doesn't import this component.

### README
Append to `## Decisions`: `- LST-02: Icons are copied from Lucide <version> (<licence as stated in its LICENSE file>) into src/components/icons.ts; licence in src/components/icons.LICENSE.txt.`

### Existing code to build on
- LST-01: Vite/TS/ESLint/Vitest/Playwright setup, `index.html`, `main.ts`, `App.vue`.
- LST-07 (a real dependency: `useTheme` stores the theme in `meta`): `getMeta`, `setMeta`, `META_DEFAULTS` in `src/db/metaRepo.ts`; `Theme` in `src/domain/types.ts`; `resetDb` in `tests/unit/helpers/db.ts`; `fake-indexeddb/auto` in `tests/unit/setup.ts`.

### Out of scope
- The theme radio group in Settings and "Delete all data" (LST-21). `theme-color` `<meta>` tags and manifest colours (LST-22). App icon PNGs (LST-22).
- Shell, navigation and breakpoint composables (LST-03); every other component (LST-04 and later).

## Acceptance criteria
- [ ] `tokens.css` defines every token named in the Spec (Colour, Type, Spacing, Radii, Layout, Sizes, Layers, Elevation, Motion); every Colour and Elevation token has a dark value; the test holds the expected names as a list and fails on a missing or unexpected name — `tests/unit/styles/tokens.test.ts`
- [ ] Contrast from the parsed values, light and dark: `--color-text`, `--color-text-muted` and `--color-accent-text` on `--color-card` and on `--color-page` ≥ 4.5; `--color-on-accent` on `--color-accent` ≥ 4.5; `--color-danger` on `--color-card` ≥ 4.5; `--color-on-danger` on `--color-danger-fill` ≥ 4.5; `--color-toast-text` and `--color-toast-action` on `--color-toast-bg` ≥ 4.5; `--color-control` on `--color-bg` ≥ 3; `--color-focus` on `--color-page` ≥ 3 — `tests/unit/styles/contrast.test.ts` (WCAG 2.1 formula)
- [ ] `theme-init.js` alone: with `listo.theme` = `dark` → `data-theme="dark"` on `<html>`; `light` → `light`; `system`, missing and `purple` → no attribute. The spec sets `localStorage` with `page.addInitScript`, blocks the app bundle with `page.route('**/assets/*.js', (r) => r.abort())` so only `theme-init.js` runs, then reads the attribute after `load` — `tests/e2e/theme.spec.ts`
- [ ] `setTheme('dark')` writes `meta.theme`, `localStorage['listo.theme']` and `data-theme`; `setTheme('system')` removes the attribute; with `localStorage` `dark` the ref starts as `dark` before `initTheme` resolves; with `meta.theme = 'light'` and `localStorage` `dark`, after `await initTheme()` the ref, `localStorage` and `data-theme` are `light`; when `getMeta` rejects (mocked), `initTheme` resolves and the ref keeps the localStorage value — `tests/unit/composables/useTheme.test.ts` (happy-dom)
- [ ] `AppLogo` renders the rect and path above with `var(--color-brand)` / `var(--color-on-brand)`, `aria-hidden="true"` and the requested size — `tests/unit/components/AppLogo.test.ts`
- [ ] `AppIcon` renders an `svg` with `aria-hidden="true"`, the requested size, and the elements of the named icon; every name in the table exists in `ICONS`; keys are sorted — `tests/unit/components/AppIcon.test.ts`
- [ ] `grep -r "v-html" src` finds nothing; `src/components/icons.LICENSE.txt` exists and matches the package's `LICENSE` — manual check
- [ ] With a temporary page that renders a few icons, the mark and text in both themes, `run-app` screenshots at 390x844 with and without `--dark` show the page colour, text colour and focus ring from the tokens and `--reduced-motion` shows no transition — manual check, page removed before commit
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

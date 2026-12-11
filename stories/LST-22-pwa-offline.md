# LST-22 · PWA, manifest, icons and offline

| Field | Value |
|---|---|
| Milestone | M6 Release |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-03 |
| Plan refs | PLAN §11.1–§11.4, §11.6, §11.7, §8.6 #1, §9.3 (`newer_version`), §15.2 journeys 9 and 10, §15.3, §4.4 (`public/`), §14.3 (cache headers that LST-23 adds), D4, P1, P13 |
| Design refs | "Listo design" Foundations: App icon (decision 1), Icon set |

## Goal
Listo installs to the home screen and works fully offline after the first visit. A new version never reloads an open page (so nobody is interrupted mid-shopping); it takes over at the next launch.

## Spec

### Service worker (`pwa.config.ts`, `vite-plugin-pwa`, Workbox `generateSW`)
- The plugin options live in `pwa.config.ts` at the repo root (`export const pwaOptions: Partial<VitePWAOptions>`), imported by `vite.config.ts`, so tests can read them.
- `registerType: 'prompt'` with **no prompt UI**, `workbox.skipWaiting: false`, `workbox.clientsClaim: false` (P1): a new worker waits until every Listo window is closed. Never call `updateSW(true)` or reload the page.
- Precache everything the app needs (PLAN §11.1): `workbox.globPatterns: ['**/*.{js,css,html,svg,png,ico}']`. That covers `index.html`, the bundles, `theme-init.js`, `favicon.svg`, the icons and the `qr-scanner` worker file (a JS asset in `dist/assets`, LST-27). The plugin adds `manifest.webmanifest` to the precache itself, so it is not in the pattern. `workbox.navigateFallback: '/index.html'` so deep links (`/lists/…`, `/library/…`, `/import#…`) load offline; `workbox.navigateFallbackDenylist: [/^\/assets\//]`. No `runtimeCaching` entries.
- `injectRegister: null`; registration happens in `src/pwa.ts`. `devOptions.enabled: false`: no service worker in `npm run dev`.
- The manifest is the plugin's `manifest` option (table below); the plugin writes `dist/manifest.webmanifest` and the `<link rel="manifest">`. No manifest file is committed.
- Add `/// <reference types="vite-plugin-pwa/client" />` to `src/env.d.ts` so `virtual:pwa-register` typechecks.

### `src/pwa.ts`
```ts
export const UPDATE_CHECK_INTERVAL_MS = 3_600_000;
/** Registers the service worker and schedules update checks (PLAN §11.2). */
export function setupPwa(): void;
/** Asks the browser to check for a new service worker now (used after a newer_version payload, PLAN §9.7). */
export function checkForUpdate(): Promise<void>;
```
- `setupPwa()` is called once from `src/main.ts`, only when `import.meta.env.PROD`. It calls `registerSW({ immediate: true, onRegisteredSW(_url, registration) { … } })` from `virtual:pwa-register`, keeps the `registration` in module state, and passes no `onNeedRefresh`.
- **Update checks** (`registration.update()`): once when registered, and on `visibilitychange` to `visible` when at least `UPDATE_CHECK_INTERVAL_MS` passed since the last check (last check time kept in memory, read with `Date.now()`). `checkForUpdate()` ignores the interval and updates the last check time. Without a registration (dev, or not registered yet) it resolves and does nothing. A rejected `update()` (offline) is caught and ignored.

### Manifest (PLAN §11.3)

| Field | Value |
|---|---|
| `name` / `short_name` | "Listo" / "Listo" |
| `description` | "Shopping lists from your own library of sections. Works offline." |
| `id`, `start_url`, `scope` | "/", "/", "/" |
| `display` | "standalone" (no `orientation`) |
| `theme_color` | `#FFFFFF` (light `--color-card`, LST-02: the app bar colour) |
| `background_color` | `#F2F4F1` (light `--color-page`, LST-02: the splash matches the page behind the cards) |
| `icons` | `/icons/icon-192.png` (192x192, `image/png`, purpose `any`), `/icons/icon-512.png` (512x512, `any`), `/icons/icon-512-maskable.png` (512x512, `maskable`) |

### `index.html` head (PLAN §11.3)
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (keep it if LST-01/LST-03 added it).
- `apple-mobile-web-app-capable` = `yes`, `mobile-web-app-capable` = `yes`, `apple-mobile-web-app-status-bar-style` = `default`, `apple-mobile-web-app-title` = `Listo`.
- `<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">` and `<meta name="theme-color" content="#181B18" media="(prefers-color-scheme: dark)">` (light and dark `--color-card`, LST-02).
- `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` **replaces** LST-01's placeholder `<link rel="icon" href="data:,">` (exactly one `rel="icon"` link remains), plus `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`.
- `theme-init.js` stays the first script in `<head>` (P13, LST-02). No inline scripts.

### Icons (PLAN §8.6 #1, §11.3; decision: white check on `#12813C` in both themes)
Draw the mark from scratch as clean SVG (don't copy the board's markup). It is LST-02's `AppLogo` geometry (`viewBox="0 0 24 24"`, `rx="6"`, check `M16.8 8.4 10.2 15 7.2 12`, stroke 2.5) scaled by 512 / 24, so the app-bar logo and the installed icon match. Exact geometry, `viewBox="0 0 512 512"`:
- **Check:** `<polyline points="153.6,256 217.6,320 358.4,179.2" fill="none" stroke="#FFFFFF" stroke-width="53.33" stroke-linecap="round" stroke-linejoin="round"/>`.
- **Standard mark** (`public/icons/icon.svg`, `public/favicon.svg`, `scripts/icon-sources/icon.svg`): `<rect width="512" height="512" rx="128" fill="#12813C"/>` plus the check; the corners outside the rounded square are transparent.
- **Maskable mark** (`scripts/icon-sources/icon-maskable.svg`): `<rect width="512" height="512" fill="#12813C"/>` (full bleed) plus the same check. Every point of the stroke is within 155 units of the centre (farthest end point 128 units away plus half the stroke width), inside the 204.8 radius of the central 80 % safe circle.
- `scripts/generate-icons.mjs` renders the PNGs with Playwright Chromium (already a dev dependency): for each output, a page with viewport = the target size and the SVG as an `<img>` filling it, `page.screenshot({ omitBackground: true })`:

  | Output | Source | Size |
  |---|---|---|
  | `public/icons/icon-192.png` | `icon.svg` | 192 |
  | `public/icons/icon-512.png` | `icon.svg` | 512 |
  | `public/icons/icon-512-maskable.png` | `icon-maskable.svg` | 512 |
  | `public/apple-touch-icon.png` | `icon-maskable.svg` | 180 |

  Add the npm script `"icons": "node scripts/generate-icons.mjs"`. The generated PNGs are committed; the script is not part of `build`.

### E2E
Both specs run on the three Playwright projects. Playwright's WebKit (iPhone 14) has no service worker support: in WebKit, skip the tests that need a service worker with `test.skip(browserName === 'webkit', 'Playwright WebKit has no service worker support')`, and say so in the report (LST-25 puts the real-iPhone check, §15.3, in the README).
- `tests/e2e/pwa.spec.ts`, **journey 10** (D4):
  - Fetch `/manifest.webmanifest` and assert every field in the table above.
  - Fetch each icon URL: `content-type: image/png`, and its size decoded in the page with `createImageBitmap` (192x192, 512x512, 512x512, and 180x180 for `/apple-touch-icon.png`).
  - Service worker (skipped in WebKit): `goto('/')`, `await page.evaluate(() => navigator.serviceWorker.ready)`, `page.reload()`, then `navigator.serviceWorker.controller` is not null.
  - Precache (skipped in WebKit): fetch `/sw.js` and assert it contains the URLs `index.html`, `theme-init.js`, `favicon.svg`, `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`, `apple-touch-icon.png` and `manifest.webmanifest`.
  - Maskable safe zone (Desktop Chrome only): draw `/icons/icon-512-maskable.png` on a canvas in the page; every pixel with red, green and blue all > 200 lies within 204.8 px of (256, 256), and at least one such pixel exists.
- `tests/e2e/offline.spec.ts`, **journey 9 (app part)**, skipped in WebKit: `goto('/')`, `await page.evaluate(() => navigator.serviceWorker.ready)`, `page.reload()`, assert `navigator.serviceWorker.controller` is not null. For each of `/`, `/library`, `/settings` and the deep link `/lists/any-id`: read the `<h1>` text online, then `context.setOffline(true)`, reload, and assert the same `<h1>` text is shown; `context.setOffline(false)` before the next route. (The deep link shows LST-13's missing-list heading once it exists, the placeholder view's heading before that; the test compares online with offline, so it doesn't depend on which.) This story can't check saved data, because no screen that writes data is a dependency. **LST-24 adds the data part of journey 9** to this same spec file.

### Manual checks (record in the report; LST-25 copies them to the README)
- Chrome DevTools → Application → Manifest shows no installability errors (D4).
- After a second build is served, an open `/lists/:id/shop` page is **not** reloaded; closing all tabs and opening the app again runs the new version (P1). How to check: `npm run build && PORT=4222 npm run preview`, open a list in shopping mode, change a visible string, build again and restart the preview on the same port, wait more than a minute with the page open (no reload happens), then close every tab and open `/` again (the new string shows).

### Existing code to build on
- `index.html`, `src/main.ts`, `vite.config.ts`, `src/env.d.ts`, Playwright config with the `PORT` web server: LST-01. Router and every route (deep links): LST-03. `public/theme-init.js` and the colour tokens: LST-02. The `qr-scanner` worker arrives in LST-27; its asset is covered by the glob without changes here.

### Out of scope
- `vercel.json`, headers and the CSP (LST-23). The install banner, Install button and install help (LST-21). Calling `checkForUpdate()` after a `newer_version` payload is LST-19's job (it imports it from `src/pwa.ts`).
- Any update prompt or "new version available" UI (P1 says none).

## Acceptance criteria
- [ ] Journey 10: manifest fields and the four icons (types and sizes) on all three projects; controlling service worker after `ready` + reload, the precache list in `/sw.js`, on Pixel 7 and Desktop Chrome (skipped in WebKit); maskable safe zone on Desktop Chrome — `tests/e2e/pwa.spec.ts`
- [ ] Journey 9 (app part): after `ready` + reload, offline reloads of `/`, `/library`, `/settings` and `/lists/any-id` show the same `<h1>` as online — `tests/e2e/offline.spec.ts`, Pixel 7 and Desktop Chrome (skipped in WebKit)
- [ ] `pwaOptions` has `registerType: 'prompt'`, `injectRegister: null`, `devOptions.enabled: false`, `workbox.skipWaiting: false`, `workbox.clientsClaim: false`, `workbox.globPatterns` exactly `['**/*.{js,css,html,svg,png,ico}']`, `navigateFallback: '/index.html'`, no `runtimeCaching`, and `manifest` deep-equal to the table above — `tests/unit/pwa/pwaConfig.test.ts`
- [ ] `setupPwa()` calls `registration.update()` once on registration; a `visibilitychange` to `visible` 59 minutes later does not call it again; one 60 minutes later does; `checkForUpdate()` always calls it; a rejected `update()` doesn't throw; `checkForUpdate()` before registration resolves without calling anything — `tests/unit/pwa/pwa.test.ts` (fake timers, `virtual:pwa-register` mocked with `vi.mock`)
- [ ] `npm run icons` regenerates the four PNGs; the three SVG sources use exactly the geometry above — `tests/unit/pwa/icons.test.ts` (reads the SVG files and checks the `rect` and `polyline` attributes)
- [ ] `index.html` has the viewport, Apple and two `theme-color` meta tags with the values above, the two icon links, and no inline `<script>` — `tests/unit/pwa/indexHtml.test.ts` (reads the file)
- [ ] Manual: DevTools installability and the "no reload on update" check, described in the report
- [ ] `run-app`: `/` and `/library` with `--base http://localhost:4173 --offline` load with no problems, and the icons are looked at with the Read tool next to the Foundations App icon frame
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

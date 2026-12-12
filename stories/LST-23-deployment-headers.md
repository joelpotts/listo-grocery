# LST-23 · Deployment headers and CSP guard

| Field | Value |
|---|---|
| Milestone | M6 Release |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | LST-22 |
| Plan refs | PLAN §14.1–§14.3, §11.1, §15.2 journey 12 (CSP and console part), §18 (CSP risk), P13 |

## Goal
The repository deploys to Vercel as a static SPA with long-lived caching for hashed assets, no caching for the app entry points, and a strict Content-Security-Policy. The E2E suite serves the same headers and fails any test that triggers a CSP violation, a console error or a request to another origin.

## Spec

### `vercel.json` (PLAN §14.3, copied exactly)
- **Rewrites:** every path without a file extension → `/index.html`: `{ "source": "/((?!.*\\.).*)", "destination": "/index.html" }`.
- **Cache-Control:**
  - `/assets/(.*)` → `public, max-age=31536000, immutable`
  - `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`, `/index.html`, `/theme-init.js`, `/workbox-(.*).js` → `no-cache`
- **Security headers** on every response (`"source": "/(.*)"`):
  - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
  - `Referrer-Policy: no-referrer`
  - `X-Content-Type-Options: nosniff`
- Never add `'unsafe-inline'` or `'unsafe-eval'` to `script-src`. If a library needs an inline style the CSP blocks, change it through the CSSOM; a hash is the last resort and goes into the README "Decisions" (PLAN §14.3).

### Same headers on `vite preview`
- `vite.config.ts` reads `vercel.json` at config time (`JSON.parse(readFileSync('vercel.json'))`) and applies its headers to the preview server: a small plugin with `configurePreviewServer(server)` that adds middleware which, for each request, applies every `headers` entry whose `source` matches. Convert Vercel `source` patterns with `path-to-regexp`-compatible logic limited to the patterns used above: `/(.*)`, `/assets/(.*)`, `/workbox-(.*).js` and literal paths. Put the matching in `scripts/vercelHeaders.ts` (`headersFor(pathname: string, config: VercelConfig): Record<string, string>`) so it's unit-tested. One source of truth: never duplicate the header values in `vite.config.ts`.
- The dev server (`npm run dev`) does **not** get the CSP (Vite's dev client uses inline scripts); only `preview` does.

### E2E guard (`tests/e2e/helpers/guards.ts` and `tests/e2e/fixtures.ts`)
```ts
// tests/e2e/fixtures.ts
export const test: TestType<…>; // base.extend with an auto fixture `guards`
export { expect } from '@playwright/test';
```
- The auto fixture (`{ auto: true }`) runs for **every** test. Before the test it:
  - collects `console` messages of type `error` (and `warning` messages whose text contains "Content Security Policy"),
  - collects `pageerror` events,
  - injects an init script (`page.addInitScript`) that listens for `securitypolicyviolation` on `document` and pushes `{ violatedDirective, blockedURI }` to `window.__cspViolations`,
  - records every request whose origin differs from the preview server's origin (PLAN §14.1); `data:` and `blob:` URLs are allowed.
- After the test it reads `window.__cspViolations` from every open page and fails the test with a readable list if any collection is non-empty.
- **Every existing spec** in `tests/e2e/` switches its import from `@playwright/test` to `./fixtures` (or `../fixtures`). Add an ESLint `no-restricted-imports` rule for `tests/e2e/**/*.spec.ts` that forbids importing `test` from `@playwright/test`, so new specs can't skip the guard.
- A spec that deliberately triggers a console error (none planned) must opt out explicitly with `test.use({ allowConsoleErrors: true })`; add that option to the fixture, default `false`.

### Journey 12 (CSP and console part)
`tests/e2e/csp.spec.ts`:
- `GET /`, `/library` and `/assets/<any built js file>` from the preview server: the CSP, Permissions-Policy, Referrer-Policy and X-Content-Type-Options headers equal `vercel.json`; `/assets/…` has `public, max-age=31536000, immutable`; `/sw.js`, `/manifest.webmanifest`, `/index.html` and `/theme-init.js` have `no-cache`.
- Navigate through `/`, `/library`, `/import`, `/settings`, `/archive` and an unknown path: the guard fixture records nothing.
- **Guard self-test:** a test marked `test.fail()` opens `/` and runs `page.evaluate(() => { const s = document.createElement('style'); s.textContent = 'body{}'; document.head.append(s); })`. An inline `<style>` element is blocked by `style-src 'self'`, so the guard must fail the test; `test.fail()` turns that expected failure into a pass. (Setting styles through the CSSOM, `element.style.x = …`, is allowed and is what libraries such as SortableJS use.)

The axe part of journey 12 belongs to LST-24.

### Existing code to build on
- `vite.config.ts`, `playwright.config.ts` (web server on `PORT` running `vite preview`): LST-01. `public/theme-init.js`: LST-02. Service worker files (`sw.js`, `registerSW.js`, `workbox-*.js`, `manifest.webmanifest`): LST-22. All specs written so far (smoke, nav, PWA, offline and any screen journeys already merged).

### Out of scope
- Connecting the repository to Vercel or deploying (the owner does it, PLAN §14.2).
- The axe scans and the full journey list (LST-24).

### As built in LST-10, LST-12 and LST-20 (read before starting)
- Specs on `main` to switch to the fixture: `smoke`, `nav`, `theme`, `pwa`, `offline`, `library`, `lists` (`tests/e2e/*.spec.ts`). Helpers in `tests/e2e/helpers/` (`library.ts`, `lists.ts`, `seed.ts`) import `Page`/`Locator` types only; they don't need the fixture.
- `vite.config.ts` now also has `define: { __APP_VERSION__ }` (LST-20) and `VitePWA(pwaOptions)` (LST-22); add the preview-headers plugin next to them.

## Acceptance criteria
- [ ] `vercel.json` matches PLAN §14.3 exactly (rewrite, cache rules, four security headers) — `tests/unit/deploy/vercelJson.test.ts` compares it with the expected object
- [ ] `headersFor('/assets/index-abc.js', config)` returns the immutable cache header plus the four security headers; `headersFor('/workbox-1a2b.js', config)` and `headersFor('/sw.js', config)` return `no-cache`; `headersFor('/library', config)` returns only the security headers — `tests/unit/deploy/vercelHeaders.test.ts`
- [ ] Journey 12 (CSP part): preview responses carry the headers above, and browsing the main routes records no violation, console error or other-origin request on all three projects — `tests/e2e/csp.spec.ts`
- [ ] The guard catches an injected inline `<style>` element (`test.fail()` self-test passes) — `tests/e2e/csp.spec.ts`
- [ ] Every spec in `tests/e2e/` imports `test` from the fixtures file; ESLint fails on a spec importing `test` from `@playwright/test` (shown by `npm run lint` on a temporary file, described in the report)
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes on all three projects with the guard active

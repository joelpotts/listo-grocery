# LST-01 · Project scaffold

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | — |
| Plan refs | PLAN §4.1, §4.2, §4.3, §4.4, §15.2 (Playwright projects and `PORT`), P2, P18, §19 |

## Goal
An empty but complete Vue 3 + TypeScript project that every later story builds on: the toolchain, the exact npm scripts, the lint rules that protect the architecture, Vitest and Playwright both running, and a page that says "Listo". After this story `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` all pass on a fresh clone.

## Spec

### Runtime and package
- `.nvmrc` contains `24`. `package.json`: `"name": "listo"`, `"version": "1.0.0"` (Settings → About shows it later), `"private": true`, `"type": "module"`, `"engines": { "node": ">=24" }` (P2).
- `.npmrc` with `save-exact=true`: every dependency is pinned to an exact version (latest stable at the time of the story).
- **Runtime dependencies added here:** `vue`, `vue-router`, `pinia`. Nothing else: later stories add `dexie` (LST-07), `vuedraggable` (LST-06), `lz-string` and `zod` (LST-16), `qrcode` (LST-18), `qr-scanner` (LST-27), `vite-plugin-pwa` (LST-22).
- **Dev dependencies added here:** `vite`, `@vitejs/plugin-vue`, `typescript`, `vue-tsc`, `@vue/tsconfig`, `@types/node`, `eslint`, `@eslint/js`, `globals`, `eslint-plugin-vue`, `typescript-eslint`, `@vue/eslint-config-typescript`, `eslint-config-prettier`, `prettier`, `vitest`, `@vue/test-utils`, `happy-dom`, `@playwright/test`. These are the listed tools plus the packages those tools need to run (PLAN P23). No other packages (PLAN §4.1: anything else needs the owner's approval).

### npm scripts (exact names, PLAN §4.2)
| Script | Command |
|---|---|
| `dev` | `vite` |
| `build` | `vue-tsc --noEmit && vite build` |
| `preview` | `vite preview` (port from `PORT`, default 4173; see below) |
| `lint` | `eslint src tests && prettier --check .` |
| `format` | `prettier --write .` |
| `typecheck` | `vue-tsc --noEmit` |
| `test` | `vitest run` |
| `test:e2e` | `playwright test` |
| `setup:e2e` | `playwright install --with-deps chromium webkit` (one-time browser download; not run by `postinstall`, PLAN P23) |

`lighthouse` is added by LST-24; don't add a stub.

### Vite (`vite.config.ts`)
- `@vitejs/plugin-vue`; alias `@` → `src/`.
- `preview: { port: Number(process.env.PORT ?? 4173), strictPort: true }`.
- No other plugins yet (LST-22 adds the PWA plugin, LST-23 adds the preview headers).

### TypeScript
- **One** `tsconfig.json` (no project references, so plain `vue-tsc --noEmit` checks everything): `"extends": "@vue/tsconfig/tsconfig.dom.json"`, `compilerOptions`: `strict: true`, `noUncheckedIndexedAccess: true` (P18), `paths: { "@/*": ["src/*"] }`, `types: ["vite/client", "node"]`, `noEmit: true`; `include`: `["src/**/*.ts", "src/**/*.vue", "tests/**/*.ts", "vite.config.ts", "vitest.config.ts", "playwright.config.ts"]`. `src/env.d.ts` references `vite/client` and declares `*.vue` modules.
- So `src`, `tests/unit`, `tests/e2e` and the three config files are all type-checked by `npm run typecheck`.

### ESLint (`eslint.config.js`, flat config) and Prettier
- `@eslint/js` recommended, `eslint-plugin-vue` `flat/recommended` for Vue 3, `typescript-eslint` recommended (Vue files parsed with `@vue/eslint-config-typescript`), `globals.browser` for `src`, `globals.node` for config files and `tests/e2e`, `eslint-config-prettier` last.
- `vue/no-v-html`: **error** everywhere (PLAN §4.3).
- `vue/block-lang`: `<script>` must be `lang="ts"`; `vue/component-api-style`: `['script-setup']` (PLAN §4.1: every component uses `<script setup lang="ts">`).
- `no-restricted-imports` for files under `src/components/**` and `src/views/**`: forbid the paths `dexie` and `@/db/schema`, with the message `"Components and views use repositories in src/db, never Dexie or the schema (PLAN §4.3)."`
- `@typescript-eslint/no-explicit-any`: error.
- `.prettierrc`: `{ "singleQuote": true, "semi": true, "printWidth": 100, "trailingComma": "all" }`. `.prettierignore`: `dist`, `coverage`, `playwright-report`, `test-results`, `package-lock.json`, `PLAN.md`, `CLAUDE.md`, `Listo — Product & Technical Specification.md`, `stories`, `docs`, `.claude`.

### Vitest (`vitest.config.ts`)
- Reuses the Vite config (alias `@`).
- Latest Vitest (3.x or later): `test.projects` with two projects, each `extends: true` so the `@` alias applies: **`unit`** (`environment: 'node'`, `include: ['tests/unit/**/*.test.ts']`, `exclude` the next two globs) and **`dom`** (`environment: 'happy-dom'`, `include: ['tests/unit/components/**/*.test.ts', 'tests/unit/views/**/*.test.ts']`). The project names appear in `npm run test` output.
- `tests/unit/setup.ts` is listed as a setup file for both projects and is empty apart from a comment (LST-07 adds `fake-indexeddb/auto` there).

### Playwright (`playwright.config.ts`)
- `testDir: 'tests/e2e'`. Projects named exactly **"Pixel 7"** (`devices['Pixel 7']`), **"iPhone 14"** (`devices['iPhone 14']`, WebKit) and **"Desktop Chrome"** (`devices['Desktop Chrome']`).
- `webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:' + PORT, reuseExistingServer: false, timeout: 180_000 }` with `PORT = Number(process.env.PORT ?? 4173)`; `use.baseURL` = the same URL. Service workers allowed (the default).
- `retries: 0`, `reporter: 'list'`, `fullyParallel: true`.

### App files
- `index.html`: `<html lang="en">`, `<title>Listo</title>`, `<meta charset="utf-8">`, exactly `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (PLAN §11.3), and `<link rel="icon" href="data:,">` so browsers don't request a missing `/favicon.ico` (LST-22 replaces it with the real favicon). No inline scripts or styles (PLAN §14.3). LST-02 and LST-22 add the rest of the head.
- `src/main.ts`: creates the app with Pinia and the router, mounts on `#app`.
- `src/router.ts`: `createWebHistory()` with one route `/` → `src/views/ListsView.vue` (lazy import), a placeholder that renders `<h1>Listo</h1>`. LST-03 replaces the routes and that placeholder.
- `src/App.vue`: `<main><RouterView /></main>`.
- Folders from PLAN §4.4 that have no files yet are **not** created (no `.gitkeep` files).

### Tests
- `tests/unit/sanity.test.ts` (node): asserts `nameOfApp === 'Listo'` imported from `src/appInfo.ts` (`export const nameOfApp = 'Listo';`) so the unit project has one real test.
- `tests/unit/components/App.test.ts` (happy-dom): creates the app's routes with `createMemoryHistory()`, pushes `/`, awaits `router.isReady()`, mounts `App.vue` with that router as a global plugin, and finds the heading "Listo". (LST-03 updates this test and `smoke.spec.ts` when it replaces `App.vue`.)
- `tests/e2e/smoke.spec.ts`: on every project, `page.goto('/')`, the heading "Listo" is visible, the document title is "Listo", and no `console` message of type `error` was logged.

### README stub
`README.md` with: one-sentence description of Listo (PLAN §1.1), "Requirements: Node 24", "Setup: `npm ci`, then `npm run setup:e2e` once for the Playwright browsers", the script table above, and an empty `## Decisions` heading followed by the line `- LST-01: Dependencies are pinned to exact versions (.npmrc save-exact).`. LST-25 writes the full README.

### Existing code to build on
None. This is the first story; the repo holds only `PLAN.md`, `CLAUDE.md`, `stories/`, `docs/` and `.claude/`.

### Out of scope
- Dexie, the data layer and `fake-indexeddb` (LST-07); tokens, theme and base CSS (LST-02); routes, shell and navigation (LST-03); PWA (LST-22); Vercel headers and the CSP guard (LST-23); `lighthouse` (LST-24).
- Don't edit `PLAN.md`, `CLAUDE.md`, `stories/` or `.claude/`.

## Acceptance criteria
- [ ] `node --version` matches `.nvmrc` (24) and `package.json` has `"version": "1.0.0"` and `"engines": { "node": ">=24" }` — manual check
- [ ] Every dependency in `package.json` is an exact version (no `^`/`~`) and only the packages listed in the Spec are present — manual check of `package.json`
- [ ] The scripts table matches the Spec exactly — manual check
- [ ] `npm run lint` fails on a scratch component under `src/components/` that imports `dexie` (message names PLAN §4.3), on one that uses `v-html`, and on one with `<script>` without `lang="ts"`; each scratch file is deleted afterwards — manual check, described in the report
- [ ] `tsconfig` has `strict` and `noUncheckedIndexedAccess`; `const a: number[] = []; const x: number = a[0];` fails `npm run typecheck` — manual check, scratch file deleted
- [ ] `tests/unit/sanity.test.ts` runs in the `unit` project (node) and `tests/unit/components/App.test.ts` in the `dom` project (happy-dom) — `npm run test` output names both projects
- [ ] `npm run typecheck` reports an error for a type error placed in each of `tests/e2e/smoke.spec.ts` and `vitest.config.ts` (scratch edits, reverted) — manual check, described in the report
- [ ] `npm run lint` passes with `CLAUDE.md` and the specification file untouched (they are in `.prettierignore`) — `npm run lint`
- [ ] After `npm ci && npm run setup:e2e` on a fresh clone, `PORT=4199 npm run test:e2e` builds, serves on 4199 and passes `smoke.spec.ts` on "Pixel 7", "iPhone 14" and "Desktop Chrome" with no console error (no favicon request fails)
- [ ] `PORT=4199 npm run preview` after a build serves on 4199; without `PORT` it serves on 4173 — manual check
- [ ] `index.html` contains the exact viewport meta and no inline `<script>` or `style` — manual check
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

# Listo

Listo is an offline-first PWA for building shopping lists from a reusable library of sections. It has no backend and no accounts; all data lives on the device in IndexedDB. Stack: Vue 3 (`<script setup lang="ts">`), TypeScript strict, Vite, Dexie, Pinia, vite-plugin-pwa, Vitest, Playwright. Node 24, npm.

**`PLAN.md` is the source of truth.** If a story and `PLAN.md` disagree, `PLAN.md` wins: fix the story. The original `Listo — Product & Technical Specification.md` is historical input; `PLAN.md` supersedes it.

## Skills

| Skill | Use it for |
|---|---|
| `create-stories` | Writing, splitting or updating stories in `stories/`. |
| `feature-development` | **Every** story or feature. Its `reference/` files hold the coding conventions. |
| `ui-components` | **Any** UI work. Build from shared components instead of one-off markup. |
| `run-app` | Starting the app and looking at it in a browser (screenshots, accessibility tree, axe). |
| `run-stories` | Running several stories with subagents, verifying and merging them. |

## Commands

| What | Command |
|---|---|
| Install | `npm ci` (or `npm install` when changing dependencies) |
| Dev server | `npm run dev -- --port 5173 --strictPort` (to look at the app, use the `run-app` skill) |
| Production preview | `npm run build && PORT=4173 npm run preview` |
| Lint (ESLint + Prettier check) | `npm run lint` |
| Format | `npm run format` |
| Typecheck | `npm run typecheck` |
| Unit and component tests | `npm run test` (one file: `npm run test -- tests/unit/domain/merge.test.ts`) |
| E2E | `PORT=<unique port> npm run test:e2e` (builds first; uses the preview server on `PORT`) |
| Build | `npm run build` |
| Lighthouse | `npm run lighthouse` (needs Chrome; release story only) |

**Check command** (every story): `npm run lint && npm run typecheck && npm run test`. Stories that touch `src/` UI, routing, PWA or headers also run `npm run test:e2e`.

## Workflow (shared contract)

| Item | Value |
|---|---|
| Source of truth | `PLAN.md` (sections cited as `PLAN §n.m`). Story wins over the design; PLAN wins over the story. |
| Stories | `stories/LST-NN-short-name.md`; index, totals and dependency graph in `stories/README.md` |
| Story header fields | Milestone, Size, Model, Depends on, Plan refs, Design refs (UI stories: "Listo design" boards and frames) |
| Sizes | S (≈ ½ day), M (1–2 days), L (3–5 days). Bigger is split. |
| Models | Top **Opus 5.5** (`opus`), default **Sonnet 5.5** (`sonnet`), small **Haiku 5.5** (`haiku`). **Fable is never used.** |
| Default branch | `main` (local repo, no remote) |
| Branch per story | `lst-NN-short-name`, one story per branch |
| Commits | `LST-NN: <imperative summary>` (≤ 72 chars), one per checkpoint, ending with the session's `Co-Authored-By:` line |
| Push / PRs | **Never push.** No PRs unless the user asks. |
| Merging | The `run-stories` orchestrator merges locally into `main` after its own checks **and** the user's go-ahead (human review before merge). |
| Story files | `create-stories` leaves them uncommitted for the user to review. |
| Report shape | What changed / Acceptance criteria / Decisions and deviations / Later stories affected / Follow-ups (doubles as the PR description) |
| Design source | The "Listo design" claude.ai artifact (`a265072c-415f-4dde-891f-3916ec955d0a`, private to its owner). How to read it: `ui-components` → `reference/reading-the-design.md`. PLAN wins over the design (PLAN §8.7). |

## Hard rules (from PLAN §19 and the project's own rules)

- No backend, accounts, sync, analytics or network calls beyond loading the app and update checks. No CDNs, web fonts or third-party scripts.
- Nothing out of scope (PLAN §3.2). No seed or example data.
- Components and views never call Dexie; only `src/db` repositories do. Multi-table writes run in one transaction.
- No `v-html`, no inline scripts. Imported data is untrusted.
- Test and fixture data is invented. Never use real personal data. No secrets exist in this project; never add any.
- AI-generated code is reviewed by a person before it is merged or published.

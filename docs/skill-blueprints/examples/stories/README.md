# Balloons: Story Backlog

This folder splits [`../PLAN.md`](../PLAN.md) into stories that can be implemented one at a time. Each story file is meant to be handed to one agent or developer on its own.

**Read before any story:**
1. this README (conventions, sizing, model guidance)
2. the `PLAN.md` sections listed in the story header

Agents implement stories with the **`feature-development`** skill (`.claude/skills/feature-development/`). It holds the workflow and the TypeScript, Vue and testing conventions.

Where a story repeats a spec from the plan, the two must agree. If they ever disagree, **PLAN.md wins**: fix the story, and note the fix in the PR.

---

## Conventions for every story

- **Monorepo:** pnpm workspaces. Packages: `packages/engine` (`@game/engine`), `packages/cli` (`@game/cli`, binary `balloons`), `apps/web` (`@game/web`).
- **Language:** TypeScript `strict`, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. ESM only.
- **Engine purity** (enforced by lint and tsconfig, never work around it):
  - no runtime dependencies
  - no DOM, no `node:*`, no `Math.random`, `Date`, `Intl`, `crypto`, `setTimeout` or `TextEncoder`
  - no TS `enum` (use `as const` objects)
  - plain JSON-serializable data
  - pure functions
- **Engine terminology is theme-neutral:** piece, line, target, `REMOVED`, `KEPT`, `UNKNOWN`. The words "balloon" and "pop" appear only in `apps/web/src/themes/**`, the CLI's human-readable output and docs.
- **Indexing:** engine data is 0-based; anything shown to humans (CLI text, UI, screen reader) is 1-based.
- **Errors:** return `Result<T>` (`{ ok: true, value } | { ok: false, error: { code, message, path? } }`) for untrusted or user input; throw only on programmer error.
- **Tests:** Vitest. Property tests use fast-check (dev-only, fixed seed). Every story ships its tests, and `pnpm lint && pnpm typecheck && pnpm test` must be green.
- **Determinism:** never iterate in an order that depends on anything other than input data. Sort numbers with `(a, b) => a - b`. Any change that alters `generate(seed, params)` output bumps `GENERATOR_VERSION` and updates the golden files in the same PR.
- **Credit:** Balloons is based on Tilepaint, a logic puzzle published by Nikoli Co., Ltd. (<https://www.nikoli.co.jp/en/puzzles/tilepaint/>). Never copy Nikoli's rules text, puzzles or images, and never use "Tilepaint" or "Nikoli" as branding (PLAN §13).
- **PRs:** one story per PR, small commits, peer review before merge. The PR description lists the acceptance criteria with a tick for each.
- **Unresolved product questions** (PLAN §11): build with the stated default and leave a `// OPEN-QUESTION Qn:` comment where the code depends on it.

## T-shirt sizes

| Size | Meaning |
|---|---|
| **S** | One focused module or component, well specified, little ambiguity. Roughly ≤ ½ day of human work, or one short agent session. |
| **M** | Several files or a component plus its tests, with some design decisions inside a clear spec. Roughly 1–2 days. |
| **L** | Algorithmic or cross-cutting work with real uncertainty (tuning, correctness proofs via property tests, many interacting parts). Roughly 3–5 days. Expect iteration. |

## Model guidance

Fable is never used.

| Model | Use for |
|---|---|
| **Opus 5.5** | Novel algorithms, correctness-critical reasoning (solver techniques, generator, calibration), work where the right answer must be found by experiment and judgment. |
| **Sonnet 5.5** | The default for normal feature work: clear spec, several files, UI and state, CLI commands, test harnesses. |
| **Haiku 5.5** | Small, mechanical, fully specified tasks with an obvious test oracle. |

If a Haiku or Sonnet story turns out harder than expected (repeated test failures, design ambiguity), escalate to the next model up rather than letting it loop.

---

## Story index

| ID | Title | Milestone | Size | Model | Depends on |
|---|---|---|---|---|---|
| [BP-01](BP-01-monorepo-scaffold.md) | Monorepo scaffold, lint rules, CI | M0 | S | Sonnet 5.5 | — |
| [BP-02](BP-02-engine-types-board.md) | Engine core types, versions, board and validation | M1 | M | Sonnet 5.5 | 01 |
| [BP-03](BP-03-seeded-rng.md) | Seeded deterministic RNG | M1 | S | Sonnet 5.5 | 01 |
| [BP-04](BP-04-rules.md) | Rules: targets, evaluate, win, mistakes | M1 | S | Haiku 5.5 | 02 |
| [BP-05](BP-05-moves-history.md) | Moves and undo/redo history | M1 | S | Haiku 5.5 | 02 |
| [BP-06](BP-06-json-format.md) | Versioned puzzle JSON format | M1 | M | Sonnet 5.5 | 02, 04 |
| [BP-07](BP-07-share-code.md) | Compact share code | M1 | S | Sonnet 5.5 | 02 |
| [BP-08](BP-08-ascii-render.md) | ASCII board renderer | M1 | S | Haiku 5.5 | 02 |
| [BP-09](BP-09-complete-solver.md) | Complete solver (`countSolutions`) | M2 | M | Sonnet 5.5 | 04 |
| [BP-10](BP-10-logical-solver-basics.md) | Logical solver loop, T1/T2, `nextStep` | M2 | M | Sonnet 5.5 | 04 |
| [BP-11](BP-11-window-techniques.md) | Window techniques T3/T4/T5 + soundness tests | M2 | L | Opus 5.5 | 09, 10 |
| [BP-12](BP-12-contradiction-bandsum.md) | Contradiction (T7) and band-sum (T6) | M2 | M | Opus 5.5 | 11 |
| [BP-13](BP-13-grader.md) | Difficulty grader | M3 | S | Sonnet 5.5 | 12 |
| [BP-14](BP-14-random-tiling.md) | Random tiling and size profiles | M3 | M | Sonnet 5.5 | 02, 03 |
| [BP-15](BP-15-generator.md) | Puzzle generator (unique, graded, repair) | M3 | L | Opus 5.5 | 09, 13, 14 |
| [BP-16](BP-16-golden-determinism.md) | Golden and cross-runtime determinism tests | M3 | M | Sonnet 5.5 | 07, 15 |
| [BP-17](BP-17-engine-daily-module.md) | Engine daily module (seed, schedule, number) | M3 | S | Haiku 5.5 | 15 |
| [BP-18](BP-18-engine-api-docs.md) | Engine public API surface and README | M3 | S | Sonnet 5.5 | 02–17 |
| [BP-19](BP-19-cli-foundation.md) | CLI foundation + encode/decode/validate | M4 | M | Sonnet 5.5 | 06, 07, 09 |
| [BP-20](BP-20-cli-generate-solve-grade.md) | CLI generate, solve, grade | M4 | M | Sonnet 5.5 | 08, 15, 19 |
| [BP-21](BP-21-cli-stats-calibration.md) | CLI `stats` and difficulty calibration | M4 | L | Opus 5.5 | 20 |
| [BP-22](BP-22-cli-daily-pipeline.md) | CLI `daily`, daily file pipeline, CI guards | M7 | M | Sonnet 5.5 | 17, 21 |
| [BP-23](BP-23-web-scaffold.md) | Web app scaffold (Vite, router, Pinia, storage, Playwright) | M5 | M | Sonnet 5.5 | 01 |
| [BP-24](BP-24-board-rendering.md) | Board, pieces and clue rendering | M5 | M | Sonnet 5.5 | 04, 07, 23 |
| [BP-25](BP-25-game-store-input.md) | Game store, pointer input, undo/redo, win, autosave | M5 | L | Sonnet 5.5 | 05, 24 |
| [BP-26](BP-26-keyboard-screenreader.md) | Keyboard play and screen-reader support | M6 | M | Sonnet 5.5 | 25 |
| [BP-27](BP-27-engine-worker.md) | Engine Web Worker, RPC, import-code flow | M6 | M | Sonnet 5.5 | 15, 23 |
| [BP-28](BP-28-home-newpuzzle-settings.md) | Home, new puzzle, continue, settings | M6 | M | Sonnet 5.5 | 25, 27 |
| [BP-29](BP-29-timer-check-hint.md) | Timer, Check for mistakes, Hints | M6 | M | Sonnet 5.5 | 10, 25 |
| [BP-30](BP-30-daily-in-app.md) | Daily puzzle in app: load, results, streaks, stats | M7 | L | Sonnet 5.5 | 22, 28 |
| [BP-31](BP-31-sharing.md) | Share puzzle URL and daily result | M7 | S | Haiku 5.5 | 30 |
| [BP-32](BP-32-balloons-theme.md) | Balloons theme skin, pop animation, sound | M8 | M | Sonnet 5.5 | 24 |
| [BP-33](BP-33-demo-theme-seam.md) | Second demo theme proving the theme seam | M8 | S | Haiku 5.5 | 32 |
| [BP-34](BP-34-help-tutorial-credits.md) | Help, interactive tutorial, credits | M8 | M | Sonnet 5.5 | 24, 25 |
| [BP-35](BP-35-drag-paint.md) | Drag-paint input | M8 | S | Sonnet 5.5 | 25 |
| [BP-36](BP-36-a11y-responsive-e2e.md) | Accessibility audit, responsive polish, E2E completion | M8 | M | Sonnet 5.5 | 26–35, 40, 42–53 |
| [BP-37](BP-37-pwa-offline.md) | PWA / offline (optional) | M8 | S | Sonnet 5.5 | 30 |
| [BP-38](BP-38-cli-play.md) | Terminal play (optional) | M8 | M | Sonnet 5.5 | 20 |
| [BP-39](BP-39-cell-counting.md) | Clues count cells (rule change, 2026-12-09) | M3 | L | Opus 5.5 | 15, 26, 32 |
| [BP-40](BP-40-daily-on-device.md) | Daily generated on the device; daily is the home page (design change, 2026-12-10) | M7 | L | Sonnet 5.5 | 30, 31, 37 |
| [BP-41](BP-41-ai-disclosure.md) | AI-assistance disclosure (Help + README) | M8 | S | Haiku 5.5 | 34 |
| [BP-42](BP-42-design-foundations.md) | Redesign foundations: tokens, self-hosted font, base controls | M9 | M | Sonnet 5.5 | — |
| [BP-43](BP-43-app-shell-top-bar.md) | App shell and top bar | M9 | S | Haiku 5.5 | 42 |
| [BP-44](BP-44-board-redesign.md) | Board redesign: clues, piece states, hint and display options | M9 | L | Sonnet 5.5 | 42 |
| [BP-45](BP-45-settings-redesign.md) | Settings page redesign and board display settings | M9 | M | Sonnet 5.5 | 42, 43, 44 |
| [BP-46](BP-46-play-screen-phone.md) | Play screen layout (phone first) | M9 | L | Sonnet 5.5 | 43, 44 |
| [BP-47](BP-47-hint-sheet.md) | Hint sheet and check feedback | M9 | M | Sonnet 5.5 | 46 |
| [BP-48](BP-48-win-sheet.md) | Win sheet and solved state | M9 | M | Sonnet 5.5 | 46 |
| [BP-49](BP-49-daily-states.md) | Daily states: creating, couldn't be made, first visit, not started | M9 | M | Sonnet 5.5 | 46 |
| [BP-50](BP-50-play-screen-desktop.md) | Play screen on desktop | M9 | M | Sonnet 5.5 | 46, 47 |
| [BP-51](BP-51-new-puzzle-redesign.md) | New puzzle page redesign | M9 | S | Sonnet 5.5 | 42, 43 |
| [BP-52](BP-52-stats-redesign.md) | Stats page redesign | M9 | M | Sonnet 5.5 | 42, 43 |
| [BP-53](BP-53-help-redesign.md) | Help page redesign: tutorial first, rules, shortcuts, credits | M9 | M | Sonnet 5.5 | 42, 43, 44 |

**Totals:** 53 stories: 16 S, 28 M, 9 L. Opus 5.5 for 5, Sonnet 5.5 for 40, Haiku 5.5 for 8. BP-37 and BP-38 are optional.

## Dependency graph and parallel tracks

```mermaid
flowchart TD
  01[BP-01 scaffold] --> 02[BP-02 types/board]
  01 --> 03[BP-03 rng]
  01 --> 23[BP-23 web scaffold]
  02 --> 04[BP-04 rules] & 05[BP-05 history] & 07[BP-07 code] & 08[BP-08 ascii]
  04 --> 06[BP-06 json]
  04 --> 09[BP-09 complete solver] & 10[BP-10 logical basics]
  09 & 10 --> 11[BP-11 windows] --> 12[BP-12 contradiction] --> 13[BP-13 grader]
  02 & 03 --> 14[BP-14 tiling]
  09 & 13 & 14 --> 15[BP-15 generator]
  15 & 26 & 32 --> 39[BP-39 cell counting]
  39 --> 16[BP-16 goldens] & 17[BP-17 daily module] & 18[BP-18 API docs]
  39 --> 20 & 27 & 29 & 34
  06 & 07 & 09 --> 19[BP-19 CLI base] --> 20[BP-20 CLI gen/solve/grade] --> 21[BP-21 stats+calibration]
  17 & 21 --> 22[BP-22 daily pipeline]
  20 --> 38[BP-38 CLI play]
  30 & 31 & 37 --> 40[BP-40 daily on device]
  23 & 04 & 07 --> 24[BP-24 board] --> 25[BP-25 store+input]
  05 --> 25
  25 --> 26[BP-26 keyboard/SR] & 29[BP-29 timer/check/hint] & 35[BP-35 drag paint]
  15 & 23 --> 27[BP-27 worker]
  25 & 27 --> 28[BP-28 home/settings]
  22 & 28 --> 30[BP-30 daily app] --> 31[BP-31 share] & 37[BP-37 PWA]
  24 --> 32[BP-32 balloons theme] --> 33[BP-33 demo theme]
  24 & 25 --> 34[BP-34 help/credits]
  26 & 29 & 31 & 32 & 33 & 34 & 35 & 40 --> 36[BP-36 a11y/E2E audit]
  34 --> 41[BP-41 AI disclosure]
  42[BP-42 design foundations] --> 43[BP-43 top bar] & 44[BP-44 board redesign]
  42 & 43 --> 51[BP-51 new puzzle page] & 52[BP-52 stats page]
  42 & 43 & 44 --> 45[BP-45 settings page] & 53[BP-53 help page]
  43 & 44 --> 46[BP-46 play screen phone]
  46 --> 47[BP-47 hint sheet] & 48[BP-48 win sheet] & 49[BP-49 daily states]
  46 & 47 --> 50[BP-50 play desktop]
  45 & 48 & 49 & 50 & 51 & 52 & 53 --> 36
```

## M9: UI redesign (BP-42 to BP-53)

These stories move the web app to the **"Balloons UI redesign"** design. It is a Design artifact on claude.ai (slug `d8d5e063-179e-4a28-8d26-34b798665066`) and is **private to its owner**: share it with whoever implements these stories. The agent can read its boards with the claude-artifacts tools: `list_files`, then `read_file` on `project/<Board>.dc.html`. The requirements behind the design are in [`docs/ui-redesign-brief.md`](../docs/ui-redesign-brief.md).

Rules for every M9 story:
- **Behaviour doesn't change** unless the story says so. Game logic, announcements, autosave, shortcuts and the existing a11y tests stay. Update selectors and wording, never weaken a check.
- **The design shows the Balloons theme.** Words like "Pop", "Balloon borders" and "Tapping a balloon" come from `useTheme().strings`, and the Bubble wrap and Plain themes must work too.
- **The design loads Google Fonts. Never copy that:** fonts are self-hosted (BP-42, PLAN §6.11).
- Treat the design's `aria-*` as a starting point, not as the spec. Where a story corrects it (e.g. the desktop "Focused:" line in BP-50), the story wins.
- BP-36 (a11y audit, screenshots) runs **after** M9, so its baselines capture the new design.

Suggested order: BP-42, then BP-43, BP-44, BP-51 and BP-52 in parallel; then BP-45, BP-46 and BP-53; then BP-47, BP-48 and BP-49 in parallel; then BP-50; then BP-36.

**Suggested parallel tracks** after BP-01:
- **Track A (engine core):** 02 → 04/05/07/08 → 06.
- **Track B (algorithms):** 03 → 09/10 → 11 → 12 → 13 → 14 → 15.
- **Track C (web):** 23 → 24 → 25, using a hand-made puzzle fixture until the generator lands.

The fixture for Track C is the 5×5 example in PLAN §3.3. Share code: `AQUFEBEAGACANCFCNDIt` (clues count cells, BP-39).

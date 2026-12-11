# Testing conventions

Tools: **Vitest** (all packages), **fast-check** (property tests), **@vue/test-utils** + **happy-dom** (components), **Playwright** (E2E, `apps/web/e2e/`). PLAN §8 describes the overall strategy.

## Where tests go

| Code | Test location | Name |
|---|---|---|
| `packages/engine/src/serialize/shareCode.ts` | `packages/engine/test/serialize/shareCode.test.ts` | mirrors `src/` |
| engine golden data | `packages/engine/test/golden/` | `*.json` + `*.test.ts` |
| shared fixtures | `packages/engine/test/fixtures/` | `example5.ts`, `techniques/*.json` |
| CLI | `packages/cli/test/<command>.test.ts` | spawns the built CLI |
| web components/composables | next to the source: `src/components/board/BoardView.test.ts` | `<File>.test.ts` |
| web E2E | `apps/web/e2e/<feature>.spec.ts` | `.spec.ts` for Playwright |

## How to write a test

- **`describe`** the unit by its exported name (`describe('decodeCode', …)`). **`it`** states the behaviour as a sentence: `it('rejects a code whose checksum does not match')`.
- **Arrange, act, assert**, with a blank line between the three parts. One behaviour per `it`; several `expect`s are fine if they check that one behaviour.
- Use the **shared fixtures** instead of inventing new puzzles, unless the test needs a special case:
  - `test/fixtures/example5.ts` (`example5`, `example5Solution`) and `example5.json`: share code `AQUFEBEAGACANCFCNDIt`, solution `01101001001011`
  - `test/fixtures/techniques/*.json`: the smallest puzzle that needs each solver technique
- **Shared helpers live in `test/helpers/`.** Check what's there before writing one, and extend it rather than adding a near-copy. Currently:
  - `randomBoard.ts`: `randomBoard(size, randomInts, stopOneIn)` and the fast-check `randomBoardArbitrary()`
- Build special boards from a row-major grid of piece labels with `tilingFromCells` + `buildBoard`, so the shape is readable in the test. If you need this in a second file, move it into `test/helpers/` instead of copying it.
- **Table-driven tests** (`it.each`) when the same rule is checked with many inputs (error codes, tier boundaries, state transitions).
- Assert on **meaningful values**: error `code`s, exact outputs from the spec, statuses. Don't assert on error message wording unless the message is part of the spec.
- **Snapshots** only for text formats that are part of the spec (ASCII board, CLI text output, share text, hint text). Keep them inline (`toMatchInlineSnapshot`) when they're short. Review every snapshot change; never blindly update with `-u`.

## Determinism in tests

- No real randomness: use `createRng('<fixed seed>')`, and fast-check with a fixed `seed` and explicit `numRuns`:
  ```ts
  fc.assert(property, { seed: 42, numRuns: 200 });
  ```
  When a property test fails, keep the counterexample as a regular unit test.
- No real time: `vi.useFakeTimers()`, `vi.setSystemTime(...)`, and Playwright `page.clock`. Time-zone-sensitive tests set `TZ` in their Vitest project.
- No network: the app makes no requests of its own in tests. Dailies are generated on the device, so E2E fixes the date with `page.clock` and compares with what the engine makes in Node (`e2e/support/dailyExpectations.ts`).

## What to cover

- Every acceptance criterion in the story maps to **at least one named test**, or to a documented manual check.
- Every error code a function can return has a test.
- **Every limit is tested at the boundary:** exactly at the limit, one below and one above (step limits, node limits, byte caps, max sizes, 64-character seeds). Off-by-one bugs live here: a solver once reported a puzzle finished on exactly its last allowed step as "stuck".
- Engine algorithms:
  - the exact examples from the story or PLAN.md
  - the property tests the story lists
  - for solver techniques, the **soundness property test** (PLAN §8)
- Vue components:
  - render with the props that matter
  - emitted events (`wrapper.emitted('pieceAction')`)
  - accessible names
  - logic goes in composables, which are tested without mounting
- E2E:
  - user journeys from the story only (don't re-test unit logic)
  - use role- and label-based locators (`page.getByRole('button', { name: /undo/i })`), never CSS class selectors
- **Benchmarks** are opt-in: `describe.skipIf(!process.env.BENCH)('bench', …)`. They print timings and assert only generous upper bounds. Bench on realistic inputs (generated puzzles once `generate` exists), and say in your report what inputs you used.

## Recipes

- **Reading env vars in engine tests** (`BENCH`, `NIGHTLY`): the engine test tsconfig has no Node types, so start the file with
  ```ts
  /// <reference types="node" />
  ```
  and a one-line comment saying why. Don't add Node types to the whole test project.
- **Big property runs:** the normal run must stay fast; the larger count is opt-in with `NIGHTLY=1`. Give such tests an explicit timeout, because Vitest's default is 5 s:
  ```ts
  const RUN_COUNT = process.env.NIGHTLY ? 10_000 : 500;
  const TEST_TIMEOUT_MS = process.env.NIGHTLY ? 600_000 : 30_000;
  it('…', () => { … }, TEST_TIMEOUT_MS);
  ```
- **Importing JSON** (fixtures, `package.json`) needs an import attribute:
  ```ts
  import example5Json from '../fixtures/example5.json' with { type: 'json' };
  ```
  The engine test tsconfig already includes `./**/*.json`; add a new JSON location there if needed.
- **Dev-only TypeScript scripts** in `scripts/` (such as `scripts/findFixtures.ts`) run straight from source with:
  ```sh
  node --import ./scripts/tsResolveHook.mjs scripts/<script>.ts [args]
  ```
  The hook maps the engine's `./x.js` imports to `.ts` files. Give scripts a fixed default seed and note in the header how to reproduce committed output.

## Running

```sh
pnpm test                                   # all Vitest projects
pnpm --filter @game/engine test -- shareCode  # one file or pattern
BENCH=1 pnpm --filter @game/engine test -- bench
pnpm --filter @game/web e2e                 # Playwright
pnpm --filter @game/web e2e -- --project=mobile-webkit
```

## Never

- Change an expected value to match a failing implementation without proving the expectation was wrong (cite the PLAN.md section).
- Skip (`it.skip`, `.only`) or delete failing tests. `.only` must never be committed.
- Depend on test order or shared mutable state between tests.

## Self-review checklist (tests)

- [ ] Every acceptance criterion has a named test or a documented manual check.
- [ ] Test names read as behaviour sentences; arrange/act/assert is visible.
- [ ] Fixed seeds, fake timers, no network; property tests have `seed` and `numRuns`.
- [ ] Snapshots only for spec'd text formats, and each one reviewed.
- [ ] Limits tested at, below and above the boundary.
- [ ] Reused existing helpers and fixtures; no near-duplicate helper added.
- [ ] No `.only`, no skipped tests, no weakened expectations.

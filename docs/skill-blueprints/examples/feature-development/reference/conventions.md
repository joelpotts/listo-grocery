# General conventions

These apply to all code in the repo: engine, CLI and web.

## Self-documenting code

The code should explain itself through names and structure. Comments explain **why**, never **what**.

### Names
- **camelCase** for variables, functions, parameters, properties and `.ts` file names (`shareCode.ts`, `useGameTimer.ts`, `exitCodes.ts`).
- **PascalCase** for types, interfaces, Vue components and `.vue` files (`BoardView.vue`).
- **UPPER_CASE** for module-level constants that are true configuration values (`MAX_PUZZLE_JSON_BYTES`, `GENERATOR_VERSION`, `LEVEL_WEIGHTS`). `as const` lookup objects that act like enums use PascalCase (`Mark`), with UPPER_CASE members (`Mark.KEPT`).
- Name things for what they **mean** in the game, not how they're stored: `keptCount`, not `n2`; `linePieces`, not `arr`.
- Use the **domain vocabulary** from PLAN §2 consistently: piece, line, target, need, standing, kept, removed, unknown, board, marks, step, technique, tier. Don't invent synonyms (no "tile", "cell group" or "constraint row" for the same thing).
- **Booleans** read as yes/no questions: `isSolved`, `hasSolution`, `canUndo`, `shouldAnimate`.
- **Functions** start with a verb: `computeTargets`, `findMistakes`, `buildBoard`, `parsePuzzleFile`. Pure queries can be noun-like when that's clearer (`neighbourPiece`).
- **Units** go in the name: `elapsedMs`, `timeoutMs`, `cellSizePx`, `keepPercent`.
- **Short names** (`i`, `j`, `k`, `r`, `c`, `x`, `y`, `a`, `b`) only in short loops, grid coordinates and comparators. `r`/`c` mean row/column. Everywhere else write the word: `size`, not `N`; `pieceId`, not `p`.
- **No abbreviations** except the ones everybody knows (`id`, `rng`, `json`, `url`, `max`, `min`). Write `index`, not `idx`; `count`, not `cnt`; `button`, not `btn`.

### Functions
- **One job per function.** If you need "and" to describe it, split it.
- **Aim for ≤ 30 lines** of logic. Longer is fine for a straightforward algorithm that reads top to bottom (e.g. the solver loop), but extract any block you'd want to name.
- **At most 4 parameters** (enforced by lint). Beyond that, take one options object with named fields.
- **Early returns** over nested `if`s. Nesting deeper than 3 levels is a sign to extract a function (lint stops at 4).
- **Pure by default:** take inputs and return outputs; don't mutate arguments. Mutation is fine for local variables, and inside a hot loop on a buffer the function owns (say so in a comment).
- No boolean "mode" parameters that switch behaviour (`render(board, true)`). Use two functions or an options object with a named field.

### Comments
- **TSDoc** (`/** ... */`) on every exported function, type, interface and constant: one sentence on what it is, then `@param`/`@returns` only when the name and type don't say it already, and `@throws` when it can throw.
- Inline comments only for:
  - **why** something non-obvious is done
  - references to the spec (`// PLAN §3.4: CRC-8, poly 0x07`)
  - `// OPEN-QUESTION Qn:` markers
  - performance trade-offs (see below)
- Never leave commented-out code. Never write comments that repeat the code (`// increment i`).
- When a function implements an algorithm from PLAN.md, link to it in the TSDoc (`See PLAN.md §3.6 "Generalised window reasoning".`).

### Constants
- No magic numbers or strings in logic. Name them: `const LONG_PRESS_MS = 400;`, `const MAX_SEED_LENGTH = 64;`. Obvious values (`0`, `1`, `-1`, `100` for percent) are fine inline.
- Put a constant at the top of the module that uses it. Share it through the module's exports only if another module needs it.

## Errors

- **Untrusted or user input** (files, share codes, URL params, localStorage, CLI flags) returns a `Result<T>`: `{ ok: true, value }` or `{ ok: false, error: { code, message, path? } }`.
  - Error `code`s are `UPPER_SNAKE_CASE` strings that tests can assert on (`BAD_CHECKSUM`).
  - The `message` is a short, human-readable sentence.
- **Programmer errors** (calling a function with arguments that break its documented contract) `throw` an `Error` (or `RangeError`/`TypeError`) with a message that names the function and the problem: `throw new RangeError('createRng: seed contains invalid characters')`.
- Never swallow errors silently. If you catch one, handle it (fallback plus `console.warn` in the web app) or rethrow it.
- Don't use exceptions for control flow.

## Readability vs performance

Default to the **readable** version. Optimise only when **both** of these hold:
1. The code is on a **hot path**:
   - `evaluate` (runs on every click)
   - the solver's inner loops (`countSolutions`, techniques, window enumeration)
   - the generator's attempt loop
   - rendering of the board
2. The readable version **measurably misses a target** in the story or PLAN §3.10, or is **more than about 2× slower on a hot path**. That's what "too drastic" means for this project.

When you do optimise:
- Keep the fast code in **one small, well-named function**, so the rest stays readable.
- Add a comment that explains the trade-off and the measurement: `// Perf: typed-array counters instead of a Map; countSolutions 12×12 p95 140 ms → 35 ms (target 50 ms).`
- Keep or add a test that pins the behaviour, so the optimisation can be checked or reverted safely.

Things that are **not** worth it here:
- Micro-optimising UI code.
- Caching that needs invalidation logic.
- Bit tricks in non-hot code.
- Avoiding small array allocations outside inner loops.
- Hand-unrolled loops.

## Consistency

- **Copy the patterns** already in the folder: import order, file layout, how errors are returned, how tests are named. If existing code clearly breaks these conventions, follow the conventions and mention it in your report. Don't rewrite unrelated code.
- **Import order** (Prettier doesn't sort it; keep it by hand), with groups separated by a blank line:
  1. Node built-ins (`node:fs`)
  2. external packages (`vue`, `pinia`)
  3. workspace packages (`@game/engine`)
  4. relative imports

  Use `import type` for type-only imports (lint enforces this).
- **Exports:** named exports only. Default exports only where a tool requires them (Vue SFCs, config files).
- **Formatting is Prettier's job.** Write code roughly formatted, then run `pnpm format`. Never argue with Prettier's output by hand-formatting.

## Self-review checklist (general)

- [ ] Could a person who knows the game but not this file understand every function in one read?
- [ ] Every name uses the domain vocabulary, carries its unit, and needs no comment to explain it.
- [ ] No function does two jobs, nests deeper than 3, or takes more than 4 parameters.
- [ ] Every exported symbol has TSDoc. Comments explain why, not what.
- [ ] No magic numbers or strings, no commented-out code, no stray `console.log`.
- [ ] Untrusted input returns `Result`; programmer errors throw with a clear message.
- [ ] Any optimisation is isolated, commented with measurements, and covered by a test.

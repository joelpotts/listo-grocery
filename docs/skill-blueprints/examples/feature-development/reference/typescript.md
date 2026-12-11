# TypeScript conventions

The compiler runs with `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Lint uses typescript-eslint's type-checked rules. Both must pass with **no** `@ts-ignore`, `@ts-expect-error` or `eslint-disable`, except as described below.

## Braces and control flow

Always use braces, even for one-line bodies. The `{` goes on the same line as the condition, and `}` on its own line (lint: `curly`, `@stylistic/brace-style`).
```ts
// ✅
if (need === 0) {
  return Mark.REMOVED;
}

// ❌
if (need === 0) return Mark.REMOVED;
if (need === 0) { return Mark.REMOVED; }
```
- Use `===` and `!==` only.
- No nested ternaries. A single ternary is fine for a simple value choice; otherwise use `if` or a small function.
- No `else` after `return` (lint: `no-else-return`).
- A `switch` over a union must handle every member (lint: `switch-exhaustiveness-check`). For the default branch of an "impossible" case, use `assertNever`:
  ```ts
  /** Throws if called; used to make switches over unions exhaustive. */
  export function assertNever(value: never): never {
    throw new Error(`Unexpected value: ${String(value)}`);
  }
  ```
  The engine exports it from its internal `src/util/assertNever.ts`, which is **not** part of the public API. The web app and CLI keep their own copy in `src/util/assertNever.ts`.

## Types

- **No `any`** (lint error). Use:
  - `unknown` for values whose type you don't know yet (parsed JSON, `catch` errors, `postMessage` data), and narrow it with type guards
  - generics, when a function works for any type
  - a precise type you write out, even if it's long
- If a third-party type genuinely forces `any`, isolate it in one function with `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- <reason>`. This is the only acceptable `eslint-disable`.
- **`interface`** for object shapes (lint: `consistent-type-definitions`). **`type`** for unions, aliases, function types and mapped types.
- **No `enum`** (lint). Use an `as const` object plus a derived type:
  ```ts
  export const Mark = { UNKNOWN: 0, REMOVED: 1, KEPT: 2 } as const;
  export type Mark = (typeof Mark)[keyof typeof Mark];
  ```
- **String-literal unions** for small closed sets (`type Axis = 'row' | 'col'`).
- **Discriminated unions** for results and variants, with a literal field to switch on (`ok: true | false`, `kind: 'daily' | 'code'`).
- **`readonly`** for parameters a function must not change: `marks: readonly Mark[]`, `Readonly<Puzzle>`. Engine functions that return "new state" take readonly inputs.
- **Return types:**
  - write them explicitly on every exported function (lint enforces this in the engine; do it everywhere)
  - inference is fine for local helpers and callbacks
- **Optional fields** with `exactOptionalPropertyTypes`: leave them out rather than setting them to `undefined`. Build objects conditionally (`...(solution ? { solution } : {})`) when needed.
- **Type assertions (`as`)** only at a boundary *after* validating (e.g. at the end of a type guard). Never `as unknown as X` to silence the compiler.
- **Type guards** are named `isX(value: unknown): value is X`, and live next to the type they check.

## Arrays and indexing (`noUncheckedIndexedAccess`)

`array[i]` has type `T | undefined`.
- **Prefer** `for (const item of items)`, `entries()`, `map`/`filter`/`reduce` (readable, no index needed).
- In index loops where the bound proves the index is valid (`for (let i = 0; i < items.length; i++)`), a non-null assertion is acceptable: `items[i]!`. **Only** there.
- For lookups that can genuinely miss (ids from input, `Map.get`), handle `undefined` explicitly: return an error, throw a programmer error, or use a fallback that makes sense. Never `!` them.
- For hot engine loops over board indices that `buildBoard` has validated, use small typed accessor helpers with a clear name (e.g. `piecesOfLine(board, lineId)`) rather than scattering `!`.

## Functions and modules

- **`function` declarations** for named module-level functions. **Arrow functions** for callbacks and small inline lambdas.
- **Plain objects and functions** over classes. Classes only if a story requires one (none currently do).
- **One concept per file.** Name the file after its main export: `shareCode.ts` exports `encodeCode`/`decodeCode`. Keep files under about 300 lines; split by concept if they grow.
- **Barrel files** only for package entry points (`packages/engine/src/index.ts`). Don't add `index.ts` re-export files inside folders.
- **Engine only:** relative imports only, no platform APIs, no dependencies (lint enforces this). Use `.js` or extensionless relative imports according to the package's tsconfig `moduleResolution`, consistently with the existing files.
- **Async:** `async`/`await` over `.then` chains. Every promise is awaited, returned or explicitly `void`ed (lint: `no-floating-promises`). The engine is synchronous; don't add async to it.

## Data and immutability

- Data that crosses module boundaries is **plain, JSON-serializable data**: objects, arrays, strings, numbers, booleans. No `Map`/`Set`/`Date`/class instances in public engine types or in anything stored or posted to a worker.
- `Map`/`Set` are fine **inside** a function. In the engine, never let their iteration order decide output unless the insertion order is itself deterministic.
- Update state immutably at module boundaries (`return [...marks]` with changes, or `marks.map(...)`), which is what makes undo/redo and Vue reactivity simple. Inside a function, mutating a local copy is fine.
- Sort numbers with an explicit comparator: `ids.sort((a, b) => a - b)`. Never call bare `.sort()` on numbers.

## Example: what "good" looks like

This example shows the style only. The real `evaluate` is a hot path, and its story (BP-04) asks for plain loops without per-piece allocations.

```ts
import type { Board, LineEval, Marks } from './types';
import { Mark } from './types';

/**
 * Evaluates every line against its target for the given marks.
 * A piece is "standing" unless it is REMOVED (PLAN §2).
 */
export function evaluateLines(board: Board, marks: Readonly<Marks>): LineEval[] {
  return board.lines.map((line, lineId) => {
    const pieceIds = piecesOfLine(board, lineId);
    const target = targetOfLine(board, lineId);
    const kept = countMarks(pieceIds, marks, Mark.KEPT);
    const unknown = countMarks(pieceIds, marks, Mark.UNKNOWN);
    const standing = kept + unknown;

    return {
      line,
      target,
      standing,
      kept,
      unknown,
      status: compareToTarget(standing, target),
      broken: kept > target || standing < target,
    };
  });
}
```

## Self-review checklist (TypeScript)

- [ ] No `any`, no `@ts-ignore`, no `as unknown as`, no unjustified `eslint-disable`.
- [ ] Every `if`/`else`/loop body has braces; no nested ternaries; switches over unions are exhaustive.
- [ ] Exported functions have explicit return types and readonly inputs where they don't mutate.
- [ ] `!` used only on loop-bounded indices; every real "might be missing" case is handled.
- [ ] Public data is plain JSON; no enums, no classes, no Map/Set in public types.
- [ ] `import type` for type-only imports; named exports only.

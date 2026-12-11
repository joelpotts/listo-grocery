# TypeScript conventions

`tsconfig` uses `strict: true` and `noUncheckedIndexedAccess: true` (PLAN §4.3, P18). ESLint uses typescript-eslint's recommended type-checked rules. Both must pass with **no** `@ts-ignore` or `@ts-expect-error`. (LST-01 sets this up; if a rule below isn't enforced yet, follow it anyway.)

## Control flow

- Always use braces, `{` on the same line:
  ```ts
  // ✅
  if (existing === undefined) {
    return { kind: 'added', item: newItem };
  }
  // ❌
  if (existing === undefined) return { kind: 'added', item: newItem };
  ```
- `===` / `!==` only. No nested ternaries. No `else` after `return`.
- A `switch` over a union handles every member; the default branch calls `assertNever(value)` (from `src/domain/assertNever.ts`, created by LST-07).

## Types

- **No `any`.** Use `unknown` and narrow it (parsed JSON, `catch` errors, clipboard text, file contents). If a library type forces `any` (e.g. `vuedraggable` events), isolate it in one function with `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- <reason>`; the only acceptable disable.
- **`interface`** for object shapes; **`type`** for unions, aliases and function types.
- **No `enum`.** String-literal unions (`'active' | 'archived'`, `'grouped' | 'flat'`) or `as const` objects.
- **Discriminated unions** for results and variants: `Result` (`ok`), `AddResult` (`kind: 'added' | 'merged'`), `Envelope` (`t`).
- **Model types come from `src/domain/types.ts`** (PLAN §5.1). Don't redeclare `Section`, `ListItem` etc. locally; derive with `Pick`/`Omit`.
- **zod is the boundary for untrusted data:** `z.infer<typeof envelopeSchema>` must equal the hand-written `Envelope` type (add a compile-time check). Never cast parsed JSON with `as`.
- **Optional fields** (`note?`, `subsectionName?`, `archivedAt?`): leave them out instead of storing `undefined` or `''`. Empty notes become `undefined` (PLAN §5.1). Build objects conditionally: `...(note ? { note } : {})`.
- **`readonly`** for inputs a function must not change: `items: readonly ListItem[]`.
- **Explicit return types** on every exported function and composable.
- Type assertions (`as`) only after validation, never `as unknown as X`.
- Type guards are `isX(value: unknown): value is X`, next to the type.

## Arrays and indexing

`array[i]` is `T | undefined`.
- Prefer `for…of`, `map`, `filter`, `find`.
- `!` only in index loops where the bound proves the index (`items[i]!` inside `for (let i = 0; i < items.length; i++)`).
- Lookups that can miss (`find`, `Map.get`, Dexie `get`) are handled explicitly: return `not_found`, or a sensible fallback. Never `!`.
- Sort with explicit comparators: `(a, b) => a.order - b.order`; names with `a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })` (PLAN §6.2).

## Async and Dexie

- `async`/`await`, never `.then` chains. Every promise is awaited, returned or `void`ed (lint: `no-floating-promises`).
- **Multi-table writes** use one transaction listing every table touched:
  ```ts
  await db.transaction('rw', [db.sections, db.subsections, db.items], async () => {
    // all reads and writes for the cascade here
  });
  ```
  Don't call non-Dexie async APIs (`fetch`, `setTimeout`, `navigator.*`) inside a transaction; it auto-commits.
- Return snapshots (PLAN §6.5) from inside the same transaction that changed the data.
- `crypto.randomUUID()` for IDs. Time from an injected `now: () => number` (default `Date.now`) in repos, so tests are deterministic.

## Modules

- `function` declarations for module-level functions; arrows for callbacks.
- Plain objects and functions, no classes (the Dexie subclass in `src/db/schema.ts` is the one exception).
- One concept per file, named after its main export (`naming.ts` → `defaultListName`, `firstFreeName`). Keep files under ~300 lines.
- No barrel `index.ts` files. Import from the module directly with the `@/` alias (`@/domain/merge`).
- `src/domain`, `src/sharing/envelope.ts` and `src/sharing/decode.ts` import neither Vue nor Dexie. `src/sharing/encode.ts` and `importer.ts` read and write through the repos in `src/db`, never `db` directly. Nothing outside `src/db` imports `@/db/schema`.

## Example: what good looks like

```ts
import type { ItemSource, ListItem } from '@/domain/types';

/** What adding an item to a list does to an existing item with the same nameKey (PLAN §5.3). */
export function mergeIntoExisting(
  existing: Readonly<ListItem>,
  incoming: { note?: string; source?: ItemSource },
  now: number,
): ListItem {
  const sources = incoming.source && !hasSource(existing.sources, incoming.source)
    ? [...existing.sources, incoming.source]
    : existing.sources;
  // PLAN §5.3: keep the existing note unless it is empty and the new one isn't.
  const note = existing.note ?? incoming.note;

  return { ...existing, sources, ...(note ? { note } : {}), updatedAt: now };
}
```

## Self-review checklist (TypeScript)

- [ ] No `any`, `@ts-ignore`, `as unknown as`, or unjustified `eslint-disable`.
- [ ] Braces everywhere; no nested ternaries; switches over unions are exhaustive.
- [ ] Exported functions have explicit return types and readonly inputs.
- [ ] `!` only on loop-bounded indices; every "might be missing" case handled.
- [ ] Untrusted data parsed with zod, never cast; zod types match the hand-written types.
- [ ] Every multi-table write in one transaction; no foreign async inside it.
- [ ] No enums, no classes (except the Dexie db), no barrel files; `import type` used.

# General conventions

These apply to all code in Listo: `src/domain`, `src/db`, `src/sharing`, composables, components, views, tests and config.

## Names

- **camelCase** for variables, functions, parameters, properties and `.ts` files (`listsRepo.ts`, `useWakeLock.ts`, `copy.ts`).
- **PascalCase** for types, interfaces, Vue components and `.vue` files (`ListBuildView.vue`, `QuantityStepper.vue`).
- **UPPER_SNAKE_CASE** for true constants (`MAX_NAME_LENGTH = 80`, `MAX_IMPORT_ITEMS = 2000`, `QR_MAX_LINK_LENGTH = 1800`, `UNDO_TOAST_MS = 5000`).
- **Domain words** from PLAN §5, used consistently in code, tests and UI:

  | Use | Not |
  |---|---|
  | section, subsection | category, group, folder, recipe |
  | library item (`LibraryItem`), list item (`ListItem`) | product, entry, todo, row (in data code) |
  | container (a section's direct items, or one subsection) | parent, bucket |
  | list (`ShoppingList`), active / archived | basket, cart (except the "In cart" UI group) |
  | source (`ItemSource`), source label | origin, ref |
  | `nameKey` (normalised name) | slug, key, normalizedName |
  | build mode, shopping mode | edit mode, shop view |
  | picker | drawer, browser |
  | share, envelope, code, link | export (that's backup), payload (only in validation) |
  | import (Merge / Replace / Keep both) | sync, upload |
  | backup | export file, dump |
  | snapshot (for undo) | memento, history |
  | ticked / `checked` (code) | done, completed |
- **Booleans** read as questions: `isArchived`, `hasContent`, `canShare`, `isStandalone`, `shouldConfirm`.
- **Functions** start with a verb: `createSection`, `addSubsection`, `buildShareLink`, `groupListItems`, `restoreSnapshot`.
- **Units** in names: `durationMs`, `archivedAt` (epoch ms, the `…At` suffix always means epoch ms), `maxWidthPx`.
- **No abbreviations** except `id`, `db`, `url`, `qr`, `json`, `max`, `min`. Write `index`, `count`, `button`, `section` (not `sec`), `subsection` (not `sub`).
- Short names (`i`, `a`, `b`) only in short loops and comparators.

## Functions

- **One job** per function. If you need "and" to describe it, split it.
- **≤ 30 lines** of logic as a guide; extract any block you'd want to name.
- **≤ 4 parameters**; beyond that, one options object with named fields.
- **Early returns** over nesting; nesting deeper than 3 levels means extract a function.
- **Pure by default** in `src/domain` and `src/sharing/encode|decode`: inputs in, outputs out, no mutation of arguments, no `Date.now()` (take a `now` value or clock).
- No boolean mode parameters (`addItem(list, item, true)`): use two functions or an options object (`{ onlyUnticked: true }`).

## Comments

- **TSDoc** on every exported function, type, constant and composable: one sentence on what it is; `@param`/`@returns` only when the name and type don't say it; `@throws` if it can throw.
- Inline comments only for **why**, spec references (`// PLAN §5.3: keep the existing note unless it is empty`), and performance trade-offs.
- No commented-out code. No comments that repeat the code.

## Constants

- No magic numbers or strings in logic. Limits and durations come from PLAN: 80, 200, 99, 2,000, 1,800, 30,000, 5 s, 30 days, 1024 px. Name them.
- Module-local constants sit at the top of the module. Limits shared by validation, import and UI live in `src/domain/validation.ts`.
- User-facing strings live in `src/domain/copy.ts`, never inline in components.

## Errors

- **Untrusted or user input** (form input, share codes, files, clipboard, URL hash) returns `Result<T>` (PLAN §4.3): `{ ok: true, value }` or `{ ok: false, error: { code, message, field? } }`.
  - `code` is one of the `AppErrorCode` strings (`'required' | 'too_long' | 'duplicate' | 'not_found' | 'unreadable' | 'newer_version' | 'too_large' | 'invalid'`). Add a code only if the story says so (it's a public API).
  - `message` is the exact user-facing text from `copy.ts`.
- **Programmer errors** throw `Error`/`RangeError`/`TypeError` naming the function: `throw new RangeError('changeQuantity: delta must be 1 or -1')`.
- **Browser feature failures** (`wakeLock`, `share`, clipboard, `storage.persist`) fail silently or show the PLAN's fallback text; `navigator.share` `AbortError` is not an error.
- Never swallow errors. If you catch one, handle it (fallback plus `console.warn` in dev only) or rethrow. A failed Dexie transaction must leave the database unchanged and show a toast; never leave half-written data.

## Hot files (touched by many stories: merge-friendly edits)

| File | Rule |
|---|---|
| `src/domain/copy.ts` | Grouped by area with a `// --- Library ---` style heading (Library, Lists, Shopping, Archive, Sharing, Import, Backup, Settings, Common). Add your strings **at the end of your area's group**. Never reorder or reword others' strings. |
| `src/router.ts` | LST-03 creates every route with a lazy placeholder. A story replaces only its own route's `component` import. |
| `src/styles/tokens.css` | Add tokens at the end of the right group. Never change an existing token's value without the story saying so. |
| `src/components/AppIcon.vue` icon map | Add icons alphabetically by name. |
| `package.json` / `package-lock.json` | Only add what the story needs; exact versions. On conflict, regenerate the lockfile. |
| `README.md` "Decisions" | Append `- LST-NN: <decision>` at the end of the list. |
| `PLAN.md` §2 | Only when the story or user settles a product decision: next free row number. |
| `stories/README.md`, other stories | Don't edit (the orchestrator does), except fixing your own story file when PLAN wins. |

## Readability vs performance

Default to **readable**. Optimise only when both hold:
1. The code is on a **hot path**: rendering a list or picker with hundreds of rows, picker search on every keystroke, grouping on every `liveQuery` emission, share encode when the "Only unticked" box toggles, import validation of 2,000 items.
2. The readable version **measurably** misses a target (Lighthouse Performance ≥ 90, PLAN §15.4) or makes typing/scrolling visibly lag on a mid-range phone with 2,000 items.

When you optimise: isolate it in one named function, comment the measurement (`// Perf: … 120 ms → 15 ms on 2,000 items`), keep a test that pins the behaviour.

Not worth it here: memoising small computeds, virtual scrolling (unless measured), micro-optimising Dexie queries on small tables, avoiding small allocations.

## Consistency

- Copy the patterns in the folder. If existing code breaks a convention, follow the convention and mention it; don't rewrite unrelated code.
- **Import order** (blank line between groups): external packages (`vue`, `dexie`, `zod`) → `@/` aliases → relative. `import type` for type-only imports.
- **Named exports only**; default exports only where tools require them (`.vue` SFCs, config files).
- Formatting is Prettier's job (`npm run format`).

## Self-review checklist (general)

- [ ] Every function readable in one pass; names use the domain words above and carry units.
- [ ] No function does two jobs, nests deeper than 3, or takes more than 4 parameters.
- [ ] Exported symbols have TSDoc; comments explain why or cite PLAN.
- [ ] No magic numbers; every user-facing string is in `copy.ts` and matches PLAN §13.
- [ ] Untrusted input returns `Result`; no swallowed errors; failed writes leave data unchanged.
- [ ] No network calls, no `v-html`, no inline scripts, no logging of user data.
- [ ] Hot files edited by the rules above.
- [ ] Any optimisation isolated, measured and tested.

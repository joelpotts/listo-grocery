# LST-07 · Data foundation

| Field | Value |
|---|---|
| Milestone | M1 Data |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-01 |
| Plan refs | PLAN §4.3, §4.4, §5.1, §5.2, §5.3 (validation, normalisation), §5.4, §6.1, §6.4, §6.5, §13.1, §13.2, §13.3, §7.1 (missing pages), P3, D7, D11, D13 |

## Goal
The framework-free base every data and UI story builds on: the model types and `Result`, the Dexie database, an injectable clock, name normalisation, validation, naming and formatting helpers, the message catalogue `copy.ts`, the `meta` repository, `useLiveQuery`, and undo snapshots with restore. Plus the test helpers that reset the database and fix the clock.

## Spec

### Dependencies
Add `dexie` (runtime) and `fake-indexeddb` (dev): the latest stable release of each at the time of the story, pinned exactly (no `^` or `~`). In `tests/unit/setup.ts` add `import 'fake-indexeddb/auto';`.

"Dev only" anywhere in this story means `if (import.meta.env.DEV)` (true under Vitest and `npm run dev`, false in the production build).

### `src/domain/types.ts`
- Copy the model types from PLAN §5.1 **exactly**: `ID`, `Section`, `Subsection`, `LibraryItem`, `ShoppingList`, `ItemSource`, `ListItem`.
- `Container = { sectionId: ID; subsectionId: ID | null }` (PLAN §6.2). Owned here; LST-08 imports it.
- The read shapes from PLAN §6.1, exactly: `SectionSummary`, `SubsectionNode`, `SectionTree`, `ListSummary`. Owned here; LST-08 and LST-09 import them.
- `Result`, `AppError`, `AppErrorCode` exactly as PLAN §4.3, plus two helpers:
  ```ts
  export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
  export const err = (code: AppErrorCode, message: string, field?: string): Result<never> =>
    ({ ok: false, error: field === undefined ? { code, message } : { code, message, field } });
  ```
- `Theme = 'system' | 'light' | 'dark'` and `ListView = 'grouped' | 'flat'` (PLAN §6.4).

### `src/db/clock.ts`
```ts
export function now(): number;                 // the current clock, Date.now by default
export function setClock(clock: () => number): void;
export function resetClock(): void;             // back to Date.now
```
Every repository uses `now()` for `createdAt`, `updatedAt`, `archivedAt`, `checkedAt` and `meta` timestamps (PLAN §4.3: injected clock). `src/domain` functions never read the clock: they take a `Date` or epoch ms argument.

### `src/db/schema.ts`
- `class ListoDb extends Dexie` with typed tables `sections`, `subsections`, `items`, `lists`, `listItems`, `meta` (`{ key: string; value: unknown }`), database name `listo`, and **exactly** the `version(1).stores({...})` of PLAN §5.2.
- `export const db = new ListoDb();`
- `export const DATA_TABLES = ['sections', 'subsections', 'items', 'lists', 'listItems'] as const;` and `export type DataTableName = (typeof DATA_TABLES)[number];`
- Only files in `src/db` import this module (the LST-01 lint rule blocks components and views).

### `src/domain/normalize.ts`
Exactly PLAN §5.3:
```ts
export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
export const searchKey = (s: string) => nameKey(s).normalize('NFD').replace(/\p{M}/gu, '');
```
`nameKey` keeps accents (D11): `nameKey('Crème')` ≠ `nameKey('Creme')`.

### `src/domain/validation.ts`
```ts
export const MAX_NAME_LENGTH = 80;
export const MAX_NOTE_LENGTH = 200;
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

/** Trims; returns the trimmed name; 'required' ("Enter a name.") when empty, 'too_long' when over 80; errors carry field: 'name'. */
export function validateName(raw: string): Result<string>;
/** Trims; undefined or '' after trimming → ok(undefined); 'too_long' when over 200; errors carry field: 'note'. */
export function validateNote(raw: string | undefined): Result<string | undefined>;
/** Integer in 1–99. */
export function isValidQuantity(value: number): boolean;
/** Rounds, then clamps to 1–99; non-finite numbers → 1 (used by import, PLAN §9.5). */
export function clampQuantity(value: number): number;
/** Cuts a trimmed string to max characters (import truncation, PLAN §9.5). */
export function truncate(value: string, max: number): string;
```
- Inner whitespace is kept as typed; only the ends are trimmed (PLAN §5.3).
- Length counts UTF-16 code units (`string.length`), matching the inputs' `maxlength`.
- Every error from `validateName` has `field: 'name'`; every error from `validateNote` has `field: 'note'`. Repositories return these errors unchanged.
- Error messages come from `copy.ts`. `'required'` → `copy.enterName`; `'too_long'` → `copy.nameTooLong` / `copy.noteTooLong` (PLAN §13.4, D14; inputs use `maxlength`, so these texts appear only for imported data).
- Duplicate checks belong to the repositories (LST-08, LST-09); their message texts are added to `copy.ts` here so the wording lives in one place.

### `src/domain/naming.ts`
```ts
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const; // P3
export function defaultListName(date: Date): string;   // "Shopping 9 Dec", local date, no leading zero
export function firstFreeName(base: string, takenNameKeys: ReadonlySet<string>): string;
```
- `firstFreeName` returns `base` if `nameKey(base)` isn't taken, else the first of `"base (2)"`, `"base (3)"`, … whose `nameKey` isn't taken.
- Long names (PLAN §5.4): if `base + " (n)"` would pass 80 characters, use `base.slice(0, 80 - suffix.length).trimEnd() + suffix`, where `suffix = " (n)"`. The result is never longer than 80.
- Callers pass the taken set (active lists only for list names, D7); `naming.ts` doesn't read the database.

### `src/domain/format.ts`
All strings come from `copy.ts`; dates never use `Intl` (P3). Tests build dates in local time, e.g. `new Date(2026, 11, 9, 12)` (never a `Z` ISO string), so they pass in any time zone.
```ts
export function formatDate(epochMs: number): string;          // "9 Dec 2026" (local time)
export function formatItemCount(count: number): string;       // "No items" · "1 item" · "12 items"
export function formatContents(c: { subsections: number; items: number }): string;
  // "2 subsections · 14 items", "1 subsection", "3 items"; zero parts left out; "Empty" when both are 0 (PLAN §13.2)
export function sourceLabel(source: ItemSource): string;      // subsectionName ?? sectionName (PLAN §7.5.3)
export function sourceLine(sources: readonly ItemSource[]): string; // unique labels in order, joined ", "
export function sourcePath(source: ItemSource): string;       // "Dinner › Risotto", or "Dinner"
```

### `src/domain/copy.ts`
- One exported object `copy` with the area headings, in this order, as comments: `// --- Common ---`, `// --- Library ---`, `// --- Lists ---`, `// --- Shopping ---`, `// --- Archive ---`, `// --- Sharing ---`, `// --- Import ---`, `// --- Backup ---`, `// --- Settings ---`. Strings with values are functions. Later stories append their own strings at the end of their area (feature-development `conventions.md`, hot files).
- Strings added in this story (exact text):

| Key | Area | Text |
|---|---|---|
| `enterName` | Common | `Enter a name.` |
| `nameTooLong` | Common | `Use 80 characters or fewer.` |
| `noteTooLong` | Common | `Use 200 characters or fewer.` |
| `itemCount(n)` | Common | `No items` (0) · `1 item` · `${n} items` |
| `subsectionCount(n)` | Common | `1 subsection` · `${n} subsections` (only called with n > 0) |
| `contentsEmpty` | Common | `Empty` |
| `inCart(n)` | Common | `${n} in cart` |
| `pageNotFound` | Common | `This page doesn't exist.` |
| `goToLists` | Common | `Go to lists` |
| `goToLibrary` | Common | `Go to library` |
| `deletedToast(name)` | Common | `Deleted ${name}` (PLAN §13.4; used by LST-10, LST-11, LST-12, LST-13, LST-26) |
| `listMissing` | Lists | `This list no longer exists.` |
| `sectionMissing` | Library | `This section no longer exists.` |
| `duplicateSection(name)` | Library | `There is already a section called ${name}.` |
| `duplicateSubsection(name)` | Library | `There is already a subsection called ${name} here.` |
| `duplicateItemInSection(name)` | Library | `${name} is already in this section.` |
| `duplicateItemIn(name, containerName)` | Library | `${name} is already in ${containerName}.` (a subsection name, or on Move to… the target section's name, D14) |
| `duplicateListItem(name)` | Lists | `${name} is already on this list.` |
| `defaultListBase(day: number, month: string)` | Lists | `Shopping ${day} ${month}` (`defaultListName` calls it with `date.getDate()` and `MONTHS[date.getMonth()]`) |

- The joiners are exported constants in `format.ts`, not copy: `META_SEPARATOR = ' · '`, `LIST_SEPARATOR = ', '`, `PATH_SEPARATOR = ' › '` (used by `sourcePath` and by LST-08's `seedLibrary` keys).
- Not here: the list card meta line ("6 items · 1 in cart") is `copy.listMeta(itemCount, checkedCount)`, owned by LST-12 (it composes `itemCount` and `inCart` from this table).

### `src/db/metaRepo.ts`
```ts
interface MetaValues {
  theme: Theme; listView: ListView; lastBackupAt: number; firstDataAt: number;
  backupReminderDismissedAt: number; installHintDismissed: boolean; persistRequested: boolean;
}
export type MetaKey = keyof MetaValues;
export type MetaValue<K extends MetaKey> = MetaValues[K];
export const META_DEFAULTS = { theme: 'system', listView: 'grouped' } as const;
export function getMeta<K extends MetaKey>(key: K): Promise<MetaValue<K> | undefined>;
export function setMeta<K extends MetaKey>(key: K, value: MetaValue<K>): Promise<void>;
```
`getMeta` returns `undefined` for a missing key (callers apply `META_DEFAULTS`).

### `src/composables/useLiveQuery.ts`
Exactly the signature of PLAN §6.1. Wraps Dexie `liveQuery`; the ref starts at `initial` (or `undefined`) until the first emission, so `undefined` means "loading" (single-record getters resolve to `null` for a missing record, review decision 1); unsubscribes on `onScopeDispose`; when `deps` change, unsubscribes and subscribes again. An error from the querier leaves the last value in place and is logged with `console.warn` in dev only (the test asserts the warn).

### `src/db/snapshots.ts`
```ts
export type TablesPartial = Partial<{
  sections: Section[]; subsections: Subsection[]; items: LibraryItem[];
  lists: ShoppingList[]; listItems: ListItem[];
}>;
export type TablesIds = Partial<Record<DataTableName, ID[]>>;
export interface Snapshot { label: string; put: TablesPartial; remove?: TablesIds }
export function restoreSnapshot(s: Snapshot): Promise<void>;
```
- Tables whose array is missing or empty are ignored. If no table is left, `restoreSnapshot` resolves at once without opening a transaction (an empty snapshot, such as the one a delete of an unknown id returns, is a no-op).
- Otherwise it runs **one** `rw` transaction over exactly the tables left: first, for each table in `DATA_TABLES` order, `db.<table>.bulkDelete(remove[table])`; then, for each table in `DATA_TABLES` order, `db.<table>.bulkPut(put[table])`. Records come back identical (same IDs, order values, timestamps).
- If any call rejects, the transaction aborts, nothing changes and the promise rejects with that error.

### Test helpers (`tests/unit/helpers/db.ts`)
```ts
export async function resetDb(): Promise<void>;          // db.delete(), then db.open()
export function fixedClock(startMs: number): { now: () => number; advance(ms: number): void };
  // calls setClock(...) with the returned now; tests call resetClock() in afterEach
```
Later stories add builders in `tests/unit/helpers/builders.ts` (LST-08, LST-09); don't create that file here.

### Existing code to build on
LST-01: Vite + TS strict project, `@/` alias, Vitest node/happy-dom projects with `tests/unit/setup.ts`, ESLint rule forbidding `dexie` and `@/db/schema` in components and views.

### As built in LST-01 (read before starting)
- Installed versions are recent majors: Vue 3.5, **Vue Router 5**, **Pinia 4**, **Vite 8**, **TypeScript 6**, **ESLint 10**, **Vitest 5**, Playwright 1.66, happy-dom 21. Exact versions are pinned in `package.json`; check that package's current docs, not older ones.
- `src/router.ts` exports `routes` (array of `RouteRecordRaw`) and `router` (`createWebHistory()`); `App.test.ts` builds its own router from `routes` with `createMemoryHistory()` and waits one tick after `router.isReady()` for the lazy view.
- `tsconfig.json` maps `"@/*": ["./src/*"]` (TypeScript 6 needs the `./`). `vitest.config.ts` imports `./vite.config.ts` with the extension and uses the `verbose` reporter so the `unit` / `dom` project names show.

### Out of scope
- `libraryRepo` (LST-08), `listsRepo`, `merge.ts`, `grouping.ts` (LST-09), `firstData.ts` and `navigator.storage.persist()` (LST-08), backup (LST-20), sharing (LST-16).
- Any UI. `useTheme` (LST-02) uses `metaRepo` from here.
- Strings for other areas: each later story adds its own to `copy.ts`. `copy.listMeta` belongs to LST-12 (review decision 7).

## Acceptance criteria
- [ ] `nameKey` trims, collapses inner whitespace runs to one space and lower-cases; keeps accents (`'Crème'` vs `'Creme'` differ); `searchKey('Crème fraîche')` equals `searchKey('creme fraiche')` — `tests/unit/domain/normalize.test.ts`
- [ ] `validateName`: `''` and `'   '` → `required` with `"Enter a name."` and `field: 'name'`; 1 char ok; 79 and 80 chars ok; 81 → `too_long`; `'  Rice  '` → `'Rice'`; `'Chicken  stock'` keeps both spaces — `tests/unit/domain/validation.test.ts` (table-driven)
- [ ] `validateNote`: `undefined`, `''`, `'  '` → `ok(undefined)`; 199 and 200 ok; 201 → `too_long` with "Use 200 characters or fewer." and `field: 'note'`; `validateName` 81 → "Use 80 characters or fewer." with `field: 'name'` — same file
- [ ] `isValidQuantity` false for 0, 100, 1.5, NaN; true for 1 and 99. `clampQuantity`: 0 → 1, 1 → 1, 99 → 99, 100 → 99, 2.4 → 2, 2.5 → 3, NaN → 1, Infinity → 1 — same file
- [ ] `defaultListName(new Date(2026, m, d, 12))` for the 1st and the 10th of every month gives "Shopping 1 Jan" … "Shopping 10 Dec" (no "Sept") — `tests/unit/domain/naming.test.ts`
- [ ] `firstFreeName`: free base → base; taken → "(2)"; "(2)" also taken → "(3)"; case-insensitive clash ("shopping 9 dec" taken) → "(2)"; an 80-char base gives a 80-char result ending in " (2)"; a 78-char base gives ≤ 80 chars — same file
- [ ] `formatDate(new Date(2026, 11, 9, 12).getTime())` → "9 Dec 2026" and `new Date(2027, 0, 31, 23, 30)` → "31 Jan 2027"; `formatItemCount` 0/1/12; `formatContents` for (0,0) "Empty", (0,3) "3 items", (1,0) "1 subsection", (2,14) "2 subsections · 14 items"; `sourceLine` de-duplicates labels and keeps order ("Risotto, Pasta"); `sourcePath` with and without subsection — `tests/unit/domain/format.test.ts`
- [ ] Every string in the copy table above matches exactly — `tests/unit/domain/copy.test.ts`
- [ ] The Dexie schema has database name `listo`, version 1 and the exact stores string of PLAN §5.2 — `tests/unit/db/schema.test.ts` (reads `db.verno`, `db.name` and each table's `schema.primKey`/indexes)
- [ ] `getMeta` returns `undefined` for unset keys; `setMeta` then `getMeta` round-trips each key type — `tests/unit/db/metaRepo.test.ts`
- [ ] `useLiveQuery` is `undefined` (or `initial`) before the first emission, then the query result; updates after a write; re-subscribes when a `deps` ref changes; stops updating after the effect scope is disposed; a querier that throws keeps the last value and calls `console.warn` once (spied) — `tests/unit/composables/useLiveQuery.test.ts`
- [ ] `restoreSnapshot` brings back deleted records deep-equal (IDs, order, timestamps) across two tables and removes the `remove` IDs; `{ label: '', put: {} }` and `{ label: 'x', put: { sections: [] } }` resolve and change nothing — `tests/unit/db/snapshots.test.ts`
- [ ] Failure: with a snapshot that puts one section and one list, `vi.spyOn(db.lists, 'bulkPut').mockRejectedValueOnce(new Error('boom'))` (called after `db.sections.bulkPut`) makes `restoreSnapshot` reject with that error and leaves `sections` and `lists` deep-equal to before — same file
- [ ] `resetDb` leaves all six tables empty; `fixedClock(…).advance(1000)` moves `now()` by 1,000 ms; `resetClock` restores `Date.now` — `tests/unit/helpers/db.test.ts`
- [ ] `npm run lint && npm run typecheck && npm run test` pass

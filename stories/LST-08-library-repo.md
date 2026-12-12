# LST-08 · Library repository

| Field | Value |
|---|---|
| Milestone | M1 Data |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-07 |
| Plan refs | PLAN §5.1, §5.2, §5.3, §6.1, §6.2, §6.5, §7.2, §7.3, §7.10, D2, D8, D11, D13, P15, §4.3, §15.1 |

## Goal
All reads and writes of the library (sections, subsections, library items) go through one tested module, `src/db/libraryRepo.ts`. The Library and Section screens (LST-10, LST-11), the picker (LST-14), sharing (LST-16) and import (LST-17) build on it.

## Spec

### Files
- `src/db/libraryRepo.ts`: the functions below.
- `src/db/firstData.ts`: `noteFirstData()` (owned here; LST-09, LST-17 and LST-20 call it too).
- No new `copy.ts` strings: the Library strings (`duplicateSection`, `duplicateSubsection`, `duplicateItemInSection`, `duplicateItemIn`) and `Container` come from LST-07.
- `tests/unit/db/libraryRepo.test.ts`, `tests/unit/db/firstData.test.ts`.
- `tests/unit/helpers/builders.ts`: `seedLibrary(...)` (LST-09 adds `seedList` to the same file).

### Write API (copied from PLAN §6.2; must match)
```ts
createSection(input: { name: string; note?: string }): Promise<Result<Section>>;
updateSection(id: ID, input: { name: string; note?: string }): Promise<Result<Section>>;
deleteSection(id: ID): Promise<Snapshot>;                 // cascade
reorderSections(orderedIds: ID[]): Promise<void>;
sortSectionsAZ(): Promise<void>;
countSectionContents(id: ID): Promise<{ subsections: number; items: number }>;

createSubsection(sectionId: ID, input: { name: string; note?: string }): Promise<Result<Subsection>>;
updateSubsection(id: ID, input: { name: string; note?: string }): Promise<Result<Subsection>>;
deleteSubsection(id: ID): Promise<Snapshot>;              // cascade
reorderSubsections(sectionId: ID, orderedIds: ID[]): Promise<void>;

type Container = { sectionId: ID; subsectionId: ID | null };
createItem(container: Container, input: { name: string; note?: string }): Promise<Result<LibraryItem>>;
updateItem(id: ID, input: { name: string; note?: string }): Promise<Result<LibraryItem>>;
moveItem(id: ID, target: Container, input?: { name: string; note?: string }): Promise<Result<Snapshot>>; // D14: optional rename in the same transaction; duplicate name in target → 'duplicate'
deleteItem(id: ID): Promise<Snapshot>;
reorderItems(container: Container, orderedIds: ID[]): Promise<void>;
sortItemsAZ(container: Container): Promise<void>;          // subsection menu
sortSectionItemsAZ(sectionId: ID): Promise<void>;          // section menu: direct items + each subsection's items (D8)
```

### Read API (for `useLiveQuery`, PLAN §6.1)
```ts
getSectionsWithCounts(): Promise<SectionSummary[]>;          // sections by order; itemCount = direct + subsection items
getSectionTree(sectionId: ID): Promise<SectionTree | null>;  // null when the section doesn't exist; items and subsections by order, each subsection's items by order
getLibraryTree(): Promise<SectionTree[]>;                    // every section as a tree, sections by order
getSubsectionNode(subsectionId: ID): Promise<(SubsectionNode & { sectionName: string }) | null>; // the subsection, its items by order and its section's current name; null when missing
findSectionByName(name: string): Promise<Section | null>;   // the section whose nameKey equals nameKey(name), else null
findSubsectionByName(sectionId: ID, name: string): Promise<Subsection | null>; // same, among that section's subsections
```
`SectionSummary`, `SubsectionNode`, `SectionTree` are the PLAN §6.1 shapes from `src/domain/types.ts` (LST-07). Single-record getters resolve to `null` for a missing id; `useLiveQuery` gives `undefined` only while loading (review decision 1). `getSubsectionNode` is used by sharing (LST-16) and the picker (LST-14); the two `find…ByName` functions by the importer's clash check (LST-17). Direct items are queried with `where('sectionId').equals(id).filter(i => i.subsectionId === null)` (PLAN §5.2: `null` is not indexed).

### Rules
- **Validation** uses LST-07's `validateName` / `validateNote` (PLAN §5.3): names trimmed, 1–80 chars; notes trimmed, 0–200, empty → `undefined`. An empty name returns `{ ok: false, error: { code: 'required', message: 'Enter a name.', field: 'name' } }`. Other validation errors are whatever `validateName` (`field: 'name'`) / `validateNote` (`field: 'note'`) return, unchanged.
- **Check order** for create, update and `moveItem`: the record (and for `moveItem` the target container) exists → `validateName` → `validateNote` → duplicate. The first failure is returned.
- **No-op updates:** when the validated name and note are identical (exact strings) to the stored ones, `update*` writes nothing and returns `ok` with the stored record (`updatedAt` unchanged).
- **Uniqueness by `nameKey`** (case-insensitive, accents kept, D11). Error code `'duplicate'`, `field: 'name'`, messages exactly (PLAN §5.3):

  | Case | Message |
  |---|---|
  | Section name taken by another section | `There is already a section called Dinner.` |
  | Subsection name taken in the same section | `There is already a subsection called Risotto here.` |
  | Item name taken in a section's direct items | `Rice is already in this section.` |
  | Item name taken in a subsection | `Rice is already in Risotto.` |
  | `moveItem` to a subsection that has the name | `Rice is already in Pasta.` (the target subsection's name) |
  | `moveItem` to a section's direct items that have the name | `Rice is already in Breakfast.` (the target section's name) |

  The name in the message is the **stored** name of the record that clashes (user decisions after LST-10 and LST-13); the container name is the stored name too. Updating a record to its own name (or a case change of it) is not a duplicate.
- **Missing records:** create/update/move on an id or container that doesn't exist return `{ ok: false, error: { code: 'not_found', message: '' } }`. A container whose `subsectionId` belongs to a different section than its `sectionId` counts as missing. `delete*` on a missing id return the empty snapshot `{ label: '', put: {} }` and change nothing. `countSectionContents` on a missing id returns `{ subsections: 0, items: 0 }`.
- **Order** (PLAN §5.3): new records get `order = max(order of siblings) + 1`, `0` when there are none. Siblings: sections; subsections of one section; items of one container.
- **Timestamps:** `createdAt = updatedAt = now()` on create; `updatedAt = now()` on update and move. `now()` comes from `src/db/clock.ts` (LST-07). IDs: `crypto.randomUUID()`.
- **Reorder:** `orderedIds` must contain exactly the ids of the siblings (same set, no extras, no missing); otherwise throw `RangeError('reorderSections: orderedIds must match the siblings')` (function name per function). Rewrites `order` as 0…n−1 in one transaction. `updatedAt` is not changed by reordering or sorting.
- **Sort A–Z:** `a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })`, ties keep their current order; rewrites `order` 0…n−1 in one transaction. `sortSectionsAZ` sorts sections. `sortItemsAZ(container)` sorts one container. `sortSectionItemsAZ(sectionId)` sorts the section's direct items **and** the items of each of its subsections; subsection order doesn't change (D8). No snapshot, no undo (D2, D11); the UI shows no toast (D13).
- **Cascade deletes** (one transaction across the touched tables): section → its subsections and all its items; subsection → its items. Library deletes never touch `lists`/`listItems`. Call order (part of the spec; the failure test stubs the last call): `deleteSection` reads the records, then `db.items.bulkDelete(itemIds)`, `db.subsections.bulkDelete(subsectionIds)`, `db.sections.delete(id)`; `deleteSubsection`: `db.items.bulkDelete(itemIds)`, then `db.subsections.delete(id)`.
- **Snapshots** (PLAN §6.5, `Snapshot` from LST-07's `snapshots.ts`):

  | Function | `label` | `put` | `remove` |
  |---|---|---|---|
  | `deleteSection` | section name | the section, its subsections, all its items (records exactly as they were) | — |
  | `deleteSubsection` | subsection name | the subsection and its items | — |
  | `deleteItem` | item name | the item | — |
  | `moveItem` | item name | the item as it was before the move (old `sectionId`, `subsectionId`, `order`, `updatedAt`) | — |

  `restoreSnapshot` (LST-07) puts them back with the same IDs, order values and timestamps.
- **`moveItem`** (one transaction; checks in the order above):
  - To another container: appends at the end of the target (`order = max + 1`, P15), sets `updatedAt = now()`; the source container keeps its gaps. With `input` (D14) the new name and note are validated and saved in the same write; the duplicate check uses the new (or, without `input`, the current) name against the target's items. Any error → nothing saved (neither the move nor the rename). Returns `ok` with the snapshot of the record as it was (old container, order, name, note, `updatedAt`).
  - To its current container with `input` that changes the name or note: acts like `updateItem` (duplicate check against its own container, excluding itself; `order` unchanged) and returns `ok` with the snapshot of the record as it was.
  - To its current container without `input`, or with `input` equal to the stored name and note: no write; returns `ok({ label: <item name>, put: {} })`.
- **First data:** every successful `createSection`, `createSubsection` and `createItem` calls `noteFirstData()` after its write has committed (outside the transaction). `noteFirstData` is idempotent, so it is called on every create, not only the first.

### `src/db/firstData.ts`
```ts
/** Records the first saved data and asks for persistent storage once (PLAN §6.2, D6). */
export async function noteFirstData(): Promise<void>;
```
1. If `meta.firstDataAt` is unset, set it to `now()`.
2. If `meta.persistRequested` is unset: if `typeof navigator !== 'undefined' && navigator.storage?.persist` exists, `await` it inside `try/catch` (a rejection is swallowed); then, whether it resolved, rejected or didn't exist, set `persistRequested = true`.
3. Once both keys are set, a call reads them and writes nothing. Concurrent calls may both run step 2 at most once each; tests call it sequentially.

### Test builder (`tests/unit/helpers/builders.ts`)
```ts
type LibrarySeed = Record<string, string[] | Record<string, string[]>>;
// seedLibrary({ Breakfast: ['Oats'], Dinner: { Risotto: ['Rice', 'Chicken stock', 'Parmesan'], Pasta: ['Spaghetti', 'Parmesan'] } })
// A string[] value = the section's direct items; an object = subsections (use key '' for direct items alongside subsections).
export async function seedLibrary(seed: LibrarySeed): Promise<{ sections: Record<string, Section>; subsections: Record<string, Subsection>; items: LibraryItem[] }>;
```
- Built with `createSection`, `createSubsection`, `createItem` above, in object order; a `Result` error (e.g. a duplicate name) throws `Error('seedLibrary: <message>')`.
- `sections` is keyed by section name; `subsections` by `"<section> › <subsection>"` (`PATH_SEPARATOR` from LST-07), e.g. `subsections['Dinner › Risotto']`; `items` in creation order.
- Because it goes through the repos, it sets `meta.firstDataAt`; in Node `navigator.storage` is absent, so `persistRequested` becomes `true` without a call. Tests asserting on `firstDataAt` seed after `fixedClock(...)`.

### Existing code to build on
Planned in LST-07: `db` (`src/db/schema.ts`), `now()` / `setClock` (`src/db/clock.ts`), `Result`, `AppError`, model types, `Container` and the read shapes (`src/domain/types.ts`), `nameKey` (`normalize.ts`), `validateName` / `validateNote` (`validation.ts`), `getMeta` / `setMeta` (`metaRepo.ts`), `Snapshot` / `restoreSnapshot` (`snapshots.ts`), `copy` (`copy.ts`, including the Library duplicate strings), `PATH_SEPARATOR` (`format.ts`), `resetDb()` / `fixedClock()` (`tests/unit/helpers/db.ts`).

### Out of scope
- Any UI (LST-10, LST-11), the picker (LST-14).
- Lists (LST-09); library deletes never touch them.
- Share encode/import (LST-16, LST-17), backup (LST-20).
- Moving a subsection to another section (PLAN §3.2).

## Acceptance criteria
- [ ] `createSection` with " Dinner " stores "Dinner", `order` 0, `createdAt = updatedAt = now`; a second section gets `order` 1 — `libraryRepo.test.ts`
- [ ] Names of 80 characters are accepted; empty and whitespace-only names return `required` with "Enter a name."; notes of 200 characters are kept, notes of "  " are stored as `undefined` — `libraryRepo.test.ts` (it.each)
- [ ] Duplicates return `duplicate` with each exact message in the table: section "dinner" vs "Dinner"; subsection in the same section (but the same name in another section is allowed); item in direct items vs in a subsection (but "Rice" in Risotto and "Rice" in Pasta both succeed); "Crème" and "Creme" are **not** duplicates (D11) — it.each
- [ ] Renaming a section to "DINNER" when it is "Dinner" succeeds — test
- [ ] create/update/move on unknown ids return `not_found`; moving to `{ sectionId: breakfast, subsectionId: risotto }` (a subsection of Dinner) returns `not_found`; deleting an unknown id returns `{ label: '', put: {} }` and changes no table — test
- [ ] Check order: `updateItem(unknownId, { name: '' })` → `not_found`; `createItem(risotto, { name: '', note: 'x'.repeat(201) })` → `required` (`field: 'name'`); `createItem(risotto, { name: 'Rice', note: 'x'.repeat(201) })` with Rice already there → `too_long` (`field: 'note'`), not `duplicate` — test
- [ ] `updateSection(dinner.id, { name: 'Dinner' })` with no note change writes nothing: `updatedAt` stays the seeded value after `fixedClock.advance(1000)` — test
- [ ] `deleteSection` removes the section, its 2 subsections and 5 items (seed "Dinner" from the builder example) and nothing in `lists`/`listItems`; `restoreSnapshot` brings back records deep-equal to before (ids, order, timestamps) — test
- [ ] `deleteSubsection` and `deleteItem` cascade and restore the same way — test
- [ ] A failure part-way through `deleteSection` (`vi.spyOn(db.sections, 'delete').mockRejectedValueOnce(new Error('boom'))`, called after the items and subsections were deleted) rejects with that error and leaves `sections`, `subsections` and `items` deep-equal to before — test
- [ ] `moveItem` of Rice to Risotto (its own container) with no `input` returns `ok({ label: 'Rice', put: {} })` and writes nothing; with `{ name: 'Arborio rice' }` it renames in place (order unchanged) and its snapshot restores the old name; with `{ name: 'Parmesan' }` it returns `duplicate` "Parmesan is already in Risotto." — test
- [ ] `moveItem(id, pasta, { name: 'Parmesan' })` when Pasta already has "Parmesan" returns `duplicate` and leaves the item in Risotto with its old name; `moveItem(id, pasta, { name: 'Arborio rice', note: 'Carnaroli works' })` moves and renames in one write, and its snapshot restores name, note, container and order — test
- [ ] `moveItem` of "Rice" from Risotto to Pasta appends it with `order = max + 1`, returns a snapshot; restoring it puts "Rice" back in Risotto with its old `order`; moving "Parmesan" into Pasta (which has Parmesan) returns `duplicate` "Parmesan is already in Pasta." and changes nothing; moving to a section's direct items with "Rice" returns "Rice is already in Breakfast." — test
- [ ] `reorderSections` / `reorderSubsections` / `reorderItems` rewrite order 0…n−1; a wrong id set throws `RangeError` and changes nothing — test
- [ ] `sortSectionsAZ` on ["dinner", "Breakfast", "item 10", "item 2"] gives Breakfast, dinner, item 2, item 10; `sortSectionItemsAZ` sorts direct items and each subsection's items but keeps subsection order (D8); `sortItemsAZ` touches only its container; none change `updatedAt` — test
- [ ] `getSectionsWithCounts` returns sections by order with `itemCount` = direct + subsection items (Dinner from the builder: 5); `getSectionTree` returns items and subsections by order and `null` for an unknown id; `getSubsectionNode(risotto.id)` returns Risotto with its 3 items by order and `sectionName` "Dinner", `null` for an unknown id; `findSectionByName(' DINNER ')` returns Dinner, `findSectionByName('Dînner')` returns `null`; `findSubsectionByName(dinner.id, 'risotto')` returns Risotto and `null` in Breakfast; `getLibraryTree` returns every section; `countSectionContents` returns `{ subsections: 2, items: 5 }` for Dinner — test
- [ ] `noteFirstData` sets `firstDataAt` once (a second call after `advance(1000)` keeps the first value); with a stubbed `navigator.storage.persist` (`vi.stubGlobal`) it is called once across three calls; when `persist` rejects, or `navigator.storage` is missing, it doesn't throw and `persistRequested` is `true` — `firstData.test.ts`
- [ ] The first `createSection` sets `meta.firstDataAt` to the fixed clock time; a later `createItem` at a later time leaves it unchanged; `createSection({ name: '' })` (`required`) on an empty database doesn't set it — test
- [ ] `seedLibrary` builds the example seed with the expected names, containers and order, keys `subsections['Dinner › Risotto']`, and throws on `{ Dinner: ['Rice', 'rice'] }` — test
- [ ] `npm run lint && npm run typecheck && npm run test` pass

# LST-09 · Lists repository, merge and grouping

| Field | Value |
|---|---|
| Milestone | M1 Data |
| Size | **L** |
| Model | **Opus 5.5** (merge rules and multi-table snapshots: a wrong-but-green result loses or corrupts list data) |
| Depends on | LST-07, LST-08 |
| Plan refs | PLAN §5.1–§5.4, §6.1, §6.3, §6.5, §7.4, §7.5.3, §7.5.4, §7.6, §7.8, §7.10, D2, D3, D7, D11, P10, P11, P12, §15.1 |

## Goal
Everything that changes a shopping list goes through `src/db/listsRepo.ts`, with the merge rule (one line per name, sources added, quantity never changed by a merge) in pure `src/domain/merge.ts` and the Grouped/Flat view model in pure `src/domain/grouping.ts`. Every list screen (LST-12, LST-13, LST-14, LST-15, LST-26) and import (LST-17) build on it.

## Spec

### Files
- `src/domain/merge.ts`, `src/domain/grouping.ts` (pure: no Vue, no Dexie, no `Date.now()`).
- `src/db/listsRepo.ts`.
- `tests/unit/domain/merge.test.ts`, `tests/unit/domain/grouping.test.ts`, `tests/unit/db/listsRepo.test.ts`.
- `tests/unit/helpers/builders.ts`: add `seedList(...)` next to LST-08's `seedLibrary`.
- `src/domain/copy.ts`: add `copy.otherGroup` = `"Other"` in the `// --- Lists ---` group.

### `src/domain/merge.ts`
```ts
/** True when both sources name the same section and subsection (exact strings). */
export function sourcesEqual(a: ItemSource, b: ItemSource): boolean;

export interface MergeInput { note?: string; sources?: readonly ItemSource[] }

/** PLAN §5.3 + P21: merge an incoming add into the existing list item. Never mutates its arguments. */
export function mergeIntoExisting(existing: ListItem, incoming: MergeInput, now: number): ListItem;

/** True when mergeIntoExisting would change anything other than updatedAt (P21). */
export function mergeChangesItem(existing: ListItem, incoming: MergeInput): boolean;
```
- `quantity`, `checked`, `checkedAt`, `name`, `nameKey`, `order`, `id`, `createdAt` don't change.
- Each source of `incoming.sources`, in order, is appended to `sources` unless an equal source (`sourcesEqual`) is already there (including one appended earlier in the same call).
- `note`: the existing note is kept, unless it is `undefined` and `incoming.note` is a non-empty string; then `incoming.note` is used.
- When nothing changes (`mergeChangesItem` is false), `mergeIntoExisting` returns the **same** `existing` object (callers test `result === existing` and skip the write). Otherwise it returns a new object with `updatedAt = now`.
- Callers with one source pass `{ sources: [source] }`; ad-hoc adds pass `{}`. LST-17 and LST-20 use the same input for import and backup merges.

### `src/domain/grouping.ts` (signature from PLAN §7.5.4; must match)
```ts
export interface ItemGroup { key: string; title: string; items: ListItem[] }
export function groupListItems(items: ListItem[], sectionsInOrder: Pick<Section,'name'>[]): ItemGroup[];
```
- Each item goes under the `sectionName` of its **first** source. A group matches a library section when `nameKey(source.sectionName) === nameKey(section.name)`.
- Order: matched groups in `sectionsInOrder` order (title = the library section's current name, key `section:<nameKey>`); then orphan groups (no current section with that `nameKey`), title = the saved `sectionName` of the first item in that group by `order`, key `orphan:<nameKey>` (D3), sorted by title with `a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true })`; then the ad-hoc items in one group, key `other`, title `copy.otherGroup` ("Other").
- Within a group, items by `order` (the list's own order, D11). Empty groups are not returned.
- Flat view needs no function: items sorted by `order`.

### `src/db/listsRepo.ts` (write API copied from PLAN §6.3; must match)
```ts
createList(): Promise<ShoppingList>;                       // default name (§5.4), order = end of active
renameList(id: ID, name: string): Promise<Result<ShoppingList>>;
reorderLists(orderedActiveIds: ID[]): Promise<void>;
deleteList(id: ID): Promise<Snapshot>;                     // cascade
archiveList(id: ID): Promise<Snapshot>;                    // status 'archived', archivedAt = now
restoreList(id: ID): Promise<ShoppingList>;                // active, order = end, checked states kept
duplicateList(id: ID): Promise<ShoppingList>;              // P12: default name, unticked, qty/notes/sources kept

type AddResult =
  | { kind: 'added'; item: ListItem }
  | { kind: 'merged'; item: ListItem; existingSourceLabel?: string }; // for the toast text
addAdHocItem(listId: ID, name: string): Promise<Result<AddResult>>;
addLibraryItem(listId: ID, libraryItemId: ID): Promise<Result<AddResult>>;
addSubsection(listId: ID, subsectionId: ID): Promise<{ added: number; merged: number; subsectionName: string }>;

changeQuantity(listItemId: ID, delta: 1 | -1): Promise<ListItem>;   // clamps to 1–99
updateListItem(id: ID, input: { name: string; note?: string; quantity: number }): Promise<Result<ListItem>>;
setChecked(id: ID, checked: boolean): Promise<void>;       // sets/clears checkedAt
reorderListItems(listId: ID, orderedIds: ID[]): Promise<void>;
deleteListItem(id: ID): Promise<Snapshot>;
```
Read API (for `useLiveQuery`):
```ts
getActiveLists(): Promise<ListSummary[]>;     // status 'active', by order
getArchivedLists(): Promise<ListSummary[]>;   // status 'archived', newest archivedAt first
getList(id: ID): Promise<ShoppingList | null>;  // null when the list doesn't exist (review decision 1)
getListItems(listId: ID): Promise<ListItem[]>; // by order; [] for an unknown list
findActiveListByName(name: string): Promise<ShoppingList | null>; // the active list whose nameKey equals nameKey(name) (D7), else null; for LST-17's clash check
```
`ListSummary` = PLAN §6.1 (`itemCount`, `checkedCount`).

### Unknown ids and archived lists
- Functions returning a `Snapshot` (`deleteList`, `archiveList`, `deleteListItem`) return the empty snapshot `{ label: '', put: {} }` and write nothing for an unknown id; so does `archiveList` on a list that is already archived.
- `restoreList`, `duplicateList`, `changeQuantity`, `setChecked` throw `Error('<function name>: not found')` for an unknown id (the UI only calls them on records it shows). `restoreList` on an active list returns it unchanged (no write).
- `addSubsection` throws `Error('addSubsection: not found')` for an unknown list or subsection and `Error('addSubsection: list is archived')` for an archived list.
- On an item of an archived list: `updateListItem` returns `invalid` (message `""`); `changeQuantity` and `setChecked` throw `Error('<function name>: list is archived')` (the archived view is read-only).
- Functions returning `Result` check in this order: record exists (`not_found`, message `""`) → list is active (`invalid`, message `""`) → field validation → duplicate.

### Rules per function
| Function | Behaviour |
|---|---|
| `createList` | name = `firstFreeName(defaultListName(new Date(now())), nameKeys of active lists)` (D7: archived lists don't count); `status 'active'`, `order` = max active order + 1 (0 when none); calls `noteFirstData()` (LST-08). |
| `renameList` | `validateName` (errors `field: 'name'`); empty → `required` "Enter a name."; no uniqueness check (PLAN §5.3); unknown id → `not_found`. Works on active and archived lists. Same name (exact string) → no write, returns the stored list; else `updatedAt = now`. |
| `reorderLists` | ids must be exactly the active lists, else `RangeError`; rewrites active `order` 0…n−1. |
| `deleteList` | one transaction: reads the list and its items, then `db.listItems.bulkDelete(itemIds)`, then `db.lists.delete(id)`. Snapshot `label` = list name, `put` = the list and all its items as they were. Works for active and archived lists. |
| `archiveList` | `status 'archived'`, `archivedAt = now`, `updatedAt = now`; `order` unchanged. Snapshot `label` = list name, `put` = the list record before the change (so Undo puts it back active at its old `order`, P10, §7.6). |
| `restoreList` | `status 'active'`, `archivedAt` removed, `order` = max active order + 1, `updatedAt = now`; list items untouched (checked states kept). No snapshot. |
| `duplicateList` | one transaction: `db.lists.add(newList)`, then `db.listItems.bulkAdd(copies)`. New list named `firstFreeName(defaultListName(new Date(now())), active nameKeys)`, `order` = end of active; each item copied in `order` with a new id, same name/nameKey/note/quantity/sources/order, `checked: false`, no `checkedAt`, `createdAt = updatedAt = now`. Works from active and archived lists (P12). Calls `noteFirstData()` after commit. |
| `addAdHocItem` | `validateName` (empty → `required`); unknown list → `not_found`; archived list → `invalid` (message `""`). Existing `nameKey` on the list → `mergeIntoExisting(existing, {})` (nothing changes, so no write) → `{ kind: 'merged', item, existingSourceLabel }`; else new item: quantity 1, `checked: false`, `sources: []`, `order` = end → `{ kind: 'added' }` and `noteFirstData()` after commit. |
| `addLibraryItem` | unknown list or library item → `not_found`; archived list → `invalid`. Source = `{ sectionName, subsectionName? }` from the library item's **current** section and subsection names (subsectionName omitted for direct items). Merge by `nameKey` with `{ note: libraryItem.note, sources: [source] }` (written only when it changes, P21), or add with quantity 1, the item's note, `sources: [source]`, and `noteFirstData()` after commit. |
| `addSubsection` | one transaction; every item of the subsection in its order, each like `addLibraryItem` (new items get `order` = max + 1 + their index among the new ones); writes `db.listItems.bulkAdd(newItems)`, then `db.listItems.bulkPut(changedItems)` (each call skipped when its array is empty). `merged` counts every existing match, changed or not. Returns counts and the subsection name. Empty subsection → `{ added: 0, merged: 0, subsectionName }`. Calls `noteFirstData()` after commit when `added > 0`. Errors: see above. |
| `changeQuantity` | `delta` other than ±1 throws `RangeError`; result clamped to 1–99; at a limit nothing is written and the item is returned unchanged. |
| `updateListItem` | Checks in order: item exists; list active; `validateName` (`field: 'name'`); `validateNote` (`field: 'note'`; `undefined` or `''` clears the note); quantity an integer 1–99 else `invalid` (message `""`, `field: 'quantity'`); name `nameKey` taken by **another** item on the list → `duplicate` "Rice is already on this list." (`field: 'name'`). Recomputes `nameKey`. Name, note and quantity identical to the stored ones → no write, returns the stored item; else `updatedAt = now`. Sources unchanged. |
| `setChecked` | `checked = true` sets `checkedAt = now`; `false` removes `checkedAt`; `updatedAt = now`. Setting the state it already has writes nothing. |
| `reorderListItems` | ids must be exactly the list's items, else `RangeError`; rewrites `order` 0…n−1. |
| `deleteListItem` | Snapshot `label` = item name, `put` = the item. |

- `existingSourceLabel` = `sourceLabel(existing.sources[0])` (LST-07 `format.ts`: `subsectionName ?? sectionName`) of the existing item **before** the merge; `undefined` when the existing item had no sources.
- Every multi-table write is one Dexie transaction. The call orders named in the table are part of the spec (failure tests stub them).
- **First data:** every function that creates a record (`createList`, `duplicateList`, an add that returns `added`, `addSubsection` with `added > 0`) calls LST-08's `noteFirstData()` after its write has committed. It is idempotent.
- **Merges write only what changes (P21):** an add that merges without changing the item writes nothing and leaves `updatedAt` as it was.

### Test builder
```ts
// seedList('Shopping 9 Dec', [{ name: 'Rice', quantity: 2, sources: [{ sectionName: 'Dinner', subsectionName: 'Risotto' }] }, { name: 'Batteries', note: 'AA' }])
export async function seedList(name: string, items: Array<{ name: string; note?: string; quantity?: number; checked?: boolean; sources?: ItemSource[] }>, opts?: { status?: 'active' | 'archived' }): Promise<{ list: ShoppingList; items: ListItem[] }>;
```
- Writes directly with `db` (it must create archived lists and ticked items, which the repo can't), in one transaction; doesn't call `noteFirstData`.
- The list: new id, the name verbatim, `status` (default `'active'`), `order` = max `order` of lists with the same status + 1 (0 when none), `createdAt = updatedAt = now()`, `archivedAt = now()` when archived.
- Items: new ids, names verbatim, `nameKey` computed, `order` 0…n−1, `quantity` default 1, `sources` default `[]`, `checked` default `false`, `checkedAt = now()` when checked, `createdAt = updatedAt = now()`.
- Two items with the same `nameKey` throw `Error('seedList: duplicate item <name>')`.

### Existing code to build on
Planned in LST-07: `db`, `now()`/`setClock`, types, `Result`, `nameKey`, `validateName`/`validateNote`, `defaultListName`/`firstFreeName`, `sourceLabel`, `Snapshot`/`restoreSnapshot`, `copy`, `resetDb`/`fixedClock`. Planned in LST-08: `noteFirstData()`, `seedLibrary`, `getSectionTree`, `getSubsectionNode`.

### Out of scope
- UI (LST-12, LST-13, LST-14, LST-15, LST-26); toasts and undo wiring (LST-05).
- Import merges (LST-17) and backup merges (LST-20) — they reuse `mergeIntoExisting` / `mergeChangesItem`.

## Acceptance criteria
- [ ] `mergeIntoExisting`: quantity 2 and `checked: true` stay; a new source is appended; `{ sources: [Pasta, Risotto, Pasta] }` onto [Risotto] gives [Risotto, Pasta]; an existing note "Arborio" is kept when the incoming note is "Carnaroli"; an empty existing note takes "Carnaroli"; `updatedAt` = the given `now` when something changed; with nothing to change it returns the same object (`toBe(existing)`); the arguments are unchanged (deep-equal to a `structuredClone` taken before) — `merge.test.ts`
- [ ] `mergeChangesItem` is false for `{}`, and when every source is already present and the note can't fill; true otherwise — `merge.test.ts`
- [ ] Grouping with library order [Breakfast, Dinner] and items Oats (Breakfast), Rice (Dinner › Risotto), Parmesan (sources Dinner › Risotto then Breakfast), Lemons (orphan "Fruit/Veg"), Bread (orphan "Bakery"), Batteries (ad hoc), Basil (source "dinner") gives groups Breakfast [Oats], Dinner [Rice, Parmesan, Basil by order], Bakery, Fruit/Veg, Other [Batteries] — `grouping.test.ts`
- [ ] Within a group items follow `order` after a Flat-view reorder (D11); empty groups are omitted; "Other" is last even when it's the only group — test
- [ ] `createList` with `fixedClock(new Date(2026, 11, 9, 12).getTime())` names "Shopping 9 Dec" and sets `meta.firstDataAt`; a second gives "Shopping 9 Dec (2)"; an **archived** "Shopping 9 Dec" doesn't count (D7) — `listsRepo.test.ts`
- [ ] Journey of merges (PLAN §15.2 2–3 at repo level): `addSubsection` Risotto on an empty list → `{ added: 3, merged: 0 }` with quantity 1; `addLibraryItem` Parmesan from Pasta → `merged`, one Parmesan line, quantity 1, sources [Dinner › Risotto, Dinner › Pasta], `existingSourceLabel` "Risotto" — test
- [ ] `addSubsection` Pasta after Risotto → `{ added: 1, merged: 1, subsectionName: 'Pasta' }`; adding Pasta again → `{ added: 0, merged: 2 }`, sources unchanged and every `updatedAt` unchanged after `fixedClock.advance(1000)` (P21); empty subsection → `{ added: 0, merged: 0 }` — test
- [ ] `addAdHocItem` "  rice " on a list with "Rice" from Risotto → `merged`, quantity and checked unchanged, `existingSourceLabel` "Risotto"; ad hoc "Milk" twice → second is `merged` with `existingSourceLabel` undefined; empty name → `required`; archived list → `invalid`; unknown list → `not_found` — test
- [ ] A ticked item stays ticked (and keeps `checkedAt`) after a merge on every add path (ad hoc, library item, subsection) — test
- [ ] `addLibraryItem` uses the library's **current** names after a section rename ("Dinner" → "Dinners") — test
- [ ] `changeQuantity` +1 at 98 → 99; +1 at 99 → 99 with no write (`updatedAt` unchanged); −1 at 2 → 1; −1 at 1 → 1; delta 2 throws `RangeError` — it.each
- [ ] Unknown ids and archived lists: `deleteList`, `archiveList`, `deleteListItem` of an unknown id and `archiveList` of an archived list return `{ label: '', put: {} }` and change nothing; `restoreList`, `duplicateList`, `changeQuantity`, `setChecked` of an unknown id throw "…: not found"; `restoreList` of an active list returns it unchanged; on an archived list `addSubsection` throws, `updateListItem` returns `invalid`, `changeQuantity` and `setChecked` throw — it.each
- [ ] `updateListItem` with quantity 0, 100 or 1.5 → `invalid` (`field: 'quantity'`); `{ name: '', quantity: 0 }` → `required` (name checked first); a note of `''` removes an existing note; renaming "Rice" to "parmesan" when Parmesan is on the list → `duplicate` with the message "Parmesan is already on this list." (the stored name; user decision after LST-13); renaming to "RICE" succeeds and updates `nameKey`; name of 80 chars accepted — test
- [ ] `setChecked(true)` sets `checkedAt` to the clock time; `setChecked(false)` removes it — test
- [ ] `deleteList` removes the list and its items; `restoreSnapshot` gives deep-equal `lists` and `listItems` tables (ids, order, timestamps); same for `deleteListItem` — test
- [ ] `archiveList` then `restoreSnapshot` puts the list back active with its old `order` and no `archivedAt`; `restoreList` makes it active at the end with checked states kept — test
- [ ] `findActiveListByName(' shopping 9 DEC ')` returns the active "Shopping 9 Dec"; with only an archived one it returns `null`; `getList(unknownId)` → `null` — test
- [ ] `duplicateList` of an archived list with 2 ticked items gives a new active list "Shopping 9 Dec" (or the next free name) with the same items, quantities, notes, sources and order, all unticked, new ids; the original is unchanged — test
- [ ] Failures part-way leave `lists` and `listItems` deep-equal to before and reject with the stubbed error — it.each over:
  - `addSubsection` Pasta onto a list holding Risotto's items (1 new, 1 merged): `vi.spyOn(db.listItems, 'bulkPut').mockRejectedValueOnce(new Error('boom'))` (after `bulkAdd`);
  - `duplicateList`: `vi.spyOn(db.listItems, 'bulkAdd').mockRejectedValueOnce(…)` (after `db.lists.add`);
  - `deleteList`: `vi.spyOn(db.lists, 'delete').mockRejectedValueOnce(…)` (after `db.listItems.bulkDelete`).
- [ ] `getActiveLists` returns active lists by order with `itemCount`/`checkedCount` (6 and 1 for `seedList('Shopping 9 Dec', …)` with 6 items, 1 checked); `getArchivedLists` returns newest `archivedAt` first (two lists archived with `fixedClock.advance(1000)` between them); `getListItems` returns by order — test
- [ ] Reorder functions with a wrong id set throw `RangeError` and change nothing — test
- [ ] `npm run lint && npm run typecheck && npm run test` pass

# LST-17 · Importer

| Field | Value |
|---|---|
| Milestone | M4 Sharing |
| Size | **L** |
| Model | **Opus 5.5** (Merge / Replace / Keep both write across five tables; a mistake loses or duplicates user data) |
| Depends on | LST-08, LST-09, LST-16 |
| Plan refs | PLAN §9.6 (incl. the toast table), §9.5, §5.3, §5.4, §6.5, §7.10, D2, D7, D11, D13, P6, P7, P21, §4.3, §15.1 |

## Goal
A validated envelope (a shared list, section or subsection) can be saved into the user's data: as new, or, when the name clashes, by **Merge**, **Replace** (undoable) or **Keep both**. The import page (LST-19) calls these functions; backup Merge (LST-20) reuses the two merge helpers.

## Spec

### Files
- `src/domain/types.ts`: add `export type ImportChoice = 'new' | 'merge' | 'replace' | 'keepBoth';` (review decision 17).
- `src/sharing/importer.ts`: the PLAN §9.6 API (clash detection, choice checks, dispatch). It reads and writes **only through repos** (`libraryRepo`, `listsRepo`, `importRepo`), never `@/db/schema`.
- `src/db/importRepo.ts`: the transactional writes (below). The only file in this story that imports `db`.
- `tests/unit/sharing/importer.test.ts`, `tests/unit/db/importRepo.test.ts`.
- `src/domain/copy.ts`: `importToast` (below), at the end of the `// --- Import ---` group.

### Importer API (`src/sharing/importer.ts`, PLAN §9.6; must match)
```ts
findClash(e: Envelope, targetSectionId?: ID): Promise<{ id: ID; name: string } | null>;
importList(e: ListEnvelope, choice: ImportChoice): Promise<{ listId: ID; name: string; snapshot?: Snapshot }>;
importSection(e: SectionEnvelope, choice: ImportChoice): Promise<{ sectionId: ID; name: string; snapshot?: Snapshot }>;
importSubsection(e: SubsectionEnvelope, target: { sectionId: ID } | { newSectionName: string }, choice: ImportChoice): Promise<{ sectionId: ID; subsectionId: ID; name: string; sectionName: string; snapshot?: Snapshot }>;
```
- Envelope types come from LST-16; envelopes reaching the importer are already validated (`validateEnvelope`), so names are trimmed, cut and de-duplicated.
- `name` is the name as saved: the imported name for `new` and `replace`, the first free name for `keepBoth`, the existing record's name for `merge`. `sectionName` is the saved name of the section the subsection ends up in.

**`findClash`** reads through the repos:

| Envelope | Clash when | Repo call |
|---|---|---|
| list | an **active** list has the same `nameKey` (D7). Archived lists never clash. | `findActiveListByName(d.n)` (LST-09) |
| section | a section has the same `nameKey`. | `findSectionByName(d.n)` (LST-08) |
| subsection | `targetSectionId` given and a subsection of that section has the same `nameKey`. No `targetSectionId`, or an unknown one → `null`. | `findSubsectionByName(targetSectionId, d.n)` (LST-08) |

Returns `{ id, name }` of the clashing record (its stored name), else `null`.

**`import*`** each:
1. Calls `findClash` (for subsections with `target.sectionId`; with `{ newSectionName }` there is no clash).
2. Checks the choice: `'new'` is valid only with no clash; `'merge'`, `'replace'`, `'keepBoth'` only with a clash. Otherwise throws `Error('importList: choice merge needs a clash')` / `Error('importList: choice new with a clash')` (function and choice per call) before any write. The UI only offers valid choices.
3. Calls the matching `importRepo` function and returns its result unchanged.
4. If that result created any record (`created > 0`), calls `noteFirstData()` (LST-08) after the transaction. A merge that creates nothing doesn't call it.

### Repo API (`src/db/importRepo.ts`)
```ts
import type { ImportChoice } from '@/domain/types';

export interface ImportCount { created: number }   // records inserted (any table)

export function saveListImport(d: ListEnvelope['d'], choice: ImportChoice):
  Promise<{ listId: ID; name: string; snapshot?: Snapshot } & ImportCount>;
export function saveSectionImport(d: SharedSection, choice: ImportChoice):
  Promise<{ sectionId: ID; name: string; snapshot?: Snapshot } & ImportCount>;
export function saveSubsectionImport(d: SharedSubsection, target: { sectionId: ID } | { newSectionName: string }, choice: ImportChoice):
  Promise<{ sectionId: ID; subsectionId: ID; name: string; sectionName: string; snapshot?: Snapshot } & ImportCount>;

/** For LST-17 and LST-20 (backup Merge). A list item to merge or append. */
export interface ListItemInput {
  name: string; quantity: number; note?: string; sources: ItemSource[];
}   // appended items are always unticked (PLAN §9.6); backup Merge relies on this too (LST-20)
/** Merge items into a list (list rules). Runs inside the caller's transaction. */
export function mergeListItemsInto(listId: ID, items: readonly ListItemInput[]): Promise<{ added: number; changed: number }>;
/** Merge a shared section into an existing section (library rules). Runs inside the caller's transaction. */
export function mergeSectionInto(sectionId: ID, d: SharedSection): Promise<{ created: number }>;
```
The importer strips `created` from the result before returning it (PLAN shapes). Shared list items convert to `ListItemInput` as `[name, qty, note?, sources?]` → `{ name, quantity: qty, note, sources: (sources ?? []).map(s => s.length === 2 ? { sectionName: s[0], subsectionName: s[1] } : { sectionName: s[0] }) }`, unticked.

**Transactions.** Each `save*Import` runs **one** `db.transaction('rw', …)` over the tables it touches: lists → `lists, listItems`; sections and subsections → `sections, subsections, items`.

**Clash re-check inside the transaction** (review decision 17). Each `save*Import` looks the clash up again inside its transaction (same rules as `findClash`):
- `merge` or `replace` and the clash is gone → acts as `new`.
- `keepBoth` and the clash is gone → `firstFreeName` returns the imported name, which is the same as `new`.
- `new` and a clash has appeared → acts as `keepBoth` (never two sections or subsections with one `nameKey`).

**The two merge helpers** must be called inside a Dexie transaction that includes their tables: `mergeListItemsInto` → `lists, listItems`; `mergeSectionInto` → `sections, subsections, items`. Without an active transaction (`Dexie.currentTransaction` is `null`) they throw `Error('mergeListItemsInto: needs a transaction')` (name per function). They don't call `noteFirstData()`; their callers do, after commit, when something was created. An unknown `listId` / `sectionId` throws `Error('mergeListItemsInto: not found')`.

### New records
New ids (`crypto.randomUUID()`), `createdAt = updatedAt = now()`. Children get `order` 0…n−1 in envelope order. A new top-level record (list, section, or a subsection in an existing section) gets `order` = max sibling order + 1 (0 when none): active lists for lists, all sections for sections, the target section's subsections for subsections. Imported list items: `checked: false`, no `checkedAt`, `nameKey` computed.

### Choices

| Choice | List | Section | Subsection |
|---|---|---|---|
| `new` | new active list named as imported | new section with its items and subsections | into the target section; with `{ newSectionName }`, first create that section (`order` = end) in the same transaction |
| `merge` | `mergeListItemsInto(clash.id, items)` | `mergeSectionInto(clash.id, d)` | into the clashing subsection: its missing items appended, as for a section's subsection |
| `replace` | see Replace below | see Replace below | see Replace below |
| `keepBoth` | new list named `firstFreeName(d.n, nameKeys of active lists)` (D7) | new section named `firstFreeName(d.n, nameKeys of all sections)` | new subsection named `firstFreeName(d.n, nameKeys of the target section's subsections)` |

**Merge rules** (P7, P21; one rule for both helpers):
- Matching is by `nameKey`: list items within the list; subsections within the section; library items within their container (the section's direct items, or one subsection). Matching also covers records appended earlier in the same call, so duplicate inputs merge into the first.
- List items: a match merges with LST-09's `mergeIntoExisting(existing, { note, sources }, now())`; it is written only when the result is a new object (`changed` counts these). Quantity, checked state, name and order of the existing item never change.
- Library: existing sections, subsections and items are **never written** (names and notes kept, P7). Only missing subsections and items are inserted.
- Appended records keep envelope order and get `order = max(order of existing siblings) + 1 + index`, where `index` counts only the records actually appended to that container (0, 1, 2 …).
- The parent's `updatedAt` (list, section, subsection) never changes because of a child merge.
- Merging the same envelope twice writes nothing the second time; all tables stay deep-equal.

**`newSectionName`:** validated by the import page with the normal section rules. Inside the transaction, `validateName(newSectionName)` failing, or a section with its `nameKey` existing, throws `Error('importSubsection: invalid newSectionName')` before any write. A `{ sectionId }` that doesn't exist throws `Error('importSubsection: not found')` before any write.

### Write calls (part of the spec; the failure tests stub the named ones)
Calls with an empty array are skipped.
- List `new` / `keepBoth`: `db.lists.add(list)`, then `db.listItems.bulkAdd(items)`.
- List `merge` (`mergeListItemsInto`): `db.listItems.bulkPut(changedItems)`, then `db.listItems.bulkAdd(appendedItems)`.
- List `replace`: `db.listItems.bulkDelete(oldItemIds)`, `db.lists.delete(oldId)`, `db.lists.add(list)`, `db.listItems.bulkAdd(items)`.
- Section `new` / `keepBoth`: `db.sections.add(section)`, `db.subsections.bulkAdd(subsections)`, `db.items.bulkAdd(items)`.
- Section `merge` (`mergeSectionInto`): `db.subsections.bulkAdd(newSubsections)`, then `db.items.bulkAdd(newItems)`.
- Section `replace`: `db.items.bulkDelete(oldItemIds)`, `db.subsections.bulkDelete(oldSubsectionIds)`, `db.sections.delete(oldId)`, then as `new`.
- Subsection `new` / `keepBoth`: (with `newSectionName`: `db.sections.add(section)`), `db.subsections.add(subsection)`, `db.items.bulkAdd(items)`.
- Subsection `merge`: `db.items.bulkAdd(newItems)`.
- Subsection `replace`: `db.items.bulkDelete(oldItemIds)`, `db.subsections.delete(oldId)`, `db.subsections.add(subsection)`, `db.items.bulkAdd(items)`.

### Replace (PLAN §9.6, D2)
In the one transaction:
1. Read the clashing entry and everything under it: list → the list and its list items; section → the section, its subsections and all its items; subsection → the subsection and its items.
2. Delete them (calls above).
3. Insert the imported entry with new ids and the **imported** name at the **same position**: the new list / section / subsection gets the old record's `order` (a list stays `active`). Children get `order` 0…n−1.
4. Return a `Snapshot` with `label` = the old entry's stored name, `put` = every record read in step 1 exactly as it was, `remove` = the ids of every record inserted in step 3, per table.

`restoreSnapshot` (LST-07) then deletes the new records and puts the old ones back in one transaction: the tables end deep-equal to before the import. Only Replace returns a snapshot; Merge and Keep both have no Undo (D11).

### Toasts (PLAN §9.6, D13; strings only — LST-19 shows them)
```ts
copy.importToast(kind: 'list' | 'section' | 'subsection', choice: ImportChoice, name: string, sectionName?: string): string
```
| | List | Section | Subsection |
|---|---|---|---|
| `new` | `Saved Shopping 9 Dec` | `Added Dinner to the library` | `Added Risotto to Dinner` |
| `merge` | `Merged into Shopping 9 Dec` | `Merged into Dinner` | `Merged into Risotto` |
| `replace` | `Replaced Shopping 9 Dec` | `Replaced Dinner` | `Replaced Risotto` |
| `keepBoth` | `Saved Shopping 9 Dec (2)` | `Added Dinner (2) to the library` | `Added Risotto (2) to Dinner` |

LST-19 passes the returned `name` (and `sectionName` for subsections).

### Existing code to build on
Planned in LST-07: `db`, `DATA_TABLES`, `nameKey`, `validateName`, `firstFreeName`, `Snapshot`/`restoreSnapshot`, `now()`, `resetDb`/`fixedClock`, `copy`. LST-08: `noteFirstData`, `findSectionByName`, `findSubsectionByName`, `seedLibrary`. LST-09: `findActiveListByName`, `mergeIntoExisting`, `seedList`. LST-16: envelope types, fixtures in `tests/fixtures/share-codes.ts`.

### Out of scope
- Decoding and validation (LST-16), the import page, preview, choice buttons and showing toasts (LST-19), backups (LST-20; it calls the two merge helpers in its own transaction).
- Moving subsections between sections (PLAN §3.2).

### As built in LST-16 (read before starting)
- `src/sharing/envelope.ts`: `Envelope`, `ListEnvelope`, `SectionEnvelope`, `SubsectionEnvelope`, `SharedListItem`, `SharedLibItem`, `SharedSection`, `SharedSubsection`, `SharedSource`, `MAX_IMPORT_ITEMS` (2000), `validateEnvelope(json): Result<Envelope>` (structure checked with Zod 4, then cleaned in plain functions: trims and cuts names, de-duplicates, strips unknown keys).
- `src/sharing/encode.ts`: `listToEnvelope`, `sectionToEnvelope(sectionId)`, `subsectionToEnvelope(subsectionId)` (async, read through repos), `encodeEnvelope(envelope): string`, `buildShareLink(code, origin = window.location.origin)`.
- `src/sharing/decode.ts`: `extractCode(input): string | null`, `decodeCode(code): Result<Envelope>`, `parseEnvelopeJson(text): Result<Envelope>`, constants `MAX_CODE_LENGTH`, `MAX_DECOMPRESSED_LENGTH`, `MAX_JSON_FILE_BYTES` (10 MiB). Errors are `AppError` codes `unreadable`, `newer_version`, `too_large` with the copy keys `importUnreadable`, `importNewerVersion`, `importTooLarge` (Import group of `copy.ts`). `Result` is `{ ok: true; value } | { ok: false; error }` from `src/domain/types.ts`.
- Fixtures: `tests/fixtures/share-codes.ts` holds known envelopes and their codes.

## Acceptance criteria
- [ ] `findClash`: list "Shopping 9 Dec" clashes with an active "shopping 9 dec" (returns its id and stored name) but not with an archived one (D7); section "Dinner" clashes with "DINNER"; subsection "Risotto" clashes only in the target section that has it; no `targetSectionId` or an unknown one → `null`; "Crème" vs "Creme" → no clash (D11) — `importer.test.ts`
- [ ] `new`: the "Dinner" fixture into an empty DB creates 1 section, 2 subsections, 5 items with children `order` 0…n−1, returns `name` "Dinner", and sets `meta.firstDataAt` to the clock time; a list import creates unticked items with the imported quantities and sources (`["Dinner","Risotto"]` → `{ sectionName: 'Dinner', subsectionName: 'Risotto' }`) at `order` = end of active lists — test
- [ ] `merge` list: existing "Shopping 9 Dec" with Parmesan (qty 2, ticked, source Risotto, no note) + imported "shopping 9 dec" with Parmesan (qty 1, source Pasta, note "Grated") and Lemons (qty 3) → Parmesan qty 2, ticked, sources [Risotto, Pasta], note "Grated"; Lemons appended with `order` = max + 1 and qty 3; existing order unchanged; returned `name` "Shopping 9 Dec"; the list's `updatedAt` unchanged — test
- [ ] `merge` section: existing Dinner (Risotto: Rice, note "Arborio") + imported Dinner (Risotto: Rice note "Carnaroli", Saffron; new subsection Soup: Leeks) → Rice keeps "Arborio" (P7) and its `updatedAt`, Saffron appended to Risotto, Soup appended after existing subsections; Dinner's and Risotto's `updatedAt` unchanged — test
- [ ] Append order counts only appended records: merging items [Rice (exists), Saffron, Butter] into Risotto (max order 2) gives Saffron 3, Butter 4 — test
- [ ] Merging the same section and the same list envelope twice leaves all five tables deep-equal after the second import (including `updatedAt`), and the second `saveSectionImport` / `saveListImport` returns `created: 0` — test
- [ ] `merge` subsection into the target section's "Risotto" appends missing items only; returns `name` "Risotto", `sectionName` "Dinner" — test
- [ ] `replace` section: Dinner at `order` 1 of 3 is replaced; the new Dinner has a new id and `order` 1; the snapshot's `label` is "Dinner", `put` holds the old section, subsections and items, `remove` the new ids; `restoreSnapshot` makes `sections`, `subsections`, `items` deep-equal to before — test
- [ ] `replace` list keeps the old `order` among active lists, and Undo restores `lists` and `listItems` deep-equal (old ticks included) — test
- [ ] `replace` subsection keeps the subsection's position in its section; Undo restores it — test
- [ ] `keepBoth`: section "Dinner" → returns `name` "Dinner (2)"; with "Dinner (2)" also present → "Dinner (3)"; an 80-character name gets its base cut so "… (2)" fits in 80 — test
- [ ] Re-check inside the transaction (calling the repo directly, as if the clash changed after `findClash`): `saveSectionImport(dinner, 'merge')` and `saveSectionImport(dinner, 'replace')` with no Dinner in the DB create a new "Dinner" and return no snapshot; `saveSectionImport(dinner, 'new')` with "Dinner" present saves "Dinner (2)" — `importRepo.test.ts`
- [ ] Subsection with `{ newSectionName: 'Dinner' }` creates the section and the subsection in one transaction and returns `sectionName` "Dinner"; an existing "dinner" or an empty name throws "importSubsection: invalid newSectionName"; an unknown `{ sectionId }` throws "importSubsection: not found"; both write nothing — test
- [ ] A wrong choice (`'new'` with a clash, `'merge'` without one) throws and writes nothing — test
- [ ] `mergeListItemsInto` and `mergeSectionInto` called outside a transaction throw "…: needs a transaction"; items appended by `mergeListItemsInto` are unticked with no `checkedAt` — test
- [ ] Failure part-way leaves all five tables deep-equal to before and rejects with the stubbed error (`vi.spyOn(db.<table>, '<method>').mockRejectedValueOnce(new Error('boom'))`) — it.each over:
  - section `new`, `keepBoth`, `replace` and `merge` (with a new subsection and new items): stub `db.items.bulkAdd`;
  - list `new`, `keepBoth` and `replace`: stub `db.listItems.bulkAdd`;
  - list `merge` (one changed item and one appended): stub `db.listItems.bulkAdd` (after `bulkPut`);
  - subsection `new` with `newSectionName`: stub `db.items.bulkAdd`.
- [ ] `copy.importToast` returns each of the 12 strings in the table — it.each
- [ ] `src/sharing/importer.ts` imports nothing from `dexie` or `@/db/schema` — `importer.test.ts` reads the file's import lines
- [ ] `npm run lint && npm run typecheck && npm run test` pass

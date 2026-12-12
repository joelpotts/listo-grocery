# LST-20 · Backup module

| Field | Value |
|---|---|
| Milestone | M5 Backup |
| Size | **M** |
| Model | **Opus 5.5** (Replace all clears every data table; Merge must be idempotent; a bug loses all user data) |
| Depends on | LST-08, LST-09, LST-17 |
| Plan refs | PLAN §10.1–§10.5, §9.3 (`parseJsonFile`), §9.5, §9.6, §5.3, §6.4, §11.4, D5, D7, P8, P16, §4.3, §15.1 |

## Goal
All data can be saved as one backup file and brought back, either replacing everything (after automatically saving the current data first) or merged into what's there. The Settings screen (LST-21) and the backup import UI (LST-28) call this module; nothing here draws UI.

## Spec

### Files
- `src/db/backup.ts`: format, zod schema, build, validate, Replace all, Merge.
- `src/sharing/decode.ts`: add `parseJsonFile` (PLAN §9.3).
- `src/composables/useBackupExport.ts`: share or download the file, record `lastBackupAt`, toast.
- `vite.config.ts`, `vitest.config.ts`, `src/env.d.ts`: define `__APP_VERSION__` = `package.json` `version` (`"1.0.0"`); LST-21 reuses it for About.
- `tests/unit/db/backup.test.ts`, `tests/unit/sharing/parseJsonFile.test.ts`, `tests/unit/composables/useBackupExport.test.ts`.
- `tests/fixtures/backup-v1.json`: invented backup: sections Breakfast (Oats), Dinner (Risotto: Rice, Chicken stock, Parmesan; Pasta: Spaghetti, Parmesan), Cleaning (Sponges); active list "Shopping 9 Dec" (Rice ×2 from Risotto, Batteries note "AA" ad hoc; Rice ticked, Batteries not); archived list "Shopping 2 Dec" (Milk, Bread, both ticked). Fixed ids and timestamps.
- `src/domain/copy.ts`: `"Backup saved"` and `"Couldn't save the backup. Try again."` in the `// --- Backup ---` group (PLAN §10.2, §13.4).

### Format (PLAN §10.1; must match)
```ts
interface Backup {
  app: 'listo';
  kind: 'backup';
  v: 1;
  exportedAt: number;
  appVersion: string;
  data: {
    sections: Section[]; subsections: Subsection[]; items: LibraryItem[];
    lists: ShoppingList[]; listItems: ListItem[];
  };
}
```
Full records with IDs; no `meta` (P16).

### `src/db/backup.ts`
```ts
export function buildBackup(): Promise<Backup>;                      // reads the five data tables; exportedAt = now(); appVersion = __APP_VERSION__
export function backupFileName(date: Date): string;                  // "listo-backup-2026-12-09.json" (local date, zero-padded)
export function serializeBackup(b: Backup): string;                  // JSON.stringify(b, null, 2)
export function validateBackup(json: unknown): Result<Backup>;       // codes: 'unreadable' | 'newer_version'
export function countBackup(b: Backup): { sections: number; subsections: number; items: number; lists: number };
export function hasAnyData(): Promise<boolean>;                      // any record in the five data tables
export type ReplaceOutcome = 'replaced' | 'backupFailed';
export function replaceAllData(b: Backup, exportCurrent: () => Promise<'saved' | 'cancelled' | 'failed'>): Promise<ReplaceOutcome>;
export function mergeBackup(b: Backup): Promise<void>;
```

**`validateBackup`** (PLAN §10.1), in order:
1. Not an object with `app: 'listo'` and `kind: 'backup'` → `unreadable`. Numeric `v` > 1 → `newer_version`. `v` ≠ 1 → `unreadable`.
2. zod: `exportedAt` finite number, `appVersion` string, `data` an object with the five arrays → else `unreadable`. Unknown keys are stripped at every level.
3. Each record is checked on its own; a record that fails is **dropped**, the rest kept. Fields per table (anything else is stripped):

   | Table | Required | Optional / normalised |
   |---|---|---|
   | `sections` | `id` string, `name` string, `order` finite number, `createdAt`, `updatedAt` finite numbers | `note` string |
   | `subsections` | as sections, plus `sectionId` string | `note` string |
   | `items` | as sections, plus `sectionId` string | `subsectionId` string or `null`; missing → `null`; `note` string |
   | `lists` | `id`, `name`, `status` `'active'` \| `'archived'`, `order`, `createdAt`, `updatedAt` | `archivedAt` finite number: an archived list without it gets `archivedAt = updatedAt`; an active list's `archivedAt` is removed. Lists have no note. |
   | `listItems` | `id`, `listId`, `name`, `checked` boolean, `order`, `createdAt`, `updatedAt` | `quantity` (step 4); `note` string; `checkedAt` finite number, kept only when `checked` is true; checked without `checkedAt` → `checkedAt = updatedAt`; `sources` array (missing → `[]`) of `{ sectionName: string; subsectionName?: string }`: a source that fails or whose `sectionName` is empty after trimming is dropped, names trimmed and cut to 80, empty `subsectionName` removed, equal sources after that kept once; `nameKey` is always recomputed from the name (any value in the file is ignored) |
4. Strings as PLAN §5.3: names trimmed and cut to 80, notes trimmed and cut to 200, empty note → `undefined`; a record whose name is empty after trimming is dropped. Quantity: non-number → 1, else rounded and clamped to 1–99.
5. Duplicate ids within a table: the first is kept. Then records whose parent is missing are dropped: subsections without their section; items without their section, or with a `subsectionId` that isn't a kept subsection of that same section; list items without their list.
6. Duplicate names (same `nameKey` = `nameKey(name)` from LST-07) are folded into the first record in file order, so a validated backup never breaks the PLAN §5.3 uniqueness rules (backups come from Listo, so this only happens with edited files):
   - **Sections:** a later section with the name of an earlier one is removed; its subsections and items move to the earlier section (their `sectionId` changes), then the subsection and item rules below apply.
   - **Subsections in one section:** a later duplicate is removed; its items move to the earlier subsection.
   - **Items in one container** (section direct items, or one subsection): later duplicates are dropped.
   - **Active lists:** a later active list with the name of an earlier active list is removed; its items move to the earlier list, then the list item rule applies. Archived lists may share names with any list.
   - **List items in one list:** a later duplicate is folded into the first by the list merge rules (PLAN §5.3): its sources not already present are appended, the first's empty note is filled from it, the first's quantity and checked state are kept; the later record is dropped.
   Moved records keep their own `order`; order values are not renumbered (only relative order matters).
7. Messages for `unreadable` and `newer_version` are LST-16's texts in `copy.ts` (PLAN §9.7).

**`parseJsonFile`** (PLAN §9.3; added to `decode.ts`):
```ts
parseJsonFile(text: string): Result<{ kind: 'envelope'; envelope: Envelope } | { kind: 'backup'; backup: Backup }>;
```
UTF-8 bytes > `MAX_JSON_FILE_BYTES` (10,485,760, from LST-16) → `too_large`; `JSON.parse` fails → `unreadable`; an object with `app: 'listo'` and `kind: 'backup'` → `validateBackup`; otherwise LST-16's `validateEnvelope`. Messages from `copy.ts` (LST-16's three error texts).

**`replaceAllData`** (PLAN §10.4, D5). The confirm dialog and the toasts are LST-28's; this function does steps 2–3 of §10.4:
1. If `hasAnyData()`: `await exportCurrent()` (LST-28 passes `() => exportBackup({ silent: true })`). Anything but `'saved'` → return `'backupFailed'` with **no** change to any table. If the database is empty, `exportCurrent` is not called.
2. One `'rw'` transaction over `sections`, `subsections`, `items`, `lists`, `listItems`, `meta`: clear the five data tables; `bulkAdd` the backup's records with their ids, exactly as validated. `meta` is kept as it is.
3. After the transaction, if the backup has any record: `await noteFirstData()` (LST-08; sets `firstDataAt` only when unset).
4. Return `'replaced'`. No snapshot, no Undo.
There are only these two outcomes. If the transaction throws, `replaceAllData` rejects with that error and every table is unchanged (Dexie rolls back); LST-28 shows its failure toast.

**`mergeBackup`** (PLAN §10.5, P8, D14). One `'rw'` transaction over the six tables. Records are handled in file order (validation already folded duplicates, so no two sections or active lists in a validated backup share a name):
- **Sections:** for each backup section, look for an existing section with the same `nameKey`.
  - Clash → LST-17's `mergeSectionInto(sectionId, d: SharedSection)` with the existing section's id and `d`, where `d` is the backup section converted to a `SharedSection` (`n`, `o`, direct items `[name, note?]` by `order`, subsections `{ n, o, i }` by `order`). Subsections and items match by `nameKey`; existing names, notes and order are kept; missing ones are appended with new ids.
  - No clash → private `addSection` in `backup.ts`: the section, its subsections and its items are created with new ids (`crypto.randomUUID()`, as in LST-08), names, notes and relative order kept, the section's `order` = max section `order` + 1, `createdAt`/`updatedAt` = `now()`.
- **Active lists:** for each active backup list, look for an **active** list with the same `nameKey` (D7).
  - Clash → LST-17's `mergeListItemsInto(listId, items: ListItemInput[])` with the existing list's id, `items` = the backup list's items by `order` as `ListItemInput` (`{ name, quantity, note, sources }`; `checked` is not passed). List merge rules: sources appended, empty notes filled, quantity and checked unchanged; items added this way arrive unticked (PLAN §9.6).
  - No clash → private `addActiveList`: the list and its items with new ids, the same names, quantities, notes, sources, `checked` and `checkedAt` (D14); the list's `order` = max active list `order` + 1; items keep their relative order; `createdAt`/`updatedAt` = `now()`.
- **Archived lists:** skipped, with their items, when a list with that `id` already exists (P8). Otherwise added as they are: same `id`, `name`, `order`, `createdAt`, `updatedAt`, `archivedAt`; their items keep their fields and checked states, but an item whose `id` already exists in `listItems` gets a new id.
- Writes happen only when something changes (LST-17's helpers already skip unchanged records), so merging the same backup twice leaves every table deep-equal, `updatedAt` included: the second run finds every section and active list by name, and every archived list by id.
- After the transaction, if anything was added: `await noteFirstData()`.
- If the transaction throws, `mergeBackup` rejects and every table is unchanged.

### `src/composables/useBackupExport.ts`
```ts
export type ExportOutcome = 'saved' | 'cancelled' | 'failed';
export function useBackupExport(): { exportBackup(options?: { silent?: boolean }): Promise<ExportOutcome> };
```
1. `buildBackup()`. If it throws → step 6.
2. `file = new File([serializeBackup(b)], backupFileName(new Date(now())), { type: 'application/json' })`.
3. If `navigator.canShare?.({ files: [file] })` is true: `await navigator.share({ files: [file], title: 'Listo backup' })`. Success → step 5. `AbortError` → return `'cancelled'`: nothing changes, no toast. Any other error → step 4.
4. Download: `URL.createObjectURL(file)`, a temporary `<a download="listo-backup-2026-12-09.json">` appended to `body`, clicked and removed. `URL.revokeObjectURL` runs later, after `REVOKE_DOWNLOAD_URL_MS` (60,000 ms) on a `setTimeout`, never right after the click: Safari and some Firefox versions read the file after `click()` returns, so an immediate revoke can make the download fail while the export reports `'saved'`. If any of this throws → step 6. Otherwise → step 5.
5. `setMeta('lastBackupAt', now())` (if that write fails, the file is still saved: `console.warn` in dev only, and carry on); unless `silent`, toast "Backup saved" (`useToast().show({ message })`, 3 s); return `'saved'`.
6. Unless `silent`, toast "Couldn't save the backup. Try again." (3 s); return `'failed'`. Nothing in `meta` changes.

`silent: true` is used only by the automatic export inside Replace (LST-28), which shows its own "Nothing was replaced…" toast instead. Callers never add their own toast for `'failed'`.

### Existing code to build on
Planned in LST-07: `db`, `now()`, `setMeta`, types, `Result`, `nameKey`, `resetDb`/`fixedClock`. LST-05: `useToast`. LST-08: `noteFirstData` (`src/db/firstData.ts`), `seedLibrary`. LST-09: `seedList`. LST-16: `validateEnvelope`, `MAX_JSON_FILE_BYTES`, the error texts in `copy.ts`. LST-17: `mergeSectionInto`, `mergeListItemsInto` in `src/db/importRepo.ts`.

### Out of scope
- Settings Backup card and Export button (LST-21), backup preview, Replace confirm dialog, "Backup restored" / "Backup merged" / "Nothing was replaced…" toasts and navigation (LST-28), the backup reminder banner (LST-21).
- Backing up preferences (`meta`) (P16).

### As built in LST-17 (read before starting)
- `src/db/importRepo.ts`: `mergeListItemsInto(listId, items: readonly ListItemInput[]): Promise<{ added: number; changed: number }>` and `mergeSectionInto(sectionId, d: SharedSection): Promise<{ created: number }>`; `ListItemInput` is re-exported there.
- Both join the caller's transaction. They only check that **a** transaction is running, not that it includes their tables: your transaction must include `lists, listItems` (list merge) and `sections, subsections, items` (section merge), or Dexie fails part-way with its own error. They throw `…: not found` for an unknown id, and don't refuse archived lists.
- Items appended by `mergeListItemsInto` are always unticked. Lists that backup Merge **adds** (no clash) keep their ticks (D14): write those yourself, not through `mergeListItemsInto`.
- Neither calls `noteFirstData()`; call it after your transaction commits when something was created.
- `tests/unit/helpers/db.ts` has `readDataTables()` (all five data tables) for deep-equal checks.

### As built in LST-16 (read before starting)
- `src/sharing/envelope.ts`: `Envelope`, `ListEnvelope`, `SectionEnvelope`, `SubsectionEnvelope`, `SharedListItem`, `SharedLibItem`, `SharedSection`, `SharedSubsection`, `SharedSource`, `MAX_IMPORT_ITEMS` (2000), `validateEnvelope(json): Result<Envelope>` (structure checked with Zod 4, then cleaned in plain functions: trims and cuts names, de-duplicates, strips unknown keys).
- `src/sharing/encode.ts`: `listToEnvelope`, `sectionToEnvelope(sectionId)`, `subsectionToEnvelope(subsectionId)` (async, read through repos), `encodeEnvelope(envelope): string`, `buildShareLink(code, origin = window.location.origin)`.
- `src/sharing/decode.ts`: `extractCode(input): string | null`, `decodeCode(code): Result<Envelope>`, `parseEnvelopeJson(text): Result<Envelope>`, constants `MAX_CODE_LENGTH`, `MAX_DECOMPRESSED_LENGTH`, `MAX_JSON_FILE_BYTES` (10 MiB). Errors are `AppError` codes `unreadable`, `newer_version`, `too_large` with the copy keys `importUnreadable`, `importNewerVersion`, `importTooLarge` (Import group of `copy.ts`). `Result` is `{ ok: true; value } | { ok: false; error }` from `src/domain/types.ts`.
- Fixtures: `tests/fixtures/share-codes.ts` holds known envelopes and their codes.
- `parseJsonFile` is not built: add it to `decode.ts` here, reusing `MAX_JSON_FILE_BYTES` and `parseEnvelopeJson`.

## Acceptance criteria
- [ ] `buildBackup` on the seeded fixture data returns all five tables with ids, `app: 'listo'`, `kind: 'backup'`, `v: 1`, `exportedAt` = clock time, `appVersion` "1.0.0" — `backup.test.ts`
- [ ] `backupFileName(new Date(2026, 11, 9))` → `listo-backup-2026-12-09.json`; `new Date(2027, 0, 5)` → `listo-backup-2027-01-05.json` — test
- [ ] Round trip: seed the fixture → `buildBackup` → `serializeBackup` → `JSON.parse` → `validateBackup` → `replaceAllData` on a cleared DB gives five tables deep-equal to the seed — test
- [ ] `validateBackup` (it.each): `v: 2` → `newer_version`; `v: 0` and `app: 'other'` → `unreadable`; a subsection whose section is missing, an item whose `subsectionId` is missing and a list item whose list is missing are dropped; a 201-char note is cut to 200, an 81-char name to 80; a record with name "  " is dropped; quantity 150 → 99, "x" → 1; a list item `nameKey` "WRONG" is recomputed; an archived list without `archivedAt` gets `updatedAt`; an unticked list item's `checkedAt` is removed; a ticked one without `checkedAt` gets `updatedAt`; an item without `subsectionId` gets `null`; two equal sources become one; an unknown key `extra` is stripped
- [ ] `validateBackup` folds duplicates (it.each): two sections "Dinner" and "dinner" → one "Dinner" holding the items and subsections of both; two "Risotto" subsections in one section → one, items of both; two "Rice" items in one container → the first; two active lists "Shopping 9 Dec" → one with the items of both; two "Rice" list items in one list → one, with the first's quantity and the sources of both; two archived lists "Shopping 2 Dec" → both kept — test
- [ ] `parseJsonFile`: the fixture → `kind: 'backup'`; an LST-16 share fixture → `kind: 'envelope'`; "{" → `unreadable`; a text of 10,485,760 UTF-8 bytes is not `too_large`, 10,485,761 → `too_large` — `parseJsonFile.test.ts`
- [ ] `replaceAllData` with data present and `exportCurrent` returning `'cancelled'`, and again `'failed'` → `'backupFailed'`, every table deep-equal to before — test
- [ ] `replaceAllData` on an empty DB doesn't call `exportCurrent` and sets `firstDataAt` to the clock time; with data it calls `exportCurrent` exactly once, then replaces; `meta.theme`, `lastBackupAt` and an existing `firstDataAt` are unchanged — test
- [ ] A failure inside the Replace transaction (stub `db.listItems.bulkAdd` to reject) makes `replaceAllData` reject and leaves all six tables deep-equal to before — test
- [ ] `mergeBackup` of the fixture into data with "Dinner" (Risotto: Rice) and an active "Shopping 9 Dec" (Rice ×1, ticked): Risotto gains Chicken stock and Parmesan, Pasta is appended to Dinner, Breakfast and Cleaning are added at the end with new ids; "Shopping 9 Dec" keeps Rice ×1 ticked, gains the Risotto source and gains Batteries unticked; archived "Shopping 2 Dec" is added with its original id, `archivedAt` and ticks — test
- [ ] `mergeBackup` into an empty DB adds active "Shopping 9 Dec" with new ids and the ticked item still ticked with its `checkedAt` (D14), and sets `firstDataAt` — test
- [ ] `mergeBackup` twice: every table deep-equal after the second run, `updatedAt` included (P8) — test
- [ ] An archived list whose id already exists is skipped with its items; an archived list whose list item id already exists is added and that item gets a new id — test
- [ ] A failure inside the Merge transaction (stub a write to reject) makes `mergeBackup` reject and leaves all six tables unchanged — test
- [ ] `useBackupExport` (happy-dom, stubbed `navigator`, `URL.createObjectURL` and `useToast`), `it.each`:
  - `canShare` true: `share` gets one file named `listo-backup-2026-12-09.json` and title "Listo backup"; `lastBackupAt` = clock time; toast "Backup saved"; `'saved'`
  - share rejects with `AbortError`: `'cancelled'`, no toast, `lastBackupAt` unchanged
  - share rejects with another error: the download runs; `'saved'`
  - no `canShare`: the download runs (an `<a>` with `download="listo-backup-2026-12-09.json"` is clicked; the URL is not revoked right after the click, only after `REVOKE_DOWNLOAD_URL_MS` (fake timers)); `'saved'`
  - `setMeta('lastBackupAt')` fails after a successful download: still `'saved'` with the "Backup saved" toast
  - `buildBackup` throws, and also download throws after a share error: toast "Couldn't save the backup. Try again."; `'failed'`; `lastBackupAt` unchanged
  - `{ silent: true }`: `'saved'` with no toast; `'failed'` with no toast
- [ ] `npm run lint && npm run typecheck && npm run test` pass

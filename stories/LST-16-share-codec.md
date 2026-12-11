# LST-16 · Share codec

| Field | Value |
|---|---|
| Milestone | M4 Sharing |
| Size | **M** |
| Model | **Sonnet 5.5** (escalate to Opus 5.5 if zod truncation, collapse and limit edge cases get messy) |
| Depends on | LST-07, LST-08, LST-09 |
| Plan refs | PLAN §9.1, §9.2, §9.3, §9.5, §9.7 (error texts), §9.8, §5.3, D1, P5, P6, §4.3, §15.1 |

## Goal
A list, section or subsection can be turned into a compact share code and link, and any code, link, message or share file can be turned back into a validated envelope, or into a clear error. The share sheet (LST-18), importer (LST-17), import page (LST-19) and backup file parsing (LST-20) build on it.

## Spec

### Files
- `src/sharing/envelope.ts`: types (copied below) + zod schemas + `validateEnvelope`.
- `src/sharing/encode.ts`, `src/sharing/decode.ts`.
- `tests/unit/sharing/envelope.test.ts`, `encode.test.ts`, `decode.test.ts`, `imports.test.ts` (module boundaries, below).
- `tests/fixtures/share-codes.ts`: known envelopes, their JSON and codes (invented data).
- `src/domain/copy.ts`: the three error texts below, in the `// --- Import ---` group.

### Envelope (PLAN §9.1; must match)
```ts
export type Envelope =
  | { v: 1; t: 'list';       d: { n: string; i: SharedListItem[] } }
  | { v: 1; t: 'section';    d: SharedSection }
  | { v: 1; t: 'subsection'; d: SharedSubsection };

export type SharedSource     = [section: string] | [section: string, subsection: string]; // D1
export type SharedListItem   = [name: string, qty: number, note?: string, sources?: SharedSource[]];
export type SharedLibItem    = [name: string, note?: string];
export type SharedSubsection = { n: string; o?: string; i: SharedLibItem[] };
export type SharedSection    = { n: string; o?: string; i: SharedLibItem[]; s: SharedSubsection[] };
export const MAX_IMPORT_ITEMS = 2000;

export type ListEnvelope = Extract<Envelope, { t: 'list' }>;
export type SectionEnvelope = Extract<Envelope, { t: 'section' }>;
export type SubsectionEnvelope = Extract<Envelope, { t: 'subsection' }>;
```
Writing rules (the **canonical form**, PLAN §9.1): leave out empty optional fields (`o`, note, sources); drop trailing tuple elements when empty; when `sources` is non-empty but the note is empty, write the note as `""`. Never send IDs, timestamps, order values or checked states. Concretely a list item is `[name, qty]`, `[name, qty, note]` or `[name, qty, note | "", sources]`; a library item is `[name]` or `[name, note]`.

Both `listToEnvelope`/`sectionToEnvelope`/`subsectionToEnvelope` **and** `validateEnvelope` return envelopes in the canonical form, so a validated envelope `JSON.stringify`s to the same text the encoder wrote (round trips are deep-equal).

### `validateEnvelope(json: unknown): Result<Envelope>` (`envelope.ts`, PLAN §9.5)
Exported from `envelope.ts`. It **never throws**: any unexpected shape ends as `unreadable`. Applied in this order:
1. If `json` is a non-null object with a numeric `v` greater than 1 → `newer_version`.
2. Count raw entries before anything else (P22): list → `d.i.length`; section → `d.i.length` + the sum of `d.s[k].i.length`; subsection → `d.i.length`. Any of `json`, `d`, `d.i`, `d.s` or `d.s[k].i` that is missing or not an array counts as 0 (step 3 then rejects it). More than `MAX_IMPORT_ITEMS` (2,000) → `too_large` (P5). Exactly 2,000 passes.
3. zod `safeParse`: unknown `v`/`t`, missing fields, wrong types anywhere (a non-string name or note, an item that isn't an array, `sources` that isn't an array of arrays of strings) → `unreadable`. Quantity is `z.unknown()` here (step 5 handles it). Unknown extra keys on objects are stripped; extra tuple elements beyond the four (list) or two (library) are ignored.
4. Strings (LST-07's `truncate`): trim; names cut to 80, notes cut to 200 UTF-16 code units (`String.length`, same as `maxlength`); an empty note becomes absent. An item whose name is empty after trimming is dropped. An empty list, section or subsection name → `unreadable`. Source strings: trimmed and cut to 80; a source with an empty section name is dropped; an empty subsection name makes it `[section]`; an empty `sources` array becomes absent.
5. Quantity (LST-07's `clampQuantity`): a finite number → rounded, then clamped to 1–99; anything else (string, `null`, missing, `NaN`, `Infinity`) → 1.
6. Duplicates (P6), with a private helper in `envelope.ts` that works on tuples and mirrors PLAN §5.3 (it doesn't import `@/db` or LST-09's `merge.ts`, which works on `ListItem`): inside each container, items with the same `nameKey` collapse into the first; for list items the later ones merge into it by the list rule (first quantity kept, sources appended without duplicates, empty note filled); for library items the first note is kept unless absent, then the next present note fills it. Subsections with the same `nameKey` inside one section merge: the first keeps its name and note (filled if absent), the later one's items are appended and then collapsed.
7. Output in the canonical form above.

Errors carry these exact messages (from `copy.ts`):

| Code | Message |
|---|---|
| `unreadable` | `This code couldn't be read. Ask for a new one.` |
| `newer_version` | `This was shared from a newer version of Listo. Update the app and try again.` |
| `too_large` | `This code is too large to import.` |

### Encoding (`encode.ts`, PLAN §9.2; must match)
```ts
listToEnvelope(listId: ID, opts: { onlyUnticked: boolean }): Promise<Envelope>;
sectionToEnvelope(sectionId: ID): Promise<Envelope>;
subsectionToEnvelope(subsectionId: ID): Promise<Envelope>;
encodeEnvelope(e: Envelope): string;            // "1." + compressToEncodedURIComponent(JSON)
buildShareLink(code: string, origin = window.location.origin): string; // `${origin}/import#${code}`
```
- Reads only through the repos: `getList` / `getListItems` (LST-09), `getSectionTree` and `getSubsectionNode` (LST-08; all resolve to `null` for a missing record). Never import `@/db/schema` here.
- List items in `order`; `onlyUnticked: true` leaves out checked items. Sources map `{ sectionName, subsectionName }` → `[sectionName, subsectionName]` or `[sectionName]`.
- Sections: `i` = direct items by order, `s` = subsections by order with their items.
- Unknown id (the getter returned `null`): throw `Error('listToEnvelope: not found')` (function name per function); the share sheet only opens for existing records.
- `encodeEnvelope` = `'1.' + compressToEncodedURIComponent(JSON.stringify(e))`. The domain is never hard-coded.

### Decoding (`decode.ts`, PLAN §9.3)
```ts
extractCode(input: string): string | null;      // full link, bare "1.xxx", or text containing either
decodeCode(code: string): Result<Envelope>;     // codes: 'unreadable' | 'newer_version' | 'too_large'
parseEnvelopeJson(text: string): Result<Envelope>; // share files (`listo-<name>.json`): JSON text of an envelope
export const MAX_CODE_LENGTH = 100_000;
export const MAX_DECOMPRESSED_LENGTH = 2_000_000;
export const MAX_JSON_FILE_BYTES = 10 * 1024 * 1024; // 10 MB = 10,485,760 bytes (UTF-8)
```
- `extractCode(input)`: trims, then looks for the pattern `(\d+)\.([A-Za-z0-9+\-$]+)` (digits, a dot, then the code characters, matched greedily) in three passes and returns the first hit of the first pass that finds one, as `"<digits>.<code>"`:
  1. right after a `#` (links: `…/import#1.xxx`);
  2. at the start of the trimmed input (a bare code);
  3. right after any whitespace character (a code pasted into a message).
  
  In passes 2 and 3 the code part (after the dot) must be at least 16 characters long, so ordinary text such as "Buy 2.5kg milk" or "v1.2" is not taken for a code (every real code is longer: the smallest valid envelope encodes to more than 16 characters). Pass 1 has no minimum. No match → `null`.
- `decodeCode`, in order: length > 100,000 → `too_large`; prefix not `<digits>.` → `unreadable`; prefix number > 1 → `newer_version`; prefix ≠ 1 → `unreadable`; `decompressFromEncodedURIComponent` returns `null` or `""` → `unreadable`; decompressed length > 2,000,000 → `too_large`; `JSON.parse` fails → `unreadable`; then `validateEnvelope`.
- `parseEnvelopeJson`: UTF-8 byte length (`new TextEncoder().encode(text).length`) > 10,485,760 → `too_large`; `JSON.parse` fails → `unreadable`; then `validateEnvelope`.
- `parseJsonFile` (PLAN §9.3, which also recognises backups) lives in `decode.ts` too but is implemented by **LST-20** (review decision 26); this story doesn't add it. LST-20 reuses `parseEnvelopeJson`, `validateEnvelope` and `MAX_JSON_FILE_BYTES`.

### Exports (other stories import these)
`envelope.ts`: `Envelope`, `ListEnvelope`, `SectionEnvelope`, `SubsectionEnvelope`, `SharedSource`, `SharedListItem`, `SharedLibItem`, `SharedSubsection`, `SharedSection`, `MAX_IMPORT_ITEMS`, `validateEnvelope`. `encode.ts`: the five functions above. `decode.ts`: `extractCode`, `decodeCode`, `parseEnvelopeJson`, `MAX_CODE_LENGTH`, `MAX_DECOMPRESSED_LENGTH`, `MAX_JSON_FILE_BYTES`.

### Module boundaries
`envelope.ts` and `decode.ts` import nothing from `vue`, `dexie` or `@/db/…`; `encode.ts` imports from `@/db` only `@/db/libraryRepo` and `@/db/listsRepo`. Checked by `tests/unit/sharing/imports.test.ts`, which reads the three source files as text and asserts on their `import … from '…'` lines.

### Fixtures (`tests/fixtures/share-codes.ts`)
Exports at least: the PLAN §9.1 example list envelope (`{"v":1,"t":"list","d":{"n":"Shopping 9 Dec","i":[["Milk",2],["Parmesan",1,"",[["Dinner","Risotto"],["Dinner","Pasta"]]]]}}`) with its JSON string and code; a "Dinner" section envelope (subsections Risotto: Rice, Chicken stock, Parmesan; Pasta: Spaghetti, Parmesan); a "Risotto" subsection envelope. Data is invented.

### Existing code to build on
Planned in LST-07: `Result`, `AppError`, `nameKey`, `truncate`, `clampQuantity`, `copy`, types. LST-08: `getSectionTree`, `getSubsectionNode`, `seedLibrary`. LST-09: `getList`, `getListItems`, `seedList`. `lz-string` 1.5.0 and `zod` 4.6.7 are already installed and pinned in `package.json` (added on `main` before this story so parallel stories don't both change it); don't change `package.json`. Note: this is **Zod 4**; use its current API and docs (e.g. error customisation differs from Zod 3).

### Out of scope
- Share sheet UI, QR rendering, clipboard (LST-18); import preview and saving (LST-17, LST-19); backup files and `parseJsonFile` (LST-20).
- Any network or navigation based on decoded data (PLAN §9.8).

## Acceptance criteria
- [ ] The PLAN §9.1 example list round-trips: `encodeEnvelope` → `decodeCode` returns a deep-equal envelope; its `JSON.stringify` matches the PLAN string exactly — `encode.test.ts` (inline snapshot)
- [ ] `listToEnvelope` from a seeded list (Milk ×2 ad hoc; Parmesan with sources Risotto and Pasta, no note; Rice ticked) gives the PLAN example with `onlyUnticked: true` (Rice left out) and includes Rice with `false` — test
- [ ] Round trips for list, section ("Dinner" fixture) and subsection keep order, notes and sources for names with Unicode ("Crème fraîche", "Jalapeño", "🍋 Lemons"), names containing "/" ("Fruit/Veg", "Pasta/Pizza") and empty optional fields (no `o`, no note) — it.each
- [ ] `buildShareLink('1.abc', 'https://listo.test')` → `https://listo.test/import#1.abc` — test
- [ ] `extractCode` (with `C` = the fixture list code, longer than 16 characters after `1.`) finds: `https://listo.test/import#1.abc` → `1.abc`; `#1.abc` in a link with a path; bare `C`; `"Here's my list: https://listo.test/import#" + C + " thanks"` → `C`; `"Code: " + C` → `C`; `"  \n" + C + "\n "` → `C`; a link after an earlier bare-looking token (`"2.AAAAAAAAAAAAAAAAAAAA https://x.test/import#" + C`) → `C` (the `#` pass wins). Returns `null` for "hello", "", "x1.abc", bare "1.abc" (code part under 16), "Buy 2.5kg milk" — it.each
- [ ] `decodeCode` errors: `"2.abc"` → `newer_version`; JSON with `"v":2` → `newer_version`; `"0.abc"` and `"abc"` → `unreadable`; a code that decompresses to `null` or `""` → `unreadable`; invalid JSON → `unreadable`; `"t":"recipe"` → `unreadable`; empty list name → `unreadable`; each with the exact message from the table — it.each
- [ ] Code length: the fixture list code padded with `A` to exactly 100,000 characters is not `too_large`: it decodes `ok` to the fixture envelope (lz-string stops at its end marker and ignores the padding); padded to 100,001 → `too_large` — test
- [ ] Decompressed text of exactly 2,000,000 characters is not `too_large`; 2,000,001 → `too_large` (build by compressing a string of that length) — test
- [ ] Item limit: a list with 2,000 items is accepted; 2,001 → `too_large`; a section with 1,000 direct + 1,000 subsection items is accepted, 1,000 + 1,001 → `too_large` — test
- [ ] Truncation: names of 80 characters kept, 81 cut to 80; notes 200 kept, 201 cut to 200; an item with name "   " is dropped; extra keys (`"x":1` on the root, `d` and a subsection) are stripped — it.each
- [ ] Canonical form: `validateEnvelope` of `["Parmesan",1,"",[["Dinner","Risotto"]]]` keeps the `""` note; `["Milk",2,"",[]]` and `["Milk",2,"  "]` become `["Milk",2]`; a source `["", "Risotto"]` is dropped and `["Dinner",""]` becomes `["Dinner"]` — it.each
- [ ] Never throws: `null`, `42`, `"text"`, `{}`, `{"v":1,"t":"list"}`, `{"v":1,"t":"list","d":{"n":"A","i":"x"}}`, an item `[5, 1]`, an item `"Milk"`, sources `"Dinner"`, and a section with `"s":[{"n":"Risotto","i":null}]` each return `unreadable` — it.each
- [ ] Quantity: 2.6 → 3, 2.4 → 2, 0 → 1, −3 → 1, 150 → 99, "5" → 1, `null` → 1, missing → 1 — it.each
- [ ] Duplicates (P6): list items "Rice" (qty 2, source Risotto) and "rice" (qty 5, note "Arborio", source Pasta) collapse into "Rice" qty 2, note "Arborio", sources [Risotto, Pasta]; library items "Rice"/"RICE" in one subsection collapse to the first; two subsections "Risotto"/"risotto" merge their items — test
- [ ] `parseEnvelopeJson`: a pretty-printed fixture envelope parses; invalid JSON → `unreadable`; text of 10,485,760 UTF-8 bytes is not `too_large`; 10,485,761 → `too_large` — test
- [ ] Module boundaries hold — `tests/unit/sharing/imports.test.ts`
- [ ] `npm run lint && npm run typecheck && npm run test` pass

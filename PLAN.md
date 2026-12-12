# Listo: Implementation Plan

| Field | Value |
|---|---|
| Status | Ready for story breakdown |
| Date | 2026-12-11 |
| Source | `Listo — Product & Technical Specification.md` (2026-12-09), plus the decisions in §2 |

## 0. How to use this document

- This plan is the **source of truth** for building Listo. It contains everything in the specification, plus the decisions taken on 2026-12-11 to fill its gaps (§2). Where this plan and the specification differ, **this plan wins**. Where a story and this plan differ, **this plan wins**: fix the story.
- Sections are numbered (§n.m) so that stories can cite them in their "Plan refs" field.
- §17 proposes a story breakdown (milestones, stories, sizes, dependencies). The `create-stories` skill (`.claude/skills/create-stories/`) turns it into story files in `stories/`. The workflow and shared conventions are in `CLAUDE.md`. It may split or merge stories, but must keep the ownership rules in §17.1.
- Anything this plan doesn't decide and that is a small gap: choose the simplest option that fits the guiding principles (§1.3), and record it in the README "Decisions" section (§16.2). Anything that changes behaviour, wording, data formats or scope goes back to the owner as a question.

---

## 1. Product summary

### 1.1 What Listo is

Listo is an offline-first Progressive Web App (PWA) for building shopping lists (or any list) from reusable, pre-made sections. It has no accounts and no backend: all data lives on the device in IndexedDB. Lists and sections move between people as compressed QR codes, links or text codes.

**The problem.** People buy roughly the same things over time, but not every week. Items bought every few weeks (peanut butter, dishwasher tablets) are easy to forget. Listo keeps every recurring item in a library of sections ("Breakfast", "Lunch", "Staples", "Cleaning"). Browsing the library while building a list brings them to mind. Sections can hold subsections, such as a recipe ("Dinner" → "Risotto" → rice, chicken stock, parmesan), so all the ingredients for a dish can be added in one tap.

### 1.2 Users and devices

The owner and their household (for example a partner who sometimes does the shopping). The main device is a phone (iOS and Android). Desktop must also work.

### 1.3 Guiding principles

1. Super simple and clean. It is just a shopping-list tool and does not try to be clever: no suggestions, no predictions, no notifications.
2. Works fully offline after the first load. No accounts, no server-side data, no analytics.
3. Fast one-handed use in a supermarket: large touch targets, few taps.
4. The user's data never leaves the device unless they explicitly share it.
5. When in doubt, remove rather than add.

Working name: **Listo**. UI language: **English only**.

---

## 2. Decisions log (2026-12-11)

These decisions fill gaps in the specification. They are binding and are repeated in the relevant sections.

### 2.1 Decided by the owner

| # | Topic | Decision | Section |
|---|---|---|---|
| D1 | Sources in the share format | List-item sources are sent as **arrays**, `[section]` or `[section, subsection]`, not as `"Section/Subsection"` strings. Names may contain `/`. | §9.1 |
| D2 | Undo scope | Besides every delete and every import **Replace**, these actions show an Undo toast: **Finish & archive** (and Archive from a menu), and **Move to…** of a library item. **Sort A–Z is not undoable** and **Replace all my data** (backup) is not undoable. | §7.10 |
| D3 | Grouped view, orphan sources | An item whose first source names a section that no longer exists in the library (renamed or deleted) keeps that saved name as its group heading. These groups come after the library-ordered groups, sorted A–Z, before "Other". | §7.5.4 |
| D4 | PWA installability check | Lighthouse 12+ no longer has a PWA category. It is replaced by an automated Playwright test (manifest fields, icons, service worker controls the page) and a manual Chrome DevTools installability check in the README checklist. | §15.3 |
| D5 | Replace all my data (backup) | No Undo. Before replacing, the app **automatically saves a backup of the current data** (same mechanism as Export backup), then replaces. A confirm dialog states what will be deleted. | §10.4 |
| D6 | Backup reminder, first time | If no backup was ever made, the reminder first appears **30 days after the first data was saved**. | §10.6 |
| D7 | List name clashes | Only **active** lists count as a clash, both for import conflicts and for the default name of a new list. | §5.4, §9.6 |
| D8 | Section "Sort items A–Z" | Sorts the section's **direct items and the items inside each of its subsections**. The order of the subsections does not change. | §7.2 |
| D9 | Visual design | The **"Listo design"** claude.ai design artifact (2026-12-11, rebuilt as version 2 the same day) is the visual reference. Its foundations replace the §8.2 starting tokens and its ten visual decisions are adopted (§8.6). Where it differs from this plan in behaviour or wording, this plan wins unless §8.7 says otherwise. | §8.2, §8.6, §8.7 |
| D10 | Keyboard reordering | Every drag list has a keyboard-operable handle (Space lifts, ↑/↓ moves, Space drops, Escape cancels; each move announced) **and** row menus keep Move up / Move down. Flat-view list item rows (no row menu) rely on the handle. | §8.3, §8.5 |
| D11 | Design conflicts kept as planned | Confirmed after the design: no Undo for Sort A–Z, import Merge / Keep both or backup Merge (D2 stands); `nameKey` ignores case but **not** accents (§5.3); inside a group, grouped view uses the list's own order (§7.5.4). Re-checked against design version 2: unchanged. | §8.7 |
| D12 | Navigation and wide layouts (design v2) | The owner had the design rebuilt as a platform-neutral web app. Adopted: **no bottom tab bar and no sidebar**. Below 768 px a 56 px **app bar** with a **Menu** button that expands a panel (Lists, Library, Import, Settings); from 768 px a 64 px **top navbar**; primary actions stay in a bottom bar on phones. From 1024 px pages are up to 1200 px wide and use multiple columns: Lists as a 3-column card grid, List build with a library column beside it, Library as master-detail, Import options side by side, Settings in two columns. Row menus are popovers on every size. Applied by the planner from the redesign; the owner may revert. | §7.1, §8.1, §8.3, §8.6 |
| D13 | Settled while writing the stories | **Sort A–Z shows no toast** (sections, a section's items, a subsection's items). Subsection import with "New section…" creates the section **only when the import is confirmed** (PLAN contract, not the design's sheet). New wording for import toasts, delete toasts, missing-page buttons, keyboard-drag announcements and the picker's on-list label (§13.4). The backlog is 28 stories (§17.2). | §7.2, §7.3, §9.6, §13.4, §17 |
| D14 | Settled while reviewing the stories | Editing a library item with a new name **and** a new Move to… target saves both in one transaction or nothing (`moveItem(id, target, input?)`, §6.2). Backup Merge keeps the ticked state of active lists it adds (§10.5). Further derived wording in §13.4. | §6.2, §10.5, §13.4 |
| D15 | Undo conflicts (2026-12-11, LST-09 review) | Undo never creates a second record with a name that is now taken: if a restored section, subsection, library item or list item has the `nameKey` of another record in the same scope (all sections; the subsections of its section; the items of its container; the items of its list), the restore is refused, nothing changes and the toast says "Couldn't undo that.". Records the snapshot itself removes don't count. A restored record may share an `order` value with one created meanwhile; every read sorts by `order`, then `createdAt`, so the restored record comes back at its old place. | §6.5 |
| D16 | One column below 1024 px, in the shell (2026-12-12, after LST-21) | Below 1024 px `AppShell` caps every page's content at 720 px (`--content-max`), centred, so views don't each set it. The bottom bar's content lines up with that column (720 px, centred); its card background still spans the screen. The navbar keeps its full width. From 1024 px the page is up to 1200 px and views lay out their own columns, as before. Decided by the agent; the user delegated the choice. | §8.1 |
| D17 | App icon placeholder (2026-12-12, after LST-25) | The owner removed the generated check-mark app icon. Until the owner designs the logo (LST-30), the app icon, favicon, home-screen icons and header logo are a plain rounded square of the brand green with no mark. The Lucide UI icons stay for now; the owner reviews them in LST-31. | §8.6 |

### 2.2 Decided by the planner (small gaps, owner may override)

| # | Topic | Decision | Section |
|---|---|---|---|
| P1 | Service-worker updates | The spec asks for `registerType: 'autoUpdate'` and also for "activates silently on the next launch, never interrupt a user mid-shopping". With `vite-plugin-pwa`, `autoUpdate` reloads open pages, which would interrupt shopping. The second requirement wins: a new service worker **waits** and takes over at the next launch; open pages are never reloaded. | §11.2 |
| P2 | Node version | Node 20 reached end of life in April 2026. Use **Node 24 LTS** (`.nvmrc` = `24`, `engines.node` = `>=24`). | §4.1 |
| P3 | Default list name | Month names come from a fixed English array (`Jan`…`Dec`), not `Intl`, because some ICU versions print "Sept". | §5.4 |
| P4 | Archived list route | An archived list opens at `/lists/:id` in a read-only mode. No extra route. `/lists/:id/shop` for an archived list redirects to `/lists/:id`. | §7.8 |
| P5 | Payload cap | Shared payloads with more than 2,000 items are **rejected** ("This code is too large to import."), not truncated. | §9.5 |
| P6 | Duplicates inside one payload | Duplicate names inside an imported container collapse by `nameKey`, keeping the first, using the normal merge rules. | §9.5 |
| P7 | Library merge and notes | Library merges never change an existing note (the "fill an empty note" rule is for lists only). | §9.6 |
| P8 | Backup merge of archived lists | Archived lists in a backup are added as archived lists, skipped if a list with the same `id` already exists. Active lists follow the list name rules (D7). Importing the same backup twice changes nothing. | §10.5 |
| P9 | Toasts for adds | Adding from the library picker shows a toast. Quick add shows no toast unless it merged, because the new row is visible and focus stays in the input. | §7.5 |
| P10 | Archive from a menu | Archiving from a list's menu does not ask for confirmation; it shows an Undo toast. **Finish & archive** in shopping mode keeps the spec's confirmation when unticked items remain. | §7.6, §7.7 |
| P11 | "In cart" order | Most recently ticked first (it appears right below the unticked items). | §7.7 |
| P12 | Duplicate an active list | Same as duplicating an archived list: new default name, all items unticked, quantities, notes and sources kept. | §7.4 |
| P13 | Theme without flash | The theme is stored in `meta` and mirrored to `localStorage['listo.theme']`. A tiny external script `public/theme-init.js` applies it before first paint (an inline script would break the CSP). | §12.3 |
| P14 | Picker search | Matches item names only, case- and accent-insensitive ("creme" finds "Crème fraîche"). | §7.5.5 |
| P15 | Moving library items | "Move to…" appends the item at the end of the target container. Order gaps left in the source container are fine. | §7.3 |
| P16 | Backup file contents | Data tables only (sections, subsections, items, lists, listItems), with IDs. No preferences (`meta`). | §10.1 |
| P17 | Typed confirmation word | "Delete all data" requires typing `delete` (case-insensitive, trimmed). | §12.5 |
| P18 | TypeScript strictness | `strict` plus `noUncheckedIndexedAccess`. | §4.3 |
| P19 | Toast durations | Every toast with an action (Undo or +1) stays 5 s; toasts without an action 3 s. | §8.1 |
| P20 | Shopping an empty list | `/lists/:id/shop` for a list with no items redirects to `/lists/:id` (Start shopping is disabled there anyway). | §7.6 |
| P21 | Merges that change nothing | A merge writes a record (and its `updatedAt`) only when something besides `updatedAt` changes, so re-merging the same data leaves tables deep-equal (P8). | §5.3 |
| P22 | Limits and sizes | "10 MB" means 10,485,760 bytes of UTF-8; the 2,000-item cap counts raw entries before empty names are dropped or duplicates collapse. Adding to an archived list returns `invalid`; reordering its items throws and deleting one of its items returns the empty snapshot (an archived list is read-only). | §9.3, §9.5, §7.8 |
| P23 | Tooling packages | Dev-only packages needed to run the listed tools are allowed (`@vue/tsconfig`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-vue`, `@vue/eslint-config-typescript`, `eslint-config-prettier`, `globals`, `@types/node`). Browsers for E2E come from `npx playwright install --with-deps` (`npm run setup:e2e`). | §4.1 |
| P24 | Navigate first | An action that removes or archives the record the current view shows navigates away first, then writes, then offers Undo (no "no longer exists" flash). | §7.10 |

---

## 3. Scope

### 3.1 In scope (v1)

1. **Library:** create, edit, delete, reorder sections, subsections and items.
2. **Lists:** create, edit, delete, reorder several shopping lists; add items from the library (single items or a whole subsection) and ad-hoc items.
3. **Shopping mode:** tick items off while shopping.
4. **Archive:** manually archive a finished list; view, duplicate, restore or delete archived lists.
5. **Sharing:** export a list, a section or a subsection as a QR code, a link, a text code or a file. Import by in-app camera scan, QR image upload, pasted code, opening a share link, or choosing a file.
6. **Full backup:** export and import all data as a JSON file.
7. **Installable PWA**, fully offline, iOS and Android, usable on desktop.

### 3.2 Out of scope (never build these)

- Accounts, login, any backend, cloud sync or live collaboration. Shared copies are snapshots, never synced.
- Prices, budgets, totals.
- Photos or images of items.
- Reminders, push notifications.
- Suggestions, "last bought" tracking, purchase history or any smart behaviour.
- Store or aisle ordering, units of measure (kg, g, ml).
- Other languages; no i18n framework.
- Analytics, tracking, third-party scripts, external fonts or CDNs at runtime.
- Example or seed data. The app starts empty.
- Moving a subsection to another section (only items can be moved).

---

## 4. Tech stack, tooling and conventions

### 4.1 Stack (mandatory)

| Concern | Choice |
|---|---|
| Build | Vite, TypeScript, npm, **Node 24 LTS** (P2) |
| UI | Vue 3, Composition API only. **Every component uses `<script setup lang="ts">`.** No Options API, no React. |
| Routing | Vue Router (5.x as installed by LST-01; exact version in `package.json`), HTML5 history mode |
| Storage | Dexie 4 on IndexedDB; `liveQuery` wrapped in a `useLiveQuery` composable |
| UI state | Pinia, only for transient state (toast, undo buffer, picker open, import session). IndexedDB is the source of truth for data. |
| PWA | `vite-plugin-pwa` (Workbox, `generateSW`) |
| Compression | `lz-string` (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`) |
| QR generation | `qrcode` |
| QR scanning | `qr-scanner` |
| Validation | `zod` (shared payloads and backup files) |
| Drag and drop | `vuedraggable@next` (SortableJS), with handles, touch and mouse |
| Styling | Plain CSS with custom properties (design tokens) and scoped component styles. No UI component library, no CSS framework. |
| Icons | A small inline SVG set copied from Lucide (ISC licence, as stated in Lucide's LICENSE file; noted in the README), bundled locally |
| Quality | ESLint (`eslint-plugin-vue`, flat config), Prettier, `vue-tsc --noEmit` |
| Tests | Vitest + `fake-indexeddb` for unit tests; Playwright for end-to-end |

All dependencies are bundled at build time. Nothing is loaded from a CDN at runtime. Library versions are the agent's choice (latest stable), as long as these libraries are used. Allowed dev-only additions: `@vue/test-utils`, `happy-dom` or `jsdom` (component tests), `@axe-core/playwright` (accessibility checks), `lighthouse` (§15.4), Vite plugin types. Any other new runtime dependency needs the owner's approval.

### 4.2 npm scripts (exact names)

| Script | Does |
|---|---|
| `dev` | Vite dev server |
| `build` | `vue-tsc --noEmit && vite build` |
| `preview` | `vite preview` (port from `PORT` env, default 4173) |
| `lint` | ESLint over `src` and `tests`, plus `prettier --check` |
| `format` | `prettier --write` |
| `typecheck` | `vue-tsc --noEmit` |
| `test` | Vitest run (unit and component tests) |
| `test:e2e` | Playwright against the production build served by `vite preview` |
| `lighthouse` | Builds, serves and runs Lighthouse mobile with the thresholds in §15.4 |

**Check command** every story must pass: `npm run lint && npm run typecheck && npm run test`. UI stories also run `npm run test:e2e`. The final release also runs `npm run build`.

### 4.3 TypeScript and code conventions

- `strict: true` and `noUncheckedIndexedAccess: true` (P18). No `any` without a comment explaining why.
- ESM only. No TS `enum`: use string unions or `as const` objects.
- **Architecture rule:** business logic lives in framework-free modules under `src/domain`, `src/db` and `src/sharing`, so it can be unit-tested without Vue. Components and views call repository functions; **they never import Dexie or `db` directly** (enforce with an ESLint `no-restricted-imports` rule for `src/components/**` and `src/views/**`).
- **Every multi-table write runs in one Dexie transaction** (cascades, imports, merges, duplicate, restore of an undo snapshot).
- Untrusted or user input returns a `Result` instead of throwing:
  ```ts
  type Result<T, E = AppError> = { ok: true; value: T } | { ok: false; error: E };
  interface AppError { code: AppErrorCode; message: string; field?: string }
  type AppErrorCode =
    | 'required' | 'too_long' | 'duplicate' | 'not_found'
    | 'unreadable' | 'newer_version' | 'too_large' | 'invalid';
  ```
  Throw only on programmer errors.
- Imported data is untrusted: render as text only (`{{ }}` interpolation). **Never use `v-html`** anywhere in the app (ESLint `vue/no-v-html` as an error).
- IDs: `crypto.randomUUID()`. Timestamps: `Date.now()` epoch ms. Inject a clock (`now: () => number`) into repository functions that use time, so tests are deterministic.
- Test data is invented. No real personal data anywhere (code, tests, fixtures, screenshots).

### 4.4 Project structure

```
.nvmrc  package.json  vite.config.ts  tsconfig*.json  eslint.config.js  .prettierrc
playwright.config.ts  vitest.config.ts  vercel.json  README.md  PLAN.md
index.html
public/
  theme-init.js             (P13)
  icons/                    icon-192.png, icon-512.png, icon-512-maskable.png, icon.svg
  apple-touch-icon.png      (180 × 180)
  favicon.svg
src/
  main.ts  App.vue  router.ts  env.d.ts
  db/
    schema.ts               Dexie class, version(1), table types
    libraryRepo.ts          §6.2
    listsRepo.ts            §6.3
    metaRepo.ts             §6.4
    snapshots.ts            undo snapshots and restore (§6.5)
    backup.ts               §10
  domain/
    types.ts                §5.1 model types, Result, AppError
    normalize.ts            nameKey, searchKey
    validation.ts           name/note/quantity rules
    naming.ts               default list name, first free name
    merge.ts                pure list-merge logic
    grouping.ts             grouped/flat view models (§7.5.4)
    format.ts               dates, counts, source labels
  sharing/
    envelope.ts             types + zod schemas (§9.1)
    encode.ts               DB → envelope → link (§9.2)
    decode.ts               link/code/file → validated envelope (§9.3)
    importer.ts             preview, merge / replace / keep both (§9.6), no direct db access
  (db/importRepo.ts         the importer's transactions, reused by backup merge)
  composables/
    useLiveQuery.ts  useToast.ts  useUndo.ts  useWakeLock.ts  useInstallPrompt.ts
    useStandalone.ts  useShare.ts  useClipboard.ts  useTheme.ts  useMediaQuery.ts  useBreakpoints.ts
    useListView.ts
  stores/                   Pinia: toast.ts, undo.ts, picker.ts, importSession.ts
  components/               shared UI (§8.3)
  views/                    ListsView, ListBuildView, ListShopView, ArchiveView,
                            LibraryView, SectionView, ImportView, SettingsView, NotFoundView
  styles/                   tokens.css, base.css
tests/
  unit/                     mirrors src/ (e.g. tests/unit/db/listsRepo.test.ts)
  e2e/                      journeys (§15.2), fixtures, helpers
```

File names and internal APIs may change if a story has a good reason, but the public functions in §6 and the envelope format in §9.1 are contracts other stories rely on.

---

## 5. Domain model

### 5.1 Concepts and types

There are two independent areas: the **Library** (reusable sections) and **Lists** (shopping lists). Adding a library item to a list **copies** it; later library edits never change existing lists.

| Concept | Description |
|---|---|
| Section | Top-level library group, e.g. "Lunch", "Dinner". Holds items directly and/or subsections. |
| Subsection | Second and last level, e.g. "Risotto" inside "Dinner". Holds items only. No deeper nesting. |
| Library item | Name + optional note. No quantity. Lives directly in a section or in a subsection. The same name may exist in several places (parmesan in "Risotto" and "Pasta"); each is an independent copy. |
| List | A named shopping list, active or archived. Several active lists can exist at once. |
| List item | Name + optional note + whole-number quantity + checked state + sources (where it came from). Ad-hoc items have no sources. |

```ts
type ID = string; // crypto.randomUUID()

interface Section {
  id: ID;
  name: string;          // required, trimmed, 1–80 chars
  note?: string;         // optional, trimmed, max 200 chars; empty string is stored as undefined
  order: number;         // manual sort position
  createdAt: number;     // epoch ms
  updatedAt: number;
}

interface Subsection {
  id: ID;
  sectionId: ID;
  name: string;          // 1–80
  note?: string;         // max 200
  order: number;         // within its section
  createdAt: number;
  updatedAt: number;
}

interface LibraryItem {
  id: ID;
  sectionId: ID;
  subsectionId: ID | null; // null = directly in the section
  name: string;            // 1–80
  note?: string;           // max 200
  order: number;           // within its container
  createdAt: number;
  updatedAt: number;
}

interface ShoppingList {
  id: ID;
  name: string;            // 1–80
  status: 'active' | 'archived';
  order: number;           // among active lists
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
}

interface ItemSource {
  sectionName: string;      // snapshot of the names when added
  subsectionName?: string;
}

interface ListItem {
  id: ID;
  listId: ID;
  name: string;             // 1–80
  nameKey: string;          // normalised name used for merging
  note?: string;            // max 200
  quantity: number;         // integer 1–99, default 1
  checked: boolean;
  checkedAt?: number;
  sources: ItemSource[];    // empty = ad-hoc item; no two equal sources
  order: number;            // within the list
  createdAt: number;
  updatedAt: number;
}
```

A **container** is either a section's direct items (`subsectionId === null`) or one subsection.

### 5.2 IndexedDB schema (Dexie)

Database name `listo`, version 1:

```ts
db.version(1).stores({
  sections:    'id, order',
  subsections: 'id, sectionId, [sectionId+order]',
  items:       'id, sectionId, subsectionId',
  lists:       'id, status, order',
  listItems:   'id, listId, [listId+nameKey]',
  meta:        'key'
});
```

- `meta` rows are `{ key: string; value: unknown }`. Known keys (§6.4): `theme`, `listView`, `lastBackupAt`, `firstDataAt`, `backupReminderDismissedAt`, `installHintDismissed`, `persistRequested`.
- `null` is not a valid IndexedDB key, so items with `subsectionId: null` are not in the `subsectionId` index. Query a section's direct items with `where('sectionId').equals(id).filter(i => i.subsectionId === null)`.
- Future schema changes use Dexie version upgrades with migrations. **Never drop user data.**

### 5.3 Rules

**Validation** (`src/domain/validation.ts`), applied on every create, edit and import:

| Field | Rule | Error text (inline, under the field) |
|---|---|---|
| Any name | Trimmed; inner whitespace kept as typed; 1–80 chars | Empty: "Enter a name." Inputs use `maxlength="80"`, so "too long" only occurs on import, where it is truncated instead. |
| Any note | Trimmed; 0–200 chars; empty → `undefined` | Inputs use `maxlength="200"`. |
| Quantity | Integer 1–99 | Not typed by hand; the stepper can't leave the range. |
| Section name | Unique across sections by `nameKey` | "There is already a section called Dinner." |
| Subsection name | Unique within its section by `nameKey` | "There is already a subsection called Risotto here." |
| Library item name | Unique within its container by `nameKey` | "Rice is already in this section." / "Rice is already in Risotto."; on Move to… the target's name: "Rice is already in Breakfast." (D14) |
| List item name (edit) | Unique within the list by `nameKey` | "Rice is already on this list." |
| List name | No uniqueness check when typed by the user | — |

**Name normalisation** (`src/domain/normalize.ts`):
```ts
export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
// Search only (P14): also strip accents.
export const searchKey = (s: string) => nameKey(s).normalize('NFD').replace(/\p{M}/gu, '');
```

**Merging on a list** (`src/domain/merge.ts`). A list never holds two items with the same `nameKey`. When an item that already exists on the list is added (from the library, from a subsection, ad hoc or by import):
- quantity and checked state **do not change**;
- the new source is appended to `sources` if an equal source (same section and subsection name) is not already there;
- the existing note is kept, unless it is empty and the new one isn't, then the new note is used;
- `updatedAt` changes, but only when something else changed (P21).

**Order values.** New records get `order = max(order of siblings) + 1` (0 when there are none). Reordering rewrites the `order` of all siblings as 0…n−1 in one transaction. Gaps are allowed.

**Quantity.** Integer 1–99, changed with −/+ buttons. − is disabled at 1, + at 99. Removing an item is a separate action. The +1 toast action does nothing at 99 (button disabled).

**Cascade deletes.** Deleting a section deletes its subsections and items. Deleting a subsection deletes its items. Deleting a list deletes its list items. Library deletes never affect lists.

**Writes** that touch several tables run in one Dexie transaction.

### 5.4 Naming helpers (`src/domain/naming.ts`)

```ts
// "Shopping 9 Dec". Day without leading zero; month from a fixed array (P3):
// ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
export function defaultListName(date: Date): string;

// Returns base if its nameKey isn't taken, else "base (2)", "base (3)", …
export function firstFreeName(base: string, takenNameKeys: ReadonlySet<string>): string;
```

- New and duplicated lists get `firstFreeName(defaultListName(today), nameKeys of active lists)` (D7). A second list on 9 Dec is "Shopping 9 Dec (2)".
- "Keep both" on import uses `firstFreeName(importedName, …)`: active lists for lists (D7), all sections for sections, the target section's subsections for subsections.
- Long names: if adding " (n)" would pass 80 characters, cut the base so the result fits.

---

## 6. Data layer API (contracts)

All repository functions are async, live in `src/db`, and are the **only** way the UI touches data. Validation failures return `Result` errors; the UI shows `error.message` inline. Snapshots (§6.5) are returned by every destructive or movable operation so the UI can offer Undo.

### 6.1 Reading data (`useLiveQuery`)

```ts
// src/composables/useLiveQuery.ts
export function useLiveQuery<T>(
  querier: () => T | Promise<T>,
  deps?: WatchSource[] | WatchSource,   // re-subscribe when these change (e.g. route id)
  initial?: T,
): Readonly<Ref<T | undefined>>;
```
It wraps Dexie `liveQuery`, unsubscribes on scope dispose, and re-subscribes when `deps` change. Repos expose plain query functions the views pass in, for example `getSectionsWithCounts()`, `getSectionTree(sectionId)`, `getLibraryTree()`, `getActiveLists()`, `getArchivedLists()`, `getList(id)`, `getListItems(listId)`.

Shapes used by several views:
```ts
interface SectionSummary extends Section { itemCount: number }       // direct + subsection items
interface SubsectionNode extends Subsection { items: LibraryItem[] }  // items by order
interface SectionTree extends Section { items: LibraryItem[]; subsections: SubsectionNode[] }
interface ListSummary extends ShoppingList { itemCount: number; checkedCount: number }
```

### 6.2 `libraryRepo.ts`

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
moveItem(id: ID, target: Container, input?: { name: string; note?: string }): Promise<Result<Snapshot>>; // optional rename in the same transaction (D14); duplicate name in target → 'duplicate', nothing saved
deleteItem(id: ID): Promise<Snapshot>;
reorderItems(container: Container, orderedIds: ID[]): Promise<void>;
sortItemsAZ(container: Container): Promise<void>;          // subsection menu
sortSectionItemsAZ(sectionId: ID): Promise<void>;          // section menu: direct items + each subsection's items (D8)
```
A–Z sorting uses `localeCompare(b, 'en', { sensitivity: 'base', numeric: true })` on the name.

On the first successful write of any section, subsection, item or list, set `meta.firstDataAt` (if unset) and call `navigator.storage.persist()` once (`meta.persistRequested`), feature-detected, failing silently.

### 6.3 `listsRepo.ts`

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
- `addLibraryItem` creates the source from the item's **current** section and subsection names.
- `addSubsection` adds every item in the subsection (in their order) in one transaction: new items get quantity 1; existing ones merge (§5.3).
- `existingSourceLabel` is the label of the existing item's first source (§7.5.3), or undefined for an ad-hoc item.
- Renaming a list item updates `nameKey`; a clash returns `'duplicate'`.

### 6.4 `metaRepo.ts`

```ts
type Theme = 'system' | 'light' | 'dark';
type ListView = 'grouped' | 'flat';
getMeta<K extends MetaKey>(key: K): Promise<MetaValue<K> | undefined>;
setMeta<K extends MetaKey>(key: K, value: MetaValue<K>): Promise<void>;
// Keys: theme: Theme (default 'system'), listView: ListView (default 'grouped'),
// lastBackupAt: number, firstDataAt: number, backupReminderDismissedAt: number,
// installHintDismissed: boolean, persistRequested: boolean
```

### 6.5 Undo snapshots (`snapshots.ts`)

```ts
interface Snapshot {
  label: string;                 // for the toast, e.g. "Dinner"
  put: TablesPartial;            // records to bulkPut back on undo (deleted or pre-change records)
  remove?: TablesIds;            // records to delete on undo (e.g. those inserted by an import Replace)
}
restoreSnapshot(s: Snapshot): Promise<void>; // one transaction across all touched tables
```
Delete, archive (§7.10, D2), move (D2) and import Replace (§9.6) all return a `Snapshot`. Restoring puts back the exact records (same IDs, order values and timestamps). It is refused (rejects, nothing written) when a restored record's name is now taken in its scope (D15). Reads sort siblings by `order`, then `createdAt`, so a restored record that shares an `order` with a newer one comes first (D15).

---

## 7. Screens and user flows

The design artifact (D9) shows every screen below; §8.6 and §8.7 list the design decisions and adjustments that refine these flows.

### 7.1 Navigation and routes

Four main areas: **Lists**, **Library**, **Import**, **Settings** (D12). There is no bottom tab bar and no sidebar.

- **Below 768 px:** a 56 px **app bar** at the top: logo (top-level screens) or Back, the page title, page actions (for example ⋮), and a **Menu** button (top right, accessible name "Menu" / "Close menu", `aria-expanded`). Menu expands a panel down from the app bar (150 ms, none under reduced motion) listing the four areas with the current one marked (`aria-current="page"`). On open, focus moves to the first item; an item, the ×, the scrim or Escape closes it and Escape returns focus to the Menu button.
- **From 768 px:** a 64 px **top navbar**: logo and the four areas, the current one highlighted. The page title moves into the page (back link, title, meta line, actions on the right).
- Navigation (app bar menu and navbar) is hidden in shopping mode and on full-screen sheets.
- Primary actions (New list, Start shopping, Finish & archive, + Section on Library, + Subsection on a section) sit in a **bottom bar** on phones, in thumb reach; from 1024 px they move into the page header.
- From 1024 px, `/library` and `/library/:sectionId` show one **master-detail** page (sections on the left, the selected section on the right); the route still changes so links and Back work. Below 1024 px they are separate screens.

| Route | View | Purpose |
|---|---|---|
| `/` | `ListsView` | Active lists, "New list", link to Archive, banners. Start screen. |
| `/lists/:id` | `ListBuildView` | Build mode for an active list; read-only view for an archived list (P4). |
| `/lists/:id/shop` | `ListShopView` | Shopping mode. Archived list → redirect to `/lists/:id`. |
| `/archive` | `ArchiveView` | Archived lists. |
| `/library` | `LibraryView` | All sections. |
| `/library/:sectionId` | `SectionView` | A section's direct items and subsections. |
| `/import` | `ImportView` | Scan, upload, paste, file, or a shared link in the hash. |
| `/settings` | `SettingsView` | Backup, theme, install help, delete all data, about. |
| `/:pathMatch(.*)*` | `NotFoundView` | "This page doesn't exist." [Go to lists] |

A list or section id that doesn't exist (e.g. deleted in another tab) shows "This list no longer exists." [Go to lists] / "This section no longer exists." [Go to library] (D13).

### 7.2 Library screen (`/library`)

- Header "Library", toolbar action **Sort A–Z** (sorts sections; not undoable, D2; no toast, D13). It sits above the sections card on phones and in the page header from 1024 px.
- Sections in manual order. Each row: drag handle, name, note (one line, truncated), item count ("24 items", "1 item", "No items"). Tapping a row opens `/library/:sectionId`.
- Row menu: **Edit**, **Share**, **Sort items A–Z** (D8), **Move up**, **Move down**, **Delete**.
- **+ Section** opens a sheet with Name and Note fields; Save adds it at the end.
- Delete: if the section has content, confirm "Delete Dinner and its 3 subsections and 24 items?" [Delete] [Cancel] (leave out a zero part: "Delete Breakfast and its 6 items?"). Empty sections delete without confirmation. Always an Undo toast.
- Empty state: "Group the things you buy into sections like Breakfast or Cleaning." [+ Section]
- The **+ Section** button shows a + icon and the label "Section"; its accessible name is "Add section" (same pattern for "+ Subsection" / "Add subsection").
- From 1024 px (D12): master-detail. The sections list is a 360 px column; the detail column shows the selected section (§7.3). With no section selected the detail column shows "Choose a section to see what's in it." (derived wording, §13.4).

### 7.3 Section screen (`/library/:sectionId`)

- Header: back to Library, section name and note, menu (Edit, Share, Sort items A–Z, Delete).
- Below: the section's **direct items**, then its **subsections** as collapsible rows (collapsed by default; row shows name, note, "3 items", an expand chevron and a menu).
- **Fast entry:** each container (the direct items, and each expanded subsection) ends in an "Add item…" input. Enter adds the item and **keeps focus** with the input cleared, so many items can be typed in a row. Duplicate name → inline error, text kept. The note is added later via edit.
- **+ Subsection** button opens a sheet with Name and Note.
- Subsection row menu: **Edit**, **Share**, **Sort A–Z**, **Move up**, **Move down**, **Delete** (confirm if it has items: "Delete Risotto and its 3 items?").
- **Edit item:** tapping an item opens a sheet: Name, Note, **Move to…** (a `<select>` of every container, labelled "Dinner" or "Dinner › Risotto", current one selected), [Save], [Delete]. Moving appends at the end of the target (P15) and shows "Moved Rice to Pasta" with Undo (D2). Duplicate name in the target → inline error, nothing saved.
- Items and subsections are reordered by drag handle **within their parent**. Row menus offer Move up / Move down as the keyboard alternative.
- Empty section: "Add items here, or group them in subsections like a recipe." with the Add item input focused-ready and a [+ Subsection] button.

### 7.4 Lists screen (`/`)

- Header "Lists", **New list** primary button (in the bottom bar on phones; top right of the page header from 1024 px). With no lists the empty state holds the only New list button and there is no bottom bar. Creating a list opens its build mode with the name field ready to edit.
- Active lists in manual order (drag handle). Each row: name, "12 items" plus " · 3 in cart" when any are ticked. Tap → `/lists/:id`.
- Row menu: **Share**, **Duplicate**, **Archive**, **Move up**, **Move down**, **Delete**.
- Link "Archive" (with count when > 0) at the bottom of the list.
- Banners (at most one, backup reminder first): backup reminder (§10.6), install hint (§11.5).
- Empty state: "Make a list, then add things from your library or type them in." [New list]
- From 1024 px (D12): lists are **cards in a 3-column grid**: name, count, a thin progress bar (ticked of total), a direct **Start shopping** button (disabled when the list is empty) and ⋮. Cards reorder by their handle. Archive and New list sit top right in the page header.

### 7.5 List build mode (`/lists/:id`)

#### 7.5.1 Header and menu
- Back to Lists. The list name is editable inline (tap to edit, Enter or blur saves, Escape cancels; empty reverts). On phones the name sits in the app bar with a pencil; editing turns the bar into a field with **Done** (§8.6 #7). From 768 px it is the page title.
- Menu: **Rename**, **Duplicate**, **Share**, **Archive** (no confirm, Undo toast, P10), **Delete** (confirm if it has items: "Delete Shopping 9 Dec and its 12 items?").
- View toggle **Grouped / Flat** (segmented control). The choice is stored globally in `meta.listView` and used by every list and by shopping mode.
- Primary action **Start shopping** (bottom bar on phones; page header with Share and ⋮ from 1024 px) → `/lists/:id/shop`. Disabled (still visible) when the list is empty.

#### 7.5.2 Quick add and picker entry
- An "Add an item…" input at the top. Enter adds an ad-hoc item (quantity 1, no sources) with no prompt and keeps focus. If the name is already on the list, it merges and shows the merge toast (§7.5.3); otherwise no toast (P9).
- **Add from library** button opens the picker (§7.5.5).

#### 7.5.3 Rows and edit sheet
- Row: name; quantity stepper (− value +, each button ≥ 44 px, labelled "Decrease quantity of Rice" / "Increase quantity of Rice"); note (small grey text, one line); source line (small grey, one line, truncated: "Risotto, Pasta"). Ad-hoc items have no source line.
- **Source label**: `subsectionName ?? sectionName`. The source line joins the unique labels with ", ".
- Tapping the row (outside the stepper) opens the edit sheet: Name, Note, Quantity (stepper), **Sources** (full list, "Dinner › Risotto", read-only; "Added by hand" for none), [Save], [Delete] ("Removed Rice" + Undo).
- Toasts:
  - Library single add, new: "Added Rice".
  - Any add that merges: "Parmesan is already on the list (from Risotto)" with **+1** (increments quantity by 1). Without "(from …)" when the existing item is ad hoc.
  - Subsection add: "Added 4 from Risotto · 2 already on the list" (no +1). With no merges: "Added 4 from Risotto". All merged: "All 6 from Risotto are already on the list".
- Empty list: "Add things from your library, or type them above." [Add from library]

#### 7.5.4 Grouped and Flat views (`src/domain/grouping.ts`)
```ts
interface ItemGroup { key: string; title: string; items: ListItem[] }
export function groupListItems(items: ListItem[], sectionsInOrder: Pick<Section,'name'>[]): ItemGroup[];
```
- **Grouped** (default): each item is grouped under the `sectionName` of its **first** source (matched by `nameKey`). Group order: groups whose name matches a current library section, in library order; then groups whose section no longer exists, A–Z, under their saved name (D3); then **"Other"** with ad-hoc items. Within a group, items are in `order`. Grouped view has no drag handles.
- **Flat**: all items in `order`. Items can be reordered by drag handle, including from the keyboard (D10). List item rows have no row menu.
- Since items are added at the end, "in the order they were added" holds until the user reorders in Flat view; Grouped view then follows the new order within each group.

#### 7.5.5 Library picker
- Opened by "Add from library". Below 1024 px: a full-screen sheet with a **Done** button (navigation hidden). From 1024 px: a 400 px **library column** beside the list column (≤ 720 px) inside the 1200 px page; it is **open by default** while building, × hides it and "Add from library" (shown pressed while open) brings it back. Open state lives in the `picker` Pinia store for the session.
- **Search box** at the top: filters items across all sections and subsections by `searchKey` substring (P14). Results are a flat list of matching items, each with its path ("Dinner › Risotto") and a + button. No matches: "Nothing in your library matches "xyz"."
- Without search: sections as an **accordion** (collapsed). An expanded section shows its direct items, then its subsections.
- Every **subsection row** has an **Add** button right next to its name that adds all its items in one tap (disabled when empty), plus a chevron to expand it and add single items.
- Every **item row** has a **+** button (`aria-label="Add Rice"`). Items already on the list show a subtle check and the quantity ("✓ ×2"), matched by `nameKey`. + on such an item merges (toast with +1).
- Search placeholder: "Search your library".
- Empty library: "Your library is empty. Add sections in your Library." [Go to library] (closes the sheet and opens Library).

### 7.6 Shopping mode (`/lists/:id/shop`)

- Header: back control **Edit list** (→ build mode), list name, progress "8 of 20" (ticked of total, `aria-live="polite"`).
- Large rows (60 px, never below 56 px): round checkbox, name, quantity "×2" only when above 1, note. No source lines, steppers or drag handles.
- Tapping anywhere on a row toggles it (the row is one `<button>`/checkbox with `aria-pressed` or a labelled checkbox). Ticked items move to an **"In cart"** group at the bottom, greyed and struck through, most recently ticked first (P11). Tapping again unticks it and it returns to its place. With the keyboard, focus follows the item to its new row.
- Unticked items follow the Grouped/Flat setting (same grouping as §7.5.4); "In cart" is one flat group.
- When every item is ticked, show "Everything is in the cart." above the button. **Never archive automatically.**
- **Finish & archive** button (bottom bar on phones; from 1024 px pinned bottom right of a centred 720 px column). If unticked items remain: confirm "3 items not ticked. Archive anyway?" [Archive] [Cancel] ("1 item not ticked…"). Archiving goes to `/` with "List archived" + Undo (D2). Undo makes it active again at its previous position.
- **Wake lock** (`useWakeLock`): request `navigator.wakeLock.request('screen')` on enter, release on leave, re-acquire on `visibilitychange` to visible. Feature-detect; fail silently.

### 7.7 Archive (`/archive`)

- Archived lists, newest `archivedAt` first. Row: name, "Archived 9 Dec 2026 · 12 items". Tap → read-only view at `/lists/:id`.
- Empty state: "Lists you finish shopping end up here." (no button).

### 7.8 Archived list, read-only (`/lists/:id` when archived)

- Banner "Archived 9 Dec 2026". Items shown as in Grouped/Flat view with ticked states, no steppers, no quick add, no picker, no drag.
- Actions live in the header ⋮ menu (Duplicate as new list, Restore, Delete); on phones the bottom bar also has **Duplicate as new list** (primary), from 1024 px it sits in the page header. **Duplicate as new list** (P12; goes to the new list's build mode, toast "Made a new list from Shopping 9 Dec"), **Restore** (active, at the end, checked states kept; toast "Restored Shopping 9 Dec"; stays on the list, now in build mode), **Delete** (confirm if items; Undo).

### 7.9 Settings (`/settings`)

Sections in this order (details in §10 and §12):
1. **Backup:** "Export backup", "Import backup", "Last backup: 9 Dec 2026" or "Last backup: never".
2. **Appearance:** Theme: System (default), Light, Dark.
3. **Install:** platform instructions and the Install button where available (§11.5).
4. **Data:** "Delete all data" (typed confirmation, §12.5).
5. **About:** "Listo", version (from `package.json`), build date (injected at build time with Vite `define`, e.g. `__BUILD_DATE__`).

One card per group. From 1024 px the cards sit in two columns (max 960 px): Backup, Appearance, Install on the left; Data and About on the right (D12).

### 7.10 Deleting and undo

- Deleting a section, subsection or list **that has content** asks for confirmation first, stating what will be removed (texts in §7.2, §7.3, §7.5.1). Deleting an item never asks.
- **Undo toast (5 s)** for: every delete (items included), import Replace, Finish & archive / Archive, Move to… (D2). Not for Sort A–Z, Restore, Duplicate or Replace all my data.
- When the action removes or archives the record on screen, the view navigates away first, then writes, then offers Undo (P24).
- Implementation: the operation returns a `Snapshot` (§6.5); `useUndo` keeps the **latest** one in memory; the toast's Undo calls `restoreSnapshot` in one transaction and shows "Restored". When a new toast replaces the old one, the old undo is dropped. The toast host lives in `App.vue`, so a toast survives route changes.

---

## 8. UI and design system

### 8.1 Guidelines

- **Layout (D12):** mobile-first. Content sits on **cards** (hairline border) over a tinted page colour. Breakpoints: **< 768 px** app bar + collapsible menu, one column, max 720 px, phone gutter 16 px; **≥ 768 px** top navbar, still one column (max 720 px, centred). Below 1024 px the shell applies this cap to every page, and the bottom bar's content lines up with the column (D16); **≥ 1024 px** multi-column pages up to 1200 px: List build = list column ≤ 720 + library column 400; Library = sections column 360 + section detail; Lists = 3-column card grid; Import = the three ways in side by side; Settings = two columns (max 960). Shopping mode is always one centred 720 px column. Sheets become centred 480 px dialogs from 1024 px (confirms 320–340 px). Respect `env(safe-area-inset-*)` for notch and home indicator (`viewport-fit=cover`).
- **Touch:** every target at least 44 × 44 px; shopping-mode rows at least 56 px tall. Primary actions in thumb reach (bottom of the screen on mobile).
- **Theme:** light and dark, following the system by default. One accent colour (a fresh green), neutral greys, WCAG 2.1 AA contrast for text and controls in both themes.
- **Typography:** system font stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`), no web fonts. Content and inputs 17 px (never below 16 px, so iOS doesn't zoom on input focus); 14–15 px only for secondary metadata. Type scale in §8.2.
- **Density:** compact list rows; secondary text (notes, sources) is one line, smaller, grey, ellipsis; full text in the edit sheet.
- **Sheets and dialogs:** bottom sheets for create/edit below 1024 px (title bar, ×, fields, footer with Delete left and Save right; no grab handle), centred dialogs with an added Cancel from 1024 px; full-screen sheets (picker, scanner) on phones. Confirm dialogs only for destructive actions with content; everything else is undoable.
- **Feedback:** toasts at the bottom, above the bottom bar on phones, centred over the main column on wide pages (never under the library column). One toast at a time; a new one replaces the old. Toasts with an action (Undo, +1) 5 s, others 3 s (P19).
- **Motion:** short, subtle (≤ 200 ms); none when `prefers-reduced-motion: reduce`.
- **Empty states:** one sentence and at most one button.
- **Copy:** plain, short English, sentence case, no exclamation marks.

**Design source.** The **"Listo design"** claude.ai design artifact (slug `a265072c-415f-4dde-891f-3916ec955d0a`, owner-private), made from [`docs/design-brief.md`](docs/design-brief.md). How to open it, the board list and the mapping to code are in the `ui-components` skill (`reference/reading-the-design.md`). UI stories cite its boards in a "Design refs" row. This plan and the stories win over the design (§8.7).

### 8.2 Design tokens (`src/styles/tokens.css`)

Values from the design's **Foundations** board, version 2 (D9, D12). Every component uses tokens, never raw values. Contrast figures are on the board.

| Token | Design name | Use | Light | Dark |
|---|---|---|---|---|
| `--color-page` | color.page | Page background behind cards (phone and desktop) | `#F2F4F1` | `#0E100E` |
| `--color-card` | color.card | Cards, app bar, navbar, bottom bar, menu panel | `#FFFFFF` | `#181B18` |
| `--color-bg` | color.bg | Inputs, plain surfaces | `#FFFFFF` | `#101210` |
| `--color-surface` | color.surface | Subsection bands, In cart card | `#F4F5F3` | `#191C19` |
| `--color-surface-2` | color.surface2 | Segmented track, search box, pressed rows | `#E9ECE8` | `#262B26` |
| `--color-sheet` | color.sheet | Sheets, dialogs, menus | `#FFFFFF` | `#1B1E1B` |
| `--color-border` | color.border | Hairlines and card edges (decorative) | `#DCE0DB` | `#2F352F` |
| `--color-control` | color.control | Field borders, unticked checkbox | `#7A827A` | `#7C857C` |
| `--color-text` | color.text | Primary text | `#161916` | `#ECEFEB` |
| `--color-text-muted` | color.text2 | Secondary text: notes, sources, counts | `#565D56` | `#A7AFA6` |
| `--color-accent` | color.accent | Primary fill, ticked checkbox, progress | `#12813C` | `#4BC97B` |
| `--color-on-accent` | color.onAccent | Text and icons on accent | `#FFFFFF` | `#05200F` |
| `--color-accent-text` | color.accentText | Links, ghost buttons, current nav item, + icons | `#0F7536` | `#5ED68C` |
| `--color-accent-subtle` | color.accentSubtle | Secondary button fill, ×2 badge, highlights | `#E5F3E9` | `#173520` |
| `--color-danger` | color.danger | Error and destructive text and icons | `#BF2A21` | `#FF8177` |
| `--color-danger-fill` | color.dangerFill | Danger button fill | `#BF2A21` | `#F26A5F` |
| `--color-danger-subtle` | color.dangerSubtle | Error banner background | `#FBEAE9` | `#3A1916` |
| `--color-focus` | color.focus | Focus ring (2 px ring + 2 px gap) | `#1F5FDB` | `#8AB4FF` |
| `--color-toast-bg` | color.toastBg | Toast background (inverted in both themes) | `#1D211D` | `#E9ECE8` |
| `--color-scrim` | color.scrim | Behind sheets and dialogs | `rgba(12, 15, 12, 0.45)` | `rgba(0, 0, 0, 0.62)` |
| `--color-disabled-bg` / `--color-disabled-text` | color.disabledBg / disabledText | Disabled controls | `#ECEEEB` / `#9BA29A` | `#212521` / `#5F675F` |

Toast text, toast action and on-danger colours: read them from the Foundations and Components boards. The QR code is always `#000000` on `#FFFFFF` in both themes.

**Type** (system font stack; size / line height · weight): `--type-page-title` 30/38·800 (desktop page titles; 26 for import previews and shopping mode on phones; letter-spacing −1.5 %), `--type-app-bar` 18/24·700 (phone app bar; 17 for sheet bars and card titles), `--type-shop-item` 20/26·600, `--type-sheet-title` 19/25·700, `--type-body` 17/22·400, `--type-button` 16/20·600, `--type-secondary` 15/20·400, `--type-small` 14/19·400 (notes, sources), `--type-group-heading` 14/18·700.

**Spacing:** `--space-4` 4, `--space-8` 8, `--space-12` 12, `--space-16` 16, `--space-20` 20, `--space-24` 24, `--space-32` 32, `--space-48` 48 px.

**Radii:** `--radius-sm` 6 (tags, checkbox box), `--radius-control` 8 (fields, buttons, toggles, menu items), `--radius-lg` 10 (large buttons, alerts), `--radius-card` 12 (cards, toasts, popovers), `--radius-sheet` 16 (sheets, dialogs), `--radius-full` (checkbox, stepper).

**Layout:** `--tap-min` 44 px; `--row-min` 52 px; `--row-shop` 60 px (≥ 56); `--app-bar-height` 56 px; `--navbar-height` 64 px; `--page-max` 1200 px; `--content-max` 720 px (one column, list column, shopping); `--library-column` 400 px; `--master-width` 360 px; `--settings-max` 960 px; `--dialog-width` 480 px; `--stepper-width` 112 px; `--duration` 150 ms (menu panel, neighbours sliding; 0 under reduced motion). Breakpoints 768 px and 1024 px (media queries can't use custom properties: keep them as named constants in one place).

**Elevation:** three levels (page, raised: sheet, menu panel, popover, dialog; toast). Content cards never have shadows: light = white cards with a hairline on the tinted page; dark = cards one step lighter than the page with a hairline. Raised layers: light adds a soft shadow; dark uses a 1 px border plus a lighter surface, and popovers add a deep shadow only to separate from content. Toasts invert in both themes.

**Focus:** `:focus-visible` only: a 2 px ring in `--color-focus` with a 2 px gap in the page colour, following the element's radius. Text inputs show a 2 px focus border instead of the ring.

**Icons:** Lucide line icons (24 px grid, 2 px stroke, round caps, `currentColor`), used at 18–24 px; icon buttons have a 44 × 44 hit area with a 22 px icon. Needed besides the content icons: Menu, More (⋮), Back, Close, Start shopping.

Theme is applied by `data-theme="light|dark"` on `<html>`; "system" removes the attribute and uses `prefers-color-scheme`.

### 8.3 Shared components (`src/components/`)

One story owns each shared component (§17.1). Other stories reuse them and must not create look-alikes.

| Component | Purpose |
|---|---|
| `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar` | Layout, safe areas and navigation (D12): `AppBar` (< 768 px: logo or Back, title, actions, Menu button), `NavMenu` (the collapsible panel; focus management per §7.1), `NavBar` (≥ 768 px top navbar), `BottomBar` (phone primary action) |
| `PageHeader` | One API for back, title (optionally inline-editable with a pencil and Done), meta line and actions. Below 768 px it renders into the `AppBar` (title and actions) with the meta line under it; from 768 px it renders in the page (back link, 30 px title, meta, actions right-aligned) |
| `AppButton`, `IconButton` | Buttons (primary, secondary, danger, ghost, neutral for Cancel); `IconButton` requires `label` → `aria-label` |
| `AppIcon` | Inline SVG icons by name |
| `TextField`, `TextArea` | Labelled inputs with inline error text (`aria-describedby`, `aria-invalid`) |
| `AddItemInput` | Enter-to-add input that keeps focus and shows inline errors |
| `AppSheet` | Bottom sheet / centred dialog; focus trap; Escape and backdrop close; returns focus to the trigger |
| `ConfirmDialog`, `TypedConfirmDialog` | Destructive confirmations |
| `RowMenu` | "More" menu: a **popover** anchored to ⋮ on **every** screen size (D12): 44 px items, a divider before Delete (red), opens below the button or above it near the bottom edge; arrow keys move, Escape closes, focus returns to ⋮ |
| `DragList` | `vuedraggable` wrapper with handle, touch + mouse, **plus keyboard on the handle** (D10: Space lifts, ↑/↓ moves, Space drops, Escape cancels, moves announced); lifted row uses menu elevation, 3 px accent drop line; emits `reorder(ids)` |
| `QuantityStepper` | −/value/+ with limits; fixed 112 px, 32 px visible circles in 44 px targets |
| `SegmentedControl` | Grouped/Flat, theme |
| `CollapsibleRow` | Accordion row (`aria-expanded`) |
| `ToastHost` | Renders the toast store (`role="status"`, `aria-live="polite"`), action button |
| `EmptyState`, `AppBanner` | Empty states and dismissible banners |
| `QrCode` | Renders a link as a QR on `<canvas>`/`<img>` (§9.4) |
| `ShareSheet` | §9.4 |

### 8.4 Composables

`useLiveQuery` (§6.1), `useToast` (`show({ message, action?, duration? })`), `useUndo` (`offer(snapshot, message)`), `useWakeLock`, `useInstallPrompt` (captures `beforeinstallprompt` **in `main.ts` before mount**, exposes `canInstall`, `install()`), `useStandalone` (`matchMedia('(display-mode: standalone)')` or `navigator.standalone === true`), `useShare` (feature-detects `navigator.share` and `canShare({ files })`), `useClipboard` (write/read with fallbacks; read only on a user gesture), `useTheme`, `useMediaQuery` (with `useBreakpoints()` exposing `isNavbar` ≥ 768 px and `isWide` ≥ 1024 px), `useListView`.

### 8.5 Accessibility

- Semantic HTML (`<main>`, `<nav>`, `<header>`, lists as `<ul>`, headings in order), one `<h1>` per view.
- Every icon button has an `aria-label`. Visible focus ring (`--color-focus`, 2 px) on every interactive element.
- Keyboard on desktop: Enter adds in add inputs; Escape closes sheets, dialogs and menus; focus moves into a sheet on open and back to the trigger on close. After deleting a row, focus moves to the next row (or the previous, or the add input).
- Drag-and-drop is keyboard-operable on the handle and, where the row has a menu, also has Move up / Move down (D10).
- Toasts announce through `aria-live="polite"`; the progress in shopping mode is live too.
- Checked state in shopping mode is exposed (`aria-pressed` or a real checkbox) with the name as its label.

### 8.6 Visual decisions from the design (adopted)

From design version 2 (D9, D12). Each is noted on the boards where it shows.

1. **Accent and app icon:** light accent `#12813C`, accent text `#0F7536`; icon = **a placeholder (D17)**: a plain rounded square of the accent with no mark, until the owner's own logo replaces it (LST-30); maskable and 180 px versions full bleed, with any future mark inside the 80 % safe circle.
2. **List row at 360 px:** stepper fixed at 112 px and never shrinks; the name takes the rest and wraps to **2 lines** max; note and source line are one line each and truncate first (source line has a ↳ icon). Flat view handles take 40 px; the text column keeps at least 150 px. "Add from library" drops its icon below 390 px.
3. **Row menus:** a popover anchored to ⋮ on every screen size (§8.3).
4. **Shopping mode:** press tints the row; on release the circle fills (80 ms), then the row fades and collapses (120 ms) into the top of "In cart", 200 ms in total; reduced motion: instant. In cart is a grey card, struck through. Rows are 60 px, one button each. Progress "1 of 6" top right plus a thin bar; the header has only **Edit list** and the progress (no Menu). **Finish & archive** is secondary while items remain and becomes primary when all are ticked.
5. **Wide layouts:** §8.1 and D12. Toasts centre over the main column; "Add from library" shows pressed while the library column is open.
6. **Group headings:** 14 px bold secondary text **above each group card**, no rules; orphan groups and "Other" look the same. Each group is its own card; Flat view is one card.
7. **Inline list-name editing:** the name carries a pencil (in the app bar on phones, the page title from 768 px); tap → field with the text selected and a **Done** button; Enter saves, Escape cancels, empty shows "Enter a name." and keeps the old name.
8. **Cards and elevation:** §8.2.
9. **Dark accent and QR:** dark accent `#4BC97B` with near-black text; the QR keeps its own white block with quiet zone (no border); the full-screen QR is white in both themes.
10. **Navigation:** app bar + collapsible menu below 768 px, top navbar from 768 px, no tab bar or sidebar (§7.1).

Also adopted from the boards: name/note fields show a character counter ("8 / 80") while focused or near the limit, red at the limit; desktop dialogs add a **Cancel** button; in a library container the item just added is tinted with the accent for 1 s (not under reduced motion); a moved item is briefly tinted in its opened target container; the Archive link on Lists is hidden when there are no archived lists; Archive rows have a ⋮ menu (Duplicate as new list, Restore, Delete); confirm dialogs put initial focus on **Cancel** (the typed confirm starts in its field); the scanner gives a short vibration on success where `navigator.vibrate` exists (feature-detected, silent otherwise); on camera failure the scan button is disabled with the message under it; banners sit above the first card, one at a time; segmented control 44 px track with 40 px segments; shopping checkbox 30 px.

### 8.7 Where the design differs from this plan (resolved)

Checked against design version 2 (`1797011372-f873`).

| Design shows | Resolution |
|---|---|
| Undo after Library Sort A–Z, import Merge / Keep both and backup Merge | **Plan wins (D11):** those toasts have no Undo. Only deletes, import Replace, archive and Move to… are undoable (D2). |
| Duplicate matching "ignores case and accents" (Section board, inline error note) | **Plan wins (D11):** `nameKey` ignores case only. Accent-insensitive matching is for picker search only (P14). |
| "Removed" toast for "stepper below 1, or Delete" (List build board, toasts) | **Plan wins:** − is disabled at 1; removing is only via Delete in the edit sheet ("Removed Rice" + Undo). |
| Archived list delete confirm "Delete Shopping 2 Dec?" | **Plan wins:** "Delete Shopping 2 Dec and its 2 items?" (same rule as every list, §7.5.1). |
| Accessible names "More options for Dinner", "Remove one" icon | **Plan wins:** "More actions for Dinner", "Decrease quantity of Rice" / "Increase quantity of Rice" (§7.5.3); design `aria-*` is never the spec (§8.5). Adopted from the design: "Menu" / "Close menu", "Close", "Back", "Reorder Dinner" for handles, "Add section" / "Add subsection". |
| Components board: toasts "above the tab bar"; Foundations: `color.bar` "(tab bar)" and `type.tab` | Leftovers from version 1: there is no tab bar (D12). Toasts sit above the bottom bar; `--color-card` covers bars; no tab type. |
| Navigation and wide layouts replace PLAN's tab bar, sidebar and picker panel | **Adopted (D12).** |
| Subsection import: "New section…" opens the New section sheet and creates the section at once | **Plan wins (D13):** a Name field (prefilled with the subsection's name) appears under the select; the section is created only when the import is confirmed (§9.6 `newSectionName`). |
| Sort A–Z toast | **Plan wins (D13):** no toast. |
| Sample data not in the fixture ("Weekly shop", "Snacks", "Salads", "Milk", "Bread", olive-oil name) | Placeholders only; never seed data. |

---

## 9. Sharing and import

Sharing sends a one-time snapshot copy. Nothing is ever synced afterwards. A **list**, a **section** (with its subsections) or a **subsection** can be shared. Every share produces **one link** that contains the compressed data; the QR code, the copied code and the share-sheet message are all that same link.

### 9.1 Payload format v1 (`src/sharing/envelope.ts`)

JSON with short keys, compressed with `lz-string` `compressToEncodedURIComponent`.

```ts
type Envelope =
  | { v: 1; t: 'list';       d: { n: string; i: SharedListItem[] } }
  | { v: 1; t: 'section';    d: SharedSection }
  | { v: 1; t: 'subsection'; d: SharedSubsection };

type SharedSource     = [section: string] | [section: string, subsection: string]; // D1
type SharedListItem   = [name: string, qty: number, note?: string, sources?: SharedSource[]];
type SharedLibItem    = [name: string, note?: string];
type SharedSubsection = { n: string; o?: string; i: SharedLibItem[] };
type SharedSection    = { n: string; o?: string; i: SharedLibItem[]; s: SharedSubsection[] };
```

- `n` = name, `o` = note, `i` = items, `s` = subsections. Array order is the order.
- Leave out empty optional fields. Trailing tuple elements are dropped when empty; when `sources` is present but the note is empty, the note is written as `""`.
- IDs, timestamps, order values and checked states are never sent. Shared list items always arrive unticked.

Example (a list with one ad-hoc item and one item with two sources):
```json
{"v":1,"t":"list","d":{"n":"Shopping 9 Dec","i":[["Milk",2],["Parmesan",1,"",[["Dinner","Risotto"],["Dinner","Pasta"]]]]}}
```

### 9.2 Encoding (`src/sharing/encode.ts`)

```ts
listToEnvelope(listId: ID, opts: { onlyUnticked: boolean }): Promise<Envelope>;
sectionToEnvelope(sectionId: ID): Promise<Envelope>;
subsectionToEnvelope(subsectionId: ID): Promise<Envelope>;
encodeEnvelope(e: Envelope): string;            // "1." + compressToEncodedURIComponent(JSON)
buildShareLink(code: string, origin = window.location.origin): string; // `${origin}/import#${code}`
```
- **Link format:** `https://<host>/import#1.<compressed>`. `1.` is the link format version. The data is in the URL fragment, so it is never sent to the server. **Never hard-code the domain.**

### 9.3 Decoding (`src/sharing/decode.ts`)

```ts
extractCode(input: string): string | null;      // full link, bare "1.xxx", or text containing either
decodeCode(code: string): Result<Envelope>;     // codes: 'unreadable' | 'newer_version' | 'too_large'
parseJsonFile(text: string): Result<{ kind: 'envelope'; envelope: Envelope } | { kind: 'backup'; backup: Backup }>;
```
- `extractCode` trims whitespace and finds `(\d+)\.([A-Za-z0-9+\-$]+)` after `#`, at the start, or after whitespace.
- Prefix number > 1, or `v` > 1 in the JSON → `newer_version`. Any other failure (bad prefix, decompress returns null/empty, invalid JSON, schema failure) → `unreadable`.
- Limits before work: code longer than 100,000 characters → `too_large`; decompressed text longer than 2,000,000 characters → `too_large`; JSON files larger than 10 MB → `too_large`.

### 9.4 Share sheet (`ShareSheet`)

Opened from the menu of a list, section or subsection. It shows:
- Title "Share Dinner" and a one-line summary ("2 subsections · 14 items").
- The **QR code** of the link (`qrcode`, error correction **M**, dark modules on a **white** background with quiet zone even in dark mode, sized to the sheet width up to 320 px). Tap → full-screen QR overlay (tap or Escape to close).
- **Share…** → `navigator.share({ title: 'Listo: Dinner', text: 'Dinner, shared from Listo', url: link })`. Hidden when `navigator.share` is missing. `AbortError` is ignored.
- **Copy link** → clipboard; toast "Link copied".
- **Save as file** → `listo-<name>.json` (name lower-cased, non-alphanumerics to `-`, collapsed), content = the uncompressed envelope JSON, pretty-printed. Via `navigator.share({ files })` where `canShare` allows it, otherwise a download.
- For lists with ticked items: checkbox **"Only unticked items"**, on by default; toggling re-encodes.
- **Size limits** (on the link length):
  - ≤ 1,800 characters: everything shown.
  - 1,801–30,000: no QR; text "Too large for a QR code, share the link or file instead."
  - > 30,000: file only; text "Too large to share as a link, save it as a file instead."
- Empty list (or nothing unticked): "There is nothing to share." and no actions.

### 9.5 Validation (`zod`)

- Reject unknown `v`/`t`, missing fields, wrong types.
- Truncate names to 80 and notes to 200 characters after trimming. Names that are empty after trimming: the item is dropped; an empty list/section/subsection name → `unreadable`.
- Quantity: round, then clamp to 1–99; non-numbers → 1.
- More than **2,000 items** in total (list items, or section direct + subsection items) → rejected with `too_large` (P5).
- Duplicates inside one container collapse by `nameKey` (first kept, merge rules, P6). Duplicate subsection names inside a section merge their items.
- Unknown extra keys are stripped.

### 9.6 Import preview and conflicts (`src/sharing/importer.ts`)

After decoding, the import session (Pinia `importSession`) holds the envelope. The preview shows the type ("List", "Section", "Subsection"), the name, counts ("2 subsections · 14 items"), and a read-only list of the contents. **Nothing is saved until the user confirms.**

```ts
type ImportChoice = 'new' | 'merge' | 'replace' | 'keepBoth';
findClash(e: Envelope, targetSectionId?: ID): Promise<{ id: ID; name: string } | null>;
importList(e: ListEnvelope, choice: ImportChoice): Promise<{ listId: ID; name: string; snapshot?: Snapshot }>;
importSection(e: SectionEnvelope, choice: ImportChoice): Promise<{ sectionId: ID; name: string; snapshot?: Snapshot }>;
importSubsection(e: SubsectionEnvelope, target: { sectionId: ID } | { newSectionName: string }, choice: ImportChoice): Promise<{ sectionId: ID; subsectionId: ID; name: string; sectionName: string; snapshot?: Snapshot }>;
// name = as saved (imported name for new / replace / keep both, existing name for merge). ImportChoice lives in src/domain/types.ts.
// The clash is re-checked inside the write transaction; if it has gone, merge / replace fall back to 'new'.
```

| Imported | No name clash | Name clash (same `nameKey`) |
|---|---|---|
| List | **Save as new list** | **Merge** into the existing **active** list (D7), **Replace** it, or **Keep both** ("Shopping 9 Dec (2)") |
| Section | **Add to library** | **Merge**, **Replace** or **Keep both** ("Dinner (2)") |
| Subsection | Pick a target section (a select of existing sections plus "New section…", whose name defaults to the subsection's name), then **Add** | The same three choices within the target section |
| Backup file | **Replace all my data** or **Merge** (§10) | Merge applies the section and list rules to every entry |

- **Merge** adds only what is missing, matching subsections and items by `nameKey`. Existing names, notes (P7), quantities and order are kept; new entries go at the end. For lists, the list merge rules (§5.3) apply: sources are added, empty notes are filled, quantities and checked states don't change.
- **Replace** deletes the existing entry (cascade) and inserts the imported one **at the same position** (`order`), in one transaction, with an Undo toast that restores the old entry and removes the new one.
- **Keep both** inserts the import under the first free name (§5.4), at the end.
- New imported records get new IDs, `order` from array position, `createdAt = updatedAt = now`. Imported list items are unticked; sources come from the `SharedSource` arrays.
- After success: toast and navigate to the imported list or section (for a subsection: its section). Toasts (D13):

  | | List | Section | Subsection |
  |---|---|---|---|
  | New / Add | "Saved Shopping 9 Dec" | "Added Dinner to the library" | "Added Risotto to Dinner" |
  | Merge | "Merged into Shopping 9 Dec" | "Merged into Dinner" | "Merged into Risotto" |
  | Replace (+ Undo) | "Replaced Shopping 9 Dec" | "Replaced Dinner" | "Replaced Risotto" |
  | Keep both | "Saved Shopping 9 Dec (2)" | "Added Dinner (2) to the library" | "Added Risotto (2) to Dinner" |

### 9.7 Import page (`/import`)

Three inputs, plus a fourth path by link:
1. **Scan with camera** button: starts `qr-scanner` (uses `BarcodeDetector` where available, its worker elsewhere), rear camera (`preferredCamera: 'environment'`), a video viewfinder and a Cancel button. The camera starts only on tap and stops on success, cancel, leaving the page or the page becoming hidden. Permission denied or no camera: "Can't use the camera. Upload a picture of the code or paste the code instead." A QR that isn't a Listo code: "This QR code isn't a Listo code."
2. **Upload a QR image:** file input `accept="image/*"` (e.g. a screenshot from WhatsApp), decoded with `QrScanner.scanImage`. No QR found: "No QR code found in this picture."
3. **Paste code:** a text area accepting a full link, the `1.<compressed>` part or a message containing it, and a **Paste** button (clipboard read, shown only when supported) and **Continue**.
4. **Opening a share link** (`/import#1.…`): the app opens directly on the preview. On mount, the view reads `location.hash`, then clears it with `history.replaceState(history.state, '', '/import')` (keeping Vue Router's state).
- **Choose a file:** a file input `accept=".json,application/json"` for a share file or a backup file; backups go to the backup flow (§10.3).
- **Layout:** phones: two cards (scanner first and primary, then image upload), then Paste code (Continue disabled until there is text) and Choose a file. From 1024 px (D12) the three ways in sit side by side as cards (scanner first) with Choose a file in the page header; previews use a 720 px column. A recognised scan goes straight to the preview. Errors sit under Paste code for pasted text, and as an alert under the buttons for scans, images and files; editing the field clears its error.

**iOS caveat:** a link opened from WhatsApp or the camera opens in Safari, whose storage is separate from the installed home-screen app. When `/import` is opened **with data in the hash** and the app is **not standalone** (`useStandalone()` false), the preview shows two actions: **Import here** and **Copy code for the installed app** (copies the full link; toast "Code copied"), with the hint: "Using Listo from your home screen? Copy the code, open Listo and paste it on the Import page." The in-app scanner avoids this problem and is the primary path (first on the page).

**Errors** (shown on the Import page with the inputs still available):
- `unreadable`: "This code couldn't be read. Ask for a new one."
- `newer_version`: "This was shared from a newer version of Listo. Update the app and try again." Also calls `registration.update()` on the service worker.
- `too_large`: "This code is too large to import."

### 9.8 Security of imports

All imported data is untrusted. Render it as text only (no `v-html`); never execute, fetch or navigate based on it; never use imported strings as CSS, attribute names or URLs. Validation (§9.5) happens before anything reaches the preview.

---

## 10. Backup

### 10.1 File format (`src/domain/backupFormat.ts`, re-exported by `src/db/backup.ts`)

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
Full records with IDs (P16). File name `listo-backup-YYYY-MM-DD.json`, pretty-printed JSON. Validated with `zod` on import (same string limits as §5.3; records whose parent is missing are dropped; `nameKey` is recomputed; `v` > 1 → `newer_version`).

### 10.2 Export

"Export backup" builds the file, then shares it with `navigator.share({ files: [file], title: 'Listo backup' })` where `navigator.canShare({ files })` is true, otherwise downloads it. On success (or on a download), set `meta.lastBackupAt = now` and toast "Backup saved". `AbortError` from the share sheet → nothing changes, no toast.

### 10.3 Import

"Import backup" (Settings) or a backup file chosen on the Import page opens a preview: "Backup from 9 Dec 2026: 8 sections, 3 subsections, 112 items, 5 lists." with **Replace all my data** and **Merge**.

### 10.4 Replace all my data (D5)

1. Confirm dialog: "Replace all your data with this backup? Your 8 sections and 5 lists will be deleted. A backup of your current data is saved first." [Replace] [Cancel]. If the current database is empty, leave out the second and third sentences and skip step 2.
2. Run Export backup (§10.2) for the current data. If it fails or the user cancels the share sheet, stop: toast "Nothing was replaced. Save a backup of your current data first." 
3. One transaction: clear the five data tables, `bulkAdd` the backup records with their IDs. `meta` is kept, except `firstDataAt` is set if unset.
4. Toast "Backup restored" and navigate to `/`. **No Undo.**

### 10.5 Merge

One transaction. Sections merge as in §9.6 (by `nameKey`; subsections and items by `nameKey`; new records get new IDs). **Active** lists merge by `nameKey` with active lists (list merge rules, D7); non-clashing active lists are added as saved, ticked items included (D14). **Archived** lists are added as archived with their original `id`, `archivedAt` and checked states, skipped if that `id` already exists (P8). Toast "Backup merged". Importing the same backup twice changes nothing the second time.

### 10.6 Backup reminder (D6)

On the Lists screen, show a dismissible banner "You haven't backed up your lists in a while. [Export backup] [×]" when:
- there is any data (at least one section or list), and
- `now − (lastBackupAt ?? firstDataAt) > 30 days`, and
- not dismissed in the last 30 days (`backupReminderDismissedAt`).

Export backup from the banner runs §10.2 directly.

---

## 11. PWA, offline and platform

### 11.1 Offline

After the first visit, every feature works with no network. The server is contacted only to load the app and check for new versions.

- `vite-plugin-pwa` with `generateSW`: precache the whole app shell and all assets (JS, CSS, HTML, icons, `theme-init.js`, the `qr-scanner` worker). `navigateFallback: '/index.html'` so deep links (including `/import#…`) work offline. No runtime caching of other origins (there are none).

### 11.2 Updates (P1)

- A new service worker **does not take over open pages and never reloads them**. It activates when all Listo windows are closed, so the next launch runs the new version. No update prompt. Configure accordingly (e.g. `registerType: 'prompt'` with no prompt UI, Workbox `skipWaiting: false`, `clientsClaim: false`), and document this in the README "Decisions".
- Check for updates on start and when the page becomes visible, at most once an hour (`registration.update()`), and when a `newer_version` payload is seen.

### 11.3 Manifest and head

- `name: "Listo"`, `short_name: "Listo"`, `description`, `display: "standalone"`, `start_url: "/"`, `scope: "/"`, `id: "/"`, no `orientation` lock, `theme_color` and `background_color` = the light theme `--color-bg`/accent as chosen.
- Icons: 192, 512 and 512 maskable PNG, plus `apple-touch-icon` 180 px, favicon SVG. A simple original mark: a check inside a rounded square in the accent colour.
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `apple-mobile-web-app-capable`, `mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` (`default`), `apple-mobile-web-app-title`, `theme-color` for light and dark (`media` attribute).

### 11.4 Storage

IndexedDB via Dexie. `navigator.storage.persist()` after the first data is saved (§6.2). Never use `localStorage` for user data; the only `localStorage` key is `listo.theme` (P13).

### 11.5 Install

- **Android/Chrome:** `useInstallPrompt` captures `beforeinstallprompt`. Settings shows an **Install app** button while it is available. The Lists screen shows, once, a dismissible banner "Install Listo to use it offline like an app. [Install] [×]" after the first list is created, if the prompt is available and `installHintDismissed` is not set.
- **iOS:** Settings shows "In Safari, tap Share, then Add to Home Screen."
- Already standalone: Settings shows "Listo is installed on this device."
- Desktop without a prompt: "Use your browser's install option in the address bar or menu."

### 11.6 Platform notes (for the README)

- iOS Safari may delete script-written storage after 7 days without use for sites not on the home screen; installed apps are exempt. The installed app has storage separate from Safari. Hence install help, the backup reminder and the import caveat.
- Feature-detect everything optional: `navigator.share`, `canShare`, `navigator.wakeLock`, `BarcodeDetector` (qr-scanner handles it), clipboard read/write, `storage.persist`, `beforeinstallprompt`.

### 11.7 Browser support

Current and previous major versions of Safari iOS (17+), Chrome Android, and desktop Chrome, Edge, Firefox and Safari.

---

## 12. Settings details

### 12.1 Backup
§10.2–§10.4. "Last backup: 9 Dec 2026" (date format §13.2) or "Last backup: never".

### 12.2 Install help
§11.5.

### 12.3 Theme (P13)
Radio group System / Light / Dark. Saving writes `meta.theme` and `localStorage['listo.theme']`, and updates `data-theme` on `<html>` immediately. `public/theme-init.js` (loaded with a plain `<script src>` in `<head>`, before the CSS) reads `localStorage['listo.theme']` and sets `data-theme`. "System" follows `prefers-color-scheme` live.

### 12.4 About
"Listo", "Version 1.0.0", "Built 11 Dec 2026", plus "Everything stays on this device. Nothing is sent anywhere unless you share it."

### 12.5 Delete all data (P17)
`TypedConfirmDialog`: "This deletes all your lists and your whole library from this device. It can't be undone. Type delete to confirm." The confirm button is enabled only when the input equals `delete` (trimmed, case-insensitive). Clears all six tables and `localStorage['listo.theme']`, resets the theme to System, toast "All data deleted", navigates to `/`.

---

## 13. Copy and formats

### 13.1 Rules
Plain, short English. Sentence case. No exclamation marks. Names inside messages are shown as typed, except that a duplicate-name message names the record already stored ("dinner" next to "Dinner" says "…called Dinner."; user decision after LST-10 and LST-13). Plurals: "1 item", "2 items"; "1 subsection", "2 subsections".

### 13.2 Formats
- Dates in the UI: `9 Dec 2026` (day, short month from the fixed array, year). Default list name: `Shopping 9 Dec` (no year).
- Counts summary: "2 subsections · 14 items" (zero parts left out; "Empty" when both are zero).

### 13.3 Message catalogue
Every user-facing string from §7–§12 is collected in one place, `src/domain/copy.ts` (functions for messages with values, e.g. `copy.mergedToast(name, from?)`), so stories and tests share the exact wording. Tests assert these strings.

### 13.4 Wording added by the design (D9, D12)
- **Sheet and dialog titles:** "Add from library", "Edit item", "New section", "Delete section", "Finish & archive", "Replace all data", "Delete all data", "Restore a backup", "Share Dinner" (`Share <name>`). Derived by the planner for consistency: "Edit section", "New subsection", "Edit subsection".
- **Field and group labels:** "Name", "Note", "Quantity", "Sources", "Move to…", "Theme", "Paste code", "Add to section"; Section screen headings "Items" and "Subsections".
- **Buttons:** "Done", "Cancel", "Close", "Save", "Delete", "Paste", "Continue", "Install app", "Restore", "Replace" (backup confirm), "Archive" (archive confirm). "+ Section" / "+ Subsection" show "Section" / "Subsection" beside a + icon, with accessible names "Add section" / "Add subsection".
- **Inputs:** placeholder "Search your library"; "Add item" input in a subsection has the accessible name "Add item to Risotto".
- **Import clash:** "You already have a section called Dinner." (lists, derived: "You already have a list called Shopping 9 Dec.") · **Merge** "Add the new items to your Dinner and keep everything already there." · **Replace** "Swap your Dinner for this one." · **Keep both** "Add this one as a new section, "Dinner (2)"." (lists, derived: "Add this one as a new list, "Shopping 9 Dec (2)".").
- **Navigation:** "Menu" / "Close menu" (Menu button names), "Back", "Close". Picker empty library: "Your library is empty. Add sections in your Library." (replaces "…in the Library tab."). Desktop list cards: "Start shopping". Desktop Library with no section selected (derived): "Choose a section to see what's in it."
- **Toasts:** "Link copied", "Code copied", "Couldn't save the backup. Try again." (export failed), "Nothing was deleted. Try again." (Delete all data failed), "1 from Risotto is already on the list" (subsection of one item, all merged). Deletes (D13, all with Undo): "Deleted Dinner" (section), "Deleted Risotto" (subsection), "Deleted Rice" (library item), "Deleted Shopping 9 Dec" (list, active or archived); list items stay "Removed Rice". Import toasts: §9.6.
- **Keyboard drag announcements** (D10, D13; polite live region): "Picked up Rice. Use the arrow keys to move it, Space to drop, Escape to cancel." · "Rice, position 3 of 6." · "Dropped Rice at position 3 of 6." · "Cancelled. Rice is back at position 2 of 6."
- **Picker on-list label:** the visible "✓ ×2" has the accessible text "On the list, quantity 2".
- **Delete all data:** the typed-confirm field is labelled "Type delete".
- **Missing pages:** [Go to lists] / [Go to library] (§7.1).
- **Derived while writing the stories (D14):** dialog titles "Delete subsection", "Delete list"; subsection import clash "You already have a subsection called Risotto in Dinner." and Keep both "Add this one as a new subsection, "Risotto (2)"."; failures "Couldn't undo that.", "Nothing was imported. Try again.", "Nothing was merged. Try again."; accessible names: logo link "Listo", Grouped/Flat "List view", banner × "Close", QR button "Show QR code full screen"; drag-handle hint "Press Space to pick up, then use the arrow keys to move it."; import-only limits "Use 80 characters or fewer." / "Use 200 characters or fewer."; About on one line "Version 1.0.0 · Built 11 Dec 2026".
- **Type labels** on previews: "List", "Section", "Subsection", "Backup".

---

## 14. Security, privacy and deployment

### 14.1 Privacy
No network calls beyond loading the app and checking for updates. No analytics, telemetry, error reporting services, fonts or CDNs. Share links put data only in the URL fragment. Everything stays on the device.

### 14.2 Hosting
Static site on Vercel (free plan). The repository is deployable; the owner connects it to Vercel. Framework preset Vite, build `npm run build`, output `dist`. HTTPS (required for the service worker and camera) is provided by Vercel.

### 14.3 `vercel.json`

- **Rewrites:** every path without a file extension → `/index.html` (SPA history mode), e.g. `{ "source": "/((?!.*\\.).*)", "destination": "/index.html" }`.
- **Cache-Control:**
  - `/assets/(.*)` → `public, max-age=31536000, immutable`
  - `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`, `/index.html`, `/theme-init.js`, `/workbox-*.js` → `no-cache`
- **Security headers** on every response:
  - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
  - `Referrer-Policy: no-referrer`
  - `X-Content-Type-Options: nosniff`
- No inline scripts anywhere (hence `theme-init.js`). If a library needs an inline style that CSP blocks, prefer CSSOM changes; add a hash only as a last resort and record it in "Decisions". Never add `'unsafe-inline'` or `'unsafe-eval'` to `script-src`.
- The E2E suite runs the preview server with the same CSP (configure `vite preview` headers from the same source as `vercel.json`) and fails on any `securitypolicyviolation` event or console error.

### 14.4 Engineering hygiene
- No secrets exist in this project; none may be added.
- All AI-generated code is reviewed by a human before it is merged or published. One story per pull request, peer review before merge.

---

## 15. Testing and acceptance

### 15.1 Unit and component tests (Vitest + `fake-indexeddb`)
Each story ships its own tests. Together they cover at least:
- name normalisation, `searchKey`, validation limits (at, below and above 0/1/80/200/99), and duplicate detection per container;
- `defaultListName` for every month and single/double-digit days; `firstFreeName` including the 80-character cut;
- list merge rules: single library add, subsection add (counts), ad-hoc add, +1 at 98 and 99, note filling, source de-duplication;
- grouping: library order, orphan groups A–Z (D3), "Other" last, first-source rule;
- cascade deletes and undo restore (exact records back, including order and IDs); move with undo; archive with undo;
- share encode → decode round trip for list, section and subsection, including Unicode (ñ, é, emoji), names with `/`, and empty optional fields;
- rejection of malformed, oversized (2,000 / 2,001 items; code length limits) and future-version payloads; truncation of long strings; quantity clamping;
- import Merge, Replace (with undo) and Keep both for lists, sections, subsections; backups Replace all and Merge, including idempotent re-merge (P8);
- backup export → Replace-all import round trip restores identical data (deep-equal tables).

Test data is invented. Use an injected clock for time-based logic.

### 15.2 End-to-end (Playwright)
Projects: **Pixel 7** (Chromium), **iPhone 14** (WebKit), **Desktop Chrome**. Run against the production build via `vite preview` on a port from `PORT` (so parallel runs don't share a server). Service workers allowed.

1. Create section "Dinner" with subsection "Risotto" (rice, chicken stock, parmesan) and subsection "Pasta" (spaghetti, parmesan).
2. Create a list, tap **Add** next to "Risotto": 3 items appear with quantity 1.
3. Add parmesan from "Pasta": still one parmesan line, quantity 1, source line "Risotto, Pasta", toast offers +1; tapping +1 makes it 2.
4. Quick-add an ad-hoc item; it appears under "Other" in grouped view without any prompt.
5. Shopping mode: tick 2 items, they move to "In cart"; ticking all does not archive; **Finish & archive** moves the list to Archive.
6. Duplicate the archived list: a new active list with all items unticked.
7. Share the "Dinner" section, take the generated link, open it in a fresh browser context: the preview shows correct counts; **Add to library** creates it; importing again offers Merge / Replace / Keep both.
8. Delete a section with content: confirmation shown; Undo restores it fully.
9. Reload offline (Playwright offline mode): the app loads and data is intact.
10. Installability (D4): the manifest has the required fields and icons (fetched and decoded), and a service worker controls the page after reload.
11. Upload a QR image (generated in the test with `qrcode` from a share link): the preview appears.
12. No CSP violations or console errors during any journey (§14.3), and an `axe` scan of each main view finds no serious or critical issues.

### 15.3 Manual checks (README checklist)
- Install and use offline on a real iPhone and a real Android phone.
- Scan a QR code from another phone's screen with the in-app scanner.
- Scan a QR screenshot via upload.
- Open a share link from a messaging app on iOS with the app installed: the "Copy code for the installed app" flow works.
- Chrome DevTools → Application → Manifest shows no installability errors (D4).
- A new deploy does not reload an open shopping list; the next launch runs the new version (P1).

### 15.4 Lighthouse (mobile)
Accessibility ≥ 95, Performance ≥ 90, Best Practices ≥ 95, on `/` and `/library` with some data. `npm run lighthouse` runs it and fails below the thresholds. It needs Chrome, so it is not part of the per-story check command; it runs in the release story and the results go in the README.

### 15.5 Definition of done (project)
Every criterion above passes, and `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test` and `npm run test:e2e` all succeed.

---

## 16. Deliverables

### 16.1 Repository
Full source in a Git repository with clear commits; app icons in all sizes; `vercel.json`; a successful production build.

### 16.2 README.md
What the app is; local setup (Node 24, `npm ci`); scripts; project structure; how sharing works (format, link, limits, iOS caveat); deployment to Vercel; the manual test checklist (§15.3) and the latest Lighthouse scores; known platform limitations (iOS storage, iOS links opening in Safari, camera needs HTTPS); a **Decisions** section listing §2 and any decision taken during implementation; a note that AI-generated code was human-reviewed before merging; third-party licences for the icon set.

---

## 17. Proposed story breakdown

### 17.1 Ownership rules
- **One owner per shared thing.** Tokens and base styles (LST-02), the app shell and router (LST-03), shared components (LST-04, LST-05, LST-06), `copy.ts` (created in LST-07, each later story adds its own strings), repos (LST-08, LST-09), the envelope and codec (LST-16). Later stories reuse them and must not create parallel versions; a missing variant is added to the owning component in the consuming story, noted in its report.
- Stories that change the same view run one after another (recorded as a dependency).
- Each UI story adds its own E2E journey(s) from §15.2 (column "E2E").
- Every story passes the check command (§4.2); UI stories also `npm run test:e2e`.

### 17.2 Stories

Sizes: S ≈ ½ day, M ≈ 1–2 days, L ≈ 3–5 days. Model tiers: **Top = Opus 5.5** (correctness-critical merge, import and backup logic), **Mid = Sonnet 5.5** (the default), **Small = Haiku 5.5**. Fable is never used. Story IDs are `LST-NN`; the story files live in `stories/` (see `stories/README.md` and `CLAUDE.md`).

| ID | Title | Milestone | Size | Model | Depends on | Plan refs | E2E |
|---|---|---|---|---|---|---|---|
| LST-01 | Project scaffold: Vite, Vue, TS strict, ESLint/Prettier, Vitest, Playwright (3 projects, preview on `PORT`), scripts, `.nvmrc`, README stub, Dexie-import lint rule | M0 Foundation | M | Mid | — | §4 | smoke |
| LST-02 | Design tokens, base CSS, theme (`useTheme`, `theme-init.js`, meta + localStorage), icon set | M0 | M | Mid | LST-01, LST-07 | §8.1, §8.2, §12.3 | — |
| LST-03 | App shell, router with all routes and placeholder views, `AppBar` + `NavMenu` + `NavBar` + `BottomBar`, `PageHeader` (app bar on phones, in-page from 768 px), breakpoints, safe areas, not-found | M0 | M | Mid | LST-02, LST-04 | §7.1, §8.1, D12 | nav |
| LST-04 | Shared UI kit: buttons, icon button, text fields, `AddItemInput`, `AppSheet`, `ConfirmDialog`, `TypedConfirmDialog`, `RowMenu`, `SegmentedControl`, `CollapsibleRow`, `EmptyState`, `AppBanner` | M0 | M | Mid | LST-02 | §8.3, §8.5 | — |
| LST-05 | Toast host, `useToast`, `useUndo` (snapshot-based), undo name-clash check (D15) | M0 | M | Mid | LST-04, LST-07, LST-08, LST-09 | §7.10, §6.5, D15 | — |
| LST-06 | `DragList` (vuedraggable, handles, touch/mouse, keyboard with announcements, Move up/down helpers) and `QuantityStepper` | M0 | M | Mid | LST-04 | §8.3 | — |
| LST-07 | Data foundation: model types, Dexie schema, `Result`, `normalize`, `validation`, `naming`, `format`, `copy.ts`, `metaRepo`, `useLiveQuery`, snapshots | M1 Data | M | Mid | LST-01 | §5, §6.1, §6.4, §6.5, §13 | — |
| LST-08 | `libraryRepo`: CRUD, validation, cascade deletes, reorder, sorts (D8), move (P15), counts, persist on first data | M1 | M | Mid | LST-07 | §5.3, §6.2 | — |
| LST-09 | `listsRepo` + `merge.ts` + `grouping.ts`: lists CRUD, archive/restore/duplicate, adds with merge rules, quantity, check, reorder | M1 | L | Top | LST-07, LST-08 | §5.3, §6.3, §7.5.4, D3, P12 | — |
| LST-10 | Library screen, plus the ≥ 1024 px master-detail frame (sections column + detail slot) | M2 Library | M | Mid | LST-03, LST-04, LST-05, LST-06, LST-08 | §7.1, §7.2, D12 | 8 |
| LST-11 | Section screen: items, subsections, fast entry, edit sheet with Move to…, reorder, sorts, deletes | M2 | L | Mid | LST-10 | §7.3 | 1 |
| LST-12 | Lists screen (phone list + ≥ 1024 px card grid with progress and Start shopping) | M3 Lists | M | Mid | LST-03, LST-04, LST-05, LST-06, LST-09 | §7.4, D12 | lists |
| LST-13 | List build mode: header/menu, quick add, rows, stepper, edit sheet, Grouped/Flat, flat reorder, toasts | M3 | L | Mid | LST-12 | §7.5.1–§7.5.4 | 4 |
| LST-14 | Library picker (full-screen sheet / ≥ 1024 px library column open by default, search, accordion, subsection Add, + item, on-list state) | M3 | M | Mid | LST-13, LST-11 | §7.5.5 | 2, 3 |
| LST-15 | Shopping mode: ticking, In cart, progress, wake lock, Finish & archive with confirm and Undo | M3 | M | Mid | LST-13 | §7.6 | 5 |
| LST-16 | Share codec: envelope types + zod, encode from DB, link build/extract, decode with limits and errors | M4 Sharing | M | Mid (escalate to Top if validation edge cases get messy) | LST-07, LST-08, LST-09 | §9.1–§9.3, §9.5, D1, P5, P6 | — |
| LST-17 | Importer: clash detection, Merge / Replace (snapshot) / Keep both for list, section, subsection | M4 | L | Top | LST-16, LST-08, LST-09 | §9.6, D7, P7 | — |
| LST-18 | Share sheet UI and wiring into list, section and subsection menus | M4 | M | Mid | LST-16, LST-11, LST-13 | §9.4 | (7) |
| LST-19 | Import page: paste, link arrival, file chooser (share files), iOS caveat, preview, conflict choices, errors | M4 | L | Mid | LST-17, LST-18, LST-22 | §9.6–§9.8 | 7 |
| LST-20 | Backup module: format, export, zod validation, Replace all with auto-backup, Merge | M5 Backup | M | Top | LST-08, LST-09, LST-17 | §10.1–§10.5, D5, P8, P16 | — |
| LST-21 | Settings screen (export backup, theme, install help, delete all, about), backup reminder and install banners, `useInstallPrompt` | M5 | M | Mid | LST-20, LST-12 | §7.9, §10.6, §11.5, §12 | — |
| LST-22 | PWA: vite-plugin-pwa, manifest, icons, update strategy (P1), offline, installability test | M6 Release | M | Mid | LST-03 | §11 | 9, 10 |
| LST-23 | Deployment: `vercel.json` (rewrites, caching, CSP and headers), preview with the same headers, CSP/console-error E2E guard | M6 | S | Mid | LST-22 | §14 | 12 (CSP) |
| LST-24 | Release hardening: complete E2E suite on all 3 projects, axe scans, Lighthouse script and thresholds, responsive check at 360, 768 and 1280 px | M6 | M | Mid | LST-14, LST-15, LST-19, LST-21, LST-23, LST-26, LST-27, LST-28, LST-29 | §15 | all |
| LST-25 | README and Decisions, manual checklist, licences | M6 | S | Small | LST-24 | §16 | — |
| LST-26 | Archive screen and archived read-only list (Duplicate as new list, Restore, Delete) | M3 | M | Mid | LST-13 | §7.7, §7.8 | 6 |
| LST-27 | QR scanning: camera scanner and QR image upload on the Import page | M4 | M | Mid | LST-19 | §9.7 | 11 |
| LST-28 | Backup import UI: preview on `/import`, Replace all confirm with auto-backup, Merge, Settings "Import backup" | M5 | M | Mid | LST-19, LST-20, LST-21 | §10.3–§10.5 | backup |
| LST-29 | One 720 px column below 1024 px, in the shell and bottom bar (D16) | M6 | S | Mid | LST-03, LST-10, LST-12, LST-21 | §8.1, D16 | layout |

**Totals:** 29 stories (D13, D16): 3 S, 21 M, 5 L. Top tier 3 (LST-09, LST-17, LST-20), Mid 25, Small 1. Story files: `stories/` (index in `stories/README.md`).

### 17.3 Dependency graph

```mermaid
flowchart TD
  L01[LST-01 scaffold] --> L07[LST-07 data foundation]
  L07 --> L02[LST-02 tokens/theme] --> L04[LST-04 UI kit] --> L06[LST-06 drag/stepper]
  L04 --> L03[LST-03 shell/router]
  L07 --> L08[LST-08 libraryRepo] --> L09[LST-09 listsRepo/merge]
  L04 & L07 & L09 --> L05[LST-05 toast/undo]
  L03 & L04 & L05 & L06 & L08 --> L10[LST-10 library screen] --> L11[LST-11 section screen]
  L03 & L04 & L05 & L06 & L09 --> L12[LST-12 lists screen] --> L13[LST-13 build mode]
  L13 & L11 --> L14[LST-14 picker]
  L13 --> L15[LST-15 shopping mode]
  L13 --> L26[LST-26 archive]
  L07 & L08 & L09 --> L16[LST-16 share codec] --> L17[LST-17 importer]
  L16 & L11 & L13 --> L18[LST-18 share sheet]
  L17 & L18 & L22 --> L19[LST-19 import page] --> L27[LST-27 QR scanning]
  L17 --> L20[LST-20 backup module] --> L21[LST-21 settings/banners]
  L12 --> L21
  L19 & L20 & L21 --> L28[LST-28 backup import UI]
  L03 --> L22[LST-22 PWA] --> L23[LST-23 deployment/CSP]
  L03 & L10 & L12 & L21 --> L29[LST-29 one column below 1024 px]
  L14 & L15 & L19 & L21 & L23 & L26 & L27 & L28 & L29 --> L24[LST-24 release hardening] --> L25[LST-25 README]
```

### 17.4 Suggested parallel tracks
- After LST-01 → LST-07: **Track UI base** LST-02 → LST-04 → LST-03, LST-06; **Track data** LST-08 → LST-09; LST-05 when LST-04 and LST-09 are done.
- Then **Library UI** (LST-10 → LST-11), **Lists UI** (LST-12 → LST-13 → LST-15, LST-26) and **Sharing core** (LST-16 → LST-17 → LST-20) in parallel; LST-22 → LST-23 any time after LST-03.
- Then LST-14, LST-18 → LST-19 → LST-27, LST-21 → LST-28; LST-29 any time after LST-21 (it touches only the shell, `BottomBar` and `LibraryLayout`); finally LST-24 → LST-25.

---

## 18. Risks and known limitations

| Risk | Mitigation |
|---|---|
| `vuedraggable@next` and `qr-scanner` are mandated but see few releases | Wrap each in one component/composable (`DragList`, Import view scanner) so a replacement is local. Test touch drag on WebKit in E2E. |
| iOS storage eviction and separate Safari/home-screen storage | Install help, backup reminder, "Copy code for the installed app", README. |
| Strict CSP vs. library behaviour (qr-scanner worker, Sortable inline styles) | `worker-src blob:`; CSSOM styles are allowed; E2E fails on any CSP violation. |
| Camera scanning can't be automated | Image-upload E2E (journey 11) covers decoding; camera on the manual checklist. |
| Wake Lock missing on older browsers | Feature-detect, fail silently. |
| Large shared payloads | Length thresholds (§9.4), 2,000-item cap (§9.5), file fallback. |

---

## 19. Guardrails: the implementing agent must not

- Add a backend, accounts, sync, analytics or any network call beyond loading the app and update checks.
- Add out-of-scope features (§3.2).
- Replace Vue 3 Composition API, Dexie or the other core libraries in §4.1.
- Archive lists automatically, or change quantities on merge without an explicit tap (+1).
- Ship example or seed data.
- Use `v-html`, inline scripts, CDNs, web fonts or real personal data.
- Call Dexie from components or views.

### Decisions an agent may make alone
Visual details (exact colours, spacing, icon artwork, copy wording) within §8 and §13; component breakdown, file names and internal APIs (not the contracts in §6 and §9.1); library versions of the listed libraries; any small gap, choosing the simplest option that fits §1.3 and recording it in the README "Decisions".

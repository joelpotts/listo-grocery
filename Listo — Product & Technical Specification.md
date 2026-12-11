# Listo — Product & Technical Specification

Dec 9, 2026 · @Joel Potts

## Overview

Listo is an offline-first Progressive Web App (PWA) for building shopping lists (or any list) from reusable, pre-made sections. It has no accounts and no backend: all data lives on the device in IndexedDB, and lists and sections move between people as compressed QR codes, links or text codes.

**The problem.** People buy roughly the same things over time, but not every week. Items bought every few weeks (peanut butter, dishwasher tablets) are easy to forget. Listo keeps every recurring item in a library of sections ("Breakfast", "Lunch", "Staples", "Cleaning"), so browsing the library while building a list surfaces them. Sections can hold subsections, such as a recipe ("Dinner" → "Risotto" → rice, chicken stock, parmesan), so all ingredients for a dish can be added in one tap.

**Users.** The owner and their household (e.g. a partner who sometimes does the shopping). Primary device is a phone (iOS and Android); desktop must also work.

**Guiding principles**

- Super simple and clean. It is just a shopping-list tool; it does not try to be clever (no suggestions, no predictions, no notifications).
- Works fully offline after the first load. No accounts, no server-side data, no analytics.
- Fast one-handed use in a supermarket: large touch targets, minimal taps.
- The user's data never leaves the device except when they explicitly share it.

**Working name:** Listo. UI language: English only.

## Scope and non-goals

**In scope (v1)**

1. Library: create, edit, delete, reorder sections, subsections and items.
2. Lists: create, edit, delete, reorder multiple shopping lists; add items from the library (single items or a whole subsection) and ad-hoc items.
3. Shopping mode: tick items off while shopping.
4. Archive: manually archive a finished list; view, duplicate, restore or delete archived lists.
5. Sharing: export a list, a section or a subsection as a QR code, a link, a text code or a file; import via in-app camera scan, QR image upload, pasted code, or opening a share link.
6. Full backup: export and import all data as a JSON file.
7. Installable PWA, fully offline, iOS and Android, usable on desktop.

**Explicitly out of scope**

- Accounts, login, any backend, cloud sync or live collaboration (shared copies are snapshots, never synced).
- Prices, budgets, totals.
- Photos or images of items.
- Reminders, push notifications.
- Suggestions, "last bought" tracking, purchase history analytics or any smart behaviour.
- Store or aisle ordering, units of measure (kg, g, ml).
- Languages other than English (no i18n framework required).
- Analytics, tracking, third-party scripts, external fonts or CDNs at runtime.

## Domain concepts and data model

There are two independent areas: the **Library** (reusable sections) and **Lists** (shopping lists). Adding a library item to a list copies it; later library edits never change existing lists.

**Concepts**

| Concept | Description |
| --- | --- |
| Section | Top-level library group, e.g. "Lunch", "Dinner". Holds items directly and/or subsections. |
| Subsection | Second and last level, e.g. "Risotto" inside "Dinner". Holds items only. No deeper nesting. |
| Library item | Name + optional note. No quantity. Lives directly in a section or in a subsection. The same name may exist in several places (parmesan in "Risotto" and "Pasta"); each is an independent copy. |
| List | A named shopping list. Active or archived. Several active lists can exist at once. |
| List item | Name + optional note + required whole-number quantity + checked state + sources (where it came from). Ad-hoc items have no sources. |

**TypeScript model**

```ts
type ID = string; // crypto.randomUUID()

interface Section {
  id: ID;
  name: string;          // required, trimmed, 1-80 chars
  note?: string;         // optional, max 200 chars
  order: number;         // manual sort position
  createdAt: number;     // epoch ms
  updatedAt: number;
}

interface Subsection {
  id: ID;
  sectionId: ID;
  name: string;
  note?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

interface LibraryItem {
  id: ID;
  sectionId: ID;
  subsectionId: ID | null; // null = directly in the section
  name: string;
  note?: string;
  order: number;           // order within its parent container
  createdAt: number;
  updatedAt: number;
}

interface ShoppingList {
  id: ID;
  name: string;
  status: 'active' | 'archived';
  order: number;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
}

interface ItemSource {
  sectionName: string;      // snapshot of names at time of adding
  subsectionName?: string;
}

interface ListItem {
  id: ID;
  listId: ID;
  name: string;
  nameKey: string;          // normalised name used for merging
  note?: string;
  quantity: number;         // integer, 1-99, default 1
  checked: boolean;
  checkedAt?: number;
  sources: ItemSource[];    // empty = ad-hoc item
  order: number;
  createdAt: number;
  updatedAt: number;
}
```

**IndexedDB schema (Dexie)**, database name `listo`, version 1:

```ts
db.version(1).stores({
  sections:    'id, order',
  subsections: 'id, sectionId, [sectionId+order]',
  items:       'id, sectionId, subsectionId',
  lists:       'id, status, order',
  listItems:   'id, listId, [listId+nameKey]',
  meta:        'key'   // e.g. lastBackupAt, installHintDismissed
});
```

Future schema changes must use Dexie version upgrades with migrations; never drop user data.

**Rules**

- **Name normalisation:** `nameKey = name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()`. Used for merging list items and for duplicate checks.
- **Duplicates in the library:** within the same container (a section's direct items, or one subsection), item names must be unique by `nameKey`; show an inline error. The same name in different containers is allowed. Section names must be unique; subsection names must be unique within their section.
- **Merging on a list:** a list never holds two items with the same `nameKey`. Adding an item that already exists on the list (from the library or ad-hoc):
  - does not change the quantity or checked state;
  - appends the new source to `sources` if not already present;
  - keeps the existing note, unless the existing note is empty and the new one is not;
  - shows a toast: "Parmesan is already on the list (from Risotto)" with a **+1** action that increments the quantity.
- **Adding a whole subsection:** new items are added with quantity 1; items already on the list are merged as above. One summary toast: "Added 4 from Risotto · 2 already on the list" (no +1 action).
- **Quantity:** integer 1-99, edited with -/+ buttons. Decreasing below 1 is not possible; removing is a separate action.
- **Cascade deletes:** deleting a section deletes its subsections and items; deleting a subsection deletes its items; deleting a list deletes its list items. Lists are never affected by library deletes.
- **Writes** that touch several tables (cascades, imports, merges) run in a single Dexie transaction.

## Screens and user flows

The app has four main areas, reached from a bottom tab bar on mobile and a left sidebar on wide screens (≥ 1024 px): **Lists**, **Library**, **Import**, **Settings**. The app starts empty with no example data.

| Route | Screen | Purpose |
| --- | --- | --- |
| `/` | Lists | Active lists, "New list" button, link to Archive. Default start screen. |
| `/lists/:id` | List (build mode) | Add, edit, remove items; open the library picker; share. |
| `/lists/:id/shop` | List (shopping mode) | Tick items off in the store; archive when done. |
| `/archive` | Archive | Archived lists. |
| `/library` | Library | All sections. |
| `/library/:sectionId` | Section | Direct items and subsections of one section. |
| `/import` | Import | Scan, upload, paste, or receive a shared link. |
| `/settings` | Settings | Backup, theme, install help, delete all data, version. |

### Library

- **Library screen:** sections in manual order, each row showing name, note (one line, truncated) and item count. A "+ Section" button opens a sheet with name and note. Each row has a menu: Edit, Share, Sort items A–Z, Delete. Sections are reordered by drag handle; a toolbar action sorts sections A–Z.
- **Section screen:** header with name and note. Below it, the section's direct items, then its subsections as collapsible rows (collapsed by default, showing item count).
- **Fast entry:** every container (section's direct items, each expanded subsection) ends in an "Add item…" input. Enter adds the item and keeps focus, so many items can be typed in a row. The note is added later via edit.
- **Edit item:** tapping an item opens a sheet with name, note, "Move to…" (any section or subsection) and Delete.
- **Subsections:** "+ Subsection" on the section screen. Each subsection row has a menu: Edit, Share, Sort A–Z, Delete. Subsections and items are reordered by drag handle within their parent.

### Building a list (build mode)

- **New list:** default name "Shopping 9 Dec" (today's day and short month), editable inline in the header. Lists can also be renamed, duplicated, shared, archived and deleted from a menu.
- **Quick add:** an input at the top adds an ad-hoc item (quantity 1) on Enter, with no prompts. Merge rules apply if the name already exists.
- **Library picker:** an "Add from library" button opens the picker. On mobile it is a full-screen sheet with a "Done" button; on wide screens it is a panel beside the list. It contains:
  - a search box that filters items across all sections and subsections by name;
  - the sections as an accordion; an expanded section shows its direct items and its subsections;
  - every subsection row has an **Add** button right next to its name that adds all of its items in one tap, plus a chevron to expand it and add individual items;
  - every item row has a **+** button; items already on the list show a subtle "on list" check and quantity.
- **List rows:** name, quantity stepper (-/+), note (small text), and a source line in small grey text truncated to one line ("Risotto, Pasta…"). Ad-hoc items have no source line. Tapping the row opens an edit sheet with name, note, quantity, the full sources list, and Delete.
- **Views:** a toggle switches between **Grouped** (default; grouped under the section name of the item's first source, sections in library order, ad-hoc items in "Other" at the end) and **Flat**. Within a group, items keep the order they were added. In Flat view items can be reordered by drag handle. The choice is remembered globally.
- A "Start shopping" button opens shopping mode.

### Shopping mode

- Large rows with a round checkbox, name, quantity (shown as "×2" only when above 1) and note. No source lines, no steppers, no drag handles.
- Tapping anywhere on a row ticks it. Ticked items move to an "In cart" group at the bottom, greyed out and struck through; tapping again unticks.
- Grouping follows the Grouped/Flat setting.
- A progress indicator shows "8 of 20".
- The screen is kept awake with the Screen Wake Lock API while shopping mode is open, where supported; fail silently otherwise.
- **Finish & archive** button. It is never automatic, even when every item is ticked. If unticked items remain, confirm: "3 items not ticked. Archive anyway?"
- A back/"Edit list" control returns to build mode.

### Archive

- Archived lists, newest first, with archive date and item count.
- Opening one shows it read-only. Actions: **Duplicate as new list** (all items unticked, quantities and notes kept, new default name), **Restore** (back to active, checked states kept), **Delete**.

### Deleting and undo

- Deleting a section, subsection or list that has content asks for confirmation first, stating what will be removed ("Delete Dinner and its 3 subsections and 24 items?").
- Every delete (items included) shows an "Undo" toast for 5 seconds. Implement undo by keeping the deleted records in memory and re-inserting them in one transaction.

### Settings

- **Backup:** "Export backup" saves a JSON file with all data (via the share sheet where `navigator.share` with files is supported, otherwise a download). "Import backup" opens a file picker, shows what the file contains, and offers **Replace all my data** or **Merge** (merge uses the conflict rules in Sharing). Shows "Last backup: date".
- **Backup reminder:** if there is data and no backup in 30 days, show a small dismissible banner on the Lists screen. Dismissing it hides it for 30 days.
- **Theme:** System (default), Light, Dark.
- **Install help:** short instructions per platform (iOS: Share → Add to Home Screen; Android: the install button, using `beforeinstallprompt` when available).
- **Delete all data**, with a typed confirmation.
- **About:** app name, version, build date.

## Sharing and import

Sharing sends a one-time snapshot copy; nothing is ever synced afterwards. A list, a section (with its subsections) or a subsection can be shared. Every share produces one link that contains the compressed data; the QR code, the copied code and the share-sheet message are all that same link.

### Payload format

JSON with short keys, compressed with `lz-string` `compressToEncodedURIComponent` (URL-safe output):

```ts
type Envelope =
  | { v: 1; t: 'list';       d: { n: string; i: SharedListItem[] } }
  | { v: 1; t: 'section';    d: SharedSection }
  | { v: 1; t: 'subsection'; d: SharedSubsection };

type SharedListItem   = [name: string, qty: number, note?: string, sources?: string[]];
                        // sources as "Section" or "Section/Subsection"
type SharedLibItem    = [name: string, note?: string];
type SharedSubsection = { n: string; o?: string; i: SharedLibItem[] };
type SharedSection    = { n: string; o?: string; i: SharedLibItem[]; s: SharedSubsection[] };
```

Omit empty optional fields to save space. IDs, timestamps, order values and checked states are not sent (array order is the order).

**Link format:** `https://<host>/import#1.<compressed>`. The leading `1.` is the format version. The data sits in the URL fragment, so it is never sent to the server. After reading it, the app clears the fragment with `history.replaceState`.

### Share sheet

Opened from the menu of a list, section or subsection. It shows:

- the QR code of the link (library `qrcode`, error correction M, white background with quiet zone, sized to the screen width, tap to show full screen);
- **Share…** using `navigator.share({ title, text, url })` where available (e.g. WhatsApp), hidden otherwise;
- **Copy link**;
- **Save as file** (`listo-<name>.json`, the uncompressed envelope), for very large items;
- for lists with ticked items: an "Only unticked items" checkbox, on by default. Shared list items always arrive unticked.

**Size limits:** if the link is longer than 1,800 characters, hide the QR code and show "Too large for a QR code, share the link or file instead." If it is longer than 30,000 characters, offer the file only. A typical 50-item list compresses to well under the QR limit.

### Import page

The Import tab offers three inputs, and a fourth path arrives by link:

1. **Scan with camera:** live camera scanner using `qr-scanner` (uses `BarcodeDetector` where available, a worker fallback elsewhere). Rear camera by default. If camera permission is denied or unavailable, say so and point to the other options.
2. **Upload a QR image:** file picker accepting images (e.g. a screenshot received on WhatsApp), decoded with `qr-scanner`'s image scan.
3. **Paste code:** a text area accepting the full link or just the `1.<compressed>` part. A "Paste" button uses the clipboard API where permitted.
4. **Opening a share link** (`/import#1.…`) loads the app on the import preview directly. A `.json` file can also be chosen here.

**iOS caveat the app must handle:** on iOS, a link opened from WhatsApp or the camera opens in Safari, whose storage is separate from the installed home-screen app. When `/import` is opened with data and the app is not running in standalone mode (`matchMedia('(display-mode: standalone)')` is false and `navigator.standalone` is not true), the preview shows two actions: **Import here** (for people who use Listo in the browser) and **Copy code for the installed app**, with a one-line hint: "Using Listo from your home screen? Copy the code, open Listo and paste it on the Import page." The in-app scanner avoids this problem and is the primary path.

### Import preview and conflicts

After decoding, the payload is validated (`zod` schema; reject unknown versions and malformed data; truncate strings to the model limits; cap at 2,000 items). The preview shows the type, name, counts and a read-only list of contents. Nothing is saved until the user confirms.

| Imported | No name clash | Name clash (same `nameKey`) |
| --- | --- | --- |
| List | **Save as new list** | Choose: **Merge** into the existing list, **Replace** it, or **Keep both** ("Shopping 9 Dec (2)") |
| Section | **Add to library** | Choose: **Merge**, **Replace** or **Keep both** ("Dinner (2)") |
| Subsection | Pick a target section (or create a new one), then **Add** | Same three choices within the target section |
| Backup file | Choose: **Replace all my data** or **Merge** | Merge applies the section and list rules to every entry |

- **Merge** adds only what is missing, matching subsections and items by `nameKey`. Existing names, notes, quantities and order are kept; new entries go at the end. For lists, the list merge rules apply (no quantity changes).
- **Replace** deletes the existing entry and inserts the imported one, in one transaction, with an Undo toast.
- **Keep both** inserts the import under the first free name with " (2)", " (3)"… appended.

**Errors:** unreadable code → "This code couldn't be read. Ask for a new one." Newer version → "This was shared from a newer version of Listo. Update the app and try again" (and trigger a service-worker update check).

**Security:** treat all imported data as untrusted. Render it as text only (no `v-html`), never execute or fetch anything based on it.

## PWA, offline and storage

After the first visit, every feature works with no network. The server is only contacted to check for new versions.

- **Service worker:** `vite-plugin-pwa` (Workbox, `generateSW`). Precache the whole app shell and all assets. `navigateFallback: '/index.html'` so deep links (including `/import#…`) work offline. No runtime caching of third-party origins (there are none).
- **Updates:** `registerType: 'autoUpdate'`. The new version activates silently on the next launch; no prompt. Never interrupt a user mid-shopping.
- **Manifest:** name "Listo", short\_name "Listo", `display: standalone`, `start_url: '/'`, `scope: '/'`, portrait-friendly but not locked, theme and background colours matching the light theme, icons 192, 512 and 512 maskable, plus `apple-touch-icon` 180 px. Set `apple-mobile-web-app-capable` and status-bar meta tags for iOS.
- **Storage:** IndexedDB via Dexie. Call `navigator.storage.persist()` after the first data is saved, to reduce the chance of eviction. Never use localStorage for user data (it is fine for tiny UI preferences, but prefer the `meta` table).
- **iOS specifics:** Safari may delete script-written storage after 7 days without use for sites not added to the home screen; installed home-screen apps are exempt. The installed app has separate storage from Safari. Hence the install help in Settings, the backup reminder, and the import caveat in Sharing.
- **Android specifics:** capture `beforeinstallprompt` and show an "Install app" button in Settings (and once, dismissibly, on the Lists screen after the first list is created).
- **Wake Lock:** request `navigator.wakeLock` in shopping mode; release on leaving; re-acquire on `visibilitychange`.
- **Browser support target:** current and previous major versions of Safari iOS (17+), Chrome Android, and desktop Chrome, Edge, Firefox, Safari. Feature-detect everything optional (`share`, `wakeLock`, `BarcodeDetector`, clipboard).

## Tech stack and architecture

Vue 3 with the Composition API is mandatory: every component uses `<script setup lang="ts">`. No Options API, no React.

| Concern | Choice |
| --- | --- |
| Build | Vite, TypeScript in strict mode, Node 20+, npm |
| UI framework | Vue 3 (Composition API, `<script setup>`) |
| Routing | Vue Router 4, HTML5 history mode |
| Storage | Dexie 4 on IndexedDB; `liveQuery` wrapped in a `useLiveQuery` composable |
| UI state | Pinia, only for transient state (toasts, undo buffer, picker open). IndexedDB is the source of truth for data. |
| PWA | `vite-plugin-pwa` (Workbox) |
| Compression | `lz-string` |
| QR generation | `qrcode` |
| QR scanning | `qr-scanner` |
| Validation | `zod` (import payloads and backup files) |
| Drag and drop | `vuedraggable@next` (SortableJS), with handles; must work with touch and mouse |
| Styling | Plain CSS with custom properties (design tokens) and scoped component styles. No UI component library, no CSS framework. |
| Icons | A small inline SVG set (e.g. copied from Lucide, MIT), bundled locally |
| Quality | ESLint (`eslint-plugin-vue`), Prettier, `vue-tsc --noEmit` |
| Tests | Vitest + `fake-indexeddb` for unit tests; Playwright for end-to-end |

All dependencies are bundled at build time; nothing is loaded from a CDN at runtime.

**Architecture rules**

- Business logic lives in framework-free TypeScript modules under `src/domain` and `src/db`, so it can be unit-tested without Vue. Components call repository functions; they never call Dexie directly.
- Every multi-table write runs in one Dexie transaction.
- Composables wrap browser APIs with feature detection: `useWakeLock`, `useInstallPrompt`, `useStandalone`, `useShare`, `useClipboard`, `useToast`, `useUndo`.

**Suggested structure**

```
src/
  main.ts  App.vue  router.ts
  db/          schema.ts, libraryRepo.ts, listsRepo.ts, metaRepo.ts, backup.ts
  domain/      normalize.ts, merge.ts, naming.ts ("(2)" suffixes, default list name)
  sharing/     envelope.ts (types + zod), encode.ts, decode.ts, importer.ts (merge/replace/keep both)
  composables/ useLiveQuery.ts, useToast.ts, useUndo.ts, useWakeLock.ts, ...
  components/  shared UI: AppSheet, ConfirmDialog, Toast, QuantityStepper, DragList, QrCode, ...
  views/       ListsView, ListBuildView, ListShopView, ArchiveView, LibraryView,
               SectionView, ImportView, SettingsView
  styles/      tokens.css, base.css
public/        icons, apple-touch-icon
tests/unit/    tests/e2e/
vercel.json
```

## UI and design guidelines

The look is clean and minimal, mobile-first, and comfortable on desktop. When in doubt, remove rather than add.

- **Layout:** single column, max content width 720 px centred on wide screens; left sidebar navigation from 1024 px; on wide screens the library picker sits beside the list. Respect safe-area insets (`env(safe-area-inset-*)`) for the notch and home indicator.
- **Touch:** minimum 44 × 44 px targets; shopping-mode rows at least 56 px tall. Primary actions within thumb reach (bottom of the screen on mobile).
- **Theme:** light and dark following the system by default, switchable in Settings. One accent colour (choose a fresh green or similar), neutral greys, sufficient contrast (WCAG 2.1 AA).
- **Typography:** the system font stack (no web fonts); body 16 px minimum, so iOS does not zoom on input focus.
- **Density:** list rows are compact; secondary text (notes, sources) is one line, smaller and grey, truncated with an ellipsis; full text appears in the edit sheet.
- **Sheets and dialogs:** bottom sheets for create/edit on mobile, centred dialogs on desktop. Confirm dialogs only for destructive actions with content; everything else is undoable.
- **Feedback:** toasts at the bottom (above the tab bar) for adds, merges and deletes, with an action button where relevant (+1, Undo). One toast at a time; a new one replaces the old.
- **Motion:** short, subtle transitions (≤ 200 ms); honour `prefers-reduced-motion`.
- **Empty states:** one sentence and one button, e.g. Library: "Group the things you buy into sections like Breakfast or Cleaning." \[+ Section\].
- **Accessibility:** semantic HTML, labelled buttons (icon buttons have `aria-label`), visible focus, keyboard support on desktop (Enter to add, Escape to close sheets), drag-and-drop has a keyboard or menu alternative ("Move up/down").
- **Copy:** plain, short English. Sentence case. No exclamation marks.

## Testing, acceptance criteria and deliverables

The work is done when every criterion below passes and `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test` and `npm run test:e2e` all succeed.

**Unit tests (Vitest + fake-indexeddb)** must cover at least:

- name normalisation and duplicate detection;
- list merge rules (single add, subsection add, ad-hoc add, +1, note handling);
- cascade deletes and undo restore;
- share encode → decode round trip for list, section and subsection, including unicode (ñ, é, emoji) and empty optional fields;
- rejection of malformed, oversized and future-version payloads;
- import Merge, Replace and Keep both for lists, sections, subsections and backups;
- backup export → import round trip restores identical data.

Test data must be invented (fake item and list names); no real personal data.

**End-to-end tests (Playwright, mobile viewport such as Pixel 7 and iPhone 14, plus one desktop run):**

1. Create section "Dinner" with subsection "Risotto" (rice, chicken stock, parmesan) and subsection "Pasta" (spaghetti, parmesan).
2. Create a list, tap **Add** next to "Risotto": 3 items appear with quantity 1.
3. Add parmesan from "Pasta": still one parmesan line, quantity 1, source line shows "Risotto, Pasta", toast offers +1; tapping +1 makes it 2.
4. Quick-add an ad-hoc item; it appears under "Other" in grouped view without any prompt.
5. Shopping mode: tick 2 items, they move to "In cart"; ticking all does not archive; **Finish & archive** moves the list to Archive.
6. Duplicate the archived list: new active list with all items unticked.
7. Share the "Dinner" section, take the generated link, open it in a fresh browser context: preview shows correct counts; **Add to library** creates it; importing again offers Merge / Replace / Keep both.
8. Delete a section with content: confirmation shown; Undo restores it fully.
9. Reload offline (Playwright offline mode): app loads and data is intact.

**Manual checks to document in the README:** install and use offline on a real iPhone and Android phone; scan a QR code from another phone's screen with the in-app scanner; scan a QR screenshot via upload.

**Lighthouse (mobile):** installable PWA checks pass; Accessibility ≥ 95; Performance ≥ 90; Best Practices ≥ 95.

**Deliverables**

- The full source in a Git repository with clear commits.
- `README.md`: what the app is, local setup, scripts, project structure, how sharing works, deployment to Vercel, the manual test checklist, known platform limitations (iOS storage, iOS links opening in Safari).
- App icons (simple original mark, e.g. a check inside a rounded square in the accent colour) in all required sizes.
- `vercel.json` and a successful production build. All AI-generated code should be reviewed by a human before it is merged or published.

## Deployment and decision rules

Listo is hosted as a static site on Vercel's free plan; the agent delivers a deployable repository and the owner connects it to Vercel.

**Deployment**

- Framework preset Vite, build `npm run build`, output `dist`.
- `vercel.json`: rewrite all non-file routes to `/index.html` (SPA history mode); `Cache-Control: no-cache` for `sw.js`, `registerSW.js` and `manifest.webmanifest`; long-lived immutable caching for hashed assets.
- Security headers: a Content-Security-Policy allowing only `'self'` (plus `data:` and `blob:` for images and workers as needed by QR libraries), `Permissions-Policy: camera=(self)`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`.
- Never hard-code the domain: share links are built from `window.location.origin`, so they work on preview and production URLs alike.
- HTTPS is required for the service worker and camera; Vercel provides it.

**Decisions the agent may make alone**

- Visual details (exact colours, spacing, icon artwork, copy wording) within the guidelines above.
- Component breakdown, file names and internal APIs.
- Library versions, as long as the listed libraries are used.
- Any small gap in this spec: choose the simplest option that fits the guiding principles, and record it in a "Decisions" section of the README.

**The agent must not**

- Add a backend, accounts, sync, analytics, or any network call beyond loading the app itself.
- Add out-of-scope features (prices, photos, notifications, suggestions, units, aisle ordering, other languages).
- Replace Vue 3 Composition API, Dexie or the other listed core libraries.
- Auto-archive lists or change quantities on merge without an explicit user tap.
- Ship example or seed data; the app starts empty.

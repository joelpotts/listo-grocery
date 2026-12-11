# Listo: Design brief

| Field | Value |
|---|---|
| Date | 2026-12-11 |
| Deliverable | A claude.ai design artifact: foundations, components and every screen state below, light and dark |
| Source of truth | [`PLAN.md`](../PLAN.md). This brief selects what the design must show; where they differ, PLAN wins. |
| Status | **Delivered 2026-12-11** as the "Listo design" artifact, then **rebuilt the same day (version 2)** as a platform-neutral web app. Version 2 replaces this brief's tab bar, sidebar and picker panel with an app bar + menu, a top navbar and multi-column desktop pages (PLAN D12). Results and resolved differences: PLAN §8.1, §8.2, §8.6, §8.7, §13.4. Board numbers below are the brief's; this brief is historical input now. |

## 1. What we're designing

Listo is a shopping-list app that works offline, installed on a phone's home screen. Everything recurring lives in a **library** of sections ("Breakfast", "Cleaning") and subsections ("Dinner" → "Risotto"). A **list** is built by picking from the library (one item, or a whole subsection in one tap) plus typed-in items. In the shop, **shopping mode** is a big tick-off list. Lists and sections are shared between people as QR codes or links. No accounts, no server.

**Who and where:** the owner and their household. Mainly a phone held in one hand in a supermarket aisle, often with a basket in the other hand, in poor light, glancing quickly. Desktop must work too (building lists at a desk).

**The feel:** super simple and clean. A tool, not a lifestyle app. Calm, fast, obvious. Nothing clever: no suggestions, no illustrations competing with the list, no gamification. When in doubt, remove.

## 2. Fixed constraints (not up for design)

| Constraint | Detail (PLAN ref) |
|---|---|
| Fonts | **System font stack only** (`system-ui`, San Francisco, Segoe UI, Roboto). No web fonts. Body ≥ 16 px (inputs too). (§8.1) |
| Colour | **One accent colour** (a fresh green), neutral greys, a danger red, a focus colour. WCAG 2.1 AA contrast in **both** light and dark. (§8.1, §8.2) |
| Touch | Every target ≥ 44 × 44 px. Shopping-mode rows ≥ 56 px tall. Primary actions in thumb reach (bottom of the screen on phones). (§8.1) |
| Layout | Mobile-first, single column, content max 720 px centred. From **1024 px**: left sidebar instead of the bottom tab bar, the picker as a side panel, sheets become centred dialogs. Respect the notch and home indicator (safe areas). (§8.1) |
| Navigation | Four areas: **Lists**, **Library**, **Import**, **Settings**. Tab bar hidden in shopping mode and full-screen sheets. (§7.1) |
| Motion | Short and subtle (≤ 200 ms), only movement and fades; none with reduced motion. (§8.1) |
| Feedback | One toast at a time, at the bottom above the tab bar, with at most one action (**Undo** or **+1**). (§8.1) |
| Confirmations | Only for destructive actions with content. Everything else is undoable. (§7.10) |
| Copy | Plain short English, sentence case, no exclamation marks. Use the wording in this brief. (§13) |
| Icons | A small line-icon set (Lucide style, MIT), bundled. No emoji in the UI chrome. |
| No | Photos, illustrations of food, prices, store/aisle layouts, onboarding carousels, badges, streaks. (§3.2) |

Technical note for the artifact: it's a visual reference only. Hex values, fonts and markup in it are mapped to tokens and components by the developers, never copied. It must not load external fonts or CDNs either.

## 3. Deliverable: boards and frames

One artifact, organised as boards. Use these names (the `ui-components` skill and the UI stories will refer to them):

| # | Board | Contents |
|---|---|---|
| 01 | **Foundations** | Colours (light/dark), type scale, spacing, radii, elevation/borders, focus ring, icon set, app icon |
| 02 | **Components** | Every component in §5 in every variant and state, light and dark |
| 10 | **Lists** | §6.1 |
| 11 | **List build** | §6.2 |
| 12 | **Picker** | §6.3 |
| 13 | **Shopping** | §6.4 |
| 14 | **Archive** | §6.5 |
| 20 | **Library** | §6.6 |
| 21 | **Section** | §6.7 |
| 30 | **Share** | §6.8 |
| 31 | **Import** | §6.9 |
| 40 | **Settings** | §6.10 |
| 50 | **Desktop** | §6.11 |

**Frames:** phone **390 × 844** (main), plus a **360 × 640** check of the densest screens (List build, Shopping, Section); desktop **1280 × 820**. Show the iOS status bar / home indicator area so safe areas are visible.

**Light and dark:** Foundations and Components in both. Screens in light, plus dark versions of Lists, List build, Shopping and one sheet.

**Annotations:** next to each frame, a short note for anything not obvious: what's tappable, what opens what, focus order for sheets, what truncates.

## 4. Sample content

Use this invented data everywhere (it matches the developers' test fixture), and include the awkward cases on purpose:

- **Library:** Breakfast (Oats; Peanut butter, note "Crunchy"; Crème fraîche) · Dinner, note "Weeknight meals" (subsection **Risotto**: Rice "Arborio", Chicken stock, Parmesan; subsection **Pasta**, note "Serves four": Spaghetti, Parmesan) · Cleaning (Dishwasher tablets; Sponges 🧽) · Garden (empty).
- **Active list "Shopping 9 Dec":** Rice ×1 "Arborio" (from Risotto) · Chicken stock ×1, ticked · Parmesan ×2 (from Risotto, Pasta) · Oats ×1 (from Breakfast) · Lemons ×3 (from a deleted section "Fruit/Veg") · Batteries ×1, typed in, note "AA, for the remote control in the living room which keeps running out".
- **Other lists:** "Party" (empty, active) · "Shopping 2 Dec" (archived 2 Dec 2026, 2 items).
- **Long names** for truncation: a 70-character item name; a long section name in the picker.

## 5. Components (board 02)

Show each in its states: default, pressed, focused (keyboard ring), disabled, and error where relevant. Light and dark.

| Component | Variants and states to show | Notes |
|---|---|---|
| Button | primary, secondary, danger, ghost; medium and large (full-width bottom action) | "New list", "Start shopping", "Finish & archive", "Save", "Delete" |
| Icon button | default, with label shown in an annotation | More (…), close, back, add (+), drag handle |
| Text field / text area | empty with label, filled, focused, error ("Enter a name.", "Rice is already in Risotto."), character limit reached | Name (max 80), note (max 200) |
| Add-item input | idle "Add item…", typing, error inline | Ends every library container; quick add on a list ("Add an item…") |
| Bottom sheet / dialog | phone bottom sheet with title, fields and Save/Delete; desktop centred dialog; full-screen sheet with "Done" | Create/edit forms, picker on phone, share |
| Confirm dialog | destructive confirm; typed confirm ("Type delete to confirm") | |
| Row menu | closed button; open menu with normal items, Move up/Move down, a danger item | Popover or action sheet on phone: **your call** (§7) |
| Segmented control | Grouped / Flat; System / Light / Dark | |
| Collapsible row | collapsed with count, expanded | Subsections; picker accordion |
| Quantity stepper | at 1 (− disabled), 2, 99 (+ disabled) | Compact, but each button ≥ 44 px |
| Drag handle row | resting, being dragged, drop position | Touch and mouse |
| Toast | message only; with **Undo**; with **+1** | "Parmesan is already on the list (from Risotto)" **+1** · "Deleted Dinner" **Undo** |
| Banner | dismissible with an action | Backup reminder, install hint |
| Empty state | one sentence plus one button | |
| Checkbox (shopping) | unticked, ticked | Round, large |
| Tab bar / sidebar | each tab active; sidebar at 1280 | Lists, Library, Import, Settings |
| Page header | title; with back; editable title (editing state); with actions | |
| QR code block | QR on white with quiet zone (also in dark theme); full-screen view | |

## 6. Screens and states

Wording in quotes is final (PLAN §7, §13). Show every listed state.

### 6.1 Lists (board 10, route `/`)
- **Empty:** "Make a list, then add things from your library or type them in." [New list]
- **With lists:** rows with drag handle, name, "6 items · 1 in cart", menu (Share, Duplicate, Archive, Move up, Move down, Delete); "Archive (1)" link at the bottom; **New list** primary button in thumb reach.
- **Backup reminder banner:** "You haven't backed up your lists in a while." [Export backup] [×]
- **Install hint banner:** "Install Listo to use it offline like an app." [Install] [×] (only one banner at a time)
- **Toast after archiving:** "List archived" **Undo**

### 6.2 List build mode (board 11, `/lists/:id`)
The most important screen: show it at 390 and 360 px.
- **Header:** back, list name (tap to edit: show the editing state), menu (Rename, Duplicate, Share, Archive, Delete), **Grouped / Flat** toggle.
- **Quick add** input at the top ("Add an item…"), **Add from library** button.
- **Grouped view:** groups "Dinner", "Breakfast", "Fruit/Veg" (a section that no longer exists in the library), "Other" (typed-in items). Within a group, rows in order.
- **Row:** name, −/qty/+ stepper, note (one line, small grey, ellipsis), source line ("Risotto, Pasta", one line, small grey). Typed-in items have no source line. Must fit one compact row at 360 px.
- **Flat view:** same rows with drag handles.
- **Edit sheet** (tap a row): Name, Note, Quantity, **Sources** ("Dinner › Risotto", "Dinner › Pasta"; "Added by hand" for none), [Save], [Delete].
- **Empty list:** "Add things from your library, or type them above." [Add from library]; **Start shopping** disabled.
- **Toasts:** "Added Rice" · "Parmesan is already on the list (from Risotto)" **+1** · "Added 4 from Risotto · 2 already on the list" · "Removed Rice" **Undo**
- **Start shopping** primary action at the bottom.

### 6.3 Library picker (board 12)
- **Phone:** full-screen sheet with search box at the top and **Done**.
- **Accordion:** sections collapsed; Dinner expanded showing its direct items, then subsections Risotto and Pasta.
- **Subsection row:** name, an **Add** button right next to the name (adds all its items), chevron to expand. Empty subsection: Add disabled.
- **Item row:** name, **+** button; items already on the list show a subtle check and quantity ("✓ ×2").
- **Search "parm":** flat results with paths ("Dinner › Risotto", "Dinner › Pasta"). No results: "Nothing in your library matches "xyz"."
- **Empty library:** "Your library is empty. Add sections in the Library tab." [Go to library]
- **Desktop:** see 6.11.

### 6.4 Shopping mode (board 13, `/lists/:id/shop`)
Designed for a glance at arm's length.
- **Header:** "Edit list" back control, list name, progress "1 of 6".
- **Rows** ≥ 56 px: round checkbox, name, "×2" only when above 1, note. No sources, steppers or handles. The whole row is the tap target.
- **In progress:** unticked rows grouped (Dinner, Breakfast, Fruit/Veg, Other), then an **"In cart"** group at the bottom, greyed and struck through, most recently ticked first.
- **All ticked:** "Everything is in the cart." above the button. (Never archives on its own.)
- **Finish & archive** button at the bottom.
- **Confirm:** "3 items not ticked. Archive anyway?" [Archive] [Cancel]
- Dark version required.

### 6.5 Archive (board 14)
- **Archive list:** rows "Shopping 2 Dec" with "Archived 2 Dec 2026 · 2 items"; empty: "Lists you finish shopping end up here."
- **Archived list, read-only:** banner "Archived 2 Dec 2026", items with ticked states, no editing; actions **Duplicate as new list**, **Restore**, **Delete**.

### 6.6 Library (board 20, `/library`)
- **Empty:** "Group the things you buy into sections like Breakfast or Cleaning." [+ Section]
- **With sections:** rows with drag handle, name, note (one line), item count ("8 items", "No items"); row menu (Edit, Share, Sort items A–Z, Move up, Move down, Delete); toolbar **Sort A–Z**; **+ Section**.
- **New section sheet:** Name, Note, Save.
- **Delete confirm:** "Delete Dinner and its 2 subsections and 5 items?"
- **Toast:** "Deleted Dinner" **Undo**

### 6.7 Section (board 21, `/library/:id`)
- **Header:** back, "Dinner", note "Weeknight meals", menu.
- **Direct items**, then **subsections** as collapsible rows (collapsed: "Risotto · 3 items"; expanded: its items plus "Add item…" at the end).
- **Fast entry in use:** typing in "Add item…" with the previous item just added above.
- **Inline error:** "Parmesan is already in Risotto."
- **Edit item sheet:** Name, Note, **Move to…** (a select: "Dinner", "Dinner › Risotto", "Dinner › Pasta", "Breakfast"…), [Save], [Delete]. Toast "Moved Rice to Pasta" **Undo**.
- **Empty section** (Garden): "Add items here, or group them in subsections like a recipe." with the add input and [+ Subsection].

### 6.8 Share sheet (board 30)
Opened from any list, section or subsection menu.
- **Normal:** title "Share Dinner", "2 subsections · 5 items", QR code (white background even in dark), **Share…**, **Copy link**, **Save as file**.
- **List with ticked items:** "Only unticked items" checkbox (on).
- **Too large for QR:** no QR, "Too large for a QR code, share the link or file instead."
- **Too large for a link:** "Too large to share as a link, save it as a file instead." (file only)
- **Full-screen QR** (tap the QR).
- **Nothing to share:** "There is nothing to share."

### 6.9 Import (board 31, `/import`)
- **Page:** three options, the scanner first: **Scan with camera**, **Upload a QR image**, **Paste code** (text area, Paste button, Continue), plus "Choose a file".
- **Scanning:** live viewfinder, Cancel.
- **Camera unavailable:** "Can't use the camera. Upload a picture of the code or paste the code instead."
- **Preview (no clash):** type label "Section", name "Dinner", "2 subsections · 5 items", read-only contents, **Add to library** (list: **Save as new list**).
- **Preview (clash):** the three choices **Merge**, **Replace**, **Keep both** ("Dinner (2)"), one sentence explaining each.
- **Subsection import:** pick a target section (select with "New section…"), then **Add**.
- **Opened from a link in Safari (iOS caveat):** **Import here** and **Copy code for the installed app**, with "Using Listo from your home screen? Copy the code, open Listo and paste it on the Import page."
- **Errors:** "This code couldn't be read. Ask for a new one." · "This was shared from a newer version of Listo. Update the app and try again." · "This code is too large to import."
- **Backup file preview:** "Backup from 9 Dec 2026: 8 sections, 3 subsections, 112 items, 5 lists." **Replace all my data** / **Merge**, and the replace confirm: "Replace all your data with this backup? Your 8 sections and 5 lists will be deleted. A backup of your current data is saved first."

### 6.10 Settings (board 40)
Groups in this order:
1. **Backup:** Export backup, Import backup, "Last backup: never" / "Last backup: 9 Dec 2026".
2. **Appearance:** Theme: System / Light / Dark.
3. **Install:** three variants: Android with an **Install app** button; iOS "In Safari, tap Share, then Add to Home Screen."; already installed "Listo is installed on this device."
4. **Data:** Delete all data, and its typed confirm: "This deletes all your lists and your whole library from this device. It can't be undone. Type delete to confirm."
5. **About:** "Listo", "Version 1.0.0", "Built 11 Dec 2026", "Everything stays on this device. Nothing is sent anywhere unless you share it."

### 6.11 Desktop (board 50, 1280 × 820)
- Left sidebar navigation; content max 720 px.
- **List build with the picker panel beside the list** (both visible; the hardest wide layout).
- An edit dialog centred (instead of a bottom sheet).
- Library and Section screens at desktop width.
- Toast position with the picker panel open.

## 7. Decisions for the designer

These are open; the design settles them. Note the choice on the board.

1. **Accent green and the app icon:** a simple original mark (e.g. a check inside a rounded square in the accent colour). Needs 192, 512, maskable 512 and 180 px (iOS) versions, legible as a small home-screen icon.
2. **The list row at 360 px:** how name, stepper, note and source line share one compact row without crowding; what truncates first.
3. **Row menus on phone:** popover next to the "…" button, or a bottom action sheet.
4. **Shopping mode feel:** how ticking looks and moves an item to "In cart" (short, subtle, ≤ 200 ms); the visual weight of "In cart"; where progress and **Finish & archive** sit.
5. **Wide layouts:** picker panel width and how the two columns share 1280 px; the range between 720 and 1024 px (single column, bottom tabs).
6. **Group headings** in grouped view: how prominent; how the "Fruit/Veg" (no longer in library) and "Other" groups look (same style, no special treatment needed).
7. **Inline name editing** in the list header: how it signals that it's editable.
8. **Elevation:** borders vs shadows for sheets, menus and toasts in both themes.
9. **Dark mode accent** and how the white QR block sits on a dark sheet.

## 8. Out of scope for the design

Anything in PLAN §3.2: prices, photos, units, store layouts, notifications, suggestions, accounts, onboarding tours. Also: no marketing pages, no illustrations beyond the app icon, no custom fonts.

## 9. Done when

- Boards 01–50 exist with the frames and states above, named as in §3.
- Foundations give every colour as a light/dark pair with AA contrast noted, plus the type scale, spacing and radii, so they map one-to-one to tokens (PLAN §8.2).
- Every component in §5 is shown in all listed states.
- The open decisions in §7 are answered on the boards.
- All wording matches this brief; any wording change is listed so PLAN §13 can be updated.
- After it's done: the artifact's slug goes into `.claude/skills/ui-components/reference/reading-the-design.md`, PLAN §8.2 tokens are updated to match the foundations, and UI stories get "Design refs" rows.

# Component catalogue (`src/components`)

Keep this file in step with the code: **add or update an entry in the same branch** that adds or changes a shared component. "Status" says whether it exists yet. Entries marked "planned" come from PLAN §8.3 and §17; until a component exists, use the story's spec, then copy its real props in here.

Shared helpers: `src/styles/tokens.css` (PLAN §8.2), `src/styles/base.css`, `useBreakpoints()` (LST-03: `isNavbar` ≥ 768 px, `isWide` ≥ 1024 px; built on `useMediaQuery`, LST-04), the layer stack `useLayer` / `useFocusTrap` (LST-04), `useTheme`, `useToast`, `useUndo` (PLAN §8.4).

Last checked against the code: 2026-12-11 (no code yet; everything is planned). Visual specs: "Listo design" board **02 Components** (light and dark) and PLAN §8.2/§8.6.

## Basics: `src/components/`

| Component | Status | Props / slots / events | Use for |
|---|---|---|---|
| `AppShell`, `AppBar`, `NavMenu`, `NavBar`, `BottomBar` | planned (LST-03) | `AppShell` slot `default`, `hideNav?` (shopping mode, full-screen sheets). Nav items Lists, Library, Import, Settings with `aria-current="page"`. < 768 px: `AppBar` 56 px (`--color-card`; logo or Back, title, actions, Menu button "Menu"/"Close menu" with `aria-expanded`) and `NavMenu` (panel expands down 150 ms; focus to first item on open; item, ×, scrim or Escape closes; Escape returns focus to Menu). ≥ 768 px: `NavBar` 64 px (logo + the four areas, current one tinted). `BottomBar`: slot for the screen's primary action on phones, safe-area padding; hidden ≥ 1024 px | The frame of every view. Never build another nav |
| `PageHeader` | planned (LST-03) | `title`, `meta?` ("6 items · 1 in cart"), `backTo?` (route + label), `editableTitle?` (`v-model`; pencil; tap → field with text selected and **Done**; Enter saves, Escape cancels, empty → "Enter a name."), slot `actions`. < 768 px renders title and actions into the `AppBar` (teleport target owned by `AppShell`) with the meta line under it; ≥ 768 px renders in the page: back link, `--type-page-title`, meta, actions right-aligned | The top of every view, including the inline-editable list name |
| `MissingState`, `NotFoundView` | planned (LST-03) | `message`, `actionLabel`, `to` (route); centred sentence + one button | "This list no longer exists." [Go to lists], "This section no longer exists." [Go to library], 404 |
| `AppButton` | planned (LST-04) | `variant: 'primary' \| 'secondary' \| 'danger' \| 'ghost'`, `size: 'md' \| 'lg'`, `disabled`, `type`; slots `default`, `icon` | Every text button: New list, Start shopping, Finish & archive, Save, Add |
| `IconButton` | planned (LST-04) | `label` (required → `aria-label`), `icon`, `variant`, `disabled` | Icon-only controls: more menu, close, back, +, drag-handle button |
| `AppIcon` | exists (LST-02) | `name: IconName` (40 icons in `src/components/icons.ts`, Lucide 1.90.0 as data, keys alphabetical; a new icon goes in alphabetically and updates `AppIcon.test.ts`), `size?` (px, default 24); always `aria-hidden` | Icons inside buttons and rows |
| `AppLogo` | exists (LST-02) | `size?` (px, default 28); white check on `--color-brand` in both themes; `aria-hidden` (the surrounding link carries the name "Listo") | App bar and navbar logo (LST-03) |
| `TextField`, `TextArea` | planned (LST-04) | `v-model`, `label` (visible), `maxlength` (shows a "8 / 80" counter), `error?` (red border, icon + message under the field; → `aria-invalid`, `aria-describedby`), `autofocus?`; 2 px focus border instead of the ring | Name and note fields in sheets; search box in the picker |
| `AddItemInput` | planned (LST-04) | `placeholder`, `label`, `error?`; emits `submit(text)`; clears and keeps focus on success (the owner clears `error`) | "Add item…" fast entry in containers, quick add on a list |
| `AppSheet` | planned (LST-04) | `open` (`v-model:open`), `title`, `fullScreen?` (picker and scanner on phones; title left, Done right; hides navigation), `showCancel?` (default true); slots `default`, `footer-start` (left, e.g. Delete), `footer` (right, e.g. Save); emits `close`; bottom sheet < 1024 px (title bar with ×, footer Delete left / Save right, no grab handle), centred 480 px dialog ≥ 1024 px (adds a Cancel button); focus trap, Escape and backdrop close, focus returns to the opener | Every create/edit form, the picker on mobile, the share sheet |
| `ConfirmDialog` | planned (LST-04) | `open`, `title`, `message`, `confirmLabel`, `danger?`; emits `confirm`, `cancel`; initial focus on Cancel; 320–340 px wide on desktop | Destructive actions with content only (PLAN §7.10), "N items not ticked. Archive anyway?" |
| `TypedConfirmDialog` | planned (LST-04) | as `ConfirmDialog` plus `word` (e.g. `delete`), case-insensitive, trimmed | "Delete all data" only |
| `RowMenu` | planned (LST-04) | `label` (always `copy.moreActionsFor(name)`, e.g. "More actions for Dinner"), `items: { id, label, danger?, disabled? }[]`; emits `select(id)`; a **popover** anchored to ⋮ on **every** screen size (44 px items, `--radius-card`, opens below or flips above near the bottom edge); arrow keys move, Escape closes and returns focus to ⋮, divider before danger items | Every ⋮ menu: rows, headers. Includes Move up/Move down as the drag alternative |
| `SegmentedControl` | planned (LST-04) | `v-model`, `options: { value, label }[]`, `label`; `role="radiogroup"`, arrows move; 44 px track, 40 px segments | Grouped/Flat toggle, theme choice |
| `CollapsibleRow` | planned (LST-04) | `expanded` (`v-model:expanded`), `label`; slots `leading` (e.g. `DragHandle`), `summary`, `actions`, `default`; the toggle is the summary + chevron | Subsections on the section screen, picker accordion |
| `EmptyState` | planned (LST-04) | `message`; slot `action` (at most one button) | Every empty state (PLAN §8.1) |
| `AppBanner` | planned (LST-04) | `message`, `dismissLabel`; slot `action`; emits `dismiss`; sits above the first card | Backup reminder, install hint (one at a time) |
| `ToastHost` | planned (LST-05) | No props; renders the toast store; `role="status"`, never takes focus, action button (Undo, +1); inverted colours (`--color-toast-bg`) in both themes; above the `BottomBar` on phones; on wide pages centred over the main column, never under the library column | The only place toasts render. Use `useToast().show()` / `useUndo().offer()`, never a local toast |
| `DragList` | planned (LST-06) | generic `items: readonly { id }[]`, `label`, `itemName(item)`, `disabled?`, `tag?`, `layout?: 'list' \| 'grid'`; emits `reorder(orderedIds)`; renders from `items` only (no local copy of the order); scoped slot `item` (`{ item, index, handle, moveUp, moveDown, isFirst, isLast }`); the handle is always `DragHandle`; keyboard on the handle: Space lifts, ↑/↓ moves, Space drops, Escape cancels, moves announced (PLAN D10); lifted row at menu elevation, 3 px accent drop line | Reorderable sections, subsections, items, lists (Flat view). Not in Grouped view or shopping mode |
| `DragHandle` | planned (LST-06) | `v-bind="handle"` with the `HandleBindings` from `DragList`'s slot (`src/components/dragTypes.ts`); class `.drag-handle`, named "Reorder Rice", described by the drag hint; renders nothing when disabled | The only drag handle. Never build another |
| `QuantityStepper` | planned (LST-06) | `v-model: number`, `itemName` (for labels "Increase quantity of Rice"), `min` 1, `max` 99; fixed 112 px, 32 px circles in 44 px targets; − disabled at 1, + at 99 | List rows and the list item edit sheet |
| `QrCode` | planned (LST-18) | `text`, `label`, `size?` (container width capped at 320 px); error correction M, white background with quiet zone; emits `expand` | Share sheet QR and its full-screen view |

## Feature components: `src/components/<area>/`

| Component | Status | Notes |
|---|---|---|
| `library/SectionRow`, `library/SubsectionRow`, `library/LibraryItemRow`, `library/ItemEditSheet`, `library/SectionFormSheet` | planned (LST-10, LST-11) | PLAN §7.2–7.3 |
| `lists/ListRow`, `lists/ListCard`, `lists/ListItemRow`, `lists/ListItemEditSheet`, `lists/ArchivedList` | planned (LST-12, LST-13, LST-26) | PLAN §7.4–7.5, §7.8; `ListCard` is the ≥ 1024 px grid card (progress bar, Start shopping, ⋮, handle) |
| `library/LibraryLayout` | planned (LST-10) | ≥ 1024 px master-detail: sections column 360 px + detail `<RouterView>`; < 1024 px shows one screen at a time (PLAN §7.1, §7.2) |
| `lists/LibraryPicker` | planned (LST-14) | Full-screen sheet < 1024 px; 400 px library column ≥ 1024 px, open by default, × hides; open state in the `picker` store (PLAN §7.5.5) |
| `shopping/ShopRow`, `shopping/ShopProgress` | planned (LST-15) | Rows 60 px, 30 px round checkbox (PLAN §7.6, §8.6 #4) |
| `sharing/ShareSheet` | planned (LST-18) | PLAN §9.4; opened from every list, section and subsection menu |
| `import/ImportPreview`, `import/ConflictChoice` (LST-19), `import/QrScannerPanel` (LST-27), backup preview (LST-28) | planned | PLAN §9.6–9.7, §10.3–10.4 |
| `settings/BackupCard`, `settings/InstallHelp`, banners on Lists | planned (LST-21; Import backup button LST-28) | PLAN §7.9, §10.6, §11.5 |

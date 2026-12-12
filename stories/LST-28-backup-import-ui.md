# LST-28 · Backup import UI

| Field | Value |
|---|---|
| Milestone | M5 Backup |
| Size | **M** |
| Model | **Sonnet 5.5** (the data logic is LST-20's; escalate to Opus 5.5 if the Replace sequence needs changes in `src/db/backup.ts`) |
| Depends on | LST-19, LST-20, LST-21 |
| Plan refs | PLAN §10.1–§10.5, §9.3 (`parseJsonFile`, 10 MB limit), §9.7 (Choose a file), §7.9, §12.1, §13.4, D5, P8, P16, P19 |
| Design refs | "Listo design" boards — Import: Backup file preview, Replace confirm, Error variants; Settings: Settings, Last backup set; Components: Confirm dialog |

## Goal
Restoring a backup: a backup file chosen on the Import page or with **Import backup** in Settings opens a preview with **Replace all my data** and **Merge**. Replace first saves a backup of the current data (D5), then replaces; Merge adds what's missing.

## Spec

### Getting a backup file in
Move LST-19's **Choose a file** handling out of `ImportView` into a shared composable, then switch it to `parseJsonFile`:
```ts
// src/composables/useImportFile.ts
export function useImportFile(): { importFile(file: File): Promise<void> };
```
`importFile` does exactly what LST-19's `onFileChosen` did, with `parseJsonFile(text)` (LST-20) in place of `parseEnvelopeJson(text)`:
1. `file.size > 10 * 1024 * 1024` → `showError('too_large', 'alert')` without reading.
2. `await file.text()`; if it rejects → `showError('unreadable', 'alert')`.
3. `parseJsonFile(text)`: error → `showError(code, 'alert')` (for `newer_version`, `showError` itself calls `checkForUpdate()` once, LST-19; don't call it again here); `kind: 'envelope'` → `showPreview(envelope, null, { fromLink: false })`; `kind: 'backup'` → `showBackup(backup)`.

| Entry | Behaviour |
|---|---|
| Import page **Choose a file** (LST-19) | The file input's `change` handler calls `importFile(file)`, then clears the input's value. Everything else about the input (one trigger, placement) is unchanged. |
| Settings → Backup card → **Import backup** (new `AppButton` secondary, after Export backup, PLAN §7.9) | One hidden `<input type="file" accept=".json,application/json">` that the button clicks. On `change`: `await importFile(file)`, clear the input, then `await router.push('/import')`. `/import` shows whatever the session now holds: the backup preview, the share preview, or the input page with the error in the `alert` slot. This works because the session is reset only when leaving `/import` and after a successful import, never on entering (LST-19). |

Extend `src/stores/importSession.ts` with `backup: Backup | null` (starts `null`) and `showBackup(backup)`, which sets `backup`, sets `envelope` to `null` and clears the error. `showPreview` sets `backup` to `null`. `reset()` clears `backup` too. `ImportView` shows the backup preview when `backup` is not null, else LST-19's rules.

### Backup preview (on `/import`)
- `PageHeader` like LST-19's preview: title "Restore a backup", `showBack: true`, `backLabel` "Back", no `backTo`; its `back` emit runs `reset()`, stays on `/import` and moves focus to the input page's `<h1>` after the next render. Type label "Backup" above the title, as in LST-19's preview.
- Summary line: `backupSummary(exportedAt, countBackup(backup))` (LST-20's `countBackup`: `items` counts library items only; `lists` counts active and archived lists). Pure function in `src/domain/format.ts` (Backup part of the file):
  ```ts
  export function backupSummary(exportedAt: number, counts: { sections: number; subsections: number; items: number; lists: number }): string;
  // "Backup from 9 Dec 2026: 8 sections, 3 subsections, 112 items, 5 lists."
  ```
  Date with `formatDate(exportedAt)`. All four parts always shown; each part singular at exactly 1 ("1 section", "1 subsection", "1 item", "1 list"), plural otherwise, including 0 ("0 subsections").
- Buttons: **Replace all my data** (`AppButton` `danger`) and **Merge** (secondary). While Replace (from the moment the dialog's Replace is pressed) or Merge runs, both buttons are `disabled`; they are enabled again if the preview stays.

### Replace all my data (PLAN §10.4, D5)
1. Read the current counts with `countData()` (LST-21, `src/db/maintenance.ts`: all sections; all lists, active and archived). Open `ConfirmDialog`: title "Replace all data", buttons **Replace** (danger) and **Cancel**, initial focus on Cancel. Message `replaceConfirm(counts)` (copy, Backup group):
   | Current data | Message |
   |---|---|
   | sections > 0 and lists > 0 | "Replace all your data with this backup? Your 8 sections and 5 lists will be deleted. A backup of your current data is saved first." |
   | only sections | "Replace all your data with this backup? Your 2 sections will be deleted. A backup of your current data is saved first." |
   | only lists | "Replace all your data with this backup? Your 3 lists will be deleted. A backup of your current data is saved first." |
   | neither | "Replace all your data with this backup?" |
   Each count is singular at 1 ("Your 1 section and 1 list will be deleted."). A part that is 0 is left out (PLAN §13.2 style). Cancel closes the dialog; nothing changes.
2. **Replace** closes the dialog and calls `replaceAllData(backup, () => exportBackup({ silent: true }))` (LST-20; `exportBackup` from `useBackupExport()`). LST-20 skips the export when the database is empty, stops on `'cancelled'` or `'failed'`, and otherwise replaces in one transaction. `silent` keeps "Backup saved" and LST-20's failure toast from showing here.
3. Outcome `'backupFailed'` → toast "Nothing was replaced. Save a backup of your current data first." (3 s); the preview stays. If `replaceAllData` rejects (the transaction failed; every table is unchanged) → the same toast; the preview stays.
4. Outcome `'replaced'` → `await router.push('/')` (the route leave runs `reset()`), then toast "Backup restored" (3 s). **No Undo.**

### Merge (PLAN §10.5, P8)
`await mergeBackup(backup)` (LST-20). Success → `await router.push('/')` (the route leave runs `reset()`), then toast "Backup merged" (3 s, no Undo, D11). If it rejects (every table unchanged) → toast "Nothing was merged. Try again." (3 s); the preview stays.

### Errors
`parseJsonFile` errors use LST-19's import texts (PLAN §9.7) in the `alert` slot: `unreadable` "This code couldn't be read. Ask for a new one.", `newer_version` "This was shared from a newer version of Listo. Update the app and try again." (and `checkForUpdate()`), `too_large` "This code is too large to import.".

### Wording (`copy.ts`, Backup group)
"Import backup", "Backup", "Restore a backup", `backupSummary` (in `format.ts`), "Replace all my data", "Merge", "Replace all data", `replaceConfirm(counts)`, "Replace", "Cancel", "Nothing was replaced. Save a backup of your current data first.", "Backup restored", "Backup merged", "Nothing was merged. Try again.".

### Existing code to build on
- Planned in LST-20: `parseJsonFile`, `Backup`, `countBackup`, `replaceAllData` (`'replaced' | 'backupFailed'`, rejects on a transaction failure), `mergeBackup`, `useBackupExport().exportBackup({ silent? })`, `tests/fixtures/backup-v1.json`.
- Planned in LST-19: `ImportView`, `src/stores/importSession.ts` (`showPreview`, `showError`, `clearError`, `reset`), the `alert` slot, the Choose a file input and handler. LST-22: `checkForUpdate` in `src/pwa.ts`.
- Planned in LST-21: `SettingsView` Backup card (Export backup, "Last backup: …"), `countData()` in `src/db/maintenance.ts`.
- Planned in LST-04: `ConfirmDialog`, `AppButton`; LST-05: `useToast().show({ message })`; LST-03: `PageHeader`.
- E2E: `seedDatabase` (LST-10 `tests/e2e/helpers/seed.ts`), `tests/e2e/fixtures.ts` (LST-23 guard; this spec imports `test` from it).

### Out of scope
- The backup format, validation, export, Replace and Merge logic (LST-20).
- The backup reminder banner (LST-21).

### As built in LST-20 (read before starting)
- `parseJsonFile(text)` (`@/sharing/decode`) returns `Result<{ kind: 'envelope'; envelope } | { kind: 'backup'; backup: Backup }>`.
- From `@/db/backup`: `countBackup(b)` → `{ sections, subsections, items, lists }` (lists counts active and archived); `hasAnyData(): Promise<boolean>`; `replaceAllData(b, () => exportBackup({ silent: true })): Promise<'replaced' | 'backupFailed'>` (rejects when the write fails; tables unchanged); `mergeBackup(b): Promise<void>` (rejects when the write fails; tables unchanged). `validateBackup` and the `Backup` type are re-exported there (they live in `src/domain/backupFormat.ts`).
- `exportBackup({ silent: true })` returns `'saved'` even if `lastBackupAt` couldn't be recorded, so Replace all goes ahead then.
- The `unreadable` text is LST-16's "This code couldn't be read. Ask for a new one.", which reads oddly for a file; decide in this story whether a file-specific text is needed (PLAN §13 first).

### As built in LST-21 (read before starting)

- Settings › Backup is `src/components/settings/BackupCard.vue` (Export backup button, then the "Last backup" line). Add **Import backup** there.
- `src/db/maintenance.ts` has `countData(): Promise<DataCounts>` (record counts per table) and `deleteAllData()` (one transaction). Reuse `countData` for "is there anything to replace" checks where it fits. LST-20's `hasAnyData` is in `src/db/backup.ts`.
- Zod runs with `jitless: true` (`src/domain/zodSetup.ts`, imported first by `envelope.ts` and `backupFormat.ts`), because the CSP has no `'unsafe-eval'`. Any new module that builds Zod schemas imports it first too.

### As built in LST-19 (read before starting)

- `onFileChosen` lives in `src/views/ImportView.vue`. It already reads files up to `MAX_JSON_FILE_BYTES` and uses `parseJsonFile`, which tells an envelope from a backup. Add the backup branch there.
- `session.envelope` (a `shallowRef` in `src/stores/importSession.ts`) drives the preview: `ImportView` shows it when `session.envelope !== null`. Add the backup preview beside that branch.
- `PageHeader` has an optional `eyebrow` prop (the small type label above the name), which fits the "Backup" label.

## Acceptance criteria
- [ ] Backup journey (unnumbered, `tests/e2e/backup.spec.ts`, all three projects). Setup: `page.clock.setFixedTime(new Date('2026-12-09T12:00:00'))`; `page.addInitScript` deletes `navigator.share` and `navigator.canShare` so every export downloads; `seedDatabase(page, backupV1.data)` with `tests/fixtures/backup-v1.json`. Each download is caught with `page.waitForEvent('download')` and saved with `download.saveAs(testInfo.outputPath('<name>.json'))`. Steps:
  1. Settings → Export backup → `first.json`, named `listo-backup-2026-12-09.json`.
  2. Import backup with `first.json` (`page.waitForEvent('filechooser')`, `setFiles`) → `/import` shows "Backup from 9 Dec 2026: 3 sections, 2 subsections, 7 items, 2 lists."
  3. Replace all my data → the dialog says "Your 3 sections and 2 lists will be deleted." → Replace → the next download is the automatic backup (`auto.json`) → "Backup restored" on `/`.
  4. Export again → `after.json`. Each of the five tables in `after.json` `data`, sorted by `id`, deep-equals the same table in `first.json`; so does `auto.json`.
- [ ] In the same spec: Import backup with `first.json` → Merge → "Backup merged" on `/`; again → Merge; then Export: the five tables, sorted by `id`, deep-equal `first.json`'s
- [ ] In the same spec: on `/import`, Choose a file with `first.json` opens the backup preview; with a share file written by the test (`{"v":1,"t":"section","d":{"n":"Garden","i":[["Seeds"]],"s":[]}}`) it opens the share preview of "Garden"
- [ ] `backupSummary` at 0, 1 and 2 of each part ("0 sections", "1 section", "2 sections", …) and with the date "9 Dec 2026" — `tests/unit/domain/format.test.ts`
- [ ] `replaceConfirm` for each row of the table, and singulars at 1 — `tests/unit/domain/copy.test.ts`
- [ ] Replace on an empty database shows the short message and doesn't call the export; with data, `exportBackup` returning `'cancelled'` and `'failed'` both show "Nothing was replaced. Save a backup of your current data first.", keep the preview and leave all tables unchanged — component test `tests/unit/views/ImportView.backup.test.ts` with fake-indexeddb
- [ ] `replaceAllData` and `mergeBackup` rejecting (mocked) show the Replace and Merge failure toasts and keep the preview — component test
- [ ] Focus starts on Cancel in the confirm; both preview buttons are disabled while Replace and while Merge run (pending promises) — component test
- [ ] `importFile`: 10 MB + 1 byte → `too_large` without reading; a `v: 2` backup → the newer-version text and `checkForUpdate` called once; a backup → `showBackup`; an envelope → `showPreview` — `tests/unit/composables/useImportFile.test.ts`
- [ ] Settings → Import backup with an unreadable file lands on `/import` with "This code couldn't be read. Ask for a new one." in the alert slot — component test with the router
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, against the Import "Backup file preview" and "Replace confirm" frames, `--axe` clean on `/settings` and on the backup preview (`--seed` with `.claude/skills/run-app/fixtures/sample-backup.json`, then Import backup with the same file)
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass

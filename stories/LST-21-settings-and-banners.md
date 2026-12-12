# LST-21 · Settings screen and banners

| Field | Value |
|---|---|
| Milestone | M5 Backup |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-12, LST-20 |
| Plan refs | PLAN §7.9, §7.4 (banners), §10.2, §10.6, §11.5, §11.6, §12.1–§12.5, §13.2, §13.4, §8.1, §8.4 (`useInstallPrompt`, `useStandalone`), §8.6 (typed confirm focus, banners), D6, D12, D13, P13, P17, P19 |
| Design refs | "Listo design" v2. **Settings:** Settings, Settings scrolled to the end, Last backup set, Install variants, Delete all data (typed confirm). **Lists:** Backup reminder, Install hint. **Desktop:** Settings. **Components:** Banner, Confirm dialog (Delete all data), Segmented control. |

## Goal
`/settings` lets people export a backup, choose the theme, see how to install Listo, delete all their data and read what the app is. The Lists screen reminds them to back up and, once, offers to install the app.

## Spec

### Settings screen (`src/views/SettingsView.vue`, PLAN §7.9)
Replace the placeholder for `/settings`. `PageHeader` title "Settings" (top-level screen: logo, no Back). One card per group, in this order; group headings "Backup", "Appearance", "Install", "Data", "About". From 1024 px the cards sit in two columns inside `--settings-max` (960 px): Backup, Appearance, Install on the left; Data and About on the right. The reading order (DOM order) stays Backup, Appearance, Install, Data, About.

**1. Backup** (PLAN §10.2, §12.1)
- **Export backup** (secondary button) → `useBackupExport().exportBackup()` (LST-20). LST-20 shows every toast: "Backup saved" on `'saved'`, "Couldn't save the backup. Try again." on `'failed'`, nothing on `'cancelled'`. This screen adds no toast of its own.
- Line "Last backup: 9 Dec 2026" (`formatDate(lastBackupAt)`) or "Last backup: never", from `useMeta(['lastBackupAt'])` (below). While that is loading (`undefined`) the line is not rendered.
- The **Import backup** button is added by LST-28; leave room for it after Export backup.

**2. Appearance** (PLAN §12.3, P13)
- Label "Theme", `SegmentedControl` (radiogroup) with System / Light / Dark, bound to `useTheme().theme` and `setTheme` (LST-02). Choosing applies at once (writes `meta.theme` and `localStorage['listo.theme']`, updates `data-theme`).

**3. Install** (PLAN §11.5), one variant, checked in this order:

| Condition | Shows |
|---|---|
| `useStandalone()` is true | "Listo is installed on this device." |
| `useInstallPrompt().canInstall` is true | "Install Listo to use it offline like an app." and **Install app** (primary) → `install()` |
| iOS (`/iPad\|iPhone\|iPod/` in `navigator.userAgent`, or `navigator.platform === 'MacIntel'` with `navigator.maxTouchPoints > 1`) | "In Safari, tap Share, then Add to Home Screen." |
| otherwise | "Use your browser's install option in the address bar or menu." |

Put the iOS test in `src/domain/platform.ts` as `isIos(nav: Pick<Navigator, 'userAgent' \| 'platform' \| 'maxTouchPoints'>): boolean` so it is unit-testable.

**4. Data** (PLAN §12.5, P17, D13)
- **Delete all data** (danger button; the only red action on the screen) → `TypedConfirmDialog`: title "Delete all data", message "This deletes all your lists and your whole library from this device. It can't be undone. Type delete to confirm.", field label "Type delete", `word` `delete` (trimmed, case-insensitive), confirm label "Delete" disabled until the field matches. Initial focus in the field.
- On confirm, in this order:
  1. `deleteAllData()` from `src/db/maintenance.ts` (new, owned here): clears all six tables (`sections`, `subsections`, `items`, `lists`, `listItems`, `meta`) in **one** Dexie transaction.
  2. `useTheme().applyTheme('system')` (LST-02): removes `localStorage['listo.theme']` and the `data-theme` attribute without writing a `meta` row.
  3. `await router.push('/')`, then `useToast().show({ message: 'All data deleted' })` (3 s). This toast replaces any undo toast still showing, and LST-05 drops a replaced toast's snapshot, so no earlier Undo can bring data back.
- If `deleteAllData()` rejects, the dialog closes, nothing else happens and the toast "Nothing was deleted. Try again." (3 s) shows; every table is unchanged.

**5. About** (PLAN §12.4)
- "Listo"; one line "Version 1.0.0 · Built 11 Dec 2026"; "Everything stays on this device. Nothing is sent anywhere unless you share it."
- Version and build date come from Vite `define`: `__APP_VERSION__` already exists (LST-20, from `package.json` `version`); add `__BUILD_DATE__` (epoch ms at build time) next to it in `vite.config.ts`, `vitest.config.ts` and `src/env.d.ts`. The date is shown with `formatDate`.

### `useInstallPrompt` (`src/composables/useInstallPrompt.ts`, PLAN §8.4, §11.5)
```ts
/** Call once in main.ts before app.mount(), so an early beforeinstallprompt is not lost. */
export function captureInstallPrompt(target?: Window): void;
/** Install state for components. */
export function useInstallPrompt(): {
  canInstall: Readonly<Ref<boolean>>;
  install(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
};
```
- `captureInstallPrompt` listens for `beforeinstallprompt`, calls `preventDefault()`, keeps the event in module state and sets `canInstall` true; on `appinstalled` it clears the event and sets `canInstall` false.
- `install()` calls `prompt()` on the kept event, awaits `userChoice`, clears the event (it can be used once) and returns the outcome; with no event it returns `'unavailable'`.
- Add the call to `src/main.ts` before `mount`.

### Banners on the Lists screen (PLAN §7.4, §10.6, §11.5, D6)
Pure choice in `src/domain/banners.ts`:
```ts
export const BACKUP_REMINDER_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
export interface BannerInput {
  now: number;
  hasData: boolean;               // at least one section or list (active or archived)
  listCount: number;              // all lists, active or archived
  lastBackupAt?: number;
  firstDataAt?: number;
  backupReminderDismissedAt?: number;
  canInstall: boolean;
  installHintDismissed?: boolean;
}
export function pickBanner(input: BannerInput): 'backup' | 'install' | null;
```
- **Backup reminder** when all hold: `hasData`; `lastBackupAt ?? firstDataAt` is defined and `now − (lastBackupAt ?? firstDataAt) > BACKUP_REMINDER_AFTER_MS`; and `backupReminderDismissedAt` is undefined or `now − backupReminderDismissedAt > BACKUP_REMINDER_AFTER_MS`.
- **Install hint** when `canInstall`, `installHintDismissed` is not true, and `listCount ≥ 1`.
- At most one: the backup reminder wins.
- Data for `hasData`/`listCount`: add `countData(): Promise<{ sections: number; lists: number }>` to `src/db/maintenance.ts` (`sections` = all sections; `lists` = all lists, active and archived) and read it with `useLiveQuery`; `hasData` = `sections > 0 || lists > 0`, `listCount` = `lists`. LST-28 reuses `countData` for its Replace confirm.
- Meta values come from `useMeta(['lastBackupAt', 'firstDataAt', 'backupReminderDismissedAt', 'installHintDismissed'])`. `now` is `now()` from `src/db/clock.ts`, read when the Lists screen mounts.
- While the counts or the meta values are still loading (`undefined`), no banner is rendered, so a banner never flashes.

### `useMeta` (`src/composables/useMeta.ts`, new)
LST-07's `metaRepo` has only `getMeta`/`setMeta`, so this story adds the live read:
```ts
export function useMeta<K extends MetaKey>(keys: readonly K[]): Readonly<Ref<{ [P in K]?: MetaValue<P> } | undefined>>;
```
It is `useLiveQuery(async () => Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await getMeta(k)]))))`: `undefined` while loading, then an object where a missing key is `undefined`. Defaults (`META_DEFAULTS`) are applied by callers.

### First data for lists
The backup reminder counts from `meta.firstDataAt`. LST-08 sets it on the first library write and LST-09's `createList` calls `noteFirstData()` after creating the list, so creating a list alone starts the 30 days. If LST-09 as built doesn't call it, add the call there in this story and note it in the report.
- Render in `ListsView` (LST-12) as one `AppBanner` above the first card, in a component `src/components/settings/ListsBanner.vue`:
  - Backup: "You haven't backed up your lists in a while." action **Export backup** → `exportBackup()` (LST-20 shows the toasts; on `'saved'` the banner goes away because `lastBackupAt` changes; on `'cancelled'` and `'failed'` it stays); × (accessible name "Close") → `setMeta('backupReminderDismissedAt', now())`.
  - Install: "Install Listo to use it offline like an app." action **Install** → `install()`, then `setMeta('installHintDismissed', true)` for every outcome (`'accepted'`, `'dismissed'`, `'unavailable'`); × ("Close") → `setMeta('installHintDismissed', true)`.
  - The banner's `now` is not refreshed while the screen stays open; it is read again the next time the Lists screen mounts.

### Wording (`src/domain/copy.ts`, Settings group; Lists group for banner texts)
"Settings", "Backup", "Appearance", "Install", "Data", "About", "Export backup", `lastBackup(date)` "Last backup: 9 Dec 2026", "Last backup: never", "Theme", "System", "Light", "Dark", "Listo is installed on this device.", "Install Listo to use it offline like an app.", "Install app", "In Safari, tap Share, then Add to Home Screen.", "Use your browser's install option in the address bar or menu.", "Delete all data", the §12.5 message, "Type delete", "Delete", "All data deleted", "Nothing was deleted. Try again.", "Listo", `aboutVersion(version, date)` "Version 1.0.0 · Built 11 Dec 2026", "Everything stays on this device. Nothing is sent anywhere unless you share it.", "You haven't backed up your lists in a while.", "Install", "Close".

### Existing code to build on
- Planned in LST-20: `useBackupExport().exportBackup()`, `meta.lastBackupAt` handling, "Backup saved".
- Planned in LST-12: `ListsView` (add the banner slot above the first card).
- Planned in LST-02: `useTheme()` with `theme`, `setTheme`, `applyTheme`. LST-03: `PageHeader`, `useStandalone`, `useBreakpoints`. LST-04: `AppButton`, `SegmentedControl`, `TypedConfirmDialog`, `AppBanner`. LST-05: `useToast().show(...)` (a replaced undo toast drops its snapshot). LST-07: `getMeta`/`setMeta`/`MetaKey`/`MetaValue`/`META_DEFAULTS`, `useLiveQuery`, `formatDate`, `clock.ts`, `db`, `resetDb`. LST-08: `noteFirstData()` sets `firstDataAt`. LST-09: `createList` calls `noteFirstData()`.
- Planned in LST-12: `tests/e2e/helpers/lists.ts` `createList(page)`.

### Out of scope
- Import backup button, backup preview, Replace and Merge UI (LST-28). The backup file format and export mechanics (LST-20). The manifest and service worker (LST-22).

### As built in LST-12 and LST-20 (read before starting)
- Banners on Lists go above the first card inside `.lists-view` in `src/views/ListsView.vue` (no placeholder markup exists).
- `__APP_VERSION__` (global `string`, declared in `src/env.d.ts`) is defined in `vite.config.ts` **and** `vitest.config.ts` from `package.json`. Add `__BUILD_DATE__` next to it in both `define` objects.
- Export backup: `useBackupExport().exportBackup({ silent? })` (`src/composables/useBackupExport.ts`) returns `Promise<'saved' | 'cancelled' | 'failed'>`, records `lastBackupAt` and shows its own toasts ("Backup saved" / "Couldn't save the backup. Try again."). A failed `lastBackupAt` write still returns `'saved'`.

## Acceptance criteria
- [ ] Settings shows the five cards in order Backup, Appearance, Install, Data, About; from 1024 px in two columns (Backup, Appearance, Install left; Data, About right) with DOM order unchanged — component test plus `run-app` at 1280x820
- [ ] "Last backup: never" with no `lastBackupAt`; "Last backup: 9 Dec 2026" after it is set to 9 Dec 2026 — component test
- [ ] Choosing Dark sets `data-theme="dark"`, `meta.theme` and `localStorage['listo.theme']` at once and survives a reload — component test plus E2E in `tests/e2e/settings.spec.ts`
- [ ] Install card: each of the four variants shows for its condition, in the stated priority — component tests with mocked `useStandalone`/`useInstallPrompt`; `isIos` unit tests for iPhone, iPad (MacIntel with 5 touch points), Mac (MacIntel, 0 touch points) and Android user agents
- [ ] `useInstallPrompt`: a dispatched `beforeinstallprompt` is prevented and makes `canInstall` true; `install()` returns the `userChoice` outcome and `canInstall` becomes false; `install()` without an event returns `'unavailable'`; `appinstalled` sets `canInstall` false — unit tests `tests/unit/composables/useInstallPrompt.test.ts` (each test re-imports the module after `vi.resetModules()`, because the event is module state)
- [ ] `useMeta(['lastBackupAt', 'firstDataAt'])` is `undefined` before the first emission, then `{ lastBackupAt: undefined, firstDataAt: undefined }` on an empty DB, and updates to the new value after `setMeta('lastBackupAt', …)` — `tests/unit/composables/useMeta.test.ts`
- [ ] Delete all data: confirm disabled for "", "delet", "deletee"; enabled for "delete", " DELETE ", "Delete"; focus starts in the field; on confirm all six tables are empty, `listo.theme` is gone, no `data-theme` attribute, the app is at `/` with "All data deleted"; an undo toast offered just before has been replaced and its snapshot can no longer be restored — component test plus E2E in `tests/e2e/settings.spec.ts`
- [ ] `deleteAllData` runs in one transaction: with `db.meta.clear` stubbed to reject, it rejects and every table is unchanged; the view then shows "Nothing was deleted. Try again." and stays on `/settings` — `tests/unit/db/maintenance.test.ts` plus component test
- [ ] `countData` counts all sections and all lists (one active plus one archived → `lists: 2`) — `maintenance.test.ts`
- [ ] About shows "Version 1.0.0 · Built <build date>" from the `define` values — component test
- [ ] `pickBanner`: backup reminder at `firstDataAt` + 30 days + 1 ms but not at + 30 days exactly; `lastBackupAt` takes precedence over `firstDataAt`; dismissed 30 days ago exactly → hidden, 30 days + 1 ms → shown; no data → null; install hint needs `canInstall`, `listCount ≥ 1` and not dismissed; with both due, `'backup'` wins — table-driven unit tests `tests/unit/domain/banners.test.ts`
- [ ] Lists banner: nothing renders while counts or meta are loading; Export backup runs the export and the banner disappears after `'saved'` and stays after `'cancelled'`; × sets `backupReminderDismissedAt`; Install calls `install()` and sets `installHintDismissed` for `'accepted'`, `'dismissed'` and `'unavailable'`; × on the install hint sets `installHintDismissed` — component tests
- [ ] E2E (`tests/e2e/settings.spec.ts`, all three Playwright projects): `await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'))` before the first `goto`; `createList(page)` (LST-12); no banner; then `await page.clock.setFixedTime(new Date('2027-01-09T12:00:00'))` and `page.reload()`: "You haven't backed up your lists in a while." shows; × ("Close") hides it and it stays hidden after another reload. The test also saves `testInfo.outputPath('backup-reminder.png')` with the banner showing (light and dark, via `page.emulateMedia({ colorScheme })`)
- [ ] The Settings screen is looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, against the Settings frames, with `--axe` clean on `/settings`. The backup reminder is compared with the Lists "Backup reminder" frame by reading the E2E screenshots above with the Read tool (run-app seeding can't set `meta`). The axe scan of `/` with the reminder showing is LST-24's (its a11y table)
- [ ] `npm run lint && npm run typecheck && npm run test` pass, and `npm run test:e2e` passes

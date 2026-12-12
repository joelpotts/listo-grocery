# LST-27 · QR scanning: camera and image upload

| Field | Value |
|---|---|
| Milestone | M4 Sharing |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | LST-19 |
| Plan refs | PLAN §9.7, §9.3, §8.6 (scanner vibration, camera failure), §11.1, §11.6, §14.3, §18, D12 |
| Design refs | "Listo design" boards — Import: Import page, Scanning, Camera unavailable, Error variants; Desktop: Import; Components: Button |

## Goal
The two QR ways into `/import`: scanning a code with the camera (the primary path, first on the page) and uploading a picture of a code (for example a WhatsApp screenshot). Both end in the preview LST-19 built.

## Spec

### Cards on the Import page
LST-19 left a slot before the Paste code card. Add two cards there:
1. **Scan with camera** (primary button, camera icon) — first.
2. **Upload a QR image** (secondary button, image icon).
On phones they stack (scanner first); from 1024 px they sit in the row beside Paste code, scanner first (D12, design "Desktop: Import").

### `src/import/qrScanner.ts` (the only importer of `qr-scanner`)
PLAN §18 asks for one wrapper so the library can be replaced locally. This module is the **only** file that imports `qr-scanner`, and it does so with a dynamic `import('qr-scanner')` (memoised in a module-level promise), so the library and its worker load only when the Import page needs them, not in the main bundle.
```ts
export interface LiveScanner { start(): Promise<void>; stop(): void } // stop() also destroys
export function hasCamera(): Promise<boolean>;                         // QrScanner.hasCamera(); false if it rejects
export function scanImage(file: File): Promise<string>;                // decoded text; rejects on no QR or unreadable image
export function createScanner(video: HTMLVideoElement, onDecode: (text: string) => void): Promise<LiveScanner>;
// new QrScanner(video, r => onDecode(r.data), { preferredCamera: 'environment', returnDetailedScanResult: true })
```
Components and tests import this module, never `qr-scanner`. Add an ESLint `no-restricted-imports` rule forbidding `qr-scanner` everywhere except `src/import/qrScanner.ts`.

### `src/components/import/QrScannerPanel.vue`
```ts
interface Props { open: boolean }
// emits: result (text: string), cameraError (), update:open (false)
```
- Not an `AppSheet` (whose full-screen variant has a Done button). It is its own full-screen layer: `position: fixed; inset: 0`, z-index `--z-sheet`, registered on LST-04's layer stack with `useLayer({ open, panel, onEscape: close })` (top layer, focus trapped, counted scroll lock), `role="dialog"`, `aria-modal="true"`, `aria-labelledby` its title. Navigation is hidden behind it (PLAN §7.1).
- Content: a title bar with "Scan with camera" (`--type-sheet-title`) and a **Cancel** button (`AppButton` secondary); below it a `<video muted playsinline>` filling the rest (`object-fit: cover`, `aria-hidden="true"`). No hint text. Focus goes to Cancel on open and back to the Scan button on close.
- On open (after the tap): `createScanner(video, onDecode)`, then `start()`.
- Stops (`stop()`) and closes on: a result, Cancel, Escape (through the layer stack), route leave, unmount, and `visibilitychange` to `document.visibilityState === 'hidden'`.
- `onDecode` acts on the **first** call only (a `done` flag); later calls are ignored. It runs `navigator.vibrate?.(50)` (feature-detected, silent otherwise), emits `result` with the decoded text, stops and closes.
- If `createScanner` or `start()` rejects (any error: `NotAllowedError`, `NotFoundError`, no camera, anything else): emit `cameraError` and close.

### Behaviour in `ImportView`
LST-27 widens LST-19's `ImportErrorKind` to `AppErrorCode | 'notListoQr' | 'noQrFound'`. These are local kinds of the Import page, not new `AppErrorCode`s; their texts go in `copy.importErrors` like the others (PLAN §9.7):

| Kind | Text |
|---|---|
| `notListoQr` | "This QR code isn't a Listo code." |
| `noQrFound` | "No QR code found in this picture." |

Every decoded text (from the camera or an image) goes through one function `handleQrText(text)`:
1. `text.length > 100_000` → `too_large` (the PLAN §9.3 code-length limit, applied before `extractCode`).
2. `extractCode(text)` → `null` → `notListoQr`. A Listo link from any origin is accepted (`extractCode` ignores the origin).
3. Otherwise `decodeCode(code)` → `showPreview(envelope, code, { fromLink: false })`, or its error kind. A recognised code goes straight to the preview.
All these errors go to the `alert` slot.

| Event | Result |
|---|---|
| Scan pressed | `clearError()`, open the panel. |
| Scan result | `handleQrText(text)`. |
| `cameraError` | `cameraUnavailable = true` (a `ref` in `ImportView`, so it lasts until the page is left and resets on the next visit): **Scan with camera** becomes disabled and "Can't use the camera. Upload a picture of the code or paste the code instead." shows right under it (`aria-describedby` on the button), not in the alert slot. |
| Mount, `await hasCamera()` is `false` | Same as `cameraError`, before any tap. While `hasCamera()` is pending the button is enabled. |
| Upload a QR image: one hidden file input `accept="image/*"`, triggered by the Upload button | `clearError()`, then `scanImage(file)`. Any rejection (no QR, corrupt or unsupported image) → `noQrFound`. A text → `handleQrText(text)`. The input's value is reset after each pick. |

`newer_version` from either path calls `checkForUpdate()` through LST-19's `showError`.

Wording (`copy.ts`, Import group, PLAN §9.7): "Scan with camera", "Upload a QR image", "Cancel", "Can't use the camera. Upload a picture of the code or paste the code instead.", plus the two error texts above.

### Worker, offline and CSP
- `qr-scanner` uses `BarcodeDetector` where available and its worker elsewhere (WebKit has no `BarcodeDetector`, so iPhone and Safari use the worker). Vite must emit the worker as a same-origin file in `dist/assets` (no CDN, PLAN §4.1). If the library builds the worker from a `blob:` URL, that is allowed by `worker-src 'self' blob:` (PLAN §14.3).
- Precaching: LST-22's `globPatterns` already covers JS in `dist/assets` (no change there). Check after `npm run build` that `dist/sw.js` lists the worker and `qr-scanner` chunk files.
- CSP: if LST-23 has merged, J11 runs under its headers and its guard (any CSP violation, console error or request to another origin fails the test) on all three projects, WebKit included. If it hasn't, run J11 once against `vite preview` with the PLAN §14.3 `Content-Security-Policy` header added by a temporary `preview.headers` entry in `vite.config.ts` (not committed), and record the result in the report; LST-23 then covers it for good.

### Existing code to build on
- Planned in LST-19: `ImportView` (the card slot), `stores/importSession.ts` (`showPreview`, `showError`, `clearError`, `ImportErrorKind`), `copy.importErrors`, the `alert` slot; `tests/e2e/sharing.spec.ts` (LST-27 adds J11 to it).
- Planned in LST-22: `checkForUpdate()` and the precache glob. Planned in LST-23: `tests/e2e/fixtures.ts` guards (if merged).
- Planned in LST-16: `extractCode`, `decodeCode`; `tests/fixtures/share-codes.ts` (known codes).
- Planned in LST-04: the layer stack, `useFocusTrap`, `AppButton`; LST-02: `AppIcon` (camera, image), `--z-sheet`.

### Out of scope
- Paste, link arrival, files, preview, choices (LST-19).
- Choosing among several cameras, torch, zoom.
- Automating a real camera scan (manual check, PLAN §15.3).

### As built in LST-19 (read before starting)

- Errors: `src/stores/importSession.ts` types them as `ImportErrorKind` (`'unreadable' | 'newer_version' | 'too_large'`). Widen it with `'notListoQr' | 'noQrFound'` (not `AppErrorCode`), and add their texts to `copy.importErrors`. `showError(kind, slot)` puts scan errors in the alert slot under the buttons.
- The scanner and image-upload cards go in the empty area before `PasteCodeCard` inside `.import-view__cards` in `src/views/ImportView.vue`. A recognised code calls the same path as Continue (the session's `showPreview`).
- Page heading focus uses `src/composables/focusPageHeading.ts`.

### As built in LST-28 (read before starting)

- `src/views/ImportView.vue` reads files through `useImportFile().importFile(file)` (src/composables/useImportFile.ts) and shows `BackupPreviewPage` when `session.backup` is set, above the `ImportPreviewPage` branch. The scanner and image-upload cards still go before `PasteCodeCard` in `.import-view__cards`. QR images are uploaded through their own input, not the "Choose a file" one.

## Acceptance criteria
- [ ] J11: a PNG generated in the test with `qrcode` (`toBuffer`) from a share link built from `tests/fixtures/share-codes.ts` is uploaded with `setInputFiles`; the preview shows the right type, name and counts — E2E appended to `tests/e2e/sharing.spec.ts`, all three projects (WebKit uses the worker path)
- [ ] Uploading a PNG of a QR with the text "hello" shows "This QR code isn't a Listo code."; a PNG with no QR and a file of random bytes named `x.png` both show "No QR code found in this picture." — E2E (same spec)
- [ ] `handleQrText`: 100,000 characters containing a valid code are decoded; 100,001 characters give "This code is too large to import."; a link on another origin with a valid code opens the preview; a `newer_version` code calls `checkForUpdate` — component test with `src/import/qrScanner.ts` mocked (`vi.mock`)
- [ ] With `hasCamera` resolving `false` the scan button is disabled with the camera message under it and linked by `aria-describedby` — component test
- [ ] `start()` rejecting with `NotAllowedError` (and, in a second case, a plain `Error`) closes the panel, disables the button and shows the camera message; leaving and re-entering `/import` enables it again — component test
- [ ] A scan result with a valid code opens the preview, calls `navigator.vibrate(50)` when it exists, and stops the camera; a second `onDecode` call right after is ignored (`decodeCode` called once); without `navigator.vibrate` nothing throws — component test
- [ ] The camera stops (`stop` called once) on Cancel, Escape, route leave, unmount and `visibilitychange` to hidden; the panel is `role="dialog"` with name "Scan with camera" and focus returns to the Scan button — component test
- [ ] `qr-scanner` is imported only by `src/import/qrScanner.ts`: the ESLint rule fails on a test file that imports it elsewhere (checked once, then removed), and after `npm run build` the entry chunk referenced by `dist/index.html` does not contain the string `qr-scanner` — test or recorded check
- [ ] No request to another origin: J11 and the upload error cases pass under LST-23's guard when it has merged; in every case, after `npm run build`, `dist/index.html` has no `src` or `href` starting with `http` or `//`, and `dist/sw.js` lists the worker file — recorded in the report
- [ ] Manual check (PLAN §15.3): scan a QR from another phone's screen on a real iPhone and a real Android phone — recorded in the report as done or left for LST-25's checklist
- [ ] Looked at with `run-app` at 360x640, 800x900 and 1280x820, light and dark, `--axe` clean on `/import` (including the camera-unavailable state)
- [ ] `npm run lint && npm run typecheck && npm run test` and `npm run test:e2e` pass

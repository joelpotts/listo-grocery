# LST-25 · README and Decisions

| Field | Value |
|---|---|
| Milestone | M6 Release |
| Size | **S** |
| Model | **Haiku 5.5** (escalate to Sonnet 5.5 if the project structure or decisions need reading code to describe) |
| Depends on | LST-24 |
| Plan refs | PLAN §16.2, §2 (all decisions), §4.2, §4.4, §9 (sharing summary), §9.4 (limits), §9.7 (iOS caveat), §11.6, §14.2, §14.4, §15.3, §15.4 |

## Goal
A complete `README.md` that lets someone set up, run, test and deploy Listo, explains how sharing works and its limits, lists every decision, and carries the manual release checklist and the latest Lighthouse scores.

## Spec
Replace the README stub from LST-01, **keeping** every `- LST-NN: …` line already in its "Decisions" section. Plain, short English, sentence case. Sections in this order:

| # | Section | Content (source) |
|---|---|---|
| 1 | Listo | Two or three sentences: offline-first PWA for shopping lists built from a reusable library; no accounts, no backend; data stays on the device (PLAN §1.1). |
| 2 | Setup | Node 24 (`.nvmrc`), `npm ci`, `npm run dev`. |
| 3 | Scripts | Table of every script in `package.json` (the real script names) with what it does. PLAN §4.2 lists nine; `icons` and `setup:e2e` are in `package.json` too and are included. |
| 4 | Project structure | The tree from PLAN §4.4 corrected to the real folders (`ls src`, `ls tests`), one line per folder. |
| 5 | How sharing works | One link per share, data in the URL fragment (`/import#1.<compressed>`, never sent to the server); envelope v1 with `lz-string`; QR up to 1,800 link characters, link up to 30,000, file beyond that; imports capped at 2,000 items; the iOS caveat (links open in Safari, whose storage is separate; "Copy code for the installed app"; the in-app scanner avoids it) (PLAN §9.1–§9.7). |
| 6 | Deployment | Vercel: the owner connects the repository; framework preset Vite, build `npm run build`, output `dist`; `vercel.json` holds rewrites, caching and the security headers (CSP); HTTPS is required for the service worker and the camera (PLAN §14.2–§14.3). |
| 7 | Manual test checklist | Every item of PLAN §15.3 as an unticked Markdown checkbox, word for word. |
| 8 | Lighthouse | The scores and date from `docs/lighthouse.md` (written by LST-24), the thresholds (Accessibility ≥ 95, Performance ≥ 90, Best Practices ≥ 95, mobile, `/` and `/library`) and `npm run lighthouse`. |
| 9 | Known platform limitations | iOS may delete Safari storage after 7 days without use, home-screen apps are exempt; iOS links open in Safari with separate storage; the camera needs HTTPS; feature-detected extras (share sheet, wake lock, clipboard read, install prompt) are missing on some browsers (PLAN §11.6). |
| 10 | Decisions | One line per PLAN §2 row, D1–D16 then P1–P24 (PLAN §2 has 16 owner decisions and 24 planner decisions, not D1–D13 and P1–P20): `- D1 Sources in the share format: <decision in one sentence>.` Then every existing `- LST-NN: …` line, unchanged, in story order. Include the update strategy (P1) as its own line, as PLAN §11.2 asks. |
| 11 | Review | "All AI-generated code in this repository was reviewed by a person before it was merged." |
| 12 | Licences | Listo's own licence status as in `package.json` (`"private": true`, no licence granted), and the icon set: name "Lucide", the licence it actually ships under (read it from the licence file or note added by LST-02, at `src/components/icons.LICENSE.txt`, and copy its name and copyright line exactly), and where the icons live. List any other third-party asset bundled as files (none planned). |

- No personal data, names, emails or real shopping lists in the README. Example names are the invented ones ("Dinner", "Shopping 9 Dec").
- Every command in the README is copied from `package.json` or `CLAUDE.md`; run each one once to confirm it works.
- Links to `PLAN.md` sections use the `PLAN §n.m` form.

### Existing code to build on
- README stub (LST-01), "Decisions" lines appended by each story.
- `docs/lighthouse.md` (LST-24); icon licence file or note (LST-02); `vercel.json` (LST-23); `package.json`.

### Out of scope
- Changing code, config or PLAN.md.
- Running the manual checks (the owner does).

### As built in LST-20 and LST-22 (read before starting)
Manual checks to add to the README checklist (the two LST-22 checks, DevTools installability and "no reload on update", are already word for word in PLAN §15.3, so they are not added again):
- iPhone (real device): Settings → Export backup opens the share sheet. The share call happens after IndexedDB reads, so Safari may refuse it as no longer user-activated and fall back to a download (LST-20 code review). Also check a desktop Safari download saves the full file.

### As built in LST-21 (read before starting)

- README Decisions has an LST-21 line on Zod `jitless: true` (CSP without `'unsafe-eval'`). Keep it, or describe it in the security section if you move it.
- Settings › About shows the version (`__APP_VERSION__`) and the build date (`__BUILD_DATE__`, set in `vite.config.ts` and `vitest.config.ts`).

### As built in LST-27 (read before starting)

Manual checks to add to the README checklist:
- Real phone (Android Chrome and iPhone Safari): Import → Scan with camera reads a Listo QR shown on another screen, the rear camera is used, and the camera light goes off after success, Cancel, and switching apps.
- Desktop or Android Chrome: scanning works with the native `BarcodeDetector` (the E2E journey removes it because headless Chromium's hangs, so only a person checks this path).

## Acceptance criteria
- [ ] The README has the 12 sections in the order above — manual check against this story
- [ ] Every `- LST-NN:` line that was in the stub's Decisions section is still there, unchanged — `git diff` shows additions, plus LST-28 and LST-29 moved into story-number order (the stub had 26, 29, 28, 27)
- [ ] Decisions lists D1–D16 and P1–P24, one line each — count the lines (16 and 24)
- [ ] The manual checklist matches PLAN §15.3 word for word as checkboxes — manual check
- [ ] Every command in Setup and Scripts runs (`npm ci`, `npm run dev` starts, each script in the table exists in `package.json`) — manual check in the report
- [ ] The icon licence name and copyright line match the file shipped in the repository — manual check
- [ ] The review sentence from section 11 is present — manual check
- [ ] No email address, personal name or URL to another site except the Lucide project and Vercel documentation — `grep -nE '@|https?://' README.md` reviewed in the report
- [ ] `npm run lint && npm run typecheck && npm run test` pass

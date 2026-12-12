# Listo: story backlog

This folder splits [`../PLAN.md`](../PLAN.md) into stories that can each be handed to one agent or developer on its own.

**Read before any story:**
1. `CLAUDE.md` (commands, workflow, hard rules)
2. this README (conventions, sizes, models)
3. the `PLAN.md` sections in the story's "Plan refs"

Agents implement stories with the **`feature-development`** skill; UI stories also use **`ui-components`** and **`run-app`**. Stories are written with **`create-stories`** and run in parallel with **`run-stories`**.

If a story and `PLAN.md` disagree, **PLAN.md wins**: fix the story and mention it in the report.

---

## Conventions for every story

- **One story = one branch** `lst-NN-short-name` from `main`, commits `LST-NN: <summary>` per checkpoint. Never push.
- **Stack:** Vue 3 `<script setup lang="ts">`, TypeScript strict + `noUncheckedIndexedAccess`, Dexie, Pinia (transient state only), npm, Node 24 (PLAN §4).
- **Layers:** logic in `src/domain`, `src/db`, `src/sharing` (no Vue); views and components call repositories, never Dexie (PLAN §4.3).
- **Wording** lives in `src/domain/copy.ts` and matches PLAN §13.
- **Test data is invented.** No real personal data.
- **Check command:** `npm run lint && npm run typecheck && npm run test`, plus `npm run test:e2e` for UI/PWA stories.
- **Shared things have one owner** (PLAN §17.1). Don't add UI kit components outside LST-04/05/06; compose and list a follow-up.

## Sizes

| Size | Meaning |
|---|---|
| **S** | One focused module or component, well specified. ≈ ½ day. |
| **M** | Several files or a component plus tests, some decisions inside a clear spec. ≈ 1–2 days. |
| **L** | Cross-cutting or correctness-heavy, many interacting parts. ≈ 3–5 days. Expect checkpoints. |

## Models

Fable is never used.

| Model | Use for |
|---|---|
| **Opus 5.5** | Correctness-critical data logic: merge rules, importer, backup, anything that can lose user data. |
| **Sonnet 5.5** | The default: views, components, repos with clear rules, PWA, E2E. |
| **Haiku 5.5** | Small, mechanical, fully specified tasks with an obvious oracle. |

If a Haiku or Sonnet story turns out harder than expected (repeated failures, design ambiguity), escalate to the next model up instead of looping.

---

## Story index

Story files are written but **not yet reviewed** (left uncommitted for the owner). Keep this table, PLAN §17.2 and the files in step.

| ID | Title | Milestone | Size | Model | Depends on |
|---|---|---|---|---|---|
| [LST-01](LST-01-project-scaffold.md) | Project scaffold | M0 Foundation | M | Sonnet 5.5 | — |
| [LST-02](LST-02-tokens-theme-icons.md) | Design tokens, base CSS, theme and icons | M0 Foundation | M | Sonnet 5.5 | LST-01, LST-07 |
| [LST-03](LST-03-shell-router-navigation.md) | App shell, router and navigation | M0 Foundation | M | Sonnet 5.5 | LST-02, LST-04 |
| [LST-04](LST-04-shared-ui-kit.md) | Shared UI kit | M0 Foundation | M | Sonnet 5.5 | LST-02 |
| [LST-05](LST-05-toasts-and-undo.md) | Toasts and undo | M0 Foundation | M | Sonnet 5.5 | LST-04, LST-07, LST-08, LST-09 |
| [LST-06](LST-06-drag-list-and-stepper.md) | Drag list and quantity stepper | M0 Foundation | M | Sonnet 5.5 | LST-04 |
| [LST-07](LST-07-data-foundation.md) | Data foundation | M1 Data | M | Sonnet 5.5 | LST-01 |
| [LST-08](LST-08-library-repo.md) | Library repository | M1 Data | M | Sonnet 5.5 | LST-07 |
| [LST-09](LST-09-lists-repo-merge.md) | Lists repository, merge and grouping | M1 Data | L | Opus 5.5 | LST-07, LST-08 |
| [LST-10](LST-10-library-screen.md) | Library screen and master-detail frame | M2 Library | M | Sonnet 5.5 | LST-03, LST-04, LST-05, LST-06, LST-08 |
| [LST-11](LST-11-section-screen.md) | Section screen | M2 Library | L | Sonnet 5.5 | LST-10 |
| [LST-12](LST-12-lists-screen.md) | Lists screen | M3 Lists | M | Sonnet 5.5 | LST-03, LST-04, LST-05, LST-06, LST-09 |
| [LST-13](LST-13-list-build-mode.md) | List build mode | M3 Lists | L | Sonnet 5.5 | LST-12 |
| [LST-14](LST-14-library-picker.md) | Library picker | M3 Lists | M | Sonnet 5.5 | LST-11, LST-13 |
| [LST-15](LST-15-shopping-mode.md) | Shopping mode | M3 Lists | M | Sonnet 5.5 | LST-13 |
| [LST-16](LST-16-share-codec.md) | Share codec | M4 Sharing | M | Sonnet 5.5 (escalate to Opus 5.5) | LST-07, LST-08, LST-09 |
| [LST-17](LST-17-importer.md) | Importer | M4 Sharing | L | Opus 5.5 | LST-08, LST-09, LST-16 |
| [LST-18](LST-18-share-sheet.md) | Share sheet and menu wiring | M4 Sharing | M | Sonnet 5.5 | LST-11, LST-13, LST-16 |
| [LST-19](LST-19-import-page.md) | Import page | M4 Sharing | L | Sonnet 5.5 | LST-17, LST-18, LST-22 |
| [LST-20](LST-20-backup-module.md) | Backup module | M5 Backup | M | Opus 5.5 | LST-08, LST-09, LST-17 |
| [LST-21](LST-21-settings-and-banners.md) | Settings screen and banners | M5 Backup | M | Sonnet 5.5 | LST-12, LST-20 |
| [LST-22](LST-22-pwa-offline.md) | PWA, manifest, icons and offline | M6 Release | M | Sonnet 5.5 | LST-03 |
| [LST-23](LST-23-deployment-headers.md) | Deployment headers and CSP guard | M6 Release | S | Sonnet 5.5 | LST-22 |
| [LST-24](LST-24-release-hardening.md) | Release hardening | M6 Release | M | Sonnet 5.5 | LST-14, LST-15, LST-19, LST-21, LST-23, LST-26, LST-27, LST-28, LST-29 |
| [LST-25](LST-25-readme.md) | README and Decisions | M6 Release | S | Haiku 5.5 | LST-24 |
| [LST-26](LST-26-archive.md) | Archive screen and archived list | M3 Lists | M | Sonnet 5.5 | LST-13 |
| [LST-27](LST-27-qr-scanning.md) | QR scanning: camera and image upload | M4 Sharing | M | Sonnet 5.5 | LST-19 |
| [LST-28](LST-28-backup-import-ui.md) | Backup import UI | M5 Backup | M | Sonnet 5.5 | LST-19, LST-20, LST-21 |
| [LST-29](LST-29-one-column-layout.md) | One 720 px column below 1024 px | M6 Release | S | Sonnet 5.5 | LST-03, LST-10, LST-12, LST-21 |

**Totals:** 29 stories: 3 S, 21 M, 5 L. Opus 5.5: 3 (LST-09, LST-17, LST-20); Sonnet 5.5: 25; Haiku 5.5: 1 (LST-25).

## Dependency graph and parallel tracks

The Mermaid graph and the suggested parallel tracks are in PLAN §17.3 and §17.4 (kept in step with this index).

- **Start:** LST-01, then LST-07.
- **Then in parallel:** UI base (LST-02 → LST-04 → LST-03, LST-05, LST-06) and data (LST-08 → LST-09).
- **Then in parallel:** Library UI (LST-10 → LST-11), Lists UI (LST-12 → LST-13 → LST-15, LST-26), Sharing core (LST-16 → LST-17 → LST-20); LST-22 → LST-23 any time after LST-03.
- **Then:** LST-14, LST-18 → LST-19 → LST-27, LST-21 → LST-28. LST-29 any time after LST-21.
- **Finally:** LST-24 → LST-25.

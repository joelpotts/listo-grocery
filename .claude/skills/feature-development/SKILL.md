---
name: feature-development
description: Use when implementing a Listo story from stories/ (e.g. "do LST-08", "implement the share codec story"), or any new feature, fix or change to the Listo Vue/TypeScript PWA (src/domain, src/db, src/sharing, views, components, PWA config). Gives the step-by-step workflow (read, plan, set up, implement, verify, commit, report) and the project's TypeScript, Vue, readability, privacy and testing conventions.
---

# Feature development

How to implement a story (or any change) in Listo so the result is **correct, private, readable and consistent**. Follow every step in order, even for small stories.

Priorities, in order:
1. **Correct:** meets the story's acceptance criteria and `PLAN.md`. Never loses or corrupts user data.
2. **Private and secure:** nothing leaves the device unless the user shares it; imported data is untrusted; the CSP holds (PLAN §9.8, §14).
3. **Readable:** a person understands any function in one read.
4. **Consistent:** looks like the code around it.
5. **Fast enough:** meets PLAN §15.4 (Lighthouse) without hurting 3 (see `reference/conventions.md` → "Readability vs performance").

## Reference files (read before writing code)

| File | Read when |
|---|---|
| `reference/conventions.md` | **Always.** Names, domain words, functions, comments, errors, hot files, performance. |
| `reference/typescript.md` | **Always.** TypeScript rules. |
| `reference/vue.md` | Any `.vue` file, composable, store, router or style change. |
| `reference/testing.md` | **Always.** Where tests go, helpers, what to cover. |
| the **`ui-components`** skill | Any UI work: components, views, styles, and stories with "Design refs". |
| the **`run-app`** skill | Looking at the running app (Step 5). |

ESLint, Prettier and `vue-tsc` enforce part of these conventions (configured in LST-01). Code must pass them, but **passing lint is not enough**: the reference files cover what tools can't check.

---

## Step 1: Understand the task

1. Read the whole story file (`stories/LST-NN-*.md`), including any `### As built in …` notes.
2. Read **every** PLAN.md section in "Plan refs", in full (grep the heading, read to the next heading). Also check PLAN §2 for decisions that touch your area.
3. **Check dependencies exist:** grep for the files, exports and components the story relies on. If one is missing, **stop** and tell the user which story blocks it. Don't build it yourself.
4. Read at least one neighbouring file in each folder you'll touch and copy its patterns.
5. **UI stories:** follow the `ui-components` skill: check the catalogue, list the shared components you'll reuse. If there are "Design refs", read those boards; the story wins over the design.
6. **Look for test helpers and fixtures first** (`tests/unit/helpers/`, `tests/e2e/helpers/`, `tests/fixtures/`). Extend one rather than adding a near-copy.
7. List ambiguities:
   - PLAN answers it → follow PLAN (it wins over the story; fix the story file and say so).
   - Affects behaviour, wording, formats or public API → **ask the user** before coding.
   - Purely internal → pick the simplest option that matches existing code, note it in the report.

## Step 2: Plan

Write a short plan in your reply before editing (S: 3–6 bullets; M/L: a list per file):
- files to create or change, one line each
- new exported functions, types, components and composables, with signatures
- tests mapped to acceptance criteria
- risks (data loss, transactions, CSP, a public API change)

L stories: split into **checkpoints** that each end with passing tests (e.g. "domain types + pure merge tests" → "repo + fake-indexeddb tests" → "view + component tests" → "E2E journey").

## Step 3: Set up

- Branch `lst-NN-short-name` from `main` (stay on it if you're already there).
- `npm ci` if `node_modules` is missing or the lockfile changed.
- Run `npm run lint && npm run typecheck && npm run test` **before** changing anything. If it already fails, say so and don't fix unrelated failures unless asked. (LST-01 is the exception: there's nothing to run yet.)

## Step 4: Implement

Order: **types first** (copy PLAN §5, §6, §9 signatures exactly) → **tests first for exact specs** (merge outcomes, toast texts, envelope round trips, limits; watch them fail) → implementation → remaining tests → TSDoc.

Rules:
- **Stay in scope.** Nice-to-haves go to "Follow-ups".
- **Don't change contracts** other stories rely on: repo functions (PLAN §6), envelope v1 (§9.1), backup v1 (§10.1), Dexie schema (§5.2), shared component props. If you must, list it under "Later stories affected" (grep `stories/` for the old name). Don't edit other stories unless PLAN settles it.
- **Hot files** that every story touches: follow `reference/conventions.md` → "Hot files" exactly, so parallel branches merge cleanly.
- **Dexie schema changes** need a new `db.version(n)` with an upgrade function; never drop or rewrite user data silently. Ask the user before any schema change the story doesn't specify.
- **New dependencies:** only those in PLAN §4.1. Anything else needs the user's approval first. Pin exact versions (`npm install --save-exact`).
- **Privacy:** no `fetch`, no external URLs, no logging of user data, no `v-html`, no inline scripts/styles that break the CSP (PLAN §14.3).
- **Never** weaken, skip or delete a test to make it pass. No `console.log`, no commented-out code, no `TODO` without a story ID.
- **Copy:** every user-facing string goes in `src/domain/copy.ts` and matches PLAN §13.

## Step 5: Verify

```sh
npm run lint && npm run typecheck && npm run test
PORT=<4200 + story number> npm run test:e2e     # UI, routing, PWA or header changes
```
- `npm run format` and `npx eslint --fix` are fine; **review what they changed**.
- **Three strikes:** if the same failure survives three real attempts, stop and report what fails, what you tried and your best guess.
- **UI changes:** look at them with the `run-app` skill: `--viewport 360x640` and `--viewport 1280x820`, `--dark`, `--axe` on every route you touched, `--keys` for keyboard paths, `--offline` if the story touches offline behaviour. Read every screenshot. Say so if you couldn't.
- **Self-review:** go through the checklist at the end of each reference file you read and fix what you find.

## Step 6: Commit

- **One commit per checkpoint** (S: 1–2, M: 2–4, L: 4+). A single commit for an M or L story is a mistake.
- Message `LST-NN: <imperative summary>` (≤ 72 chars), body for anything non-obvious, ending with the `Co-Authored-By:` line the session gives you.
- **Don't push, merge into `main` or open a PR.** Merging is the orchestrator's job after human review.

## Step 7: Report

End with this report (it doubles as the PR description):
```md
## LST-NN: <title>

### What changed
- <file or area>: <one line>

### Acceptance criteria
- [x] <criterion copied from the story> — <test name, E2E journey, or manual check>
- [ ] <criterion not met> — <why>

### Decisions and deviations
- <choices the story left open; deviations and the PLAN section that justified them; story fixes>

### Components (UI stories)
- <reused / extended (what) / created (catalogue entry) / local patterns to promote>

### Later stories affected
- <LST-NN: what it expects vs what now exists> (or "none")

### Follow-ups
- <anything out of scope you noticed>
```
Report honestly. If something wasn't run or doesn't work, say so plainly. All AI-generated code must be reviewed by a person before merging; don't describe your own checks as a review.

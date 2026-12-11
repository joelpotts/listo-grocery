---
name: feature-development
description: Use when implementing a story from stories/ (e.g. "do BP-07", "implement the share code story"), or any new feature or change to the TypeScript engine, CLI or Vue web app in this repo. Gives the step-by-step workflow (read, plan, implement, verify, report) and the project's TypeScript, Vue, readability and testing conventions.
---

# Feature development

How to implement a story (or any feature) in this repo so that the result is **correct, readable and consistent** with the rest of the code. Follow every step in order. Don't skip steps because a story looks small.

This is a personal hobby project, not a production system. The priorities, in order:

1. **Correct:** meets the story's acceptance criteria and PLAN.md.
2. **Readable:** a person can understand any function in one read.
3. **Consistent:** looks like the code around it.
4. **Fast enough:** meets the performance targets in the story or PLAN §3.10, without sacrificing (2) unless the cost is drastic (see `reference/conventions.md` → "Readability vs performance").

## Reference files (read before writing code)

| File | Read when |
|---|---|
| `reference/conventions.md` | **Always.** Naming, functions, comments, errors, readability vs performance. |
| `reference/typescript.md` | **Always.** TypeScript rules and patterns. |
| `reference/vue.md` | Any change under `apps/web/`. |
| the **`ui-components`** skill | Any UI work under `apps/web/` (components, pages, styles), and every story with a "Design refs" row. |
| `reference/testing.md` | **Always.** Where tests go, how to write them, what to cover. |

The lint rules in `eslint.config.js` enforce part of these conventions. Code must pass lint, but **passing lint is not enough**: the reference files cover what lint can't check.

---

## Step 1: Understand the task

1. Open the story file (`stories/BP-NN-*.md`). Read all of it.
2. Read **every PLAN.md section** listed in the story's "Plan refs". Use `Grep` for the heading and read the whole section, not just the first lines.
3. Check the story's **dependencies** are done: the files, exports or scripts the story relies on must exist. Grep for them. If one is missing, **stop** and tell the user which story is blocking. Don't build the missing piece yourself.
4. Read the existing code you'll touch or sit next to: at least one neighbouring file in the same folder, so that you copy its patterns (imports, naming, test layout).
5. **UI stories:**
   - If the story has a "Design refs" row, read those boards of the design, following the steps in the `ui-components` skill, along with the sections of `docs/ui-redesign-brief.md` it names.
   - The story wins over the design where they differ.
   - List the shared components you'll reuse, and any the story says to add. Don't plan one-off markup.
6. **Look for test code you can reuse** before writing your own: list `test/helpers/` and `test/fixtures/` in the package (and `apps/web/e2e/` for web stories). Extend an existing helper rather than creating a second one with a similar name. Two parallel stories once each created `test/helpers/randomBoard.ts` with different APIs, and the merge had to combine them by hand.
7. List anything ambiguous:
   - If PLAN.md answers it, follow PLAN.md (PLAN.md wins over the story; fix the story file and mention it).
   - If it's one of the open questions in PLAN §11, use the stated default and add `// OPEN-QUESTION Qn: <one line>` at the spot.
   - If neither answers it and the choice affects behaviour, formats or public API, **ask the user** before coding. If it's a purely internal choice, pick the simplest option that matches existing code and note it in your report.

## Step 2: Plan

Before editing, write a short plan in your reply (S stories: 3–6 bullets; M/L: a list per file):
- the files to create or change, with one line each on why
- the new exported functions, types and components, with signatures
- the tests you'll add, mapped to the acceptance criteria
- any risk (performance, determinism, a public API change)

For **L** stories, also split the work into checkpoints that each end with passing tests (e.g. "window routine + unit tests" → "T3/T4 registered + example log test" → "fixtures" → "soundness property test").

## Step 3: Set up

- Work on a branch named `bp-NN-short-name` (e.g. `bp-07-share-code`), created from the default branch. If you're already on the story's branch, stay on it.
- `pnpm i` if dependencies changed or `node_modules` is missing.
- Run `pnpm lint && pnpm typecheck && pnpm test` once **before** changing anything, so you know the starting state. If it's already failing, tell the user and don't fix unrelated failures unless asked.

## Step 4: Implement

Work in small steps, and run the relevant tests after each step.

1. **Types first.** Write the interfaces and type aliases from the story or PLAN.md exactly as specified (names, field order, comments).
2. **Tests next for exact specs.** When the story gives exact expected values (test vectors, example logs, golden strings, error codes), write those tests first and watch them fail.
3. **Implementation.** Follow the reference conventions. Keep functions small and named after what they do. Pure logic goes in `.ts` modules; Vue components only wire state to the template.
4. **Remaining tests.** Unit tests for every branch the acceptance criteria mention, plus property tests where the story asks for them.
5. **Docs.** TSDoc on every exported function, type and constant. Update READMEs or PLAN.md only if the story says so, or if you changed something they describe.

Rules while implementing:
- **Stay in scope.** Implement what the story asks. Note nice-to-haves as follow-ups in your report instead of building them.
- **Don't change public APIs, formats or exported names** that other stories rely on, unless the story says so.
- **Exports from `packages/engine/src/index.ts`:**
  - Export something only if a consumer (CLI or web) or a later story needs it. Internal helpers stay internal; tests import them by relative path.
  - The file is grouped by source module, in alphabetical order of the module path. Add your line **inside its module's group** (or as a new group in the right place). Never reorder, reformat or regroup other lines: several stories run in parallel and every one of them touches this file.
  - Value exports and `export type` lines for the same module sit next to each other, value line first.
- **When what you build differs from what later stories expect** (a renamed function, a different field, an interface shaped differently), list those stories in your report under "Later stories affected". Grep `stories/` for the old name to find them. Don't edit other stories' files unless PLAN.md settles the difference.
- **New dependencies:**
  - never in `packages/engine`
  - avoid them in `packages/cli`
  - in `apps/web`, only if the story names them, or with a one-line justification in your report
  - pin exact versions
- **Generation output:** if your change could alter what `generate(seed, params)` returns, use the **`generator-version-bump`** skill before finishing.
- **Never** hand-edit golden files. Never weaken, skip or delete a test to make it pass.
- No `console.log` left behind, no commented-out code, no `TODO` without a story id or `OPEN-QUESTION`.

## Step 5: Verify

Run these and make them all pass:
```sh
pnpm lint          # ESLint + prettier --check
pnpm typecheck
pnpm test
pnpm --filter @game/web e2e     # only if you touched apps/web; in a worktree, set E2E_PORT=<unused port>
```
- `pnpm format` (Prettier write) and `pnpm lint --fix` fix most style problems. **Review what `--fix` changed**; don't commit fixes you haven't read.
- If a test fails three times in a row after real attempts to fix it, **stop and report**: what fails, what you tried and your best guess. Don't loop, and don't rewrite the test to match broken code.
- For web changes, also check them in a real browser with the **`run-app`** skill (dev server, the example puzzle at `#/p/AQUFEBEAGACANCFCNDIt`, screenshots). Passing E2E tests is not the same as having looked at the page. Say so if you couldn't.
  - For UI stories, use `--axe` on every route you touched, `--grayscale` for anything with states, and `--viewport 360x640` plus `--viewport 1280x820`.
  - For stories with "Design refs", screenshot at each board's frame size and compare side by side with the board. List the differences you kept on purpose in the report under "Decisions and deviations".
- For anything with a performance target, run the opt-in bench (`BENCH=1 pnpm test -- <file>`) and record the numbers.

Then do the self-review: go through the checklist at the end of each reference file you read, and fix what you find.

## Step 6: Commit

- **Commit once per checkpoint**, not once at the end. A checkpoint is a piece of work that passes its tests (for example "types + unit tests", "registry wiring", "fixtures", "E2E"). S stories usually need 1–2 commits, M stories 2–4, L stories 4 or more. A single commit for an M or L story is a mistake.
- Messages look like `BP-07: encode share code`: imperative mood, under 72 characters, with a body for anything non-obvious.
- End every commit message with the `Co-Authored-By:` line the session gives you for your model.
- **Don't push or open a pull request unless the user asked you to.**

## Step 7: Report

End with a report in this shape (it doubles as the PR description):
```md
## BP-NN: <title>

### What changed
- <file or area>: <one line>

### Acceptance criteria
- [x] <criterion copied from the story>, with a note on how it's verified (test name, or a manual check)
- [ ] <criterion not met>, and why

### Decisions and deviations
- <choices the story left open, deviations from the story (and the PLAN.md section that justified them), OPEN-QUESTION markers added>

### Later stories affected
- <story id>: <what it expects vs what now exists> (or "none")

### Performance (if the story has targets)
- <measured numbers vs targets>

### Follow-ups
- <anything out of scope you noticed>
```
Report honestly. If something wasn't run or doesn't work, say so plainly.

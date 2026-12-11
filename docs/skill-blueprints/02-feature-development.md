# Blueprint: the `feature-development` skill

You are creating a project skill named **`feature-development`**. When it's done, any agent implementing a story (or any feature or change) in this project follows the same workflow and the same conventions, and the result is correct, readable and consistent with the code around it.

Read `README.md` in this folder first ("The shared contract", "Lessons behind the rules"). The source project's version is in `examples/feature-development/`: one `SKILL.md` with the workflow, plus reference files for general conventions, TypeScript, Vue and testing. Match that level of detail. **Don't** copy its content: every convention you write must come from this project.

---

## Part A: Learn the project

The conventions in this skill must describe **what the project actually does**. Find them, don't invent them.

1. **Instructions that exist:** `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, README files, the design document, the story index. Note every rule they already state, so the skill repeats none of it in different words and contradicts none of it.
2. **Stack:** languages, frameworks, package manager, monorepo layout and the dependency direction between packages (what may import what).
3. **Commands:** install, lint, format, auto-fix, typecheck, unit tests, a single test file, E2E, build, benchmarks. Run each once so you know it works and how long it takes. Record the combined "all checks" command.
4. **What tools enforce:** read the lint, formatter and compiler configs. List the rules they enforce, so the reference files can say "(lint enforces this)" and spend their words on what tools **can't** check.
5. **Conventions in the code:** read 3–5 representative files in each area (core logic, API, UI, tests). Note naming (files, functions, types, constants), file size, function size, error handling (exceptions, result types, error codes), comments and doc comments, import order, exports (named or default), state management, folder layout, how tests are named and organised, fixtures and test helpers.
6. **Architecture rules:** layers and boundaries (e.g. "core has no I/O", "UI never holds business logic", "only the worker calls heavy functions"), determinism or versioning constraints, security rules (secrets, personal data, auth), accessibility targets, performance targets.
7. **Git:** branch naming, commit message format, attribution lines, whether agents may push or open PRs.

Where the code is **inconsistent** (two error styles, two test layouts), don't pick one silently. Ask the user which one is the standard, with `AskUserQuestion`: give the options with a file path that shows each one, and put the one most of the code uses first, marked "(Recommended)". Ask everything you need in as few calls as possible (up to 4 questions per call).

## Part B: What to write

```
.claude/skills/feature-development/
  SKILL.md                 the workflow (Part C) and the list of reference files
  reference/
    conventions.md         always: naming, functions, comments, constants, errors, readability vs performance, consistency
    <language>.md          always: one per main language (typescript.md, python.md, kotlin.md…)
    <framework>.md         one per framework with its own patterns (vue.md, react.md, django.md, spring.md…)
    testing.md             always: where tests go, how to write them, what to cover, determinism, how to run them
```
Every reference file ends with a **self-review checklist** of 5–10 checkboxes. Step 5 of the workflow runs through them.

Write in plain, direct language. Every rule should be checkable. Show a short ✅/❌ example where a rule is easy to get wrong. Keep `SKILL.md` under about 150 lines and each reference file under about 200.

### Frontmatter

```yaml
---
name: feature-development
description: Use when implementing a story from <stories folder> (e.g. "do <ID>", "implement the <feature> story"), or any new feature or change to <the project's main parts>. Gives the step-by-step workflow (read, plan, implement, verify, report) and the project's <languages/frameworks>, readability and testing conventions.
---
```

### SKILL.md: opening
- One paragraph on what the skill is for.
- **Priorities, in order.** The source project used: 1. correct (meets the acceptance criteria and the design document) 2. readable (a person understands any function in one read) 3. consistent (looks like the code around it) 4. fast enough (meets stated targets). Ask the user if this project ranks them differently (for example, a production service may put security first).
- A table of the reference files and **when to read each one**, including the other skills (`ui-components` for UI work, `run-app` for checking in a running app).
- One line: "Code must pass lint, but passing lint is not enough: the reference files cover what lint can't check."

---

## Part C: The workflow (`SKILL.md`)

Keep these seven steps. Rewrite the details for the project.

### Step 1: Understand the task
1. Read the whole story file.
2. Read **every** design-document section in its refs, in full (grep for the heading, then read to the next heading).
3. Check the dependencies exist (grep for the files, exports or endpoints the story relies on). If one is missing, **stop** and say which story blocks it. Don't build the missing part.
4. Read at least one neighbouring file in each folder you'll touch, and copy its patterns.
5. UI stories: read the design refs following the `ui-components` skill. The story wins where they differ. List the shared components you'll reuse.
6. **Look for test helpers and fixtures you can reuse** before writing new ones. Extend an existing helper rather than adding a near-copy. (Lesson: two parallel agents each created the same helper file with different APIs.)
7. List ambiguities:
   - answered by the design document → follow it (it wins over the story; fix the story and say so)
   - a known open question with a stated default → use the default and leave the project's open-question marker
   - affects behaviour, formats or public API → **ask the user** before coding
   - purely internal → pick the simplest option that matches the existing code, and note it in the report

### Step 2: Plan
A short written plan before editing: the files to create or change (one line each), new exported functions/types/components with signatures, tests mapped to acceptance criteria, risks. S stories: 3–6 bullets. M/L: a list per file. L stories also get **checkpoints** that each end with passing tests.

### Step 3: Set up
- Branch naming from the shared contract, created from the default branch. Stay on it if you're already on it.
- Install dependencies if needed.
- Run the full checks **before** changing anything, to know the starting state. If they already fail, say so and don't fix unrelated failures unless asked.

### Step 4: Implement
Order: **types/interfaces first** → **tests first for exact specs** (test vectors, golden output, error codes: write them and watch them fail) → implementation → remaining tests → doc comments.

Rules while implementing (adapt each one; keep all that apply):
- **Stay in scope.** Nice-to-haves go into the report as follow-ups.
- **Don't change public APIs, formats or exported names** that other stories rely on, unless the story says so.
- **Files that every story touches** (barrel/index exports, route tables, DI registrations, migration lists, changelogs): describe exactly how to add a line so parallel branches merge cleanly. For example: "add your line inside its module's group, alphabetical by path; never reorder other lines".
- **When what you build differs from what later stories expect** (a renamed function, a different shape), grep the stories folder for the old name and list those stories under "Later stories affected". Don't edit other stories unless the design document settles it.
- **New dependencies:** where they're forbidden, where they need a justification, and that versions are pinned.
- **Project-specific guards:** any change that needs a special procedure (for example the source project's generator version bump when output changes, a DB migration, an API version bump) points to the skill or doc that covers it.
- **Never** hand-edit generated or golden files. **Never** weaken, skip or delete a test to make it pass.
- No debug output left behind, no commented-out code, no TODO without a story ID.

### Step 5: Verify
- Run the full check command, plus E2E if the story touched the app. In a worktree, use a unique port so parallel runs don't reuse each other's servers.
- Formatter and lint auto-fix are allowed, but **review what they changed**.
- **Three strikes:** if the same failure survives three real attempts, stop and report what fails, what you tried and your best guess. Don't loop, and don't change the test to match broken code.
- UI changes: look at them in the running app with the `run-app` skill (the viewports, checks and design comparison it lists). Say so if you couldn't.
- Performance targets: run the benchmark and record the numbers.
- Self-review: go through the checklist at the end of each reference file you read, and fix what you find.

### Step 6: Commit
- **One commit per checkpoint**, not one at the end. A checkpoint passes its tests. S: 1–2 commits, M: 2–4, L: 4 or more.
- The project's message format and attribution trailer.
- **Don't push or open a PR unless the user asked** (or whatever the project's rule is).

### Step 7: Report
This exact shape. It doubles as the PR description:
```md
## <ID>: <title>

### What changed
- <file or area>: <one line>

### Acceptance criteria
- [x] <criterion copied from the story>, with how it's verified (test name, or a manual check)
- [ ] <criterion not met>, and why

### Decisions and deviations
- <choices the story left open, deviations and the design-doc section that justified them, open-question markers added>

### Later stories affected
- <story id>: <what it expects vs what now exists> (or "none")

### Performance (if the story has targets)
- <measured numbers vs targets>

### Follow-ups
- <anything out of scope you noticed>
```
Finish with: "Report honestly. If something wasn't run or doesn't work, say so plainly."

---

## Part D: What the reference files must cover

Use the source project's files as a model for structure. Fill them with **this** project's rules, found in Part A.

### `conventions.md` (all code)
- **Names:** casing for each kind of identifier and file; use the **domain vocabulary** (list the project's terms and the synonyms not to use); booleans read as questions; functions start with a verb; units in names (`timeoutMs`); when short names are allowed; no abbreviations except a short allowed list.
- **Functions:** one job; a size guideline (the source used about 30 lines); a parameter limit (then an options object); early returns over nesting; pure by default; no boolean mode parameters.
- **Comments:** doc comments on everything exported; inline comments only for *why*, spec references, open-question markers and performance trade-offs; no commented-out code.
- **Constants:** no magic numbers or strings; where constants live.
- **Errors:** how untrusted input fails (result type? exceptions? HTTP problem details?); error-code format; how programmer errors fail; never swallow errors.
- **Readability vs performance:** default to readable. Optimise only on a named **hot path** (list the project's hot paths) **and** when the readable version measurably misses a target (or is about 2× slower). Isolate the fast code in one named function with a comment giving the measurement, and keep a test that pins its behaviour. List what's not worth optimising in this project.
- **Consistency:** copy the patterns in the folder; import order; export style; formatting belongs to the formatter.
- Checklist.

### `<language>.md`
Control flow and braces, the type-system rules (no `any`/`Object`/`dynamic`, how to handle nulls, enums vs literal unions), immutability, collections and indexing, async, module and file organisation (one concept per file, barrel files or not), classes vs functions, and a short "what good looks like" example written in **this** project's style. Checklist.

### `<framework>.md`
Component or module layout and its block order, props/inputs and events/outputs, templates or JSX rules, when to split, where non-render logic goes (hooks, composables, services), state management rules (stores hold state, logic lives in <layer>), styling rules (tokens, no inline colours), accessibility rules, data access rules (e.g. only through the repository layer, never raw storage). Point to `ui-components` for the component catalogue. Checklist.

### `testing.md`
- Tools, and a **table of where tests go** for each kind of code, with naming.
- How to write a test: `describe` by the unit's name, `it` as a behaviour sentence, arrange/act/assert, table-driven tests for many inputs, assert on meaningful values (codes, exact outputs), snapshots only for specified text formats and always reviewed.
- **Shared fixtures and helpers:** list them by path and API. "Check before writing one; extend rather than copy."
- **Determinism:** fixed seeds, fake timers and clocks, no real network, how time zones are handled.
- **What to cover:** every acceptance criterion maps to a named test or a documented manual check; every error code; **every limit at, just below and just above** (lesson: an off-by-one at the last allowed step); the project's required property, contract or soundness tests; UI component tests (props, events, accessible names); E2E only for user journeys, with role/label locators, never CSS classes.
- Opt-in slow tests (benchmarks, big property runs) and how to run them.
- Project recipes (env vars in tests, JSON imports, running scripts from source).
- **Never:** change an expected value to match a broken implementation without proof; commit `.only` or skipped tests; depend on test order.
- Checklist.

---

## Part E: Wire it in

- Add to `CLAUDE.md`: "Use the `feature-development` skill for every story or feature. Its `reference/` files hold the coding conventions." Also add the commands table and the shared-contract values, if they aren't there already.
- If the project's lint can cheaply enforce a convention you wrote down (braces, max parameters, no `any`), suggest that to the user as a follow-up. Don't change lint config unasked.

## Validate

1. Pick a small real change (or an S story) with the user's approval, and have a fresh agent do it with only the skill. Check: did it read neighbouring files, plan, run checks first, commit per checkpoint, and produce the report in the right shape?
2. Compare its code against the reference checklists. Every gap is either a missing rule (add it) or a rule nobody can follow (fix or drop it).
3. Show the user the skill files and list the conventions you found but weren't sure about.

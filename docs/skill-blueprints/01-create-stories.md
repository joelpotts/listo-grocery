# Blueprint: the `create-stories` skill

You are creating a project skill named **`create-stories`** for the project you're working in. When it's done, an agent using it can turn a feature request (a sentence, a ticket, a section of a design document, a list of ideas) into story files. Each story can go to one implementing agent **on its own**, and that agent needs nothing else and has nothing left to ask.

Read `README.md` in this folder first, especially "The shared contract". Then work through the steps below. The examples in `examples/stories/` show the target format: a small story (`BP-08`), a UI story with design refs and "as built" notes (`BP-47`), a large cross-cutting story (`BP-40`), and the backlog index (`README.md`).

---

## Part A: Learn the project (before writing anything)

Find out these things, using the repo first and asking the user only for what the repo doesn't answer:

1. **Where the work is described.** A design or plan document (`PLAN.md`, `docs/`, an ADR folder)? An issue tracker (Jira, Linear, GitHub Issues) through a connector? Does a `stories/` folder exist already? If stories exist, **their format is the format**. Fit the skill to them and leave out any of the changes below that would break them, unless the user asks for them.
2. **The stack and layout**, enough to write the story conventions (packages, apps, languages, test tools). Read `CLAUDE.md` / `AGENTS.md` / the README.
3. **The check command** every story must pass, and whether there are E2E tests.
4. **Design sources** for UI work: Figma, a claude.ai design artifact, screenshots in the repo, or none.
5. **The shared-contract values** from the README table. If no earlier skill has settled them, settle them now and write them into `CLAUDE.md`.

Then ask the user, in **one** `AskUserQuestion` call, anything from this list that the repo didn't answer. Give options, and put your recommendation first, marked "(Recommended)":
- Where stories live: files in the repo (recommended for agent work), the issue tracker, or both (the file is the spec and the ticket links to it).
- The story ID prefix (offer one built from the project name, for example `ACME-NN`).
- Which models stories may use, and whether any are excluded.
- Whether the skill may commit the story files, or should leave them uncommitted for review.

## Part B: What to write

```
.claude/skills/create-stories/
  SKILL.md
  reference/
    story-template.md     the exact file template, with a comment on every section
    sizing-and-models.md  the S/M/L rubric and the model rubric, with examples from this project
    question-checklist.md the categories of open questions to hunt for (Part C, step 3)
```
If the project has no story index yet, also create `<stories folder>/README.md` (see "The index" below).

### SKILL.md frontmatter

```yaml
---
name: create-stories
description: Use when asked to write, add, plan or split work into stories (e.g. "write a story for X", "break this feature into stories", "add a story for the login page", "turn PLAN §4 into stories"), or to update a story before it's built. Gathers context, finds every open question and asks the user with options to choose from, then writes self-contained story files with a size, a model, dependencies and testable acceptance criteria, and updates the story index.
---
```
Replace the examples with ones that fit the project.

### SKILL.md body: the workflow (Part C), the rules (Part D) and the final report (Part E)

Write it as numbered steps in plain, direct language. Point to the `reference/` files for detail. Keep `SKILL.md` under about 200 lines.

---

## Part C: The workflow the skill must describe

### Step 1: Gather context
- Read the story index (conventions, sizes, models, existing stories, dependency graph).
- Read the design/plan sections the request touches, **in full**.
- Read the code the work will touch or sit next to. Stories must name **real** identifiers, files and types as they exist now, not guesses. Grep for them.
- Read the stories this one depends on, and their "As built" notes. Those describe what was really built, which may differ from what the story first said.
- If the request mentions a design (Figma frame, design artifact), read the relevant frames.

### Step 2: Draft the breakdown
Decide how many stories the request needs. Rules:
- **One story = one branch = one PR**, and it can be checked on its own (its tests prove it works).
- **The largest size is L.** Anything bigger is split. Split along checkpoints that each end with passing tests, or along layers (core logic → interface → UI), or by putting the shared parts in their own story.
- **Shared things have one owner.** If several stories need a new shared component, helper, token set or config change, make it a separate story that the others depend on. Otherwise parallel agents each build their own version.
- **Avoid overlap between parallel stories.** Two stories that change the same module or the same component run one after the other (record that as a dependency), not side by side.
- Give each story its dependencies. Prefer short chains and wide parallel tracks.

Show the user the draft breakdown (titles, one-line goals, sizes, dependencies) **before** asking detailed questions. If they want a different split, it changes the questions.

### Step 3: Hunt for open questions
Go through the story as the implementing agent would, and list every point where it would have to **guess**. `reference/question-checklist.md` must hold this list of categories, adapted to the project:

| Category | Typical questions |
|---|---|
| Behaviour | What happens on success? On each kind of failure? What does the user see, in what order? |
| Scope | What's in, and what's explicitly out? Is anything "nice to have" that should be a follow-up instead? |
| Edge cases and limits | Empty, one item, maximum, just over maximum. Concurrent use. Offline. Slow network. |
| States (UI) | Loading, empty, error, partial, disabled, first visit, returning user. |
| Wording | Exact labels, messages, error texts, and who owns the wording (theme, i18n file). |
| Data and formats | Field names and types, versioning, migration of existing data, what's stored and where. |
| Public API | Function signatures, endpoints, events, error codes that other code will rely on. |
| Accessibility | Keyboard flow, screen-reader names, focus after actions, motion. |
| Performance | Targets with numbers, and on what input. |
| Security and privacy | Auth, permissions, personal data, secrets, logging. |
| Testing | What proves it works: exact expected values, fixtures, which E2E journeys. |
| Dependencies | Which existing code it builds on; new libraries allowed or not. |
| Rollout | Feature flags, migration, backwards compatibility, docs and changelog. |

Sort each point:
1. **Answered by the design document** → follow it, and cite the section in "Plan refs".
2. **Answered by the existing code or conventions** → follow it, and name the code in the story.
3. **Purely internal, with an obvious choice** that matches existing code → decide it, and write the decision into the story so the implementer doesn't revisit it.
4. **Everything else**, meaning anything that affects behaviour, wording, formats, public API, scope or cost → **ask the user**.

### Step 4: Ask the user, with options
Use the `AskUserQuestion` tool (or the harness's equivalent for multiple-choice questions). The skill must spell out these rules:
- **Up to 4 questions per call, 2–4 options each.** The tool adds an "Other" free-text choice on its own. Don't add an "Other" option yourself.
- **Recommend.** Put your recommended option first and add " (Recommended)" to its label. The description says what the option means and what it costs or trades off.
- **Each question stands alone.** The user may see only the question dialog, so name the story and the thing being asked about in the question itself. Don't rely on text you wrote earlier.
- **Real options, not filler.** Each option is something you'd be willing to build. If there's only one sensible answer, don't ask: decide it (category 3).
- **Use previews** for choices the user has to see to compare: an ASCII layout mockup, a code signature, a sample file format, an error message. Previews work only on single-select questions.
- **Multi-select** when choices aren't exclusive (e.g. "Which states does the empty screen need?").
- **Short labels** (1–5 words) and a short `header` chip (≤ 12 characters).
- **Ask in rounds.** Send the most fundamental questions first (scope, behaviour). Answers often create new questions or remove others. Keep asking until **no open question is left**. Ask in batches of up to four, and don't ask the same thing twice.
- **Vague "Other" answers** get a follow-up question, never a guess.
- **"You decide"** is an answer: pick your recommendation and record it as a decision ("Decided by <agent>, user delegated").
- **Don't ask** what the repo or the design document already answers. Asking makes the user do work the agent should do.

Example call (adapt the content, keep the shape):
```json
{
  "questions": [
    {
      "question": "Login story: what should happen after 5 failed password attempts?",
      "header": "Lockout",
      "multiSelect": false,
      "options": [
        { "label": "15-min lockout (Recommended)", "description": "Account locked for 15 minutes; generic error message; no email. Simple, standard." },
        { "label": "Captcha after 5", "description": "No lockout; a captcha is required. Needs a captcha provider (new dependency)." },
        { "label": "No limit", "description": "Rely on rate limiting at the gateway. Least work, weakest protection." }
      ]
    }
  ]
}
```

### Step 5: Record the decisions where they belong
- **Product decisions** (behaviour, wording, formats, rules) go into the design document, if the project has one, with the date: it's the source of truth, and the next story must find them there. The story cites the section.
- **Story-only decisions** (how this story does something) go into the story's Spec.
- If an answer changes an existing story (scope moves, a name changes), update that story too, and say so in the report.
- The finished story contains **no** "TBD", "?", "maybe", "or", "e.g." (where an exact value is needed), "to be decided" or "ask the user". If something truly can't be decided yet and the user agrees to defer it, it becomes an explicit default plus a recorded open question in the design document (if the project keeps a list), never a gap in the story.

### Step 6: Write the story file
Use `reference/story-template.md`. The template must contain, in this order:

```markdown
# <ID> · <Title>

| Field | Value |
|---|---|
| Milestone | <milestone or epic> |
| Size | **S / M / L** |
| Model | **<model>** (<one-line reason if not the default; when to escalate>) |
| Depends on | <story IDs, or —> |
| Plan refs | <design document sections, or —> |
| Design refs | <frames/boards and their source, UI stories only> |

## Goal
<1–3 sentences: what exists after this story that didn't before, and why it matters.>

## Background            (only when needed: history, a changed decision, why now)

## Spec
<Exact and complete. Signatures and types in code blocks. Tables for outcomes, states, wording.
Real file paths and identifiers. Exact expected values (test vectors, golden output, error codes).
Name the decisions from Step 4/5 here as facts, not as options.>

### Existing code to build on
<Files, functions, components and helpers from earlier stories, by their real names.>

### Out of scope
<What not to build, and what not to touch (areas owned by other stories). Follow-ups go here.>

## Acceptance criteria
- [ ] <Testable statement, with how it's checked: unit test, E2E journey, manual check, measured number.>
- [ ] <The project's check command passes (written out).>
```

Rules for the content:
- **Self-contained.** An agent with only this file, the files it references and the repo can build it without asking anything. Write it for an agent that has never seen the conversation.
- **Exact over vague.** "Shows an error" → "shows 'That code doesn't look right' under the field, and focus stays in the field". "Fast" → "p95 under 50 ms on a 12×12 board".
- **Acceptance criteria are checks, not wishes.** Each one maps to a test or a named manual check. Include the boundary cases (at, below and above each limit).
- **Don't duplicate the design document.** Reference sections, and copy a spec only when the implementer needs it inline. Where a story repeats the plan, the two must agree.
- **"As built" sections** are added later by the orchestrator (`run-stories`) when a dependency lands differently than planned. A new story that depends on built work should include an `### As built in <ID> (read before starting)` note when it relies on details that the earlier story's file doesn't show.

### Step 7: Size and model
`reference/sizing-and-models.md` holds both rubrics. Start from these and adapt the times to the team:

| Size | Meaning |
|---|---|
| **S** | One focused module or component, well specified, little ambiguity. About half a day of human work, or one short agent session. |
| **M** | Several files, or a component plus its tests, with some design decisions inside a clear spec. About 1–2 days. |
| **L** | Algorithmic or cross-cutting work with real uncertainty (tuning, correctness proofs, many interacting parts). About 3–5 days. Expect iteration. |
| (bigger) | Split it. |

| Model tier | Use for |
|---|---|
| **Top** (e.g. Opus) | New algorithms, correctness-critical reasoning, work where the answer must be found by experiment and judgment, risky refactors. |
| **Mid** (e.g. Sonnet), the default | Normal feature work: a clear spec, several files, UI and state, API endpoints, CLI commands, test harnesses. |
| **Small** (e.g. Haiku) | Small, mechanical, fully specified tasks with an obvious test oracle (a pure function with exact expected output, a rename, a config change). |

- Use the **current** model names in the story (check what the harness offers). Leave out models the user excluded.
- Size and model are separate. A large but routine story is L + mid tier. A small but subtle one is S + top tier.
- When it's a close call, write the escalation rule into the Model field: "(escalate to <top> if <specific thing> gets messy)".
- Add examples from **this** project to the rubric once a few stories exist, so the next estimate has something to compare against.

### Step 8: Update the index
In the story index:
- Add a row to the story table (ID, title as a link, milestone, size, model, depends on).
- Update the totals (count per size and per model).
- Update the dependency graph (Mermaid `flowchart TD`) and the suggested order or parallel tracks.
- If the new story changes the dependencies of existing ones, update those rows too.

### Step 9: Cold-read check
Before reporting, read each story as if you were the implementer, and list any question you'd still have. For M and L stories, if the harness has subagents, start one fresh agent, give it **only** the story path and the repo, and ask: "List every question you would need answered before implementing this story. Don't implement anything." Any question it returns either gets answered from the repo (fix the story) or goes back to the user (Step 4). Repeat until the list is empty.

---

## Part D: Rules the skill must state

- The skill writes stories. It **never** implements them.
- Don't invent requirements. Anything not in the request, the design document or the user's answers is either a question or a follow-up.
- The design document wins over a story. If you find a conflict, fix the story, or ask whether the document is wrong.
- Keep the user's wording for product names and domain terms. Use the project's domain vocabulary consistently.
- Follow the project's rules on secrets and personal data: stories never contain real credentials or real personal data. Test data is synthetic.
- Commit the story files only if the project or the user allows it (Part A).

## Part E: The final report the skill must produce

```md
<One line: N stories written/updated, and where.>

| ID | Title | Size | Model | Depends on |
|---|---|---|---|---|

**Decisions made:** <each question asked, the answer, and where it's recorded (design doc section or story)>
**Decided without asking:** <internal choices and why they were obvious>
**Other stories changed:** <IDs and what changed>
**Ready to start:** <stories whose dependencies are all done; which can run in parallel>
```

---

## Validate

1. Run the new skill on a small real request from the user (or one they approve). Check that it asks questions with options, that it doesn't ask what the repo already answers, and that the story it writes passes the cold-read check.
2. Hand the story to a fresh agent with the `feature-development` skill (once it exists). If that agent stops to ask anything, the story was missing it: fix the skill so it would have asked.
3. Show the user the skill files and the test story, and list anything you adapted or left out.

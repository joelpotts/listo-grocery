---
name: create-stories
description: Use when asked to write, add, plan or split Listo work into stories (e.g. "write the stories for PLAN §17", "turn LST-13 into stories", "add a story for the backup reminder", "split the import page story", "update LST-19 before it's built"). Gathers context from PLAN.md and the code, finds every open question and asks the user with options to choose from, then writes self-contained story files in stories/ with a size, a model, dependencies and testable acceptance criteria, and updates stories/README.md.
---

# Create stories

Turn a request (a PLAN.md section, a sentence, a list of ideas) into story files under `stories/`. Each story goes to **one** implementing agent on its own: with only the story, the files it cites and the repo, that agent can build it without asking anything.

The shared contract (IDs, branches, models, check command) is in `CLAUDE.md`. `PLAN.md` is the source of truth; §17 already proposes the backlog (LST-01 to LST-25), with sizes, models, dependencies and plan refs.

| File | Read when |
|---|---|
| `reference/story-template.md` | Always, before writing a story. The exact file layout. |
| `reference/sizing-and-models.md` | Choosing Size and Model. |
| `reference/question-checklist.md` | Step 3, hunting for open questions. |

This skill **writes stories. It never implements them.**

## Step 1: Gather context

1. Read `stories/README.md` (conventions, existing stories, dependency graph).
2. Read every `PLAN.md` section the request touches, **in full** (grep the heading, read to the next heading of the same level). Always also read PLAN §2 (decisions), §4 (conventions) and §17 (proposed breakdown and ownership rules).
3. Read the code the work will touch or sit next to. Stories name **real** files, functions and types as they exist now. Grep for them. Before LST-01 lands there's no code: use the paths and signatures in PLAN §4.4, §6 and §9 and say "planned (LST-NN)".
4. Read the stories this one depends on, including their `### As built in …` notes: they describe what was really built.
5. If the story is UI work, read its boards in the "Listo design" artifact (`ui-components` → `reference/reading-the-design.md` lists the boards per story) and PLAN §8.6–§8.7. Name the boards **and frames** in "Design refs" (e.g. "11 List build: Grouped view, Edit sheet, Grouped 360 × 640"), and write into the Spec any annotation the implementer needs, applying PLAN §8.7 where PLAN overrules the design.

## Step 2: Draft the breakdown

- **One story = one branch (`lst-NN-short-name`) = one review**, provable by its own tests.
- **L is the largest size.** Split anything bigger: along checkpoints that end with passing tests, along layers (`src/domain` → `src/db` → views), or by moving shared parts into their own story.
- **Shared things have one owner** (PLAN §17.1): tokens (LST-02), shell and router (LST-03), the UI kit (LST-04, LST-05, LST-06), `copy.ts` and data foundation (LST-07), repos (LST-08, LST-09), the share codec (LST-16). A new shared component or helper several stories need becomes its own story that the others depend on.
- **No overlap between parallel stories.** Two stories that change the same view, repo or shared component run one after the other: record it in "Depends on".
- Prefer short chains and wide parallel tracks (PLAN §17.4).
- Start from PLAN §17.2 when the request is "the backlog". Keep its IDs. Changing a split means updating §17 too (Step 5).

**Show the user the draft** (ID, title, one-line goal, size, model, depends on) before asking detailed questions. A different split changes the questions.

## Step 3: Hunt for open questions

Read the story as its implementer would and list every point where they would have to **guess**. Use `reference/question-checklist.md`. Sort each point:

1. **Answered by PLAN.md** → follow it and cite the section in "Plan refs".
2. **Answered by existing code or conventions** → follow it and name the code in the story.
3. **Purely internal with an obvious choice** → decide it and write the decision into the story.
4. **Everything else** (behaviour, wording, data formats, public API, scope, cost) → **ask the user**.

## Step 4: Ask the user, with options

Use `AskUserQuestion`:
- **Up to 4 questions per call, 2–4 options each.** Don't add an "Other" option; the tool adds it.
- **Recommend:** the recommended option first, label ending " (Recommended)". The description says what it means and what it costs.
- **Each question stands alone:** name the story and the thing in the question ("LST-19 import page: what happens when…?"). The user may see only the dialog.
- **Real options only.** If only one answer is sensible, decide it (category 3) instead of asking.
- **Previews** for things to compare visually: ASCII layouts, signatures, payload samples, message texts. Single-select only.
- **Multi-select** when choices aren't exclusive. Labels 1–5 words; `header` ≤ 12 characters.
- **Ask in rounds**, most fundamental first (scope, behaviour), until no open point is left. Never ask the same thing twice.
- A vague "Other" answer gets a follow-up question, never a guess. "You decide" → take your recommendation and record "Decided by <agent>, user delegated".
- **Don't ask** what PLAN.md or the repo already answers.

## Step 5: Record the decisions

- **Product decisions** (behaviour, wording, formats, rules) go into `PLAN.md`: add a row to the §2 decisions table (next free `D`/`P` number, date) **and** update the section it affects. The story cites the section.
- **Story-only decisions** (how this story does something) go in the story's Spec.
- If an answer changes another story or PLAN §17 (scope moves, a name changes, a dependency changes), update it and say so in the report.
- The finished story contains **no** "TBD", "?", "maybe", "e.g." where an exact value is needed, "or" between alternatives, or "ask the user".

## Step 6: Write the story file

File: `stories/LST-NN-short-name.md` (two-digit number, kebab-case name of 2–4 words). Use `reference/story-template.md` exactly. Rules:
- **Self-contained:** written for an agent that never saw this conversation.
- **Exact over vague:** exact wording from PLAN §13 / `src/domain/copy.ts`, exact limits, exact signatures, exact expected values.
- **Acceptance criteria are checks:** each maps to a unit test, an E2E journey (PLAN §15.2 numbers), a named manual check or a measured number. Include the limits at, below and above (names 80/81, notes 200/201, quantity 1/99, payload 2,000/2,001 items, link 1,800/1,801 and 30,000/30,001 characters).
- **Don't duplicate PLAN.md:** cite sections; copy a spec inline only when the implementer needs it there, and then it must match PLAN word for word.
- The last criterion is always the check command from `CLAUDE.md`, plus `npm run test:e2e` for UI/PWA stories.
- `### As built in <ID> (read before starting)` notes are added by `run-stories` after merges. When you write a story whose dependency is already merged and differs from its story file, add that note yourself from the code.

## Step 7: Size and model

Use `reference/sizing-and-models.md`. Size and model are separate (L + Sonnet is normal; S + Opus is fine for subtle logic). For close calls write the escalation rule in the Model field. Never use Fable.

## Step 8: Update the index

In `stories/README.md`: add or update the row (ID as link, title, milestone, size, model, depends on); update the totals (per size and per model); update the Mermaid graph and the suggested parallel tracks. Keep PLAN §17 in step with the index.

## Step 9: Cold-read check

Read each story as its implementer and list any question you'd still have. For M and L stories, start one fresh subagent (`Agent`, `subagent_type: "general-purpose"`) with only the story path and the repo: "Read CLAUDE.md, <story path> and the PLAN.md sections it cites. List every question you would need answered before implementing this story. Don't implement anything." Each question either gets answered from the repo/PLAN (fix the story) or goes to the user (Step 4). Repeat until none are left.

## Rules

- Don't invent requirements. Anything not in the request, PLAN.md or the user's answers is a question or a follow-up.
- PLAN.md wins over a story. On a conflict, fix the story, or ask whether PLAN is wrong.
- Use PLAN's domain words: section, subsection, library item, list, list item, source, archive, build mode, shopping mode, picker, share, import, backup.
- Stories never contain real personal data or credentials. Test data is invented ("Dinner", "Risotto", "Shopping 9 Dec").
- **Leave story files uncommitted** for the user to review, unless the user asks you to commit them (then: `Stories: <summary>` with the session's attribution line).

## Final report

```md
<One line: N stories written/updated in stories/.>

| ID | Title | Size | Model | Depends on |
|---|---|---|---|---|

**Decisions made:** <each question, the answer, where it's recorded (PLAN §2 row / story)>
**Decided without asking:** <internal choices and why they were obvious>
**Other stories / PLAN changed:** <IDs or sections and what changed>
**Ready to start:** <stories whose dependencies are merged; which can run in parallel>
```

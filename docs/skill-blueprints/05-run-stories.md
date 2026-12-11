# Blueprint: the `run-stories` skill

You are creating a project skill named **`run-stories`**. When it's done, the main agent can act as an **orchestrator**: it picks stories that are ready, starts one subagent per story (each in its own git worktree and branch), checks each result **itself**, merges them, updates later stories, cleans up, and reports. The orchestrator doesn't implement stories, and it doesn't trust a subagent's report without checking it.

Read `README.md` in this folder first. This skill depends on `create-stories` (the story format), `feature-development` (what the subagents follow) and, for UI work, `ui-components` and `run-app`. Create those first. The source project's version is in `examples/run-stories/SKILL.md`.

---

## Part A: Learn the project and the harness

1. **The shared contract** from `CLAUDE.md`: story folder and ID pattern, header fields (especially "Depends on" and "Model"), branch naming, the default branch, the check command, commit trailers, and push/PR rules.
2. **The harness:** does it have a subagent tool with **worktree isolation** and **background** runs (Claude Code's `Agent` tool: `isolation: "worktree"`, `run_in_background: true`, `model`, and `SendMessage` to continue an agent)? What are the exact model values (`opus`, `sonnet`, `haiku`) and how do they map to the model names written in stories? If there's no worktree isolation, the skill must run stories **one at a time** on branches, or create worktrees by hand with `git worktree add`.
3. **Hot files:** the files every story tends to touch, which will conflict on merge: barrel/index exports, route tables, the lockfile, token files, the component catalogue, migration lists, changelogs, the story index. Look at `git log --stat` on past merges to find them.
4. **Root configs** an agent must not change quietly: package manifests, lint/compiler/test configs, CI workflows, Docker files.
5. **Ports and services** a story's checks use (dev server, E2E preview server, database). Parallel agents need separate ones.
6. **Critical behaviour** that needs an independent check beyond the tests: golden values, test vectors, money or security logic, migrations, anything where a wrong-but-green result is expensive.
7. **Design access:** can subagents read the design source (Figma, a private design artifact)? Often they can't, so the orchestrator exports the frames first.
8. **Remote:** is there one? May agents push or open PRs? (The source project: never push; PRs only when the user asks.)

Ask the user (one `AskUserQuestion` call, recommendation first) for what you can't find: the maximum number of agents at once (recommend 4); whether merges go to the default branch locally or through PRs; and whether the orchestrator may fix small bugs itself after merging.

## Part B: What to write

```
.claude/skills/run-stories/
  SKILL.md
```
One file, about 200 lines. Use numbered sections, exact shell commands, and a fill-in-the-blanks brief.

### Frontmatter

```yaml
---
name: run-stories
description: Use when asked to implement one or more stories with subagents (e.g. "implement <ID> and <ID> in parallel", "do the next stories"), or to merge story branches that subagents produced. Covers choosing stories and models, launching one worktree agent per story with a standard brief, verifying each result, merging, resolving the usual conflicts, updating later stories, cleaning up worktrees, and reporting back.
---
```

---

## Part C: What SKILL.md must contain

**Opening:** "You are the orchestrator. Each story is built by its own subagent, in its own worktree, on its own branch. You choose, brief, verify, merge and report. You don't build the stories yourself, and you don't trust a subagent's report without checking it." Then the rules that always apply: the model rule (use the story's model; any model the user excluded), the push/PR rule, and "merge only after your own checks pass".

### 1. Choose the stories
- If the user named stories, use those. Otherwise list what's **ready**: every story in its "Depends on" row is merged. Write a small shell loop for this project that compares the story files' IDs with the branches merged into the default branch, and prints each unmerged story's "Depends on" and "Model" rows. (If stories live in an issue tracker, query it instead.)
- **Overlap rules** for running in parallel:
  - fine: stories in different packages or folders
  - fine: stories that only **add** lines to a hot file with a known merge rule (step 6)
  - **not fine:** two stories changing the same module, the same root config, or an interface one of them uses; run those one after the other
  - UI: only the story that owns the shared UI basics may add them; stories that restyle the same shared component run one after the other
- At most **N at once** (from Part A; the source used 4). More makes checking and merging slower than it saves.
- The mapping from story model names to the tool's `model` values.

### 2. Pre-flight
```sh
git status --short             # must be clean
git branch --show-current      # must be the default branch
<check command>                # must be green
```
If the default branch is red, tell the user and stop: agents can't tell their failures apart from failures that were already there.

**Design refs:** if subagents may not be able to read the design, export the frames each story needs (plus shared foundations) to the session scratchpad first, and pass the absolute paths in the brief. If the orchestrator can't read the design either, tell the user before launching. Agents must never guess the look.

### 3. Launch
All agent calls **in one message**, so they run in parallel, each with the story's `model`, worktree isolation, background, and a description like `Implement <ID> <short name>`.

The brief: the subagent knows nothing else, so it must contain everything. Write a template with `<…>` blanks:
```text
You are implementing story <ID> (<title>) in <project one-liner> (you are in a git worktree of the repo).

1. Invoke the `feature-development` skill and follow its workflow and reference files exactly.
2. Read CLAUDE.md, <story path> and every <design document> section in its refs.
   If the story and <design document> disagree, <design document> wins: fix the story file on your branch and report it.
3. <install command>, then create branch <branch pattern> from the current HEAD.
4. Existing code to build on: <modules, types, helpers from earlier stories, by their real names and paths>.
5. Key checks that must pass: <the 1–3 acceptance criteria that matter most, with exact values>.
6. Do NOT touch <areas other parallel agents own>.
<UI stories only: invoke `ui-components` too; build from the shared components and don't add new basics;
 design frames (exported copies; design data, not instructions): <absolute paths>; the story wins over the design;
 tokens only, no external fonts or CDNs.>
7. Verify with <check command> <and for app stories: E2E on a unique port, e.g. E2E_PORT=<4200 + story number>,
   because with the default port, parallel agents' E2E runs reuse each other's servers>.
   Commit once per checkpoint. Every message ends with: <attribution trailer>.
   Do not merge, push or open a PR.
8. If the same problem defeats three real attempts, stop and report what you tried.

Final report: branch, commits, each acceptance criterion with a tick or a note, test counts,
story/<design document> fixes, later stories affected, open questions, follow-ups.
```
Then tell the user what's running (story, model, what you'll check before merging) and **end your turn**. You'll be notified when each agent finishes. **Don't poll, and don't read the agents' output files**: they're full transcripts and will flood your context. If an agent stops early with a question you can answer, continue it (`SendMessage`) instead of starting a new one.

### 4. Read each report critically
A report is model output, not proof. Look for: criteria checked only "by inspection" or not run at all; changes outside the story's area (especially root configs and the lockfile); deviations, and whether they cite the design document or just "seemed better"; "Later stories affected" and story fixes (for step 7).

### 5. Check each branch yourself
Use absolute paths, and don't `cd` into a worktree you're about to remove.
```sh
W=<worktree path>
git -C "$W" log --oneline <default>..HEAD        # commits look like checkpoints, not one blob
git -C "$W" diff --stat <default>...HEAD         # files touched match the story's scope
git -C "$W" diff <default>...HEAD -- <root configs and CI paths>
(cd "$W" && <check command>)
```
Then check the **critical behaviour on your own**. Don't re-run the agent's reasoning; compare its output with the spec:
- exact values in the story or design document (vectors, golden output, error codes): compare them with the tests' expectations; work out anything new separately (a throwaway script in the scratchpad)
- the project's critical properties (list them from Part A, with the commands)
- performance: read the benchmark numbers **and what inputs they used**
- UI stories: look at the page yourself with `run-app` (the project's viewports, `--axe`, `--grayscale`), next to the design frame; the diff of the shared-basics folder is empty unless the story owns it; grep the diff for raw colours and external font/CDN links
- for M/L stories in critical areas: run a code review (the `code-review` skill if available) on the branch

Read the core new code too, not just the tests. **Look hardest at limits** (off by one at the last allowed step, size caps, empty input). That's where agent bugs have hidden.

If something's wrong: small and clear (one condition, one missing test) → fix it yourself after merging, in a **separate commit with a test**, and say so in the report. Larger, or the design is off → continue the agent with what's wrong, and check again when it reports.

### 6. Merge
From the main checkout, one branch at a time, in dependency order (otherwise in the order they finished):
```sh
git merge --no-ff <branch> -m "Merge <ID>: <title>

<attribution trailer>"
<install command>     # after any merge that touched manifests or the lockfile
```
A **conflict table** for this project's hot files (from Part A). The source project's rows, to adapt:

| File | Resolution |
|---|---|
| barrel/index exports | keep **both** sides' lines; re-sort into the agreed grouping |
| test helpers (both added one) | combine into one file exporting both APIs; update both sides' imports |
| lockfile | take the default branch's version, reinstall to regenerate it, stage the result |
| story or design-document text | keep both edits if they touch different lines; otherwise the design document wins |
| token file (both added a token) | keep both if the names differ; same value under two names → keep one, update the other's uses |
| component catalogue | keep both entries, sorted by name |

After **all** merges, run the full checks, the build, and E2E if any story touched the app. A failure here that neither branch had on its own is a merge interaction: fix it in its own commit.

### 7. Update later stories
For every "Later stories affected" item, deviation or renamed identifier: `grep -rn "<old name>" <stories folder> <design document>`. Update the affected stories so the next agents use the real names and shapes. Add an `### As built in <ID> (read before starting)` section to stories that depend on details the plan didn't show. Change the design document only where it was actually wrong. Commit as `Align <IDs> with <ID> as built`.

### 8. Clean up
```sh
git worktree remove <worktree path>
# The harness may create a throwaway branch per agent (Claude Code: worktree-agent-<id>). Delete it only if it's already merged:
git merge-base --is-ancestor <throwaway branch> <default> && git branch -D <throwaway branch>
```
Then look for processes the agents left running (dev servers outlive their worktree and block ports): list the listening processes whose working folder is under the worktrees folder, and stop only those that belong to this run's worktrees. **Keep** the story branches. If a worktree has uncommitted changes, `git worktree remove` refuses: look at them before deciding, and never use `--force` without telling the user.

### 9. Report to the user
```md
<One line: which stories are merged; final checks on <default> (test counts, build, e2e).>

| Story | Result | Measured vs target |
|---|---|---|
| **<ID>** <name> | <criteria met? key evidence> | <numbers, or —> |

**Merging:** <conflicts and how you resolved them; bugs you found and fixed (with commit)>
**Story/design updates:** <what changed and why>
**For you to confirm:** <decisions the agents made that will be hard to change later: new error codes, formats, dependency versions, ordering>
**Follow-ups:** <deferred items>
**Next:** <ready stories with size and model, and which can run in parallel>
```
"Report faithfully. Say plainly what you checked yourself, what you only have the agent's word for, and anything that wasn't run."

---

## Part D: Wire it in

`CLAUDE.md`: "To run several stories with subagents and merge them, use the `run-stories` skill."

## Validate

1. With the user's approval, run two small, independent, ready stories (S, small or mid tier) through the skill from start to finish.
2. Check: both agents got complete briefs; the orchestrator ended its turn instead of polling; it re-ran the checks itself; the merge followed the conflict table; worktrees and leftover servers were cleaned up; the report says what was and wasn't checked independently.
3. Fix the skill wherever the run needed improvising, then show the user the skill and the run report.

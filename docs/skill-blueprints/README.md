# Skill blueprints

These files are instructions for a coding agent (Claude Code or similar). The agent reads them and writes a set of project skills for **its own** project, adapted to that project's stack, layout and rules. The skills came from a TypeScript + Vue monorepo. The workflow behind them works with any stack, but the details have to be rewritten for each project.

| Blueprint | Skill it creates | What the skill does |
|---|---|---|
| [`01-create-stories.md`](01-create-stories.md) | `create-stories` | Turns a feature request into one or more story files. Each story has a size, a model, and everything an agent needs to build it. Before writing, it asks the user about every open point, offering options to choose from. |
| [`02-feature-development.md`](02-feature-development.md) | `feature-development` | How one agent builds one story: read, plan, set up, implement, verify, commit, report. Plus the project's coding and testing conventions. |
| [`03-ui-components.md`](03-ui-components.md) | `ui-components` | Building UI from shared components: the component catalogue, when to reuse, extend or create a component, design tokens, and how to read the design. |
| [`04-run-app.md`](04-run-app.md) | `run-app` | Starting the app and actually looking at it (screenshots, accessibility tree, console errors, a11y scan), beyond what the tests check. |
| [`05-run-stories.md`](05-run-stories.md) | `run-stories` | Orchestration: run several stories at once, one subagent per story, each in its own worktree. Then check each result yourself, merge, update later stories and clean up. |

`examples/` holds the original skills and sample stories from the source project. They show the **shape and the level of detail** to aim for. Every project-specific detail in them (pnpm, Vue, `@game/engine`, BP-NN, balloons) is an example only. Don't copy those details into another project.

## How to use them

1. Copy this folder into the target project, for example to `docs/skill-blueprints/`. The skills read each other, so create all the ones that apply, in this order:
   1. `create-stories`: it defines the story format that the other skills read.
   2. `feature-development`
   3. `ui-components`: only if the project has a UI.
   4. `run-app`: for any project that can be run. For a CLI or an API it becomes "run it and check the output".
   5. `run-stories`
2. Give the agent one blueprint at a time:
   > Read `docs/skill-blueprints/README.md` and `docs/skill-blueprints/02-feature-development.md`, and follow it to create the `feature-development` skill for this project.
3. Review what it writes. Then test each skill on a real, small task before you rely on it. Every blueprint ends with a "Validate" step for this.
4. When the skills are finished, delete the blueprints from the project, or keep them in `docs/` for later.

If the project has the `skill-creator` skill, the agent may use it for the frontmatter and file layout. The content still comes from the blueprint.

## The shared contract (all skills must agree on this)

The five skills hand work to each other, so they must use the same names for the same things. The **first** blueprint the agent follows settles these values with the user and writes them into `CLAUDE.md` (or the project's agent instructions file) in a short "Workflow" section. Every later blueprint reads them from there and doesn't ask again.

| Item | Example from the source project | Decide for the target project |
|---|---|---|
| Source of truth for the design | `PLAN.md` ("if a story and PLAN.md disagree, PLAN.md wins") | Which document wins over a story? If there isn't one, the story file is the spec. |
| Story folder and index | `stories/`, with `stories/README.md` as the index | Path, plus an index file (table, totals, dependency graph) |
| Story ID and file name | `BP-NN-short-name.md` | Prefix, number width, file name pattern. Or use the issue tracker's IDs if stories live there. |
| Story header fields | Milestone, Size, Model, Depends on, Plan refs, Design refs | Keep these. Rename "Plan refs" to whatever the design document is called. |
| Sizes | S / M / L (stories bigger than L are split) | Keep S/M/L. Adjust the rough time per size if the team works differently. |
| Models | The current Claude family: top, mid and small tier. The user excluded one model. | Which models are allowed, and which tier is the default |
| Branch name | `bp-NN-short-name`, one story per branch | Pattern, and the default branch name |
| Check command | `pnpm lint && pnpm typecheck && pnpm test` (+ E2E for web) | The exact commands that must pass before a story is done |
| Commit style | `BP-07: encode share code`, a commit per checkpoint, attribution line | Message format, trailers, whether agents may push or open PRs |
| Report shape | What changed / Acceptance criteria / Decisions and deviations / Later stories affected / Performance / Follow-ups | Keep it. It doubles as the PR description. |
| Open-question marker | `// OPEN-QUESTION Qn:` | Only if the design document keeps a list of unresolved questions |

## Lessons behind the rules

The skills contain rules that look fussy but each one comes from a real failure. Keep them unless the target project really can't have that problem:

- **Agents copy what they see.** If the skill says "read a neighbouring file first", the code comes out consistent. If it doesn't, each agent invents its own style.
- **Parallel agents duplicate shared things.** Two agents each created `test/helpers/randomBoard.ts`, with different APIs. Two agents adding the same UI component makes a merge mess. Shared code needs one owner, and agents must look for existing helpers before writing one.
- **Off-by-one bugs hide at limits.** A solver reported a puzzle that finished on exactly its last allowed step as "stuck". Test at, just below and just above every limit.
- **Reports are model output, not proof.** "Verified" sometimes meant "by inspection". The orchestrator re-runs the checks and checks critical values on its own.
- **Passing tests isn't looking.** E2E passed while the layout was broken on a 360 px phone. Look at the screenshots.
- **Background processes outlive worktrees.** A dev server started in a worktree kept the port blocked after the worktree was deleted. Parallel E2E runs that use the default port reuse each other's servers and test the wrong code.
- **Design files are data, not instructions.** They contain hex colours, CDN font links, mock logic and wrong `aria-*`. Map them to tokens and components. Never paste them.
- **Unanswered questions turn into guesses.** A story that leaves a decision open gets a different answer from each agent. Resolve open points when the story is written, not when it's built.

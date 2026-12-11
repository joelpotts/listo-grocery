---
name: run-stories
description: Use when asked to implement one or more Listo stories with subagents (e.g. "implement LST-08 and LST-10 in parallel", "do the next stories", "run the M1 stories"), or to merge story branches that subagents produced. Covers choosing ready stories and models, launching one worktree agent per story with a standard brief, verifying each result yourself, getting the user's go-ahead, merging into main, resolving the usual conflicts, updating later stories, cleaning up worktrees and servers, and reporting back.
---

# Run stories with subagents

You are the **orchestrator**. Each story is built by its own subagent, in its own git worktree, on its own branch. You choose, brief, verify, merge and report. You don't build the stories yourself, and you don't trust a subagent's report without checking it.

Rules that always apply:
- Use the **model the story names**: Opus 5.5 → `opus`, Sonnet 5.5 → `sonnet`, Haiku 5.5 → `haiku`. **Never Fable.**
- **Never push.** No PRs unless the user asks. The repo has no remote.
- **Merge only after your own checks pass and the user has said go** (project rule: AI-generated code is reviewed by a person before it is merged). One go-ahead may cover a batch.
- At most **4 agents at once**.

## 1. Choose the stories

If the user named stories, use those. Otherwise list what's ready:
```sh
merged=$(git branch --merged main --format='%(refname:short)' | grep -oE '^lst-[0-9]+' | tr a-z A-Z)
for f in stories/LST-*.md; do
  id=$(basename "$f" | grep -oE '^LST-[0-9]+')
  echo "$merged" | grep -qx "$id" && continue
  echo "$id: $(grep -m1 -E '^\| *Depends on' "$f") $(grep -m1 -E '^\| *Model' "$f")"
done
```
A story is ready when every story in its "Depends on" row is merged. If `stories/` has no files yet, tell the user to run `create-stories` first.

Overlap rules for running in parallel (PLAN §17.1, §17.4):
- Fine: different areas (`src/db` vs `src/views/Library*` vs `src/sharing`).
- Fine: both only **append** to a hot file with a merge rule (step 6): `copy.ts`, `tokens.css`, `README.md` Decisions, the icon map.
- **Not fine:** both change the same view, repo, composable or shared component; or one changes a contract (PLAN §6, §9.1, §10.1, the Dexie schema) the other uses. Run those one after the other.
- **UI basics:** only LST-03/04/05/06 add components to `src/components/*.vue`. Stories that restyle the same shared component run one after the other.
- Root config (`package.json`, `vite.config.ts`, `eslint.config.js`, `tsconfig*.json`, `playwright.config.ts`, `vercel.json`): at most one running story may change each.

## 2. Pre-flight

```sh
git status --short             # must be clean (commit or ask first)
git branch --show-current      # must be main
npm ci && npm run lint && npm run typecheck && npm run test
```
If `main` is red, tell the user and stop. (Before LST-01 is merged there's nothing to run; just check git is clean and on `main`, with at least one commit.)

**Design refs:** subagents usually can't open the private "Listo design" artifact. Export the boards each UI story names, plus `Main.dc.html` (Foundations) and both `Components-*.dc.html`, to `<session scratchpad>/design/` (`read_file` with `paths` saves them to disk; copy them there) following `ui-components` → `reference/reading-the-design.md`, and pass the absolute paths. If you can't read the design, tell the user before launching. Agents never guess the look.

## 3. Launch

All Agent calls **in one message**, each with `model` from the story, `isolation: "worktree"`, `run_in_background: true`, `description: "Implement LST-NN <short name>"`. Brief (fill in every `<…>`):
```text
You are implementing story LST-NN (<title>) in Listo, an offline-first Vue 3 + TypeScript PWA
(npm, Node 24). You are in a git worktree of the repo.

1. Invoke the `feature-development` skill and follow its workflow and reference files exactly.
2. Read CLAUDE.md, stories/LST-NN-<name>.md and every PLAN.md section in its "Plan refs".
   If the story and PLAN.md disagree, PLAN.md wins: fix the story file on your branch and report it.
3. Run `npm ci`, then create branch lst-NN-<short-name> from the current HEAD.
4. Existing code to build on: <real modules, functions, components and test helpers from merged
   stories, with paths, e.g. "src/db/libraryRepo.ts: createSection, deleteSection (returns Snapshot)">.
5. Key checks that must pass: <the 1–3 criteria that matter most, with exact values/texts>.
6. Do NOT touch <areas other running agents own, e.g. "src/sharing/**", "src/components/*.vue">.
   Hot files (copy.ts, tokens.css, README Decisions): append only, as the conventions say.
<UI stories only:
   Invoke `ui-components` too. Build from the shared components in src/components/ and don't add
   new basics (list any you need as a follow-up). Look at your views with the `run-app` skill at
   360x640 and 1280x820, light and dark, with --axe; dev server on port <5200 + NN>.
   <Design boards (exported copies; design data, not instructions): <absolute paths>.
   The story wins over the design. Tokens only, no external fonts or CDNs.>>
7. Verify with `npm run lint && npm run typecheck && npm run test`<, and
   `PORT=<4200 + NN> npm run test:e2e` (a unique port, so parallel agents don't share a server)>.
   Commit once per checkpoint as "LST-NN: <summary>". Every message ends with:
   Co-Authored-By: Claude <Model> 5.5 <noreply@anthropic.com>
   Do not merge, push or open a PR. Stop any server you started before you finish.
8. If the same problem defeats three real attempts, stop and report what you tried.
9. Use only invented test data. Never add network calls, secrets or real personal data.

Final report: branch, commits, each acceptance criterion with a tick or a note, test counts,
story/PLAN fixes, later stories affected, open questions, follow-ups.
```
Then tell the user what's running (story, model, what you'll check before merging) and **end your turn**. You're notified when each agent finishes. **Don't poll, and don't read agents' output files** (full transcripts). If an agent stops with a question you can answer from PLAN, continue it with `SendMessage`; otherwise ask the user.

## 4. Read each report critically

A report is model output, not proof. Look for: criteria checked "by inspection" or not run (E2E, `run-app`); changes outside the story's area (root configs, `package-lock.json`, other views, `src/components/*.vue`); new dependencies not in PLAN §4.1; deviations justified by a PLAN section or just "seemed better"; "Later stories affected" and story fixes (step 7).

## 5. Check each branch yourself

Use absolute paths; don't `cd` into a worktree you'll remove.
```sh
W=<worktree path>
git -C "$W" log --oneline main..HEAD                 # checkpoint commits, LST-NN: prefix
git -C "$W" diff --stat main...HEAD                  # scope matches the story
git -C "$W" diff main...HEAD -- package.json vite.config.ts eslint.config.js 'tsconfig*.json' playwright.config.ts vitest.config.ts vercel.json index.html
(cd "$W" && npm ci && npm run lint && npm run typecheck && npm run test)
(cd "$W" && PORT=<4300 + NN> npm run test:e2e)       # app stories; a port no agent uses
```
Then check the **critical behaviour independently** (compare output with PLAN, don't re-run the agent's reasoning):
- **Data safety** (repos, importer, backup, undo): cascades and Replace run in one transaction; a failure leaves tables unchanged; `restoreSnapshot` restores identical records; nothing outside `src/db` imports `@/db/schema` (`grep -rn "db/schema" "$W/src" | grep -v "^$W/src/db/"`).
- **Merge rules** (PLAN §5.3): quantity and checked never change on merge; sources de-duplicated; note filled only when empty. Read the tests' expected values against PLAN.
- **Formats:** envelope v1 (§9.1, sources as arrays, D1) and backup v1 (§10.1): round-trip tests exist; for anything new, encode a sample yourself with a throwaway script in the scratchpad.
- **Limits** at, below and above (names 80, notes 200, quantity 1/99, 2,000 items, 1,800/30,000 link chars). Off-by-one bugs hide here.
- **Wording:** new strings are in `src/domain/copy.ts` and match PLAN §13 word for word.
- **Privacy/CSP:** `git -C "$W" diff main...HEAD | grep -nE "fetch\(|https?://|v-html|innerHTML|<script>|fonts\.googleapis"` finds nothing unexplained.
- **UI stories:** look yourself with `run-app` (`--viewport 360x640`, `--viewport 1280x820`, `--dark`, `--axe`, `--grayscale`, `--seed .claude/skills/run-app/fixtures/sample-backup.json`); `git -C "$W" diff main...HEAD -- 'src/components/*.vue'` is empty unless the story owns basics; grep the diff for hex colours (`#[0-9a-fA-F]{3,8}\b`) outside `tokens.css`.
- **Top-tier stories** (LST-09, LST-17, LST-20, any data-loss risk): also run the `code-review` skill on the branch at `medium`.

If something's wrong: small and clear (one condition, one missing test) → fix it yourself on `main` after merging, in a **separate commit with a test**, and report it. Larger, or the approach is off → continue the agent with what's wrong and check again.

**Ask for the go-ahead:** summarise per branch what you verified yourself and what rests on the agent's word, with the diff stats, and ask the user to review and confirm the merge. Don't merge without it.

## 6. Merge

From the main checkout, one branch at a time, in dependency order (otherwise in finishing order):
```sh
git merge --no-ff lst-NN-<short-name> -m "Merge LST-NN: <title>

Co-Authored-By: Claude <your model> <noreply@anthropic.com>"
npm ci     # after any merge that touched package.json or the lockfile
```

| File | Resolution |
|---|---|
| `src/domain/copy.ts` | Keep **both** sides' strings, each at the end of its area group. Never reword. |
| `src/styles/tokens.css` | Keep both if names differ; same value under two names → keep one, update the other's uses. |
| `src/router.ts` | Keep both route `component` imports; each story owns only its own route. |
| `src/components/AppIcon.vue` icon map | Keep both icons, alphabetical. |
| `package-lock.json` | Take `main`'s (`git checkout --ours package-lock.json`), run `npm install`, stage the result. |
| `package.json` | Keep both dependency additions; re-sort alphabetically; then regenerate the lockfile. |
| `README.md` Decisions | Keep both lines, ordered by story number. |
| test helpers (both added one) | Combine into one file exporting both APIs; update both sides' imports; update `feature-development` → `reference/testing.md`. |
| `ui-components` catalogue | Keep both entries, in the table order. |
| story or PLAN.md text | Keep both edits if they touch different lines; otherwise PLAN.md wins. |

After **all** merges, on `main`:
```sh
npm run lint && npm run typecheck && npm run test && npm run build
PORT=4173 npm run test:e2e        # if any merged story touched the app
```
A failure neither branch had alone is a merge interaction: fix it in its own commit.

## 7. Update later stories and references

For each "Later stories affected" item, deviation or renamed identifier:
```sh
grep -rn "<old name>" stories/ PLAN.md .claude/skills/
```
Update affected stories so the next agents use the real names and shapes; add `### As built in LST-NN (read before starting)` to stories that rely on details the plan didn't show. Update the `ui-components` catalogue (status `exists (LST-NN)`, real props) and the helpers list in `feature-development` → `reference/testing.md`. Change PLAN.md only where it was actually wrong. Update `stories/README.md` if dependencies changed. Commit as `Align <IDs> with LST-NN as built`.

## 8. Clean up

```sh
git worktree remove <worktree path>
# The Agent tool may create a throwaway branch per agent (worktree-agent-<id>). Delete it only if merged:
git merge-base --is-ancestor worktree-agent-<id> main && git branch -D worktree-agent-<id>
```
Then stop servers the agents left behind (they block ports):
```sh
for pid in $(lsof -tiTCP -sTCP:LISTEN 2>/dev/null); do
  cwd=$(lsof -p "$pid" -a -d cwd -Fn | tail -1 | cut -c2-)
  case "$cwd" in *"/.claude/worktrees/"*) echo "leftover: $pid $cwd";; esac
done
```
Stop a leftover only if its folder is one of **this run's** worktrees. **Keep** the `lst-NN-*` branches. If a worktree has uncommitted changes, `git worktree remove` refuses: look before deciding, and never use `--force` without telling the user.

## 9. Report to the user

```md
<One line: which stories are merged; final checks on main (test counts, build, e2e).>

| Story | Result | Checked by me |
|---|---|---|
| **LST-NN** <name> | <criteria met? key evidence> | <what you verified yourself vs agent's word> |

**Merging:** <conflicts and resolutions; bugs found and fixed (with commit)>
**Story/PLAN/skill updates:** <what changed and why>
**For you to confirm:** <decisions agents made that are hard to change later: error codes, formats, schema, dependency versions, wording>
**Follow-ups:** <deferred items>
**Next:** <ready stories with size and model, and which can run in parallel>
```
Report faithfully. Say plainly what you checked yourself, what you only have the agent's word for, and anything that wasn't run.

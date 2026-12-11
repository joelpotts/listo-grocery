# Sizing and models

## Sizes

| Size | Meaning | Listo examples (PLAN §17.2) |
|---|---|---|
| **S** | One focused module or component, well specified, little ambiguity. About ½ day, or one short agent session. 1–2 commits. | LST-23 `vercel.json`, LST-25 README |
| **M** | Several files, or a component plus its tests, with some design decisions inside a clear spec. About 1–2 days. 2–4 commits. | LST-01 scaffold, LST-05 toast/undo (+ undo name-clash check, D15), LST-06 drag list (keyboard) + stepper, LST-07 data foundation, LST-08 `libraryRepo`, LST-10 library screen, LST-16 share codec, LST-22 PWA |
| **L** | Cross-cutting or correctness-heavy work with many interacting parts, real uncertainty, or a big screen with many states. About 3–5 days. 4+ commits with checkpoints. | LST-09 lists repo + merge rules, LST-11 section screen, LST-13 build mode, LST-17 importer, LST-19 import page |
| bigger | Split it (PLAN §17.1 ownership rules, layers, or checkpoints). | — |

Signs a story is bigger than it looks in Listo: it touches IndexedDB **and** a view **and** sharing; it has more than ~8 user-visible messages; it needs a new shared component (split that out); it has both mobile and ≥ 1024 px layouts that differ (picker sheet vs library column, Library screens vs master-detail, list rows vs card grid).

## Models

Fable is **never** used.

| Model | Agent `model` | Use for | Listo examples |
|---|---|---|---|
| **Opus 5.5** (top) | `opus` | Correctness-critical logic where a wrong-but-green result is expensive: merge rules, import Merge/Replace/Keep both, backup Replace-all/Merge, undo snapshots across tables, anything that can lose user data. | LST-09, LST-17, LST-20 |
| **Sonnet 5.5** (default) | `sonnet` | Normal feature work with a clear spec: views, components, composables, repos with clear rules, PWA config, E2E suites. | most stories |
| **Haiku 5.5** (small) | `haiku` | Small, mechanical, fully specified tasks with an obvious oracle: a pure helper with exact expected outputs, docs, a config file copied from the plan. | LST-25 README |

- Size and model are separate. LST-11 is L + Sonnet (big but routine UI); LST-20 is M + Opus (moderate size, data-loss risk).
- Close calls carry an escalation rule in the Model field: "**Sonnet 5.5** (escalate to Opus 5.5 if zod truncation and limit edge cases get messy)".
- Any story whose bug could **delete or corrupt user data** (cascades, replace, clear, migrations) is Opus 5.5 or has its data part split into an Opus story.

Add real Listo examples here as stories land, so later estimates have something to compare against.

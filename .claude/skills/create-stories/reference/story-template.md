# Story template

Copy this layout exactly. Comments in `<!-- -->` explain each part; delete them in the real story. Sections marked "(only when needed)" are left out when empty.

````markdown
# LST-NN · <Title in sentence case>

| Field | Value |
|---|---|
| Milestone | <M0 Foundation · M1 Data · M2 Library · M3 Lists · M4 Sharing · M5 Backup · M6 Release> |
| Size | **S / M / L** |
| Model | **Sonnet 5.5** <!-- or Opus 5.5 / Haiku 5.5; add "(reason; escalate to Opus 5.5 if …)" when it's a close call --> |
| Depends on | <LST-NN, LST-NN, or —> |
| Plan refs | <PLAN §7.5.3, §5.3, D2, P9 — every section the implementer must read> |
| Design refs | <UI stories: "Listo design" boards and frame names, e.g. "11 List build: Grouped view, Edit sheet; 02 Components: Quantity stepper". Leave the row out for non-UI stories.> |

## Goal
<!-- 1–3 sentences: what exists after this story that didn't before, and why it matters to the user. -->

## Background
<!-- (only when needed) A changed decision, why now, history. -->

## Spec
<!--
Exact and complete. Use:
- code blocks for signatures and types (copied from PLAN §6 / §9 where they exist; must match),
- tables for states, outcomes and wording (wording must match PLAN §13 / src/domain/copy.ts),
- real file paths (PLAN §4.4) and identifiers,
- exact limits and expected values.
State the decisions taken in create-stories Steps 4–5 as facts.
-->

### Existing code to build on
<!-- Real names and paths from merged stories: repos, composables, components, helpers, fixtures.
     Before the dependency is merged: "planned in LST-NN: <name> (PLAN §x)". -->

### Out of scope
<!-- What not to build, and what not to touch (areas owned by other stories, e.g. "don't add UI kit components; LST-04 owns them"). Follow-ups go here. -->

## Acceptance criteria
- [ ] <Testable statement> — <how it's checked: unit test in tests/unit/…, E2E journey N (PLAN §15.2), manual check, measured number>
- [ ] <Limits at, below and above, where the story has any>
- [ ] <UI stories: looked at with the `run-app` skill at 360x640 and 1280x820, light and dark, `--axe` clean on the touched routes>
- [ ] `npm run lint && npm run typecheck && npm run test` pass <and `npm run test:e2e` for UI/PWA stories>
````

## "As built" notes

Added by `run-stories` (or by `create-stories` when the dependency is already merged), between Spec and Acceptance criteria:

```markdown
### As built in LST-NN (read before starting)
- <What really exists that this story relies on and that differs from, or isn't shown in, the earlier story: real names, props, shapes, where things live.>
```

## Example (abridged)

````markdown
# LST-06 · Drag list and quantity stepper

| Field | Value |
|---|---|
| Milestone | M0 Foundation |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | LST-04 |
| Plan refs | PLAN §8.3, §8.5, §5.3 (quantity) |

## Goal
Two shared components every list and library screen needs: a reorderable list with drag handles that works with touch, mouse and keyboard, and the −/+ quantity stepper.

## Spec
### `src/components/DragList.vue`
```ts
interface Props<T extends { id: string }> { items: readonly T[]; label: string; disabled?: boolean }
// emits: reorder: [orderedIds: string[]]
// slot: item ({ item, index, moveUp, moveDown, isFirst, isLast })
```
- Wraps `vuedraggable` with `handle: '.drag-handle'`, `animation` 150 ms (0 under reduced motion) …

### `src/components/QuantityStepper.vue`
| Value | − button | + button |
|---|---|---|
| 1 | disabled | enabled |
| 2–98 | enabled | enabled |
| 99 | enabled | disabled |
…

## Acceptance criteria
- [ ] Stepper at 1, 2, 98 and 99 disables the right buttons — component test `QuantityStepper.test.ts`
- [ ] `moveUp` on the first item and `moveDown` on the last emit nothing — component test
- [ ] `npm run lint && npm run typecheck && npm run test` pass
````

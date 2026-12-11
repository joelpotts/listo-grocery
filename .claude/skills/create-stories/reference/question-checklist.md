# Open-question checklist

Go through every category for each story. For each point, decide: PLAN answers it (cite) · code answers it (name it) · obvious internal choice (decide it) · otherwise **ask**. PLAN §2 lists the decisions already taken; check it before asking anything.

| Category | Listo questions to hunt for |
|---|---|
| **Behaviour** | What happens on success, and on each failure? What does the user see, in what order? Where does focus go? Is there a toast, and does it have Undo or +1 (PLAN §7.10, D2)? Does the action need a confirm (only destructive with content, PLAN §8.1)? |
| **Scope** | In and out? Is anything from PLAN §3.2 creeping in (suggestions, prices, units, notifications)? Nice-to-haves become follow-ups. |
| **Edge cases and limits** | Empty library / list / subsection; one item; names at 80/81 chars, notes at 200/201; quantity 1 and 99; duplicate `nameKey` in the same container vs a different one; payload 2,000/2,001 items; link 1,800/30,000 chars; a list or section deleted in another tab; the same list open in two tabs (Dexie `liveQuery` updates both). |
| **Offline and platform** | Works offline? iOS standalone vs Safari (separate storage, PLAN §9.7)? Feature missing (`share`, `wakeLock`, clipboard read, `BarcodeDetector`, `beforeinstallprompt`)? Camera denied? |
| **States (UI)** | Loading (first `liveQuery` emission), empty, error, partial, disabled; narrow (< 1024 px) vs wide layout; light and dark; reduced motion; archived (read-only) vs active list. |
| **Wording** | Exact labels, toasts, errors, empty states, confirm texts (PLAN §13). Plurals ("1 item"). Sentence case, no exclamation marks. New strings go into `src/domain/copy.ts`. |
| **Data and formats** | Which tables and fields change? Order values (append = max + 1; reorder rewrites 0…n−1)? Transaction boundaries? Snapshot for undo? Any change to the Dexie schema (needs a version upgrade, never drop data)? Share envelope v1 / backup v1 stay compatible. |
| **Public API** | Repo function signatures (PLAN §6), component props/events/slots, composable return shapes, `Result` error codes (PLAN §4.3) that later stories rely on. |
| **Accessibility** | Accessible names (icon buttons need `label`), keyboard path (Enter, Escape, Move up/down alternative to drag), focus after open/close/delete, live announcements, 44 px targets (56 px in shopping mode), contrast in both themes. |
| **Performance** | Usually none beyond Lighthouse (PLAN §15.4). Ask only if the story handles big inputs (2,000-item import, QR encode of a 1,800-char link). |
| **Security and privacy** | Untrusted import data rendered as text only; no network calls; CSP (no inline scripts/styles, PLAN §14.3); no real personal data in tests. |
| **Testing** | Which unit tests with which exact values? Which E2E journey (PLAN §15.2)? Which manual check (PLAN §15.3)? Which fixtures (invented data)? |
| **Dependencies** | Which merged stories and real identifiers does it build on? Any new library? (Only the ones in PLAN §4.1 are allowed without the owner's approval.) |
| **Rollout** | Schema migration? README "Decisions" entry? PLAN §2 row? Does it change a later story's assumptions? |

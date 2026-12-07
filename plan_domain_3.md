# Plan: GH-600 Domain 3 (Memory, State & Execution)

> **The plan for this task lives in [`docs/plans/gh-600-domain-3-plan.md`](docs/plans/gh-600-domain-3-plan.md)**
> — the repository's durable plan artifact, alongside the Domain 1–2 plan.
> This file only exists as the entry point requested up front.

## TL;DR

Mirror `defconradio/apagar-org` Domain 3 (commit `7c4ded1`) in this no-build static
JS site:

1. **Branch:** `feat/domain-3-memory-state-and-execution` (from `chat`).
2. **Domain slice (JS instead of Kotlin):** `scripts/session-state.mjs` +
   `scripts/session-state.test.mjs` — pure functions, zero dependencies, run by
   Node's built-in `node:test` (no `package.json` exists here).
3. **Process artifacts:** `state-persistence.instructions.md`,
   `session-state-recovery/SKILL.md`, `durable-state.yml`.
4. **Docs:** Domain 3 guide, SDK resume examples, durable plan.
5. **Durable axe verdict:** `a11y-check.mjs` writes to `$GITHUB_STEP_SUMMARY`.
6. **README:** Domain 3 → ✅, badge `1--2` → `1--3`.

No site-visible change (`index.html`, `style.css`, `script.js`, `walk/*` untouched),
so the axe gate re-runs for regression only.

Full scope, validation criteria and risks: see the plan artifact above.

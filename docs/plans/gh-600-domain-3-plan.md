# Agent Plan: GH-600 Domain 3 Memory, State & Execution Setup

## Goal

Implement GH-600 Domain 3 ("Manage Memory, State, and Execution") in `defconradio.github.io` so the
repository demonstrates continuity: what an agent knows now, what persists, what can be resumed, and
how stale context is detected — with GitHub-native, auditable boundaries.

This mirrors `defconradio/apagar-org` (commit `7c4ded1`, branch
`feat/domain-3-memory-state-and-execution`), adapted to a **no-build static JS site**: where
apagar-org ships a Kotlin slice with Gradle tests, this repo ships a pure ES module tested with
Node's built-in `node:test` (no `package.json`, no npm install).

## Scope & Autonomy Level

- **Autonomy Level:** High (new configuration, workflow, docs, and a bounded dependency-free
  module with tests; no site-visible changes, no change to existing behavior or public contracts).
- **Inputs:** GH-600 Domain 3 requirements, the apagar-org Domain 3 pattern, the Domain 1–2 pattern
  already merged in this repository.
- **Outputs:**
  - `docs/GH-600-Domain-3-Memory-State-Guide.md` — domain reference guide.
  - `docs/examples/sdk-session-persistence.md` — TypeScript/Python resume examples.
  - `docs/plans/gh-600-domain-3-plan.md` — this durable plan artifact.
  - `.github/instructions/state-persistence.instructions.md` — path-scoped state/persistence rules.
  - `.github/skills/session-state-recovery/SKILL.md` — session/log recovery playbook.
  - `.github/workflows/durable-state.yml` — cross-job handoff artifact + job summary (least privilege).
  - `scripts/session-state.mjs` + `scripts/session-state.test.mjs` — session state, checkpoints,
    drift detection, repository port, tests.
  - `scripts/a11y-check.mjs` / `.github/workflows/accessibility.yml` — axe verdict written to
    `$GITHUB_STEP_SUMMARY` (durable audit of the existing gate; local behavior unchanged).
  - `README.md` — Domain 3 row, badge `1--2` → `1--3`, roadmap checkbox, test command.

## Boundaries

- **Touched:** the files above.
- **Forbidden:** `index.html`, `walk/walk.html`, `style.css`, `script.js`, `now.md`, `now.es.md`
  (no site-visible change ⇒ no new content-level axe review), `.github/copilot-instructions.md`
  (Domain 1 contract), `docs/ruleset.json` / `docs/ruleset-ui.md` (no ruleset change), and any
  credential.

## Steps

1. **Branch Isolation:** `feat/domain-3-memory-state-and-execution` from `chat` (the live site is
   served from `master`, and `chat` is ahead and unmerged — basing on `chat` keeps both PRs linear).
2. **Durable State Demo (JS):** add `session-state.mjs` (snapshot, checkpoint append, drift
   detection, stable session id, in-memory repository, `recordCheckpoint`) and `node:test` tests.
3. **Path-Scoped Instructions:** add `state-persistence.instructions.md` targeting workflows, docs
   and scripts.
4. **Durable Handoff Workflow:** add `durable-state.yml` — compute state, upload an artifact, write
   a job summary so downstream jobs/agents resume from an artifact, not chat memory.
5. **Session Recovery Skill:** add `session-state-recovery/SKILL.md` covering `~/.copilot/` layout,
   `events.jsonl`, resume detection and context-drift recovery.
6. **Guide + SDK Examples:** author the Domain 3 guide and the TS/Python resume examples.
7. **Durable axe verdict:** have `a11y-check.mjs` write its pass/violation summary to
   `$GITHUB_STEP_SUMMARY` when set (no-op locally); add `concurrency` + the env var to
   `accessibility.yml`. Required check context `axe-core` and triggers unchanged.
8. **README:** mark Domain 3 implemented with links, tick the roadmap item, document the test command.
9. **Validation:** commands below; YAML parses; axe gate still green.
10. **Publish:** open a PR using `.github/pull_request_template.md`.

## Validation Criteria

- `node --test scripts/session-state.test.mjs` passes (13 tests).
- `node --check scripts/session-state.mjs` and `node --check scripts/a11y-check.mjs` pass.
- Both workflow files parse: `python3 -c "import yaml; yaml.safe_load(open('<file>'))"`.
- `node scripts/a11y-check.mjs` (site on :8888) still reports **0 violations** on both pages —
  the gate must not regress.
- `prefers-reduced-motion: reduce` behavior unchanged (no site file touched).
- `durable-state.yml` uses least-privilege `permissions: contents: read` and
  `cancel-in-progress: true`.
- Working tree contains only the artifacts above; no secrets staged.
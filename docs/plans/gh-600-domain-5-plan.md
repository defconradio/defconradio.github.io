# Agent Plan: GH-600 Domain 5 Multi-Agent Coordination

## Goal

Implement GH-600 Domain 5 ("Orchestrate Multi-Agent Coordination") in
`defconradio.github.io` so the repository demonstrates *how* several agents work on one task without
stepping on each other — and how their results are combined into a single, auditable verdict.

This mirrors the Domain 1–4 pattern already merged here: a domain guide, a path-scoped instruction
file, a reusable skill, a least-privilege workflow, and a pure JS slice with `node:test` coverage
(this static site has no build system or `package.json`).

## Scope & Autonomy Level

- **Autonomy Level:** Medium–High (new workflow, agents, skill, instructions, docs, and a bounded
  dependency-free module with tests; no site-visible change, no change to existing behavior, no
  change to the required check contexts).
- **Inputs:** GH-600 Domain 5 requirements (study guide §6), the matrix/`needs`/artifact/concurrency
  patterns, and the Domain 1–4 conventions already in this repository.
- **Outputs:**
  - `docs/GH-600-Domain-5-Multi-Agent-Guide.md` — domain reference guide.
  - `docs/plans/gh-600-domain-5-plan.md` — this durable plan artifact.
  - `.github/instructions/multi-agent-coordination.instructions.md` — path-scoped rules.
  - `.github/skills/multi-agent-handoff/SKILL.md` — coordination playbook.
  - `.github/agents/coordination-orchestrator.agent.md` — orchestrator profile (`read`, `search`, `agent`).
  - `.github/agents/repo-auditor.agent.md` — read-only auditor profile (`read`, `search`).
  - `.github/agents/a11y-reviewer.agent.md` — gains the `HANDOFF_STATUS:` contract.
  - `.github/workflows/orchestration.yml` — matrix specialists + `needs` consolidation.
  - `scripts/orchestration.mjs` + `scripts/orchestration.test.mjs` — pure coordination slice.
  - `scripts/orchestrate.mjs` — the only IO seam (handoff JSON → consolidated report).
  - `README.md` — Domain 5 row, badge `1--4` → `1--5`, roadmap checkbox, test command.

## Boundaries

- **Touched:** the files above, plus `.github/workflows/evaluation.yml` (add the Domain 5 slice to
  the existing quality gate so the new code is covered by an existing check).
- **Forbidden:** `index.html`, `walk/walk.html`, `style.css`, `script.js`, `now.md`, `now.es.md`
  (no site-visible change ⇒ no new content-level axe review), `docs/ruleset.json` (no new required
  check — the orchestration workflow is advisory so it cannot deadlock merges), and any credential.
- **No secrets:** the workflow does not invoke the Copilot CLI, so no token is required; the
  documented CLI variant is commented out and reads `secrets.PERSONAL_ACCESS_TOKEN`.

## Steps

1. **Branch isolation:** `feat/domain-5-multi-agent-coordination` from `origin/master` (verified
   current — it already contains the Domain 4 and Dependabot merges that local `master` lacks).
2. **Pure slice:** `scripts/orchestration.mjs` — roles, disjoint-ownership verification,
   concurrency group, orchestration plan, handoff validation, deterministic consolidation, report.
3. **IO seam:** `scripts/orchestrate.mjs` — reads `handoff/*.json`, writes the report, appends to
   `$GITHUB_STEP_SUMMARY`, exits non-zero on missing/blocked evidence.
4. **Tests:** `scripts/orchestration.test.mjs` (`node:test`, deterministic, no clock/randomness).
5. **Workflow:** `orchestration.yml` — matrix `role: [reviewer, auditor, verifier]` with
   `fail-fast: false`, per-role artifact upload (`if-no-files-found: error`), and a `consolidate`
   job with `needs: [specialist]` + `if: always()`.
6. **Agents & skill & instructions:** orchestrator, auditor, reviewer handoff contract, the
   handoff playbook, and the path-scoped coordination rules.
7. **Docs:** the Domain 5 guide and this plan.
8. **README:** mark Domain 5 implemented, bump the badge, tick the roadmap item, document the test.
9. **Validation:** commands below; YAML parses; axe gate still green.
10. **Publish:** open a PR using `.github/pull_request_template.md`.

## Validation Criteria

- `node --test scripts/orchestration.test.mjs` passes (17 tests).
- `node --test scripts/session-state.test.mjs scripts/evaluation.test.mjs` still passes (20 tests).
- `node --check` passes for `scripts/orchestration.mjs`, `scripts/orchestrate.mjs`, and `script.js`.
- `.github/workflows/orchestration.yml` parses and declares `cancel-in-progress: true`, an explicit
  `permissions: contents: read`, and `consolidate.needs: [specialist]`.
- `node scripts/orchestrate.mjs --dir <tmp>` exits 1 when a role's handoff is missing and 0 when all
  three are `passed`.
- `findOwnershipConflicts()` returns `[]` — no two roles own the same path.
- `node scripts/a11y-check.mjs` (site on `:8888`) still reports **0 violations** on both pages.
- Working tree contains only the artifacts above; no secrets staged.

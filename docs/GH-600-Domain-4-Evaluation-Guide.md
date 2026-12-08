# GH-600 Domain 4: Evaluation, Error Analysis & Tuning Guide

> **Target Profile:** `defconradio`
> **Standard:** GH-600: Developing in Agentic AI Systems — Domain 4 (Evaluation, Error Analysis, and Tuning)
> **Applicable Repository:** `defconradio/defconradio.github.io` (static GH Pages site, no build step)
> **Reference implementation:** `defconradio/KMP-scaffold` (`docs/GH-600-Domain-4-Evaluation-Guide.md`)
> **Reference:** [GH-600 Public Study Guide gist](https://gist.github.com/defconradio/e4941d7577cbd1e2a1b0ccf346515f74)

This guide covers **Domain 4** of the GH-600 Agentic AI Systems study guide for this static GitHub
Pages site: how an agent run is evaluated on real signals, how failures are traced to a root cause,
and which lever to tune first. Domain 1 established the SDLC and instructions, Domain 2 wired up
tools and the axe-core environment, Domain 3 added resumable state and drift detection. Domain 4 is
what proves whether a change actually worked.

---

## 1. Core Philosophy: Evidence, Not Opinion

An agent saying "done" is not evidence. A passing `axe-core` scan, a green `node --test` run, a
clean CodeQL report, and an uploaded workflow artifact are evidence. Domain 4 replaces judgement
calls with signals a reviewer can independently inspect.

Three rules follow from that:

1. **No signal, no evaluation.** If a claim cannot be traced to an artifact or command output, it
   stays an opinion.
2. **Missing evidence is a failure.** An expected report that is absent must fail loudly
   (`if-no-files-found: error`), never pass silently.
3. **Tune the cheapest lever first.** Most failures are environment, workflow, or instruction
   problems, not model problems.

---

## 2. Evaluation Signals

Each signal is a proof source and is modelled by `EvaluationSignal` in
[`scripts/evaluation.mjs`](../scripts/evaluation.mjs).

| Signal | What it proves | Where it comes from here |
|---|---|---|
| `TESTS` | Behavior & accessibility still work | `node scripts/a11y-check.mjs` (`axe-core`) + `node --test scripts/*.test.mjs` |
| `LINT_TYPECHECK` | JS syntax & HTML tag balance are valid | `node --check` via `.github/workflows/evaluation.yml` |
| `CODE_SCANNING` | No known JS vulnerability patterns | `.github/workflows/codeql.yml` (`javascript-typescript`) |
| `SECRET_SCANNING` | No leaked credentials | GitHub-native secret scanning |
| `DEPENDENCY_REVIEW` | Workflow dependency risk is reviewed | `.github/dependabot.yml` (`github-actions`) |
| `WORKFLOW_LOGS` | What the run actually executed | GitHub Actions run logs |
| `WORKFLOW_ARTIFACTS` | Files the run produced | `evaluation-report` + `durable-state-*` artifacts |
| `SESSION_LOGS` | What the agent did and why | Copilot session logs (see Domain 3) |
| `PR_REVIEW` | A human validated the change | PR review threads + `.github/pull_request_template.md` |
| `AUDIT_LOGS` | Administrative trail | `docs/ruleset.json` + branch protection audit log |

### Signal coverage in this repository

| Signal | Status | Evidence |
|---|---|---|
| `TESTS` | ✅ | `.github/workflows/accessibility.yml` (`axe-core`) + `.github/workflows/evaluation.yml` (`node --test`) |
| `LINT_TYPECHECK` | ✅ | `.github/workflows/evaluation.yml` → `quality-gate.yml` (`node --check`) |
| `CODE_SCANNING` | ✅ | `.github/workflows/codeql.yml` (`javascript-typescript`, `build-mode: none`) |
| `SECRET_SCANNING` | ✅ | GitHub-native secret scanning |
| `DEPENDENCY_REVIEW` | ✅ | `.github/dependabot.yml` (`github-actions`) |
| `WORKFLOW_LOGS` | ✅ | Every Actions run |
| `WORKFLOW_ARTIFACTS` | ✅ | `evaluation-report` (`if-no-files-found: error`), `durable-state-*` |
| `SESSION_LOGS` | ✅ | Domain 3 conventions ([`docs/GH-600-Domain-3-Memory-State-Guide.md`](./GH-600-Domain-3-Memory-State-Guide.md)) |
| `PR_REVIEW` | ✅ | `.github/pull_request_template.md` + `docs/ruleset.json` |
| `AUDIT_LOGS` | ✅ | `docs/ruleset.json` |

---

## 3. Root Cause Table

`diagnoseRootCause()` in [`scripts/evaluation.mjs`](../scripts/evaluation.mjs) is the executable
form of this table: a symptom maps deterministically to a cause, a tuning lever, and a concrete fix.

| Symptom | Cause | Lever | Fix |
|---|---|---|---|
| Edits wrong files | scope too broad | `TOOL_SCOPE` | narrow tools, add path-scoped instructions |
| Cannot install deps | missing setup | `SETUP_ENVIRONMENT` | fix setup steps / package auth |
| Cannot reach a service | external access | `SETUP_ENVIRONMENT` | check MCP config, secret, firewall |
| Repeats work | missing durable state | `MEMORY_STATE` | persist an artifact or session state |
| Asks questions in CI | interactive prompt | `WORKFLOW` | run non-interactively (`--no-ask-user`) |
| Stale style | stale context | `INSTRUCTIONS` | update instructions/memory, re-verify branch |
| Agents conflict | shared branch | `WORKFLOW` | disjoint ownership, concurrency control |
| Blocked after push | approval needed | `WORKFLOW` | "Approve and run workflows" |
| Artifact missing | wrong path/retention | `WORKFLOW` | fix path, use `if-no-files-found: error` |

---

## 4. Tuning Levers & Precedence

Tune in this order and stop at the first lever that explains the failure:

`PROMPT_TASK` → `INSTRUCTIONS` → `TOOL_SCOPE` → `SETUP_ENVIRONMENT` → `WORKFLOW` → `REPO_STATE` →
`MEMORY_STATE` → **`MODEL_CHOICE`**

`TUNING_LEVER_ORDER` in [`scripts/evaluation.mjs`](../scripts/evaluation.mjs) encodes this exact
order. `evaluateRun()` de-duplicates recommendations by lever and sorts them by
`TUNING_LEVER_ORDER` so the cheapest, highest-leverage fix is always first and `MODEL_CHOICE` stays
last.

---

## 5. Artifact & Audit Evaluation

Everything an evaluator needs must outlive the run:

- **Job summary** — `.github/actions/evaluate/action.yml` appends `evaluation/report.md` to
  `$GITHUB_STEP_SUMMARY`, so the verdict is readable without downloading anything.
- **Artifact** — `evaluation/` is uploaded as `evaluation-report` with `if-no-files-found: error`,
  so a run that produces no evidence fails rather than passing quietly.
- **PR comment** — when `apagar_comment: true`, the report is posted on the PR with plain `gh pr
  comment` (non-fatal if permissions are restricted).
- **Keyed record** — `recordEvaluation(repo, { key: 'branch@shortSha', ... })` mirrors the Domain 3
  convention so a later run can compare against the previous snapshot via `repo.latest(key)`.

### Promoting the gate to a required check

`axe-core` is already required in [`docs/ruleset.json`](./ruleset.json). The evaluation gate is
advisory until promoted: add `quality-gate / quality-gate` to `required_status_checks` in
[`docs/ruleset.json`](./ruleset.json) if you want JS syntax/test failures to block merges alongside
`axe-core`.

---

## 6. The Executable Slice (JS, zero dependencies)

Just like Domain 3, this static site has no build system or `package.json`, so the Kotlin slice in
`KMP-scaffold` is ported to a pure ES module tested with Node's built-in `node:test`:

| Concern | Kotlin (`KMP-scaffold`) | JavaScript (here) |
|---|---|---|
| Signals, levers, signatures | `EvaluationModels.kt` | `EvaluationSignal`, `TuningLever`, `FailureSignature`, `RootCause` in `scripts/evaluation.mjs` |
| Root-cause table | `DiagnoseRootCauseUseCase` | `diagnoseRootCause()` |
| Run evaluation + precedence | `EvaluateRunUseCase` | `evaluateRun()` |
| Durable keyed record | `RecordEvaluationUseCase` + `InMemoryEvaluationRecordRepository` | `recordEvaluation()` + `createInMemoryEvaluationRecordRepository()` |
| Tests | `EvaluationTest.kt` | `scripts/evaluation.test.mjs` (`node:test`) |

```js
import {
  EvaluationSignal,
  FailureSignature,
  createInMemoryEvaluationRecordRepository,
  recordEvaluation,
} from './scripts/evaluation.mjs';

const repo = createInMemoryEvaluationRecordRepository();
const record = recordEvaluation(repo, {
  key: 'feat/x@abc1234',
  signals: [{ signal: EvaluationSignal.TESTS, passed: false, detail: '1 axe violation' }],
  symptoms: [FailureSignature.STALE_STYLE],
  recordedAtEpochMillis: 1000,
});
// A later run can compare:
const previous = repo.latest('feat/x@abc1234');
```

---

## 7. Repository Implementation Map

```text
defconradio.github.io/
├── .github/
│   ├── actions/
│   │   └── evaluate/
│   │       └── action.yml                        # Tool-agnostic composite quality gate
│   ├── instructions/
│   │   └── evaluation-tuning.instructions.md     # Evaluation/tuning rules for gate & slice
│   ├── skills/
│   │   └── root-cause-triage/
│   │       └── SKILL.md                          # Symptom → cause → lever playbook
│   ├── workflows/
│   │   ├── accessibility.yml                     # Required axe-core gate + job summary
│   │   ├── evaluation.yml                        # Wires quality-gate.yml (JS syntax + node:test)
│   │   ├── quality-gate.yml                      # Reusable workflow entry point
│   │   └── codeql.yml                            # Code scanning signal (javascript-typescript)
│   └── dependabot.yml                            # Dependency review signal (github-actions)
├── docs/
│   ├── GH-600-Domain-4-Evaluation-Guide.md       # This guide
│   └── ruleset.json                              # Required status check (`axe-core`)
└── scripts/
    ├── evaluation.mjs                            # Signals, levers, root-cause table, report, record
    └── evaluation.test.mjs                       # Deterministic node:test suite
```

---

## 8. Validation

```bash
# Domain 4 + Domain 3 pure-JS unit tests (zero dependencies)
node --test scripts/evaluation.test.mjs scripts/session-state.test.mjs

# JS syntax checks
node --check script.js && node --check i18n.js && node --check scripts/evaluation.mjs

# Workflow / action / Dependabot YAML sanity
python3 -c "import yaml,glob; [yaml.safe_load(open(f)) for f in glob.glob('.github/workflows/*.yml')+['.github/actions/evaluate/action.yml','.github/dependabot.yml']]"
```

Domain purity for this slice: [`scripts/evaluation.mjs`](../scripts/evaluation.mjs) imports nothing
— no `fs`, no `process`, no network — so it runs identically locally and in CI.

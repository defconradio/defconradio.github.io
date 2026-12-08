# GH-600 Domain 5: Orchestrate Multi-Agent Coordination Guide

> **Target Profile:** `defconradio`
> **Standard:** GH-600: Developing in Agentic AI Systems — Domain 5 (Orchestrate Multi-Agent Coordination)
> **Applicable Repository:** `defconradio/defconradio.github.io` (static GH Pages site, no build step)
> **Reference implementation:** `defconradio/KMP-scaffold` / `defconradio/apagar-org` (`docs/GH-600-Domain-4-Evaluation-Guide.md`, Kotlin slices)
> **Reference:** [GH-600 Public Study Guide gist](https://gist.github.com/defconradio/e4941d7577cbd1e2a1b0ccf346515f74)

Domain 1 established the SDLC and the instructions, Domain 2 wired up tools and the axe-core
environment, Domain 3 added resumable state and drift detection, Domain 4 proved whether a change
worked. **Domain 5 is the question that follows**: when more than one agent works on the same task,
how do they avoid stepping on each other, and how does a human audit what they produced together?

---

## 1. Core Philosophy: Parallel, Disjoint, Auditable

Multi-agent coordination is a *cost*, not a feature. Three rules keep it honest:

1. **Split only genuinely parallel work.** If the task is sequential, or two roles must touch the
   same file, one bounded agent is better than a fake pipeline.
2. **One writer per path.** Ownership must be disjoint before agents start; overlap is a design bug,
   not a merge-time inconvenience.
3. **Hand off through artifacts.** A result that exists only inside an agent's chat is not a handoff
   — it cannot be reviewed, replayed, or audited.

---

## 2. When to Split — and When Not To

| Split when | Stay single-agent when |
|---|---|
| Work divides cleanly by area | The task is inherently sequential |
| Roles have different expertise or tools | Two roles must edit the same files |
| Outputs merge and review independently | The handoff format is unclear |
| Coordination is cheaper than serial work | Integration/review cost dominates |

**Coordination patterns**

| Pattern | Shape | Use |
|---|---|---|
| Coordinator/worker | one planner + bounded workers | planning is separable from execution |
| Reviewer/verifier | one implements, another checks | independent verification is required |
| Pipeline | plan → implement → review → consolidate | strictly ordered stages |
| Matrix | one job definition, many roles (`matrix.role`) | roles differ only by input |
| `/fleet` | CLI decomposes into subagents | local, parallel, same repository |

This repository uses **matrix + `needs`**: three specialists run in parallel, one consolidation job
waits for all of them.

---

## 3. Disjoint Ownership Instead of Shared Branches

| Role | Owned paths | Tools | Why |
|---|---|---|---|
| `reviewer` | `index.html`, `walk/**`, `style.css`, `script.js`, `i18n.js` | `read`, `search` | user-facing a11y invariants |
| `auditor` | `.github/**`, `docs/**` | `read`, `search` | permissions, ruleset, least privilege |
| `verifier` | `scripts/**`, `serve.py` | `read`, `search`, `execute` | runs the deterministic test/syntax gate |
| `consolidate` | _(none)_ | `read` | waits on `needs`, merges artifacts |

Because the areas are disjoint, the roles can run concurrently on one branch without ever writing
the same file. `pathsOverlap()` and `findOwnershipConflicts()` in
[`scripts/orchestration.mjs`](../scripts/orchestration.mjs) make that an executable check rather
than a convention someone has to remember:

```js
import { findOwnershipConflicts } from './scripts/orchestration.mjs';
findOwnershipConflicts(); // [] — no two roles claim the same path
```

A new role is only added once it has a disjoint area. If the "area" is really the same files, the
answer is to keep one agent.

---

## 4. Ordering, Handoff, and Consolidation

```mermaid
flowchart LR
  T[task] --> M{{matrix: reviewer, auditor, verifier}}
  M -->|handoff/reviewer.json| A1[artifact handoff-reviewer]
  M -->|handoff/auditor.json| A2[artifact handoff-auditor]
  M -->|handoff/verifier.json| A3[artifact handoff-verifier]
  A1 --> C[consolidate - needs: specialist]
  A2 --> C
  A3 --> C
  C --> R[orchestration/report.md + job summary]
```

- **Parallelism** comes from `strategy.matrix` with `fail-fast: false`, so one blocked role does not
  cancel the evidence the others produced.
- **Ordering** comes from `needs: [specialist]` — consolidation cannot start early, and it declares
  no `matrix` of its own, so it appears exactly once.
- **Handoff** is a file: each specialist writes `handoff/<role>.json`, uploads it as an artifact
  (`if-no-files-found: error`), and appends it to `$GITHUB_STEP_SUMMARY`.
- **Consolidation** downloads every handoff (`pattern: handoff-*`, `merge-multiple: true`) and runs
  `node scripts/orchestrate.mjs`, which merges them into `orchestration/report.md`.

`consolidate` runs with `if: ${{ always() }}`. That is deliberate: **a missing handoff must fail
loudly**. If a specialist job is skipped or dies before uploading, consolidation still runs and
reports `missing` — the same "missing evidence is a failure" rule Domain 4 applies to artifacts.

```yaml
  consolidate:
    needs: [specialist]
    if: ${{ always() }}
```

---

## 5. Conflict Prevention and Overlap Control

Several agents pushing to **one PR branch** each trigger their own validation run. Two controls:

**Latest result is enough — cancel stale runs:**

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.head_ref || github.run_id }}
  cancel-in-progress: true
```

`github.workflow` keeps this workflow from cancelling unrelated ones; `github.head_ref` groups by
PR source branch; `github.run_id` is the fallback when there is no head ref (for example
`workflow_dispatch`). `concurrencyGroupFor()` in [`scripts/orchestration.mjs`](../scripts/orchestration.mjs)
encodes exactly that rule and is covered by tests.

**Every run must happen — queue instead:**

```yaml
concurrency:
  group: production-agent-work
  queue: max
```

Never combine `queue: max` with `cancel-in-progress: true` — they contradict each other.

Beyond concurrency: separate branches for non-coordinated work, `needs` for ordering, artifacts for
state, and required checks plus review before merge (`docs/ruleset.json`). The failure mode to
avoid is two agents reverting each other's commits on a shared branch.

---

## 6. Handoff Artifacts: Strong vs Weak

| Strong handoff | Why |
|---|---|
| `handoff/<role>.json` | machine-readable status, findings, evidence |
| `orchestration/report.md` | the consolidated verdict, uploadable and reviewable |
| workflow artifact | survives the run, auditable later |
| `$GITHUB_STEP_SUMMARY` | readable without downloading anything |
| PR comment / review | the decision lives where review happens |

| Weak handoff | Why it fails |
|---|---|
| "the first agent told the second agent in chat" | invisible to reviewers, unreplayable, unauditable |
| a status buried in session memory | dies with the session; no artifact trail |
| a shared mutable file without a single writer | agents clobber each other |

---

## 7. The Executable Slice (JS, zero dependencies)

This repository has no build system and no `package.json`, so the coordination logic is a pure ES
module tested with Node's built-in `node:test` — the same approach as Domains 3 and 4:

| Concern | Domain 4/Counterpart | JavaScript (here) |
|---|---|---|
| Roles, ownership, concurrency rule | workflow YAML spread across files | `AgentRole`, `ROLE_PROFILES`, `concurrencyGroupFor()` |
| Conflict detection | reviewer judgement | `pathsOverlap()`, `findOwnershipConflicts()` |
| Orchestration plan | `needs` / `matrix` in YAML | `planOrchestration()` |
| Durable handoff | artifact JSON | `createHandoff()`, `validateHandoff()` |
| Consolidation | a human reading three jobs | `consolidateHandoffs()`, `renderConsolidationReport()` |
| IO seam | composite action writing reports | `scripts/orchestrate.mjs` |
| Tests | `EvaluationTest.kt` | `scripts/orchestration.test.mjs` (`node:test`) |

```js
import {
  AgentRole,
  HandoffStatus,
  createHandoff,
  consolidateHandoffs,
  findOwnershipConflicts,
  planOrchestration,
} from './scripts/orchestration.mjs';

findOwnershipConflicts();                     // [] — no shared paths
planOrchestration({ task: 'review PR #42' }); // specialists parallel, consolidate needs all three

const result = consolidateHandoffs([
  createHandoff({ role: AgentRole.REVIEWER, task: 't', status: HandoffStatus.PASSED, summary: 'no regressions' }),
  createHandoff({ role: AgentRole.AUDITOR, task: 't', status: HandoffStatus.PASSED, summary: 'least privilege kept' }),
  // verifier never reported -> consolidation is NOT ok
]);
result.ok;      // false
result.missing; // ['verifier']
```

The slice is IO-free by design: `scripts/orchestration.mjs` imports nothing — no `fs`, no `process`,
no network — so it runs identically locally and in CI. `scripts/orchestrate.mjs` is the single IO
seam, exactly as `.github/actions/evaluate/action.yml` is for Domain 4.

---

## 8. Repository Implementation Map

```text
defconradio.github.io/
├── .github/
│   ├── agents/
│   │   ├── a11y-reviewer.agent.md               # reviewer role (read, search) + HANDOFF_STATUS
│   │   ├── coordination-orchestrator.agent.md   # orchestrator (read, search, agent)
│   │   └── repo-auditor.agent.md                # auditor role (read, search)
│   ├── instructions/
│   │   └── multi-agent-coordination.instructions.md   # ownership/handoff/overlap rules
│   ├── skills/
│   │   └── multi-agent-handoff/
│   │       └── SKILL.md                         # split → own → hand off → consolidate
│   └── workflows/
│       ├── orchestration.yml                    # matrix specialists + needs consolidation
│       └── evaluation.yml                       # existing gate now also runs the Domain 5 slice
├── docs/
│   ├── plans/
│   │   └── gh-600-domain-5-plan.md              # Durable plan artifact
│   └── GH-600-Domain-5-Multi-Agent-Guide.md     # This guide
└── scripts/
    ├── orchestration.mjs                        # Pure slice: roles, ownership, plan, consolidate
    ├── orchestration.test.mjs                   # Deterministic node:test suite
    └── orchestrate.mjs                          # IO seam: handoff JSON -> consolidated report
```

---

## 9. Validation

```bash
# Domain 5 slice (17 tests)
node --test scripts/orchestration.test.mjs

# Domains 3 + 4 slices must stay green
node --test scripts/session-state.test.mjs scripts/evaluation.test.mjs

# Syntax
node --check scripts/orchestration.mjs && node --check scripts/orchestrate.mjs

# Workflow / instructions / skill YAML+frontmatter sanity
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/orchestration.yml'))"

# Missing evidence fails loudly (exit 1), complete evidence passes (exit 0)
mkdir -p /tmp/handoff && node scripts/orchestrate.mjs --dir /tmp/handoff --out /tmp/report.md

# axe-core gate unchanged: 0 violations on both pages with the site served on :8888
node scripts/a11y-check.mjs
```

**Domain 5 traps to remember:** multi-agent is not automatically better · `needs` orders work while
artifacts carry it · `matrix.role` selects the specialist input, not a new workflow ·
`cancel-in-progress: true` is for when only the newest run matters · never combine `queue: max` with
`cancel-in-progress: true` · a role with no handoff artifact is a failure, not a pass.

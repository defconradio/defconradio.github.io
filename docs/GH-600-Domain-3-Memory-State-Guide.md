# GH-600 Domain 3: Manage Memory, State & Execution Guide

> **Target Profile:** `defconradio`
> **Standard:** GH-600: Developing in Agentic AI Systems — Domain 3 (Manage Memory, State, and Execution)
> **Applicable Repository:** `defconradio/defconradio.github.io` (static JS site, no build step)
> **Reference implementation:** `defconradio/apagar-org` (Kotlin), branch `feat/domain-3-memory-state-and-execution`
> **Reference:** [GH-600 Public Study Guide §4](https://gist.github.com/defconradio/e4941d7577cbd1e2a1b0ccf346515f74#4-domain-3-manage-memory-state-and-execution)

---

## 1. Core Philosophy: Continuity Without Hidden State

Domain 3 is about continuity: **what the agent knows now, what persists, what can be resumed, and
how stale context is detected**. The fail-safe default is to keep state in *durable, auditable*
GitHub artifacts rather than in hidden session context, and to **re-verify before acting** on
anything remembered.

| Rule | Meaning |
|---|---|
| Memory is not secret storage | Never put credentials, tokens, or PII into memory or state. |
| Session persistence ≠ Copilot Memory | Resumable execution and reusable facts/preferences are different stores. |
| Verify before you trust | Stale memory must be checked against the current branch/ref. |

Choose the **durable** store whenever state must be auditable or handed to a human or another
agent: PR description, issue comment, workflow artifact, job summary, commit, check run.

---

## 2. Memory Types

| Type | Use | Lifetime |
|---|---|---|
| Short-term context | Current prompt / turn | Ephemeral |
| Copilot Memory | Reusable repository facts and user preferences | Long-lived |
| Session state | Resumable agent execution | Until deleted |
| External durable state | PRs, issues, artifacts, logs, files | Auditable, indefinite |

---

## 3. The Executable Slice (JS, zero dependencies)

This repository has no build system and no `package.json`, so the slice that apagar-org implements
in Kotlin (`SessionState.kt` / `DetectContextDriftUseCase.kt` + Gradle tests) is implemented as a
pure ES module run by Node's built-in test runner:

| Concern | Kotlin (apagar-org) | JavaScript (here) |
|---|---|---|
| Snapshot model | `SessionState` data class | `createSessionState()` |
| Write side of resume | `RecordSessionCheckpointUseCase` | `recordCheckpoint()` |
| Drift detection | `DetectContextDriftUseCase` | `detectContextDrift()` |
| Port | `SessionStateRepository` interface | `createInMemorySessionStateRepository()` |
| Tests | `shared/src/commonTest/.../SessionStateTest.kt` | `scripts/session-state.test.mjs` (`node:test`) |

`detectContextDrift(captured, current)` compares branch, commit SHA and memory revision and returns
`{ driftDetected, reasons }`. Any reason set means: re-read files, re-check the ref, re-run
validation before continuing.

Run the suite:

```bash
node --test scripts/session-state.test.mjs   # 13 tests
node --check scripts/session-state.mjs
```

---

## 4. Copilot CLI Logs & Session State

Default root `~/.copilot/`: `session-state/<id>/events.jsonl`, `session-store.db`,
`logs/process-{timestamp}-{pid}.log`, `mcp-config.json`, `settings.json`. `COPILOT_HOME` relocates
the config/state root; `COPILOT_CACHE_HOME` relocates cache.

### Reading CLI logs (checklist)

1. Count unique session IDs; note reused ids (reuse ⇒ resume).
2. Look for `--resume`, `--continue`, `/resume`, or `resume=true`.
3. Look for `session-state/<id>/events.jsonl`.
4. Look for `Visual Studio Code connected` / `/ide`.
5. Look for MCP config load lines — and disable flags (`--disable-builtin-mcps`).
6. Look for tool calls: `read`, `search`, `edit`, `execute`.

The full playbook ships as the skill
[`.github/skills/session-state-recovery/SKILL.md`](../.github/skills/session-state-recovery/SKILL.md).

---

## 5. SDK Session Persistence

A stable `sessionId` enables resume; snippets live in
[`docs/examples/sdk-session-persistence.md`](./examples/sdk-session-persistence.md). Remember:

- Provider / API keys are **not** persisted.
- In-memory tool state is **not** persisted.
- `disconnect()` keeps session data; `deleteSession()` permanently deletes it.

---

## 6. Context Drift

**Causes:** stale memory · old instructions · repository changed after task start · multiple agents
editing the same files · a missing handoff artifact · the wrong session resumed.

**Fixes:** re-read files · check the current branch/ref · store handoff notes in a PR/artifact ·
update instructions or memory · re-run tests/scans · use branch isolation.

In apagar-org this is code (`DetectContextDriftUseCase`); here the same logic is
`detectContextDrift()` in [`scripts/session-state.mjs`](../scripts/session-state.mjs), and the
workflow capture below provides the `branch`/`commit` snapshot to compare against.

---

## 7. State Storage Choices

| Need | Store in |
|---|---|
| Continue same SDK/CLI session | session ID / session-state |
| Share a plan between workflow jobs | artifact or job output |
| Preserve a review decision | PR comment / review |
| Preserve a long-term repo convention | instructions or repository memory |
| Preserve an audit trail | PR / session / workflow / audit logs |

**Domain 3 traps:** memory is not secret storage · session persistence ≠ Copilot Memory ·
durable artifacts beat hidden session context · stale memory must be verified against the branch.

---

## 8. Repository Implementation Map

```text
defconradio.github.io/
├── .github/
│   ├── instructions/
│   │   └── state-persistence.instructions.md    # State/memory rules for workflows, docs, scripts
│   ├── skills/
│   │   └── session-state-recovery/
│   │       └── SKILL.md                         # Recover/resume/validate sessions & logs
│   └── workflows/
│       ├── accessibility.yml                    # axe gate + job summary (durable verdict)
│       └── durable-state.yml                    # Cross-job handoff artifact + job summary
├── docs/
│   ├── examples/
│   │   └── sdk-session-persistence.md           # TS/Python resume snippets
│   ├── plans/
│   │   └── gh-600-domain-3-plan.md              # Durable plan artifact
│   └── GH-600-Domain-3-Memory-State-Guide.md    # This guide
└── scripts/
    ├── a11y-check.mjs                           # axe gate (writes $GITHUB_STEP_SUMMARY in CI)
    ├── session-state.mjs                        # SessionState, drift, checkpoint, repository port
    └── session-state.test.mjs                   # Resume + drift tests (node:test)
```

---

## 9. Validation

```bash
node --test scripts/session-state.test.mjs      # Domain 3 slice (13 tests)
node --check scripts/session-state.mjs
node --check scripts/a11y-check.mjs
python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/durable-state.yml'))"
python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/accessibility.yml'))"
node scripts/a11y-check.mjs                     # axe gate, site served on :8888
```

Domain purity for this slice: `scripts/session-state.mjs` imports nothing — no `fs`, no `process`,
no network — so it runs identically on CI and locally.
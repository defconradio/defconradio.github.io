# DEFCON latam

[![accessibility](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml)
[![GH-600 Domains](https://img.shields.io/badge/GH--600%20domains%201--6-%E2%9C%85%20implemented-brightgreen)](https://github.com/defconradio/defconradio.github.io/issues/5)

Personal static site at **[defcon.lat](https://defcon.lat)** — the DEF CON Radio companion
page with a live track ticker, a terminal-style "Now" dialog, and an animated
`walk` scene.

**The `accessibility` badge is the axe-core gate**: it scans every user-facing
page with axe-core in real Chromium and must be green (0 violations) on every
pull request. The required status check `axe-core` is enforced by the repository
ruleset — see [`docs/ruleset.json`](docs/ruleset.json).

## GH-600 Domain Status

| Domain | Status | Repository evidence |
|---|---|---|
| **Domain 1: Prepare Agent Architecture and SDLC Processes** | ✅ Implemented | [Copilot instructions](.github/copilot-instructions.md), [PR template](.github/pull_request_template.md), [CI workflow](.github/workflows/accessibility.yml), [Ruleset](docs/ruleset.json), [Domain 1 guide](docs/GH-600-Domain-1-SDLC-Guide.md) |
| **Domain 2: Implement Tool Use and Environment Interaction** | ✅ Implemented | [A11y reviewer agent](.github/agents/a11y-reviewer.agent.md), [New-page skill](.github/skills/new-page/SKILL.md), [axe gate script](scripts/a11y-check.mjs), [Domain 2 guide](docs/GH-600-Domain-2-Tools-Environment-Guide.md) |
| **Domain 3: Manage Memory, State, and Execution** | ✅ Implemented | [State instructions](.github/instructions/state-persistence.instructions.md), [Session recovery skill](.github/skills/session-state-recovery/SKILL.md), [Durable handoff workflow](.github/workflows/durable-state.yml), [Session state slice](scripts/session-state.mjs), [SDK examples](docs/examples/sdk-session-persistence.md), [Domain 3 guide](docs/GH-600-Domain-3-Memory-State-Guide.md), [Domain 3 plan](docs/plans/gh-600-domain-3-plan.md) |
| **Domain 4: Evaluation, Error Analysis, and Tuning** | ✅ Implemented | [Evaluate action](.github/actions/evaluate/action.yml), [Quality gate workflow](.github/workflows/quality-gate.yml), [Evaluation workflow](.github/workflows/evaluation.yml), [CodeQL workflow](.github/workflows/codeql.yml), [Dependabot](.github/dependabot.yml), [Evaluation instructions](.github/instructions/evaluation-tuning.instructions.md), [Root-cause triage skill](.github/skills/root-cause-triage/SKILL.md), [Evaluation slice](scripts/evaluation.mjs), [Domain 4 guide](docs/GH-600-Domain-4-Evaluation-Guide.md) |
| **Domain 5: Orchestrate Multi-Agent Coordination** | ✅ Implemented | [Orchestration workflow](.github/workflows/orchestration.yml), [Orchestrator agent](.github/agents/coordination-orchestrator.agent.md), [Auditor agent](.github/agents/repo-auditor.agent.md), [Coordination instructions](.github/instructions/multi-agent-coordination.instructions.md), [Handoff skill](.github/skills/multi-agent-handoff/SKILL.md), [Coordination slice](scripts/orchestration.mjs), [Consolidation CLI](scripts/orchestrate.mjs), [Domain 5 guide](docs/GH-600-Domain-5-Multi-Agent-Guide.md), [Domain 5 plan](docs/plans/gh-600-domain-5-plan.md) |
| **Domain 6: Implement Guardrails and Accountability** | ✅ Implemented | [Ruleset](docs/ruleset.json) (2 required checks, 1 approval, strict, maintainer/collaborator bypass), [Hook policy](.github/hooks/pre-tool-policy.json), [Push guardrail](.github/hooks/scripts/pre-tool-policy.sh), [Activity observer](.github/hooks/scripts/post-tool-observe.sh), [Guardrails instructions](.github/instructions/guardrails-accountability.instructions.md), [Recovery skill](.github/skills/stalled-agent-recovery/SKILL.md), [Guardrails slice](scripts/guardrails.mjs), [Control inventory](docs/ruleset.md), [Domain 6 guide](docs/GH-600-Domain-6-Guardrails-Accountability-Guide.md), [Domain 6 plan](docs/plans/gh-600-domain-6-plan.md) |

### Domain 1–6 Todo / Roadmap

- [x] Repository-wide Copilot instructions
- [x] Pull request template with risk notes and validation evidence
- [x] CI axe-core gate with required status check (`axe-core`) enforced by ruleset
- [x] Domain 1 & 2 guides in `docs/`
- [x] Custom a11y reviewer agent (read-only)
- [x] Reusable new-page skill with the accessibility baseline
- [x] Memory/session handoff conventions, durable-state workflow, and resume/drift domain slice (Domain 3)
- [x] Evaluation gate action/workflows, CodeQL, Dependabot, triage skill, and root-cause/tuning slice (Domain 4)
- [x] Multi-agent orchestration: disjoint-ownership matrix, `needs` consolidation, durable handoff artifacts, and coordination slice (Domain 5)
- [x] Repository hooks (preToolUse push guardrail + postToolUse observer), guardrails slice, recovery skill, control inventory, and Domain 6 guide

## Local development

```bash
python3 serve.py                             # http://localhost:8888/ (no caching)
node --check script.js                       # JS syntax
node scripts/a11y-check.mjs                  # the gate CI runs (site must be served)
node --test scripts/session-state.test.mjs   # GH-600 Domain 3 state/drift slice
node --test scripts/evaluation.test.mjs      # GH-600 Domain 4 evaluation/triage slice
node --test scripts/orchestration.test.mjs   # GH-600 Domain 5 coordination slice
node --test scripts/guardrails.test.mjs    # GH-600 Domain 6 guardrails slice
```

## Adding content

Read [`.github/copilot-instructions.md`](.github/copilot-instructions.md) first —
every new visible element must pass axe-core before it is merged. The
click-by-click ruleset setup lives in [`docs/ruleset-ui.md`](docs/ruleset-ui.md).

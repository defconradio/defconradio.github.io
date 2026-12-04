# DEFCON latam

[![accessibility](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml)
[![GH-600 Domains](https://img.shields.io/badge/GH--600%20domains%201--2-%E2%9C%85%20implemented-brightgreen)](https://github.com/defconradio/defconradio.github.io/issues/5)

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
| **Domain 2: Implement Tool Use and Environment Interaction** | ✅ Implemented | [A11y reviewer agent](.github/agents/a11y-reviewer.agent.md), [New-page prompt](.github/prompts/new-page.prompt.md), [axe gate script](scripts/a11y-check.mjs), [Domain 2 guide](docs/GH-600-Domain-2-SDLC-Guide.md) |
| **Domain 3: Manage Memory, State, and Execution** | ⬜ Planned | Session state, resume/continue behavior, durable handoff artifacts |
| **Domain 4: Evaluation, Error Analysis, and Tuning** | ⬜ Planned | Test evidence, scan artifacts, root-cause reports |
| **Domain 5: Orchestrate Multi-Agent Coordination** | ⬜ Planned | Agent handoffs, conflict prevention |
| **Domain 6: Implement Guardrails and Accountability** | 🟡 Partial | [Branch ruleset](docs/ruleset.json) (1 approval, strict status checks, no bypass) — hooks and audit logs pending |

### Domain 1–2 Todo / Roadmap

- [x] Repository-wide Copilot instructions
- [x] Pull request template with risk notes and validation evidence
- [x] CI axe-core gate with required status check (`axe-core`) enforced by ruleset
- [x] Domain 1 & 2 guides in `docs/`
- [x] Custom a11y reviewer agent (read-only)
- [x] Reusable new-page prompt with the accessibility baseline
- [ ] Add memory/session handoff conventions (Domain 3)
- [ ] Add evaluation artifacts and root-cause run reports (Domain 4)
- [ ] Add multi-agent orchestration examples (Domain 5)
- [ ] Add repository hooks and audit logging (Domain 6)

## Local development

```bash
python3 serve.py              # http://localhost:8888/ (no caching)
node --check script.js        # JS syntax
node scripts/a11y-check.mjs   # the gate CI runs (site must be served)
```

## Adding content

Read [`.github/copilot-instructions.md`](.github/copilot-instructions.md) first —
every new visible element must pass axe-core before it is merged. The
click-by-click ruleset setup lives in [`docs/ruleset-ui.md`](docs/ruleset-ui.md).

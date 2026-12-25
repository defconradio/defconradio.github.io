# DEFCON latam

[![accessibility](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/accessibility.yml)
[![Evaluation Gate](https://github.com/defconradio/defconradio.github.io/actions/workflows/evaluation.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/evaluation.yml)
[![Quality Gate](https://github.com/defconradio/defconradio.github.io/actions/workflows/quality-gate.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/quality-gate.yml)
[![CodeQL](https://github.com/defconradio/defconradio.github.io/actions/workflows/codeql.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/codeql.yml)
[![Agent Orchestration](https://github.com/defconradio/defconradio.github.io/actions/workflows/orchestration.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/orchestration.yml)
[![Durable State Handoff](https://github.com/defconradio/defconradio.github.io/actions/workflows/durable-state.yml/badge.svg?branch=master)](https://github.com/defconradio/defconradio.github.io/actions/workflows/durable-state.yml)
[![GH-600 Domains](https://img.shields.io/badge/GH--600%20domains%201--6-%E2%9C%85%20implemented-brightgreen)](https://github.com/defconradio/defconradio.github.io/issues/5)

**The `accessibility` badge is the axe-core gate**: it scans every user-facing
page with axe-core in real Chromium and must be green (0 violations) on every
pull request. The required status checks (`axe-core` and
`quality-gate / quality-gate`) are enforced by the repository ruleset — see
[`docs/ruleset.json`](docs/ruleset.json).

### CI triggers

[Agent Orchestration](.github/workflows/orchestration.yml) and
[Durable State Handoff](.github/workflows/durable-state.yml) run automatically
on pull requests to `master`. To run either on a branch without opening a PR,
select it under **Actions → Run workflow**. This static site has no iOS build
or macOS runner.

## GH-600 Domain Status

| Domain | Status | Repository evidence |
|---|---|---|
| **Domain 1: Prepare Agent Architecture and SDLC Processes** | ✅ Implemented | [Copilot instructions](.github/copilot-instructions.md), [PR template](.github/pull_request_template.md), [CI workflow](.github/workflows/accessibility.yml), [Ruleset](docs/ruleset.json), [Domain 1 guide](docs/GH-600-Domain-1-SDLC-Guide.md) |
| **Domain 2: Implement Tool Use and Environment Interaction** | ✅ Implemented | [A11y reviewer agent](.github/agents/a11y-reviewer.agent.md), [New-page skill](.github/skills/new-page/SKILL.md), [axe gate script](scripts/a11y-check.mjs), [Domain 2 guide](docs/GH-600-Domain-2-Tools-Environment-Guide.md) |
| **Domain 3: Manage Memory, State, and Execution** | ✅ Implemented | [State instructions](.github/instructions/state-persistence.instructions.md), [Session recovery skill](.github/skills/session-state-recovery/SKILL.md), [Durable handoff workflow](.github/workflows/durable-state.yml), [Session state slice](scripts/session-state.mjs), [SDK examples](docs/examples/sdk-session-persistence.md), [Domain 3 guide](docs/GH-600-Domain-3-Memory-State-Guide.md), [Domain 3 plan](docs/plans/gh-600-domain-3-plan.md) |
| **Domain 4: Evaluation, Error Analysis, and Tuning** | ✅ Implemented | [Evaluate action](.github/actions/evaluate/action.yml), [Quality gate workflow](.github/workflows/quality-gate.yml), [Evaluation workflow](.github/workflows/evaluation.yml), [CodeQL workflow](.github/workflows/codeql.yml), [Dependabot](.github/dependabot.yml), [Evaluation instructions](.github/instructions/evaluation-tuning.instructions.md), [Root-cause triage skill](.github/skills/root-cause-triage/SKILL.md), [Evaluation slice](scripts/evaluation.mjs), [Domain 4 guide](docs/GH-600-Domain-4-Evaluation-Guide.md) |
| **Domain 5: Orchestrate Multi-Agent Coordination** | ✅ Implemented | [Orchestration workflow](.github/workflows/orchestration.yml), [Orchestrator agent](.github/agents/coordination-orchestrator.agent.md), [Auditor agent](.github/agents/repo-auditor.agent.md), [Coordination instructions](.github/instructions/multi-agent-coordination.instructions.md), [Handoff skill](.github/skills/multi-agent-handoff/SKILL.md), [Coordination slice](scripts/orchestration.mjs), [Consolidation CLI](scripts/orchestrate.mjs), [Domain 5 guide](docs/GH-600-Domain-5-Multi-Agent-Guide.md), [Domain 5 plan](docs/plans/gh-600-domain-5-plan.md) |
| **Domain 6: Implement Guardrails and Accountability** | ✅ Implemented | [Ruleset](docs/ruleset.json) (2 required checks, 1 approval, strict, maintainer/collaborator bypass), [Hook policy](.github/hooks/pre-tool-policy.json), [Push guardrail](.github/hooks/scripts/pre-tool-policy.sh), [Activity observer](.github/hooks/scripts/post-tool-observe.sh), [Guardrails instructions](.github/instructions/guardrails-accountability.instructions.md), [Recovery skill](.github/skills/stalled-agent-recovery/SKILL.md), [Guardrails slice](scripts/guardrails.mjs), [Control inventory](docs/ruleset.md), [Domain 6 guide](docs/GH-600-Domain-6-Guardrails-Accountability-Guide.md), [Domain 6 plan](docs/plans/gh-600-domain-6-plan.md) |

### GH-600 Domain Todo
- [x] Repository-wide Copilot instructions
- [x] Pull request template with risk notes and validation evidence
- [x] CI axe-core gate with required status check (`axe-core`) enforced by ruleset
- [x] Domain 1 & 2 guides in `docs/`
- [x] Domain 3–6 guides in `docs/` (memory/state, evaluation, orchestration, guardrails)
- [x] Custom a11y reviewer agent (read-only)
- [x] Reusable new-page skill with the accessibility baseline
- [x] Memory/session handoff conventions, durable-state workflow, and resume/drift domain slice (Domain 3)
- [x] Evaluation gate action/workflows, CodeQL, Dependabot, triage skill, and root-cause/tuning slice (Domain 4)
- [x] Multi-agent orchestration: disjoint-ownership matrix, `needs` consolidation, durable handoff artifacts, and coordination slice (Domain 5)
- [x] Repository hooks (preToolUse push guardrail + postToolUse observer), guardrails slice, recovery skill, control inventory, and Domain 6 guide

## Contributing

Thanks for helping. This is a static site with **no build step** — every change is
plain HTML, CSS and JavaScript served straight from `master`.

### Before you start

Read [`.github/copilot-instructions.md`](.github/copilot-instructions.md) first. It
is the single source of truth for content rules, and the accessibility gate is a
hard requirement: **every new text element, image, video, button, dialog or
animation must pass axe-core before the change is considered complete.**

### Adding content

- **The "Now" panel** — the page behind the **Now** button is Markdown:
  [`now.md`](now.md) (English) and [`now.es.md`](now.es.md) (Spanish). Edit those
  files, not the dialog markup.
- **A new page** — use the [`new-page` skill](.github/skills/new-page/SKILL.md).
  It carries the accessibility baseline: `<title>`, one `<h1>` per page, a skip
  link, accessible names on every control, `alt` on every real image, and
  `aria-live` on auto-updating content.
- **UI strings** — translatable copy belongs in [`i18n.js`](i18n.js) (56 keys,
  English and Spanish), not inline in the HTML. Add the key to both locales. The
  terminal chrome in `index.html` (`ls -la`, the prompts, the button labels) is
  already translated that way; follow the same pattern for new copy.
- **Styling** — respect the existing conventions in [`style.css`](style.css):
  animate `transform`/`opacity` only, never override the browser focus ring, and
  honor `@media (prefers-reduced-motion: reduce)` for every animation and video.
- **Register the page** — nothing to do: [`scripts/a11y-check.mjs`](scripts/a11y-check.mjs)
  discovers every `.html` file in the repository, so a new page is scanned as soon
  as it is added. (Keep it out of directories starting with `.`.)

### Pull requests

Open a PR against `master`. The template asks for risk notes and validation
evidence — fill it in honestly rather than ticking boxes you did not run.

Required checks, enforced by the repository ruleset:

| Check | What it does |
|---|---|
| `axe-core` | axe-core (WCAG 2.1 A + AA + best-practice) against every page in real Chromium |
| `quality-gate / quality-gate` | `node --check` on every script plus the `node:test` slices |

Maintainers and collaborators (repository admin/maintain/write) can merge without
waiting for the gate; everyone else needs the checks green and one approving
review. Rulesets and how to inspect them: [`docs/ruleset.md`](docs/ruleset.md),
[`docs/ruleset-ui.md`](docs/ruleset-ui.md), [`docs/ruleset-api.md`](docs/ruleset-api.md).

### Validate locally

```bash
python3 serve.py                             # http://localhost:8888/ (no caching)
node --check script.js                       # JS syntax
node scripts/a11y-check.mjs                  # the gate CI runs (site must be served)
node --test scripts/session-state.test.mjs   # GH-600 Domain 3 state/drift slice
node --test scripts/evaluation.test.mjs      # GH-600 Domain 4 evaluation/triage slice
node --test scripts/orchestration.test.mjs   # GH-600 Domain 5 coordination slice
node --test scripts/guardrails.test.mjs      # GH-600 Domain 6 guardrails slice
```

### Contribution rules

- No secrets, keys, tokens or PII in any file, artifact or job summary.
- Never disable an axe-core rule, a required check, or a guardrail to go green —
  fix the underlying issue instead.
- Do not push directly to `master`; the push guardrail denies it and the ruleset
  requires a pull request.

> **Superseded:** shipped as commit `bd6209a` (merged via PR). Kept as the durable
> record of that task; Domain 3 has its own plan in `gh-600-domain-3-plan.md`.

# Plan: GH-600 Domains 1–2 + accessibility badge (issue #5)

## Goal
Give this repository the same GH-600 Domain 1/2 evidence structure as
`defconradio/apagar-org`, and make the axe-core status badge reflect reality on
`master`.

## Findings
- Issue #5 references two gist guides (Domain 1 & 2) and the apagar-org
  "GH-600 Domain Status" README pattern.
- The `accessibility` badge rendered **"no status" for `branch=master`** because
  `.github/workflows/accessibility.yml` only triggered on `pull_request` — no run
  ever executed on `master`, so the default-branch badge had nothing to read.
- Repo already had Domain 1 pieces (copilot-instructions, CI workflow, ruleset)
  but no README, no PR template, no domain guides, no custom agent/prompt.

## Scope
Files to touch: `README.md`, `.github/workflows/accessibility.yml`,
`.github/pull_request_template.md`, `.github/prompts/new-page.prompt.md`,
`.github/agents/a11y-reviewer.agent.md`, `docs/GH-600-Domain-*.md`,
`docs/plans/` (this file).
Forbidden: `index.html`, `walk/*`, `style.css`, `script.js` — no site-visible
changes in this task (avoids re-running content-level axe review).

## Steps
1. Create branch `feat/gh-600-domains-badge` off `master`.
2. Add `push: branches: [master]` + `workflow_dispatch` triggers to the workflow
   (badge fix; `pull_request` trigger and required context `axe-core` unchanged).
3. Add PR template (risk notes + axe validation evidence), new-page prompt,
   read-only a11y-reviewer agent.
4. Vendor the two gist guides into `docs/`.
5. Rewrite `README.md` with badge, GH-600 domain status table, roadmap.

## Validation criteria
- `python3 -c "import yaml; yaml.safe_load(...)"` passes for the workflow.
- axe gate exit 0 locally (files untouched, must stay green).
- After merge, `https://github.com/.../actions/workflows/accessibility.yml/badge.svg?branch=master`
  reports a real conclusion instead of "no status".
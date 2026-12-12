# Agent Plan: GH-600 Domain 6 Guardrails & Accountability

## Goal

Implement GH-600 Domain 6 ("Implement Guardrails and Accountability") in `defconradio.github.io`
so the repository demonstrates the full control stack: preventive controls that stop an unacceptable
action, detective controls that record it, and corrective controls that recover from it — with the
accountability trail to prove who did what.

The README had Domain 6 marked 🟡 Partial ("hooks and audit logging pending"). This task closes that
gap within what repository files can express; platform-side controls are inventoried and handed a
verification checklist instead of being simulated.

## Scope & Autonomy Level

- **Autonomy Level:** Medium–High (new hooks, agents/skill, instructions, docs, and a bounded
  dependency-free module with tests; no site-visible change; no change to required check contexts;
  `docs/ruleset.json` content unchanged).
- **Inputs:** GH-600 Domain 6 requirements (study guide §7), the Domain 1–5 conventions already in
  this repository, and the verified remote ruleset state.
- **Outputs:**
  - `docs/GH-600-Domain-6-Guardrails-Accountability-Guide.md` — domain reference guide.
  - `docs/plans/gh-600-domain-6-plan.md` — this durable plan artifact.
  - `docs/ruleset.md` — control inventory + platform-settings verification checklist.
  - `.github/hooks/pre-tool-policy.json` — repository hook config (v1).
  - `.github/hooks/scripts/pre-tool-policy.sh` — preToolUse push guardrail (deny/allow decision).
  - `.github/hooks/scripts/post-tool-observe.sh` — postToolUse detective audit line.
  - `.github/instructions/guardrails-accountability.instructions.md` — layered-control rules.
  - `.github/skills/stalled-agent-recovery/SKILL.md` — corrective recovery ladder.
  - `scripts/guardrails.mjs` + `scripts/guardrails.test.mjs` — pure slice + tests.
  - `scripts/enforce-guardrail.mjs` — IO seam (stdin payload → permissionDecision).
  - `README.md` — Domain 6 row 🟡 → ✅, badge `1--5` → `1--6`, roadmap, test command.
  - `.github/workflows/evaluation.yml` — add the Domain 6 slice to the existing quality gate.

## Boundaries

- **Touched:** the files above.
- **Forbidden:** `index.html`, `walk/*`, `style.css`, `script.js`, `now.md`, `now.es.md`
  (no site-visible change ⇒ no new content-level axe review), and any credential/secret in any file,
  artifact, or job summary.
- **`docs/ruleset.json`:** read-only reference — its required contexts (`axe-core`,
  `quality-gate / quality-gate`) and its maintainer/collaborator-only `bypass_actors` are the
  enforcing layer; this task must not weaken them.
- **Platform settings** (secret scanning, environment approvals, audit-log access) are documented in
  `docs/ruleset.md` for the owner to verify — not modified by this task (no admin token available).

## Steps

1. **Branch isolation:** `feat/domain-6-guardrails-accountability` from `origin/master`
   (verified current: `e51deb4`, contains Domains 1–5 + the quality-gate permission fix).
2. **Pure slice:** `scripts/guardrails.mjs` — hook config validation, anchored matcher semantics,
   `git push` extraction, the preToolUse policy (deny protected ref / deny unprovable refspec /
   allow feature branch / fail open), the control-selection table.
3. **IO seam:** `scripts/enforce-guardrail.mjs` — stdin/`--file` payload in, decision JSON out,
   `--check-config` validator mode; always exits 0 for policy decisions.
4. **Hooks:** `.github/hooks/pre-tool-policy.json` (`matcher: bash|powershell`, 30 s timeouts) plus
   the two executable shell scripts; `postToolUse` appends to `$GITHUB_STEP_SUMMARY` or
   `temp/agent-audit.log`.
5. **Tests:** `scripts/guardrails.test.mjs` — pure cases (validation, extraction, policy, control
   selection) plus end-to-end integration through the committed shell script.
6. **Instructions & skill:** layered-control rules; stalled-agent recovery ladder (never bypass).
7. **Docs:** the Domain 6 guide, `docs/ruleset.md` control inventory/checklist, and this plan.
8. **README:** Domain 6 → ✅, badge `1--6`, roadmap ticks, test command; extend `evaluation.yml`.
9. **Validation:** commands below; YAML/JSON/bash syntax; axe gate still green.
10. **Publish:** open a PR using `.github/pull_request_template.md`.

## Validation Criteria

- `node --test scripts/guardrails.test.mjs` passes (21 tests); the full slice suite
  (`session-state` 13 + `evaluation` 7 + `orchestration` 17 + `guardrails` 21) passes: **58/58**.
- `node --check scripts/guardrails.mjs scripts/enforce-guardrail.mjs` passes.
- `bash -n` passes for both hook scripts; both remain executable (`chmod +x`).
- `node scripts/enforce-guardrail.mjs --check-config .github/hooks/pre-tool-policy.json` → `OK`.
- Hook pipeline demos: `git push origin master` → `deny`; bare `git push` → `deny`;
  `git push -u origin feat/*` → `allow`; empty/garbage payload → `allow` with exit 0.
- `.github/hooks/pre-tool-policy.json` parses with `json.load`; all workflows parse with `yaml.safe_load`.
- `node scripts/a11y-check.mjs` (site on `:8888`) reports **0 violations** on both pages —
  no site file is touched.
- `docs/ruleset.json` byte-identical to `origin/master`; no secrets staged; `temp/agent-audit.log`
  stays gitignored.
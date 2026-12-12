# GH-600 Domain 6: Implement Guardrails & Accountability Guide

> **Target Profile:** `defconradio`
> **Standard:** GH-600: Developing in Agentic AI Systems — Domain 6 (Implement Guardrails and Accountability)
> **Applicable Repository:** `defconradio/defconradio.github.io` (static GH Pages site, no build step)
> **Reference implementation:** `defconradio/KMP-scaffold` / `defconradio/apagar-org` (`docs/GH-600-Domain-6-*`), Kotlin slices
> **Reference:** [GH-600 Public Study Guide gist §7](https://gist.github.com/defconradio/e4941d7577cbd1e2a1b0ccf346515f74)

Domain 1 planned, Domain 2 equipped, Domain 3 persisted, Domain 4 measured, Domain 5 coordinated.
**Domain 6 closes the loop: what stops an agent from doing something unacceptable, and what proves
afterwards who did what?** Guardrails keep autonomy safe; accountability makes the safety reviewable.

---

## 1. Core Philosophy: Layers, Not Walls

No single control is trusted with everything. Each layer answers exactly one question:

| Layer | Question it answers | This repository's artifact |
|---|---|---|
| Instructions | *How should the agent behave?* | [copilot-instructions.md](../.github/copilot-instructions.md), path-scoped `*.instructions.md` |
| Tool lists | *What can the agent touch at all?* | `tools:` frontmatter (e.g. reviewers get `read`/`search` only) |
| Hooks | *Can this one action be intercepted?* | `.github/hooks/*.json` + the policy engine below |
| Workflows | *Did the change pass validation?* | `accessibility.yml`, `evaluation.yml`, `codeql.yml` |
| Rulesets | *May this change reach `master`?* | [ruleset.json](./ruleset.json) (required checks, 1 review, maintainer/collaborator bypass) |
| Audit logs | *Who did what, when?* | PR timeline, workflow logs, audit-log events |

**Policy vs guidance:** instructions *guide*, tool lists *limit*, hooks *intercept*, workflows
*validate*, rulesets *enforce*, audit logs *record*. Telling an agent to "be careful" is guidance —
it is not a control. For high-risk tasks, use at least two layers.

---

## 2. Control Families

| Type | Purpose | Examples here |
|---|---|---|
| **Preventive** | Stop the bad action | ruleset + required reviews, least-privilege tools, `preToolUse` push guardrail, MCP allowlist |
| **Detective** | Notice it happened | axe-core, CodeQL, secret scanning, dependency review, postToolUse observer, audit logs |
| **Corrective** | Undo / recover | revert PR, rotate secret, unassign/reassign agent, re-run session |

The canonical control-selection table is executable here:

```js
import { selectControl } from './scripts/guardrails.mjs';
selectControl('prevent direct merge');   // { control: 'branch protection or ruleset', type: 'preventive' }
selectControl('detect hardcoded secret'); // { control: 'secret scanning/push protection', type: 'detective' }
selectControl('anything unknown');        // null → ask a human, never "no control needed"
```

---

## 3. GitHub as the Control Plane

- Issues define work · branches isolate changes · PRs review changes · checks validate changes.
- **Rulesets gate merge:** [`docs/ruleset.json`](./ruleset.json) requires `axe-core` and
  `quality-gate / quality-gate`, demands 1 approving review, dismisses stale reviews, requires last
  push approval and review-thread resolution, and grants bypass only to the maintainer and
  collaborator repository roles (admin `5`, maintain `2`, write `4`) — read/triage users and
  bots cannot skip it.
- **Workflow approval is an accountability gate:** when Copilot (or any agent) pushes workflow
  changes, the run waits for **"Approve and run workflows"**. That pause is a control working, not a
  build error — approve it deliberately, read the diff first.
- **Audit-log events** answer "who deleted that artifact?" → `artifact.destroy` (org/enterprise
  audit log). Evidence set: PR timeline · session logs · workflow logs · workflow artifacts · commit
  history · check runs · audit events.

---

## 4. Hooks: Interception, Not Enforcement

Two families: **SDK hooks** (`onPreToolUse`, `onPostToolUse` callbacks) and **CLI/cloud hooks**
(JSON files). This repository uses the JSON family, discovered by CLI and cloud agent:

```text
.github/hooks/pre-tool-policy.json            # config: version, hooks, matchers, timeouts
.github/hooks/scripts/pre-tool-policy.sh      # preToolUse → decision JSON on stdout
.github/hooks/scripts/post-tool-observe.sh    # postToolUse → audit line
```

### The preToolUse contract

The hook prints one JSON object:

```json
{"permissionDecision": "deny", "permissionDecisionReason": "Open a pull request instead."}
```

| Decision | Meaning |
|---|---|
| `allow` | tool executes |
| `deny` | blocked; reason required |
| `ask` | CLI-only UX — **a cloud agent treats `ask` as `deny`**, so this repo never emits it |

`permissionRequest` is a different, CLI-only hook (uses `behavior`/`message`/`interrupt`) — it is
**not** the cloud-agent answer; `preToolUse` is.

### The four rules that make a hook correct

1. **Matchers are anchored regexes.** `"bash|powershell"` matches exactly those names — `bash2`
   never matches. `matchesMatcher()` wraps `^(?:...)$` and fails to "no match" on invalid regex.
2. **Linux in the cloud.** Hooks run in `/workspace`; a `powershell`-only entry never executes.
   `validateHookConfig()` **rejects** powershell-only command hooks and warns on CLI-only events.
3. **Fail open, on purpose.** Empty output → default behaviour; any error → allow with a reason.
   Hooks can break, so branch protection stays the hard control. The scripts always `exit 0`.
4. **Match the tool names.** Hook `toolName` values are low-level: `view` = `read`, `grep`/`glob` =
   `search`, `edit`/`create` = `edit`, `bash` = `execute`, `task` = `agent`.

### What this repository's guardrail does

```text
preToolUse on bash|powershell
├─ git push → protected ref (master/main, incl. HEAD:refs/heads/master) → DENY "open a PR"
├─ git push with no refspec (target unprovable)                         → DENY "push explicitly"
├─ git push to a feature branch                                         → allow ("ruleset still gates master")
└─ anything else                                                        → allow
postToolUse on edit|create|bash
└─ append one audit line to $GITHUB_STEP_SUMMARY (CI) or temp/agent-audit.log (local)
```

Both rules are **preventive** (narrow the blast radius) + **detective** (the audit trail records who
touched what). The policy itself is pure — [`scripts/guardrails.mjs`](../scripts/guardrails.mjs) —
and only [`scripts/enforce-guardrail.mjs`](../scripts/enforce-guardrail.mjs) touches stdin/stdout.

```bash
echo '{"toolName":"bash","toolArgs":{"command":"git push origin master"}}' \
  | bash .github/hooks/scripts/pre-tool-policy.sh
# {"permissionDecision":"deny","permissionDecisionReason":"Direct push to protected branch 'master' ..."}
node scripts/enforce-guardrail.mjs --check-config .github/hooks/pre-tool-policy.json
```

---

## 5. Stalled Agent Recovery (Corrective)

| Situation | Action |
|---|---|
| PR exists, no progress | **View session** |
| No response to PR comment | Comment `@copilot` |
| Cannot trigger response | Confirm write access |
| Issue-assigned work stuck | Unassign, then reassign Copilot |
| Stuck replying | Repeat the comment |
| Workflows not running after a push | **Approve and run workflows** |

The full ladder — including evidence reading ("Expected — waiting" means the check was *never
reported*, so fix the workflow, not the ruleset) and the hard **never** list (no force-merges, no
check disabling, no thread-resolution without fixes) — is the skill
[`.github/skills/stalled-agent-recovery/SKILL.md`](../.github/skills/stalled-agent-recovery/SKILL.md).

---

## 6. The Executable Slice (JS, zero dependencies)

| Concern | Study guide | JavaScript (here) |
|---|---|---|
| Hook decisions | `preToolUse` JSON contract | `HookDecision`, `renderPermissionDecision()` |
| Config validation | reading `.github/hooks/*.json` | `validateHookConfig()` (version, events, powershell-only, matcher regex, timeouts) |
| Matcher semantics | anchored regex | `matchesMatcher()` |
| Push guardrail | deny rule + reason | `extractGitPush()`, `evaluatePreToolUse()` |
| Control selection | Domain 6 table | `CONTROL_SELECTION`, `selectControl()` |
| IO seam | hook `bash` entry | `scripts/enforce-guardrail.mjs` + committed hook scripts |
| Tests | — | `scripts/guardrails.test.mjs` (21 cases: pure + end-to-end shell pipeline) |

```js
import { evaluatePreToolUse, validateHookConfig, selectControl } from './scripts/guardrails.mjs';

evaluatePreToolUse({ toolName: 'bash', toolArgs: { command: 'git push origin main' } })
  .decision;  // 'deny'
validateHookConfig(config).ok;    // false if powershell-only, bad matcher, wrong version…
selectControl('restrict MCP servers').type; // 'preventive'
```

---

## 7. Repository Implementation Map

```text
defconradio.github.io/
├── .github/
│   ├── hooks/
│   │   ├── pre-tool-policy.json               # v1 config: preToolUse + postToolUse entries
│   │   └── scripts/
│   │       ├── pre-tool-policy.sh             # decision JSON on stdout (always exits 0)
│   │       └── post-tool-observe.sh           # detective audit line
│   ├── instructions/
│   │   └── guardrails-accountability.instructions.md  # layered-control rules for hooks/workflows/docs
│   ├── skills/
│   │   └── stalled-agent-recovery/
│   │       └── SKILL.md                       # corrective-control recovery ladder
│   └── workflows/                             # detective layer: axe, evaluation, CodeQL, durable state
├── docs/
│   ├── plans/
│   │   └── gh-600-domain-6-plan.md            # Durable plan artifact
│   ├── GH-600-Domain-6-Guardrails-Accountability-Guide.md  # This guide
│   ├── ruleset.json                           # Enforcing layer: required checks, maintainer/collaborator bypass
│   ├── ruleset-api.md / ruleset-ui.md         # How to activate/verify the ruleset
│   └── ruleset.md *(planned)*                 # Control inventory + platform-settings checklist
└── scripts/
    ├── guardrails.mjs                         # Pure: policy, validation, control selection
    ├── guardrails.test.mjs                    # 21 deterministic tests incl. shell integration
    └── enforce-guardrail.mjs                  # IO seam: stdin → permissionDecision
```

---

## 8. What Cannot Live in This Repository

Domain 6 has a platform-side half that files can only *document and verify* — record it in
`docs/ruleset.md` and check it in GitHub settings:

| Control | Where it actually lives |
|---|---|
| Secret scanning + push protection | Settings → Code security (or org default) |
| Environment required reviewers | Settings → Environments (deploy approval) |
| Audit-log events (`artifact.destroy`, `git.push`) | Org/enterprise audit log (needs admin token) |
| `Approve and run workflows` | Repository Actions settings (first-time workflow approval) |
| MCP registry / egress allowlist | Org policy / firewall |

---

## 9. Validation

```bash
# Domain 6 slice (21 tests, incl. the real hook shell pipeline)
node --test scripts/guardrails.test.mjs

# All slices stay green
node --test scripts/*.test.mjs

# Syntax + hook config + shell syntax
node --check scripts/guardrails.mjs && node --check scripts/enforce-guardrail.mjs
node scripts/enforce-guardrail.mjs --check-config .github/hooks/pre-tool-policy.json
bash -n .github/hooks/scripts/pre-tool-policy.sh && bash -n .github/hooks/scripts/post-tool-observe.sh

# YAML + JSON sanity
python3 -c "import yaml,glob; [yaml.safe_load(open(f)) for f in glob.glob('.github/workflows/*.yml')]"
python3 -c "import json; json.load(open('.github/hooks/pre-tool-policy.json'))"

# The gate itself: axe-core, 0 violations on both pages (site served on :8888)
node scripts/a11y-check.mjs
```

**Domain 6 traps to remember:** guidance is not control · hooks fail open, rulesets do the enforcing ·
`ask` is `deny` for cloud agents · matcher regexes are anchored · powershell-only hooks don't run in
the cloud · "Approve and run workflows" is accountability, not a broken build · a waiting check means
the workflow never reported it — fix the workflow, not the ruleset · never bypass, never disable to
go green.
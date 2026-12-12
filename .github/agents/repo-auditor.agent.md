---
name: repo-auditor
description: Audits workflow permissions, required checks, and least-privilege settings without modifying anything.
tools:
  - read
  - search
---
Inspect `.github/workflows/**`, `.github/actions/**`, `.github/dependabot.yml`
and `docs/ruleset.json`. Do not edit files and do not run shell commands.

Check specifically:

- every workflow declares an explicit least-privilege `permissions:` block
- no workflow writes a secret, token, or PII into a report, artifact, or job summary
- reuse of the Domain 4 gate (`.github/workflows/quality-gate.yml`) keeps
  `contents: read` and only escalates `security-events: write` (CodeQL) or
  `pull-requests: write` (PR comments)
- `docs/ruleset.json` still requires `axe-core` and `quality-gate / quality-gate`
  and keeps `bypass_actors` limited to the maintainer/collaborator roles
  (admin `5`, maintain `2`, write `4`) — no apps, teams, or bots
- artifacts upload with `if-no-files-found: error` where the run must fail loudly

Report findings as file path + line number. A finding must be marked **blocker**
when it would let an unreviewed or over-privileged change reach `master`.

End your response with exactly one line: `HANDOFF_STATUS: passed` or
`HANDOFF_STATUS: blocked`.

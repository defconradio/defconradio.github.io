# Activating the accessibility gate (web UI)

`docs/ruleset.json` uses the **REST API** field names. GitHub's **web UI** asks for the
same information with different labels, so the table below is the translation. Follow
the UI path; if you prefer the API, use `docs/ruleset-api.md`.

The important part in both cases is the exact status-check name: **`axe-core`**.

---

## Before you start — the chicken-and-egg rule

A required status check only works once GitHub has *seen* a check with that name at
least once. If you activate the ruleset before the workflow has ever run, GitHub cannot
match `axe-core` to anything and the PR sits in "Expected — waiting for status" forever.

Do it in this order:

1. Merge (or open a PR with) `.github/workflows/accessibility.yml` so it exists on
   `master`.
2. Confirm the job has run green at least once — Actions tab → **accessibility** →
   a run on `master`. The job appears as **axe-core**.
3. Only then activate the ruleset below.

## Step by step

1. Repo → **Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**.
2. **Ruleset Name**: `Accessibility gate (axe-core)`
3. **Enforcement status**: `Active`
4. **Bypass list**: leave empty. (Adding yourself here silently disables the gate for
   your own pushes — that is the usual reason a "required" check never blocks anything.)
5. **Target branches** → **Add target** → **Include default branch**.
   Do **not** type `main`. Your default branch is **`master`**.
6. Tick these rules:

   | UI checkbox | What to enter | Comes from `ruleset.json` |
   |---|---|---|
   | ✅ **Require a pull request before merging** | Approvals: `0` | `rules: [pull_request]` |
   | &nbsp;&nbsp;↳ Dismiss stale approvals on new commits | off | `dismiss_stale_reviews_on_push: false` |
   | &nbsp;&nbsp;↳ Require approval of the most recent push | off | `require_last_push_approval: false` |
   | &nbsp;&nbsp;↳ Require conversation resolution before merging | **on** | `required_review_thread_resolution: true` |
   | ✅ **Require status checks to pass** | | `rules: [required_status_checks]` |
   | &nbsp;&nbsp;↳ **Add checks** → search | **`axe-core`** | `context: "axe-core"` |
   | &nbsp;&nbsp;↳ Require branches to be up to date before merging | off | `strict_required_status_checks_policy: false` |
   | ✅ Block force pushes *(recommended)* | — | not in `ruleset.json` — add if you want it |
   | ✅ Restrict deletions *(recommended)* | — | not in `ruleset.json` — add if you want it |

7. **Create**.

## Verifying it actually works

1. Open a throwaway PR that touches `index.html`.
2. Actions should start a run named **accessibility**, job **axe-core**.
3. On the PR, **axe-core** shows as a required check.
4. Break something on purpose — delete an `alt` attribute — and confirm the check goes
   red and the merge button is disabled. Undo it.

If step 2 shows "Expected — waiting for status" instead of running, the check name in
step 6 does not match the job. The job's `name:` in
`.github/workflows/accessibility.yml` **is** the context string; they must be identical
(`axe-core`), and job names must be unique across all workflows in the repo.

## Gotcha: does the workflow run on the PR that adds it?

A `pull_request` workflow added in the same PR does not always trigger for that PR,
because GitHub evaluates the workflow from the base branch (or, for same-repo PRs, the
head). If the first PR shows no run at all, close and reopen it, or push another commit,
and it will pick the workflow up.

## Why `strict_required_status_checks_policy` is off

Turning it on forces every PR to be rebased onto the latest `master` before merging.
For a single-author static site that is friction with no benefit. Turn it on if you
start taking outside contributions and want to guarantee the scan ran against the exact
merge result.

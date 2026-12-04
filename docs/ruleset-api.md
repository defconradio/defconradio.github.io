# Activating the accessibility gate (REST API)

`docs/ruleset.json` is the request body for `POST /repos/{owner}/{repo}/rulesets`.
Use this if you would rather script it than click through the UI (for the UI, see
`docs/ruleset-ui.md`).

The exact status-check name is **`axe-core`** — it must match the `name:` of the job in
`.github/workflows/accessibility.yml`.

---

## Prerequisite

The workflow must exist on `master` and have run green at least once, otherwise GitHub
has never seen a check called `axe-core` and the required check will sit in
"Expected — waiting for status" and block every PR permanently.

## Create the ruleset

```bash
# a token with the "Administration: read and write" repository permission
export GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxx

curl -sS -X POST \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rulesets \
  -d @docs/ruleset.json | python3 -m json.tool
```

The response contains an `id`. Note it — you need it to change or remove the ruleset.

## Inspect / verify

```bash
# list all rulesets, showing id + enforcement
curl -sS -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rulesets \
  | python3 -c 'import json,sys; [print(r["id"], r["enforcement"], r["name"]) for r in json.load(sys.stdin)]'

# the rules that actually apply to master right now
curl -sS -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rules/branches/master \
  | python3 -m json.tool
```

`GET /rules/branches/master` is the real test: it only returns rules from `active`
rulesets, so if `required_status_checks` is missing there, the ruleset is not in force.

## Update

```bash
curl -sS -X PUT \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rulesets/<ID> \
  -d @docs/ruleset.json
```

## Disable without deleting

```bash
curl -sS -X PUT \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rulesets/<ID> \
  -d '{"enforcement":"disabled"}'
```

## Delete

```bash
curl -sS -X DELETE \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/defconradio/defconradio.github.io/rulesets/<ID>
```

## Field notes

| Field | Value here | Why |
|---|---|---|
| `target` | `branch` | Branch rulesets, not tag/push. |
| `enforcement` | `active` | `evaluate` only records violations (Enterprise-only insight), `disabled` is off. |
| `conditions.ref_name.include` | `["refs/heads/master"]` | Literal pin to the deploy branch, same as the strict reference ruleset. `["~DEFAULT_BRANCH"]` also works and survives a rename, but the literal matches the reference pattern exactly. |
| `bypass_actors` | `[]` | Empty array = nobody bypasses, same as the reference. Adding your own role here is the usual reason a "required" check silently stops blocking. |
| `strict_required_status_checks_policy` | `true` | PR must be up to date with `master` before merge, so the axe scan runs on the exact deploy tree. Same as the strict reference ruleset. |
| `required_approving_review_count` | `1` | Same as the strict reference ruleset: no push to `master` lands without review. Approve your own PR from a second account, or add a `bypass_actors` entry for yourself if that is too much for a personal site. |

## If the API rejects the body

Older API versions reject the newer `pull_request` sub-fields
(`required_review_thread_resolution`, `allowed_merge_methods`, `do_not_enforce_on_create`).
Drop those keys and re-send; the UI route in `docs/ruleset-ui.md` handles them for you.

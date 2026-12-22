---
title: "Auth provider"
order: 5
level: tg-state-auth
summary: "Run a script for every unit that prints credentials as JSON: different accounts per directory, per stage or per person, with optional response caching."
topics: ["--auth-provider-cmd", "envs", "awsRole", "cache"]
takeaways:
  - "An auth provider command prints JSON credentials per unit, so one `run --all` can use different accounts per directory."
  - "Set it with `--auth-provider-cmd` or `TG_AUTH_PROVIDER_CMD`; it can return `awsCredentials`, `awsRole`, `envs` and `cache`."
  - "Use `envs` for Azure `ARM_*` and GCP tokens; the command runs several times per unit, so keep it fast and side-effect free."
  - "Never print credentials to stderr or logs from the script."
  - "A `cache` object with `root`, `globs` and `ttl` lets many units reuse one response; keep `ttl` below the credential lifetime."
---

## A script that answers "who should this unit be?"

A fixed `iam_role` suits a unit that always lives in one account. Real repositories also need rules: production units use the production role, a pull request plan uses a read-only role, a developer uses a personal role. The auth provider command lets a script of yours decide.

Terragrunt runs the command in the working directory of every unit, reads JSON from its standard output, and applies it to the run of that unit.

```bash
terragrunt run --all --auth-provider-cmd /path/to/auth.sh -- apply
# or: export TG_AUTH_PROVIDER_CMD=/path/to/auth.sh
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="For each unit Terragrunt runs the auth script in the unit directory. The script prints JSON on stdout. Terragrunt turns the JSON into environment variables or an assumed role, then starts tofu for that unit with them.">
    <defs><marker id="ap-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="140" height="40" rx="6"/><text x="70" y="31">unit dir</text></g>
    <g class="node node--call"><rect x="190" y="10" width="160" height="40" rx="6"/><text x="270" y="31">auth script</text></g>
    <g class="node node--muted"><rect x="400" y="10" width="140" height="40" rx="6"/><text x="470" y="31">JSON</text></g>
    <g class="node node--ok"><rect x="590" y="10" width="150" height="40" rx="6"/><text x="665" y="31">tofu run</text></g>
    <path class="edge" d="M140,30 L188,30" marker-end="url(#ap-a)"/>
    <path class="edge" d="M350,30 L398,30" marker-end="url(#ap-a)"/>
    <path class="edge" d="M540,30 L588,30" marker-end="url(#ap-a)"/>
    <text class="edge-label" x="164" y="72">runs in</text>
    <text class="edge-label" x="374" y="72">prints</text>
    <text class="edge-label" x="564" y="72">env or role</text>
    <text class="edge-label" x="370" y="124">for each unit, with its directory as working dir</text>
  </svg>
  <figcaption>The script sees which unit it serves through its working directory</figcaption>
</figure>

## The response

Every top-level key is optional, and you may return several.

| Key | Effect |
|---|---|
| `awsCredentials` | sets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and optionally `AWS_SESSION_TOKEN` |
| `awsRole` | Terragrunt assumes `roleARN` as session `roleSessionName`, for `duration`, with a `webIdentityToken` if given, and renews it when it runs out |
| `envs` | a map of environment variables to set; use it for Azure (`ARM_*`) and GCP (`GOOGLE_OAUTH_ACCESS_TOKEN`, `GOOGLE_APPLICATION_CREDENTIALS`) |
| `cache` | reuse this response for other units (see below) |

## A runnable example

The cloud is not needed to see the mechanism: return a variable and let the module print it. The script picks a value from the unit's path:

```bash
#!/usr/bin/env bash
set -euo pipefail

case "$PWD" in
  */prod/*) account="production" ;;
  *)        account="development" ;;
esac

jq -n --arg a "$account" '{envs: {TF_VAR_account: $a}}'
```

The layout has `dev/app` and `prod/app`, each with a module that declares `variable "account"` and outputs it:

```console
$ terragrunt run --all --auth-provider-cmd ./auth.sh --non-interactive -- apply
...
[dev/app]  tofu: account = "development"
[prod/app] tofu: account = "production"
   Succeeded    2
```

The same script for AWS would print `{awsRole: {roleARN: $arn, roleSessionName: "terragrunt"}}` with the account's role ARN, as in the docs' example; for GCP it would run `gcloud auth print-access-token --impersonate-service-account=...` and return the token in `envs`.

> **Note:** The command runs several times per unit, and units run in parallel. Keep it fast and free of side effects, and never print credentials to stderr or logs.

## Reusing responses

Fetching a token for each of 80 units in one account is slow and may be rate-limited. From Terragrunt 1.3 the response can carry a `cache` object:

```json
{
  "envs": {"GOOGLE_OAUTH_ACCESS_TOKEN": "ya29.example"},
  "cache": {
    "root": "repo",
    "globs": ["dev/**"],
    "ttl": 900
  }
}
```

| Field | Meaning |
|---|---|
| `root` | the base directory for the globs; it can only be `repo`, meaning the repository top level |
| `globs` | up to 256 patterns matched against the unit directory; `*` stays in one path segment, `**` crosses segments, `{a,b}` means either |
| `ttl` | seconds to reuse the response, at most 86400; `0` turns caching off for this response |

Set the `ttl` below the remaining lifetime of the credentials. A longer one is cut to 24 hours with a warning. An invalid `cache` object only costs you the reuse: the credentials still apply to that unit.

Parallel units may all run the command before the first answer is cached. To avoid the stampede, return only the `cache` object with `"ttl": -1` first. Terragrunt then runs the command once more, once for all units with the same `root` and `globs`, and that run fetches the credentials and answers with a positive `ttl`. The command can tell the runs apart: `TG_CTX_AUTH_PROVIDER_SCHEMA` holds the schema version on every run, and `TG_CTX_AUTH_PROVIDER_CACHE_KEY` is set only on the second run.

> **Key idea:** An auth provider command is a small script per unit that prints JSON credentials, so one `run --all` can use a different account for each directory, stage or person; add `cache` when many units share the same credentials.

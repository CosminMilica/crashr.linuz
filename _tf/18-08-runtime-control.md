---
title: "Runtime control"
order: 8
level: units
summary: "Change what a unit does without editing it: feature flags, retrying or ignoring known errors, and excluding units from a run."
topics: ["feature", "errors", "exclude", "--feature"]
takeaways:
  - "`feature` is a named value with a default, overridden per run with `--feature name=value` or `TG_FEATURE`."
  - "`errors` blocks match regex patterns: `retry` re-runs with `max_attempts`, `ignore` lets the run succeed with a reason."
  - "A pattern starting with `!` is an exception that keeps that error fatal."
  - "`exclude` drops a unit from a `run --all` queue only; running inside the unit directly still works."
  - "To block direct runs too, add a failing `before_hook` on the same condition."
---

## Three blocks, one idea

A unit's file is code that Terragrunt evaluates on every run, so it can react to the context of the run. Three blocks are built for it:

| Block | Question it answers | Set by |
|---|---|---|
| `feature` | "which variant should this run use?" | `--feature name=value` or `TG_FEATURE` |
| `errors` | "which failures are retried or ignored?" | patterns you write |
| `exclude` | "should this unit take part in this run at all?" | an expression, often on a feature |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 214" role="img" aria-label="A feature flag drives three things. The flag's value comes from the default in the file or from the --feature flag or TG_FEATURE variable at run time. It then feeds the module version in source, the ignore list in an errors block, and the if condition of an exclude block.">
    <defs><marker id="rt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="80" width="210" height="50" rx="8" /><text x="106" y="105">feature "x"</text></g>
    <g class="node node--proc"><rect x="351" y="5" width="260" height="44" rx="8" /><text x="481" y="27">source ref = ...</text></g>
    <g class="node node--proc"><rect x="351" y="83" width="260" height="44" rx="8" /><text x="481" y="105">errors: ignore list</text></g>
    <g class="node node--proc"><rect x="351" y="161" width="260" height="44" rx="8" /><text x="481" y="183">exclude: if = ...</text></g>
    <path class="edge" d="M211 95L351 30" marker-end="url(#rt-head)" />
    <path class="edge" d="M211 105H351" marker-end="url(#rt-head)" />
    <path class="edge" d="M211 115L351 180" marker-end="url(#rt-head)" />
    <text class="edge-label" x="106" y="160">default or --feature</text>
  </svg>
  <figcaption>One flag value can choose a version, widen error tolerance and include or skip units together</figcaption>
</figure>

## Feature flags

A `feature` block declares a named value with a default. The rest of the file reads it as `feature.<name>.value`:

```hcl
feature "extra_replica" {
  default = false
}

inputs = {
  env      = "dev"
  name     = "svc"
  replicas = feature.extra_replica.value ? 2 : 1
}
```

Override it for one run on the command line, or set `TG_FEATURE`:

```
$ terragrunt plan --feature extra_replica=true
Plan: 3 to add, 0 to change, 0 to destroy.
$ TG_FEATURE="extra_replica=true" terragrunt plan
```

Without the flag the same plan shows `Plan: 2 to add`, because the default is `false`. Everyone who does not opt in gets the default, which makes a flag a safe way to try a new module version in a lower environment:

```hcl
feature "s3_version" {
  default = "v1.0.0"
}

terraform {
  source = "git::git@github.com:acme/infrastructure-modules.git//storage/s3?ref=${feature.s3_version.value}"
}
```

The `default` is an expression, so it can call `run_cmd` to ask a flag service.

## errors: retry and ignore

Some failures are noise. The `errors` block lists patterns (regular expressions matched against the error text) and what to do about them.

```hcl
errors {
  retry "transient" {
    retryable_errors   = [".*transient network issue.*"]
    max_attempts       = 3
    sleep_interval_sec = 1
  }
}
```

A run that keeps hitting the matching error retries, then gives up:

```
WARN  Encountered retryable error: transient
Attempt 1 of 3. Waiting 1 second(s) before retrying...
WARN  Encountered retryable error: transient
Attempt 2 of 3. Waiting 1 second(s) before retrying...
ERRO  max retry attempts (3) reached for error
```

An `ignore` block lets the run succeed and records why:

```hcl
errors {
  ignore "known" {
    ignorable_errors = [".*transient network issue.*"]
    message          = "Ignoring a known flaky error"
    signals = {
      alert_team = false
    }
  }
}
```

The run ends with exit code 0 and the warning `Ignoring error, reason: Ignoring a known flaky error`. Terragrunt writes the `signals` to `error-signals.json` in the working directory, for a later step to read:

```json
{
  "alert_team": false
}
```

A pattern starting with `!` is an exception: `"!.*Error: do not ignore.*"` keeps that error fatal even when a broader pattern matches. Terragrunt also has built-in patterns for common transient errors, available from `get_default_retryable_errors()`.

> **Note:** Ignoring errors can hide real failures. Keep patterns narrow, and prefer a feature flag so that the tolerance applies only to the units and environments that need it, for example `ignorable_errors = feature.flaky.value ? [".*known error.*"] : []`.

## exclude: leave units out

`exclude` removes a unit from the **run queue** of a `run --all`:

```hcl
exclude {
  if      = !feature.stage.value
  actions = ["all_except_output"]
}
```

`actions` takes command names, `"all"`, or `"all_except_output"` (everything but `output`, so other units can still read this unit's outputs). Put that block in a per-environment root file together with a flag whose default is `false`, and a plain `run --all plan` skips the environment:

```
$ terragrunt run --all plan
...
Run Summary  2 units
   Succeeded    1
   Excluded     1
$ terragrunt run --all --feature stage=true plan
```

The example here has a `dev` flag that defaults to true and a `stage` flag that defaults to false: dev runs by default, and stage runs when you opt in. Several flags combine: `--feature dev=false --feature stage=true --feature prod=true`.

`exclude` only affects the queue. Someone can still `cd` into the unit and run `terragrunt apply`. To refuse that as well, add a before hook that fails when the same condition is true:

```hcl
locals {
  day_of_week = formatdate("EEE", timestamp())
  ban_deploy  = contains(["Fri", "Sat", "Sun"], local.day_of_week)
}

exclude {
  if      = local.ban_deploy
  actions = ["apply", "destroy"]
}

terraform {
  before_hook "prevent_deploy" {
    commands = ["apply", "destroy"]
    execute  = local.ban_deploy ? ["sh", "-c", "echo 'No deploys at the weekend' && exit 1"] : []
  }
}
```

With the hook the command exits with status 1 instead of silently dropping out of the queue.

> **Key idea:** `feature` makes a value overridable at run time, `errors` decides which failures are retried or tolerated, and `exclude` removes units from a `run --all`; combine them so risky behavior is always opt-in and only a hook can stop a direct run.

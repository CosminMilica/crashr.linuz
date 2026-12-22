---
title: "Upgrades"
order: 8
level: tg-scale
summary: "Upgrade Terragrunt without surprises: strict controls turn deprecation warnings into errors early, experiments are opt-in, and a migration table covers the old CLI, old flags and the removed skip and retryable_errors."
topics: ["strict mode", "experiments", "run --all", "exclude", "errors"]
takeaways:
  - "Features are deprecated with a warning first and removed later; strict controls turn those warnings into errors."
  - "Use `--strict-mode` or chosen `--strict-control` values in lower environments; `terragrunt info strict list` shows them."
  - "Experiments are unstable and off by default; production should name only the single experiments it needs."
  - "The CLI redesign: `run-all` became `run --all`, `--terragrunt-` flags lost their prefix, and `TERRAGRUNT_` became `TG_`."
  - "`skip` became `exclude` and `retryable_errors` became an `errors` block; the old attributes now error."
---

## Deprecation first, removal later

Terragrunt rarely breaks you in one step. A feature is first **deprecated**: it still works and logs a warning. Later it is removed. If nobody reads the warnings in the logs of a busy pipeline, the removal is the first time anyone notices.

**Strict controls** close that gap. Each control is a switch that turns one deprecation from a warning into an error. You enable them in CI on a lower environment, fix what breaks, and by the time a release removes the feature your repository does not use it any more.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 134" role="img" aria-label="A safe upgrade path in four steps. Run lower environments in CI with strict mode and fix the errors. Install the new Terragrunt version in the lower environments. Check the plans are unchanged. Roll the new version to production.">
    <defs><marker id="upg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="20" width="160" height="90" rx="8" /><text x="81" y="50">strict mode</text><text x="81" y="80">in lower envs</text></g>
    <g class="node node--proc"><rect x="199" y="20" width="160" height="90" rx="8" /><text x="279" y="50">new version</text><text x="279" y="80">in lower envs</text></g>
    <g class="node node--muted"><rect x="397" y="20" width="160" height="90" rx="8" /><text x="477" y="50">compare</text><text x="477" y="80">plans unchanged</text></g>
    <g class="node node--ok"><rect x="595" y="20" width="146" height="90" rx="8" /><text x="668" y="50">production</text><text x="668" y="80">same version</text></g>
    <path class="edge" d="M161 65H199" marker-end="url(#upg-head)" />
    <path class="edge" d="M359 65H397" marker-end="url(#upg-head)" />
    <path class="edge" d="M557 65H595" marker-end="url(#upg-head)" />
  </svg>
  <figcaption>Find breakage where it is cheap, then move the same version forward</figcaption>
</figure>

## Strict mode

Enable all controls with a flag or the variable that suits CI:

```bash
terragrunt --strict-mode run --all plan
TG_STRICT_MODE=true terragrunt run --all plan
```

Or enable chosen ones, one by one, which is gentler for a big repository. `--strict-control` repeats, and the variable takes a comma separated list:

```bash
terragrunt --strict-control cli-redesign --strict-control root-terragrunt-hcl plan
TG_STRICT_CONTROL=cli-redesign,root-terragrunt-hcl terragrunt plan
```

`terragrunt info strict list` prints every control in your version with its status and a one-line description. Controls are also grouped into **categories**, which change over time, so name specific controls when you need a stable meaning:

| Category | Covers |
|---|---|
| `deprecated-commands` | the old commands, such as `cli-redesign` and `default-commands` |
| `deprecated-flags` | old flags such as `--queue-exclude-external` |
| `deprecated-env-vars` | `TERRAGRUNT_` prefixed variables |

The effect on a real deprecation, an old environment variable:

```console
$ TERRAGRUNT_NO_COLOR=true terragrunt plan
WARN   The `TERRAGRUNT_NO_COLOR` environment variable is deprecated and will be removed in a future version of Terragrunt. Use `TG_NO_COLOR=true` instead.
$ TERRAGRUNT_NO_COLOR=true TG_STRICT_CONTROL=terragrunt-prefix-env-vars terragrunt plan
ERROR  The `TERRAGRUNT_NO_COLOR` environment variable is no longer supported. Use `TG_NO_COLOR=true` instead.
```

Note that the message names the replacement. A good practice: strict mode on in the pipelines of the development environments, off in production, until the repository is clean.

## Experiments

An **experiment** is the other side of the same coin: a new feature that is not stable yet. It is off until you ask, and it may change or disappear. Ask with a flag or variable, for one experiment or all of them:

```bash
terragrunt --experiment offline-cas run --all init
TG_EXPERIMENT=offline-cas,otel-logs terragrunt run --all init
terragrunt --experiment-mode plan
```

`--experiment-mode` enables every experiment and is not recommended unless you follow Terragrunt development closely and can take breaking changes. Production pipelines should name the single experiments they rely on.

Experiments graduate. A **completed** experiment is a normal feature, and its flag is no longer needed (setting it has no effect). That is why older articles tell you to pass `--experiment cas` or `--experiment profiling`: the CAS is simply on since 1.1, and the profile flags need nothing since 1.2. The docs keep a page of active and one of completed experiments for each version.

## The CLI redesign, in one table

The largest change you may meet when upgrading an old repository is the redesigned CLI. The principle: `terragrunt` no longer forwards an unknown command to `tofu`, and flags and variables lost their `terragrunt-` prefix.

| Old | New |
|---|---|
| `terragrunt run-all plan` | `terragrunt run --all plan` |
| `terragrunt graph` | `terragrunt run --graph` |
| `terragrunt workspace ls` (forwarded) | `terragrunt run -- workspace ls` |
| `hclfmt`, `hclvalidate` | `hcl fmt`, `hcl validate` |
| `validate-inputs` | `hcl validate --inputs` |
| `render-json` | `render --json -w` |
| `terragrunt-info` | `info print` |
| `output-module-groups` | `find --dag --json` or `list --dag --tree` |
| `graph-dependencies` | `dag graph` |
| `--terragrunt-non-interactive` | `--non-interactive` |
| `--terragrunt-debug` | `--inputs-debug` |
| `--terragrunt-working-dir` | `--working-dir` |
| `--terragrunt-source` | `--source` |
| `--terragrunt-include-dir` | `--queue-include-dir` |
| `--terragrunt-iam-role` | `--iam-assume-role` |
| `TERRAGRUNT_NON_INTERACTIVE` | `TG_NON_INTERACTIVE` |
| `TERRAGRUNT_DEBUG` | `TG_INPUTS_DEBUG` |

Most flags just lose the prefix, and the variable prefix `TERRAGRUNT_` becomes `TG_`. The exceptions are in the table above.

Two behaviours make old scripts fail loudly, which is good. Terragrunt 1.x does not guess an unknown command:

```console
$ terragrunt run-all plan
ERROR  unknown command: "run-all". Terragrunt no longer forwards unknown commands by default. Use 'terragrunt run -- run-all ...' or a supported shortcut.
```

An old flag is not a Terragrunt flag any more, so it is handed to `tofu`, which rejects it with `Failed to parse command-line flags`. Commands that are meant to be used with Terragrunt keep their shortcuts (`terragrunt plan` works as before), and `terragrunt run -- <anything>` is the explicit way to run any `tofu` command. In the redesigned CLI, Terragrunt creates state backends only when asked: `--backend-bootstrap` opts in, as the State & authentication section explains.

The same release added commands you can use instead of scripts that parse output: `find` for programs (JSON), `list` for people, and `exec` to run any program with the unit's inputs as `TF_VAR_` environment variables, for example `terragrunt exec -- bash -c 'echo $TF_VAR_bucket_name'`.

## Removed attributes: skip and retryable_errors

Two attributes of `terragrunt.hcl` were replaced by blocks. They are gone in 1.x: using one gives an error, not a warning.

```console
$ cat terragrunt.hcl
skip = true
$ terragrunt plan
ERROR  Error: Unsupported argument
ERROR     1: skip = true
ERROR  An argument named "skip" is not expected here.
```

**`skip` becomes `exclude`.** The block can also limit the commands it applies to, which `skip` never could:

```hcl
exclude {
  if      = get_env("FREEZE", "false") == "true"
  actions = ["apply", "destroy"]
}
```

With `FREEZE=true`, `terragrunt run --all -- apply` ends with `Excluded 1` in the run summary and the unit is left alone, while plans still run. Use `actions = ["all"]` to match the old `skip = true`.

**`retryable_errors` becomes an `errors` block** with named `retry` blocks, each with its own patterns and timing:

```hcl
errors {
  retry "transient" {
    retryable_errors   = [".*connection reset.*", ".*timeout.*"]
    max_attempts       = 3
    sleep_interval_sec = 5
  }
}
```

You can have several `retry` blocks: a quick one for network resets and a slower one for rate limits. Terragrunt gathers the patterns of all of them for matching, and each match uses the attempt count and delay of its own block. The function `get_default_retryable_errors()` still returns the built-in list, for use inside a block.

## An upgrade checklist

1. Read the release notes between your version and the target.
2. Run `terragrunt info strict list` and enable the controls that apply to your repository in the lower environments.
3. Fix every warning and error. Search for `run-all`, `--terragrunt-`, `TERRAGRUNT_`, `skip =` and `retryable_errors`.
4. Move lower environments to the new version, compare plans (they should show no changes), then production.
5. Use the same Terragrunt version everywhere (see the Why Terragrunt section on installing), so that one pipeline cannot differ from another.

> **Key idea:** Turn deprecation warnings into errors early with `--strict-mode` or chosen `--strict-control` values in lower environments, use experiments only deliberately, and map old commands, flags and attributes to their replacements before the version that removes them.

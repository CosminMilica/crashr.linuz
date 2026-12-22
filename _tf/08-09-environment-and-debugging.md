---
title: "Environment & logs"
order: 9
level: cli-workflow
summary: "Tuning the CLI without changing code: environment variables, TF_CLI_ARGS, -chdir, the CLI config file, and TF_LOG for debugging."
topics: ["TF_CLI_ARGS", "TF_LOG", "-chdir", ".terraformrc"]
takeaways:
  - "Scope runs narrow to wide: flags, then `TF_*` variables, then the CLI config file; a typed flag beats `TF_CLI_ARGS`."
  - "When a command behaves oddly, run `env | grep ^TF_` first; `TF_CLI_ARGS` is invisible."
  - "Keep `TF_DATA_DIR` the same for `init`, `plan` and `apply`, or plugins look missing."
  - "`-chdir=DIR` goes before the subcommand and runs everything relative to that folder."
  - "`TF_LOG=debug` with `TF_LOG_PATH` shows what happened; trace logs can hold secrets, so unset it afterwards."
---

## Three places to configure the CLI

The code says what to build. A different set of knobs says how the `terraform` program behaves on this machine or in this pipeline. They sit in three places, from the narrowest scope to the widest.

| Place | Scope | Example |
|---|---|---|
| command-line flags | one command | `terraform plan -refresh=false` |
| environment variables (`TF_*`) | one shell, one CI job | `export TF_INPUT=0` |
| the CLI configuration file | every directory of one user | `plugin_cache_dir = "..."` |

A flag typed on the command line beats the same setting coming from `TF_CLI_ARGS`.

## Environment variables

| Variable | Effect |
|---|---|
| `TF_LOG`, `TF_LOG_PATH` | turn on logging, write it to a file (below) |
| `TF_INPUT=0` | same as `-input=false` on every command |
| `TF_VAR_name` | set the input variable `name`; the lowest-priority source of a value |
| `TF_CLI_ARGS`, `TF_CLI_ARGS_name` | extra flags for all commands, or for one command |
| `TF_DATA_DIR` | where the `.terraform` data goes instead of the working directory |
| `TF_WORKSPACE` | select a workspace; best for automation only, because in a shell it is easy to forget it is set |
| `TF_IN_AUTOMATION` | any non-empty value: output stops suggesting "next commands" |
| `TF_CLI_CONFIG_FILE` | path of the CLI config file (the name should match `*.tfrc`) |
| `TF_PLUGIN_CACHE_DIR` | same as the `plugin_cache_dir` setting |
| `TF_STATE_PERSIST_INTERVAL` | seconds between state saves to a remote backend during apply (the default minimum is 20) |
| `TF_REGISTRY_CLIENT_TIMEOUT` | registry request timeout in seconds, default 10 |
| `TF_REGISTRY_DISCOVERY_RETRY` | retries for registry calls that fail in a safe-to-retry way |
| `CHECKPOINT_DISABLE` | any value: no version or security-bulletin check |

### TF_CLI_ARGS

`TF_CLI_ARGS` adds flags to every command; `TF_CLI_ARGS_plan` only to `plan` (the same pattern for any command name). Terraform inserts them right after the subcommand and before the flags you typed, so what you type wins.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>terraform</code><small>program</small></span>
    <span class="part part--4"><code>plan</code><small>subcommand</small></span>
    <span class="part part--1"><code>&nbsp;-refresh=false&nbsp;</code><small>from env var</small></span>
    <span class="part part--2"><code>&nbsp;-var greeting=hi</code><small>typed</small></span>
  </div>
  <figcaption>With <code>TF_CLI_ARGS_plan="-refresh=false"</code> set, <code>terraform plan -var greeting=hi</code> runs as shown</figcaption>
</figure>

```
$ export TF_CLI_ARGS_plan="-refresh=false -no-color"
$ terraform plan
```

This is handy in CI (`TF_CLI_ARGS="-input=false -no-color"`) and for personal defaults such as `-parallelism`. It is also invisible: when a command behaves oddly, run `env | grep ^TF_` first.

### TF_DATA_DIR must stay consistent

`TF_DATA_DIR` moves `.terraform/` (provider plugins, modules, the remembered backend). It must have the same value for `init`, `plan` and `apply`. If you set it only for one command, the others look in the default place and find nothing:

```
$ TF_DATA_DIR=/work/dd terraform plan

Error: Required plugins are not installed

The installed provider plugins are not consistent with the packages selected
in the dependency lock file:
  - registry.terraform.io/hashicorp/random: there is no package for registry.terraform.io/hashicorp/random 3.9.1 cached in /work/dd/providers
  - registry.terraform.io/hashicorp/local: there is no package for registry.terraform.io/hashicorp/local 2.9.1 cached in /work/dd/providers
```

Use it when the working directory is read-only, and set it for the whole job.

## Running somewhere else with -chdir

Normally you `cd` into the folder with the `.tf` files. A script that is not in that folder can use the global option instead, placed before the subcommand:

```
$ terraform -chdir=environments/prod state list
```

Terraform changes directory first, so everything it reads or writes (code, `.terraform`, local state, `*.tfvars` auto-loaded files) is relative to that folder. Two things stay with the original directory: the CLI config file, and `path.cwd` in your code (use `path.root` for the module's own folder). Older versions accepted a directory argument on `plan` and `apply`; that was removed, `-chdir` replaced it.

## Housekeeping commands

```
$ terraform version                    # CLI and provider versions
$ terraform -install-autocomplete      # tab completion for bash and zsh
$ terraform -help plan                 # flags of one command
```

The CLI contacts a HashiCorp service called Checkpoint to see if a newer version or a security bulletin exists. It sends an anonymous ID and nothing that identifies you. Turn it off with `CHECKPOINT_DISABLE=1` or with `disable_checkpoint = true` in the CLI config file, which is the right default for locked-down networks.

## The CLI config file

Per-user settings live in a file in your home directory named `.terraformrc` (on Windows `terraform.rc` in `%APPDATA%`), or wherever `TF_CLI_CONFIG_FILE` points. It uses HCL syntax but is not part of any module and is read before `-chdir`.

```hcl
plugin_cache_dir   = "$HOME/.terraform.d/plugin-cache"
disable_checkpoint = true
```

| Setting | Purpose |
|---|---|
| `plugin_cache_dir` | share downloaded providers between directories, so `init` does not fetch them again |
| `disable_checkpoint`, `disable_checkpoint_signature` | switch off the update check, or only its anonymous ID |
| `provider_installation` | choose mirrors and filesystem sources for providers (see the Providers section) |
| `credentials`, `credentials_helper` | API tokens for HCP Terraform, Terraform Enterprise and private registries |

The plugin cache directory must exist before you use it. A pipeline with many roots saves a lot of download time by setting `TF_PLUGIN_CACHE_DIR` to a cached folder. Put no secrets in this file in a repository: it belongs to a person or to a CI image, not to the project.

## Debugging with TF_LOG

When Terraform or a provider misbehaves and the normal output does not explain it, turn on logs. They go to standard error, so they do not mix with the data you pipe.

```
$ export TF_LOG=debug
$ export TF_LOG_PATH=./terraform.log
$ terraform plan
```

| Level | What you get |
|---|---|
| `error`, `warn` | almost nothing in a healthy run (2 lines in the demo) |
| `info` | version, arguments, the main steps (32 lines) |
| `debug` | provider startup, graph and plan details (149 lines) |
| `trace` | everything, including every API exchange (1535 lines) |
| `json` | trace level, one JSON object per line; the format is not stable and is meant for tools |

Setting `TF_LOG_CORE` or `TF_LOG_PROVIDER` takes the same levels but logs only Terraform itself or only the provider plugins. Provider logs usually hold the real reason for a cloud error: the exact request and the answer of the API.

Each line starts with a timestamp, a level and a component:

```
2026-12-22T13:39:02.243+0200 [INFO]  Terraform version: 1.17.3
```

`TF_LOG_PATH` appends to a file, but it only works while `TF_LOG` is also set. Remember these points:

- Trace logs can contain request bodies, tokens and resource contents. Share them only after reading them, and never leave them in a public CI log.
- Debug one command at a time, from a clean shell, then `unset TF_LOG`. A forgotten `TF_LOG=trace` makes every run slow and noisy.
- When you report a bug, attach the debug log, the version and the smallest configuration that shows it.

### A short troubleshooting ladder

1. Read the first error, not the last; later ones are often consequences.
2. `terraform version`, then `env | grep ^TF_` and `terraform providers` for what is installed.
3. `terraform validate` for code mistakes, `terraform plan` for value mistakes.
4. `TF_LOG_PROVIDER=debug` for an API error from a provider.
5. `terraform console` to test the expression that fails.

> **Key idea:** flags beat `TF_*` variables, and both tune the CLI without touching code; use `TF_CLI_ARGS`, `-chdir` and `TF_DATA_DIR` consistently in automation, and switch on `TF_LOG` for one command at a time when you need to see what really happened.

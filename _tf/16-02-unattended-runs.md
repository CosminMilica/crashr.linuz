---
title: "Unattended runs"
order: 2
level: automation
summary: "Making Terraform behave without a person at the keyboard: no prompts, exit codes you can branch on, pinned versions, a read-only lock file, and the environment variables that set flags."
topics: ["TF_IN_AUTOMATION", "-input=false", "-detailed-exitcode", "-lockfile=readonly"]
takeaways:
  - "Unattended means no prompts: `-input=false` or `TF_INPUT=0` turns a missing variable into an error."
  - "Use `-lock-timeout` to wait for a held lock, and prefer applying a saved plan over `-auto-approve`."
  - "`plan -detailed-exitcode` returns 0 for no changes, 2 for changes pending and 1 for error; `set -e` stops on 2 too."
  - "Pin Terraform with `required_version` and providers with the committed lock file plus `init -lockfile=readonly`."
  - "`TF_LOG=trace` can print credentials, so enable it for one failing job only."
---

## What changes without a person

At a terminal, Terraform is forgiving: it asks for a missing variable, offers a menu, prints "run terraform apply next" and waits for `yes`. In a pipeline every one of those is a bug. A prompt hangs the job until the timeout, a hint is noise in the log, and a tool version that moved overnight is a change nobody reviewed. An unattended run has to be **non-interactive, deterministic and honest about its result**.

| Goal | Setting | What it does |
|---|---|---|
| never wait for input | `-input=false` or `TF_INPUT=0` | a missing variable is an error, not a question |
| quieter, plainer output | `TF_IN_AUTOMATION=1` | drops the "next, run this command" hints; cosmetic only |
| logs without escape codes | `-no-color` | readable in a CI log and in a pull request comment |
| wait instead of fail on a held lock | `-lock-timeout=5m` | retry for that long before giving up |
| same providers as last time | `init -lockfile=readonly` | fail if the lock file would change |
| same Terraform as last time | `required_version` and one pinned binary | no surprise upgrades |
| a result a script can read | `-detailed-exitcode`, `-json`, `show -json` | exit codes and structured output |

## No prompts

`-input=false` turns every question into a failure with a message:

```
$ terraform plan -input=false
Error: No value for required variable

  on main.tf line 10:
  10: variable "env" {

The root module input variable "env" is not set, and has no default value.
Use a -var or -var-file command line argument to provide a value for this
variable.
```

That is what you want: the job fails at once and tells you which variable. Supply values with `-var-file` for committed settings, or `TF_VAR_name` environment variables for values the pipeline injects. Secrets belong in the second form (the Secrets section covers keeping them out of plans and logs).

`-auto-approve` removes the `yes` prompt from a plain `terraform apply`. It is the wrong tool for a reviewed pipeline, because the plan it approves is computed a second ago and nobody has read it. Prefer applying a saved plan file, which needs no flag at all. See the first module of this section for where that file comes from.

## Exit codes

Terraform tells a script what happened through its exit code. `plan` has an extra mode that makes "changes pending" visible:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="Terraform plan with the detailed-exitcode flag has three outcomes. Exit code 0 means no changes, the infrastructure matches the code. Exit code 2 means the plan contains changes, so a pipeline continues to review or apply. Exit code 1 means an error, so the pipeline fails.">
    <defs><marker id="exit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M270 100L398 36" marker-end="url(#exit-head)" />
    <path class="edge" d="M270 100H398" marker-end="url(#exit-head)" />
    <path class="edge" d="M270 100L398 164" marker-end="url(#exit-head)" />
    <g class="node node--proc"><rect x="1" y="78" width="268" height="44" rx="8" /><text x="135" y="100">plan -detailed-exitcode</text></g>
    <g class="node node--ok"><rect x="400" y="16" width="298" height="40" rx="8" /><text x="549" y="36">0: no changes, all matches</text></g>
    <g class="node node--call"><rect x="400" y="80" width="298" height="40" rx="8" /><text x="549" y="100">2: changes, review or apply</text></g>
    <g class="node node--muted"><rect x="400" y="144" width="298" height="40" rx="8" /><text x="549" y="164">1: error, stop the job</text></g>
  </svg>
  <figcaption>Without the flag, plan returns 0 for both "no changes" and "changes", which is why pipelines add it</figcaption>
</figure>

| Command | 0 | 1 | 2 |
|---|---|---|---|
| `init`, `validate` | fine | error | not used |
| `fmt -check` | all files formatted | error | not used (it returns 3 when a file needs formatting) |
| `plan` | succeeded | error | not used |
| `plan -detailed-exitcode` | succeeded, no changes | error | succeeded, changes present |
| `apply` | applied | error | not used |

Use it wherever the answer "is there anything to do?" matters: skip the approval step when a plan is empty, or run it on a schedule and alert on `2` (see the module on drift). In a shell, remember that `set -e` stops the script on `2` too, so catch it deliberately:

```shell
set +e
terraform plan -input=false -detailed-exitcode -out=tfplan
code=$?
set -e

case "$code" in
  0) echo "no changes" ;;
  2) echo "changes pending" ;;
  *) echo "plan failed" >&2; exit 1 ;;
esac
```

An empty plan is a normal outcome of a pipeline, not a failure: a documentation-only commit should end green without applying anything.

## Pin the tools

A pipeline that installs "the latest Terraform" is a pipeline whose behaviour changes without a commit. Pin both layers.

| Layer | How to pin | Check |
|---|---|---|
| Terraform itself | `required_version = "~> 1.17.0"` in the `terraform` block, and install that exact version in the job (a `.terraform-version` file read by your version manager, or a container image tag) | print `terraform version` at the top of the log |
| Providers | version constraints plus the committed `.terraform.lock.hcl` | `terraform init -lockfile=readonly` |

`-lockfile=readonly` makes `init` refuse to change the lock file. If someone widens a constraint in the code without refreshing the lock file, the job fails with

```
Error: Provider dependency changes detected

Changes to the required provider dependencies were detected, but the lock
file is read-only. To use and record these requirements, run "terraform init"
without the "-lockfile=readonly" flag.
```

and the same error appears when the lock file is missing altogether. The fix is made by a person, on a branch, with `terraform init -upgrade` and a reviewed change to the lock file. That is exactly the review you want for "which provider code runs with our credentials", the supply-chain question of the CI/CD course's [pinning module]({{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %}).

Downloading providers on every run is slow. Point `TF_PLUGIN_CACHE_DIR` at a directory that the runner caches between jobs; the lock file still checks the hashes. The Providers section covers caches and mirrors.

## Environment variables instead of flags

Flags are long and the pipeline calls many commands. Terraform reads a few environment variables that set them in one place.

| Variable | Effect |
|---|---|
| `TF_IN_AUTOMATION` | any non-empty value: no "next steps" hints in the output |
| `TF_INPUT` | `0` or `false`: same as `-input=false` on every command |
| `TF_VAR_name` | sets the input variable `name`; checked last, so files and `-var` win |
| `TF_CLI_ARGS` | extra flags put after the subcommand of every command |
| `TF_CLI_ARGS_plan` | the same, for `plan` only (`_apply`, `_init` and so on) |
| `TF_WORKSPACE` | selects the workspace without `workspace select`; fine in a pipeline, risky in a shell you keep |
| `TF_DATA_DIR` | where `.terraform` lives, for a read-only checkout |
| `TF_LOG`, `TF_LOG_PATH` | debug logging to stderr or a file; `TF_LOG_PATH` does nothing without `TF_LOG` |

`TF_CLI_ARGS` puts its flags before the ones on the command line, so a flag typed on the command line wins:

```shell
export TF_INPUT=0
export TF_CLI_ARGS_plan="-no-color -lock-timeout=30s"

terraform plan -detailed-exitcode
```

> **Note:** `TF_LOG=trace` prints request bodies, which can include credentials. Turn it on for one failing job, never as a default, and do not publish the log.

> **Key idea:** An unattended Terraform run never prompts, never changes versions on its own and reports its result through exit codes. Set the flags once (`-input=false`, `-lock-timeout`, `-lockfile=readonly`, `-detailed-exitcode`), pin the tool and the providers, and let the pipeline fail loudly.

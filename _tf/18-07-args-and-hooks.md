---
title: "Args & hooks"
order: 7
level: units
summary: "Add flags and environment variables to every tofu call with extra_arguments, and run your own commands before, after or on error with hooks."
topics: ["extra_arguments", "before_hook", "after_hook", "error_hook"]
takeaways:
  - "`extra_arguments` puts shared flags like `-lock-timeout=5m` or var files on every matching command, so all machines behave alike."
  - "`required_var_files` fails when missing; `optional_var_files` skips a missing file, handy for `dev.tfvars`."
  - "`before_hook`, `after_hook` and `error_hook` run programs around tofu; `execute` is a list with no shell."
  - "A failing `before_hook` stops the run before tofu starts, and any hook failure makes the whole command fail."
  - "After hooks run on failure only with `run_on_error = true`; hooks use your credentials, so review them like pipeline code."
---

## extra_arguments

Some flags belong on every run: a lock timeout, a shared tfvars file. Typing them each time is how teams end up with different behavior on different laptops. Put them in the `terraform` block:

```hcl
terraform {
  source = "../../modules//app"

  extra_arguments "retry_lock" {
    commands  = get_terraform_commands_that_need_locking()
    arguments = ["-lock-timeout=5m"]
  }

  extra_arguments "vars" {
    commands           = ["plan", "apply"]
    required_var_files = ["${get_terragrunt_dir()}/common.tfvars"]
    optional_var_files = ["${get_terragrunt_dir()}/${get_env("TG_DEMO_ENV", "dev")}.tfvars"]
  }
}
```

With `--log-level debug` you can see what tofu is called with:

```
$ terragrunt plan --log-level debug
DEBUG  Running command: tofu plan -lock-timeout=5m -var-file=/work/t4/live/svc/common.tfvars -no-color
```

| Attribute | Meaning |
|---|---|
| label | an arbitrary name for the block |
| `commands` | the tofu commands that receive the extras; the `get_terraform_commands_that_need_*` functions give correct lists |
| `arguments` | flags to append |
| `required_var_files` | each becomes `-var-file=<path>`; a missing file is an error |
| `optional_var_files` | same, but a missing file is skipped: handy for `dev.tfvars` or `us-west-2.tfvars` selected by an environment variable |
| `env_vars` | a map of environment variables set for the call |

Rules worth knowing:

- Several blocks can match one command. Their arguments are added in the order the blocks appear.
- Each item of `arguments` is one word: `["-var", "bucket=example"]`, not `"-var bucket=example"`.
- Use absolute paths built with `get_terragrunt_dir()` or `get_parent_terragrunt_dir()`; tofu runs in the cache directory.
- Blocks for `init` also apply to the automatic init, for example `-plugin-dir=...`. Never put `-from-module` or a directory argument there. For sharing plugins, prefer the provider cache features (see the Catalog, caching & operations section).
- A `-var-file` ranks above `inputs`, so it can override an input.

## Hooks

A **hook** runs any program around a tofu command. There are three kinds:

| Block | Runs | Typical use |
|---|---|---|
| `before_hook` | before the command | lint, check the environment, build and push an image, block a run |
| `after_hook` | after the command | smoke test, notification, cleanup |
| `error_hook` | when the command fails with a matching error | alert, collect logs |

```hcl
terraform {
  source = "../../m"

  before_hook "context" {
    commands = ["plan"]
    execute  = ["./hook.sh"]
  }

  before_hook "gate" {
    commands = ["plan"]
    execute  = ["sh", "-c", "test -f ok.flag"]
  }

  after_hook "always" {
    commands     = ["plan"]
    execute      = ["echo", "after hook ran"]
    run_on_error = true
  }

  error_hook "note" {
    commands  = ["init-from-module"]
    execute   = ["echo", "error hook"]
    on_errors = [".*"]
  }
}
```

`execute` is a list: the program, then its arguments. There is no shell, so write `["sh", "-c", "..."]` when you need pipes. Hooks run in the order you declare them, inside the directory where tofu runs, which is the cache directory when there is a `source`. That is also where you can call `tofu output` to read the unit's own outputs.

### When in the run they fire

A hook's `commands` can also name three stages of a Terragrunt run, not only tofu commands:

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 154" role="img" aria-label="The order of a run with hooks. Terragrunt loads terragrunt.hcl, which fires after_hook terragrunt-read-config. Then it downloads the source, wrapped by before and after hooks named init-from-module. Then it runs tofu init, wrapped by hooks named init. Then it runs the requested command, wrapped by hooks named after that command, such as plan.">
    <defs><marker id="hook-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="35" width="160" height="50" rx="8" /><text x="81" y="60">read config</text></g>
    <g class="node node--proc"><rect x="196" y="35" width="160" height="50" rx="8" /><text x="276" y="60">download</text></g>
    <g class="node node--proc"><rect x="391" y="35" width="160" height="50" rx="8" /><text x="471" y="60">tofu init</text></g>
    <g class="node node--ok"><rect x="586" y="35" width="160" height="50" rx="8" /><text x="666" y="60">tofu plan</text></g>
    <path class="edge" d="M161 60H196" marker-end="url(#hook-head)" />
    <path class="edge" d="M356 60H391" marker-end="url(#hook-head)" />
    <path class="edge" d="M551 60H586" marker-end="url(#hook-head)" />
    <text class="edge-label" x="81" y="115">after_hook</text>
    <text class="edge-label" x="81" y="136">terragrunt-read-config</text>
    <text class="edge-label" x="276" y="115">before / after</text>
    <text class="edge-label" x="276" y="136">init-from-module</text>
    <text class="edge-label" x="471" y="115">before / after</text>
    <text class="edge-label" x="471" y="136">init</text>
    <text class="edge-label" x="666" y="115">before / after</text>
    <text class="edge-label" x="666" y="136">plan</text>
  </svg>
  <figcaption>The download and init stages run only when needed; the labels below each box are the names to use in <code>commands</code></figcaption>
</figure>

`init-from-module` with an `error_hook` catches download errors. A `before_hook` on `terragrunt-read-config` is ignored, so use an `after_hook` there.

### Context, ordering and failure

Hooks receive context as environment variables, and your `inputs` as `TF_VAR_` variables:

| Variable | Value |
|---|---|
| `TG_CTX_TF_PATH` | the tofu or terraform binary in use; call this, not a hard-coded name |
| `TG_CTX_COMMAND` | the command being run |
| `TG_CTX_HOOK_NAME` | the label of the hook |
| `TG_CTX_HOOK_TYPE`, `TG_CTX_SOURCE`, `TG_CTX_TERRAGRUNT_DIR` | hook kind, resolved source, unit directory (from Terragrunt 1.3.0; behind an experiment before that) |
| `TF_VAR_<name>` | each entry of `inputs` |

A real run, with the hooks above and a `gate` that fails because `ok.flag` is missing:

```
$ terragrunt plan
INFO  Executing hook: context
hook=context command=plan tf=tofu env_input=dev
INFO  Executing hook: gate
ERRO  Hook "gate" (command: sh -c test -f ok.flag) exited with non-zero exit code 1
ERRO  Errors encountered running before_hooks. Not running 'terraform'.
INFO  Executing hook: always
after hook ran
```

The rules this shows:

- A failing hook makes `terragrunt` exit non-zero, even when tofu itself succeeded. An `after_hook` that fails after a successful apply still fails the command.
- A failing `before_hook` stops the run before tofu starts. After hooks then run only if they have `run_on_error = true`.
- Other useful attributes on `before_hook` and `after_hook`: `working_dir`, `suppress_stdout` (hide output a script will parse) and `if` (skip the hook when the expression is false).
- Hooks cover things around Terraform that are not Terraform: building an image before an apply, a smoke test after it, a linter such as `tflint` before a plan. If the first word of `execute` is `tflint`, Terragrunt initializes it and passes your variables.

> **Note:** Hooks run with the credentials and permissions of whoever runs Terragrunt. A hook that downloads and runs a script is as powerful as the apply itself, so review hooks like pipeline code and keep scripts in the repository.

> **Key idea:** `extra_arguments` make flags consistent across every run, and hooks run your own commands around tofu: before hooks can stop a run, after hooks run even on failure only with `run_on_error`, and any hook failure fails the whole command.

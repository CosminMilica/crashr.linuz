---
title: "Functions"
order: 5
level: units
summary: "The functions you can call in a terragrunt.hcl: every Terraform function plus Terragrunt's own for paths, environment, commands, files and shelling out."
topics: ["get_terragrunt_dir", "path_relative_to_include", "run_cmd", "read_terragrunt_config"]
takeaways:
  - "You get Terraform built-ins plus Terragrunt functions that answer where this unit is and which command is running."
  - "Directory functions differ by folder: `get_terragrunt_dir()` is the unit, `get_parent_terragrunt_dir()` the included file."
  - "`path_relative_to_include()` gives a unique path such as `prod/mysql`, ideal as a state key."
  - "`find_in_parent_folders` fails if nothing is found unless you pass a fallback as the second argument."
  - "`run_cmd` runs no shell and runs for every unit on `plan` and `render`; keep it fast and side-effect free."
---

## Two sets of functions

Anywhere in a `terragrunt.hcl` you can call two kinds of function:

- **Terraform and OpenTofu built-ins**: `join`, `merge`, `format`, `lookup`, `try`, `jsondecode`, `yamldecode`, `formatdate` and the rest. Terragrunt keeps its own copy of them and follows OpenTofu releases. File functions such as `file` and `fileexists` resolve relative to the directory of the file they appear in.
- **Terragrunt functions**, for questions only Terragrunt can answer: where is this unit, which file is above me, which command is running.

```hcl
locals {
  unit    = basename(get_terragrunt_dir())
  state   = format("%s/tofu.tfstate", path_relative_to_include())
  regions = yamldecode(file("regions.yml"))
}
```

## Where am I

Most Terragrunt functions return a directory. They differ in whose directory it is, which matters mostly inside an included file:

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 214" role="img" aria-label="Path functions for the unit live/prod/mysql that includes live/root.hcl. get_parent_terragrunt_dir returns the directory of root.hcl. get_terragrunt_dir returns the directory of the unit. path_relative_to_include returns prod/mysql, the way down from the root's directory to the unit. path_relative_from_include returns ../.., the way up from the unit to the root's directory.">
    <defs><marker id="fn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="10" width="250" height="50" rx="8" /><text x="126" y="35">live/ (root.hcl)</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="250" height="50" rx="8" /><text x="126" y="175">live/prod/mysql</text></g>
    <path class="edge" d="M80 60V150" marker-end="url(#fn-head)" />
    <path class="edge" d="M170 150V60" marker-end="url(#fn-head)" />
    <text class="edge-label" x="480" y="35">get_parent_terragrunt_dir: root.hcl folder</text>
    <text class="edge-label" x="480" y="95">path_relative_to_include: prod/mysql</text>
    <text class="edge-label" x="480" y="120">path_relative_from_include: ../..</text>
    <text class="edge-label" x="480" y="175">get_terragrunt_dir: unit folder</text>
  </svg>
  <figcaption>One shared file serves many units: each function answers from a different end of the include</figcaption>
</figure>

| Function | Returns | Typical use |
|---|---|---|
| `get_terragrunt_dir()` | the unit's directory (the including unit, inside an included file) | paths to files next to the unit |
| `get_parent_terragrunt_dir()` | the directory of the included file | paths to files next to `root.hcl` |
| `get_original_terragrunt_dir()` | the directory of the unit, even inside a file read by `read_terragrunt_config` | shared files that need the reading unit's location |
| `path_relative_to_include()` | the path from the included file's folder down to the unit, for example `prod/mysql` | a unique state key per unit |
| `path_relative_from_include()` | the way back up, for example `../..` | pointing from a unit to the root |
| `find_in_parent_folders("env.hcl")` | the nearest file with that name in a folder above, or a fallback given as the second argument | locating `root.hcl`, `env.hcl` |
| `get_working_dir()` | the directory where tofu runs for the unit, inside `.terragrunt-cache` | hooks and scripts |

With more than one `include` block, `path_relative_to_include` and `get_parent_terragrunt_dir` need the label of the include to measure from, for example `path_relative_to_include("root")`. Without any `include`, `path_relative_to_include()` returns `.`.

`find_in_parent_folders` fails when nothing is found, unless you pass a fallback:

```hcl
locals {
  default     = "${get_repo_root()}/defaults/region.hcl"
  region_file = find_in_parent_folders("region.hcl", local.default)
}
```

Repository functions answer relative to the Git checkout: `get_repo_root()`, `get_path_to_repo_root()` (such as `../..`) and `get_path_from_repo_root()`.

## Environment and command

| Function | Returns |
|---|---|
| `get_env("NAME", "fallback")` | an environment variable; without a fallback an unset variable fails |
| `get_platform()` | the operating system, for example `linux` |
| `get_terraform_command()` | the tofu command being run, for example `plan` |
| `get_terraform_cli_args()` | that command with its arguments |
| `get_terraform_commands_that_need_locking()` | the commands that accept `-lock-timeout` |
| `get_terraform_commands_that_need_vars()`, `..._input()`, `..._parallelism()` | the commands that accept `-var`, `-input`, `-parallelism` |
| `get_terragrunt_source_cli_flag()` | the value of `--source`, or an empty string |

The `get_terraform_commands_that_need_*` family exists so that `commands = [...]` lists in `extra_arguments` and hooks stay correct; the next modules use it.

Newer releases also offer read-only variables as an alternative: `path.unit`, `path.include` and so on, and `commands.accept_locking` and friends. Before Terragrunt 1.3.0 they need an experiment flag (`path-variable`, `commands-variable`), so the functions remain the portable choice.

## Files and secrets

| Function | Does |
|---|---|
| `read_terragrunt_config(path, default)` | parses another Terragrunt file and returns its blocks and attributes; the optional default is returned when the file is missing |
| `read_tfvars_file(path)` | reads a `.tfvars` or `.tfvars.json` file, returned JSON-encoded |
| `sops_decrypt_file(path)` | decrypts a SOPS file and returns its content |
| `mark_as_read(path)`, `mark_glob_as_read(glob)` | records a file as read without reading it, for a file that the module or a script reads, so `--queue-include-units-reading` finds the unit; call it in `locals` |

`read_terragrunt_config` parses a file once for all units, unless the file has `dependency` blocks or calls functions whose result depends on the unit, such as `get_original_terragrunt_dir`, `uuid`, `timestamp` or `run_cmd` without cache. In that case it is parsed per unit.

Several functions ask your cloud account a question: `get_aws_account_id()`, `get_aws_account_alias()`, `get_aws_caller_identity_arn()`. They use the credentials Terragrunt would use, so they fail without them.

## run_cmd

`run_cmd` runs a program and returns what it printed to standard output, minus the final newline. Anything but exit code 0 is an error.

```hcl
locals {
  sha   = run_cmd("--terragrunt-quiet", "sh", "-c", "printf abc123")
  short = run_cmd("git", "rev-parse", "--short", "HEAD")
}
```

```
$ terragrunt render
locals {
  sha = "abc123"
}
```

- No shell is involved: `run_cmd("echo", "$HOME")` returns the text `$HOME`. For pipes or variables, run `sh -c`.
- The command runs in the unit's directory, even from an included file.
- The result is cached for a directory and an argument list. Options go first: `--terragrunt-quiet` hides the printed output (use it for secrets, and mark the module variable `sensitive`), `--terragrunt-global-cache` shares one result across all units, `--terragrunt-no-cache` runs it on every call.

> **Note:** Anything that runs a program at read time runs for `plan`, `render` and `run --all` too, and for every unit. Keep `run_cmd` fast and free of side effects.

One more helper is `deep_merge`, which merges maps recursively and appends lists, where `merge` replaces a nested map whole. It is behind the `deep-merge` experiment in this release.

> **Key idea:** Terragrunt adds a few dozen functions to the Terraform ones; most are about directories, and what separates them is whose folder they return, so learn `get_terragrunt_dir`, `path_relative_to_include`, `find_in_parent_folders` and `read_terragrunt_config` first.

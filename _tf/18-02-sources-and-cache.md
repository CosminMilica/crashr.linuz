---
title: "Sources & cache"
order: 2
level: units
summary: "Where a unit's module comes from, how to pin and override it, what lives in .terragrunt-cache, and how lock files and auto-init behave."
topics: ["source", "--source", ".terragrunt-cache", "lock file", "auto-init"]
takeaways:
  - "Pin every remote `source`: a Git `ref`, a registry version or an OCI digest; never a branch like `main`."
  - "Promotion and rollback are one edit: change the pinned version string in the unit."
  - "`--source` swaps in a local module for fast iteration; `--source-update` forces a fresh, slow download."
  - "Build paths with `get_terragrunt_dir()`, because tofu runs in the cache, not your unit directory."
  - "Commit the `.terraform.lock.hcl` Terragrunt copies back, and add `.terragrunt-cache` to `.gitignore`."
---

## The source string

`terraform { source = "..." }` takes the same syntax as a Terraform module source: a local path, a Git URL, a registry address. Terragrunt adds registry and OCI forms that work in a unit too. Take a Git source apart:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>git::https://github.com/acme/modules.git</code><small>repository: all of it is downloaded</small></span>
    <span class="part part--4"><code>//</code><small>split</small></span>
    <span class="part part--2"><code>vpc</code><small>folder</small></span>
    <span class="part part--3"><code>?ref=v1.0.0</code><small>version pin</small></span>
  </div>
  <figcaption>Terragrunt fetches everything before the <code>//</code>, so relative paths between modules in that repository keep working, and runs the folder after it</figcaption>
</figure>

| Form | Example | Notes |
|---|---|---|
| local path | `../../modules//vpc` | relative to the unit; copied on every run |
| Git | `git::https://github.com/acme/modules.git//vpc?ref=v1.0.0` | `ref` pins a tag, branch or commit; an SSH URL such as `git@github.com:acme/modules.git//vpc?ref=v1.0.0` works for private repositories |
| registry | `tfr://registry.opentofu.org/terraform-aws-modules/vpc/aws?version=6.0.0` | without a version you get the latest stable one; `tfr:///` uses the default registry |
| OCI | `oci://ghcr.io/acme/terraform-modules/vpc?tag=1.0.0` | `?digest=sha256:...` pins an immutable manifest; no query means the `latest` tag |

```hcl
# a unit that takes a registry module and a version constraint
terraform {
  source  = "tfr://registry.opentofu.org/terraform-aws-modules/vpc/aws"
  version = "~> 6.0"
}
```

The `version` attribute is only for `tfr://` sources and replaces `?version=` in the string; you cannot set both. Terragrunt resolves the constraint on every run, so a newly published matching version is picked up without any flag.

Two rules make units reproducible:

- Pin every remote source: a tag or commit for Git, a version for the registry, a digest for OCI. A tag can be moved and a digest cannot, so use digests where it matters.
- Never point a unit at a branch such as `main`: the same file would deploy different code tomorrow.

A pinned `source` is also the promotion mechanism. Dev gets `ref=v0.2.0`, prod stays on `v0.1.0`, and promoting means editing one string. Rolling back is the same edit.

> **Note:** Registry modules are meant to be called by other modules. Terragrunt runs them as root modules, so each complex variable in them needs a `type`, or Terraform reads the list or map that Terragrunt passes as a plain string.

## Overriding and refreshing

Terragrunt downloads a remote source once. It does not fetch it again until the URL changes.

| You want | Use | Effect |
|---|---|---|
| to try local module edits | `--source ../../../modules//app` or `TG_SOURCE` | replaces `source` for this run; local files are copied each time, so it is almost instant |
| a fresh download | `--source-update` | deletes the cached copy, fetches again and reinitializes: slow |
| a different cache location | `TG_DOWNLOAD_DIR` | where `.terragrunt-cache` directories go |

```
$ terragrunt plan --source ../../../alt//app
INFO  Downloading Terraform configurations from ../../../alt into ./.terragrunt-cache/rpRXt.../y2zBN...
Plan: 1 to add, 0 to change, 0 to destroy.
```

The double slash is required here too. A moved tag (a re-pushed OCI tag, a force-pushed Git tag) is only noticed after `--source-update`.

## Relative paths

Tofu runs inside `.terragrunt-cache`, not in your unit's directory, so a relative path in an argument starts from the cache. In `terragrunt.hcl`, build paths from a function that points back at the unit:

```hcl
terraform {
  source = "../../modules//app"

  extra_arguments "common_vars" {
    commands  = ["plan", "apply"]
    arguments = ["-var-file=${get_terragrunt_dir()}/../common.tfvars"]
  }
}
```

On the command line, pass absolute paths (`-var-file "$PWD/extra.tfvars"`). Hard-coded absolute paths in the file break on a colleague's machine.

## What is in the cache

The cache is the working directory of every run: a copy of the module, your unit's files, the provider plugins and the generated files. It is scratch space and Terragrunt recreates it, as long as your state lives outside it. Rules of thumb:

- Add `.terragrunt-cache` to `.gitignore`.
- To clean up everywhere, list first, then delete: `find . -type d -name ".terragrunt-cache"`, then the same command with `-prune -exec rm -rf {} \;`.
- It is smaller than it looks. With OpenTofu 1.10 or later the provider binaries are symlinks into one shared directory, and module source is hard linked from a content-addressable store (CAS). Measure the whole tree once with `du -sh .`, not unit by unit. The shared caches sit under your user cache directory (`~/.cache/terragrunt` on Linux, `~/Library/Caches/terragrunt` on macOS) and survive a cache clean.

A unit can opt out with `no_dot_terragrunt_cache = true` in its `terraform` block: tofu then runs in the unit's directory itself. It cannot be combined with a `source`.

Two settings shape the copy from the unit's directory:

| Setting | Effect |
|---|---|
| `include_in_copy` | glob patterns for files Terragrunt would skip, for example hidden files like `.python-version` |
| `exclude_from_copy` | glob patterns for files in the unit's directory to leave out |

## Lock files

`.terraform.lock.hcl` records provider versions, and Terraform writes it where it runs, which here is the cache. Terragrunt moves it for you:

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 120" role="img" aria-label="Lock file handling. Before the run, Terragrunt copies .terraform.lock.hcl from the unit's directory into the cache directory. After the run, it copies the file from the cache directory back to the unit's directory, where you commit it.">
    <defs><marker id="lock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="200" height="50" rx="8" /><text x="101" y="55">unit directory</text></g>
    <g class="node node--call"><rect x="497" y="30" width="200" height="50" rx="8" /><text x="597" y="55">cache directory</text></g>
    <path class="edge" d="M201 42H497" marker-end="url(#lock-head)" />
    <path class="edge" d="M497 68H201" marker-end="url(#lock-head)" />
    <text class="edge-label" x="349" y="34">before: copy in</text>
    <text class="edge-label" x="349" y="94">after: copy back</text>
  </svg>
  <figcaption>The committed lock file next to <code>terragrunt.hcl</code> is the one that counts</figcaption>
</figure>

Run Terragrunt as usual and commit the `.terraform.lock.hcl` that appears next to each `terragrunt.hcl`; commit its changes whenever providers change. If the module itself ships a lock file and you do not want it copied back, set `copy_terraform_lock_file = false` in the `terraform` block.

## Auto-init

You never have to run `terragrunt init` first. Before a command, Terragrunt runs `init` itself when it sees any of these:

- init has never run, or the source was just downloaded;
- a `.tf` file, a `required_providers`, `backend` or `module` block changed;
- the lock file changed, or `.terraform/providers` or `.terraform/modules` was deleted;
- the remote state configuration changed.

It only notices changes after an init that it ran itself, so after a manual `tofu init` run `terragrunt init` once. `extra_arguments` for the `init` command are added to the automatic init as well. To turn it off, use `--no-auto-init` or `TG_NO_AUTO_INIT=true`; Terragrunt then fails with an init error instead:

```
$ terragrunt plan --no-auto-init
WARN  Detected that init is needed, but Auto-Init is disabled.

Error: Inconsistent dependency lock file
  - provider registry.opentofu.org/hashicorp/random: required by this configuration but no version is selected
```

> **Key idea:** Pin every remote source, override it with `--source` only while developing, treat `.terragrunt-cache` as disposable scratch space, and commit the lock file that Terragrunt copies back next to each unit.

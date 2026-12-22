---
title: "Import & engines"
order: 6
level: tg-state-auth
summary: "Adopt existing resources into the right unit's state with terragrunt import or generated import blocks, and a short look at IaC engines."
topics: ["terragrunt import", "import block", "generate", "engine"]
takeaways:
  - "`terragrunt import` lands in the state of the unit you run it from, so `cd` into the owning unit first."
  - "The address refers to the module the unit sources; quote bracketed addresses and import one unit at a time, not under `run --all`."
  - "A good import ends with a plan showing no changes."
  - "An `import` block via `generate` is reviewable and repeatable in CI, and goes inactive once in state."
  - "Engines are an experimental plug-in feature; know they exist, but do not rely on them in production."
---

## Import goes into one unit's state

Importing itself is an OpenTofu job (the Refactoring section covers how and why). What Terragrunt changes is where it lands: each unit has its own state, so the directory you run from decides which state file receives the resource.

Change into the unit that will own the resource and run `import` there:

```bash
cd live/prod/vpc
terragrunt import aws_vpc.this vpc-0123456789abcdef0
```

The short form `terragrunt import` equals `terragrunt run -- import ...`. Terragrunt first generates the backend file, applies inputs and runs `init`, so the import sees what a `plan` would see.

A runnable version, with a `random_integer` that "already exists" with the value 4:

```console
$ terragrunt plan
Plan: 1 to add, 0 to change, 0 to destroy.

$ terragrunt import random_integer.dice 4,1,6
random_integer.dice: Import prepared!
Import successful!

$ terragrunt plan
No changes. Your infrastructure matches the configuration.
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="Running terragrunt import inside the prod/vpc unit: Terragrunt generates the backend, runs tofu import in the cache working directory, and writes the resource into the state file of that unit only. The state of the neighbouring prod/db unit is untouched.">
    <defs><marker id="im-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="190" height="40" rx="6"/><text x="95" y="31">prod/vpc: import</text></g>
    <g class="node node--call"><rect x="250" y="10" width="220" height="40" rx="6"/><text x="360" y="31">tofu import (cache)</text></g>
    <g class="node node--ok"><rect x="530" y="10" width="210" height="40" rx="6"/><text x="635" y="31">state of prod/vpc</text></g>
    <g class="node node--muted"><rect x="530" y="90" width="210" height="40" rx="6"/><text x="635" y="111">state of prod/db</text></g>
    <path class="edge" d="M190,30 L248,30" marker-end="url(#im-a)"/>
    <path class="edge" d="M470,30 L528,30" marker-end="url(#im-a)"/>
    <text class="edge-label" x="360" y="100">other units: untouched</text>
  </svg>
  <figcaption>The unit you stand in is the unit that gets the resource</figcaption>
</figure>

Rules:

- The address refers to the module the unit sources, not to your `terragrunt.hcl`. For a resource inside a submodule write the full path, `'module.vpc.aws_vpc.this'`.
- Quote addresses with brackets so the shell leaves them alone: `'aws_subnet.private[0]'`.
- A good import ends in an empty plan. A plan that still creates the resource means the address you imported to is not the one in your code. If it wants to change it, fix the code to match what exists first.
- Import one unit at a time. Addresses and ids belong to one unit's state, so do not run `import` under `run --all`.
- A unit that reads a dependency needs its outputs to import. If the dependency is not applied yet, add `"import"` to `mock_outputs_allowed_terraform_commands` (the Dependencies section covers mocks).

## Import blocks through generate

The command changes state on one machine and leaves no trace. An `import` block is code: it appears in the plan, gets reviewed, and runs the same in CI. If the unit sources a module you do not own, write the block with a `generate` block:

```hcl
# dice/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

generate "imports" {
  path      = "imports.tf"
  if_exists = "overwrite_terragrunt"
  contents  = <<-EOT
    import {
      to = random_integer.dice
      id = "4,1,6"
    }
  EOT
}
```

```console
$ terragrunt plan
  # random_integer.dice will be imported
  # (imported from "4,1,6")
Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.
```

Apply to do it. An `import` block is only active while its target is missing from state, so later runs ignore it. You may delete the `generate` block afterwards to keep the id out of the code, or keep it as a record.

To write code for many resources, use generated configuration with an absolute path:

```bash
terragrunt run -- plan -generate-config-out=$PWD/generated.tf
```

A bare file name would be created in the cache directory, which is scratch space you can delete at any time. Import into small units: a unit with a hundred imported resources is the giant state you meant to get away from.

## IaC engines

An engine is an experimental plug-in that changes how Terragrunt runs OpenTofu: it could log or measure every call, run `tofu` in another pod, or choose a `tofu` version per unit. You enable it with `TG_EXPERIMENTAL_ENGINE=1` and an `engine` block (`source`, optional `version`, `type = "rpc"`, `meta`) in the unit. Engines are cached, and a downloaded engine is checked against a signed checksum. Without a `tofu` binary to ask, Terragrunt cannot know the OpenTofu version of such a unit, so it skips `terraform_version_constraint` there with a warning. Treat engines as something to know exists, not as production tooling.

> **Key idea:** `terragrunt import` writes into the state of the unit you run it from, so import one unit at a time; for reviewable, repeatable imports generate an `import` block, and end with a plan that shows no changes.

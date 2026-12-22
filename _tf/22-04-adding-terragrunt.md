---
title: "Adding Terragrunt"
order: 4
level: tg-in-practice
summary: "Step 5: replace the copied files in every environment with one terragrunt.hcl each and a shared root.hcl, keeping the same states and the same infrastructure."
topics: ["terragrunt.hcl", "root.hcl", "include", "run --all"]
takeaways:
  - "Each environment becomes a unit: a small `terragrunt.hcl` that includes `root.hcl`, names a module `source` and sets `inputs`."
  - "`root.hcl` generates the backend, and `path_relative_to_include()` gives each unit its own state file, the same as before."
  - "In `source`, `catalog/modules//site` copies the whole directory so sibling references like `../assets` still resolve."
  - "The wrapper module is gone, so addresses lose a level and new `moved` blocks fix it; `run --all plan` should show no changes."
  - "The cost: Terragrunt must be installed everywhere at a known version, and errors may live in `.terragrunt-cache`."
---

## What goes away

At the end of the last module each environment directory held a `main.tf`, an `outputs.tf`, a `versions.tf` and temporary files, and all of it was the same in every environment except one string. Terragrunt turns an environment into a **unit**: a directory with a `terragrunt.hcl` that names a module, gives it inputs, and inherits the shared settings. The `.tf` files disappear from `live`, and the module in the catalog is used directly as the root module.

The result is the layout the rest of this section builds on:

```
catalog/modules/...
live/
├── root.hcl             shared: where the state goes
├── dev/
│   ├── terragrunt.hcl   which module, which inputs
│   └── moved.tf         temporary
└── prod/
    ├── terragrunt.hcl
    └── moved.tf
```

> **Note:** `root.hcl` is a convention for the shared file. It is not a unit, because Terragrunt only treats `terragrunt.hcl` files as units. Use Git for this section: `get_repo_root()` below needs a repository.

## The shared file

Everything the environments have in common moves into `live/root.hcl`. Here that is the place where the state lives:

```hcl
remote_state {
  backend = "local"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    path = "${get_repo_root()}/state/${path_relative_to_include()}.tfstate"
  }
}
```

Terragrunt writes a `backend.tf` into the working copy of each unit, so no unit contains a `backend` block. Two functions build the state path:

| Function | Value in `live/prod` | Why |
|---|---|---|
| `get_repo_root()` | the top of the Git repository | one absolute place for all state files |
| `path_relative_to_include()` | `prod` | the unit's path relative to the directory of the included file: a different state per unit with no copy-paste |

So the state of `live/prod` is `state/prod.tfstate` and the state of `live/dev` is `state/dev.tfstate`, which are exactly the files of the previous module. The infrastructure does not change, and neither does its state. In a real repository the `backend` is `s3` (or `gcs`, `azurerm`) and the `key` is built the same way; the State & authentication section covers it.

## The unit

`live/prod/terragrunt.hcl`:

```hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

terraform {
  source = "${get_repo_root()}/catalog/modules//site"
}

inputs = {
  env = "prod"
}
```

| Part | Meaning |
|---|---|
| `include` | read `root.hcl` from the nearest parent directory that has one (`find_in_parent_folders`) |
| `terraform.source` | the module to run, used as the root module (the block is named `terraform` for historical reasons and works the same for OpenTofu) |
| `inputs` | values for the module's variables: they replace `terraform.tfvars` and the `module "site"` call |

The double slash in the source matters. `catalog/modules//site` means "download or copy the whole `catalog/modules` directory, and use the `site` folder as the module". The site module refers to its siblings as `../assets`, so those siblings must be copied along. With a single slash they would not exist in the working copy.

`live/dev/terragrunt.hcl` is the same file with `env = "dev"`. Nothing else differs, and that is the point.

## Addresses shrink by one level

The site module is now the root module, so the `module "site"` wrapper is gone and every address loses one level. The change is `moved` blocks again, in each unit directory:

```hcl
moved {
  from = module.site.module.assets
  to   = module.assets
}

moved {
  from = module.site.module.table
  to   = module.table
}

moved {
  from = module.site.module.role
  to   = module.role
}

moved {
  from = module.site.module.app
  to   = module.app
}
```

Terragrunt copies the unit directory, including `moved.tf`, into its working copy together with the module, so Terraform sees the block. Delete the `main.tf`, `outputs.tf`, `versions.tf` and the old `removed.tf` from each environment, and run all units at once:

```
$ terragrunt run --all plan
...
[prod] tofu:   # module.site.module.assets.random_pet.assets has moved to module.assets.random_pet.assets
...
[prod] tofu: Plan: 0 to add, 0 to change, 0 to destroy.
...
❯❯ Run Summary  2 units  2s
   ────────────────────────────
   Succeeded    2
```

Apply it the same way:

```
$ terragrunt run --all apply
```

Each unit runs `tofu init` and `tofu apply` in its own working copy (a `.terragrunt-cache` directory next to the unit: add it to `.gitignore`). `--all` runs every unit under the current directory; running `terragrunt plan` inside `live/dev` runs only that one. Before a potentially destructive command it asks you to confirm that you want it run in every unit; `--non-interactive` skips that question, the way `-auto-approve` does for OpenTofu, and is what a script should pass.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 254" role="img" aria-label="Two inputs meet in a working copy. root.hcl provides the generated backend with the state key from path_relative_to_include. The unit terragrunt.hcl provides the module source and the inputs. Terragrunt copies the module and moved.tf into a cache directory, writes backend.tf and the inputs there, and runs tofu in it.">
    <defs><marker id="at-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="20" width="230" height="64" rx="10" /><text x="116" y="46">root.hcl</text><text x="116" y="70">backend, state key</text></g>
    <g class="node node--proc"><rect x="1" y="160" width="230" height="64" rx="10" /><text x="116" y="186">live/prod/terragrunt.hcl</text><text x="116" y="210">source, inputs</text></g>
    <g class="node node--call"><rect x="290" y="80" width="200" height="90" rx="10" /><text x="390" y="106">terragrunt</text><text x="390" y="130">builds a copy:</text><text x="390" y="154">module + backend.tf</text></g>
    <g class="node node--ok"><rect x="549" y="80" width="194" height="90" rx="10" /><text x="646" y="106">tofu</text><text x="646" y="130">init, plan,</text><text x="646" y="154">apply there</text></g>
    <path class="edge" d="M232 52L288 105" marker-end="url(#at-head)" />
    <path class="edge" d="M232 192L288 145" marker-end="url(#at-head)" />
    <path class="edge" d="M491 125H547" marker-end="url(#at-head)" />
    <text class="edge-label" x="224" y="114">include</text>
  </svg>
  <figcaption>The shared file and the unit file are merged by Terragrunt into one working copy, and tofu runs in that copy</figcaption>
</figure>

## What you gained, and what it costs

| Gain | Cost |
|---|---|
| no duplicated `main.tf`, `outputs.tf` or `versions.tf`: a unit is about ten lines | your team and your CI now depend on Terragrunt being installed everywhere, at a known version |
| backend settings in one place, with a different key per unit | there is a second layer to reason about: the HCL of Terragrunt on top of the HCL of Terraform |
| a new environment is a new directory with one small file | errors can be in the generated copy: when in doubt, look inside `.terragrunt-cache` |
| `run --all` plans or applies every environment together | the module path rules (`//`) and the include rules must be learned |

Notice that the Terraform code got simpler as a side effect: the unit's module is the root module, with no wrapper around it. Many Terragrunt repositories end up with small, direct modules for this reason. The Units & configuration section covers all of the blocks and functions used here in detail.

You can adopt Terragrunt gradually like this: add the files to one environment, check `plan` says "No changes", and move on.

> **Key idea:** a Terragrunt unit is a small `terragrunt.hcl` that names a module and its inputs and includes a shared `root.hcl`; the state keys, the backend and every common setting are written once, and `run --all` operates on all units.

---
title: "Stacks, final layout"
order: 6
level: tg-in-practice
summary: "Steps 7 and 8: replace the repeated unit files with one stack file per environment, then move the state to the default generated layout, and decide where to stop."
topics: ["terragrunt.stack.hcl", "values", ".terragrunt-stack", "state migration"]
takeaways:
  - "A `terragrunt.stack.hcl` lists an environment units and fills catalog templates through `values`, so each unit is written once."
  - "`no_dot_terragrunt_stack = true` generates units where the hand-written ones were, so state keys stay and plans show no changes."
  - "Default generation goes to `.terragrunt-stack`, which changes the state key, so the last step is one more pull and push."
  - "Commit the lock file next to each catalog template, since generated units are thrown away and rebuilt."
  - "Stop at the step whose costs your team can carry; the step 6 layout is a valid place to stay."
---

## The last repetition

After step 6 each environment has four `terragrunt.hcl` files, and the `dev` ones are copies of the `prod` ones with a different `env`. A **stack file** removes that: you keep one copy of every unit in the catalog, as a template that reads `values`, and each environment lists which units it wants and which values to give them.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 224" role="img" aria-label="Catalog unit templates and a stack file per environment are combined by stack generate, which writes ordinary units under dot terragrunt-stack with a terragrunt.hcl and a terragrunt.values.hcl each. run --all then runs them like any other units.">
    <defs><marker id="sl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="20" width="220" height="64" rx="10" /><text x="111" y="46">catalog/units/*</text><text x="111" y="70">templates, read values</text></g>
    <g class="node node--proc"><rect x="1" y="136" width="220" height="64" rx="10" /><text x="111" y="162">live/prod/</text><text x="111" y="186">terragrunt.stack.hcl</text></g>
    <g class="node node--call"><rect x="288" y="78" width="170" height="64" rx="10" /><text x="373" y="104">generate</text><text x="373" y="128">(run does it)</text></g>
    <g class="node node--ok"><rect x="525" y="78" width="218" height="64" rx="10" /><text x="634" y="104">.terragrunt-stack/</text><text x="634" y="128">four ordinary units</text></g>
    <path class="edge" d="M222 58L286 98" marker-end="url(#sl-head)" />
    <path class="edge" d="M222 162L286 124" marker-end="url(#sl-head)" />
    <path class="edge" d="M459 110H523" marker-end="url(#sl-head)" />
  </svg>
  <figcaption>The templates live once in the catalog; each stack file picks units and fills in the values; the generated units are ordinary units</figcaption>
</figure>

## Step 7: templates and stack files

Copy the four unit files to `catalog/units/<name>/terragrunt.hcl` and replace everything that differed between environments by `values`. `catalog/units/role/terragrunt.hcl`:

```hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

terraform {
  source = "${get_repo_root()}/catalog/modules//role"
}

dependency "assets" {
  config_path = values.assets_path

  mock_outputs = {
    name = "mock-assets"
  }
  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
}

dependency "table" {
  config_path = values.table_path

  mock_outputs = {
    name = "mock-table"
  }
  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
}

inputs = {
  env         = values.env
  assets_name = dependency.assets.outputs.name
  table_name  = dependency.table.outputs.name
}
```

The `env.hcl` files are no longer needed. The paths of the dependencies are values as well, so the template does not hard-code the layout. Each environment is now one file, `live/prod/terragrunt.stack.hcl`:

```hcl
unit "assets" {
  source = "../../catalog/units/assets"
  path   = "assets"

  no_dot_terragrunt_stack = true

  values = {
    env = "prod"
  }
}

unit "table" {
  source = "../../catalog/units/table"
  path   = "table"

  no_dot_terragrunt_stack = true

  values = {
    env = "prod"
  }
}

unit "role" {
  source = "../../catalog/units/role"
  path   = "role"

  no_dot_terragrunt_stack = true

  values = {
    env         = "prod"
    assets_path = "../assets"
    table_path  = "../table"
  }
}

unit "app" {
  source = "../../catalog/units/app"
  path   = "app"

  no_dot_terragrunt_stack = true

  values = {
    env       = "prod"
    role_path = "../role"
  }
}
```

Each `unit` block says where the template is (`source`, relative to this file), where to put the result (`path`) and which `values` to hand to the template. `live/dev/terragrunt.stack.hcl` is the same with `env = "dev"`. The Dependencies & stacks section covers stack files in full; here only the parts of the journey matter.

Terragrunt writes the units when you generate the stack, and `run --all` does that for you first:

```
$ terragrunt stack generate
$ terragrunt run --all plan
[prod/assets] tofu: No changes. Your infrastructure matches the configuration.
...
   Succeeded    8
```

Generation creates, next to the stack file, a directory per unit with the template's `terragrunt.hcl` and a `terragrunt.values.hcl` that holds the values:

```
$ cat live/prod/role/terragrunt.values.hcl
assets_path = "../assets"
env         = "prod"
table_path  = "../table"
```

The attribute `no_dot_terragrunt_stack = true` is the migration trick. By default the generated units go into a hidden `.terragrunt-stack` directory next to the stack file. With the attribute set, they go directly into `live/prod/assets` and so on, which is exactly where the hand-written units were, so the state keys do not change and the plan says "No changes". Because these are now generated files, add them to `.gitignore` for this step; you commit the templates and the stack file, and the units are rebuilt on demand.

> **Note:** a lock file that `init` writes into a generated unit is thrown away with the unit. Copy `.terraform.lock.hcl` next to each template in `catalog/units` and commit it: generation copies it into every unit, and the provider versions stay pinned.

## Step 8: the default layout

`no_dot_terragrunt_stack` is a stepping stone. The conventional layout puts the generated units in `.terragrunt-stack`, which also keeps them out of the way. But the unit path is part of the state key (`path_relative_to_include()`), so moving the units moves their state:

| Layout | State key of the `assets` unit in `prod` |
|---|---|
| with `no_dot_terragrunt_stack` | `state/prod/assets.tfstate` |
| default | `state/prod/.terragrunt-stack/assets.tfstate` |

So the last step is one more state move, with the commands you already know:

1. Pull the state of every old unit (while the old directories exist):

   ```
   $ terragrunt --working-dir live/prod/assets state pull > migration/prod-assets.tfstate
   ```

   Do this for each of the eight units.
2. Delete `no_dot_terragrunt_stack = true` from both stack files and generate again. Now both layouts exist: `live/prod/assets` (old) and `live/prod/.terragrunt-stack/assets` (new).
3. Push each saved state into its new unit, using absolute paths:

   ```
   $ terragrunt --working-dir live/prod/.terragrunt-stack/assets state push "$PWD/migration/prod-assets.tfstate"
   ```

4. Delete the old generated directories, so that `run --all` cannot find the same infrastructure twice, and plan:

   ```
   $ terragrunt run --all plan
   [prod/.terragrunt-stack/assets] tofu: No changes. Your infrastructure matches the configuration.
   ...
   [dev/.terragrunt-stack/app] tofu: No changes. Your infrastructure matches the configuration.
      Succeeded    8
   ```

The old state files are now unused; delete them once you are sure. No moved or removed blocks are needed this time, since the resource addresses inside each state did not change. The ignore list shrinks to `.terragrunt-stack/` and `.terragrunt-cache/`.

> **Note:** do the state move in a quiet moment. Between the push and the deletion of the old directories, two units point at the same infrastructure, and an apply across both would try to create it twice.

## Where to stop

Every step costs something. This is the decision the whole journey leads to:

| Stage | Good while | Moves you on |
|---|---|---|
| 2, modules | one environment, one team, few components | a second environment |
| 4, root per environment | a few environments, little shared code | copy-paste of `versions.tf` and the backend hurts |
| 5, Terragrunt, one unit per environment | environments are alike and apply as a whole | a stateful part and an app part need different risk and speed |
| 6, a unit per component | you want small states and locks | the repeated `terragrunt.hcl` files across environments |
| 7 and 8, stacks | many environments built from the same shape | (nothing: this is the destination) |

| Stacks give | Stacks cost |
|---|---|
| a unit's configuration written once, in the catalog | the full configuration of a unit is not in the repository: you read the template or generate the stack |
| an environment as one short manifest of its units | one more concept (`values`, `unit` blocks) for newcomers |
| a change to a template reaches every environment at the next plan | the same change reaches every environment: review it as such |

The step-6 layout, with explicit unit files, is a valid place to stay. Many repositories live there for years.

> **Key idea:** a stack file lists the units of an environment and fills the catalog templates with `values`, so each unit is defined once; adopt it first with `no_dot_terragrunt_stack` so no state moves, then move the state to the default layout, and stop at the step whose costs your team can carry.

---
title: "State per component"
order: 5
level: tg-in-practice
summary: "Step 6: split every environment into one unit per component, connect them with dependency blocks and mock outputs, and migrate the state with pull and push."
topics: ["dependency", "mock_outputs", "state pull", "blast radius"]
takeaways:
  - "One unit per component gives each its own state, lock and blast radius, so an app change cannot touch the table or bucket."
  - "`dependency` blocks carry outputs between units and set the run order; destroys run in reverse."
  - "`mock_outputs` make the first plan possible; allow them only for `validate` and `plan`, and make mocks look like real values."
  - "Migrate by `state pull`, `state push` into every new unit, then one `moved` and three `removed` blocks per unit."
  - "Plan state boundaries early; moving them later is the most expensive refactor in the path."
---

## A terralith inside every environment

Splitting by environment stopped dev from hurting prod. Inside one environment the same problem remains in miniature: the bucket, the table, the role and the app share one state. A routine change to the app is planned and applied next to the database, and a bug in the module of the app can still reach the data.

The components also behave differently. Stateful things (storage, databases) change rarely and must never be recreated by accident. Stateless things (the app) change daily. They should not share a lock, a plan or a blast radius. Step 6 gives each component its own unit and its own state: **one state per component, per environment**.

```
live/
├── root.hcl
├── prod/
│   ├── env.hcl
│   ├── assets/terragrunt.hcl     stateful
│   ├── table/terragrunt.hcl      stateful
│   ├── role/terragrunt.hcl       needs assets and table
│   └── app/terragrunt.hcl        needs role
└── dev/
    └── (the same four)
```

## Units that read other units

The units with no neighbours are as small as before. A small file next to each environment holds the one value that differs, `live/prod/env.hcl`:

```hcl
locals {
  env = "prod"
}
```

and each unit reads it with `read_terragrunt_config` and `find_in_parent_folders` (the Units & configuration section covers both). `live/prod/assets/terragrunt.hcl`:

```hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

terraform {
  source = "${get_repo_root()}/catalog/modules//assets"
}

inputs = {
  env = read_terragrunt_config(find_in_parent_folders("env.hcl")).locals.env
}
```

The `table` unit is the same with `//table`. The `role` unit needs the names that the two other units create. Their states are separate now, so Terraform cannot see them. A **`dependency` block** tells Terragrunt to read another unit's outputs and pass them in:

```hcl
dependency "assets" {
  config_path = "../assets"

  mock_outputs = {
    name = "mock-assets"
  }
  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
}

dependency "table" {
  config_path = "../table"

  mock_outputs = {
    name = "mock-table"
  }
  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
}

inputs = {
  env         = read_terragrunt_config(find_in_parent_folders("env.hcl")).locals.env
  assets_name = dependency.assets.outputs.name
  table_name  = dependency.table.outputs.name
}
```

(with the same `include` and `terraform` blocks, source `//role`). The `app` unit has one dependency, on `../role`. A dependency does two jobs at once:

| Job | How |
|---|---|
| carry a value | `dependency.assets.outputs.name` is the output `name` of the unit in `../assets`, read from its state |
| set the order | with `run --all`, a unit runs after every unit it depends on; destroys run in the opposite order |

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 234" role="img" aria-label="Four units in one environment, each with its own state file. The units assets and table feed the unit role, and role feeds the unit app. Assets and table are marked as stateful and change rarely; app changes often.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="20" width="190" height="64" rx="10" /><text x="96" y="46">assets</text><text x="96" y="70">prod/assets.tfstate</text></g>
    <g class="node node--call"><rect x="1" y="146" width="190" height="64" rx="10" /><text x="96" y="172">table</text><text x="96" y="196">prod/table.tfstate</text></g>
    <g class="node node--proc"><rect x="278" y="83" width="190" height="64" rx="10" /><text x="373" y="109">role</text><text x="373" y="133">prod/role.tfstate</text></g>
    <g class="node node--ok"><rect x="553" y="83" width="190" height="64" rx="10" /><text x="648" y="109">app</text><text x="648" y="133">prod/app.tfstate</text></g>
    <path class="edge" d="M192 60L276 100" marker-end="url(#sc-head)" />
    <path class="edge" d="M192 170L276 130" marker-end="url(#sc-head)" />
    <path class="edge" d="M469 115H551" marker-end="url(#sc-head)" />
    <text class="edge-label" x="230" y="66">name</text>
    <text class="edge-label" x="230" y="172">name</text>
    <text class="edge-label" x="510" y="104">name</text>
  </svg>
  <figcaption>Four units, four states: arrows carry outputs and set the order; amber units are stateful and change rarely</figcaption>
</figure>

## Mock outputs

A dependency's output only exists after the dependency has been applied. On the first plan of a new environment nothing is applied yet, so `dependency.assets.outputs.name` has no value, and the plan of `role` would fail. **`mock_outputs`** gives the dependency a pretend output for that case.

| Setting | Meaning |
|---|---|
| `mock_outputs` | the values to use when the real outputs do not exist |
| `mock_outputs_allowed_terraform_commands` | the commands that may use them: `["validate", "plan"]` keeps an `apply` from ever running with mock values |
| `mock_outputs_merge_strategy_with_state` | `shallow` merges the mocks with outputs that do exist, instead of treating the unit as "all mocked or all real" |

Two rules from experience. First, the mock should look like the real value: many providers validate their inputs, and an AWS provider will reject `mock-bucket-arn` where it expects `arn:aws:s3:::mock-bucket`. Second, never allow `apply` to use mocks. A failed apply because an output is missing is the correct behavior.

## Migrate the state

The state of each environment is one file with all four components. The goal is four files, each with its own component. It is the same recipe as the last split, with one extra trick, since there are many more states.

1. Save the state of each environment from its old unit (the old `terragrunt.hcl` is still there):

   ```
   $ terragrunt --working-dir live/prod state pull > before-prod.tfstate
   ```

2. Create the four unit directories and delete the old unit file and its `moved.tf`.
3. Push the saved state into every new unit. Terragrunt runs the command inside its working copy, so give the file as an absolute path:

   ```
   $ terragrunt --working-dir live/prod/assets state push "$PWD/before-prod.tfstate"
   ```

   Repeat for `table`, `role` and `app`, and for `dev`.
4. In each unit, rename what stays and forget what goes. In `assets`:

   ```hcl
   moved {
     from = module.assets.random_pet.assets
     to   = random_pet.assets
   }

   removed {
     from = module.table

     lifecycle {
       destroy = false
     }
   }
   ```

   plus the same `removed` block for `module.role` and `module.app`. Every unit has one `moved` and three `removed` blocks.

There is a catch with `role` and `app`. When you push, Terragrunt first evaluates the dependency blocks, and the pushed state of `assets` has no output called `name` yet (it has only the old environment's `app` output). That is why units that have dependencies need, during the migration only, this in each dependency block:

```hcl
mock_outputs_allowed_terraform_commands = ["validate", "plan", "state"]
mock_outputs_merge_strategy_with_state  = "shallow"
```

Plan everything:

```
$ terragrunt run --all plan
[prod/role] tofu: Plan: 0 to add, 1 to change, 0 to destroy, 3 to forget.
[prod/assets] tofu: Plan: 0 to add, 0 to change, 0 to destroy, 3 to forget.
...
```

Read it as before: no destroys, only forgets. The "1 to change" on `role` and `app` is not real: the plan used the mock names, because the real outputs are not in the states yet. Apply, and the units run in dependency order. `assets` and `table` apply first and publish their outputs, so by the time `role` applies the real values are there:

```
$ terragrunt run --all apply
[prod/assets] tofu: Apply complete! Resources: 0 added, 0 changed, 0 destroyed, 3 forgotten.
...
$ terragrunt run --all plan
[prod/assets] tofu: No changes. Your infrastructure matches the configuration.
...
   Succeeded    8
```

Now remove the `moved.tf` and `removed.tf` files and the extra mock settings; the migration is over. Do `dev` before `prod`, and with real stateful resources do one unit at a time.

> **Note:** keep the saved `before-*.tfstate` files until the migration is checked. To redo a unit, push its file again with `-force`; a plain push is refused when the target state has a newer serial.

## The trade-off

| You gain | You pay |
|---|---|
| a change to the app cannot touch the table or the bucket: they are not in its state | many more directories and files: eight units for two environments |
| locks per component: two people can apply different components at once | dependencies must be declared, and a missing one is a failure only at apply time |
| fast plans: a plan in `live/dev/app` refreshes one object | mock outputs are one more concept to learn and keep valid |

It was a lot of work for a small example, and the guide this module follows makes the same point: if the components had been separate units from the start, none of these state moves would have been needed. Plan the state boundaries early; moving them later is possible, but it is the most expensive refactor in the path.

The cost that is left is the repetition: eight `terragrunt.hcl` files, four of them identical across environments. The next module removes that.

> **Key idea:** one unit per component gives each its own state, lock and blast radius; `dependency` blocks carry outputs between units and set the run order, `mock_outputs` make the first plan possible, and the migration is a series of state pushes, `moved` renames and `removed` forgets.

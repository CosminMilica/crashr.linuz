---
title: "Refactor with moved"
order: 2
level: tg-in-practice
summary: "Steps 2 and 3: split the one root into modules and add a second environment, using moved blocks so that no refactor ever destroys infrastructure."
topics: ["moved", "modules", "catalog", "refactoring"]
takeaways:
  - "Terraform keys state by address, so moving code into a module looks like destroy plus create: the scary plan."
  - "A `moved` block maps the old address to the new one, and the state is rewritten with nothing touched in the cloud."
  - "After every refactor, plan first and read for the word \"destroyed\"."
  - "Keep `moved` blocks until everyone with an older state has applied them."
  - "Two environments in one state share their fate: a destroy plan showed 8, not 4."
---

## Why refactor at all

The terralith from the last module works, but the four components are tangled: the role reads `random_pet.assets` directly, and the only way to reuse any of it is to copy and paste. Step 2 puts every component behind a small interface of variables and outputs. Step 3 uses that to create a second environment.

Reusable code goes in a `catalog/modules` directory, outside `live`. Where something is deployed and what can be deployed stay in different places from the start:

```
catalog/modules/
├── assets/    main.tf  variables.tf  outputs.tf  versions.tf
├── table/     main.tf  variables.tf  outputs.tf  versions.tf
├── role/      main.tf  variables.tf  outputs.tf  versions.tf
└── app/       main.tf  variables.tf  outputs.tf  versions.tf
```

Each module keeps its own `versions.tf` with the provider it needs, so a consumer sees the requirement without reading the code. The `assets` module is the old resource moved as it is:

```hcl
resource "random_pet" "assets" {
  length    = 2
  prefix    = var.env
  separator = "-"
}
```

with `variable "env"` in its `variables.tf` and `output "name"` returning `random_pet.assets.id`. The `role` module takes the names it used to read from other resources as variables:

```hcl
resource "terraform_data" "role" {
  input = {
    name   = "${var.env}-role"
    reads  = var.assets_name
    writes = var.table_name
  }
}
```

The wiring now lives in the root module, in `live/main.tf`:

```hcl
module "assets" {
  source = "../catalog/modules/assets"

  env = var.env
}

module "table" {
  source = "../catalog/modules/table"

  env = var.env
}

module "role" {
  source = "../catalog/modules/role"

  env         = var.env
  assets_name = module.assets.name
  table_name  = module.table.name
}

module "app" {
  source = "../catalog/modules/app"

  env       = var.env
  role_name = module.role.name
}
```

## The scary plan

The configuration describes the same four things, so a plan should say "nothing to do". Run it:

```
$ tofu init
$ tofu plan
  # random_id.table will be destroyed
  # (because random_id.table is not in configuration)
  # random_pet.assets will be destroyed
  # (because random_pet.assets is not in configuration)
  # terraform_data.app will be destroyed
  ...
  # module.assets.random_pet.assets will be created
  ...
Plan: 4 to add, 0 to change, 4 to destroy.
```

Terraform keys the state by **address**. The object that used to be `random_pet.assets` has no match in the new configuration, so it is deleted, and `module.assets.random_pet.assets` is created as a new one. Moving a block of code between files or into a module changes addresses, and Terraform cannot know you meant a move. If the pet were a database, applying this would drop it.

## Tell it what moved

A `moved` block says that the object at one address is now at another. Put them next to the module calls, in `live/moved.tf`:

```hcl
moved {
  from = random_pet.assets
  to   = module.assets.random_pet.assets
}

moved {
  from = random_id.table
  to   = module.table.random_id.table
}

moved {
  from = terraform_data.role
  to   = module.role.terraform_data.role
}

moved {
  from = terraform_data.app
  to   = module.app.terraform_data.app
}
```

Plan again:

```
$ tofu plan
  # terraform_data.app has moved to module.app.terraform_data.app
  # random_pet.assets has moved to module.assets.random_pet.assets
  # terraform_data.role has moved to module.role.terraform_data.role
  # random_id.table has moved to module.table.random_id.table

Plan: 0 to add, 0 to change, 0 to destroy.
```

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 194" role="img" aria-label="Before a moved block, the old address random_pet.assets points to a real object and the new address module.assets.random_pet.assets points to nothing, so the plan destroys one and creates the other. With a moved block, the state entry is renamed: only the address changes and the real object is the same.">
    <defs><marker id="mv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="290" height="52" rx="8" /><text x="146" y="56">random_pet.assets</text></g>
    <g class="node node--ok"><rect x="433" y="30" width="310" height="52" rx="8" /><text x="588" y="56">module.assets.random_pet.assets</text></g>
    <g class="node node--proc"><rect x="237" y="116" width="270" height="52" rx="8" /><text x="372" y="142">the real object</text></g>
    <path class="edge" d="M146 83V142H235" marker-end="url(#mv-head)" />
    <path class="edge" d="M588 83V142H509" marker-end="url(#mv-head)" />
    <text class="edge-label" x="372" y="22">moved { from, to }: the state entry is renamed</text>
    <text class="edge-label" x="100" y="107">before</text>
    <text class="edge-label" x="640" y="107">after</text>
  </svg>
  <figcaption>A moved block renames the state entry; the object itself is never touched</figcaption>
</figure>

On apply, Terraform rewrites the address in the state. Nothing is called in the cloud. This is the one skill the whole section keeps using, and the Refactoring section covers `moved` in depth (modules, instances, chains and when to remove the blocks). The practical rule: **after every refactor, plan first and read for the word "destroyed".**

> **Note:** keep a `moved` block until everyone who has an older state (other branches, other environments, a colleague who has not applied yet) has applied it. Removing it early turns their next plan into the scary one.

## Step 3: a second environment

With four modules the next change is mostly copying. First wrap them in one module that stands for "the whole application", `catalog/modules/site`, whose `main.tf` is the four module calls above with `source = "../assets"` and so on and a single variable `env`. Then the root module calls it once per environment:

```hcl
module "prod" {
  source = "../catalog/modules/site"

  env = "prod"
}

module "dev" {
  source = "../catalog/modules/site"

  env = "dev"
}
```

The old calls move one level deeper, so four more `moved` blocks, for example:

```hcl
moved {
  from = module.assets
  to   = module.prod.module.assets
}
```

(a `moved` block can name a whole module, and everything below it follows). The plan now shows `dev` as new and `prod` as moved:

```
Plan: 4 to add, 0 to change, 0 to destroy.
```

Apply it and you have two environments from one definition. Check what the state looks like:

```
$ tofu state list
module.dev.module.app.terraform_data.app
module.dev.module.assets.random_pet.assets
module.dev.module.role.terraform_data.role
module.dev.module.table.random_id.table
module.prod.module.app.terraform_data.app
module.prod.module.assets.random_pet.assets
module.prod.module.role.terraform_data.role
module.prod.module.table.random_id.table
```

Eight objects, one state file.

## What you gained, and what is now at risk

| Gained | Cost |
|---|---|
| each component has a clear interface (variables in, outputs out) | one more level of indirection: to read the resource you open the module |
| one definition for both environments, so they cannot drift apart by copy-paste | a state refactor was needed, and `moved` blocks to maintain |
| new environments are a few lines | a module is code someone must trust, document and test |

And the cost of step 3 itself: both environments are in one state. Ask Terraform what a destroy would do:

```
$ tofu plan -destroy
Plan: 0 to add, 0 to change, 8 to destroy.
```

Eight, not four. A command run in this directory with the wrong variable or a careless `-target` has `prod` within reach, and every plan for a `dev` change also refreshes `prod`. This is the tipping point the next module fixes.

> **Key idea:** modules make the code reusable, and `moved` blocks let you change addresses without touching infrastructure; always plan after a refactor and read for "destroyed", and remember that two environments in one state share their fate.

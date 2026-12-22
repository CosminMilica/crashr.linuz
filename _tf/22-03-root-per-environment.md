---
title: "Root per environment"
order: 3
level: tg-in-practice
summary: "Step 4: split one state into one state per environment with Terraform alone: pull and push the state, then forget what does not belong with removed blocks."
topics: ["state push", "removed", "blast radius", "boilerplate"]
takeaways:
  - "Give each environment its own root module and state, so standing in `live/dev` you cannot change prod."
  - "Migrate with `state pull`, then `state push` into each new root, plus a `moved` for the module you keep."
  - "A `removed` block with `lifecycle { destroy = false }` drops the other environment from state without destroying it."
  - "In the plan, look for \"forget\": entries removed from state, nothing destroyed."
  - "The cost is identical boilerplate per environment and no way to plan or apply them together."
---

## One directory, one state

The cure for "a mistake in dev reaches prod" is to make it impossible by construction: each environment becomes its own **root module** with its own state. Standing in `live/dev` you can only change `dev`, because `prod` is not in that state at all.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 234" role="img" aria-label="One state file holding eight objects, four for prod and four for dev, is copied into two new state files, one for prod and one for dev. In each new state, the four objects of the other environment are forgotten, not destroyed. The result is two states with four objects each.">
    <defs><marker id="rp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="80" width="200" height="70" rx="10" /><text x="101" y="106">old state</text><text x="101" y="132">8 objects</text></g>
    <g class="node node--proc"><rect x="304" y="20" width="200" height="70" rx="10" /><text x="404" y="46">prod state</text><text x="404" y="72">copy of all 8</text></g>
    <g class="node node--proc"><rect x="304" y="140" width="200" height="70" rx="10" /><text x="404" y="166">dev state</text><text x="404" y="192">copy of all 8</text></g>
    <g class="node node--ok"><rect x="543" y="20" width="200" height="70" rx="10" /><text x="643" y="46">prod: 4</text><text x="643" y="72">dev ones forgotten</text></g>
    <g class="node node--ok"><rect x="543" y="140" width="200" height="70" rx="10" /><text x="643" y="166">dev: 4</text><text x="643" y="192">prod ones forgotten</text></g>
    <path class="edge" d="M202 100L302 55" marker-end="url(#rp-head)" />
    <path class="edge" d="M202 130L302 175" marker-end="url(#rp-head)" />
    <path class="edge" d="M505 55H541" marker-end="url(#rp-head)" />
    <path class="edge" d="M505 175H541" marker-end="url(#rp-head)" />
    <text class="edge-label" x="236" y="68">push</text>
    <text class="edge-label" x="236" y="162">push</text>
  </svg>
  <figcaption>Copy the whole state to both new roots, then let each one forget what is not its own</figcaption>
</figure>

The new layout, with the catalog untouched:

```
catalog/modules/...            as before
live/
├── prod/
│   ├── main.tf  outputs.tf  versions.tf     the root of prod
│   └── moved.tf  removed.tf                 temporary
└── dev/
    ├── main.tf  outputs.tf  versions.tf     the root of dev
    └── moved.tf  removed.tf                 temporary
```

Each root has a different state location. In `live/prod/versions.tf`:

```hcl
terraform {
  required_version = ">= 1.10"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "3.8.1"
    }
  }

  backend "local" {
    path = "../../state/prod.tfstate"
  }
}
```

`live/dev/versions.tf` is the same with `dev.tfstate`. With a real backend the difference is the `key` (a different object name in the same bucket). The two files must differ in exactly this, or both roots would share one state again.

`live/prod/main.tf` calls the site module once:

```hcl
module "site" {
  source = "../../catalog/modules/site"

  env = "prod"
}
```

and `live/dev/main.tf` is the same with `env = "dev"`. The outputs file reads `module.site.app`.

## Move the state

Two things must be true before the new roots can plan cleanly: each one needs the old state, and each one must stop caring about the objects that belong to the other environment.

First save the old state, while the old root is still in `live/`:

```
$ cd live
$ tofu state pull > ../before.tfstate
```

Then move the old files into `live/prod`, copy that directory to `live/dev`, edit the two as described above, and in both new roots initialise and push the saved state:

```
$ cd live/prod
$ tofu init
$ tofu state push ../../before.tfstate
$ cd ../dev
$ tofu init
$ tofu state push ../../before.tfstate
```

`state pull` writes the current state to standard output, and `state push` replaces the state of the current backend with a file. Both new states now hold all eight objects. (With a remote backend there is a shortcut: copy the old configuration to the new directory and let `tofu init -migrate-state` offer to copy the state. Pull and push make the same thing explicit, and you keep the file as a backup.)

The address of the old module call has changed from `module.prod` to `module.site`, so `live/prod/moved.tf` says so:

```hcl
moved {
  from = module.prod
  to   = module.site
}
```

and the objects of the other environment must be dropped from this state without destroying them. That is the job of a `removed` block with `destroy = false`:

```hcl
removed {
  from = module.dev

  lifecycle {
    destroy = false
  }
}
```

`live/dev` gets the mirror image: `moved` from `module.dev`, `removed` for `module.prod`. Plan in each root:

```
$ tofu plan
  # module.dev.module.app.terraform_data.app will be removed from the OpenTofu state but will not be destroyed
  ...
  # module.prod.module.app.terraform_data.app has moved to module.site.module.app.terraform_data.app
  ...
Plan: 0 to add, 0 to change, 0 to destroy, 4 to forget.
```

"Forget" is the word to look for: the plan removes four state entries and destroys nothing. Apply both, and check:

```
$ tofu apply -auto-approve
Apply complete! Resources: 0 added, 0 changed, 0 destroyed, 4 forgotten.
$ tofu plan
No changes. Your infrastructure matches the configuration.
```

Now `prod/` and `dev/` hold four objects each in separate states. The old root and the temporary `moved`/`removed` files can go once both have applied.

> **Note:** `destroy = false` is the whole point of the `removed` block here. A `removed` block without it would destroy the real objects. Read the plan for "forget" before you apply, and do one environment at a time when the objects are real.

> **Note:** `state push` refuses a file whose serial is older than the state it would replace. To retry a mistaken push, push the saved file again with `-force`; this is also why you keep `before.tfstate` until the migration is confirmed.

## What this buys and what it costs

You have the safety. A plan in `live/dev` refreshes four objects, takes the `dev` lock only, and cannot touch `prod`. Access can follow the directories: a person or a pipeline role can be allowed to change `dev` and not `prod`.

But look at what you now maintain:

| Per environment | Same in every environment? |
|---|---|
| `main.tf` | the same, apart from the `env` string |
| `outputs.tf` | identical |
| `versions.tf` | identical apart from the state key |
| the backend and provider settings | the same ideas, repeated |

Three environments mean three copies, and a change to the common parts (a provider bump, a new output) is made three times. You also cannot say "plan everything" or "apply `dev` and `staging` together". Each of those gaps is something a tool can close, and that is what Terragrunt is for.

> **Key idea:** one root and one state per environment makes cross-environment mistakes impossible, and Terraform's own `state push` plus `moved` and `removed` blocks can do the migration; the price is identical boilerplate in every directory and no way to run them together.

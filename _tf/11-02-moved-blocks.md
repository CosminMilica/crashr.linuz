---
title: "Moved blocks"
order: 2
level: refactoring
summary: "Rename resources, switch between count and for_each and move code into modules without recreating anything, by recording the old address in a moved block."
topics: ["moved", "count", "for_each", "modules"]
takeaways:
  - "`moved { from = ... to = ... }` renames the state entry before planning, so the object is never touched."
  - "Environments without the old entry ignore the block, so every copy migrates when it next applies."
  - "With an instance key on either side the block covers one instance: `count` to `for_each` needs one block per instance."
  - "A module may only write `moved` blocks about itself and its children; a `count` or `for_each` module needs a key in `to`."
  - "Keep the blocks as long as someone may have the old address, and chain them if an object moves twice."
---

## Say where the object went

A `moved` block records that an object used to live at one address and now lives at another. It has two arguments and nothing else:

```hcl
resource "terraform_data" "frontend" {
  input = "web"
}

moved {
  from = terraform_data.web
  to   = terraform_data.frontend
}
```

Before it plans, Terraform checks the state for an entry at the `from` address. If there is one, it renames that entry to the `to` address, and then plans as usual. The object is never touched, and the plan only mentions the move:

```
$ terraform plan
  # terraform_data.web has moved to terraform_data.frontend
    resource "terraform_data" "frontend" {
        id     = "b1a3710f-efcb-7d12-91dc-de1166930fbe"
        # (2 unchanged attributes hidden)
    }

Plan: 0 to add, 0 to change, 0 to destroy.
```

The block works in any environment that has the old entry. A fresh environment that never had `terraform_data.web` ignores the block and creates `terraform_data.frontend` as normal. So you write the block once and every copy of the configuration (dev, staging, prod) migrates when it next applies.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 220" role="img" aria-label="Three arrows labeled moved connect addresses in the state on the left to addresses in the new code on the right: queue index 0 to queue key orders, queue index 1 to queue key mail, and the root resource frontend to the same resource inside module app.">
    <defs><marker id="mv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="120" y="14">address in the state</text>
    <text class="edge-label" x="575" y="14">address in the code</text>
    <path class="edge" d="M230 55H460" marker-end="url(#mv-head)" />
    <path class="edge" d="M230 115H460" marker-end="url(#mv-head)" />
    <path class="edge" d="M230 175H460" marker-end="url(#mv-head)" />
    <text class="edge-label" x="345" y="45">moved</text>
    <text class="edge-label" x="345" y="105">moved</text>
    <text class="edge-label" x="345" y="165">moved</text>
    <g class="node node--muted"><rect x="10" y="35" width="220" height="40" rx="8" /><text x="120" y="55">queue[0]</text></g>
    <g class="node node--muted"><rect x="10" y="95" width="220" height="40" rx="8" /><text x="120" y="115">queue[1]</text></g>
    <g class="node node--muted"><rect x="10" y="155" width="220" height="40" rx="8" /><text x="120" y="175">frontend</text></g>
    <g class="node node--ok"><rect x="460" y="35" width="230" height="40" rx="8" /><text x="575" y="55">queue["orders"]</text></g>
    <g class="node node--ok"><rect x="460" y="95" width="230" height="40" rx="8" /><text x="575" y="115">queue["mail"]</text></g>
    <g class="node node--ok"><rect x="460" y="155" width="230" height="40" rx="8" /><text x="575" y="175">module.app.frontend</text></g>
  </svg>
  <figcaption>Each moved block renames a state entry; the real objects stay where they are</figcaption>
</figure>

## What you can move

Both addresses may name a resource, a module call, or one instance of either, and they may point into child modules. That covers every common refactoring:

| Change | `from` | `to` |
|---|---|---|
| rename a resource | `terraform_data.web` | `terraform_data.frontend` |
| rename a module call | `module.a` | `module.b` |
| move a resource into a module | `terraform_data.frontend` | `module.app.terraform_data.frontend` |
| add `for_each` to a single resource | `terraform_data.web` | `terraform_data.web["small"]` |
| switch `count` to `for_each` | `terraform_data.queue[0]` | `terraform_data.queue["orders"]` |
| drop `count`, keep one object | `terraform_data.queue[2]` | `terraform_data.queue` |

When both addresses name a whole resource (no instance key), the block covers every instance at once. As soon as one side has a key, the block is about that single instance, so a switch from `count` to `for_each` needs one block per instance:

```hcl
resource "terraform_data" "queue" {
  for_each = toset(["orders", "mail"])
  input    = "queue"
}

moved {
  from = terraform_data.queue[0]
  to   = terraform_data.queue["orders"]
}

moved {
  from = terraform_data.queue[1]
  to   = terraform_data.queue["mail"]
}
```

Adding `count` to a resource that had none is the one case Terraform handles for you: it proposes moving the old object to index `0`. Write the block anyway, so the next reader sees what happened.

```hcl
resource "terraform_data" "solo" {
  count = 1
  input = "solo"
}

moved {
  from = terraform_data.solo
  to   = terraform_data.solo[0]
}
```

## Into a module

Extracting resources into a module is the same move with a longer `to`. Put the resources in `./mod`, call it, and list the old root addresses:

```hcl
module "app" {
  source = "./mod"
}

moved {
  from = terraform_data.frontend
  to   = module.app.terraform_data.frontend
}

moved {
  from = terraform_data.queue
  to   = module.app.terraform_data.queue
}
```

```
Plan: 0 to add, 0 to change, 0 to destroy.
```

Three rules for modules:

- A module may only write `moved` blocks about its own objects and those of its child modules. Addresses are read relative to the module that contains the block.
- If the module call uses `count` or `for_each`, the `to` address needs an instance key: `module.new[2].terraform_data.frontend`.
- You cannot turn a `resource` into a `data` block with `moved`. A resource can move to another resource type only if the provider documents that the two are compatible.

**Splitting a module** (the Modules section covers how to write them) uses the same idea. The old module becomes a thin shim that calls the two new modules and holds `moved` blocks into them, so users of the old module upgrade without a destroy:

```hcl
module "x" {
  source = "./x"
}

module "y" {
  source = "./y"
}

moved {
  from = terraform_data.a
  to   = module.x.terraform_data.a
}

moved {
  from = terraform_data.c
  to   = module.y.terraform_data.c
}
```

## Keep the history

A moved block is a statement about the past, and other people's state may still hold the old address. Deleting the block means their next plan destroys the object.

- In a module you publish, keep every `moved` block for as long as anyone may upgrade from an old version.
- In a private root configuration, remove them only when every environment has applied the change.
- When an object moves twice, **chain** the blocks instead of rewriting the first: environments at either old address then both end up at the newest one.

```hcl
moved {
  from = terraform_data.old
  to   = terraform_data.mid
}

moved {
  from = terraform_data.mid
  to   = terraform_data.renamed_twice
}
```

> **Note:** Moving state by hand with `terraform state mv` does the same job for one run, but it edits the state immediately, leaves no record in the code, and has to be repeated in every environment. The Removed blocks module shows the one case where it is still needed.

> **Key idea:** A `moved` block renames a state entry before the plan, so renaming, restructuring and extracting into modules cost nothing; keep the blocks for as long as an old address may still exist somewhere.

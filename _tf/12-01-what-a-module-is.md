---
title: "Why modules"
order: 1
level: modules
summary: "What a module is, how root and child modules form a tree, what a module call looks like, and when a module is worth writing."
topics: ["module", "root module", "child module", "module block"]
takeaways:
  - "A module is a directory; the one you run in is the root, and any directory a `module` block points at is a child."
  - "Values go in as input variables and come out as outputs read with `module.NAME.OUTPUT`; everything else is hidden."
  - "Resources inside get a `module.NAME.` address prefix, seen in plans, `state list` and `-replace`."
  - "Write a module to name a concept or repeat a group; do not wrap one resource and forward its arguments."
  - "Splitting a long root into `network.tf` and `database.tf` changes no addresses and needs no module."
---

## A directory you can call

You already know that a directory of `.tf` files is a module: the one you run Terraform in is the **root module**. A **child module** is any other directory that a `module` block points at. When you apply, the root calls the child, and the child's resources become part of the same plan, the same state and the same graph.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 262" role="img" aria-label="A tree of modules. The root module calls three child modules named network, app and worker; app and worker use the same directory. The app module calls one nested module, log.">
    <defs><marker id="wm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 110L251 45" marker-end="url(#wm-head)" />
    <path class="edge" d="M181 125L251 125" marker-end="url(#wm-head)" />
    <path class="edge" d="M181 140L251 215" marker-end="url(#wm-head)" />
    <path class="edge" d="M451 125L521 125" marker-end="url(#wm-head)" />
    <text class="edge-label" x="486" y="108">nested</text>
    <g class="node node--proc"><rect x="1" y="100" width="180" height="50" rx="8" /><text x="91" y="125">root module</text></g>
    <g class="node node--ok"><rect x="251" y="20" width="200" height="50" rx="8" /><text x="351" y="45">module "network"</text></g>
    <g class="node node--ok"><rect x="251" y="100" width="200" height="50" rx="8" /><text x="351" y="125">module "app"</text></g>
    <g class="node node--ok"><rect x="251" y="190" width="200" height="50" rx="8" /><text x="351" y="215">module "worker"</text></g>
    <g class="node node--muted"><rect x="521" y="100" width="170" height="50" rx="8" /><text x="606" y="125">module "log"</text></g>
  </svg>
  <figcaption>One root, several calls; app and worker both use <code>./modules/app</code></figcaption>
</figure>

A call is a `module` block. Its label is the local name, `source` says where the code is, and every other argument is an **input** for the module's variables. Here is a small module and its caller. The module takes a name and a word count and returns a greeting:

```hcl
# modules/greeter/variables.tf
variable "name" {
  type        = string
  description = "Who to greet."
}

variable "words" {
  type        = number
  description = "Number of random words in the id."
  default     = 2
}
```

```hcl
# modules/greeter/main.tf
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = ">= 3.5"
    }
  }
}

resource "random_pet" "id" {
  length = var.words
  prefix = var.name
}
```

```hcl
# modules/greeter/outputs.tf
output "greeting" {
  description = "A greeting that contains the random id."
  value       = "hello from ${random_pet.id.id}"
}
```

```hcl
# main.tf in the root module
module "greeter" {
  source = "./modules/greeter"

  name = "web"
}

output "message" {
  value = module.greeter.greeting
}
```

`init` installs the module (for a local path there is nothing to download, it only records it), and `apply` creates the resource inside it:

```
$ terraform init
Initializing modules...
- greeter in modules/greeter

$ terraform apply -auto-approve
module.greeter.random_pet.id: Creation complete after 0s [id=web-mint-walrus]

Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

Outputs:

message = "hello from web-mint-walrus"
```

## What crosses the boundary

A module is a closed box. The caller sees only what the module chooses to export, and the module sees only what the caller passes in.

| Direction | Mechanism | In the example |
|---|---|---|
| in | input variable, set as an argument of the `module` block | `name = "web"` sets `var.name` |
| out | output value, read as `module.<label>.<output>` | `module.greeter.greeting` |
| not visible | everything else: resources, locals, data sources | the caller cannot write `module.greeter.random_pet.id` |
| shared | provider configurations (see the providers lesson later in this section) | the child uses the caller's `random` provider |

Because the box is closed, the resources inside get a longer address that starts with the module path. This is the name you will see in plans, in `state list` and in `-replace` flags:

```
$ terraform state list
module.greeter.random_pet.id
```

A nested call adds another `module.<name>` segment, and an instance key goes after the label: `module.worker["api"].aws_instance.main`. The State section explains addresses in full.

## When a module is worth it

A module is a tool for **naming a concept**: "a service with its queue and its alarms", "a network with three tiers". It hides the resource details behind a handful of inputs, and it gives you one place to fix things for every caller.

| Write a module when | Do not write one when |
|---|---|
| the same group of resources appears more than once (per environment, per team, per region) | you would wrap a single resource and only rename its arguments |
| the group has a name in your architecture ("queue with dead-letter queue") | you cannot find a name for it other than the resource type |
| you want to expose a few safe inputs and hide dozens of settings | the module would simply forward every argument of the resource |
| several teams must follow the same standard | only one place uses it and nothing is likely to repeat |

A thin wrapper around one resource is worse than the resource itself: the reader has to open the module to learn what it does, the inputs lag behind the provider's new arguments, and every change needs two edits.

> **Note:** Modules are not needed to organize files. Splitting a long root module into `network.tf`, `database.tf` and so on costs nothing and changes no addresses. Reach for a module when you need reuse or a boundary, not tidiness.

## Where modules come from

Modules can be local directories, packages in a registry, or repositories and archives. The Sources lesson shows every form; the three phases of a module's life are the same everywhere:

| Phase | Who | What happens |
|---|---|---|
| develop | module author | resources, variables and outputs in one directory, with docs and examples |
| distribute | module author | a Git tag, an archive, or a registry release |
| provision | module user | a `module` block, then `init` and `apply` |

> **Key idea:** A module is a directory called through a `module` block: values go in as inputs and come out as outputs, the resources inside get a `module.<name>` address prefix, and a module earns its place by naming a real concept, not by wrapping one resource.

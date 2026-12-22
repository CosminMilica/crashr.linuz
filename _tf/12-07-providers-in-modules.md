---
title: "Providers inside"
order: 7
level: modules
summary: "Who configures providers when modules are involved: requirements in every module, configuration only in the root, inheritance, the providers map and the legacy pattern that breaks count."
topics: ["required_providers", "providers", "inheritance", "legacy modules"]
takeaways:
  - "Requirements and configuration are separate: every module declares `required_providers`, only the root writes `provider` blocks."
  - "A shared module asks for a minimum version like `>= 3.5`; the strict pin belongs in the root."
  - "The default provider configuration is inherited; aliased ones go through the `providers` map, which turns inheritance off."
  - "A `provider` block inside a module is legacy: it blocks `count`, `for_each` and `depends_on`."
  - "Terraform needs the provider configuration to destroy, so destroy resources before deleting their `provider` block."
---

## Two different things

A module deals with providers in two separate ways, and mixing them up causes most module trouble:

| | What it says | Where it lives |
|---|---|---|
| **requirement** | "I need `hashicorp/random`, version 3.5 or newer, and I call it `random`" | in **every** module that uses the provider, in `required_providers` |
| **configuration** | "use this region, this account, these credentials" | in the **root** module, in `provider` blocks |

Requirements are per module, so Terraform can find one provider version that satisfies all modules together and knows the provider's real source address. Configurations are global to the whole run and are shared down the tree.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 172" role="img" aria-label="The root module holds the provider configurations, the default aws and an aliased aws.east. The default is inherited automatically by module a. Module b receives aws.east only through an explicit providers map. Each child module declares its own provider requirement.">
    <defs><marker id="pm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 35H371" marker-end="url(#pm-head)" />
    <path class="edge" d="M241 115H371" marker-end="url(#pm-head)" />
    <text class="edge-label" x="306" y="26">inherited</text>
    <text class="edge-label" x="306" y="106">providers map</text>
    <g class="node node--proc"><rect x="1" y="10" width="240" height="50" rx="8" /><text x="121" y="35">root: provider "aws"</text></g>
    <g class="node node--call"><rect x="1" y="90" width="240" height="50" rx="8" /><text x="121" y="115">root: aws.east</text></g>
    <g class="node node--ok"><rect x="371" y="10" width="320" height="50" rx="8" /><text x="531" y="35">module a: needs aws</text></g>
    <g class="node node--ok"><rect x="371" y="90" width="320" height="50" rx="8" /><text x="531" y="115">module b: needs aws</text></g>
  </svg>
  <figcaption>The default configuration flows down by itself; an aliased one must be handed over by name</figcaption>
</figure>

## Requirements: each module, loosely

A module declares what it uses, with a **minimum** version:

```hcl
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = ">= 3.5"
    }
  }
}
```

A shared module should ask only for the lowest version that has the features it needs. If it says `~> 3.5`, it forbids a newer major version for every other module in the same configuration. The root module, which picks versions for the whole run, can be strict.

Requirements are **not** inherited. A child module that uses a provider but does not declare it falls back to the `hashicorp` namespace for that name, which is wrong for any provider from another publisher.

## Configuration: only in the root

A module meant to be called by others must not contain `provider` blocks. The root defines them, and children use them:

```hcl
provider "aws" {
  region = "eu-west-1"
}

module "app" {
  source = "./modules/app"
}
```

The default (unaliased) configuration reaches the child by **inheritance**, with no extra code. This is enough whenever one configuration per provider suffices. When a module needs a different one, or an aliased one, pass it with the `providers` map (and let the module expect it with `configuration_aliases`); the Providers section shows the full pattern:

```hcl
module "app_us" {
  source = "./modules/app"

  providers = {
    aws = aws.us
  }
}
```

Keys are the names **inside** the module, values are configurations **in the caller**. Aliased configurations are never inherited, and writing a `providers` argument turns inheritance off for that call.

## The legacy pattern

Before Terraform 0.11 there was no way to pass providers, so authors put `provider` blocks inside their modules. It still loads, which is why you meet old modules like this:

```hcl
# child/main.tf
terraform {
  required_providers {
    tls = {
      source  = "hashicorp/tls"
      version = ">= 4.0"
    }
  }
}

provider "tls" {
  proxy {
    url = "http://proxy.internal:3128"
  }
}

resource "tls_private_key" "id" {
  algorithm = "ED25519"
}
```

Such a module breaks as soon as the caller uses `count`, `for_each` or `depends_on` on it:

```
module "child" {
  source = "./child"
  count  = 2
}
```

```
Error: Module is incompatible with count, for_each, enabled and depends_on

  on main.tf line 3, in module "child":
   3:   count  = 2

The module at module.child is a legacy module which contains its own local
provider configurations, and so calls to it may not use the count, for_each,
enabled or depends_on arguments.
```

(This is OpenTofu's wording. Terraform says "Module does not support count" and names the nested provider block, but the cause and the cure are the same.)

The cure is to delete the `provider` blocks from the module and to configure the provider in the root. There is also a deeper reason for the rule. Terraform needs a provider configuration to **destroy** a resource. A module that carries its own configuration loses it at the very moment you remove the module call, so its resources can no longer be destroyed cleanly. Removing a `provider` block from the root has the same problem: first destroy the resources that use it, then delete the block. Otherwise plan fails and asks you to bring the block back.

## Checklist for module authors

| Do | Do not |
|---|---|
| declare every provider you use in `required_providers`, with a source address and a minimum version | rely on a provider you did not declare |
| leave configuration to the root | write a `provider` block in a reusable module |
| use `configuration_aliases` when you need more than one configuration of a provider | assume the caller has your alias |
| document which configurations the module expects | hide a region or account inside the module |

> **Key idea:** Every module declares which providers it requires, but only the root configures them: the default configuration is inherited, anything else goes through the `providers` map, and a `provider` block inside a module is a legacy pattern that blocks `count`, `for_each` and `depends_on`.

---
title: "Resource block"
order: 1
level: resources
summary: "The block that describes one infrastructure object: type, label, address, arguments, meta-arguments, and what an apply does with it."
topics: ["resource", "address", "meta-arguments", "timeouts"]
takeaways:
  - "The provider decides the type and arguments; the label is yours and only Terraform sees it, never the real object."
  - "The address (`local_file.motd`) is the key in state, so renaming a label looks like delete plus create."
  - "Each resource ends up as create `+`, update in place `~`, replace `-/+` or destroy `-`."
  - "The plan marks the culprit with `# forces replacement`; a replaced database is a deleted database, so read `-/+` and `-` lines."
  - "`timeouts` is defined per provider, not a meta-argument; `random_pet` and `tls_private_key` only keep a value in state."
---

## One block, one object

A **resource** is a thing Terraform creates and keeps up to date: a network, a server, a DNS record, a file on disk. You describe it with a `resource` block. Everything else in this section is about how that block behaves.

```hcl
resource "local_file" "motd" {
  filename = "${path.module}/motd.txt"
  content  = "welcome to the lab\n"
}
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>resource</code><small>keyword</small></span>
    <span class="part part--1"><code>"local_file"</code><small>type</small></span>
    <span class="part part--2"><code>"motd"</code><small>label</small></span>
    <span class="part part--3"><code>{ filename, content }</code><small>arguments</small></span>
  </div>
  <figcaption>The type picks the kind of object, the label names it inside your configuration</figcaption>
</figure>

| Part | Who decides it | Notes |
|---|---|---|
| **type** | the provider | starts with the provider's local name: `local_file` belongs to the `local` provider, `aws_instance` to `aws` |
| **label** | you | only used by Terraform; it never reaches the real object. Unique per type inside a module |
| **arguments** | the provider, mostly | each resource type documents its own required and optional arguments |
| **meta-arguments** | Terraform itself | work on every resource, whatever the provider: `count`, `for_each`, `depends_on`, `lifecycle`, `provider` |

You write the provider arguments to describe the object. You write the meta-arguments to describe how Terraform should handle it. The rest of the section goes through the meta-arguments one by one.

## Addresses

The type and the label together form the resource's **address**: `local_file.motd`. The address is how you refer to the resource in expressions, and it is also the key under which Terraform stores the object in the state. That has a consequence: **renaming a label looks to Terraform like deleting one resource and creating another.** Moving a resource to a new address without touching the real object is covered in the Refactoring section.

When a resource has several instances (next modules), the address gets a suffix.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>local_file</code><small>type</small></span>
    <span class="part part--plain"><code>.</code></span>
    <span class="part part--2"><code>unit</code><small>label</small></span>
    <span class="part part--3"><code>["api"]</code><small>instance key</small></span>
  </div>
  <figcaption>With <code>count</code> the key is a number such as <code>[0]</code>; with <code>for_each</code> it is a string</figcaption>
</figure>

You read an attribute of another resource with its address and the attribute name, for example `local_file.motd.filename`. Resources export their arguments plus extra read-only attributes such as `id`, which are only known after the object exists.

## What apply does

Terraform compares three things: your configuration, the state it recorded last time, and the real object. For each resource it picks one of four actions.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="Three inputs, the configuration, the state and the real objects, feed the plan. The plan produces one of four actions per resource: create, update in place, replace, or destroy.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30L249 90" marker-end="url(#rb-head)" />
    <path class="edge" d="M171 100H249" marker-end="url(#rb-head)" />
    <path class="edge" d="M171 170L249 110" marker-end="url(#rb-head)" />
    <path class="edge" d="M371 90L469 22" marker-end="url(#rb-head)" />
    <path class="edge" d="M371 96L469 74" marker-end="url(#rb-head)" />
    <path class="edge" d="M371 104L469 126" marker-end="url(#rb-head)" />
    <path class="edge" d="M371 110L469 178" marker-end="url(#rb-head)" />
    <g class="node node--proc"><rect x="1" y="8" width="170" height="44" rx="8" /><text x="86" y="30">configuration</text></g>
    <g class="node node--proc"><rect x="1" y="78" width="170" height="44" rx="8" /><text x="86" y="100">state</text></g>
    <g class="node node--proc"><rect x="1" y="148" width="170" height="44" rx="8" /><text x="86" y="170">real objects</text></g>
    <g class="node node--muted"><rect x="250" y="75" width="120" height="50" rx="8" /><text x="310" y="100">plan</text></g>
    <g class="node node--ok"><rect x="470" y="4" width="228" height="36" rx="8" /><text x="584" y="22">+ create</text></g>
    <g class="node node--proc"><rect x="470" y="56" width="228" height="36" rx="8" /><text x="584" y="74">~ update in place</text></g>
    <g class="node node--call"><rect x="470" y="108" width="228" height="36" rx="8" /><text x="584" y="126">-/+ replace</text></g>
    <g class="node node--call"><rect x="470" y="160" width="228" height="36" rx="8" /><text x="584" y="178">- destroy</text></g>
  </svg>
  <figcaption>Each resource ends up with exactly one action per run, or none when everything already matches</figcaption>
</figure>

| Situation | Action | Plan symbol |
|---|---|---|
| in the configuration, not in the state | create | `+` |
| an argument changed and the provider can change it live | update in place | `~` |
| an argument changed and the provider cannot change it live | replace: destroy, then create | `-/+` |
| in the state, gone from the configuration | destroy | `-` |
| nothing differs | nothing | |

Whether an argument can change in place is a property of the resource type. The plan marks the culprit with `# forces replacement`. Here it is for a `random_pet` whose `length` changed:

```
  # random_pet.app must be replaced
-/+ resource "random_pet" "app" {
      ~ id        = "probable-bedbug" -> (known after apply)
      ~ length    = 2 -> 3 # forces replacement
        # (1 unchanged attribute hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.
```

> **Note:** read the plan for `-/+` and `-` lines before every apply. A replaced database is a deleted database. The next module in this section on lifecycle rules shows how to guard those, and the CLI workflow section covers reading plans in depth.

## Timeouts

Some resource types accept a nested `timeouts` block that says how long Terraform waits for a slow operation before giving up. Which operations it supports (`create`, `update`, `delete`, ...) is up to the resource type, so check the provider's page. Values are duration strings.

```hcl
resource "aws_db_instance" "main" {
  identifier     = "orders"
  engine         = "postgres"
  engine_version = "17.4"
  instance_class = "db.t3.micro"

  timeouts {
    create = "60m"
    delete = "2h"
  }
}
```

`timeouts` is not a meta-argument: it is defined by each provider, so resources that do not declare it reject it.

## Built-in and local-only resources

Not every resource has a cloud object behind it. `random_pet`, `random_password` and `tls_private_key` only compute a value and keep it in the state; destroying them just forgets it. `local_file` writes a file on your disk and deletes it on destroy. All of them are good for learning without an account, and the random and tls ones are the standard way to generate a password or key that must stay stable between runs. Terraform also ships one resource of its own, `terraform_data`, that needs no provider at all: the Actions & provisioners section covers it.

> **Key idea:** a resource block is a type plus a label that together form an address; the provider decides the arguments, Terraform's meta-arguments decide the handling, and every apply boils down to create, update in place, replace or destroy per resource.

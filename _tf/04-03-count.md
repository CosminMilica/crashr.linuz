---
title: "count"
order: 3
level: resources
summary: "Making several identical instances of a resource, switching a resource on or off, and the index-shift trap when the list changes."
topics: ["count", "count.index", "splat", "conditional resource"]
takeaways:
  - "`count` makes N instances addressed `name[0]`, `name[1]`; `count.index` is the number, and the value must be known at plan time."
  - "`local_file.worker[*].filename` collects one attribute from every instance."
  - "`count = var.debug ? 1 : 0` is the on/off switch; read the optional resource with `one(res[*].attr)`."
  - "Instances are identified by position, so removing an item from the middle shifts and rebuilds everything after it."
  - "Use `count` for identical interchangeable copies; when each copy has its own name, use `for_each`."
---

## N copies of one block

Add `count` to a resource and Terraform creates that many **instances** from the one block. Inside the block, `count.index` is the instance's number, starting at 0.

```hcl
variable "names" {
  type    = list(string)
  default = ["alpha", "bravo", "charlie"]
}

resource "local_file" "worker" {
  count    = length(var.names)
  filename = "${path.module}/out/${var.names[count.index]}.txt"
  content  = "worker ${count.index}: ${var.names[count.index]}\n"
}
```

Each instance is a separate object with its own state entry: `local_file.worker[0]`, `[1]` and `[2]`. They are created, updated and destroyed independently.

| You write | You get |
|---|---|
| `local_file.worker` | the whole resource: a list of instance objects |
| `local_file.worker[1]` | one instance |
| `local_file.worker[*].filename` | a list with one attribute from every instance (a splat expression) |
| `count.index` | only inside the block: this instance's number |

The value must be a whole number that Terraform can work out **during the plan**. It can come from a variable, a `length()`, or other known values, but not from an attribute that only exists after apply, such as an ID the cloud assigns.

> **Note:** `count` also works on `module` blocks, and on `data` blocks. The rules are the same.

## The on/off switch

The most useful `count` is not 5 but **0 or 1**. A conditional expression turns a resource on and off from a variable:

```hcl
variable "debug" {
  type    = bool
  default = false
}

resource "local_file" "debug_flag" {
  count    = var.debug ? 1 : 0
  filename = "${path.module}/out/debug.txt"
  content  = "debug on\n"
}

output "debug_file" {
  value = one(local_file.debug_flag[*].filename)
}
```

With `debug = false` the resource has zero instances and nothing exists. With `true`, there is one instance with the address `local_file.debug_flag[0]`.

The catch is the reference. `local_file.debug_flag.filename` is an error, because the resource is a list. The splat `[*]` turns it into a list of zero or one items, and `one()` turns that list into the single value, or `null` when it is empty. Keep this pattern in mind: it is how you read an optional resource.

## The index-shift trap

Instances are identified by position. That is fine for a list that only grows at the end, and dangerous for a list that changes in the middle. Remove `"bravo"` from the list above and Terraform sees this:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 186" role="img" aria-label="Before removing bravo, instance 0 is alpha, instance 1 is bravo and instance 2 is charlie. After removing it, instance 0 is still alpha, instance 1 is now charlie so it is replaced, and instance 2 no longer exists so it is destroyed.">
    <defs><marker id="cnt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="48" y="38">before</text>
    <text class="edge-label" x="42" y="154">after</text>
    <path class="edge" d="M190 58V126" marker-end="url(#cnt-head)" />
    <path class="edge" d="M390 58V126" marker-end="url(#cnt-head)" />
    <path class="edge" d="M590 58V126" marker-end="url(#cnt-head)" />
    <text class="edge-label" x="222" y="96">kept</text>
    <text class="edge-label" x="438" y="96">replaced</text>
    <text class="edge-label" x="642" y="96">destroyed</text>
    <g class="node node--proc"><rect x="100" y="16" width="180" height="42" rx="8" /><text x="190" y="37">[0] alpha</text></g>
    <g class="node node--proc"><rect x="300" y="16" width="180" height="42" rx="8" /><text x="390" y="37">[1] bravo</text></g>
    <g class="node node--proc"><rect x="500" y="16" width="180" height="42" rx="8" /><text x="590" y="37">[2] charlie</text></g>
    <g class="node node--ok"><rect x="100" y="130" width="180" height="42" rx="8" /><text x="190" y="151">[0] alpha</text></g>
    <g class="node node--call"><rect x="300" y="130" width="180" height="42" rx="8" /><text x="390" y="151">[1] charlie</text></g>
    <g class="node node--muted"><rect x="500" y="130" width="180" height="42" rx="8" /><text x="590" y="151">[2] gone</text></g>
  </svg>
  <figcaption>Everything after the removed item slides down one index, so its instance now describes a different object</figcaption>
</figure>

The plan, trimmed:

```
  # local_file.worker[1] must be replaced
-/+ resource "local_file" "worker" {
      ~ content  = <<-EOT # forces replacement
          - worker 1: bravo
          + worker 1: charlie
        EOT
      ~ filename = "./out/bravo.txt" -> "./out/charlie.txt" # forces replacement
        # (2 unchanged attributes hidden)
    }

  # local_file.worker[2] will be destroyed
  # (because index [2] is out of range for count)

Plan: 1 to add, 0 to change, 2 to destroy.
```

A person asked for one deletion and the plan rebuilds two objects. With a database or a server in place of a file, that is an outage. If the instances differ from each other in anything other than their number, key them by name instead: that is `for_each`, in the next module.

## When count is right

| Use `count` when | Use something else when |
|---|---|
| the copies are identical and interchangeable (a pool of 3 workers) | each copy has its own name or settings |
| you need an on/off switch (`0` or `1`) | the collection is a list you will edit in the middle |
| the number is the thing you configure | removing one item must not touch the others |

> **Key idea:** `count` stamps out interchangeable copies identified by number, and it is the standard on/off switch for one optional resource; because the number is the identity, removing an item from the middle of a list shifts everything after it.

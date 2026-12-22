---
title: "for_each"
order: 4
level: resources
summary: "One instance per key of a map or set, stable addresses, chaining resources, the plan-time limits, and a decision table for count versus for_each."
topics: ["for_each", "each.key", "toset", "count vs for_each"]
takeaways:
  - "`for_each` takes a map or a set of strings and keys each instance by name, so removing one touches only that instance."
  - "`each.key` is the key and `each.value` the value; for a set they are the same string; a list needs `toset(...)`."
  - "Use a map of objects when copies need different settings, and chain `for_each = random_pet.service` to keep keys aligned."
  - "Keys must be known at plan time; keep keys static and let only the values be unknown after apply."
  - "Default to `for_each` for collections of named things and `count` for the on/off switch; switching changes every address."
---

## One instance per key

`for_each` takes a **map** or a **set of strings** and creates one instance for every element. The instance is identified by the key, not by a position, so adding or removing one element touches only that instance.

```hcl
variable "names" {
  type    = set(string)
  default = ["alpha", "bravo", "charlie"]
}

resource "local_file" "worker" {
  for_each = var.names
  filename = "${path.module}/out/${each.key}.txt"
  content  = "worker: ${each.value}\n"
}
```

Inside the block `each.key` is the map key or the set member, and `each.value` is the map value. For a set the two are the same string. The addresses carry the key: `local_file.worker["alpha"]`.

Remove `"bravo"` from the set, the same change that broke the `count` version, and the plan is what you wanted:

```
  # local_file.worker["bravo"] will be destroyed
  # (because key ["bravo"] is not in for_each map)
  - resource "local_file" "worker" {
      - filename = "./out/bravo.txt" -> null
      ...
    }

Plan: 0 to add, 0 to change, 1 to destroy.
```

## Sets and maps

A list is rejected. `for_each` does not convert it for you, because turning a list into a set drops the order and the duplicates, and Terraform wants you to decide that:

```
Error: Invalid for_each argument

  on main.tf line 7, in resource "random_pet" "from_list":
   7:   for_each = var.names
    ├────────────────
    │ var.names is a list of string

The given "for_each" argument value is unsuitable: the "for_each" argument
must be a map, or set of strings, and you have provided a value of type list
of string.
```

Two fixes: wrap it with `toset(var.names)`, or declare the variable as `set(string)` as above.

When the copies need different settings, use a map. A map of objects is the common shape for "a family of similar things":

```hcl
variable "services" {
  type = map(object({
    port     = number
    replicas = number
  }))
  default = {
    api = { port = 8080, replicas = 3 }
    web = { port = 80, replicas = 2 }
  }
}

resource "random_pet" "service" {
  for_each = var.services
  length   = 1
  prefix   = each.key
}
```

Here `each.value.port` and `each.value.replicas` are available to every instance. To loop over something that is not a map or set yet, such as a nested structure, build one with a `for` expression first: expressions are covered in their own section.

## Chaining

A resource with `for_each` is, to everything else, a map from key to object. That lets you feed one resource into the next so that the keys always match:

```hcl
resource "local_file" "unit" {
  for_each = random_pet.service
  filename = "${path.module}/out/${each.key}.conf"
  content  = "name=${each.value.id}\nport=${var.services[each.key].port}\n"
}
```

Here `each.value` is a whole `random_pet` object. One file exists per pet, the keys are always the same on both sides, and the dependency is clear from the code. Reading one instance is `local_file.unit["web"].filename`; reading them all is a `for` expression such as `{ for k, f in local_file.unit : k => f.filename }`.

## What the keys may contain

Terraform must know every key during the plan, because the keys become addresses. If a key depends on something only known after apply, planning stops:

```hcl
resource "random_pet" "suffix" {
  length = 1
}

resource "local_file" "per_name" {
  for_each = toset(["a-${random_pet.suffix.id}"])
  filename = "${path.module}/${each.key}.txt"
  content  = "hello\n"
}
```

```
Error: Invalid for_each argument

   6:   for_each = toset(["a-${random_pet.suffix.id}"])
    ├────────────────
    │ random_pet.suffix.id is a string, known only after apply

The "for_each" set includes values derived from resource attributes that
cannot be determined until apply, and so Terraform cannot determine the full
set of keys that will identify the instances of this resource.

When working with unknown values in for_each, it's better to use a map value
where the keys are defined statically in your configuration and where only
the values contain apply-time results.
```

| Rule | Why |
|---|---|
| keys must be known at plan time | they name the instances |
| it is fine for the **values** of a map to be unknown | only the keys form addresses: keep keys static and put apply-time results in values |
| no keys from `uuid()`, `timestamp()` or other impure functions | they would change on every run |
| no sensitive values as the collection | keys are shown in plan output and state |

The last row has a workaround: if only the values are secret, take the keys with `toset([for k, v in local.map : k])`. Sensitive data in general belongs to the Secrets section.

## count or for_each?

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="A decision from the top node. If the copies are identical, or you need an on or off switch, the number is their identity and you use count. If the copies are named items with their own settings, the name is their identity and you use for_each.">
    <defs><marker id="fe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M340 48L190 116" marker-end="url(#fe-head)" />
    <path class="edge" d="M404 48L554 116" marker-end="url(#fe-head)" />
    <text class="edge-label" x="190" y="72">number is identity</text>
    <text class="edge-label" x="554" y="72">name is identity</text>
    <g class="node node--muted"><rect x="267" y="6" width="210" height="42" rx="8" /><text x="372" y="27">which kind of copies?</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="330" height="60" rx="8" /><text x="166" y="140">count</text><text x="166" y="162">identical copies, on/off switch</text></g>
    <g class="node node--ok"><rect x="413" y="120" width="330" height="60" rx="8" /><text x="578" y="140">for_each</text><text x="578" y="162">named items, own settings</text></g>
  </svg>
  <figcaption>Number is identity for <code>count</code>, name is identity for <code>for_each</code></figcaption>
</figure>

| Question | `count` | `for_each` |
|---|---|---|
| Identity of an instance | its position: `[0]` | its key: `["api"]` |
| Remove an item from the middle | later instances shift | only that instance goes |
| Per-instance settings | awkward: look up by index | natural: `each.value` |
| Optional resource | `count = var.on ? 1 : 0` | `for_each = var.on ? toset(["x"]) : toset([])`, clumsy |
| Input type | a number | a map or a set of strings |
| Use both on one block | no | no |

Default to `for_each` for any collection of named things and to `count` for the on/off switch. Changing a resource from one to the other changes every address; the Refactoring section shows how to do that without recreating the objects.

> **Key idea:** `for_each` keys each instance by name, so edits to the collection touch only the affected instance; the keys have to be known at plan time, and a map of objects is the easy way to give every instance its own settings.

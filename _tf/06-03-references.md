---
title: "References"
order: 3
level: expressions
summary: "The named values you can refer to (var, local, resource, data, module, path, each, count), the shape of a reference with count or for_each, implicit dependencies and unknown values."
topics: ["var", "local", "count.index", "known after apply"]
takeaways:
  - "References start from a fixed list: `var`, `local`, `data`, `module`, `path`, `terraform.workspace`, `count`, `each`, or a type."
  - "Prefer `path.module` over `path.cwd`, and pass `terraform.workspace` or `path.*` results into child modules as variables."
  - "A `count` resource is a list (`x[1]`, `x[*].id`); a `for_each` resource is a map keyed by name."
  - "References build the dependency graph, so you need `depends_on` only when no reference exists."
  - "Unknown values show `(known after apply)` and may never decide `count` or `for_each`; use values known at plan time."
---

## The names you can use

Every reference starts with one of a fixed set of names. Anything that matches none of them is read as a resource type.

| You write | It is | Example |
|---|---|---|
| `var.NAME` | an input variable | `var.region` |
| `local.NAME` | a local value | `local.full_name` |
| `TYPE.NAME` | a managed resource | `random_pet.one` |
| `data.TYPE.NAME` | a data source | `data.archive_file.bundle` |
| `module.NAME` | a child module's outputs | `module.network.vpc_id` |
| `path.module` | directory of the module that contains the expression | `"${path.module}/files"` |
| `path.root` | directory of the root module | |
| `terraform.workspace` | the selected workspace name | `"app-${terraform.workspace}"` |
| `count.index` | the instance number inside a `count` resource | `"web-${count.index}"` |
| `each.key`, `each.value` | the current element inside a `for_each` resource | `each.value.size` |

The last two rows exist only inside the resource that uses `count` or `for_each`. `self` exists only in a few special places such as postconditions and provisioners (see the Resources section and the Actions & provisioners section).

> **Note:** these names look like attribute paths but are not real objects. You cannot write `var["region"]` instead of `var.region`, and you cannot loop over "all resources of a type" with `random_pet` as the collection. Reference the resources you need by name.

Three of them deserve care:

- `path.module` is the right base for files shipped inside a module. `path.cwd` is the directory where you ran Terraform and changes from machine to machine: avoid it.
- `terraform.workspace` and `path.*` make a value depend on where you run. Use them in the root module and pass the result into child modules as an input variable, so that a shared module can be called twice.
- A variable of an object type only exposes the attributes in its type (see the last lesson of this section), even if the caller passed more.

## The shape of a resource reference

What `random_pet.x` is depends on the meta-argument of the resource:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 210" role="img" aria-label="A reference to a resource called random_pet.x has a different shape depending on the resource's meta-arguments. With no meta-argument it is one object. With count it is a list of objects. With for_each it is a map of objects.">
    <defs><marker id="refs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M210 105H260V35H400" marker-end="url(#refs-head)" />
    <path class="edge" d="M210 105H400" marker-end="url(#refs-head)" />
    <path class="edge" d="M210 105H260V175H400" marker-end="url(#refs-head)" />
    <text class="edge-label" x="330" y="26">none</text>
    <text class="edge-label" x="330" y="96">count</text>
    <text class="edge-label" x="330" y="166">for_each</text>
    <g class="node node--proc"><rect x="10" y="80" width="200" height="50" rx="8" /><text x="110" y="105">random_pet.x</text></g>
    <g class="node node--ok"><rect x="400" y="10" width="230" height="50" rx="8" /><text x="515" y="35">one object</text></g>
    <g class="node node--call"><rect x="400" y="80" width="230" height="50" rx="8" /><text x="515" y="105">list of objects</text></g>
    <g class="node node--call"><rect x="400" y="150" width="230" height="50" rx="8" /><text x="515" y="175">map of objects</text></g>
  </svg>
  <figcaption>One resource block, three possible shapes: the meta-argument decides how you read it</figcaption>
</figure>

| Resource has | Read one instance | Read all instances |
|---|---|---|
| nothing | `random_pet.one.id` | |
| `count` | `random_pet.counted[1].id` | `random_pet.counted[*].id` |
| `for_each` | `random_pet.keyed["db"].id` | `[for k, p in random_pet.keyed : p.id]` or `values(random_pet.keyed)[*].id` |

Output of the examples in the table above:

```
all_counted = [
  "c0-ethical-oyster",
  "c1-next-ray",
]
by_key = "db-mature-sawfish"
all_keyed = [
  "db-mature-sawfish",
  "web-regular-treefrog",
]
```

(The `[*]` and `for` forms are explained in the lesson on `for` and splat expressions.) The same rules apply to data sources and modules: a `for_each` module is a map of objects whose attributes are the module's outputs.

Nested blocks inside a resource follow the same logic. For a repeated block use a splat: `aws_instance.example.ebs_block_device[*].device_name`. For a block type whose blocks have a label, use the label as the key: `aws_instance.example.device["foo"].size`.

## References create the order

You never write "create the network before the server". When an argument contains `aws_vpc.main.id`, Terraform sees the reference and builds the dependency graph from it: the server waits for the VPC. This is an **implicit dependency**, and it covers resources, data sources and modules alike. Only when there is no reference, but a hidden ordering still matters, do you need `depends_on` (the Resources section).

## Values not yet known

At plan time some attributes do not exist yet: an ID chosen by the provider on creation, for instance. Terraform marks them as **unknown** and prints `(known after apply)`. Anything computed from an unknown value is also unknown: for example a string with an unknown part is unknown.

Unknown values cause one classic error. `count` (and `for_each` keys) must be known at plan time, because Terraform has to know how many instances exist to build the plan:

```hcl
resource "random_integer" "n" {
  min = 1
  max = 3
}

resource "random_pet" "p" {
  count = random_integer.n.result
}
```

```
Error: Invalid count argument

  on main.tf line 15, in resource "random_pet" "p":
  15:   count = random_integer.n.result

The "count" value depends on resource attributes that cannot be determined
until apply, so Terraform cannot predict how many instances will be created.
```

The fix is to drive `count` or `for_each` from values you know when you write the plan: variables, locals built from them, or data from a source that can be read at plan time. A data source whose arguments are unknown is also postponed to apply time, and its results become unknown too.

> **Note:** values from a resource attribute that the provider marks sensitive stay hidden in the plan (`(sensitive value)`), and so does everything derived from them. They are still stored in clear text in the state (the Secrets section).

> **Key idea:** a reference is a name from a short fixed list (`var`, `local`, `data`, `module`, `path`, `each`, `count`, or a resource), and a `count` or `for_each` resource changes its shape to a list or a map. References also build the dependency graph, and an unknown value, shown as `(known after apply)`, may never decide how many instances exist.

---
title: "Collections"
order: 4
level: functions
summary: "List, set and map functions, and the recipes that feed for_each: flatten, merge, setproduct and zipmap."
topics: ["flatten", "merge", "setproduct", "lookup"]
takeaways:
  - "`element` wraps around past the end, but plain indexing like `zones[4]` is an error."
  - "`merge` combines maps with later arguments winning, so put defaults first and overrides last; a `null` argument is skipped."
  - "`lookup(map, key, default)` covers a missing key, and `zipmap(keys, values)` builds a map from two lists."
  - "`setsubtract(all, excluded)` excludes items, and `setproduct` gives every combination for a `for_each` map."
  - "To feed `for_each` from nested data, `flatten` nested `for` expressions and build keys from names, never list positions."
---

## Lists

| Function | Does | Example | Result |
|---|---|---|---|
| `length` | count items (also map entries, string characters) | `length(["a", "b"])` | `2` |
| `concat` | join lists end to end | `concat(["a"], ["b", "c"])` | `["a", "b", "c"]` |
| `distinct` | drop duplicates, keep first | `distinct(["a", "b", "a"])` | `["a", "b"]` |
| `compact` | drop empty strings and nulls | `compact(["a", "", "b"])` | `["a", "b"]` |
| `contains` | membership test | `contains(["a", "b"], "b")` | `true` |
| `index` | position of a value | `index(["a", "b"], "b")` | `1` |
| `element` | item by position, wrapping around | `element(["a", "b", "c"], 4)` | `"b"` |
| `slice` | a range: start inclusive, end exclusive | `slice(["a", "b", "c", "d"], 1, 3)` | `["b", "c"]` |
| `reverse` | reverse order | `reverse([1, 2, 3])` | `[3, 2, 1]` |
| `sort` | sort strings (capitals first) | `sort(["b", "a", "C"])` | `["C", "a", "b"]` |
| `range` | a list of numbers | `range(1, 10, 3)` | `[1, 4, 7]` |
| `chunklist` | split into groups of N | `chunklist(["a", "b", "c"], 2)` | `[["a", "b"], ["c"]]` |
| `alltrue`, `anytrue` | all / any bool is true | `alltrue([true, false])` | `false` |

`element` is the one that surprises: an index past the end wraps to the start. That is useful for spreading instances over a short list of zones, and it hides mistakes if you did not mean it. Plain indexing, `zones[4]`, errors out instead.

`alltrue` and `anytrue` are made for validation: `alltrue([for p in var.ports : p > 0 && p < 65536])`.

## Maps

| Function | Does | Example |
|---|---|---|
| `keys`, `values` | the keys (sorted) or the values (in key order) | `keys({b = 1, a = 2})` is `["a", "b"]` |
| `lookup(map, key, default)` | value or a default when the key is missing | `lookup({a = 1}, "z", 0)` is `0` |
| `merge(maps...)` | combine; later arguments win | `merge({a = 1, b = 2}, {b = 3})` is `{a = 1, b = 3}` |
| `zipmap(keys, values)` | build a map from two lists | `zipmap(["a", "b"], [1, 2])` is `{a = 1, b = 2}` |
| `transpose` | turn key to values into value to keys | `transpose({a = ["x", "y"], b = ["x"]})` is `{x = ["a", "b"], y = ["a"]}` |

`merge` is the workhorse for tags. Defaults first, overrides last. A `null` argument is skipped.

```hcl
variable "tags" {
  type    = map(string)
  default = { owner = "platform" }
}

variable "environment" {
  type    = string
  default = "prod"
}

locals {
  common_tags = { managed_by = "terraform" }
  tags        = merge(local.common_tags, var.tags, { env = var.environment })
}
```

If you only need one value from a map you usually write `map.key`. Use `lookup` when the key may be absent and you have a sane default. For an object attribute that may be absent, `try` is the better tool (the Safe access lesson).

## Sets

Sets are unordered and unique, and these functions return sets.

| Function | Result | Example |
|---|---|---|
| `setunion` | everything from all sets | `setunion(["a"], ["b", "a"])` is `["a", "b"]` |
| `setintersection` | only what all share | `setintersection(["a", "b"], ["b", "c"])` is `["b"]` |
| `setsubtract` | first set minus second | `setsubtract(["a", "b"], ["b"])` is `["a"]` |
| `setproduct` | every combination, as a list of lists | `setproduct(["dev", "prod"], ["web", "db"])` |

`setsubtract` is how you exclude: `setsubtract(var.all_regions, var.disabled_regions)`.

## Recipe: flatten for `for_each`

`for_each` wants one flat collection: one element per resource instance. Real data is nested, for example networks that each hold several subnets. Two nested `for` expressions inside `flatten` turn the tree into a flat list, and a last `for` makes it a map with a unique key per instance.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 164" role="img" aria-label="Four steps. A nested map of networks, each with subnets, goes through two nested for expressions inside flatten and becomes a flat list of objects, one per subnet. A for expression then turns the list into a map with a unique key per subnet. The for_each argument of the resource takes the map and creates one instance per key.">
    <defs><marker id="col-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="50" width="140" height="56" rx="8" /><text x="71" y="68">nested</text><text x="71" y="90">map</text></g>
    <g class="node node--proc"><rect x="196" y="50" width="140" height="56" rx="8" /><text x="266" y="68">flat list</text><text x="266" y="90">of objects</text></g>
    <g class="node node--proc"><rect x="391" y="50" width="140" height="56" rx="8" /><text x="461" y="68">map with</text><text x="461" y="90">unique keys</text></g>
    <g class="node node--ok"><rect x="586" y="50" width="113" height="56" rx="8" /><text x="642" y="68">one per</text><text x="642" y="90">key</text></g>
    <path class="edge" d="M143 78H194" marker-end="url(#col-head)" />
    <path class="edge" d="M338 78H389" marker-end="url(#col-head)" />
    <path class="edge" d="M533 78H584" marker-end="url(#col-head)" />
    <text class="edge-label" x="168" y="42">flatten</text>
    <text class="edge-label" x="363" y="42">for</text>
    <text class="edge-label" x="558" y="42">for_each</text>
  </svg>
  <figcaption>Flatten the tree, key each leaf, then let for_each count the instances</figcaption>
</figure>

```hcl
variable "networks" {
  type = map(object({
    cidr    = string
    subnets = map(number)
  }))
  default = {
    app = { cidr = "10.0.0.0/20", subnets = { web = 0, api = 1 } }
    db  = { cidr = "10.0.16.0/20", subnets = { primary = 0 } }
  }
}

locals {
  subnet_list = flatten([
    for net_name, net in var.networks : [
      for sub_name, index in net.subnets : {
        key  = "${net_name}-${sub_name}"
        cidr = cidrsubnet(net.cidr, 4, index)
      }
    ]
  ])
  subnets = { for s in local.subnet_list : s.key => s.cidr }
}

resource "terraform_data" "subnet" {
  for_each = local.subnets
  input    = each.value
}
```

That plans three instances: `app-web` (`10.0.0.0/24`), `app-api` (`10.0.1.0/24`) and `db-primary` (`10.0.16.0/24`). The key is the instance's identity in state, so build it from names, never from list positions: reordering the input then changes nothing.

> **Note:** `flatten` only flattens lists inside lists. Lists that sit inside maps or objects are left alone, which is why the inner `for` produces a list of objects and the outer `flatten` removes the wrapper.

## Recipe: every combination with `setproduct`

When you need the cross of two sets, say each app in each environment, `setproduct` gives the pairs and a `for` expression labels them.

```hcl
locals {
  environments = ["dev", "prod"]
  apps         = ["web", "db"]

  deployments = {
    for pair in setproduct(local.environments, local.apps) :
    "${pair[0]}-${pair[1]}" => { env = pair[0], app = pair[1] }
  }
}
```

`local.deployments` has four keys: `dev-web`, `dev-db`, `prod-web`, `prod-db`. Use it as a `for_each`.

## Recipe: make the right collection

| You have | You want | Use |
|---|---|---|
| a list with duplicates | unique items | `distinct(list)` or `toset(list)` |
| list of strings, maybe empty ones | no empty ones | `compact(list)` |
| two lists (names, values) | a map | `zipmap(names, values)` |
| several maps | one map | `merge(map1, map2)` |
| a list of lists | one list | `flatten(list)` |
| a set and an exclusion set | the difference | `setsubtract(all, excluded)` |
| a map | its keys as a sorted list | `keys(map)` |

> **Key idea:** `merge` combines maps with later winners, `flatten` plus nested `for` expressions turns nested data into a keyed map that `for_each` can use, and keys built from names keep instances stable.

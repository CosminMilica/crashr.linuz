---
title: "for & splat"
order: 5
level: expressions
summary: "Transform and filter collections with for expressions, choose a list or a map result with the brackets, group with the ellipsis, and use the [*] splat shortcut."
topics: ["for expression", "if filter", "grouping ...", "splat [*]"]
takeaways:
  - "`[for ...]` makes a list and `{for k, v in x : key => value}` makes a map; add `if` to filter."
  - "With one name you get the value, even for a map; with two you get key (or index) and value."
  - "Duplicate object keys are an error; add `...` after the value expression to group them into lists."
  - "`[*]` is shorthand for one attribute of every element, but it does not work on maps or `for_each` resources."
  - "`x[*]` turns a null into an empty list and a single value into a one-item list, which is what optional blocks need."
---

## Transforming a collection

A **`for` expression** builds a new collection from an existing one. It runs an expression for each element and collects the results. It is the language's `map` and `filter` in one.

```hcl
variable "ports" {
  type    = list(number)
  default = [80, 443, 8080]
}

locals {
  labelled = [for i, p in var.ports : "${i}:${p}"]
  open     = [for p in var.ports : p if p < 1024]
}
```

```
> local.labelled
[
  "0:80",
  "1:443",
  "2:8080",
]
> local.open
[
  80,
  443,
]
```

The parts, left to right: the brackets, `for`, one or two names, `in`, the input, a colon, the result expression, and an optional `if` filter.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 190" role="img" aria-label="A for expression takes a list, set, tuple, map or object as input. It evaluates the result expression for each element that passes the optional if filter. Square brackets collect the results into a list-like tuple. Curly braces with key arrow value collect them into a map-like object.">
    <defs><marker id="for-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 85H230" marker-end="url(#for-head)" />
    <path class="edge" d="M470 85H500V35H540" marker-end="url(#for-head)" />
    <path class="edge" d="M470 85H500V135H540" marker-end="url(#for-head)" />
    <text class="edge-label" x="515" y="26">[ ]</text>
    <text class="edge-label" x="515" y="126">{ }</text>
    <g class="node node--proc"><rect x="10" y="60" width="160" height="50" rx="8" /><text x="90" y="85">collection</text></g>
    <g class="node node--call"><rect x="230" y="50" width="240" height="70" rx="8" /><text x="350" y="73">for k, v in c :</text><text x="350" y="98">expr if cond</text></g>
    <g class="node node--ok"><rect x="540" y="10" width="170" height="50" rx="8" /><text x="625" y="35">tuple</text></g>
    <g class="node node--ok"><rect x="540" y="110" width="170" height="50" rx="8" /><text x="625" y="135">object</text></g>
  </svg>
  <figcaption>The input is any collection, the brackets around the expression choose the result</figcaption>
</figure>

## One name or two

| Input | `for v in x` | `for k, v in x` |
|---|---|---|
| list or tuple | `v` is the element | `k` is the index (0, 1, ...) |
| set | `v` is the element | same as `v` |
| map or object | `v` is the value | `k` is the key |

With a single name you always get the **value**, even for a map. To loop over the keys write `for k in keys(var.map)`.

## List result or map result

The brackets around the expression decide the result:

| Brackets | Result | Form |
|---|---|---|
| `[ ... ]` | tuple (usable where a list is expected) | `[for s in x : upper(s)]` |
| `{ ... }` | object (usable where a map is expected) | `{for s in x : s => upper(s)}` |

The object form needs two expressions separated by `=>`: the key and the value. Take this map of users:

```hcl
variable "users" {
  type = map(object({
    role  = string
    admin = bool
  }))
  default = {
    ana  = { role = "viewer", admin = false }
    bob  = { role = "editor", admin = false }
    cleo = { role = "viewer", admin = true }
  }
}
```

```
> { for name, u in var.users : name => u.role if u.admin }
{
  "cleo" = "viewer"
}
> [for name in keys(var.users) : upper(name)]
[
  "ANA",
  "BOB",
  "CLEO",
]
```

Splitting one collection into two is two `for` expressions with opposite filters: `if u.admin` and `if !u.admin`.

**Ordering.** Turning an unordered collection (map, object, set) into a list needs an order. Terraform sorts maps by key and sets of strings by value, so the results above are alphabetical, not in the order you typed them. For a set of other types the order is not promised: if the order is irrelevant, wrap the result in `toset(...)` so the reader knows.

## Grouping

Object keys must be unique. If two elements produce the same key, you get an error:

```
> { for n, u in var.users : u.role => n }
Error: Duplicate object key
Two different items produced the key "viewer" in this 'for' expression. If
duplicates are expected, use the ellipsis (...) after the value expression to
enable grouping by key.
```

Put `...` after the value expression to switch to **grouping mode**: each key now holds a list of all its values.

```
> { for n, u in var.users : u.role => n... }
{
  "editor" = [
    "bob",
  ]
  "viewer" = [
    "ana",
    "cleo",
  ]
}
```

This inverts "name to role" into "role to names" in one line.

## Splat: the short form

When a `for` expression only picks one attribute from every element, the **splat** `[*]` says it shorter:

| Splat | Same as |
|---|---|
| `local.servers[*].ip` | `[for s in local.servers : s.ip]` |
| `local.servers[*].tags[0].name` | `[for s in local.servers : s.tags[0].name]` |

Splat works on lists, sets and tuples. It does **not** work on maps or on a resource with `for_each` (that is a map): use a `for` expression, or `values(...)[*]`. Older code uses the legacy form `.*`, supported for compatibility but with a different treatment of indexes after it. Write `[*]` in new code.

Splat has one more behaviour that is easy to miss. Applied to a single value that is not a list, it wraps it in a one-element list, and applied to `null` it gives an empty list:

```
> var.owner[*]
[]
> length(var.owner[*])
0
```

(with `var.owner` an object variable whose default is `null`). So `x[*]` turns "an optional single thing" into "zero or one things", which is exactly what the next lesson, `dynamic` blocks, needs to make an optional block. Use it only where the context shows you are dealing with a collection, such as `for_each`.

> **Key idea:** `[for ...]` makes a list and `{for k, v in ... : key => value}` makes a map; add `if` to filter and `...` to group duplicate keys. `[*]` is the shorthand for "this attribute of every element", and it turns a nullable value into a list of zero or one items.

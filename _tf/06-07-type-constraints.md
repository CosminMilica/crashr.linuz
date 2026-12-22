---
title: "Type constraints"
order: 7
level: expressions
summary: "Write the type of a variable: primitives, list, set, map, object, tuple, optional attributes with defaults, any, and how Terraform converts or rejects what the caller passes."
topics: ["type constraint", "object", "optional()", "any"]
takeaways:
  - "A `type` turns a wrong input into a clear error up front; spell out element types, since bare `list` means `list(any)`."
  - "Terraform converts compatible values: numbers to strings, tuples to lists, objects to maps, and extra object keys are dropped."
  - "`object` requires every attribute; `optional(type, default)` lets callers omit one, and without a default it becomes `null`."
  - "An attribute with a non-null default is never `null` in the module, so passing `null` keeps the default."
  - "Use `any` only for data passed through untouched, like into `jsonencode`; if the module reads attributes, write the exact type."
---

## Types you write, not values

Until now you used values. A **type constraint** describes a *kind* of value, and you write one in the `type` argument of an input variable. It looks like an expression but is its own small syntax. A good constraint turns a wrong input into a clear error at the start of the run, rather than a confusing failure deep inside a resource.

| Constraint | Accepts |
|---|---|
| `string`, `number`, `bool` | one value of that primitive type |
| `list(T)` | an ordered sequence, every element of type `T` |
| `set(T)` | unique elements of type `T`, no order |
| `map(T)` | string keys, every value of type `T` |
| `object({ a = T1, b = T2 })` | exactly these named attributes, each with its own type |
| `tuple([T1, T2])` | exactly this many elements, each position with its own type |
| `any` | a placeholder, see below |

`list(string)` and `list(number)` are different types. `list` alone means `list(any)`: it is accepted for old code, and new code should spell out the element type.

## What happens to the caller's value

Terraform does not demand an exact match. It **converts** the value if it can, and fails if it cannot:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="The caller passes a value. Terraform compares it with the variable's type constraint. If the value can be converted, the variable holds the converted value, with missing optional attributes filled in and extra object attributes dropped. If it cannot be converted, the run stops with an invalid value error.">
    <defs><marker id="tc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 85H250" marker-end="url(#tc-head)" />
    <path class="edge" d="M440 85H460V35H530" marker-end="url(#tc-head)" />
    <path class="edge" d="M440 85H460V135H530" marker-end="url(#tc-head)" />
    <text class="edge-label" x="495" y="26">fits</text>
    <text class="edge-label" x="495" y="126">cannot</text>
    <g class="node node--proc"><rect x="10" y="60" width="160" height="50" rx="8" /><text x="90" y="85">caller value</text></g>
    <g class="node node--call"><rect x="250" y="50" width="190" height="70" rx="8" /><text x="345" y="73">convert to</text><text x="345" y="98">the type</text></g>
    <g class="node node--ok"><rect x="530" y="10" width="160" height="50" rx="8" /><text x="610" y="35">var.x</text></g>
    <g class="node node--muted"><rect x="530" y="110" width="160" height="50" rx="8" /><text x="610" y="135">error</text></g>
  </svg>
  <figcaption>A variable always holds a value of its declared type, or the run stops before any resource is touched</figcaption>
</figure>

The rules:

- A number or bool converts to a string, and a string that looks like one converts back.
- A tuple converts to a list, and a list to a tuple **only** if the length matches. A list or tuple converts to a set (duplicates dropped, order lost).
- An object converts to a map and a map to an object if it has at least the required keys. **Extra keys are discarded**, so the module sees only what its type declares.
- Element values are converted recursively.

For example, a `list(string)` variable given `["a", 15, true]` holds `["a", "15", "true"]`. A `map(string)` given a map of lists is an error, as is an `object` missing a required attribute:

```
Error: Invalid value for input variable
Unsuitable value for var.service set using -var="service=...": attribute
"name" is required.
```

## Objects with optional attributes

Plain `object` types require every attribute. Mark some as `optional(type)` or `optional(type, default)` to let callers leave them out:

```hcl
variable "service" {
  type = object({
    name     = string
    port     = optional(number, 8080)
    replicas = optional(number)
    tags     = optional(map(string), {})
  })
}
```

Called with `service = { name = "api", extra = 1 }`, the module sees:

```
service = {
  name     = "api"
  port     = 8080
  replicas = null
  tags     = {}
}
```

Rules to remember:

- No default means the missing attribute is `null` of that type.
- An attribute with a non-null default is **never** `null` inside the module. Setting it explicitly to `null` also gets the default, which is what makes the "pass `null` to keep the default" pattern work: `port = var.custom ? 9000 : null`.
- Defaults apply from the outside in, so an optional nested object with its own optional attributes fills in all levels.

A list of such objects is the usual shape of a module with repeated things: `type = list(object({ name = string, enabled = optional(bool, true) }))`. Each caller entry gets the defaults, and the module can loop over it with `for_each` or `for` (see the lessons before) without checking whether anything is missing.

## any

`any` means "work out the type from the value". It is almost never right:

- Use it only when the value is passed on untouched, for example straight into `jsonencode`:

```hcl
variable "payload" {
  type = any
}

output "payload_json" {
  value = jsonencode(var.payload)
}
```

- If the module reads attributes, indexes, or does arithmetic, write the exact type. Otherwise a wrong input fails later, inside a function, with a worse error.
- In `list(any)`, Terraform picks one element type for all: `["a", 1, "b"]` becomes `list(string)`. `["a", [], "b"]` has no common type and is rejected.

## Choosing a type

| You want | Use |
|---|---|
| one of a few settings, all the same kind | `map(string)` or `map(number)` |
| a fixed set of named settings of different kinds | `object({ ... })` |
| unique items to loop over with `for_each` | `set(string)` |
| ordered items | `list(...)` |
| a fixed pair or triple | `tuple([...])` (rare) |

Where a value is checked beyond its type (a range, a pattern, "must be one of"), the Testing & validation section covers `validation` blocks. The other kind of constraint written as a string in your configuration, the version constraint such as `~> 5.0` for providers and modules, is in the Providers section.

> **Key idea:** a type constraint says what a variable must be. Terraform converts compatible values (numbers to strings, tuples to lists, extra object attributes dropped) and stops on the rest. Prefer exact types, use `optional(type, default)` for settings callers may omit, and keep `any` for data you only pass through.

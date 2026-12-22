---
title: "Safe access"
order: 7
level: functions
summary: "Handle missing values and bad input: try, can, coalesce, lookup and one, plus sensitive and ephemeral markers."
topics: ["try", "can", "coalesce", "one"]
takeaways:
  - "Reading a missing attribute is an error; `try`, `can`, `coalesce`, `lookup` and `one` turn it into a decision."
  - "`try(a, b)` returns the first expression that works but cannot catch typos seen before running; keep it in one `locals` block."
  - "`can(regex(...))` turns an error into a bool, which is what validation conditions need."
  - "`coalesce` skips `null` and empty strings and errors if all are empty, so end with a real default."
  - "`one(res[*].attr)` reads an optional resource as a value or `null` and errors if the list holds two items."
---

## Values that may not be there

Data from outside your code is unreliable: a YAML file without an optional key, a variable left null, a resource that exists only when a flag is on. Reading a missing attribute is an error and stops the run. A handful of functions turn "might be missing" into a value you can work with.

| Function | Use it when | Example | Result |
|---|---|---|---|
| `try(a, b, ...)` | an attribute or conversion may fail; take the first expression that works | `try(local.cfg.owner, "unknown")` | the owner, or `"unknown"` |
| `can(expr)` | you only need to know if it works (validation) | `can(regex("^v\\d", var.tag))` | `true` or `false` |
| `coalesce(a, b, ...)` | first argument that is neither null nor `""` | `coalesce(var.name, "default")` | the name, or `"default"` |
| `coalescelist(l1, l2)` | first list that is not empty | `coalescelist(var.subnets, local.default_subnets)` | one of the lists |
| `lookup(map, key, default)` | a map key may be absent | `lookup(var.sizes, "dev", "small")` | the size, or `"small"` |
| `one(list)` | a list of zero or one items becomes a single value | `one([])` | `null` |

## `try`: fall back when evaluation fails

`try` evaluates its arguments in order and returns the first that does not fail. If all of them fail, you get an error that lists every cause.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="try evaluates its arguments left to right. The first expression local.cfg.owner is evaluated. If it works, its value is the result. If it raises an error, try moves on to the second argument, the fallback unknown, which works and becomes the result. If every argument fails, try itself fails with all the messages. A reference to an undeclared name is never caught, because Terraform rejects it before running.">
    <defs><marker id="try-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="14" width="210" height="44" rx="8" /><text x="106" y="36">local.cfg.owner</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="210" height="44" rx="8" /><text x="106" y="142">"unknown"</text></g>
    <g class="node node--ok"><rect x="470" y="67" width="228" height="44" rx="8" /><text x="584" y="89">result of try</text></g>
    <g class="node node--call"><rect x="470" y="140" width="228" height="44" rx="8" /><text x="584" y="162">error: all failed</text></g>
    <path class="edge" d="M213 36C340 36 340 89 468 89" marker-end="url(#try-head)" />
    <path class="edge" d="M106 60V118" marker-end="url(#try-head)" />
    <path class="edge" d="M213 142C340 142 340 100 468 100" marker-end="url(#try-head)" />
    <path class="edge" d="M213 152H468" stroke-dasharray="6 5" marker-end="url(#try-head)" />
    <text class="edge-label" x="330" y="32">works</text>
    <text class="edge-label" x="146" y="94">errors</text>
    <text class="edge-label" x="420" y="134">works</text>
    <text class="edge-label" x="340" y="172">also fails</text>
  </svg>
  <figcaption>The first argument that evaluates without error wins; the others are not used</figcaption>
</figure>

```
> local.foo
{
  "bar" = "baz"
}
> try(local.foo.bar, "fallback")
"baz"
> try(local.foo.boop, "fallback")
"fallback"
> try(local.nonexist, "fallback")
Error: Reference to undeclared local value
```

The last line is the limit: `try` catches errors that depend on data at run time (a missing attribute, a failed conversion). It cannot catch something Terraform can see is wrong before running, like a typo in a reference.

Use `try` in one place, a `locals` block that **normalises** the input, and let the rest of the module use the clean result:

```hcl
variable "example" {
  type    = any
  default = "single"
}

locals {
  raw = yamldecode(file("${path.module}/settings.yaml"))

  settings = {
    name   = tostring(try(local.raw.name, null))
    owner  = try(local.raw.owner, "unknown")
    groups = try(local.raw.groups, [])
  }

  as_list = try([tostring(var.example)], tolist(var.example))
}
```

With a `settings.yaml` that holds only `name` and `groups`, `local.settings.owner` is `"unknown"`. The second local accepts either one string or a list and always yields a list: a string converts to a one-element list, a list passes the second `try` argument.

> **Note:** Do not sprinkle `try` over resource arguments to silence errors. It hides real mistakes: a typo in an attribute name quietly becomes the fallback. Keep it for attribute presence and type conversions, and keep it in one normalising place.

## `can`: an error as a boolean

`can(expr)` is `true` when the expression evaluates and `false` when it fails. Its home is variable validation, where a failing function must become a clear message:

```hcl
variable "environment" {
  type    = string
  default = "prod"

  validation {
    condition     = can(regex("^(dev|stage|prod)$", var.environment))
    error_message = "environment must be dev, stage or prod."
  }
}
```

Run with `-var environment=qa` and the plan stops with your message (the Testing section covers validation in depth). Outside validation, prefer `try`.

## Null, empty and defaults

`coalesce` is the "use this unless it is empty" function. It skips `null` **and** the empty string, and every argument must share one type (mixed arguments are converted to the most general one, so `coalesce(1, "hello")` is the string `"1"`).

```
> coalesce("", null, "x")
"x"
> coalesce(["", "b"]...)
"b"
```

For lists use `coalescelist`, which skips empty lists. For maps, `lookup(map, key, default)`. If every argument of `coalesce` is empty, it is an error, so end the list with a real default.

## `one`: zero or one resource to a value

Resources with `count = 0 or 1` are lists of zero or one item. `one` turns that list into the single value, or `null` when the list is empty. Together with `[*]` it is the usual way to read an optional resource.

```hcl
variable "enabled" {
  type    = bool
  default = true
}

resource "terraform_data" "opt" {
  count = var.enabled ? 1 : 0
  input = "hello"
}

output "opt" {
  value = one(terraform_data.opt[*].output)
}
```

With `enabled = false` the output is `null` (and is left out of the display); with `true` it is `"hello"`. If the list ever holds two items, `one` raises an error, which is what you want from a "at most one" assumption. It also pulls the single element out of a set, where `[0]` is not allowed.

## Sensitive and ephemeral values

Four small functions control the markers that Terraform puts on values.

| Function | Effect |
|---|---|
| `sensitive(v)` | mark a value sensitive: it prints as `(sensitive value)` |
| `nonsensitive(v)` | remove the mark, when you know the value is safe to show |
| `issensitive(v)` | test the mark |
| `ephemeralasnull(v)` | replace ephemeral values inside `v` with `null` so the rest can be used or output |

```
> sensitive("x")
(sensitive value)
> issensitive(sensitive("x"))
true
```

Remember that the mark spreads: anything computed from a sensitive value is sensitive too. The Secrets section explains what the marker does and does not protect, and what ephemeral values are.

One more symbol sits next to these: `terraform.applying` is `true` during an apply and `false` during plan, validate and the like. It is itself ephemeral (available from Terraform 1.10), so it can be used only in the same places as ephemeral values, for example to pick a read-only role while planning and a write role while applying in a provider block.

> **Key idea:** Use `try` in one normalising `locals` block, `can` inside validations, `coalesce` and `lookup` for defaults, and `one` for optional resources, so a missing value becomes a decision in one place instead of an error everywhere.

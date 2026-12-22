---
title: "Numbers & types"
order: 3
level: functions
summary: "Arithmetic helpers and the type conversion functions: tostring, tonumber, toset, tolist and when you need them."
topics: ["min", "ceil", "tostring", "toset"]
takeaways:
  - "`ceil(items / per_page)` sizes pages, and `min(max(x, 2), 5)` clamps a value between a floor and a ceiling."
  - "There is no `round`; use `floor(x + 0.5)`."
  - "Terraform converts compatible types itself; call `tostring`, `tonumber` or `toset` only where one exact type is needed."
  - "`toset(var.names)` makes a list valid for `for_each` and collapses duplicates."
  - "A set has no index, so `tolist` it first; `convert(value, type)` handles any type you can write in a `variable`."
---

## Numeric functions

Terraform has the usual operators (`+ - * / %`) in the expression syntax. The functions cover what they cannot.

| Function | Meaning | Example | Result |
|---|---|---|---|
| `min`, `max` | smallest, largest of any number of arguments | `max(5, 12, 9)` | `12` |
| `abs` | absolute value | `abs(-3)` | `3` |
| `ceil`, `floor` | round up, round down | `ceil(1.2)`, `floor(-1.2)` | `2`, `-2` |
| `pow` | power | `pow(2, 10)` | `1024` |
| `log` | logarithm in a base | `log(64, 2)` | `6` |
| `signum` | sign of a number | `signum(-4)` | `-1` |
| `parseint` | read a string in a base | `parseint("ff", 16)` | `255` |
| `sum` | add up a list or set | `sum([1, 2, 3])` | `6` |

There is no `round`. Use `floor(x + 0.5)` when you need one.

The most common use is sizing: how many items fit, and how many are needed.

```hcl
variable "items" {
  type    = number
  default = 25
}

locals {
  per_page = 10
  pages    = ceil(var.items / local.per_page)
  replicas = min(max(local.pages, 2), 5)
}
```

`local.pages` is `3` and `local.replicas` is `3`. With `max` and `min` together you clamp a value between a floor and a ceiling, a pattern worth recognising.

`parseint` is rarer. It reads a string as an integer in a base from 2 to 62, so `parseint("0755", 8)` turns a file mode written as text into the number 493.

## Types are converted for you

Terraform converts between compatible types automatically. A number where a string is expected becomes a string, `"5"` for a number argument becomes `5`, and the strings `"true"` and `"false"` become bools. This is why `format("%s", 5)` works.

The conversion functions exist for the cases where Terraform cannot guess, or where you want to be explicit.

| Function | Converts to | Notes |
|---|---|---|
| `tostring(v)` | string | numbers and bools; `null` stays null |
| `tonumber(v)` | number | only strings that look like numbers |
| `tobool(v)` | bool | only `"true"` and `"false"` |
| `tolist(v)` | list | from a set or a tuple |
| `toset(v)` | set | removes duplicates and loses order |
| `tomap(v)` | map | from an object whose values share a type |

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="Type conversions. Top row: number, string and bool. A number becomes a string with tostring and a string becomes a number with tonumber. A string becomes a bool with tobool and a bool becomes a string with tostring. Bottom row: list and set. A list becomes a set with toset, which removes duplicates and order. A set becomes a list with tolist, which sorts the elements.">
    <defs><marker id="num-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="14" width="150" height="44" rx="8" /><text x="76" y="36">number</text></g>
    <g class="node node--proc"><rect x="275" y="14" width="150" height="44" rx="8" /><text x="350" y="36">string</text></g>
    <g class="node node--proc"><rect x="549" y="14" width="150" height="44" rx="8" /><text x="624" y="36">bool</text></g>
    <path class="edge" d="M153 28H273" marker-end="url(#num-head)" />
    <path class="edge" d="M273 46H153" marker-end="url(#num-head)" />
    <path class="edge" d="M427 28H547" marker-end="url(#num-head)" />
    <path class="edge" d="M547 46H427" marker-end="url(#num-head)" />
    <text class="edge-label" x="213" y="20">tostring</text>
    <text class="edge-label" x="213" y="68">tonumber</text>
    <text class="edge-label" x="487" y="20">tobool</text>
    <text class="edge-label" x="487" y="68">tostring</text>
    <g class="node node--ok"><rect x="1" y="160" width="150" height="44" rx="8" /><text x="76" y="182">list</text></g>
    <g class="node node--ok"><rect x="275" y="160" width="150" height="44" rx="8" /><text x="350" y="182">set</text></g>
    <path class="edge" d="M153 174H273" marker-end="url(#num-head)" />
    <path class="edge" d="M273 192H153" marker-end="url(#num-head)" />
    <text class="edge-label" x="213" y="166">toset</text>
    <text class="edge-label" x="213" y="224">tolist</text>
    <text class="edge-label" x="540" y="172">toset: duplicates</text>
    <text class="edge-label" x="540" y="194">and order are lost</text>
  </svg>
  <figcaption>Scalars convert one to another; a list becomes a set (unique, unordered) and back (sorted)</figcaption>
</figure>

```
> tonumber("1.5")
1.5
> tobool("true")
true
> toset(["b", "a", "b"])
toset(["a", "b"])
> tolist(toset(["b", "a"]))
tolist(["a", "b"])
```

> **Note:** A set has no index, so `set[0]` is an error. Convert with `tolist` first (the list comes out sorted), or use `one` when the set holds at most one element.

## Where conversions matter

- **`for_each` needs a map or a set of strings.** A list of strings becomes valid with `toset(var.names)`. This is the single most common use of `toset`.
- **Both branches of a conditional must have a consistent type.** Lists of plain strings unify, but two tuples of objects with different attributes do not, and the error says "inconsistent conditional result types". Declare a `type` on the variable, or build both sides with the same shape.
- **Variable defaults.** A variable declared `type = list(string)` converts what you pass, so you rarely call `tolist` on inputs. Declare the type and let Terraform do it (the Variables lesson).

```hcl
variable "names" {
  type    = list(string)
  default = ["web", "api", "web"]
}

resource "terraform_data" "svc" {
  for_each = toset(var.names)
  input    = each.key
}
```

This creates two instances, `web` and `api`: duplicates collapse in the set.

## Find the type: `type` in the console

When an error mentions "tuple" or "object" and you do not know why, print the type in the console:

```
> type(["a"])
tuple([
    string,
])
> type(tolist(["a"]))
list(string)
```

A literal in square brackets is a **tuple** (fixed positions, mixed types allowed), and `tolist` turns it into a **list** with one element type. Most functions accept both, but a conditional and a `for_each` can tell the difference.

## `convert`

`convert(value, type)` converts to any type you can write in a `variable` block, including nested ones and optional attributes with defaults, which the single-purpose functions cannot express:

```hcl
locals {
  ports = convert([80, 443], list(string))
}
```

The functions above are shorthand for it: `tostring(v)` is `convert(v, string)`, `toset(v)` is `convert(v, set(any))`. Prefer `convert` when you want a precise collection type rather than `any`.

> **Key idea:** Terraform converts compatible types by itself; call `tostring`, `tonumber`, `toset` and friends where a function or a `for_each` needs one exact type, and use `type` in the console to see what you really have.

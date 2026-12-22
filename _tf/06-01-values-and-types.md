---
title: "Values & types"
order: 1
level: expressions
summary: "What an expression is, the value types of the language, how to read elements, null, automatic conversion and how to experiment in terraform console."
topics: ["types", "null", "terraform console", "conversion"]
takeaways:
  - "`terraform console` evaluates any expression against your config and state and changes nothing; try anything unclear there."
  - "Primitives are `string`, `number` and `bool`; list, set and map hold uniform data, tuple and object hold mixed data."
  - "A set has no index, so `var.regions[0]` fails; use `tolist(var.regions)[0]`, and note set strings sort alphabetically."
  - "Assigning `null` to an argument is the same as leaving it out."
  - "`==` does no conversion (number 1 is not string 1), and `var.tags == []` is false for an empty list; use `length(var.tags) == 0`."
---

## Everything is an expression

An **expression** is anything on the right of an `=`: a literal such as `"web"` or `5`, a reference such as `var.region`, a calculation such as `var.count * 2`, a function call such as `upper(var.name)`. Terraform evaluates it and gets a **value**, and every value has a **type**. The type decides where the value can be used.

This section builds the language up in the order you need it: values and strings first, then references, operators, `for` loops, `dynamic` blocks and finally how to constrain types on your own variables.

## The try-it-yourself tool

You do not have to guess what an expression returns. `terraform console` opens a prompt that evaluates expressions against your configuration, including its variables, locals and the current state. Type an expression, read the answer, press Ctrl-D to leave.

```
$ terraform console
> 1 + 2 * 3
7
> upper("web")
"WEB"
> local.server.port
8080
```

The console takes no `apply`, so it changes nothing. A broken expression prints an error and you can try again. Every example in this section can be pasted into it.

## The types

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Type tree. A value is either a primitive (string, number, bool), a collection (list, map, set) or a structural value (tuple, object). Null is a special value that has no type of its own.">
    <defs><marker id="types-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 50V70H145V90" marker-end="url(#types-head)" />
    <path class="edge" d="M380 50V90" marker-end="url(#types-head)" />
    <path class="edge" d="M380 50V70H635V90" marker-end="url(#types-head)" />
    <path class="edge" d="M145 130V155H55V180" marker-end="url(#types-head)" />
    <path class="edge" d="M145 130V180" marker-end="url(#types-head)" />
    <path class="edge" d="M145 130V155H230V180" marker-end="url(#types-head)" />
    <path class="edge" d="M380 130V155H320V180" marker-end="url(#types-head)" />
    <path class="edge" d="M380 130V180" marker-end="url(#types-head)" />
    <path class="edge" d="M380 130V155H440V180" marker-end="url(#types-head)" />
    <path class="edge" d="M635 130V155H590V180" marker-end="url(#types-head)" />
    <path class="edge" d="M635 130V155H690V180" marker-end="url(#types-head)" />
    <g class="node node--muted"><rect x="330" y="10" width="100" height="40" rx="8" /><text x="380" y="30">value</text></g>
    <g class="node node--muted"><rect x="590" y="10" width="160" height="40" rx="8" /><text x="670" y="30">null: no type</text></g>
    <g class="node node--proc"><rect x="85" y="90" width="120" height="40" rx="8" /><text x="145" y="110">primitive</text></g>
    <g class="node node--call"><rect x="320" y="90" width="120" height="40" rx="8" /><text x="380" y="110">collection</text></g>
    <g class="node node--ok"><rect x="565" y="90" width="140" height="40" rx="8" /><text x="635" y="110">structural</text></g>
    <g class="node node--proc"><rect x="15" y="180" width="80" height="40" rx="8" /><text x="55" y="200">string</text></g>
    <g class="node node--proc"><rect x="105" y="180" width="80" height="40" rx="8" /><text x="145" y="200">bool</text></g>
    <g class="node node--proc"><rect x="190" y="180" width="80" height="40" rx="8" /><text x="230" y="200">number</text></g>
    <g class="node node--call"><rect x="293" y="180" width="54" height="40" rx="8" /><text x="320" y="200">list</text></g>
    <g class="node node--call"><rect x="353" y="180" width="54" height="40" rx="8" /><text x="380" y="200">map</text></g>
    <g class="node node--call"><rect x="413" y="180" width="54" height="40" rx="8" /><text x="440" y="200">set</text></g>
    <g class="node node--ok"><rect x="545" y="180" width="90" height="40" rx="8" /><text x="590" y="200">tuple</text></g>
    <g class="node node--ok"><rect x="645" y="180" width="90" height="40" rx="8" /><text x="690" y="200">object</text></g>
  </svg>
  <figcaption>The value types: three kinds, plus null, which fits any of them</figcaption>
</figure>

| Type | Literal | Notes |
|---|---|---|
| `string` | `"hello"` | Unicode text |
| `number` | `15`, `6.28` | whole and fractional numbers share one type |
| `bool` | `true`, `false` | what conditions need |
| `list` | `["a", "b"]` | ordered, indexed from 0, every element the same type |
| `set` | no literal: `toset(["a", "b"])` | unique values, no order, no index |
| `map` | `{ a = 1, b = 2 }` | string keys, every value the same type |
| `tuple` | `["a", 15, true]` | ordered, each position has its own type |
| `object` | `{ name = "web", port = 80 }` | named attributes, each with its own type |

In practice you write two literal shapes, `[ ... ]` and `{ ... }`. Terraform decides whether the result is a list or a tuple, a map or an object, from what you assign it to (the last module of this section covers that). Most of the time the difference does not matter, which is why the rest of the course says "list" and "map" for both.

Keys in a `{ }` literal may be separated by commas or by line breaks. Keys that are valid names can be unquoted; anything else needs quotes, and a key computed from an expression goes in parentheses:

```
> { "key with space" = 1, plain = 2 }
{
  "key with space" = 1
  "plain" = 2
}
> { (local.server.name) = 1 }
{
  "web" = 1
}
```

## Reading elements

Use square brackets with a number for lists and tuples, with a string for maps and objects. Objects and maps also take the dot form when the key is a plain name:

| Expression | Result |
|---|---|
| `local.region_list[0]` | first element of a list |
| `local.server["port"]` | the value under a key |
| `local.server.port` | the same, with a dot |

Prefer brackets when the keys come from users, since a key such as `my-key` or `1st` can't be written with a dot.

A **set** has no positions, so `var.regions[0]` is an error ("Elements of a set are identified only by their value"). Convert it first with `tolist`, and be aware that the order of a set of strings is alphabetical, not the order you wrote:

```
> var.regions
toset([
  "eu-west-1",
  "us-east-1",
])
> tolist(var.regions)[0]
"eu-west-1"
```

## null

`null` means "nothing here". Assigning `null` to a resource argument is the same as leaving the argument out: the provider default applies, or Terraform complains if the argument is required. That makes `null` the tool for "set this only sometimes", used in conditional expressions in the next lessons.

## Automatic conversion

Where an argument expects a certain type, Terraform converts what you give it when a lossless conversion exists:

| Given | Wanted | Result |
|---|---|---|
| `15` | string | `"15"` |
| `true` | string | `"true"` |
| `"15"` | number | `15` |
| `"yes"` | bool | error: only `"true"` and `"false"` convert |
| `["a", "b", "a"]` | set | `["a", "b"]`: duplicates dropped, order lost |
| a set | list | strings in alphabetical order, other types in no promised order |

Conversion does **not** happen for `==`. Two values are equal only if both type and value match:

```
> "5" + 1
6
> 1 == "1"
false
> "true" == true
false
```

The `+` converts `"5"` because arithmetic needs numbers. The `==` compares what it is given. When you compare, convert on purpose: `tostring(local.server.port) == "8080"`.

> **Note:** an empty list is not equal to `[]`. The literal `[]` is a tuple with no elements, and a `list(string)` variable is a list, so `var.tags == []` is `false` even when `var.tags` is empty. Write `length(var.tags) == 0`.

> **Key idea:** every expression yields a typed value: three primitives, lists, sets and maps for uniform data, tuples and objects for mixed data, and `null` for "absent". Terraform converts between compatible types for you, but `==` does not, so compare like with like and try anything unclear in `terraform console`.

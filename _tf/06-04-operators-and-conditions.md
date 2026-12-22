---
title: "Operators & ?:"
order: 4
level: expressions
summary: "Arithmetic, comparison and logic operators with their precedence, the condition ? a : b expression, optional resources with count 0 or 1, and calling functions."
topics: ["operators", "conditional", "count = 0", "function call"]
takeaways:
  - "Precedence runs `!`, `* / %`, `+ -`, comparisons, `==`, `&&`, then the or operator; use parentheses anyway."
  - "There is no XOR; for two bools `a != b` is it, and exponents are the `pow` function."
  - "`cond ? a : b` needs branches of a common type, so `var.flag ? 12 : \"hello\"` is always a string; use `tostring` to be explicit."
  - "`count = var.x ? 1 : 0` makes a resource optional; read it with `one(res[*].attr)`, since `res[0]` fails when empty."
  - "For an optional argument use `null` as the false branch; spread a list into arguments with `...`."
---

## Operators

Operators combine values. Each group expects one type and gives back another:

| Group | Operators | Takes | Gives |
|---|---|---|---|
| arithmetic | `+` `-` `*` `/` `%` and unary `-` | numbers | number |
| comparison | `<` `<=` `>` `>=` | numbers | bool |
| equality | `==` `!=` | any two values | bool |
| logic | `&&` <code>&#124;&#124;</code> and unary `!` | bools | bool |

When an expression has several operators, the higher row in this list is evaluated first:

| Order | Operators |
|---|---|
| 1 | `!`, unary `-` |
| 2 | `*` `/` `%` |
| 3 | `+` `-` |
| 4 | `>` `>=` `<` `<=` |
| 5 | `==` `!=` |
| 6 | `&&` |
| 7 | <code>&#124;&#124;</code> |

Use parentheses whenever the reader might have to think:

```
> 1 + 2 * 3
7
> (1 + 2) * 3
9
> 10 / 4
2.5
> 7 % 3
1
> !true || false
false
> 5 > 3 && 2 >= 2
true
```

There is no exclusive OR operator: for two bools, `a != b` is that. Exponents are a function, `pow`. Equality compares type as well as value, as the first lesson showed, so compare numbers with numbers and strings with strings, and test emptiness with `length(x) == 0`.

## The conditional expression

`condition ? value_if_true : value_if_false` is not an operator but an expression of its own. It evaluates the condition (any expression that returns a bool) and gives back one of the two values:

```hcl
locals {
  is_prod  = var.env == "prod"
  replicas = local.is_prod ? 3 : 1
  region   = var.region != "" ? var.region : "eu-west-1"
}
```

The second line is the standard way to give a default to an input that may be empty. Both branches must have a type Terraform can unify, because it has to know the result type without knowing the condition. If they differ Terraform converts both to a common type where it can: `var.flag ? 12 : "hello"` is always a string. Be explicit when it matters: `var.flag ? tostring(12) : "hello"`.

## A resource that may not exist

The most common use of `?:` is to make a resource optional by switching `count` between 1 and 0:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="The expression var.create_token ? 1 : 0 is evaluated. When true the count is 1 and one instance of the resource exists. When false the count is 0 and no instance exists, so the resource is removed if it was there before.">
    <defs><marker id="cond-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 85H280V35H340" marker-end="url(#cond-head)" />
    <path class="edge" d="M240 85H280V135H340" marker-end="url(#cond-head)" />
    <path class="edge" d="M410 35H470" marker-end="url(#cond-head)" />
    <path class="edge" d="M410 135H470" marker-end="url(#cond-head)" />
    <text class="edge-label" x="318" y="26">true</text>
    <text class="edge-label" x="320" y="126">false</text>
    <g class="node node--proc"><rect x="10" y="60" width="230" height="50" rx="8" /><text x="125" y="85">var.create_token</text></g>
    <g class="node node--ok"><rect x="340" y="10" width="70" height="50" rx="8" /><text x="375" y="35">1</text></g>
    <g class="node node--muted"><rect x="340" y="110" width="70" height="50" rx="8" /><text x="375" y="135">0</text></g>
    <g class="node node--ok"><rect x="470" y="10" width="220" height="50" rx="8" /><text x="580" y="35">one instance</text></g>
    <g class="node node--muted"><rect x="470" y="110" width="220" height="50" rx="8" /><text x="580" y="135">no instance</text></g>
  </svg>
  <figcaption><code>count = var.create_token ? 1 : 0</code>: the condition picks how many instances exist</figcaption>
</figure>

```hcl
variable "create_token" {
  type    = bool
  default = true
}

resource "random_password" "token" {
  count  = var.create_token ? 1 : 0
  length = 16
}

output "token_length" {
  value = one(random_password.token[*].length)
}
```

Because the resource now has `count`, it is a list: `random_password.token[0]` fails when the list is empty. The pattern `one(random_password.token[*])` is the safe read. `one` returns the single element of a list or set, or `null` if it is empty. Running it twice shows the effect:

```
$ terraform apply -auto-approve
Outputs:
token_length = 16

$ terraform apply -auto-approve -var create_token=false
Plan: 0 to add, 0 to change, 1 to destroy.
  - token_length = 16 -> null
```

Setting the flag back to `false` destroys the resource, which is what "optional" means here. For optional **arguments** use `null` as the false branch: `var.legacy ? "INDEX.HTM" : null` omits the argument when the flag is off.

> **Note:** a ternary that needs `tostring`, `tolist` or a second ternary inside it is a sign to stop. Move the logic into a named `local` whose name says what it means, and keep the resource argument simple.

## Function calls

A function call is `name(arg1, arg2)`. It evaluates to the return value and can sit anywhere an expression can. Some functions take any number of arguments; if the values are in a list, **expand** it with `...` after the list:

```
> min(55, 3453, 2)
2
> min([55, 2453, 2]...)
2
```

The `...` is three dots, valid only in a function call. Most functions are pure: the result depends only on the arguments. The exceptions behave differently: `file` and `templatefile` read files that ship with the configuration, so they run at validate time, before anything else. `timestamp` and `uuid` would change between plan and apply, so Terraform treats their result as unknown during planning (see the lesson on unknown values). If any argument is sensitive, the result is sensitive too, whatever the function does with it. The library itself, family by family, is the Functions section.

> **Key idea:** operators follow a fixed precedence (use parentheses anyway), `==` needs the same type on both sides, and `cond ? a : b` picks a value. With `count = cond ? 1 : 0` it also switches a whole resource on and off, which you read back with `one(x[*])`.

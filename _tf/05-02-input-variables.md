---
title: "Input variables"
order: 2
level: values
summary: "The variable block: type, default, description, nullable, and what makes a variable required."
topics: ["variable", "type", "default", "nullable"]
takeaways:
  - "A variable is a typed, documented parameter; in a child module the caller sets it in the `module` block."
  - "No `default` means required; a `default` must be a literal, not a reference."
  - "A `type` rejects wrong values before any change; an `object` needs every attribute unless marked `optional()`."
  - "Passing `null` replaces a default with null unless the variable sets `nullable = false`."
  - "Write `description` for the caller; it is the variable's manual page."
---

## Why variables

A hardcoded value is fine until you need the same configuration twice: once for `dev`, once for `prod`. An **input variable** turns a value into a parameter. The configuration stays the same, and each run supplies its own value.

The same mechanism works at two levels:

- In the **root module** (the directory you run Terraform in), values come from the command line, files or environment variables. The next lesson covers them.
- In a **child module**, the caller passes values as arguments in the `module` block. To the child, it looks exactly like a root variable.

## Anatomy of a variable

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>variable</code><small>block type</small></span>
    <span class="part part--2"><code>"replicas"</code><small>name: var.replicas</small></span>
    <span class="part part--3"><code>type = number</code><small>shape of the value</small></span>
    <span class="part part--4"><code>default = 2</code><small>makes it optional</small></span>
  </div>
  <figcaption>The label is the name you use in <code>var.&lt;name&gt;</code>; the arguments inside describe the input</figcaption>
</figure>

The arguments you will use every day:

| Argument | What it does | Notes |
|---|---|---|
| `type` | restricts what values are accepted | if omitted, any type is accepted (`any`) |
| `default` | the value used when none is given | must be a literal: it cannot refer to other variables, locals or resources |
| `description` | documents the input | write it for the caller, not for the maintainer; use a `#` comment for maintainer notes |
| `nullable` | may the caller pass `null`? | default `true` |
| `validation` | extra rules on the value | next-but-one lesson |
| `sensitive`, `ephemeral`, `const`, `deprecated` | special handling | the lesson on guarding inputs |

The name can be any valid identifier except `source`, `version`, `providers`, `count`, `for_each`, `lifecycle`, `depends_on` and `locals`, which Terraform reserves for other uses.

## Required or optional

The rule is simple: **no `default` means required**. If nobody provides a value, an interactive run asks for it, and a non-interactive run fails.

```
$ terraform apply -auto-approve
var.hosts
  Enter a value:

Error: No value for required variable
...
```

A required variable is how you say "this configuration cannot guess this". Give a default only when a sensible one really exists.

## Types and conversion

A `type` catches mistakes early and tells callers what you want. The full type system (collections, objects, `optional()`) is covered in the Expressions section; the three forms below are enough for now.

```hcl
variable "hosts" {
  type = list(string)
}

variable "limits" {
  type = object({
    cpu    = number
    memory = string
  })
  default = {
    cpu    = 2
    memory = "512Mi"
  }
}

variable "labels" {
  type    = map(string)
  default = {}
}

output "summary" {
  value = "${length(var.hosts)} hosts, ${var.limits.cpu} cpu, ${length(var.labels)} labels"
}
```

Terraform converts when it safely can (the string `"3"` becomes the number 3) and rejects the rest. A wrong type is reported before any resource is touched:

```
$ terraform apply -var 'hosts=["a"]' -var 'limits={cpu=4}'
Error: Invalid value for input variable

  on main.tf line 5:
   5: variable "limits" {

Unsuitable value for var.limits set using -var="limits=...": attribute
"memory" is required.
```

> **Note:** an `object` type requires every attribute listed, unless you mark it `optional()`. A type constraint that is too loose (`any`) moves the error from the variable to wherever the value is finally used, which is harder to read.

## Null and nullable

`null` means "no value here". Passing `null` for a variable that has a default **replaces the default with null**, unless the variable sets `nullable = false`. Then a `null` falls back to the default, and a variable that ends up null is an error.

| Variable | Caller passes `null` | `var.x` is |
|---|---|---|
| `default = "fallback"` (nullable by default) | yes | `null` |
| `default = "fallback"`, `nullable = false` | yes | `"fallback"` |

Use `nullable = false` for variables that the rest of the configuration cannot handle as null: names, sizes, regions.

## Describe your inputs

`description` is shown in prompts, in generated docs and by editors. A good one says what the value is, its unit or format, and an example if it is not obvious: `"Disk size in GiB, between 10 and 500."`. Variables are the public interface of a module, so a missing description is a missing manual page.

> **Key idea:** a variable is a typed, documented parameter; having no `default` makes it required, a `type` rejects wrong values before any change is made, and `nullable = false` keeps a stray `null` from replacing a good default.

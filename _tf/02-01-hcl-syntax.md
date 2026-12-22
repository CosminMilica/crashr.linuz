---
title: "HCL syntax"
order: 1
level: configuration
summary: "The two building blocks of every Terraform file: arguments and blocks. Identifiers, comments, encoding, and the errors you get when you mix them up."
topics: ["HCL", "argument", "block", "label"]
takeaways:
  - "HCL has two constructs: arguments (`length = 2`) and blocks (`resource \"type\" \"name\" { ... }`)."
  - "`keepers = { ... }` with an `=` is an argument holding an object; a nested block like `lifecycle { ... }` has no `=`."
  - "The block type fixes how many labels it takes: `resource` and `data` two, `variable` and `output` one, `locals` none."
  - "Prefer `#` for comments; identifiers cannot start with a digit, and underscores are the convention."
  - "Wrong block-versus-argument form fails `terraform validate`, and the error tells you which one it wanted."
---

## Two constructs, nothing else

Terraform reads its configuration in a language called **HCL** (HashiCorp Configuration Language). HCL is also used by other tools, Terragrunt included. You need only two of its constructs to read almost any Terraform file.

| Construct | Looks like | Means |
|---|---|---|
| **Argument** | `length = 2` | a name set to a value (the value can be an expression) |
| **Block** | `resource "random_pet" "name" { ... }` | a container with a type, zero or more labels and a body |

The body of a block holds arguments and, again, blocks. So a configuration is a tree: top-level blocks that contain arguments and nested blocks.

```hcl
resource "random_pet" "name" {
  length = 2

  keepers = {
    release = "v1"
  }
}
```

Here `length` is an argument whose value is a number. `keepers = { ... }` is also an **argument**: its value happens to be an object, and you can tell by the `=`. A nested **block** has no `=`: it is a type name, optional labels and braces, like `lifecycle { ... }`.

## The anatomy of a block

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>resource</code><small>block type</small></span>
    <span class="part part--2"><code> "random_pet"</code><small>label 1: kind</small></span>
    <span class="part part--3"><code> "name"</code><small>label 2: your name</small></span>
    <span class="part part--4"><code> { length = 2 }</code><small>body</small></span>
  </div>
  <figcaption>The block type decides how many labels follow. A <code>resource</code> takes two, a <code>variable</code> one, a <code>locals</code> none</figcaption>
</figure>

For a `resource`, the first label is the resource type, which a provider defines. The second is a name you choose, so you can create many resources of the same type. Together they form the address `random_pet.name`.

Only a short list of block types may appear at the top of a file. Most features are one of them:

| Top-level block | Labels | Purpose |
|---|---|---|
| `terraform` | 0 | settings for Terraform itself |
| `provider` | 1 | configuration of a provider |
| `resource` | 2 | something to create and manage |
| `data` | 2 | something to read |
| `variable` | 1 | an input |
| `output` | 1 | a result |
| `locals` | 0 | named values for reuse |
| `module` | 1 | a call to another module |

Each of these has its own section later in the course. Here we look at the grammar that all of them share.

## Names, comments and encoding

**Identifiers** (argument names, block types, and the names you give to resources, variables and so on) may contain letters, digits, underscores and hyphens. The first character must not be a digit. Hyphens work, but underscores are the convention (see the Style module).

There are three comment styles:

| Syntax | Use |
|---|---|
| `# text` | one line: the idiomatic style, use it everywhere |
| `// text` | one line: valid, rarely written |
| `/* ... */` | spans lines: valid, rarely written |

Files must be **UTF-8**. Unix line endings (LF) are the convention and Windows endings (CRLF) are accepted.

## Mixing up arguments and blocks

The most common syntax error for beginners is writing a block where an argument is expected, or the other way around. Terraform's message tells you which one it wanted:

```
$ terraform validate
Error: Blocks of type "input" are not expected here. Did you mean to define
argument "input"? If so, use the equals sign to assign it a value.
```

```
Error: Unsupported argument
  on bad.tf line 2, in resource "terraform_data" "x":
   2:   lifecycle = {
An argument named "lifecycle" is not expected here.
```

The first is a block (`input { ... }`) where the schema has an argument. The second is the reverse: `lifecycle` is a nested block type, so `lifecycle = { ... }` is refused. The provider's documentation tells you which is which, and the Attributes as blocks module covers the rare arguments that accept both.

> **Note:** names are checked too: `variable "1x" {}` fails with "Invalid variable name", because an identifier cannot start with a digit.

> **Key idea:** HCL has arguments (`name = value`) and blocks (`type "label" { body }`); the block type fixes how many labels it takes, and `=` is what tells an argument from a nested block.

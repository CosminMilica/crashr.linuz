---
title: "Writing a module"
order: 5
level: modules
summary: "The standard module layout, how to design inputs and outputs, nested modules and examples, shown by building a small module from scratch."
topics: ["standard structure", "variables", "outputs", "examples"]
takeaways:
  - "The core of a module is `main.tf`, `variables.tf` and `outputs.tf`, plus `versions.tf` for required versions and providers."
  - "Give every variable a `type` and `description`, and use `validation` for rules the type cannot express."
  - "Make variables required unless a default is truly safe, and export ids and names rather than whole resources."
  - "Call nested modules from `modules/` by relative path, so they version together with the parent."
  - "Never put `provider` blocks in a module; keep a runnable caller in `examples/`."
---

## The standard layout

A module has no special syntax: it is a directory with `.tf` files. What makes it reusable is a convention that tools, the registry and your colleagues all expect. Only the root files are required; everything else is optional.

```
terraform-local-note/
├── README.md
├── LICENSE
├── versions.tf
├── main.tf
├── variables.tf
├── outputs.tf
├── modules/
│   └── banner/
│       ├── README.md
│       ├── main.tf
│       ├── variables.tf
│       └── outputs.tf
└── examples/
    └── basic/
        └── main.tf
```

| Path | Purpose |
|---|---|
| `main.tf` | the primary entry point; resources live here (or in files named by topic for a big module), and so do calls to nested modules |
| `variables.tf` | every input, each with `type` and `description` |
| `outputs.tf` | every output, each with a `description` |
| `versions.tf` | `required_version` and `required_providers` (a common extra, not part of the minimum) |
| `README.md` | what the module is for and one usage example; tools can generate the tables of inputs and outputs, so do not write them by hand |
| `LICENSE` | what others may do with it; many organizations refuse a module without one |
| `modules/` | nested modules; one with a `README.md` is meant for outside use, one without is internal |
| `examples/` | complete, runnable callers |

The root module is the main entry point and may be opinionated: it builds the whole thing. Nested modules let advanced users pick only a part.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 142" role="img" aria-label="A module as a box. Inputs from variables.tf enter on the left, the main.tf resources and nested modules sit in the middle, outputs from outputs.tf leave on the right. The provider configuration comes from the caller, from above.">
    <defs><marker id="wr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 90H231" marker-end="url(#wr-head)" />
    <path class="edge" d="M471 90H521" marker-end="url(#wr-head)" />
    <path class="edge" d="M351 22V62" marker-end="url(#wr-head)" />
    <text class="edge-label" x="351" y="14">providers from the caller</text>
    <g class="node node--proc"><rect x="1" y="65" width="180" height="50" rx="8" /><text x="91" y="90">variables.tf</text></g>
    <g class="node node--ok"><rect x="231" y="65" width="240" height="50" rx="8" /><text x="351" y="90">main.tf, modules/</text></g>
    <g class="node node--proc"><rect x="521" y="65" width="170" height="50" rx="8" /><text x="606" y="90">outputs.tf</text></g>
    <text class="edge-label" x="206" y="132">inputs</text>
    <text class="edge-label" x="496" y="132">outputs</text>
  </svg>
  <figcaption>The whole interface of a module is its variables, its outputs and the providers it expects</figcaption>
</figure>

## Build one

We build `terraform-local-note`, a module that writes a text file with a title, an underline and some lines. Start with the inputs. A module's variables are its API, so give each a type and a description, and use `validation` for rules the type cannot express:

```hcl
# variables.tf
variable "title" {
  type        = string
  description = "First line of the note."

  validation {
    condition     = length(trimspace(var.title)) > 0
    error_message = "The title must not be blank."
  }
}

variable "lines" {
  type        = list(string)
  description = "Body of the note, one entry per line."
  default     = []
}

variable "directory" {
  type        = string
  description = "Directory the note is written to."
  default     = "."
}
```

State what the module needs from the outside:

```hcl
# versions.tf
terraform {
  required_version = ">= 1.6"

  required_providers {
    local = {
      source  = "hashicorp/local"
      version = ">= 2.5"
    }
  }
}
```

The resources, and a call to a nested module that draws the underline:

```hcl
# main.tf
module "banner" {
  source = "./modules/banner"

  text = var.title
}

resource "local_file" "note" {
  filename = "${var.directory}/${replace(lower(var.title), " ", "-")}.txt"
  content  = join("\n", concat([module.banner.rendered], var.lines, [""]))
}
```

```hcl
# modules/banner/main.tf
locals {
  rule = join("", [for _ in range(length(var.text)) : "="])
}
```

```hcl
# modules/banner/variables.tf
variable "text" {
  type        = string
  description = "Text to underline."
}
```

```hcl
# modules/banner/outputs.tf
output "rendered" {
  description = "The text followed by an underline of equal length."
  value       = "${var.text}\n${local.rule}"
}
```

And the output the caller will use:

```hcl
# outputs.tf
output "path" {
  description = "Path of the written note."
  value       = local_file.note.filename
}
```

Nested modules are called with a **relative path** (`./modules/banner`). That keeps them inside the same repository or package, so they are versioned together with the parent and are not downloaded a second time.

## An example that doubles as a test

Put a complete caller in `examples/`. It documents the module and gives you something to run after every change:

```hcl
# examples/basic/main.tf
module "note" {
  source = "../.."

  title     = "Release plan"
  lines     = ["1. freeze", "2. tag", "3. ship"]
  directory = path.module
}

output "path" {
  value = module.note.path
}
```

```
$ cd examples/basic
$ terraform init
Initializing modules...
- note in ../..
- note.banner in ../../modules/banner

$ terraform apply -auto-approve
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

Outputs:

path = "./release-plan.txt"

$ cat release-plan.txt
Release plan
============
1. freeze
2. tag
3. ship
```

In the copy you publish, set `source` in an example to the address a user would write (the Git URL or registry address), not `../..`, because people copy examples into their own repositories. The relative path is fine while you develop.

A bad input stops at plan time, and the message points at the rule in the module:

```
Error: Invalid value for variable

  on main.tf line 4, in module "note":
   4:   title     = "  "
    ├────────────────
    │ var.title is "  "

The title must not be blank.

This was checked by the validation rule at ../../variables.tf:5,3-13.
```

## Design rules

| Rule | Why |
|---|---|
| give every variable and output a `description` | docs are generated from them |
| make variables **required** unless a default is truly safe | a default hides a decision from the caller |
| prefer a few inputs with sensible defaults over one input per attribute | the module exists to hide detail |
| use `object` types for related settings, `optional()` for the parts with defaults | one input instead of five |
| export what callers need to connect things (ids, names, arns), not whole resources | an output is a promise; a whole resource object leaks every attribute and its changes |
| do not put `provider` blocks in a module | the caller owns provider configuration (next lessons) |
| keep nesting shallow | deep trees are hard to reuse and to debug (composition lesson) |
| avoid reading the environment: no hard-coded regions, accounts or names | a module is reusable only if it is portable |

> **Key idea:** A reusable module is a root-level `main.tf`, `variables.tf` and `outputs.tf` with described, typed inputs and outputs, nested modules under `modules/` called by relative path, and a runnable example under `examples/`.

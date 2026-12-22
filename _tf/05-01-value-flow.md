---
title: "Value flow"
order: 1
level: values
summary: "The four places a value can come from or go to in a module: variables, locals, data sources and outputs, and how you refer to each one."
topics: ["variable", "locals", "data", "output"]
takeaways:
  - "A module works like a function: `variable` is input, `locals` a named expression, `data` a read-only query, `output` a result."
  - "Only `resource` blocks change the world; the other four feed them or report on them."
  - "The prefix tells the kind: `var.`, `local.` (singular), `data.`, `module.`, and a bare type like `local_file.motd` is a resource."
  - "A required variable with no value stops the run: `No value for required variable`."
  - "References give Terraform its ordering, and each kind of name is unique within a module."
---

## A module is a function

A Terraform module behaves like a small function. Values come in, some work happens, values go out. Four kinds of block describe that traffic, and none of them creates infrastructure by itself.

| Block | Role | Reference | Set by |
|---|---|---|---|
| `variable` | an **input**: a value the caller supplies | `var.name` | the person or tool running Terraform, or a parent module |
| `locals` | a **named expression** used inside the module | `local.name` | you, in the configuration |
| `data` | a **read-only query** of something that already exists | `data.type.name.attribute` | the provider, at plan or apply time |
| `output` | a **result** the module hands back | `module.child.name` (in a parent) | you, in the configuration |

Resources sit in the middle of this traffic. A `resource` block is the only one that changes the world; the four above feed it or report on it. Resources are the previous section's topic. This section is about everything around them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Values flow from left to right: a caller sets variables, variables feed locals, locals and variables feed resources, resources feed outputs, and outputs go to the command line or a parent module. A data source, fed by provider APIs or files, also feeds resources from below.">
    <defs><marker id="vf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="90" height="36" rx="6" /><text x="45" y="38">caller</text></g>
    <g class="node node--proc"><rect x="130" y="20" width="120" height="36" rx="6" /><text x="190" y="38">variable</text></g>
    <g class="node node--proc"><rect x="290" y="20" width="120" height="36" rx="6" /><text x="350" y="38">locals</text></g>
    <g class="node node--call"><rect x="450" y="20" width="130" height="36" rx="6" /><text x="515" y="38">resource</text></g>
    <g class="node node--ok"><rect x="620" y="20" width="110" height="36" rx="6" /><text x="675" y="38">output</text></g>
    <g class="node node--muted"><rect x="250" y="116" width="160" height="36" rx="6" /><text x="330" y="134">APIs, files</text></g>
    <g class="node node--proc"><rect x="450" y="116" width="130" height="36" rx="6" /><text x="515" y="134">data</text></g>
    <g class="node node--muted"><rect x="590" y="116" width="170" height="36" rx="6" /><text x="675" y="134">CLI, parent</text></g>
    <path class="edge" d="M90 38H130" marker-end="url(#vf-head)" />
    <path class="edge" d="M250 38H290" marker-end="url(#vf-head)" />
    <path class="edge" d="M410 38H450" marker-end="url(#vf-head)" />
    <path class="edge" d="M580 38H620" marker-end="url(#vf-head)" />
    <path class="edge" d="M410 134H450" marker-end="url(#vf-head)" />
    <path class="edge" d="M515 116V56" marker-end="url(#vf-head)" />
    <path class="edge" d="M675 56V116" marker-end="url(#vf-head)" />
    <text class="edge-label" x="548" y="92">read</text>
    <text class="edge-label" x="712" y="92">export</text>
  </svg>
  <figcaption>Variables and data sources bring values in, locals reshape them, resources use them, outputs send results out</figcaption>
</figure>

## A first configuration with all four

This configuration uses every block kind. It writes a small text file whose name and content depend on inputs, and reports the path. It needs no cloud account: only the `local` provider.

```hcl
terraform {
  required_providers {
    local = { source = "hashicorp/local" }
  }
}

variable "project" {
  type        = string
  description = "Short project name, used as a prefix."
}

variable "environment" {
  type        = string
  description = "Deployment environment."
  default     = "dev"
}

variable "replicas" {
  type    = number
  default = 2
}

locals {
  prefix = "${var.project}-${var.environment}"
}

resource "local_file" "motd" {
  filename = "${path.module}/out/${local.prefix}.txt"
  content  = "replicas=${var.replicas}\n"
}

output "file_path" {
  description = "Where the file was written."
  value       = local_file.motd.filename
}
```

Run `terraform plan` without giving `project` a value and Terraform stops, because that variable is required:

```
$ terraform plan -input=false
Error: No value for required variable

  on main.tf line 7:
   7: variable "project" {

The root module input variable "project" is not set, and has no default
value. Use a -var or -var-file command line argument to provide a value for
this variable.
```

Put `project = "shop"` in a file called `terraform.tfvars` and the plan shows the file `./out/shop-dev.txt` with `replicas=2`. The next lessons take each block apart.

## Where the names live

Every reference uses a **namespace** that tells Terraform what kind of object the name points to. You have now met four of them.

| You write | It means |
|---|---|
| `var.replicas` | the input variable `replicas` |
| `local.prefix` | the local value `prefix` (singular `local`, even though the block is `locals`) |
| `local_file.motd.filename` | an attribute of the managed resource `motd` of type `local_file` |
| `data.local_file.banner.content` | an attribute of a data source (note the leading `data.`) |
| `module.web.address` | the output `address` of the child module `web` |

Terraform builds its dependency graph from these references. If a resource uses `local.prefix`, and `prefix` uses `var.project`, Terraform knows the order without being told. Each kind of name is unique within one module: you cannot have two variables called `project`, but a variable and a local with the same name do not clash, because the prefix differs.

> **Key idea:** inputs enter through `variable`, are reshaped by `locals` and `data`, are used by resources, and leave through `output`; the prefix of a reference (`var.`, `local.`, `data.`, `module.`) tells you which kind of value you are looking at, and the references give Terraform its ordering.

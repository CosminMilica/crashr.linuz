---
title: "Override files"
order: 7
level: configuration
summary: "Files named override.tf or *_override.tf that patch objects defined elsewhere: the merge order and rules, the special cases per block type, and why to use them rarely."
topics: ["override.tf", "_override.tf", "merge", "lexical order"]
takeaways:
  - "`override.tf` and `*_override.tf` files patch objects defined elsewhere instead of causing a duplicate error."
  - "An override argument replaces the same-named one; a nested block type replaces all blocks of that type in the original."
  - "Files apply in alphabetical order and the last wins; an override can only change existing objects, never add new ones."
  - "An override with any `provisioner` discards the original provisioners, and `depends_on` is not allowed in one."
  - "Use overrides rarely, for generated or local-only tweaks; for per-environment values use variables and `.tfvars`."
---

## A patch on top of the configuration

Normally two files that define the same object are an error. **Override files** are the exception: they let one file change parts of an object that another file defines. Terraform treats a file as an override file when its name is `override.tf` or `override.tf.json`, or ends in `_override.tf` or `_override.tf.json`.

The usual reasons are a few:

- a **generated** file (JSON from a script) adjusts a hand-written one;
- a developer keeps a **local, uncommitted** tweak, such as another default, in `local_override.tf`;
- a tool needs to change one argument of a block it does not own.

Use them rarely. A reader of `main.tf` sees a value that is not the one Terraform really uses, and cannot know without listing the directory. If you do use one, put a comment above the original block that names the override file.

## How the merge works

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 142" role="img" aria-label="Terraform loads all normal files first and builds the configuration. It then applies each override file in alphabetical order, the later one winning where two set the same thing. The result is the merged configuration that plan and apply use.">
    <defs><marker id="ovr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 70H251" marker-end="url(#ovr-head)" />
    <path class="edge" d="M491 70H531" marker-end="url(#ovr-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="210" height="100" rx="8" /><text x="106" y="50">1 normal files</text><text x="106" y="75">main.tf</text><text x="106" y="100">extra.tf.json</text></g>
    <g class="node node--call"><rect x="251" y="20" width="240" height="100" rx="8" /><text x="371" y="50">2 override files</text><text x="371" y="75">local_override.tf</text><text x="371" y="100">z_override.tf (last)</text></g>
    <g class="node node--ok"><rect x="531" y="20" width="210" height="100" rx="8" /><text x="636" y="50">3 merged</text><text x="636" y="75">configuration</text></g>
  </svg>
  <figcaption>Override files are skipped at first, then applied one by one in alphabetical order, so a later file wins</figcaption>
</figure>

An override block is matched to an existing block with the **same header**: the same block type and the same labels. The general rules:

| In the override block... | Effect |
|---|---|
| an **argument** | replaces the argument with the same name |
| a **nested block** | replaces **all** nested blocks of that type in the original; types it does not mention stay |
| an argument or block the original lacks | is added |
| nothing for the block | the original stays as it was |

Nested blocks are replaced as a whole, not merged inside. And the result must still be valid: an override cannot make a required argument disappear.

An example with local resources. The normal files:

```hcl
# main.tf
variable "env" {
  type    = string
  default = "dev"
}

locals {
  prefix = "app"
  suffix = "one"
}

output "name" {
  value = "${local.prefix}-${local.suffix}-${var.env}"
}
```

and two override files:

```hcl
# local_override.tf
variable "env" {
  default = "test"
}

locals {
  suffix = "two"
}
```

```hcl
# z_override.tf
locals {
  suffix = "three"
}
```

```
$ terraform plan
Changes to Outputs:
  + name = "app-three-test"
```

`local_override.tf` comes first alphabetically, so `z_override.tf` is applied after it and wins for `suffix`. The `env` default changed to `test` even though the variable is declared in another file.

> **Note:** an override can only change something that already exists. An override block for an object that no normal file defines is an error ("Missing base output definition to override" for an output).

## Rules for particular blocks

| Block | Special rule |
|---|---|
| `resource`, `data` | `lifecycle` is merged argument by argument, so overriding `create_before_destroy` keeps an original `ignore_changes`. If the override has any `provisioner`, the original provisioners are ignored. A `connection` block replaces the original entirely. `depends_on` is not allowed in an override. |
| `variable` | arguments merge normally. If the override changes `type`, the original default is converted to it (an error if that is impossible). If it changes `default`, the new value must fit the original type. |
| `output` | `depends_on` is not allowed |
| `locals` | merged value by value, whichever `locals` block they were in |
| `terraform` | each setting is merged on its own. `required_providers` merges provider by provider, so you can change one constraint and leave the others. A `required_version` in the override replaces the original completely. A `backend` or `cloud` block in an override always wins over the original, even of the other kind. |

The provisioner rule shows how an override can surprise you. Here the override adds a command, and the original one disappears:

```hcl
resource "terraform_data" "job" {
  input = "base"

  provisioner "local-exec" {
    command = "echo base"
  }
}
```

```hcl
# override.tf
resource "terraform_data" "job" {
  input = "patched"

  provisioner "local-exec" {
    command = "echo patched"
  }
}
```

Applying this runs only `echo patched`.

## Override or something else?

| You want... | Better than an override |
|---|---|
| different values per environment | variables and `.tfvars` files |
| a conditional resource | `count` or `for_each` with a condition |
| to change a module's behaviour | an input variable on the module |
| a per-developer tweak | an override that is in `.gitignore`: this is the legitimate case |

> **Key idea:** a file named `override.tf` or `*_override.tf` is merged over the objects defined in the normal files, argument by argument, in alphabetical order with the last file winning; it cannot add new objects and it hides the real value from a reader of the original, so keep it for generated or local-only changes.

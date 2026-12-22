---
title: "Generated backends"
order: 1
level: tg-state-auth
summary: "Write the backend block once in root.hcl and let every unit generate its own backend.tf with a unique state key."
topics: ["generate", "root.hcl", "path_relative_to_include", "backend.tf"]
takeaways:
  - "A `backend` block cannot use variables or functions, so each directory would otherwise carry a hand-copied block."
  - "Put one `generate \"backend\"` block in `root.hcl` and include it from every unit."
  - "`path_relative_to_include()` makes each unit's state key unique, so units never share a state by accident."
  - "Moving a unit to another directory changes its key, so the new place starts with empty state unless you migrate."
  - "A hand-written `backend.tf` makes `overwrite_terragrunt` stop the run, which is what you want."
---

## The copy-paste problem

A `backend` block cannot contain variables, locals or function calls (the Backends section explains why). So a repository with a `vpc`, a `database` and an `app` directory ends up with three copies of the same block, and only the state key differs:

| Directory | State key |
|---|---|
| `vpc` | `vpc/tofu.tfstate` |
| `database` | `database/tofu.tfstate` |
| `app` | `app/tofu.tfstate` |

Add a fourth directory and you copy again. Change the bucket and you edit them all. Terragrunt removes the copies: it writes the `backend.tf` for you, right before it calls `tofu`, and it can compute the key from the directory name.

## One block in root.hcl

Put the shared settings in a file at the top of the repository. The convention is `root.hcl` (a `terragrunt.hcl` at the root is the older style). Each unit then includes it.

```text
live/
├── root.hcl
├── app/
│   ├── main.tf
│   └── terragrunt.hcl
└── db/
    ├── main.tf
    └── terragrunt.hcl
```

The root file holds a `generate` block. The example uses the `local` backend so you can run it anywhere; with S3 only the body of the `backend` block changes.

```hcl
# root.hcl
generate "backend" {
  path      = "backend.tf"
  if_exists = "overwrite_terragrunt"
  contents  = <<-EOT
    terraform {
      backend "local" {
        path = "${get_parent_terragrunt_dir()}/.states/${path_relative_to_include()}/terraform.tfstate"
      }
    }
  EOT
}
```

Every unit has the same three lines:

```hcl
# app/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}
```

Run both units:

```console
$ terragrunt run --all apply --non-interactive
...
❯❯ Run Summary  2 units  76ms
   ────────────────────────────
   Succeeded    2

$ find . -name '*.tfstate' -not -path '*/.terragrunt-cache/*'
./.states/app/terraform.tfstate
./.states/db/terraform.tfstate
```

Two units, one definition, two separate state files.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="Flow in four steps. The unit terragrunt.hcl includes root.hcl. The generate block in root.hcl writes backend.tf into the working directory under .terragrunt-cache. Then tofu init reads that backend.tf and configures the state location.">
    <defs><marker id="gb-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="200" height="40" rx="6"/><text x="100" y="31">app/terragrunt.hcl</text></g>
    <g class="node node--call"><rect x="250" y="10" width="120" height="40" rx="6"/><text x="310" y="31">root.hcl</text></g>
    <g class="node node--ok"><rect x="420" y="10" width="200" height="40" rx="6"/><text x="520" y="31">backend.tf written</text></g>
    <g class="node node--muted"><rect x="660" y="10" width="80" height="40" rx="6"/><text x="700" y="31">tofu</text></g>
    <path class="edge" d="M200,30 L248,30" marker-end="url(#gb-a)"/>
    <path class="edge" d="M370,30 L418,30" marker-end="url(#gb-a)"/>
    <path class="edge" d="M620,30 L658,30" marker-end="url(#gb-a)"/>
    <text class="edge-label" x="224" y="72">include</text>
    <text class="edge-label" x="394" y="72">generate</text>
    <text class="edge-label" x="639" y="72">init</text>
    <text class="edge-label" x="370" y="120">into the working dir inside .terragrunt-cache</text>
  </svg>
  <figcaption>The backend file is created fresh for each run, inside the directory where Terragrunt runs tofu</figcaption>
</figure>

## The two functions that do the work

| Function | Returns | Used for |
|---|---|---|
| `find_in_parent_folders("root.hcl")` | absolute path of the first `root.hcl` found in a parent directory | the `path` of the `include`, so no unit hard-codes it |
| `path_relative_to_include()` | path from the included file to the including unit, e.g. `app` or `prod/db` | a unique state key per unit |
| `get_parent_terragrunt_dir()` | absolute directory of the included file | pointing at one shared location, e.g. a local state folder |

Because the key follows the directory, moving a unit to another directory changes its key: the new place starts with empty state unless you migrate the old one.

> **Note:** On Windows `path_relative_to_include()` can contain backslashes. Wrap it as `replace(path_relative_to_include(), "\\", "/")` when you build an S3 key or GCS prefix.

## if_exists

Terragrunt writes the file into the working directory, so something may already be there. `overwrite_terragrunt` replaces the file only when it carries Terragrunt's signature comment on the first line. A `backend.tf` that someone wrote by hand is left alone and the run stops:

```console
$ terragrunt plan
ERROR  The file .../backend.tf already exists and was not generated by terragrunt.
ERROR  Can not generate terraform file: .../backend.tf already exists
```

That is what you want here: two competing backend definitions in one unit is a mistake to fix, not to overwrite. Delete the hand-written file and the unit works again.

> **Key idea:** A generated `backend.tf` turns the backend block into one definition in `root.hcl`, with `path_relative_to_include()` giving each unit its own state key.

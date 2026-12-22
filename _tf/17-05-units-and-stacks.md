---
title: "Units & stacks"
order: 5
level: terragrunt
summary: "The vocabulary of Terragrunt: module, unit, stack, component, live repository and catalog, and how one directory tree maps to separate states."
topics: ["unit", "stack", "module", "live repo"]
takeaways:
  - "Module is the pattern, unit is one use of it with its own state, stack is a group of units, component is either."
  - "Any directory with a `terragrunt.hcl` is a unit; Terragrunt finds them by scanning the tree (discovery)."
  - "A unit names a module in `terraform { source }` and gives values in `inputs`; `get_terragrunt_dir()` is the unit directory."
  - "The directory you run in sets the blast radius; `terragrunt list` and `find` show units without running anything."
---

## Four words you must keep apart

Terragrunt documentation uses a few words with a precise meaning. Most confusion in teams comes from mixing them, so learn them first.

| Term | What it is | Example |
|---|---|---|
| **Module** | a reusable pattern of infrastructure written in `.tf` files; takes variables, makes resources | "a note file", "a VPC", "a database" |
| **Unit** | one *instance* of a module: a directory with a `terragrunt.hcl`, with its own state | "the dev database" |
| **Stack** | a set of units managed together | "everything in dev", "one region" |
| **Component** | the generic word for "a unit or a stack" | what `terragrunt find` lists |

The relation is the one between a class and objects, then a group of objects:

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 194" role="img" aria-label="A module is a blueprint written in tf files. A unit is one instance of a module, a directory with a terragrunt.hcl and its own state. A stack is a set of units run together.">
    <defs><marker id="us-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="170" height="120" rx="10" /><text x="86" y="56">module</text><text x="86" y="92">blueprint</text><text x="86" y="120">.tf files</text></g>
    <g class="node node--proc"><rect x="287" y="30" width="170" height="120" rx="10" /><text x="372" y="56">unit</text><text x="372" y="92">one instance</text><text x="372" y="120">own state</text></g>
    <g class="node node--ok"><rect x="573" y="30" width="170" height="120" rx="10" /><text x="658" y="56">stack</text><text x="658" y="92">units together</text><text x="658" y="120">one run --all</text></g>
    <path class="edge" d="M172 90H285" marker-end="url(#us-head)" />
    <path class="edge" d="M458 90H571" marker-end="url(#us-head)" />
    <text class="edge-label" x="229" y="78">is used by</text>
    <text class="edge-label" x="515" y="78">grouped in</text>
  </svg>
  <figcaption>A module is the pattern, a unit is a use of it with its own state, a stack groups units</figcaption>
</figure>

A unit is **found by its file**: Terragrunt scans the directory tree and every directory that holds a `terragrunt.hcl` is a unit. This scan is called **discovery**. A stack is either simply a directory with units below it (an *implicit* stack) or something you describe with a `terragrunt.stack.hcl` file that generates the units (an *explicit* stack). Stacks are the subject of the Dependencies & stacks section; here, a stack is a directory tree.

## A live repository

The common way to lay out a project keeps modules and their uses apart. The names below are from the example you will build in this section:

```
live/
├── root.hcl                  shared settings, not a unit
├── modules/
│   └── note/                 a module: main.tf with variables, one resource, one output
├── dev/
│   ├── header/terragrunt.hcl     unit: dev header
│   └── page/terragrunt.hcl       unit: dev page
└── prod/
    ├── header/terragrunt.hcl     unit: prod header
    └── page/terragrunt.hcl       unit: prod page
```

Read it as a map: each directory with a `terragrunt.hcl` is a unit, each unit has its own state, and the path to it is its name (`dev/page`). `root.hcl` holds what every unit shares; it is not a unit because Terragrunt only treats `terragrunt.hcl` files as units. The name `root.hcl` is a convention, not a rule.

Teams often split this into two repositories:

| Repository | Holds | Changes |
|---|---|---|
| **live** | the unit and stack files: which module, which version, which values, per environment | often; a change here is a deployment |
| **catalog** (modules) | the versioned modules and, optionally, templates for new units | on release; a module is tagged and consumed by version |

A unit then points at a tagged module in the catalog, so promoting a change from dev to prod means changing a version number in `prod`, which is easy to review. With one repository, the same idea holds with a local `modules/` directory.

## A unit that uses a module

Here is the unit for the dev header. It does not contain resources; it names a module and gives it values:

```hcl
terraform {
  source = "../../modules/note"
}

inputs = {
  dir  = get_terragrunt_dir()
  text = "header for dev"
}
```

- `terraform { source = ... }` says which module to run. The path is relative to the directory of this file. It can also be a Git URL with a tag, or a registry address.
- `inputs` sets the module's variables. Terragrunt hands them to OpenTofu as `TF_VAR_dir` and `TF_VAR_text`.
- `get_terragrunt_dir()` is a built-in function that returns the absolute path of the directory of this `terragrunt.hcl`. Using it makes the result file appear next to the unit instead of in the cache.

The module itself is ordinary Terraform with two variables, one `local_file` resource and one output. The `prod/header` unit is the same file with another text. Two units, one module, two states: that is how Terragrunt separates *what* from *where and with what*.

## Blast radius is your working directory

Because the tree mirrors the states, the directory you stand in decides what a command can touch:

| You run in | A plain `terragrunt apply` or `run --all` reaches |
|---|---|
| `live/dev/page` | one unit |
| `live/dev` | every unit under `dev` (with `run --all`) |
| `live` | every unit in the repository |

Look before you leap: `terragrunt list` and `terragrunt find` print the units Terragrunt discovers, without running anything.

```
$ terragrunt list --tree
.
├── dev
│   ├── header
│   ╰── page
╰── prod
    ├── header
    ╰── page
```

> **Note:** Smaller units are quicker to plan and safer to change, so units tend to get smaller over time: one VPC, one database, one service. That is the opposite of a terralith.

> **Key idea:** A module is the pattern, a unit is one use of it with its own state, a stack is a group of units. Terragrunt finds units by their `terragrunt.hcl`, so the directory you work in is the blast radius of your command.

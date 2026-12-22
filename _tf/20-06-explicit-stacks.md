---
title: "Explicit stacks"
order: 6
level: tg-stacks
summary: "Define a stack in a terragrunt.stack.hcl file: unit and stack blocks, values, generation into .terragrunt-stack, and the commands that run and clean it."
topics: ["terragrunt.stack.hcl", "unit block", "stack block", "values"]
takeaways:
  - "An explicit stack is a `terragrunt.stack.hcl` blueprint of `unit` and `stack` blocks, each with `source`, `path` and `values`."
  - "`terragrunt stack generate` writes plain units into `.terragrunt-stack` (git-ignore it); `values` land in `terragrunt.values.hcl`."
  - "Catalog units read their variable parts as `values.name`."
  - "A `stack` block nests a blueprint, so `east` and `west` can share one shape and differ only in `values`."
  - "A directory is either a unit or a stack, never both."
---

## A blueprint instead of copies

In an implicit stack every environment has its own copy of every `terragrunt.hcl`. An **explicit stack** replaces the copies with one blueprint: a `terragrunt.stack.hcl` file that lists the units to create, where each unit's configuration comes from, where it goes, and what values it gets. Terragrunt **generates** the units from it when you ask.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 190" role="img" aria-label="A catalog directory with reusable units and a live directory with a terragrunt.stack.hcl file feed into the generate step. Generate writes ordinary units into a .terragrunt-stack directory. The run command then runs those units as a normal queue.">
    <defs><marker id="es-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="220" height="44" rx="8" /><text x="120" y="42">catalog/units/*</text></g>
    <g class="node node--proc"><rect x="10" y="116" width="220" height="44" rx="8" /><text x="120" y="138">terragrunt.stack.hcl</text></g>
    <g class="node node--call"><rect x="280" y="68" width="170" height="44" rx="8" /><text x="365" y="90">stack generate</text></g>
    <g class="node node--ok"><rect x="520" y="68" width="210" height="44" rx="8" /><text x="625" y="90">.terragrunt-stack/*</text></g>
    <path class="edge" d="M231 42H260V84H279" marker-end="url(#es-head)" />
    <path class="edge" d="M231 138H260V96H279" marker-end="url(#es-head)" />
    <path class="edge" d="M451 90H519" marker-end="url(#es-head)" />
    <text class="edge-label" x="120" y="12">what a unit is</text>
    <text class="edge-label" x="250" y="180">which units, where, with which values</text>
    <text class="edge-label" x="485" y="82">writes</text>
  </svg>
  <figcaption>The blueprint says what to build; the catalog holds the reusable pieces; generation writes ordinary units</figcaption>
</figure>

## The unit block

Keep the reusable pieces in a catalog directory, here inside the same repository. A catalog unit is a normal unit that takes its variable parts from `values`:

```hcl
# catalog/units/network/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

terraform {
  source = "."
}

inputs = {
  cidr = values.cidr
}
```

The unit lives next to its `main.tf`, which is why `source = "."` works. Now the blueprint for a `dev` environment:

```hcl
# live/dev/terragrunt.stack.hcl
unit "network" {
  source = "../../catalog/units/network"
  path   = "network"

  values = {
    cidr = "10.0.0.0/16"
  }
}

unit "db" {
  source = "../../catalog/units/db"
  path   = "db"
}
```

| Attribute | Meaning |
|---|---|
| label (`"network"`) | the name of the unit inside the stack; later lessons use it to read outputs |
| `source` | where to take the unit directory from: a local path or a remote source such as a Git URL with `?ref=` |
| `path` | the directory to generate it in, relative to the stack's `.terragrunt-stack` directory |
| `values` | a map written to a file the unit reads as `values.<name>` |

## Generate

```
$ cd live/dev
$ terragrunt stack generate
INFO   Generating unit db from ./terragrunt.stack.hcl
INFO   Generating unit network from ./terragrunt.stack.hcl
```

```
live/dev
├── terragrunt.stack.hcl
└── .terragrunt-stack
    ├── db
    │   ├── main.tf
    │   └── terragrunt.hcl
    └── network
        ├── main.tf
        ├── terragrunt.hcl
        └── terragrunt.values.hcl
```

The generated directories are plain units. The `values` map became `terragrunt.values.hcl`:

```hcl
# .terragrunt-stack/network/terragrunt.values.hcl
cidr = "10.0.0.0/16"
```

Because the units are generated on demand, add `.terragrunt-stack` to `.gitignore`. Terragrunt then keeps the blueprint in Git and the units as build output.

| Command | What it does |
|---|---|
| `terragrunt stack generate` | write the units (for this stack and any stacks below) |
| `terragrunt stack run apply` | generate if needed, then run the command in every generated unit |
| `terragrunt stack output` | print the outputs of all the stack's units as one object |
| `terragrunt stack clean` | delete the generated `.terragrunt-stack` directory |
| `terragrunt run --all plan` | also generates the stacks below the working directory before it runs |

> **Note:** A directory is either a unit or a stack, never both. Terragrunt fails if a unit contains a `terragrunt.stack.hcl`, or a stack directory contains a `terragrunt.hcl`.

## The stack block

A `stack` block generates a **nested stack**: it takes a directory that itself holds a `terragrunt.stack.hcl`, and places it under the given path. Use it for a whole environment shape you deploy more than once.

```hcl
# catalog/stacks/env/terragrunt.stack.hcl
unit "network" {
  source = "${values.catalog}/units/network"
  path   = "network"

  values = {
    cidr = values.cidr
  }
}
```

```hcl
# live/multi/terragrunt.stack.hcl
stack "east" {
  source = "../../catalog/stacks/env"
  path   = "east"

  values = {
    catalog = "${get_terragrunt_dir()}/../../catalog"
    cidr    = "10.1.0.0/16"
  }
}

stack "west" {
  source = "../../catalog/stacks/env"
  path   = "west"

  values = {
    catalog = "${get_terragrunt_dir()}/../../catalog"
    cidr    = "10.2.0.0/16"
  }
}
```

Generation works in rounds: the outer file creates `east` and `west`, and each of those, being a stack too, generates its own units in a nested `.terragrunt-stack`:

```
$ terragrunt list --tree
.
╰── .terragrunt-stack
    ├── east
    │   ╰── .terragrunt-stack
    │       ╰── network
    ╰── west
        ╰── .terragrunt-stack
            ╰── network
```

The `east` and `west` stacks use the same blueprint and differ only in `values`, which is the point. The outputs keep the nesting:

```
$ terragrunt stack output
east = {
  network = {
    vpc_id = "vpc-10.1.0.0/16"
  }
}
west = {
  network = {
    vpc_id = "vpc-10.2.0.0/16"
  }
}
```

> **Note:** Once a stack is copied into `.terragrunt-stack`, a relative `source` inside it no longer points to the catalog. The example passes the catalog location in as a value. With a remote catalog the sources are Git URLs, which work from anywhere. A catalog author can also set `update_source_with_cas = true` on nested sources; the section on catalogs covers that.

## Adopting stacks gradually

Setting `no_dot_terragrunt_stack = true` on a `unit` block generates it directly at `path`, without the `.terragrunt-stack` level. A repository that already keeps state under `path_relative_to_include()` can then move its units into a blueprint without changing a single state path.

The state of generated units must live outside `.terragrunt-stack` if you want to keep local state across `stack clean` and `stack generate`: point a local `remote_state` path at a directory next to the stack, for example `.terragrunt-local-state`, and git-ignore it. With a remote backend the question does not arise.

## Pick one

| You have | Choose |
|---|---|
| a few different units, no repetition | an implicit stack |
| the same set of units for dev, staging and prod | a blueprint per environment with a shared catalog |
| shared patterns that should be versioned and released | explicit stacks pointing at a tagged catalog |

> **Key idea:** A `terragrunt.stack.hcl` file is a blueprint: `unit` and `stack` blocks say what to generate, from which source, where, and with which `values`. Generation writes ordinary units into `.terragrunt-stack`, which you ignore in Git, and every command you know works on the result.

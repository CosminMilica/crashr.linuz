---
title: "Implicit stacks"
order: 1
level: tg-stacks
summary: "A directory tree of units is already a stack: how run --all, --graph and the discovery commands treat it, and how folders set the blast radius."
topics: ["implicit stack", "run --all", "run --graph", "list"]
takeaways:
  - "A directory of units is already an implicit stack, and every directory level is a stack of everything below it."
  - "Your working directory is the largest thing `run --all` may touch, so `cd` to the narrowest directory covering your change."
  - "`terragrunt list`, `find` and `dag graph` show what will run without running anything."
  - "`terragrunt run --graph` from a unit runs it plus its dependents, not its dependencies."
  - "Start implicit; move to explicit stacks when you copy the same set of units for every environment."
---

## A folder of units is a stack

You already know that a **unit** is a directory with a `terragrunt.hcl`, and that `run --all` runs a command in every unit below the current directory. This section goes deeper into that second half: what a group of units is called, how Terragrunt finds them, in which order it runs them, and how you pick a subset.

The simplest group needs no new file. Put several units next to each other and the parent directory is a stack. Terragrunt calls this an **implicit stack** because nothing declares it: the directory layout is the declaration.

This section uses one small estate for all examples. A `network` unit makes a VPC id, a `db` unit builds an endpoint from it, an `app` unit uses both, and `cache` stands alone. All modules use the `random` and `terraform_data` providers, so you can run everything on a laptop.

```
live
├── root.hcl
├── network
│   └── terragrunt.hcl
├── db
│   └── terragrunt.hcl
├── cache
│   └── terragrunt.hcl
└── app
    └── terragrunt.hcl
```

Run from `live`, a single command reaches all four units:

```
terragrunt run --all plan
terragrunt run --all apply
terragrunt run --all destroy
terragrunt run --all output
```

The word after `--all` is any OpenTofu or Terraform command. Terragrunt discovers the units, builds an ordered queue (the next lessons explain how), and runs the command in each.

## Blast radius is a path

An implicit stack can contain other implicit stacks. Every directory level is a stack of everything below it, so the directory you run in is the largest thing the command may touch.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 250" role="img" aria-label="A tree of directories. The live directory contains two region directories, eu and us. Each region contains an app unit and a db unit. A bracket marks that running from live reaches four units, running from live/eu reaches two, and running inside live/eu/app reaches one.">
    <defs><marker id="is-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="287" y="8" width="170" height="40" rx="8" /><text x="372" y="28">live</text></g>
    <g class="node node--proc"><rect x="110" y="88" width="170" height="40" rx="8" /><text x="195" y="108">live/eu</text></g>
    <g class="node node--muted"><rect x="464" y="88" width="170" height="40" rx="8" /><text x="549" y="108">live/us</text></g>
    <g class="node node--ok"><rect x="50" y="178" width="130" height="40" rx="8" /><text x="115" y="198">eu/app</text></g>
    <g class="node node--muted"><rect x="210" y="178" width="130" height="40" rx="8" /><text x="275" y="198">eu/db</text></g>
    <g class="node node--muted"><rect x="400" y="178" width="130" height="40" rx="8" /><text x="465" y="198">us/app</text></g>
    <g class="node node--muted"><rect x="560" y="178" width="130" height="40" rx="8" /><text x="625" y="198">us/db</text></g>
    <path class="edge" d="M330 49L230 87" marker-end="url(#is-head)" />
    <path class="edge" d="M414 49L514 87" marker-end="url(#is-head)" />
    <path class="edge" d="M160 129L125 177" marker-end="url(#is-head)" />
    <path class="edge" d="M230 129L265 177" marker-end="url(#is-head)" />
    <path class="edge" d="M514 129L479 177" marker-end="url(#is-head)" />
    <path class="edge" d="M584 129L619 177" marker-end="url(#is-head)" />
    <text class="edge-label" x="372" y="240">from live: 4 units; from live/eu: 2 units; inside eu/app: 1 unit</text>
  </svg>
  <figcaption>The working directory chooses the stack: every level of the tree is one</figcaption>
</figure>

```
cd live/eu
terragrunt run --all apply      # only eu/app and eu/db
```

This is the main safety tool of Terragrunt. Before a risky command, `cd` to the narrowest directory that covers what you mean to change. Filters (later in this section) add finer control, but the working directory is the first one and the one you cannot forget to pass.

## Look before you run

Three read-only commands show what Terragrunt discovers without running OpenTofu.

```
$ terragrunt list -l
Type  Path
unit  app
unit  cache
unit  db
unit  network
```

| Command | Shows |
|---|---|
| `terragrunt list` (`find` prints bare paths) | the discovered units and stacks; `-l` adds the type column, `--tree` draws the directory tree |
| `terragrunt list --as destroy -l` | the same units in the order a `destroy` would process them |
| `terragrunt dag graph` | the dependency graph in DOT format, to pipe into Graphviz |

`terragrunt dag graph` prints one line per unit and one per dependency, arrow pointing from a unit to the thing it needs:

```
digraph {
	"app" ;
	"app" -> "db";
	"app" -> "network";
	"cache" ;
	"db" ;
	"db" -> "network";
	"network" ;
}
```

## One unit and what depends on it

`run --all` is "everything below here". Sometimes you want "this unit and whatever is built on it", for example after changing `db`:

```
cd live/db
terragrunt run --graph plan
```

The queue holds `db` and `app` (the units that depend on it) and runs them in dependency order. It does not include `network`: `--graph` follows dependents, not dependencies. The filter language later in this section can express the other directions too.

## When to stay implicit

| Implicit stack | Explicit stack (next lessons) |
|---|---|
| nothing to learn: directories and `terragrunt.hcl` files | a `terragrunt.stack.hcl` file that generates units |
| every unit is a real file you can read and grep | units are generated into `.terragrunt-stack` |
| a pattern used in several places is copied or included | a pattern is defined once and reused with different values |
| fits a handful of different units | fits many environments of the same shape |

Start implicit. Move to explicit stacks when you notice yourself copying the same set of units for every environment.

> **Key idea:** A directory of units is already a stack, and every level of the tree is one. Your working directory sets how much `run --all` can touch, and `list`, `find` and `dag graph` show you the queue before you run it.

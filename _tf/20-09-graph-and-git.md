---
title: "Graph & Git filters"
order: 9
level: tg-stacks
summary: "Select units by their place in the dependency graph, or by what changed between two Git references, and run only the units a change really affects."
topics: ["graph filter", "...", "[main...HEAD]", "--filter-affected"]
takeaways:
  - "`db...` selects `db` and its dependencies, `...db` selects `db` and its dependents, and `^` leaves the unit itself out."
  - "A number limits depth: `db...1` is `db` and its direct dependencies only."
  - "`[main...HEAD]` selects units changed between two Git references, using temporary worktrees."
  - "`...[main...HEAD]` is the usual pull request filter: changed units plus everything that depends on them."
  - "Removed units are only planned with `-destroy`; `apply` needs `--filter-allow-destroy`, and Git filters need remote state."
---

## Selecting along dependencies

A name or a path says where a unit is. A **graph expression** says how it relates to others. The operator is `...`, and its position says which direction to follow:

| Expression | Selects |
|---|---|
| `db...` | `db` and everything it depends on |
| `...db` | `db` and everything that depends on it |
| `...db...` | both directions |
| `^db...` | the dependencies of `db`, without `db` itself |
| `...^db` | the dependents of `db`, without `db` itself |
| `db...1` | `db` and its direct dependencies only (a number limits the depth) |
| `1...db` | `db` and the units that directly depend on it |

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 210" role="img" aria-label="A chain of three units: network, db and app, where app depends on db and db depends on network. A bracket under network and db marks what db... selects. A bracket under db and app marks what ...db selects.">
    <defs><marker id="gg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="30" y="30" width="170" height="44" rx="8" /><text x="115" y="52">network</text></g>
    <g class="node node--proc"><rect x="287" y="30" width="170" height="44" rx="8" /><text x="372" y="52">db</text></g>
    <g class="node node--muted"><rect x="544" y="30" width="170" height="44" rx="8" /><text x="629" y="52">app</text></g>
    <path class="edge" d="M543 52H458" marker-end="url(#gg-head)" />
    <path class="edge" d="M286 52H201" marker-end="url(#gg-head)" />
    <text class="edge-label" x="500" y="22">needs</text>
    <text class="edge-label" x="243" y="22">needs</text>
    <path class="edge" d="M30 110V122H457V110" />
    <text class="edge-label" x="243" y="146">db...  (db and its dependencies)</text>
    <path class="edge" d="M287 160V172H714V160" />
    <text class="edge-label" x="500" y="196">...db  (db and its dependents)</text>
  </svg>
  <figcaption>The dots sit on the side you want to follow: after the name for what it needs, before it for what needs it</figcaption>
</figure>

On the sample estate (`app` needs `db` and `network`, `db` needs `network`):

```
$ terragrunt find --filter 'app...'
app db network
$ terragrunt find --filter '...^network'
app db
$ terragrunt find --filter 'db...1'
db network
$ terragrunt find --filter '^app...'
db network
```

Where each form helps:

| Situation | Filter |
|---|---|
| I changed `network`; what could break? | `...network` plans it and everything built on it |
| deploy `app` into an empty environment | `app...` creates what it needs first |
| refresh only what feeds `db` | `^db...` |
| the work-in-progress unit and its immediate neighbours | `1...db...1` |

A graph expression has to parse the files of possibly many units to find the edges, and looking for **dependents** is the costly direction because every unit that might depend on the target must be read. Use it on a focused tree, not on a whole repository where a path filter would do.

## Selecting what changed

A Git expression sits between square brackets and compares two references:

| Expression | Meaning |
|---|---|
| `[main...HEAD]` | units added, changed or removed between `main` and `HEAD` |
| `[main]` | the same, with `HEAD` implied |
| `[HEAD~1...HEAD]` | the last commit |
| `[v1.0.0...v2.0.0]` | between two tags |

On a branch that edited the `cache` and `network` units:

```
$ cd live && terragrunt find --filter '[main...HEAD]'
live/cache
live/network
```

Terragrunt creates a temporary Git worktree for each reference, compares them, and enqueues each unit **in the worktree where it was found**. That is how a unit deleted on the branch can still be planned for destruction: it exists in the `main` worktree. The consequence is that the paths in the output and in the run belong to temporary directories.

### Changed units and their dependents

Having `network` changed means `db` and `app` may be affected, though their own files did not change. Combine Git with a graph operator:

```
$ terragrunt find --filter '...[main...HEAD]'
live/app
live/cache
live/db
live/network
```

This is the usual pull-request filter: the changed units plus everything that depends on them.

```
terragrunt run --all --filter '...[main...HEAD]' -- plan
```

`--filter-affected` is shorthand for the common `[main...HEAD]` with the repository's default branch.

### Rules for runs with Git filters

| Rule | Why |
|---|---|
| use `plan` or `apply`, never `-destroy` yourself | Terragrunt decides per unit whether it is a normal run or a destroy |
| removed units are planned with `plan -destroy`, and **not** destroyed by `apply` unless you add `--filter-allow-destroy` | a safeguard against deleting infrastructure by deleting a file |
| use remote state | units found in worktrees cannot find each other's outputs in local state, and mocks would be used instead |
| narrow with an intersection: <code>'[main...HEAD] &#124; ./live/**'</code> | path expressions resolve from the **worktree root**, not from where you stand |

The safeguard in action, after deleting the `cache` unit on a branch:

```
WARN   The `live/cache` unit was removed in the `main` Git reference, but the `--filter-allow-destroy`
       flag was not used. The unit will be excluded during applies unless --filter-allow-destroy is used.
```

A deleted `terragrunt.stack.hcl` orphans every unit it generated, and a stack file that stops producing a unit (a shorter list of regions, say) orphans that unit; Terragrunt generates the stack in both references and compares. It cannot see a change that is not in the diff: a stack driven by an environment variable that you edit outside the repository leaves nothing for Git to compare, so destroy those units yourself.

### Keep the catalog out

Catalog units are templates that read `values`, which exist only in generated units. A Git expression that selects a changed catalog unit would try to run it and fail. Exclude the catalog for good:

```
# .terragrunt-filters
!./catalog/**
```

The exclusion also applies inside the worktrees.

> **Key idea:** Graph expressions follow dependencies (`db...`) or dependents (`...db`), and Git expressions (`[main...HEAD]`) select what changed. Joined as `...[main...HEAD]` they give the units a pull request really affects. Removed units are only destroyed when you allow it with `--filter-allow-destroy`.

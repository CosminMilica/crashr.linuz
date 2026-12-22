---
title: "Filters"
order: 8
level: tg-stacks
summary: "Select units and stacks with --filter: names, paths, attributes, negation, intersection, union, and a filters file that applies by default."
topics: ["--filter", "name", "path", "type", "filters file"]
takeaways:
  - "`--filter` selects by name, path, attribute, negation, graph or Git; try it with `find` before putting it on `apply`."
  - "A name matches the last directory name anywhere; `./prod/*` is one level and `./prod/**` everything below."
  - "`reading=shared.hcl` selects exactly the units that read that file, ideal after a shared-file change."
  - "`|` inside one filter intersects, repeated `--filter` flags union, and `!` subtracts."
  - "Any positive filter means only matches run; permanent \"never touch\" rules belong in `.terragrunt-filters`."
---

## Why filters

The working directory is a coarse tool: it picks one subtree. A **filter** picks units and stacks by what they are called, where they live, what they read or what type they are. The same `--filter` flag works on the discovery commands (`find`, `list`, `dag graph`) and on `run`, so you can check a selection first and then act on it:

```
terragrunt find --filter './db'          # what would be selected?
terragrunt run --all --filter './db' -- plan
```

`hcl fmt`, `hcl validate`, `render`, `stack run` and `stack generate` accept it too, with small differences noted below. Always try a filter with `find` before you put it in front of `apply`.

## The expression kinds

<figure class="anatomy">
  <div class="anatomy-parts">
  <span class="part part--1"><code>./prod/**</code><small>path: where</small></span>
  <span class="part part--plain"><code> &#124; </code><small>then narrow</small></span>
  <span class="part part--2"><code>type=unit</code><small>attribute: what</small></span>
  <span class="part part--plain"><code> &#124; </code><small>then narrow</small></span>
  <span class="part part--3"><code>!name=cache</code><small>negation: not this</small></span>
  </div>
  <figcaption>One filter expression: a chain read from left to right, every link narrowing the result</figcaption>
</figure>

| Kind | Example | Matches |
|---|---|---|
| name | `db`, `app*` | any unit or stack whose directory name matches (globs allowed) |
| path | `./prod/**`, `{./prod/db}` | units and stacks by their location; paths start with `./` or `/`, or sit in braces |
| attribute | `type=stack`, `external=false`, `reading=shared.hcl`, `source=**github.com/acme/**` | units by what they are or use |
| negation | `!./legacy/**` | everything except the match |
| graph | `app...`, `...network` | dependencies and dependents (next lesson) |
| git | `[main...HEAD]` | what changed between two Git references (next lesson) |

Things to remember:

- A name matches the **last directory name** wherever it is. `db` matches `eu/db` and `us/db`.
- A glob in a path only goes below one level unless you write `**`: `./prod/*` is the units directly in `prod`, `./prod/**` is everything below.
- `{...}` around a path says "this is a path, not a name".
- Path globs use forward slashes, also on Windows.

### Attributes

| Attribute | Selects |
|---|---|
| `name` | the directory name, written explicitly; useful to remove doubt |
| `type` | `unit` or `stack` |
| `external` | units outside the working directory, reached only through dependencies (`true` or `false`) |
| `reading` | units that read a given file |
| `source` | units by the `source` of their `terraform` block, with globs |

`reading` is the most useful. A unit that calls `read_terragrunt_config(find_in_parent_folders("shared.hcl"))` is tracked as reading `shared.hcl`. When that file changes:

```
terragrunt run --all --filter 'reading=shared.hcl' -- plan
```

plans exactly the units that use it. Terragrunt tracks the reads of its own file functions, and automatically marks the `*.tf` and `*.hcl` files of a local module source as read, so a change in a local module selects every unit that uses it. For a file read by something Terragrunt cannot see, such as a script called through `run_cmd`, wrap the path in `mark_as_read`. Call it in `locals` and use the local; reads inside `inputs`, `generate`, `remote_state` or hooks are not tracked.

## Combining expressions

| Operator | Written | Result |
|---|---|---|
| intersection | <code>A &#124; B</code> inside one `--filter` | units matching **both**, evaluated left to right |
| union | repeated `--filter` flags | units matching **any** of the flags |
| negation | a leading `!` | removes matches |

```
$ terragrunt find --filter './d*'
db
$ terragrunt find --filter 'name=app | type=unit'
app
$ terragrunt find --filter './db' --filter './app'
app db
$ terragrunt find --filter '!./app'
cache db network
```

Two rules decide what a mix of positive and negative filters does:

1. With **no filter**, `run --all` includes every unit in the working directory.
2. As soon as there is a **positive** filter, nothing is included by default: only units matching a positive filter, and not a negative one, are in. Negative filters run last. A query made only of negations, such as `!./app`, subtracts from everything.

A filter does not pull in the dependencies of what it selects. Running `--filter './db'` runs `db` alone; its outputs from `network` are still read from state, which must exist. To include dependencies, use a graph expression.

## A filters file

Put filters you always want into a text file, one per line, with `#` comments:

```
# .terragrunt-filters
# never run anything in the legacy folder
!./legacy/**
```

`--filters-file path` loads any such file. A file named exactly `.terragrunt-filters` in the working directory is read without a flag. It is the right place for "never touch this" rules:

```
$ cat .terragrunt-filters
!./cache
$ terragrunt find
app db network
```

## Replacing the older queue flags

Older versions had one flag for each need. They still work, as aliases of filters, but are expected to be deprecated:

| Old flag | Filter |
|---|---|
| `--queue-include-dir=./path` | `--filter='./path'` |
| `--queue-exclude-dir=./path` | `--filter='!./path'` |
| `--queue-include-external` | `--filter='{./**}...'` |
| `--units-that-include=shared.hcl` | `--filter='reading=shared.hcl'` |
| `--queue-strict-include`, `--queue-exclude-external` | nothing: this is the default now |

Two special cases: with `hcl fmt` the filter selects individual **files**, so only path expressions apply; and `stack generate` obeys a filter only when it names stacks explicitly, for example `name=dev | type=stack`, so that a filter meant for a run does not change what gets generated.

> **Key idea:** `--filter` selects units and stacks by name, path, attribute, graph position or Git change. Intersect with `|`, union with repeated flags, subtract with `!`, and keep permanent rules in `.terragrunt-filters`. A positive filter turns "everything" into "only what matches", and always try the filter with `find` first.

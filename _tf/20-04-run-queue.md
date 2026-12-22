---
title: "The run queue"
order: 4
level: tg-stacks
summary: "How Terragrunt turns the dependency graph into an ordered, parallel queue, and the flags that change its order, its error handling and its pace."
topics: ["run queue", "DAG", "--parallelism", "--fail-fast"]
takeaways:
  - "The run queue is the dependency graph in order: dependencies first on apply, reversed for destroy, parallel where independent."
  - "`terragrunt list --as plan -l` or `--as destroy -l` previews the order as a free dry run."
  - "`run --all apply` and `destroy` pass `-auto-approve` to each unit, so plan and review first if you want a human gate."
  - "`--parallelism N` caps concurrency and `--fail-fast` stops at the first failure."
  - "`--queue-ignore-errors` and `--queue-ignore-dag-order` are for plan and validate only; on apply or destroy they are dangerous."
---

## From graph to queue

Every `dependency` and `dependencies` block adds an edge to a directed acyclic graph. When you run `run --all` (or `run --graph`), Terragrunt turns that graph into a **run queue** in three steps:

1. **Discover** the units under the working directory (and apply any filter).
2. **Order** them for the command: for `plan` and `apply` a unit comes after what it depends on; for `destroy` it comes before.
3. **Run** them, many at a time, but never start a unit before the units it must wait for have finished successfully.

Our estate has `network` before `db` and `app`, `db` before `app`, and `cache` on its own:

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 236" role="img" aria-label="The queue for apply in three waves. Wave 1 holds network and cache, which run in parallel. Wave 2 holds db. Wave 3 holds app. Arrows go from network to db, from db to app, and from network to app. For destroy the order is reversed: app first, then db and cache, then network.">
    <defs><marker id="rq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="95" y="18">wave 1</text>
    <text class="edge-label" x="372" y="18">wave 2</text>
    <text class="edge-label" x="649" y="18">wave 3</text>
    <g class="node node--proc"><rect x="20" y="40" width="150" height="44" rx="8" /><text x="95" y="62">network</text></g>
    <g class="node node--muted"><rect x="20" y="130" width="150" height="44" rx="8" /><text x="95" y="152">cache</text></g>
    <g class="node node--proc"><rect x="297" y="40" width="150" height="44" rx="8" /><text x="372" y="62">db</text></g>
    <g class="node node--ok"><rect x="574" y="40" width="150" height="44" rx="8" /><text x="649" y="62">app</text></g>
    <path class="edge" d="M171 62H296" marker-end="url(#rq-head)" />
    <path class="edge" d="M448 62H573" marker-end="url(#rq-head)" />
    <path class="edge" d="M95 85V104H649V85" marker-end="url(#rq-head)" />
    <text class="edge-label" x="372" y="124">app also reads network</text>
    <text class="edge-label" x="372" y="208">destroy walks the same graph backwards: app, then db and cache, then network</text>
  </svg>
  <figcaption>Apply order for the sample estate; units in one wave run in parallel</figcaption>
</figure>

A wave is not a fixed stage: a unit starts as soon as its own dependencies are done, so `cache` never holds anything up. You can see the result without running anything:

```
$ terragrunt list --as plan -l
Type  Path
unit  cache
unit  network
unit  db
unit  app

$ terragrunt list --as destroy -l
Type  Path
unit  app
unit  cache
unit  db
unit  network
```

`--as` (long form `--queue-construct-as`) builds the queue as if you had run that command. It is a free dry run of the order.

The same information is printed before every run:

```
INFO   The following units will be run, starting with dependencies and then their dependents:
.
├── cache
╰── network
    ├── db
    │   ╰── app
    ╰── app
```

## Confirmation and approval

Commands that change things ask for confirmation once for the whole queue. `destroy` words it as a warning that there is no undo. In scripts use `--non-interactive`, which answers yes:

```
terragrunt run --all --non-interactive apply
```

Behind that prompt, `run --all apply` and `destroy` pass `-auto-approve` to OpenTofu for each unit, because many units cannot share one terminal for individual approvals. `--no-auto-approve` turns that off, and then you need another way to approve each plan. A pipeline that wants a human gate should plan first, review, then apply, as the next lesson shows.

## Changing the queue

| Flag | Effect | Safe for |
|---|---|---|
| `--parallelism N` | at most N units at once (default: no limit) | everything; use it when a cloud API rate-limits you |
| `--fail-fast` | stop everything as soon as one unit fails | plan, apply |
| `--queue-ignore-errors` | go on after a failure, so you see every error in one run | plan and validate only |
| `--queue-ignore-dag-order` | run all units at once, ignoring dependencies | plan and validate only |

What happens on a failure with the default settings, when `db` breaks:

```
Run Summary  4 units
   Succeeded    2
   Failed       1
   Early Exits  1
```

`cache` and `network` succeeded, `db` failed, and `app`, which needed `db`, was never started. With `--queue-ignore-errors` the same run reports `Succeeded 3` and `Failed 1`: `app` was attempted too. With `--queue-ignore-dag-order`, `app` is also attempted, all at once; on a plan that only shows more errors.

> **Note:** `--queue-ignore-errors` and `--queue-ignore-dag-order` on `apply` or `destroy` are dangerous. An app can be applied before its network exists, and a network can be destroyed while the app still runs on it. Keep them for read-only commands.

## Two cautions

- Do not set `TF_PLUGIN_CACHE_DIR` for `run --all` with OpenTofu older than 1.10: parallel units then write to one provider cache at the same time. Terragrunt has its own provider cache server for this, covered in the section on running Terragrunt at scale.
- Before a destroy, Terragrunt looks for units that depend on what you are about to destroy and lists them in the prompt. Read that list. `--non-interactive` suppresses it, so use it only when you are sure.

> **Key idea:** The run queue is the dependency graph in execution order: parallel where units are independent, reversed for destroy, and stopped for a unit whose dependency failed. Use `list --as <command>` to preview it, `--parallelism` to cap it, and the ignore flags only for plan and validate.

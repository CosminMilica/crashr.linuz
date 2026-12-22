---
title: "Many units"
order: 6
level: terragrunt
summary: "Run one command across a whole tree of units with run --all: the dependency graph, ordering, parallelism, mock outputs and what a destroy does."
topics: ["run --all", "dependency", "mock_outputs", "DAG"]
takeaways:
  - "`terragrunt run --all plan` runs the command in every unit below you, in parallel where units are independent."
  - "A `dependency` block both passes another unit outputs into `inputs` and fixes the order."
  - "Apply runs dependencies first; destroy reverses the order; a dependency loop is an error."
  - "`mock_outputs` let a plan work early; limit them with `mock_outputs_allowed_terraform_commands`."
  - "In pipelines add `--non-interactive` so `run --all apply` assumes yes."
---

## One command, many units

Inside a unit, `terragrunt plan` is a thin layer over `tofu plan`. The new thing is the same command applied to a whole tree. From a directory that has units below it:

```
terragrunt run --all plan
```

Terragrunt discovers every unit under the current directory, builds a **run queue**, and runs `plan` in each unit. Units that do not depend on each other run in parallel; output lines are prefixed with the unit name so you can tell them apart. Before it starts, it prints the queue as a tree:

```
INFO   The following units will be run, starting with dependencies and then their dependents:
.
├── dev/header
│   ╰── dev/page
╰── prod/header
    ╰── prod/page
```

For commands that change things, Terragrunt asks to confirm, as `apply` does for one unit. In a pipeline, pass `--non-interactive` so it assumes yes:

```
terragrunt run --all --non-interactive apply
```

The same shape works for any OpenTofu command: `terragrunt run --all validate`, `terragrunt run --all output`. The flag `--all` is what changes the scope from "this unit" to "this unit and everything below it".

## Dependencies

In the tree above, `page` needs a value that `header` produces. Declare that in the unit:

```hcl
dependency "header" {
  config_path = "../header"

  mock_outputs = {
    text = "mock header"
  }
  mock_outputs_allowed_terraform_commands = ["plan"]
}

inputs = {
  dir  = get_terragrunt_dir()
  text = "${dependency.header.outputs.text} + page"
}
```

This one block does two jobs:

1. **Wiring.** `dependency.header.outputs.text` is the output named `text` of the unit at `../header`. Terragrunt reads it and feeds it into this unit's inputs. No remote-state data source is needed in the module.
2. **Ordering.** Terragrunt now knows `header` must be applied before `page`. The units form a **directed acyclic graph** (DAG): arrows from a unit to what it needs, with no loops. A loop (A needs B, B needs A) is an error, because no order would exist.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 250" role="img" aria-label="Apply order. Two independent lanes, dev and prod. In each lane the header unit runs first, then the page unit. The dev and prod lanes run in parallel. For destroy the order is reversed: page first, then header.">
    <defs><marker id="mu-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="62">dev</text>
    <text class="edge-label" x="60" y="152">prod</text>
    <g class="node node--proc"><rect x="130" y="40" width="190" height="40" rx="8" /><text x="225" y="60">dev/header</text></g>
    <g class="node node--ok"><rect x="450" y="40" width="190" height="40" rx="8" /><text x="545" y="60">dev/page</text></g>
    <g class="node node--proc"><rect x="130" y="130" width="190" height="40" rx="8" /><text x="225" y="150">prod/header</text></g>
    <g class="node node--ok"><rect x="450" y="130" width="190" height="40" rx="8" /><text x="545" y="150">prod/page</text></g>
    <path class="edge" d="M321 60H449" marker-end="url(#mu-head)" />
    <path class="edge" d="M321 150H449" marker-end="url(#mu-head)" />
    <text class="edge-label" x="385" y="50">apply first</text>
    <text class="edge-label" x="385" y="140">apply first</text>
    <text class="edge-label" x="372" y="215">lanes run in parallel; destroy walks each lane backwards</text>
  </svg>
  <figcaption>A dependent unit waits for what it depends on; unrelated units run side by side</figcaption>
</figure>

In the destroy direction the order is reversed, since removing a unit that others still use would break them. Confirmation prompt of `run --all destroy`:

```
INFO   The following units will be run, starting with dependents and then their dependencies:
.
├── dev/page
│   ╰── dev/header
╰── prod/page
    ╰── prod/header
```

## Outputs that do not exist yet

By default Terragrunt asks the dependency for its outputs when it needs them. If `header` has never been applied there are none, and a plan of `page` fails:

```
ERRO   Error: Unknown variable
ERRO     15:   text = "${dependency.header.outputs.text} + page"
ERRO   There is no variable named "dependency".
ERRO   resolving dependency "header" outputs: .../dev/header/terragrunt.hcl is a dependency of
       .../dev/page/terragrunt.hcl but detected no outputs. Either the target module has not been
       applied yet, or the module has no outputs.
```

That is why the block above has `mock_outputs`: stand-in values used only when real ones do not exist. A plan of an unapplied stack then works and shows `"mock header + page"`, with a warning that mocks were used. With `mock_outputs_allowed_terraform_commands = ["plan"]`, mocks are allowed only for `plan`, so an `apply` can never run on made-up values. Once `header` is applied, its real output is used even during plan.

> **Note:** Do not make a unit depend on another just to get a run order. A `dependency` block means "I use your outputs". Details, other ways to express order, filters and the run report are in the Dependencies & stacks section.

## What this buys you

| Task | Terralith | Units with Terragrunt |
|---|---|---|
| change one tag in dev | plan is the whole estate | `cd dev/page && terragrunt plan` |
| update the whole dev environment | one big apply | `cd dev && terragrunt run --all apply` |
| order of creation | in your head, or a script | derived from `dependency` blocks |
| tear down an environment | one destroy of everything | `run --all destroy`, reverse order |

> **Key idea:** `terragrunt run --all <command>` runs the command in every unit below the current directory. `dependency` blocks give Terragrunt both the data to pass and the order: dependencies first on apply, last on destroy, and mock outputs let a plan work before they exist.

---
title: "dependency"
order: 2
level: tg-stacks
summary: "Read another unit's outputs with a dependency block, order units with dependencies, and know how Terragrunt fetches outputs."
topics: ["dependency", "dependencies", "outputs", "skip_outputs"]
takeaways:
  - "Units have separate states, so `dependency` reads another unit's outputs through `config_path` and passes them into `inputs`."
  - "`dependency.NAME.outputs.X` needs the other unit to be applied already, or it has no outputs."
  - "`dependencies { paths = [...] }` only orders the run and reads nothing; add an edge only when it is real."
  - "`enabled = false` ignores a dependency; `skip_outputs = true` keeps the wait but does not read outputs."
  - "If a dependency fails, units that depend on it are never started."
---

## Outputs as inputs

Units have separate states, so one unit cannot reference a resource of another. What it can do is read the other unit's **outputs**. That is the job of the `dependency` block. In our estate, `db` needs the VPC id that `network` outputs:

```hcl
# live/db/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

terraform {
  source = "../../modules/db"
}

dependency "network" {
  config_path = "../network"
}

inputs = {
  vpc_id = dependency.network.outputs.vpc_id
}
```

| Piece | Meaning |
|---|---|
| `dependency "network"` | the label is the name you use in expressions |
| `config_path` | the directory of the other unit, relative to this unit's directory |
| `dependency.network.outputs` | an object holding every output the other unit has in its state |
| `outputs.vpc_id` | one output, here the one called `vpc_id` in the `network` module |

Terragrunt resolves the value just before it calls `tofu`, then passes it as an input variable (`TF_VAR_vpc_id`). The module `db` knows nothing about Terragrunt: it just has a `vpc_id` variable.

Each `dependency` block needs its own label and its own `config_path`. A unit may have as many blocks as it has dependencies:

```hcl
# live/app/terragrunt.hcl (after the include and terraform blocks)
dependency "network" {
  config_path = "../network"
}

dependency "db" {
  config_path = "../db"
}

inputs = {
  vpc_id      = dependency.network.outputs.vpc_id
  db_endpoint = dependency.db.outputs.endpoint
}
```

After `terragrunt run --all apply`, the app unit holds both values:

```
$ cd live/app && terragrunt output
summary = "vpc-discrete-dinosaur -> db.vpc-discrete-dinosaur:5917"
```

## Where the outputs come from

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 190" role="img" aria-label="The app unit reads the outputs of the db and network units. Terragrunt does not parse the code of those units for the values: it reads their stored outputs, then passes both values to the app module as input variables.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="20" y="20" width="190" height="44" rx="8" /><text x="115" y="42">network state</text></g>
    <g class="node node--muted"><rect x="20" y="116" width="190" height="44" rx="8" /><text x="115" y="138">db state</text></g>
    <g class="node node--call"><rect x="290" y="68" width="190" height="44" rx="8" /><text x="385" y="90">terragrunt</text></g>
    <g class="node node--ok"><rect x="550" y="68" width="170" height="44" rx="8" /><text x="635" y="90">app module</text></g>
    <path class="edge" d="M211 42H250V84H289" marker-end="url(#dep-head)" />
    <path class="edge" d="M211 138H250V96H289" marker-end="url(#dep-head)" />
    <path class="edge" d="M481 90H549" marker-end="url(#dep-head)" />
    <text class="edge-label" x="110" y="12">outputs</text>
    <text class="edge-label" x="515" y="62">inputs</text>
  </svg>
  <figcaption>Dependency values travel through the other unit's stored outputs, never through its code</figcaption>
</figure>

To get the outputs of a dependency, Terragrunt needs that unit's backend. It first tries a shortcut: it parses only the dependency's `remote_state` block (and what that block reads from `locals` and `include`), and reads the outputs straight from the backend. This is fast and avoids parsing the dependency's own dependencies.

The shortcut does not apply when the `remote_state` block itself reads outputs of another dependency. Then Terragrunt parses the whole configuration of the dependency, one level at a time down the chain. If a dependency needs hooks or `extra_arguments` to reach its state, switch the shortcut off for it with `disable_dependency_optimization = true` inside its `remote_state` block.

> **Note:** A dependency whose outputs you read must already have been applied, otherwise it has no outputs. The next lesson, on mock outputs, covers that case.

## Order without outputs

Sometimes a unit only needs to run after another one and reads nothing from it. Use the `dependencies` block, which takes a list of paths:

```hcl
# live/cache/terragrunt.hcl
dependencies {
  paths = ["../network", "../db"]
}
```

Now `cache` waits for `network` and `db`, even though it reads no value. The graph shows both kinds of edge the same way:

```
$ terragrunt dag graph
	"cache" -> "db";
	"cache" -> "network";
```

| Block | Reads outputs | Orders the run | Use it for |
|---|---|---|---|
| `dependency` | yes | yes | passing values between units |
| `dependencies` | no | yes | a pure "after that one" |

One file can hold only one `dependencies` block, but its `paths` list may name many units. If a unit includes a file that also has a `dependencies` block, the unit depends on the paths of both.

> **Note:** Add an edge only when it is real. A `dependency` block means "I use your outputs"; a needless one slows the run, because the unit must now wait, and it can create a cycle that no order can satisfy.

## Two switches on a dependency

| Attribute | Effect |
|---|---|
| `enabled = false` | Terragrunt ignores the block: no waiting, and `dependency.<name>.outputs` does not exist. Pair it with a feature flag to make a dependency optional |
| `skip_outputs = true` | the unit still waits for the dependency, but its outputs are not read; the value is `mock_outputs` if you set them, otherwise missing |

`skip_outputs` suits a pipeline that only needs the order, or one that disables backend initialisation and so cannot read state.

## If a dependency fails

Terragrunt does not start a unit whose dependency failed. On a failure in `network`, neither `db` nor `app` is attempted, and the run summary counts them as early exits (see the lesson on reports).

> **Key idea:** A `dependency` block reads the stored outputs of another unit, feeds them into `inputs`, and puts that unit earlier in the queue. Use `dependencies` when you only need the order, and add an edge only when it is real.

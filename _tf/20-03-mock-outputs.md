---
title: "Mock outputs"
order: 3
level: tg-stacks
summary: "Plan and validate units whose dependencies are not applied yet: mock_outputs, which commands may use them, and how they merge with real outputs."
topics: ["mock_outputs", "allowed commands", "merge strategy", "skip_outputs"]
takeaways:
  - "A never-applied dependency has no outputs, so a plan of its dependents fails before OpenTofu starts."
  - "`mock_outputs` give stand-in values, so plans and validates of a brand-new estate work."
  - "Always set `mock_outputs_allowed_terraform_commands = [\"validate\", \"plan\"]`; unset, every command may apply mock values."
  - "A plan saved from mocks contains mock values, so plan again once the dependencies are applied."
  - "`mock_outputs_merge_strategy_with_state` fills outputs a dependency gained after its last apply: `shallow` or `deep_map_only`."
---

## The first-plan problem

A dependency that has never been applied has no outputs. A `plan` of the unit that depends on it then fails before OpenTofu even starts, because Terragrunt cannot compute `inputs`:

```
$ terragrunt run --all plan
ERROR  [db] Error: Unknown variable
ERROR  [db]   14:   vpc_id = dependency.network.outputs.vpc_id
ERROR  [db] There is no variable named "dependency".
ERROR  Run failed: 3 errors occurred:
* resolving dependency "network" outputs: .../live/network/terragrunt.hcl is a dependency
  of .../live/db/terragrunt.hcl but detected no outputs. Either the target module has not
  been applied yet, or the module has no outputs.
* Unit '.../live/app' did not run due to a failure in '.../live/db'
```

This is the situation in a new environment, in a pull request that adds a unit, and in CI jobs that validate a whole estate. The cure is to give the dependency **stand-in outputs**.

## mock_outputs

```hcl
# live/db/terragrunt.hcl
dependency "network" {
  config_path = "../network"

  mock_outputs = {
    vpc_id = "vpc-mock"
  }

  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
}

inputs = {
  vpc_id = dependency.network.outputs.vpc_id
}
```

`mock_outputs` is a map that Terragrunt uses as `dependency.network.outputs` when the dependency has no outputs. Now the plan of a never-applied estate works, and shows the stand-in values where the real ones will appear:

```
$ terragrunt run --all plan
STDOUT [app] tofu:       + input  = "vpc-mock -> db-mock:0"
STDOUT [app] tofu: Plan: 1 to add, 0 to change, 0 to destroy.
Run Summary  4 units
   Succeeded    4
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 220" role="img" aria-label="Decision flow when a unit reads dependency outputs. If the dependency has real outputs, use them. If it has none, check whether the current command is in the allowed list. If it is, use the mock outputs. If it is not, or there are no mocks, stop with an error.">
    <defs><marker id="mo-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="85" width="170" height="50" rx="8" /><text x="95" y="105">read outputs</text><text x="95" y="123">of dependency</text></g>
    <g class="node node--ok"><rect x="290" y="10" width="170" height="44" rx="8" /><text x="375" y="32">use real values</text></g>
    <g class="node node--call"><rect x="290" y="88" width="170" height="44" rx="8" /><text x="375" y="110">command allowed?</text></g>
    <g class="node node--ok"><rect x="560" y="88" width="170" height="44" rx="8" /><text x="645" y="110">use the mocks</text></g>
    <g class="node node--muted"><rect x="290" y="166" width="170" height="44" rx="8" /><text x="375" y="188">stop with error</text></g>
    <path class="edge" d="M181 100L289 38" marker-end="url(#mo-head)" />
    <path class="edge" d="M181 120L289 110" marker-end="url(#mo-head)" />
    <path class="edge" d="M461 110H559" marker-end="url(#mo-head)" />
    <path class="edge" d="M375 133V165" marker-end="url(#mo-head)" />
    <text class="edge-label" x="205" y="56">outputs exist</text>
    <text class="edge-label" x="238" y="136">none yet</text>
    <text class="edge-label" x="510" y="104">yes</text>
    <text class="edge-label" x="392" y="152">no</text>
  </svg>
  <figcaption>Mocks are a fallback for missing outputs, and only for the commands you allow</figcaption>
</figure>

## Limit which commands may use them

A mock value must never reach a real change. `mock_outputs_allowed_terraform_commands` lists the commands that may use mocks; with the list above, an `apply` of `app` alone, before its dependencies exist, still fails instead of creating something from `"vpc-mock"`:

```
$ cd live/app && terragrunt apply
...
Unknown variable; There is no variable named "dependency".
```

When the attribute is unset, every command may use mocks, which is almost never what you want. Set it to `["validate", "plan"]` and keep it that way.

> **Note:** In a full `run --all apply` the dependencies are applied first, so by the time `app` runs the real outputs exist and the mocks are not used at all. Mocks matter for commands that do not create the dependency: plan and validate.

If you save plans with `run --all --out-dir`, a plan made from mocks contains the mock values. Do not apply such a plan blindly: plan again once the dependencies are applied.

## Partly applied dependencies

A common case: the dependency was applied last month, then gained a new output. The real outputs exist but lack the new key, so reading it fails even though a mock for it exists. `mock_outputs_merge_strategy_with_state` decides how mocks fill the gap:

| Strategy | Behaviour |
|---|---|
| `no_merge` (default) | use the real outputs as they are; mocks only when there are none |
| `shallow` | add top-level keys that only the mocks have |
| `deep_map_only` | like `shallow`, and also fill missing keys inside map outputs |

```hcl
dependency "network" {
  config_path = "../network"

  mock_outputs = {
    vpc_id     = "vpc-mock"
    new_output = "mock"
  }

  mock_outputs_allowed_terraform_commands = ["validate", "plan"]
  mock_outputs_merge_strategy_with_state  = "shallow"
}
```

Lists are never merged. An older boolean, `mock_outputs_merge_with_state`, still works but is deprecated: `true` equals `shallow`.

## Skipping the read

With `skip_outputs = true` Terragrunt does not look at the dependency's state at all. If `mock_outputs` is set, the unit gets those values; if not, the outputs do not exist. This is for a unit that is checked in an environment with no access to state, such as a pipeline that disabled backend initialisation. The ordering stays: the unit still waits for its dependency in a queue.

> **Key idea:** Mocks let a unit plan before its dependencies exist. Always restrict them to `validate` and `plan`, so a mock value can never be applied, and use a merge strategy when a dependency gains outputs that are not in its state yet.

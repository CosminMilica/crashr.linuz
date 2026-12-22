---
title: "Inputs & locals"
order: 3
level: units
summary: "How a unit passes values to its module as TF_VAR variables, which source wins on conflict, how locals name values, and the order Terragrunt evaluates a file in."
topics: ["inputs", "TF_VAR", "locals", "parsing order"]
takeaways:
  - "`inputs` become JSON-encoded `TF_VAR_` environment variables, so give every module variable a `type`."
  - "Inputs rank lowest: `-var`, `*.tfvars` files and your own `TF_VAR_` all override them."
  - "`locals` name a value once for one file; a unit and its includes cannot see each other's locals."
  - "A file is evaluated in a fixed order, so locals cannot read `dependency` outputs; read those in `inputs`."
  - "`get_env(\"X\")` without a default fails when unset, which suits values that must come from CI."
---

## inputs

`inputs` is a map. Each key sets the module variable of the same name:

```hcl
# live/dev/greeting/terragrunt.hcl
terraform {
  source = "../../../modules//greeting"
}

inputs = {
  name     = "dev"
  replicas = 2
  tags     = { team = "platform" }
  zones    = ["a", "b"]
  from_env = get_env("BUILD_ID", "local")
}
```

Terragrunt does not write a `.tfvars` file. It sets one environment variable per key, with the value encoded as JSON, and then calls tofu. The run above is roughly:

```
TF_VAR_name='"dev"' TF_VAR_replicas=2 TF_VAR_tags='{"team":"platform"}' \
TF_VAR_zones='["a","b"]' tofu apply
```

> **Note:** Environment variables are strings, so Terraform uses the variable's `type` to parse the value. A variable without a type receives a list or map as a JSON string. Give every module variable a type.

Other details:

- An input set to `null` reaches the module as `null`, which overrides the variable's default.
- A literal `${...}` in a value arrives unchanged; it is not interpolated a second time.
- A very large `inputs` map can exceed the operating system's limit on the size of the environment. A `variables` block can write inputs to an auto-loaded variables file instead.

### Which value wins

The same variable can be set in several places. Terraform picks the first of these that sets it, and inputs are the weakest:

| Rank | Source |
|---|---|
| 1 | `-var` and `-var-file` on the command line (the last one wins) |
| 2 | `*.auto.tfvars` and `*.auto.tfvars.json` files (last filename in lexical order) |
| 3 | `terraform.tfvars.json` |
| 4 | `terraform.tfvars` |
| 5 | a `TF_VAR_` variable you exported yourself |
| 6 | Terragrunt `inputs` |

That ordering is useful: a `-var-file` from `extra_arguments` overrides an input, which is how a per-environment tfvars file adjusts a default.

## locals

`locals` names a value once so the rest of the file can read it as `local.<name>`:

```hcl
# live/dev/greeting/terragrunt.hcl
locals {
  env    = "dev"
  prefix = "acme-${local.env}"
  sizes = {
    dev  = 1
    prod = 3
  }
}

terraform {
  source = "../../../modules//greeting"
}

inputs = {
  name     = local.prefix
  replicas = local.sizes[local.env]
}
```

A file has one `locals` block. A local may read other locals, `include`, `feature` flags and `values`. It cannot read `dependency` outputs: read those in `inputs`.

Locals belong to the file that declares them. A unit and the files it includes cannot see each other's locals; the Includes module shows `expose` and `read_terragrunt_config`, the two ways around that. Locals can hold any type, and can call `run_cmd` or `read_terragrunt_config` (see Functions).

## The order Terragrunt reads a file

Blocks are evaluated in a fixed order, and a block can only use what came before it:

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="The evaluation order of a unit. First the include block, then locals, then the iam_role attributes, then the dependencies block, then dependency blocks, then everything else such as inputs, and last the merge with the included file. An arrow shows that locals cannot read dependency outputs, because those come later.">
    <defs><marker id="order-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="130" height="50" rx="8" /><text x="66" y="45">include</text></g>
    <g class="node node--proc"><rect x="161" y="20" width="130" height="50" rx="8" /><text x="226" y="45">locals</text></g>
    <g class="node node--muted"><rect x="321" y="20" width="130" height="50" rx="8" /><text x="386" y="45">iam_role</text></g>
    <g class="node node--call"><rect x="481" y="20" width="130" height="50" rx="8" /><text x="546" y="45">dependency</text></g>
    <g class="node node--ok"><rect x="611" y="140" width="130" height="50" rx="8" /><text x="676" y="165">the rest</text></g>
    <g class="node node--ok"><rect x="391" y="140" width="190" height="50" rx="8" /><text x="486" y="165">merge with include</text></g>
    <path class="edge" d="M131 45H161" marker-end="url(#order-head)" />
    <path class="edge" d="M291 45H321" marker-end="url(#order-head)" />
    <path class="edge" d="M451 45H481" marker-end="url(#order-head)" />
    <path class="edge" d="M611 55L676 140" marker-end="url(#order-head)" />
    <path class="edge" d="M611 165H581" marker-end="url(#order-head)" />
    <text class="edge-label" x="400" y="110">dependency outputs exist only from here on</text>
  </svg>
  <figcaption>Locals are read before dependencies, so a local can feed a dependency block but never read its outputs</figcaption>
</figure>

In full: `include`, `locals`, the `iam_*` attributes, `dependencies`, `dependency` blocks (this is where `terragrunt output` runs on them), then everything else (`inputs`, `terraform`, `generate`...), and finally the merge with the included files.

With `run --all`, Terragrunt first makes a lighter pass over every unit (includes, locals, dependency blocks without fetching outputs, the `terraform` block, `dependencies`) to build the graph. Only then does it run the units and evaluate each in the full order. That is why a fresh `run --all apply` does not try to read outputs of a unit that has not been applied yet; the Dependencies & stacks section builds on it.

## Environment values

`get_env("NAME", "default")` reads an environment variable. Without the default, an unset variable is an error, which is the right behavior for a value that must come from CI:

```hcl
inputs = {
  # no default: the run fails when IMAGE_TAG is unset
  image_tag = get_env("IMAGE_TAG")
  region    = get_env("AWS_REGION", "eu-west-1")
}
```

Keep secrets out of `inputs` in committed files: read them from the environment or a secrets tool, and mark the module variable `sensitive`. Finding secrets that slipped into a repository is covered in [SAST & secrets]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}).

> **Key idea:** `inputs` become `TF_VAR_` variables and rank lowest, `locals` name values for one file, and a file is evaluated in a fixed order so that locals never see dependency outputs.

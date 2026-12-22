---
title: "The unit"
order: 1
level: units
summary: "What a Terragrunt unit is: one terragrunt.hcl that names a module and its inputs, and what Terragrunt does between your command and the tofu call."
topics: ["unit", "terragrunt.hcl", "source", "inputs"]
takeaways:
  - "A unit is a directory with a `terragrunt.hcl` holding a module `source` and `inputs`; the live repository needs no `.tf` files."
  - "A run fetches the source into `.terragrunt-cache`, copies your unit files on top, sets `TF_VAR_` inputs and runs tofu there."
  - "With no backend configured, local state lands inside `.terragrunt-cache`, so deleting the cache would delete the state."
  - "Only `terragrunt.hcl` and `terragrunt.stack.hcl` are special names; never start `root.hcl` or `env.hcl` with `terragrunt`."
---

## One directory, one deployment

A **unit** is a directory with a `terragrunt.hcl` file in it. That file is the whole interface: it says which Terraform module to run and which values to feed it. The unit is the smallest thing Terragrunt deploys, with its own state and its own plan and apply. What a unit is, and how it differs from a stack, was introduced in the Why Terragrunt section; this section is about writing the file.

The idea is to split two kinds of code:

| Repository | Holds | Changes when |
|---|---|---|
| `modules` | ordinary `.tf` code with variables for everything that differs between environments | the design of the infrastructure changes |
| `live` | one `terragrunt.hcl` per unit: a `source` and the values for that environment | you deploy, resize or promote something |

A live repository then contains no `.tf` files at all:

```
live/
  dev/
    app/terragrunt.hcl
    db/terragrunt.hcl
  prod/
    app/terragrunt.hcl
    db/terragrunt.hcl
```

Environments stay alike because they run the same module. They differ only in the few lines of each `terragrunt.hcl`.

## A first unit

A small module, and a unit that runs it:

```
t1/
  modules/greeting/main.tf          # variables name, replicas, tags
  live/dev/greeting/terragrunt.hcl
```

```hcl
# live/dev/greeting/terragrunt.hcl
terraform {
  source = "../../../modules//greeting"
}

inputs = {
  name     = "dev"
  replicas = 2
  tags     = { team = "platform" }
}
```

Two things are needed: the `terraform` block with a `source`, and `inputs`. Run it from the unit's directory:

```
$ cd live/dev/greeting
$ terragrunt apply -auto-approve
INFO  Downloading Terraform configurations from ../../../modules into ./.terragrunt-cache/URuzj.../jFLXS...
Initializing provider plugins...
- Installing hashicorp/random v3.9.1...
...
random_pet.this: Creation complete after 0s [id=dev-coherent-oyster]
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

Outputs:

pet = "dev-coherent-oyster"
replicas = 2
tags = tomap({
  "team" = "platform"
})
```

`terragrunt apply` is a shortcut for `terragrunt run -- apply`: everything after the command name goes to `tofu` (or `terraform`) as it is. Which binary Terragrunt calls can be set with the `terraform_binary` attribute, the `--tf-path` flag or the `TG_TF_PATH` variable.

## What happens when you run it

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Five steps of a Terragrunt run. First, read terragrunt.hcl. Second, download the source into the .terragrunt-cache directory. Third, copy the unit's own files on top and write generated files. Fourth, set the inputs as TF_VAR environment variables. Fifth, run tofu in the cache directory. Hooks run around the last step.">
    <defs><marker id="unit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="200" height="50" rx="8" /><text x="101" y="45">1 read the unit</text></g>
    <g class="node node--proc"><rect x="271" y="20" width="200" height="50" rx="8" /><text x="371" y="45">2 fetch the source</text></g>
    <g class="node node--proc"><rect x="541" y="20" width="200" height="50" rx="8" /><text x="641" y="45">3 copy + generate</text></g>
    <g class="node node--call"><rect x="541" y="140" width="200" height="50" rx="8" /><text x="641" y="165">4 set TF_VAR_*</text></g>
    <g class="node node--ok"><rect x="271" y="140" width="200" height="50" rx="8" /><text x="371" y="165">5 run tofu there</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="200" height="50" rx="8" /><text x="101" y="165">hooks around it</text></g>
    <path class="edge" d="M201 45H271" marker-end="url(#unit-head)" />
    <path class="edge" d="M471 45H541" marker-end="url(#unit-head)" />
    <path class="edge" d="M641 70V140" marker-end="url(#unit-head)" />
    <path class="edge" d="M541 165H471" marker-end="url(#unit-head)" />
    <path class="edge" d="M271 165H201" marker-end="url(#unit-head)" />
    <text class="edge-label" x="236" y="36">cache</text>
    <text class="edge-label" x="506" y="36">files</text>
  </svg>
  <figcaption>The module is never edited in place: it is fetched into a scratch directory and run there</figcaption>
</figure>

1. **Read** `terragrunt.hcl`, with its includes and locals (next modules).
2. **Fetch** the `source` into `.terragrunt-cache` inside the unit, unless it is already there.
3. **Copy** every file of the unit's directory on top of the fetched module, then write any `generate` files.
4. **Pass** `inputs` to the module as `TF_VAR_<name>` environment variables, JSON encoded.
5. **Run** the command in that cache directory, with `extra_arguments` and hooks around it.

The cache directory holds the fetched module, the `.terraform` directory and a few `.terragrunt-*` bookkeeping files:

```
live/dev/greeting/
  terragrunt.hcl
  .terraform.lock.hcl
  .terragrunt-cache/
    URuzjBWohVOSr62ltIxjxYP3asI/
      jFLXSxYyWno8AKCWffc1Y2943Dc/
        greeting/
          main.tf
          terragrunt.hcl
          .terraform/
          terraform.tfstate
```

> **Note:** In this first run no backend is configured, so the local state file landed inside `.terragrunt-cache`. That directory is scratch space: deleting it would delete the state. Real units configure a remote backend, which the State & authentication section covers.

## Which file is the unit

Terragrunt takes the first of these as the configuration of the unit in the working directory:

| Order | Source |
|---|---|
| 1 | the file named by `--config` |
| 2 | the file named by the `TG_CONFIG` environment variable |
| 3 | `terragrunt.hcl` |
| 4 | `terragrunt.hcl.json`, the same configuration in JSON form |

Only two file names are special: `terragrunt.hcl` for a unit and `terragrunt.stack.hcl` for a stack. Any other `.hcl` file in the tree, such as `root.hcl` or `env.hcl`, is treated as a partial configuration that units include or read. That is why shared files must not start with `terragrunt`.

To format all of them at once, and to check formatting in CI:

```
$ terragrunt hcl fmt            # rewrite every .hcl file below here
$ terragrunt hcl fmt --check    # exit 1 if any file needs formatting
```

## The attributes and blocks of a unit

The rest of this section goes through them in the order you meet them:

| Setting | Kind | Purpose | Module |
|---|---|---|---|
| `terraform { source }` | block | which module to run | Sources & cache |
| `inputs` | attribute | values for the module's variables | Inputs & locals |
| `locals` | block | names for values reused in the file | Inputs & locals |
| `include` | block | merge a shared file into this one | Includes |
| `generate` | block | write a file such as `provider.tf` before the run | Generate |
| `extra_arguments`, hooks | blocks in `terraform` | extra flags and commands around tofu | Args & hooks |
| `feature`, `errors`, `exclude` | blocks | change behavior at run time | Runtime control |

`remote_state`, `dependency` and `stack` have their own sections.

> **Key idea:** A unit is a directory with a `terragrunt.hcl` that names a module and its inputs; Terragrunt copies the module into `.terragrunt-cache` and runs tofu there, so your live repository holds only configuration.

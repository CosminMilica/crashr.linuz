---
title: "Includes"
order: 4
level: units
summary: "Share configuration between units with include blocks: root.hcl, per-component files, merge strategies, expose and read_terragrunt_config."
topics: ["include", "root.hcl", "expose", "merge_strategy"]
takeaways:
  - "Name the shared file `root.hcl`, not `terragrunt.hcl`, and include it with a labelled block using `find_in_parent_folders`."
  - "Includes nest only one level, and `locals` never merge; use `expose = true` to read an included file's locals."
  - "`merge_strategy`: `shallow` replaces whole values, `deep` merges maps and appends lists, `no_merge` only reads."
  - "Put environment facts in small `env.hcl` files and read them with `read_terragrunt_config`."
  - "`terragrunt render` shows the resolved result; a change to a shared file changes every unit that includes it."
---

## Why include

Without help, every unit repeats the same blocks: the provider, the backend, the module version, the tags. An `include` block pulls another HCL file into the unit as if its content were written there. The shared part lives once and the unit keeps only what is specific to it.

```
live/
  root.hcl                  # shared by every unit
  _env/
    app.hcl                 # shared by every "app" unit
  dev/
    env.hcl                 # locals { env = "dev" }
    app/terragrunt.hcl
  prod/
    env.hcl
    app/terragrunt.hcl
```

The leading underscore on `_env` is only a convention: it sorts first and marks a folder that holds no deployable unit.

## The root file

Name the shared file `root.hcl`, not `terragrunt.hcl`. An older convention used a root `terragrunt.hcl`, which makes it hard to tell shared configuration from a unit and confuses `run --all`. Any name is allowed, but avoid names that start with `terragrunt`, as `terragrunt.hcl` and `terragrunt.stack.hcl` are the only special names. A strict control, `root-terragrunt-hcl`, turns the old pattern into an error.

```hcl
# live/root.hcl
locals {
  env_cfg = read_terragrunt_config(find_in_parent_folders("env.hcl"))
  env     = local.env_cfg.locals.env
}

inputs = {
  env  = local.env
  tags = { managed_by = "terragrunt" }
}
```

A unit includes it with the label `root` and a path that `find_in_parent_folders` finds by walking up from the unit:

```hcl
# live/dev/app/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}
```

A real `root.hcl` usually also holds `remote_state` and a `generate` for the provider, the topics of the next modules and of the State & authentication section.

Three facts about `include`:

- The label (`"root"`) names the block. A block without a label, `include { ... }`, is the deprecated bare include: always name it.
- A relative `path` resolves from the file that contains the block, so use `${get_terragrunt_dir()}` or `find_in_parent_folders` to stay independent of where you run.
- An included file cannot contain `include` blocks itself. Only one level of nesting exists.

## Several includes

A second file can hold what only some units share. Here the `app` units share the module version and a default size:

```hcl
# live/_env/app.hcl
locals {
  source_base = "${get_terragrunt_dir()}/../../../modules//app"
}

inputs = {
  name     = "web"
  replicas = 1
}
```

A unit includes both files. `expose = true` makes the included file readable as `include.<label>`, here to build the `source`:

```hcl
# live/prod/app/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

include "app" {
  path   = "${get_terragrunt_dir()}/../../_env/app.hcl"
  expose = true
}

terraform {
  source = include.app.locals.source_base
}

inputs = {
  replicas = 3
  zones    = ["a", "b"]
}
```

`terragrunt render` prints the configuration after includes, locals and functions are resolved, which is the quickest way to see what a unit really is:

```
$ terragrunt render
terraform {
  source = "/work/t2/live/prod/app/../../../modules//app"
}
inputs = {
  env      = "prod"
  name     = "web"
  replicas = 3
  tags = {
    managed_by = "terragrunt"
  }
  zones = ["a", "b"]
}
```

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 244" role="img" aria-label="Three files are merged into one unit configuration. root.hcl contributes env and tags inputs. _env/app.hcl contributes name and replicas inputs and a source_base local. The unit prod/app/terragrunt.hcl contributes replicas 3 and zones, and wins where it sets the same key. The result is the merged unit with env, name, replicas 3, tags and zones.">
    <defs><marker id="incl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="10" width="300" height="50" rx="8" /><text x="151" y="35">root.hcl: env, tags</text></g>
    <g class="node node--muted"><rect x="1" y="95" width="300" height="50" rx="8" /><text x="151" y="120">app.hcl: name, replicas</text></g>
    <g class="node node--proc"><rect x="1" y="180" width="300" height="50" rx="8" /><text x="151" y="205">unit: replicas, zones</text></g>
    <g class="node node--ok"><rect x="481" y="85" width="260" height="70" rx="8" /><text x="611" y="108">merged unit</text><text x="611" y="130">replicas = 3</text></g>
    <path class="edge" d="M301 35L481 100" marker-end="url(#incl-head)" />
    <path class="edge" d="M301 120H481" marker-end="url(#incl-head)" />
    <path class="edge" d="M301 205L481 140" marker-end="url(#incl-head)" />
    <text class="edge-label" x="400" y="52">1 first</text>
    <text class="edge-label" x="391" y="112">2 then</text>
    <text class="edge-label" x="400" y="198">3 wins</text>
  </svg>
  <figcaption>When two files set the same key, the later include wins and the unit's own value wins over both</figcaption>
</figure>

## Merge strategies

`merge_strategy` on the `include` decides how the included file combines with the unit:

| Strategy | Behavior |
|---|---|
| `shallow` (default) | top-level attributes and blocks combine; if both set one, the unit's value replaces the included one as a whole |
| `deep` | also merges maps key by key and appends lists; blocks with the same label merge |
| `no_merge` | nothing is merged; with `expose = true` the file is only read |

With `root.hcl` setting `tags = { team = "platform" }` and `zones = ["us-east-1a"]`, and the unit setting `tags = { app = "web" }` and `zones = ["us-east-1b"]`, `terragrunt render` gives:

| Input | `shallow` | `deep` |
|---|---|---|
| `tags` | `{ app = "web" }` | `{ app = "web", team = "platform" }` |
| `zones` | `["us-east-1b"]` | `["us-east-1a", "us-east-1b"]` |
| `region` (only in root) | `"us-east-1"` | `"us-east-1"` |

Some rules to keep in mind:

- `locals` never merge. Neither side can read the other's locals; use `expose = true` and `include.<label>.locals`.
- The unit's `remote_state` block, and a `generate` block with the same name, replace the included one even with `deep`.
- `dependency` blocks of both files are visible in both.

## Values that depend on the unit: read_terragrunt_config

A static include cannot know which environment it is in. Instead of repeating `env = "prod"` in every unit, give each environment folder a tiny `env.hcl` and let the shared file read the nearest one:

```hcl
# live/prod/env.hcl
locals {
  env = "prod"
}
```

`find_in_parent_folders` always searches from the unit that is running, even when it is called inside an included file. So the same `root.hcl` picks up `dev/env.hcl` for dev units and `prod/env.hcl` for prod units. `read_terragrunt_config` parses a file and returns an object with its `locals`, `inputs` and other blocks, so `local.env_cfg.locals.env` works. Use it, rather than `include`, when you only want values from a file and not a merge. The file cannot see the reading unit's own locals.

## Pitfalls

> **Note:** When a unit's `dependency` blocks use `include.<label>...`, Terragrunt must read them before any unit runs, and only `include.<label>.locals` is available there. Putting a value a dependency needs in the included file's `locals` avoids a `null value` error in `run --all`.

> **Note:** A change to `_env/app.hcl` changes every unit that includes it, although none of their files changed. In CI, select those units with `terragrunt run --all plan --queue-include-units-reading _env/app.hcl`. To roll the change through environments one at a time, add `--working-dir qa`, `--working-dir stage`, then `--working-dir prod` (the path is then written relative to it, `../_env/app.hcl`). If you must abort half-way, keep a copy of the old shared file for the environments that have not moved yet.

> **Key idea:** `include` merges shared files into a unit, with the later include and then the unit winning; keep the root in `root.hcl`, put environment facts in small `env.hcl` files that `read_terragrunt_config` reads, and use `terragrunt render` to see the result.

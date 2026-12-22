---
title: "Partial configuration"
order: 3
level: backends
summary: "Leave backend arguments out of the code and supply them at init time with .tfbackend files or -backend-config, for one codebase with many states."
topics: ["partial configuration", "-backend-config", ".tfbackend", "environments"]
takeaways:
  - "Keep only the backend type in code (`backend \"s3\" {}`) and give the rest to `terraform init`."
  - "A `.tfbackend` file holds top-level attributes, one file per environment: `init -backend-config=envs/prod.s3.tfbackend`."
  - "`-backend-config` can repeat, and later values override earlier ones, so a key flag can follow a file."
  - "In automation a missing required argument makes init fail instead of prompting."
  - "Never pass secrets this way; the merged config lands in `.terraform/`, shell history and the process list."
---

## Why leave arguments out

A backend block takes only literal values, but real projects need different ones: another state key per environment, another bucket per account, a credential that must not be committed. **Partial configuration** solves this. The block keeps what never changes (at least the backend type) and the rest is given to `terraform init`.

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 230" role="img" aria-label="Three inputs are merged by terraform init. The backend block in the code gives the type and fixed values. A tfbackend file gives the location. Command line key value flags give the last overrides. The merged result is written to the dot terraform directory, and not to Git.">
    <defs><marker id="pc3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 34H350" marker-end="url(#pc3-head)" />
    <path class="edge" d="M230 114H350" marker-end="url(#pc3-head)" />
    <path class="edge" d="M230 194H350" marker-end="url(#pc3-head)" />
    <path class="edge" d="M550 114H590" marker-end="url(#pc3-head)" />
    <text class="edge-label" x="290" y="24">1st</text>
    <text class="edge-label" x="290" y="104">2nd</text>
    <text class="edge-label" x="290" y="184">3rd wins</text>
    <g class="node node--muted"><rect x="10" y="14" width="220" height="40" rx="8" /><text x="120" y="34">backend "s3" {}</text></g>
    <g class="node node--proc"><rect x="10" y="94" width="220" height="40" rx="8" /><text x="120" y="114">dev.s3.tfbackend</text></g>
    <g class="node node--proc"><rect x="10" y="174" width="220" height="40" rx="8" /><text x="120" y="194">-backend-config=k=v</text></g>
    <g class="node node--call"><rect x="350" y="14" width="200" height="200" rx="8" /><text x="450" y="114">terraform init</text></g>
    <g class="node node--ok"><rect x="590" y="94" width="130" height="40" rx="8" /><text x="655" y="114">.terraform/</text></g>
  </svg>
  <figcaption>Init merges the block, then each -backend-config in order, later ones winning; the result lives in .terraform, never in Git</figcaption>
</figure>

## A file per environment

The block in the code only names the type. An empty body is valid:

```hcl
terraform {
  backend "s3" {}
}
```

Each environment gets a small file with the same attribute names the block would have, written at the top level without any wrapping block:

```hcl
# envs/prod.s3.tfbackend
bucket       = "acme-tfstate-prod"
key          = "network/terraform.tfstate"
region       = "eu-west-1"
use_lockfile = true
```

```shellsession
$ terraform init -backend-config=envs/prod.s3.tfbackend
```

The suggested file name is `<name>.<backend>.tfbackend`. Terraform accepts any name, but this one makes editors apply the right highlighting. Commit these files if they hold only locations; keep them out of Git if they hold secrets.

## Merge order and key/value flags

You can repeat `-backend-config`, mixing files and single pairs:

```shellsession
$ terraform init \
    -backend-config=envs/prod.s3.tfbackend \
    -backend-config="key=network/blue.tfstate"
```

The block in the code is the base. Every `-backend-config` is then applied in the order given, and a later value overrides an earlier one. Here the `key` from the second flag wins.

The same flow with the `local` backend, which has one argument, `path`, looks like this:

```shellsession
$ cat dev.local.tfbackend
path = "../state/part.tfstate"
$ terraform init -backend-config=dev.local.tfbackend
Initializing the backend...

Successfully configured the backend "local"! Terraform will automatically
use this backend unless the backend configuration changes.
```

If a required argument is still missing after the merge and the run is interactive, Terraform asks for it. In automation, interactive input is turned off, so init fails instead. Optional arguments are never prompted for.

## What the flags are good for

| Use | How |
|---|---|
| Same code, one state per environment | one `.tfbackend` file per environment, chosen by the pipeline |
| The state bucket name is not in Git | the pipeline passes `-backend-config="bucket=$STATE_BUCKET"` |
| A secret, such as a storage key | do not: use the provider's environment variable instead |
| Reconnect after cloning | `terraform init -backend-config=...` once per checkout |

> **Note:** The merged configuration is written, in plain text, to `.terraform/`. Omitting a secret from Git does not remove it from the machine that runs Terraform, and a flag value is also visible in shell history and in the process list. That is why the previous lesson prefers environment variables for credentials.

When the choice of a state location depends on a variable, partial configuration is the built-in answer. Tools that generate the whole block from the directory layout go further; the Terragrunt part of this course shows one.

> **Key idea:** Put the backend type in the code and the changing parts in `.tfbackend` files or `-backend-config` flags. Later flags override earlier ones, and nothing sensitive should travel this way.

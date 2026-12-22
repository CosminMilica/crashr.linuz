---
title: "The terraform block"
order: 5
level: configuration
summary: "The block that configures Terraform itself: required_version, required_providers, backend or cloud, experiments. Why it takes only constants, and why a module may have several."
topics: ["terraform block", "required_version", "required_providers", "backend"]
takeaways:
  - "The `terraform` block configures the CLI, not infrastructure: `required_version`, `required_providers` and where state lives."
  - "`\">= 1.6, < 2.0\"` allows 1.6 up to 2.0; commas mean and, and `~> 1.6` stays in the 1.x series."
  - "Always write `source` in `required_providers`; the default `hashicorp/` plus local name is wrong for most third-party providers."
  - "Its values must be literals, so no variables or functions; OpenTofu 1.8 loosens this for `backend` only."
  - "Several `terraform` blocks merge, but a second `backend` fails with Duplicate backend configuration."
---

## Settings for the tool, not for the infrastructure

Every other top-level block describes infrastructure. The **`terraform` block** describes the tool that reads the configuration: which Terraform versions may run it, which providers it needs, and where state is stored. You write it once per module, usually in `terraform.tf`.

```hcl
terraform {
  required_version = ">= 1.6, < 2.0"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  backend "local" {
    path = "state/dev.tfstate"
  }
}
```

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 252" role="img" aria-label="The terraform block has five kinds of setting. required_version limits which Terraform CLI versions may run the module. required_providers says which provider plugins to install and from where. backend or cloud (only one of the two) says where state is stored. experiments opts in to unstable features. provider_meta passes module data to a provider and is rarely used.">
    <defs><marker id="tfblock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 125L251 25" marker-end="url(#tfblock-head)" />
    <path class="edge" d="M161 125L251 75" marker-end="url(#tfblock-head)" />
    <path class="edge" d="M161 125H251" marker-end="url(#tfblock-head)" />
    <path class="edge" d="M161 125L251 175" marker-end="url(#tfblock-head)" />
    <path class="edge" d="M161 125L251 225" marker-end="url(#tfblock-head)" />
    <g class="node node--proc"><rect x="1" y="95" width="160" height="60" rx="8" /><text x="81" y="125">terraform</text></g>
    <g class="node node--ok"><rect x="251" y="5" width="240" height="40" rx="8" /><text x="371" y="25">required_version</text></g>
    <g class="node node--ok"><rect x="251" y="55" width="240" height="40" rx="8" /><text x="371" y="75">required_providers</text></g>
    <g class="node node--call"><rect x="251" y="105" width="240" height="40" rx="8" /><text x="371" y="125">backend / cloud</text></g>
    <g class="node node--muted"><rect x="251" y="155" width="240" height="40" rx="8" /><text x="371" y="175">experiments</text></g>
    <g class="node node--muted"><rect x="251" y="205" width="240" height="40" rx="8" /><text x="371" y="225">provider_meta</text></g>
    <text class="edge-label" x="501" y="30" style="text-anchor: start">which CLI may run this</text>
    <text class="edge-label" x="501" y="80" style="text-anchor: start">which plugins, from where</text>
    <text class="edge-label" x="501" y="130" style="text-anchor: start">where state lives</text>
    <text class="edge-label" x="501" y="180" style="text-anchor: start">unstable features</text>
    <text class="edge-label" x="501" y="230" style="text-anchor: start">module data for a provider</text>
  </svg>
  <figcaption>Five settings, two of which almost every module sets</figcaption>
</figure>

## required_version

`required_version` is a **version constraint** on the Terraform CLI. If the CLI in use does not satisfy it, Terraform stops with an error before doing anything. That protects a team from a colleague with an older binary, or from a configuration that depends on a feature added in a later release. Module authors add their own constraint, and the CLI must satisfy all of them at once.

| Constraint | Allows |
|---|---|
| `">= 1.6"` | 1.6 and later, including the next major version |
| `">= 1.6, < 2.0"` | 1.6 up to, not including, 2.0 |
| `"~> 1.6"` | 1.6 and later in the 1.x series |
| `"= 1.17.3"` | exactly one version |

Commas mean "and". The full operator list is in the Providers section, where the same syntax pins provider versions. Note that this setting only controls the CLI: provider versions are separate.

## required_providers

This map says which provider plugins the module needs. Each entry has a **local name** (the key, what resource types start with), a `source` address and a `version` constraint:

| Argument | Meaning | If omitted |
|---|---|---|
| `source` | where the plugin is, as `namespace/type`, for example `hashicorp/random` | Terraform assumes `hashicorp/` plus the local name, which is wrong for most third-party providers: always write it |
| `version` | the allowed versions | the newest release |

The Providers section explains addresses, lock files and aliases. For this section, remember only where the block lives.

## backend or cloud

One `backend` block names the place where state is stored and the arguments it needs. If you write none, state stays in a local file, `terraform.tfstate`. A `cloud` block connects the module to HCP Terraform or Terraform Enterprise instead, and the two blocks cannot be used together. The `cloud` block takes an organization and a workspace match:

```hcl
terraform {
  cloud {
    organization = "example_corp"

    workspaces {
      name = "network-prod"
    }
  }
}
```

Which backends exist and how to migrate between them is the subject of the Backends section.

## experiments and provider_meta

`experiments = ["feature_name"]` opts one module in to an unstable language feature. Each such module prints a warning on every plan and apply, and the feature may change or disappear in any release, so keep it out of modules you publish. `provider_meta "<name>"` lets a module pass metadata to a provider that asks for it. Few providers do.

## Constants only

The `terraform` block is read before Terraform has evaluated anything else. Its settings must therefore be **literal values**: no input variables, no resource attributes, no functions.

```hcl
variable "constraint" {
  default = ">= 1.6"
}

terraform {
  required_version = var.constraint
}
```

The block above is refused by Terraform, because `required_version` cannot refer to a variable. The same rule applies to `required_providers`, to `backend` and to `cloud`. When state locations differ between environments, you pass them at `init` time (a topic of the Backends section) instead of with variables.

> **Note:** OpenTofu loosens this rule: since version 1.8 it accepts variables and locals in `backend` blocks. Code that must run in both tools should keep to constants.

## More than one terraform block

A module may contain several `terraform` blocks, and Terraform merges them. That is why the style guide puts `required_version` and `required_providers` in `terraform.tf` and the `backend` in `backend.tf`: the people who change versions and the people who move state seldom overlap. Version constraints from several blocks all apply together, but a module may have only one backend: a second one fails with "Duplicate backend configuration".

> **Key idea:** the `terraform` block configures the CLI, not the infrastructure: it pins the CLI version, lists the providers, and says where state lives; its values must be constants, and a module may split it over several files.

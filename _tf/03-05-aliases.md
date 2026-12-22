---
title: "Aliases"
order: 5
level: providers
summary: "Several configurations of one provider: alias, the provider argument, and how modules receive providers through providers and configuration_aliases."
topics: ["alias", "provider =", "providers", "configuration_aliases"]
takeaways:
  - "An `alias` adds a named second configuration; the block without one is the default, and `provider = aws.virginia` picks the alias."
  - "If every block has an alias, a resource with no `provider =` gets an empty default and fails, so keep one default block."
  - "Child modules inherit only default configurations; aliased ones need a `providers` map on the `module` call."
  - "A module expecting extras declares `configuration_aliases`; writing `providers` stops inheritance, so list the default too."
  - "Aliases are fixed names, not a loop; for many regions call a module once per region."
---

## Why a second configuration

One provider block means one set of settings: one region, one account, one cluster. Sometimes a single run has to talk to two of them: a bucket in two regions, a certificate in a fixed region plus the rest of the stack elsewhere, resources in two accounts.

You add another `provider` block for the same provider and give it an **alias**:

```hcl
provider "aws" {
  region = "eu-west-1"
}

provider "aws" {
  alias  = "virginia"
  region = "us-east-1"
}
```

The block without an alias is the **default configuration**. The aliased one is used only when someone asks for it by name `aws.virginia` (`<local name>.<alias>`).

## Choosing a configuration

A resource, data source, `import`, `check` or ephemeral block picks an alternate configuration with the `provider` meta-argument:

```hcl
resource "aws_s3_bucket" "logs" {
  bucket = "example-logs-eu"
}

resource "aws_s3_bucket" "logs_replica" {
  provider = aws.virginia
  bucket   = "example-logs-us"
}
```

The first bucket uses the default configuration, found through the `aws_` prefix. The second one uses the alias.

| Rule | Detail |
|---|---|
| Written without quotes | `provider = aws.virginia` |
| Not an expression | no variables, no `for_each` over providers: Terraform needs the answer while it builds the graph |
| Implicit dependency | the resource waits until its provider is configured |
| All aliases, no default | Terraform adds an empty default for resources that name no provider |

The last row is a trap. If every `aws` block has an alias, a resource without `provider =` silently gets an **empty** configuration, and then fails (or uses whatever the environment says). Keep one default block.

## Modules get the default for free

A child module receives the **default** provider configurations of its caller without being asked. Nothing needs to be written:

```hcl
provider "random" {}

module "pair" {
  source = "./modules/pair"
}
```

An aliased configuration is never passed on implicitly. To hand one down, name it in the module's `providers` argument. The map goes from the name **inside** the module to the configuration **in the caller**:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="The root module has the default provider random and an aliased provider random.other. The module pair receives them through a providers map: the module's default random is the root's random, and the module's random.left is the root's random.other.">
    <defs><marker id="alias-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="22">root module</text>
    <text class="edge-label" x="620" y="22">module "pair"</text>
    <path class="edge" d="M250 80H500" marker-end="url(#alias-head)" />
    <path class="edge" d="M250 170H500" marker-end="url(#alias-head)" />
    <text class="edge-label" x="375" y="66">random = random</text>
    <text class="edge-label" x="375" y="156">random.left = random.other</text>
    <g class="node node--proc"><rect x="10" y="50" width="240" height="60" rx="8" /><text x="130" y="80">random</text></g>
    <g class="node node--call"><rect x="10" y="140" width="240" height="60" rx="8" /><text x="130" y="170">random.other</text></g>
    <g class="node node--proc"><rect x="500" y="50" width="240" height="60" rx="8" /><text x="620" y="80">random</text></g>
    <g class="node node--call"><rect x="500" y="140" width="240" height="60" rx="8" /><text x="620" y="170">random.left</text></g>
  </svg>
  <figcaption>The <code>providers</code> map renames configurations on the way into the module</figcaption>
</figure>

## The module side

The module must say that it expects an extra configuration. It does this with `configuration_aliases` inside its own `required_providers`:

```hcl
terraform {
  required_providers {
    random = {
      source                = "hashicorp/random"
      version               = ">= 3.5"
      configuration_aliases = [random.left]
    }
  }
}

resource "random_pet" "main" {}

resource "random_pet" "left" {
  provider = random.left
}
```

and the caller supplies it:

```hcl
provider "random" {}

provider "random" {
  alias = "other"
}

module "pair" {
  source = "./modules/pair"

  providers = {
    random      = random
    random.left = random.other
  }
}
```

`terraform providers` shows who needs what:

```
Providers required by configuration:
.
├── provider[registry.terraform.io/hashicorp/random] ~> 3.6
└── module.pair
    └── provider[registry.terraform.io/hashicorp/random] >= 3.5.0
```

If the caller forgets the map, `init` already stops:

```
Error: Missing required provider configuration

The child module requires an additional configuration for provider
hashicorp/random, with the local name "random.left".
```

Two details matter:

- Once you write a `providers` argument, the automatic inheritance for that module call **stops**. List the default configuration too, as the example does with `random = random`.
- To give one module the default configuration of another region, map the **default** name: `providers = { aws = aws.virginia }`. The module's code does not change at all.

## Which tool for which job

| You want | Use |
|---|---|
| a resource in another region or account | `alias` plus `provider = x.alias` on the resource |
| a whole module in another region | `providers = { aws = aws.alias }` on the module call |
| a module that needs two regions at once (a tunnel with a source and a destination) | `configuration_aliases` in the module, a two-entry `providers` map in the caller |
| the same resources in many regions | a module called once per region; aliases are fixed names, not a loop |

> **Key idea:** An alias adds a named second configuration; resources pick it with `provider =`, modules receive it only through an explicit `providers` map, and a module that expects extra ones declares them with `configuration_aliases`.

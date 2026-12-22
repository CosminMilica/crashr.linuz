---
title: "Provider blocks"
order: 4
level: providers
summary: "Configuring a provider: arguments, expressions, credentials from the environment, the implied empty configuration."
topics: ["provider block", "credentials", "default_tags", "configuration"]
takeaways:
  - "`required_providers` picks the plugin; a `provider` block configures it and is needed only for required or non-default settings."
  - "The label is the local name, and without a block Terraform uses an empty configuration, which fails if arguments are required."
  - "Settings can use variables and locals but not attributes only known after apply, such as an ID."
  - "Keep credentials out of the block; read them from environment variables or credential files, and treat the block as public."
  - "Put `provider` blocks in the root module; a module with its own block is hard to reuse."
---

## Requirement versus configuration

Two blocks, two questions:

| Block | Question | Needed for every provider? |
|---|---|---|
| `required_providers` | which plugin, which versions? | yes |
| `provider "name" { ... }` | with which settings does it run? | only if it has required arguments or you want non-default settings |

The `provider` block carries the settings that the provider's authors defined: a region, an endpoint, a project, how to authenticate. Which arguments exist is in the provider's own documentation, not in Terraform's.

```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "region" {
  type    = string
  default = "eu-west-1"
}

locals {
  common_tags = {
    Team      = "platform"
    ManagedBy = "terraform"
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = local.common_tags
  }
}
```

The label (`"aws"`) is the **local name** from `required_providers`, not the source address.

## The empty default

If you write no `provider` block, Terraform creates an empty configuration for the provider when a resource needs it. That is enough for providers with no required settings. All the providers in this course's local examples (`random`, `null`, `time`, `local`, `tls`) work this way. For a provider that has required arguments, the empty configuration makes the run fail.

These two are the same:

```hcl
provider "random" {}
```

```hcl
# no provider "random" block at all
```

## Expressions in settings

Settings can use expressions, but only values that Terraform knows **before it applies anything**: input variables, locals, literals, and attributes you wrote yourself. A value that exists only after another resource is created (an IP address, an ID) is unknown at that point and cannot configure a provider.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 212" role="img" aria-label="A provider configuration is built from three inputs: arguments in the provider block, which can use variables and locals; environment variables read by the provider; and ambient credentials such as shared config files or a cloud identity. All inputs must be known before the plan starts. Resources that use the provider wait until it is configured.">
    <defs><marker id="pblk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 36L340 92" marker-end="url(#pblk-head)" />
    <path class="edge" d="M240 106H340" marker-end="url(#pblk-head)" />
    <path class="edge" d="M240 176L340 120" marker-end="url(#pblk-head)" />
    <path class="edge" d="M540 106H590" marker-end="url(#pblk-head)" />
    <g class="node node--proc"><rect x="10" y="8" width="230" height="56" rx="8" /><text x="125" y="28">arguments in</text><text x="125" y="50">provider block</text></g>
    <g class="node node--muted"><rect x="10" y="78" width="230" height="56" rx="8" /><text x="125" y="98">environment</text><text x="125" y="120">variables</text></g>
    <g class="node node--muted"><rect x="10" y="148" width="230" height="56" rx="8" /><text x="125" y="168">ambient identity</text><text x="125" y="190">config files, roles</text></g>
    <g class="node node--call"><rect x="340" y="78" width="200" height="56" rx="8" /><text x="440" y="98">configured</text><text x="440" y="120">provider</text></g>
    <g class="node node--ok"><rect x="590" y="78" width="160" height="56" rx="8" /><text x="670" y="98">resources</text><text x="670" y="120">that use it</text></g>
  </svg>
  <figcaption>Settings come from the block, the environment or the ambient identity; resources wait for the result</figcaption>
</figure>

A resource always depends implicitly on its provider, so the provider is fully configured before Terraform acts on that resource.

## Keep credentials out of the code

A `provider` block is committed to version control. Most providers can read secrets from environment variables or standard credential files instead, for example `AWS_PROFILE` or `GOOGLE_APPLICATION_CREDENTIALS`. Prefer that: the block holds only the non-secret choices (region, project), and the identity comes from the machine or the CI job. Each provider documents which sources it reads.

For CI, short-lived identity from OIDC replaces stored keys; see [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) for the idea. How a Terraform run gets credentials is covered in the Automation section.

> **Note:** Anything you put in a provider argument may end up in the state or in logs. Treat the block as public, and see the Secrets section for sensitive values.

## Where provider blocks belong

Put them in the **root module**. A child module receives the provider configuration of its caller. That keeps one place where region and credentials are decided, and it is why a module with its own `provider` block is hard to reuse: it cannot be removed or reconfigured without editing the module. The next module shows how a root module passes provider configurations down.

The `version` argument inside a `provider` block still parses but is deprecated, and it cannot be combined with `alias`. Put versions in `required_providers`.

> **Key idea:** `required_providers` picks the plugin and `provider` blocks configure it; configure in the root module, feed it from variables and the environment, and keep secrets out of the files.

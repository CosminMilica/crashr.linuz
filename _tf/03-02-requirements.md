---
title: "Requirements"
order: 2
level: providers
summary: "required_providers: source addresses, local names, the implied hashicorp namespace and in-house providers."
topics: ["required_providers", "source address", "local name"]
takeaways:
  - "`required_providers` maps a module-local name to a global source address and a version range."
  - "Resource type prefixes find their provider by local name: `random_pet` belongs to `random`, so keep the preferred name."
  - "Always write `source`; without it Terraform assumes `hashicorp/` plus the local name, which fails for third-party providers."
  - "When two providers share a type name, use compound local names like `hashicorp-http` and set `provider = ...` on each resource."
  - "Child modules do not inherit requirements from their parent, so each module lists its own."
---

## Declare what you need

Every module lists the providers it uses in a `required_providers` block, nested inside the `terraform` block. Each entry has a **local name** (the key) and an object with a `source` and a `version`:

```hcl
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    time = {
      source  = "hashicorp/time"
      version = ">= 0.12"
    }
  }
}

resource "random_pet" "name" {}

resource "time_static" "now" {}

resource "terraform_data" "note" {
  input = random_pet.name.id
}
```

`terraform init` reads this, finds the providers and installs them. `terraform providers` prints what each module asked for:

```
$ terraform providers

Providers required by configuration:
.
├── provider[registry.terraform.io/hashicorp/random] ~> 3.6
├── provider[registry.terraform.io/hashicorp/time] >= 0.12.0
└── provider[terraform.io/builtin/terraform]
```

The third line is the built-in provider, which appears because the configuration also uses `terraform_data`. Notice that Terraform wrote the constraint `>= 0.12` back as `>= 0.12.0`: constraints are normalised.

## Two names for one provider

A provider has two identifiers, and they do different jobs.

| Identifier | Scope | Where you write it |
|---|---|---|
| **Source address** | global, unique | only in `required_providers` (`source = ...`) |
| **Local name** | one module | everywhere else: `provider` blocks, `provider =` arguments, resource type prefixes |

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>registry.terraform.io</code><small>hostname</small></span>
    <span class="part part--plain"><code>/</code></span>
    <span class="part part--2"><code>hashicorp</code><small>namespace</small></span>
    <span class="part part--plain"><code>/</code></span>
    <span class="part part--3"><code>random</code><small>type</small></span>
  </div>
  <figcaption>A source address. The hostname is optional and defaults to the public registry</figcaption>
</figure>

| Part | Meaning |
|---|---|
| hostname | the registry that serves the provider; omit it for the public registry |
| namespace | who publishes it: an organisation or a user |
| type | the name of the platform; usually the provider's preferred local name |

So `hashicorp/random` and `registry.terraform.io/hashicorp/random` are the same provider. Error messages and `terraform providers` print the long form.

## How a resource finds its provider

Terraform takes the **first word of the resource type** and treats it as a local name. `random_pet` belongs to the provider whose local name is `random`; `aws_instance` belongs to `aws`.

This is why you should keep a provider's **preferred local name**, the prefix its resources use. If you call the `hashicorp/random` provider `rnd`, then `random_pet` no longer finds it and every such resource needs an explicit `provider = rnd`.

> **Note:** If you leave out `source`, Terraform assumes `hashicorp/<local name>`. That works by accident for HashiCorp providers and fails for everything else: a Cloudflare resource would make `init` look for a `hashicorp/cloudflare` that does not exist. Always write the source.

## Two providers, one name

Sometimes two providers share a type name, for example a `hashicorp/http` and a `mycorp/http`. Local names must be unique inside a module, so give each a compound name made of namespace and type:

```hcl
terraform {
  required_providers {
    hashicorp-http = {
      source  = "hashicorp/http"
      version = "~> 3.0"
    }
    mycorp-http = {
      source  = "mycorp/http"
      version = "~> 1.0"
    }
  }
}

data "http" "status" {
  provider = hashicorp-http
  url      = "https://status.example.com"
}
```

Terraform can no longer guess the provider from the prefix, so each affected resource or data source needs `provider = ...`. A little typing, much less confusion.

## In-house providers

A provider that you do not publish publicly still needs a source address with a hostname. Pick one in a domain you control; it does not have to resolve in DNS:

```hcl
terraform {
  required_providers {
    ourcloud = {
      source  = "terraform.example.com/examplecorp/ourcloud"
      version = ">= 1.0"
    }
  }
}
```

You then place the plugin binary in a local mirror directory. The layout is `terraform.example.com/examplecorp/ourcloud/1.0.0/linux_amd64/terraform-provider-ourcloud`. If you later run a real private registry on that host, no configuration has to change. The Cache and mirrors module shows the directory rules in full.

## Where the block goes

| Module kind | Declare providers? |
|---|---|
| Root module (where you run `apply`) | yes, with source and a bounded version |
| Reusable child module | yes, source and a minimum version; configuration comes from the caller |

Child modules do not inherit source or version requirements from their parent, so each module lists its own. The Modules section covers writing reusable modules.

> **Key idea:** `required_providers` maps a module-local name to a global source address and a version range; keep the preferred local name so that resource type prefixes find their provider.

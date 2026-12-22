---
title: "Ephemeral inputs"
order: 3
level: sensitive-data
summary: "Ephemeral variables and module outputs: values that exist only during one run, where they may be used, and ephemeralasnull."
topics: ["ephemeral", "variable", "output", "ephemeralasnull"]
takeaways:
  - "An ephemeral value exists only during the run and is never written to state or to a saved plan."
  - "Set `ephemeral = true` on a variable, plus `sensitive = true` so the value is also hidden on screen."
  - "An ephemeral value may flow only into locals, providers, provisioners, write-only arguments and other ephemeral places."
  - "Elsewhere plan fails with `Ephemeral value used in non-ephemeral context`, so a plan that works cannot store the value."
  - "Only child modules may declare `ephemeral = true` outputs; `ephemeralasnull()` swaps ephemeral parts for null."
---

## Present now, gone after the run

An **ephemeral** value exists only while Terraform is running. It is never written to the state file or to a saved plan. Terraform 1.10 introduced the idea, and 1.11 added a fourth form. Two are covered here and two in the next lessons:

| Form | Block | Since | Lesson |
|---|---|---|---|
| ephemeral input variable | `variable` with `ephemeral = true` | 1.10 | this one |
| ephemeral module output | `output` with `ephemeral = true`, child modules only | 1.10 | this one |
| ephemeral resource | `ephemeral` block | 1.10 | next |
| write-only argument | an argument of a managed resource | 1.11 | the one after |

Start with the variable. It is the cleanest answer to "how does a token reach Terraform without being stored":

```hcl
variable "api_token" {
  type      = string
  ephemeral = true
  sensitive = true
}
```

You set it as any variable: `TF_VAR_api_token` in the environment, a `-var` flag, or a variable file. The difference is what happens next. Terraform lets the value be read only by places that do not store it.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Where an ephemeral value may flow. From an ephemeral variable, the allowed paths go to locals, provider blocks, write-only arguments, ephemeral resources and ephemeral outputs of child modules. A path to an ordinary resource argument, to a data source or to a root output is rejected with an error.">
    <defs><marker id="ei-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 105H230V25H330" marker-end="url(#ei-head)" />
    <path class="edge" d="M180 105H230V65H330" marker-end="url(#ei-head)" />
    <path class="edge" d="M180 105H330" marker-end="url(#ei-head)" />
    <path class="edge" d="M180 105H230V145H330" marker-end="url(#ei-head)" />
    <path class="edge" d="M180 105H230V185H330" marker-end="url(#ei-head)" />
    <g class="node node--call"><rect x="1" y="83" width="178" height="44" rx="8" /><text x="90" y="105">ephemeral value</text></g>
    <g class="node node--ok"><rect x="332" y="10" width="250" height="30" rx="8" /><text x="457" y="25">locals</text></g>
    <g class="node node--ok"><rect x="332" y="50" width="250" height="30" rx="8" /><text x="457" y="65">provider block</text></g>
    <g class="node node--ok"><rect x="332" y="90" width="250" height="30" rx="8" /><text x="457" y="105">write-only argument</text></g>
    <g class="node node--ok"><rect x="332" y="130" width="250" height="30" rx="8" /><text x="457" y="145">ephemeral resource</text></g>
    <g class="node node--muted"><rect x="332" y="170" width="250" height="30" rx="8" /><text x="457" y="185">normal argument: error</text></g>
  </svg>
  <figcaption>Terraform allows an ephemeral value only where nothing is persisted</figcaption>
</figure>

The full list of places that accept an ephemeral value:

- a `locals` block (the local becomes ephemeral too);
- a variable with `ephemeral = true`, and an output of a child module with `ephemeral = true`;
- a write-only argument of a managed resource;
- another `ephemeral` block;
- a `provider` block;
- a provisioner or its `connection` block.

Anywhere else, plan stops with an error. For example, a `terraform_data` resource whose `input` receives an ephemeral value gives:

```
Error: Ephemeral value used in non-ephemeral context

Attribute ".input" is referencing an ephemeral value but ephemeral values can
be referenced only by other ephemeral attributes or by write-only ones.
```

That is the guarantee: if the configuration plans, the value cannot be in the state.

## A token for a provider

The common use is configuring a provider with a value that should not be stored:

```hcl
variable "vault_token" {
  type      = string
  ephemeral = true
  sensitive = true
}

provider "vault" {
  address = "https://vault.example.com:8200"
  token   = var.vault_token
}
```

Terraform has to rebuild a provider configuration on every run anyway, so a value that exists only for the run is enough.

## Ephemeral outputs between modules

A child module can return an ephemeral value, so a parent can pass it on to a write-only argument or another module:

```hcl
output "private_key_pem" {
  value     = ephemeral.tls_private_key.this.private_key_pem
  ephemeral = true
  sensitive = true
}
```

Only child modules may declare one. In the root module, `ephemeral = true` on an output is an error ("Root modules are not allowed to have outputs defined as ephemeral"): the root module's outputs are what `terraform output` reads from the state, and an ephemeral value is not there.

## Sensitive and ephemeral together

The two flags do different jobs, and you can set both:

| Flags | Shown on screen | Stored in state and plan |
|---|---|---|
| `sensitive = true` | hidden | yes |
| `ephemeral = true` | shown | no |
| both | hidden | no |

For secrets, set both.

## ephemeralasnull

A value that mixes ephemeral and ordinary parts cannot be used in a normal place, because part of it is ephemeral. `ephemeralasnull(value)` (Terraform 1.10 and later) replaces every ephemeral part with `null` and keeps the rest:

```hcl
variable "api_token" {
  type      = string
  ephemeral = true
}

locals {
  headers = {
    env   = "dev"
    token = var.api_token
  }
}

output "headers_public" {
  value = ephemeralasnull(local.headers)
}
```

With `TF_VAR_api_token` set, applying prints:

```
headers_public = {
  "env" = "dev"
  "token" = tostring(null)
}
```

The token never reaches the state; the output keeps the safe part. The function does not remove a `sensitive` mark: if the variable were also sensitive, the output would still need `sensitive = true`.

> **Note:** an ephemeral variable cannot be read back from the state after the run: nothing there says what it was, so supply it again at every run.

> **Key idea:** an `ephemeral` variable or child-module output lives for one run and can only flow into places that do not store it; combine it with `sensitive` so the value is also hidden on screen.

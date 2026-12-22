---
title: "Ephemeral resources"
order: 4
level: sensitive-data
summary: "The ephemeral block: open, renew and close a temporary resource such as a generated key or a secret read from a vault, without storing it."
topics: ["ephemeral block", "open and close", "secrets store", "deferral"]
takeaways:
  - "An `ephemeral` block is opened, renewed and closed within one run, and nothing is written to state or plan."
  - "It is opened again in apply, so a generated ephemeral value such as a password is new on every run."
  - "Refer to one as `ephemeral.TYPE.NAME`; it takes `count`, `for_each`, `depends_on` and conditions like other blocks."
  - "Read a secret with an ephemeral resource and feed it to a provider block, instead of `data`, which stores it in state."
  - "Use `data` for stored results, `resource` for things Terraform manages, and `ephemeral` for values for this run only."
---

## A resource that lives for one run

A `resource` is created and remembered in the state. A `data` source is read, and the result is stored. An **`ephemeral`** block is read for this run only: Terraform opens it, uses it, closes it, and writes nothing to the state or the plan. It is the tool for things you need briefly, such as a password read from a vault, a short-lived login token, a generated key or a connection to another system.

```hcl
terraform {
  required_providers {
    tls = {
      source  = "hashicorp/tls"
      version = ">= 4.1"
    }
  }
}

ephemeral "tls_private_key" "ca" {
  algorithm   = "ECDSA"
  ecdsa_curve = "P256"
}
```

The provider decides which ephemeral resource types exist; the registry page of the provider lists them (look for the "Ephemeral Resources" group). You refer to one as `ephemeral.<TYPE>.<NAME>`, as with `data.` for data sources.

## Open, renew, close

Each ephemeral resource has its own life inside one operation:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="The life of an ephemeral resource in one run. Open: Terraform asks the provider for the value, for example it takes a lease from a vault. Renew: if the run is long, the provider extends the lease. Use: the value feeds write-only arguments and provider blocks. Close: the provider ends the lease. Nothing is written to the state or the plan.">
    <defs><marker id="er-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 50H200" marker-end="url(#er-head)" />
    <path class="edge" d="M370 50H400" marker-end="url(#er-head)" />
    <path class="edge" d="M570 50H600" marker-end="url(#er-head)" />
    <text class="edge-label" x="85" y="16">1</text>
    <text class="edge-label" x="285" y="16">2</text>
    <text class="edge-label" x="485" y="16">3</text>
    <text class="edge-label" x="670" y="16">4</text>
    <g class="node node--proc"><rect x="1" y="30" width="168" height="40" rx="8" /><text x="85" y="50">open</text></g>
    <g class="node node--proc"><rect x="202" y="30" width="168" height="40" rx="8" /><text x="286" y="50">renew</text></g>
    <g class="node node--ok"><rect x="402" y="30" width="168" height="40" rx="8" /><text x="486" y="50">use</text></g>
    <g class="node node--proc"><rect x="602" y="30" width="136" height="40" rx="8" /><text x="670" y="50">close</text></g>
    <g class="node node--muted"><rect x="1" y="86" width="737" height="30" rx="8" /><text x="370" y="101">state and plan file: nothing written</text></g>
  </svg>
  <figcaption>Steps 2 and 4 matter for leased secrets: the vault revokes the credential when Terraform closes it</figcaption>
</figure>

| Step | What Terraform does |
|---|---|
| open | asks the provider for the value, when something needs it |
| renew | asks the provider to extend access, if the run outlasts the lease |
| close | tells the provider to finish, after the last user of the value is done |

In the output of a run you see it as separate lines:

```
ephemeral.tls_private_key.ca: Opening...
ephemeral.tls_private_key.ca: Open complete after 0s
tls_self_signed_cert.ca: Creating...
tls_self_signed_cert.ca: Creation complete after 0s
ephemeral.tls_private_key.ca: Closing...
ephemeral.tls_private_key.ca: Close complete after 0s
```

Opening happens in the plan and again in the apply, because the value is not kept between them. That also means a generated ephemeral value, such as a `random_password`, is a **new** value on each run. If you need the same password later, store it (next lesson) or use an ordinary resource.

## Order and deferral

An ephemeral resource is a node in the dependency graph like any other. If something uses its value, Terraform opens it first. If its own arguments are not known yet at plan time (for example the ID of a secret that is created in the same run), Terraform waits and opens it during the apply.

The block takes the usual meta-arguments: `count`, `for_each`, `depends_on`, `provider`, and a `lifecycle` block with `precondition` and `postcondition` blocks:

```hcl
variable "environment" {
  type = string
}

ephemeral "aws_ssm_parameter" "db_password" {
  name = "/app/${var.environment}/db/password"

  lifecycle {
    postcondition {
      condition     = length(self.value) >= 16
      error_message = "The stored password is shorter than 16 characters."
    }
  }
}
```

## Reading from a secrets store

Combined with a provider block, an ephemeral resource lets Terraform use a secret from a vault with no copy in the state:

```hcl
ephemeral "aws_secretsmanager_secret_version" "db_admin" {
  secret_id = "prod/db/admin"
}

locals {
  admin = jsondecode(ephemeral.aws_secretsmanager_secret_version.db_admin.secret_string)
}

provider "postgresql" {
  host     = "db.internal.example.com"
  username = local.admin["username"]
  password = local.admin["password"]
}
```

The value flows through a `local` (which becomes ephemeral) into the provider block, both allowed places. Compare the older way, a `data "aws_secretsmanager_secret_version"` block: it works, but the secret is stored in the state. The same pattern exists for other stores: the Vault, Azure Key Vault, Google Secret Manager and other providers publish ephemeral resources for reading secrets.

> **Note:** the credentials Terraform uses to reach the store still have to come from somewhere: an environment variable, a role or an OIDC login. The last lesson of this section is about those. For keeping secrets in the cluster the GitOps way, see [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}).

## Which block when

| You need | Use |
|---|---|
| a result kept in state, used by other resources, safe to show | `data` |
| something Terraform creates, changes and destroys | `resource` |
| a value for this run only, nothing stored | `ephemeral` |

> **Key idea:** an `ephemeral` block is opened, renewed and closed within a single run and never stored, so it can fetch a secret and feed it into a provider or a write-only argument without leaving a trace in the state.

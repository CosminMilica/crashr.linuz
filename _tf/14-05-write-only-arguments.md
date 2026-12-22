---
title: "Write-only arguments"
order: 5
level: sensitive-data
summary: "Arguments that a provider receives but Terraform never stores: the _wo suffix, the version argument that triggers updates, and the generate, store, read pattern."
topics: ["write-only", "_wo_version", "ephemeral", "password_wo"]
takeaways:
  - "A write-only argument (usually named `_wo`) is sent to the provider and then discarded: not in state, not in the plan."
  - "Terraform cannot see a changed write-only value, so raise the paired `_wo_version` to make the provider use the new one."
  - "A version bump depends on the provider: `tls_self_signed_cert` is replaced, `aws_db_instance` updates in place."
  - "Pattern: generate ephemerally, store once with a write-only argument, read it back ephemerally, hand it to the consumer."
  - "Where a provider has no write-only argument yet, the secret lands in state, so protect the state."
---

## Send, then forget

A normal argument is stored: Terraform compares the state with your code to see what changed. A **write-only argument** is the opposite. Terraform hands it to the provider during the run and discards it. It is not in the state and not in the plan file. Terraform 1.11 added them, and the provider decides which arguments are write-only; by convention the name ends in `_wo`.

```hcl
resource "aws_db_instance" "main" {
  identifier          = "orders"
  instance_class      = "db.t3.micro"
  allocated_storage   = 20
  engine              = "postgres"
  username            = "app"
  skip_final_snapshot = true

  password_wo         = ephemeral.random_password.db.result
  password_wo_version = 1
}
```

You can recognise one in the provider's documentation: the schema marks it "write-only", and an ordinary sibling usually exists (`password`) that does get stored. In a plan, a write-only argument prints as `(write-only attribute)`.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="The path of a write-only value. An ephemeral resource produces a password. Terraform passes it to the provider in the apply. The provider sends it to the remote system. Terraform then drops it. Only the version number goes into the state file.">
    <defs><marker id="wo-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 40H200" marker-end="url(#wo-head)" />
    <path class="edge" d="M370 40H400" marker-end="url(#wo-head)" />
    <path class="edge" d="M570 40H600" marker-end="url(#wo-head)" />
    <path class="edge" d="M286 70V100" marker-end="url(#wo-head)" />
    <text class="edge-label" x="372" y="92">version only</text>
    <g class="node node--call"><rect x="1" y="20" width="168" height="40" rx="8" /><text x="85" y="40">ephemeral value</text></g>
    <g class="node node--proc"><rect x="202" y="20" width="168" height="40" rx="8" /><text x="286" y="40">Terraform</text></g>
    <g class="node node--proc"><rect x="402" y="20" width="168" height="40" rx="8" /><text x="486" y="40">provider</text></g>
    <g class="node node--ok"><rect x="602" y="20" width="136" height="40" rx="8" /><text x="670" y="40">database</text></g>
    <g class="node node--muted"><rect x="152" y="104" width="268" height="40" rx="8" /><text x="286" y="124">state: password_wo_version</text></g>
  </svg>
  <figcaption>The secret goes to the system that needs it; the state only learns the version number</figcaption>
</figure>

## Try it with a local provider

The `tls` provider has write-only arguments for private keys, so you can see the effect with nothing but a local machine:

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
  algorithm = "ECDSA"
}

resource "tls_self_signed_cert" "ca" {
  private_key_pem_wo         = ephemeral.tls_private_key.ca.private_key_pem
  private_key_pem_wo_version = 1

  subject {
    common_name = "demo-ca"
  }

  validity_period_hours = 24
  allowed_uses          = ["cert_signing"]
  is_ca_certificate     = true
}
```

After the apply, the state has the certificate, and the key is nowhere:

```
$ grep -c "PRIVATE KEY" terraform.tfstate
0
$ grep private_key_pem_wo terraform.tfstate
            "private_key_pem_wo": null,
            "private_key_pem_wo_version": 1,
```

## Changing the value: the version argument

Because nothing is stored, Terraform has nothing to compare, so it cannot see that you changed a write-only value. It also cannot show a diff. The provider adds a **version argument** next to the write-only one, and that is stored. You change the version when you want the new value used:

```
  # tls_self_signed_cert.ca must be replaced
-/+ resource "tls_self_signed_cert" "ca" {
      ~ private_key_pem_wo         = (write-only attribute)
      ~ private_key_pem_wo_version = 1 -> 2 # forces replacement
```

What the version change does is up to the provider. For `tls_self_signed_cert` it replaces the certificate. For `aws_db_instance` and its `password_wo_version`, the provider updates the password in place. Read the provider's page for each argument.

| Situation | What Terraform does |
|---|---|
| you change the write-only value, version unchanged | nothing: no diff, nothing sent |
| you raise the version | the provider receives the current value and acts on it |
| every run | the current value is sent to the provider again, whether or not anything changed |

A write-only argument accepts ordinary values too, not only ephemeral ones. A literal string works, but then the secret is in your code, so use an ephemeral value.

## Generate, store, read, use

A generated password must be kept somewhere, since the ephemeral one disappears. The pattern: generate it once, store it in a secrets store with a write-only argument, read it back with an ephemeral resource, hand it to the consumer:

```hcl
ephemeral "random_password" "db" {
  length  = 20
  special = false
}

resource "aws_secretsmanager_secret" "db" {
  name = "orders/db/password"
}

resource "aws_secretsmanager_secret_version" "db" {
  secret_id                = aws_secretsmanager_secret.db.id
  secret_string_wo         = ephemeral.random_password.db.result
  secret_string_wo_version = 1
}

ephemeral "aws_secretsmanager_secret_version" "db" {
  secret_id = aws_secretsmanager_secret_version.db.secret_id
}

resource "aws_db_instance" "main" {
  identifier          = "orders"
  instance_class      = "db.t3.micro"
  allocated_storage   = 20
  engine              = "postgres"
  username            = "app"
  skip_final_snapshot = true

  password_wo         = ephemeral.aws_secretsmanager_secret_version.db.secret_string
  password_wo_version = aws_secretsmanager_secret_version.db.secret_string_wo_version
}
```

Three things to see. The secret exists in only one place, the store. The database takes its version from the stored secret, so raising `secret_string_wo_version` rotates both. And the ephemeral read depends on a value that is unknown at the first plan, so Terraform defers it to the apply.

> **Note:** not every resource has write-only arguments yet. Where a provider has none, the password lands in the state, so protect the state and plan to move to the write-only argument when the provider adds one.

## Which tool, in one table

| Tool | On screen | In state | In plan file | Typical use |
|---|---|---|---|---|
| `sensitive` | hidden | yes | yes | any value you cannot avoid storing |
| `ephemeral` variable | shown unless also sensitive | no | no | a token for a provider |
| `ephemeral` resource | not printed | no | no | read or generate a secret for this run |
| write-only argument | `(write-only attribute)` | no (version only) | no | pass a secret to a resource |

> **Key idea:** a write-only argument gives the provider a secret for one run and then forgets it; because Terraform cannot see changes to it, you raise the paired `_wo_version` argument to make the provider use a new value.

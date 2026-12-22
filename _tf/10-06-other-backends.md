---
title: "GCS, Azure & more"
order: 6
level: backends
summary: "The same idea on Google Cloud Storage and Azure Blob Storage, plus the pg and http backends and the HCP Terraform cloud block."
topics: ["gcs", "azurerm", "pg", "cloud block"]
takeaways:
  - "Every object-storage backend needs the same three things: a container, a state name and a cloud identity."
  - "`gcs` locks natively and uses `prefix`; turn on object versioning and prefer a Cloud KMS key over a supplied one."
  - "`azurerm` stores a blob at `key`; prefer Entra ID auth with OIDC over access keys or SAS tokens."
  - "`pg` locks with advisory locks, so `force-unlock` is not supported; `http` needs a service that speaks the protocol."
  - "In new setups use a `cloud` block for HCP Terraform, not the older `remote` backend."
---

## One pattern, three clouds

The three object-storage backends share a shape: a container that you create first, a name for the state inside it, and the cloud's own identity system for access.

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 220" role="img" aria-label="Three rows show where each backend keeps the state. S3: a bucket, then the key. GCS: a bucket, then a prefix, then the workspace name with dot tfstate. Azure: a storage account, then a container, then a blob named by key.">
    <defs><marker id="ob6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 34H250" marker-end="url(#ob6-head)" />
    <path class="edge" d="M170 104H250" marker-end="url(#ob6-head)" />
    <path class="edge" d="M410 104H450" marker-end="url(#ob6-head)" />
    <path class="edge" d="M170 174H210" marker-end="url(#ob6-head)" />
    <path class="edge" d="M350 174H390" marker-end="url(#ob6-head)" />
    <g class="node node--proc"><rect x="10" y="14" width="160" height="40" rx="8" /><text x="90" y="34">s3: bucket</text></g>
    <g class="node node--ok"><rect x="250" y="14" width="230" height="40" rx="8" /><text x="365" y="34">key</text></g>
    <g class="node node--proc"><rect x="10" y="84" width="160" height="40" rx="8" /><text x="90" y="104">gcs: bucket</text></g>
    <g class="node node--muted"><rect x="250" y="84" width="160" height="40" rx="8" /><text x="330" y="104">prefix</text></g>
    <g class="node node--ok"><rect x="450" y="84" width="270" height="40" rx="8" /><text x="585" y="104">workspace.tfstate</text></g>
    <g class="node node--proc"><rect x="10" y="154" width="160" height="40" rx="8" /><text x="90" y="174">azurerm: acct</text></g>
    <g class="node node--muted"><rect x="210" y="154" width="140" height="40" rx="8" /><text x="280" y="174">container</text></g>
    <g class="node node--ok"><rect x="390" y="154" width="330" height="40" rx="8" /><text x="555" y="174">blob named by key</text></g>
  </svg>
  <figcaption>S3 and Azure name the object with one setting; GCS builds the object name from a prefix and the workspace</figcaption>
</figure>

## Google Cloud Storage

```hcl
terraform {
  backend "gcs" {
    bucket = "acme-tfstate-prod"
    prefix = "network"
  }
}
```

The bucket must exist beforehand. The default workspace lands in `<prefix>/default.tfstate`, and other workspaces in `<prefix>/<name>.tfstate`. Locking is built in and needs no setting.

| Topic | Detail |
|---|---|
| Versioning | enable **object versioning** on the bucket, as with S3 |
| Credentials | on a laptop, application default credentials (`gcloud auth application-default login`); on Google Cloud, the attached service account; outside it, `GOOGLE_APPLICATION_CREDENTIALS` pointing at a key file, or better a federated identity |
| Impersonation | `impersonate_service_account` (or its environment variable) reaches the state through a service account; your identity needs the token creator role on it |
| Role | the identity needs Storage Object Admin on the bucket |
| Encryption | by default Google encrypts at rest; add `kms_encryption_key` for a key you control in Cloud KMS, or `encryption_key` for a key you supply |

> **Note:** If you lose a customer-supplied key, or delete the KMS key, the state encrypted with it is gone for good. Changing or removing a customer-supplied key cannot be migrated by Terraform alone: you must rewrite the object first. Prefer the Cloud KMS key, where migration works.

IAM changes on a bucket are eventually consistent: a 403 right after granting access can last a few minutes and then pass by itself.

## Azure Blob Storage

```hcl
terraform {
  backend "azurerm" {
    use_azuread_auth     = true
    storage_account_name = "acmetfstate"
    container_name       = "tfstate"
    key                  = "network.tfstate"
  }
}
```

State is a blob named `key` in a container of a storage account. Locking and consistency checks use Blob Storage's own features. The backend must authenticate to the data side of the storage account, and it offers several ways:

| Method | Verdict | Notes |
|---|---|---|
| Microsoft Entra ID (`use_azuread_auth = true`) with OIDC (`use_oidc`), managed identity (`use_msi`), the Azure CLI, or a client secret or certificate | recommended | grant `Storage Blob Data Contributor` on the container |
| Access key (`ARM_ACCESS_KEY`) | not for new work | a key with full rights on the whole account |
| SAS token | not for new work | a token with its own permissions and expiry, which you must store somewhere |

For a pipeline, OIDC federation is the natural pick: no stored secret, and the role assignment limits the identity to one container.

## Databases and plain HTTP

| Backend | Setup | Locking |
|---|---|---|
| `pg` | an existing PostgreSQL 10+ database; `conn_str` or the standard `PG*` environment variables; creates a `states` table keyed by workspace in a schema `terraform_remote_state` | advisory locks, released automatically when the session ends, so `force-unlock` is not supported |
| `http` | `address` (and `lock_address`, `unlock_address`) of a REST service: GET reads, POST writes, DELETE purges | optional, `LOCK`/`UNLOCK` requests; the service answers 423 or 409 when taken |

```hcl
terraform {
  backend "pg" {}
}
```

```shellsession
$ export PG_CONN_STR=postgres://db.example.com/terraform_backend
$ export PGUSER=terraform
$ read -s PGPASSWORD && export PGPASSWORD
$ terraform init
```

Use `pg` when you already run a database and want no object store; use `http` when a state service (a Git platform's built-in state, or one you write) speaks that protocol.

## HCP Terraform and the cloud block

HashiCorp's hosted service can store state and run Terraform for you. You connect a directory to it with a `cloud` block in place of a backend:

```hcl
terraform {
  cloud {
    organization = "acme"

    workspaces {
      name = "network-prod"
    }
  }
}
```

After `terraform login` (it saves a token) and `terraform init`, the state lives in the HCP Terraform workspace. By default `plan` and `apply` then run remotely and stream their log to your terminal; a workspace can instead be set to local execution, where the service only stores state. Instead of `name` you may select several workspaces with `tags`, or limit them to a `project`. The older `remote` backend does the same job and is kept for old setups, so use `cloud` in new ones.

A local `-ignore-remote-version` flag exists for state-changing commands, which normally insist that your local Terraform version matches the workspace's. Avoid it: an unsuitable version can leave the workspace unable to run remote operations.

> **Key idea:** Every backend answers the same three questions: where is the container, what is the name of the state, and who may touch it. Pick the object storage of your cloud, turn on versioning and the native lock, and grant access through the cloud's own identity system.

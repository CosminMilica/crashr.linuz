---
title: "State buckets"
order: 3
level: tg-state-auth
summary: "What Terragrunt creates for S3, GCS and Azure state storage, which config keys are Terragrunt-only, and how to run against S3-compatible stores."
topics: ["S3", "GCS", "azurerm", "bootstrap", "use_lockfile"]
takeaways:
  - "Bootstrap creates only what is missing, and strips Terragrunt-only keys before the backend file is written."
  - "On S3 you get a versioned, encrypted, TLS-only bucket with public access blocked; `use_lockfile` needs no DynamoDB table."
  - "`enable_bucket_root_access` is off by default because state often holds secrets."
  - "GCS and Azure settings apply only on creation; Azure with `use_azuread_auth` needs Storage Blob Data Contributor."
  - "For S3-compatible stores set `endpoints`, and use `skip_*` switches only for features the store lacks."
---

## What bootstrap creates

When you bootstrap, Terragrunt looks for each resource and creates only what is missing. The settings it applies come from the same `config` map that holds the backend arguments. Keys that only Terragrunt understands are removed before the backend file is written, so OpenTofu never sees them.

| | S3 | GCS | Azure Storage |
|---|---|---|---|
| Storage | bucket with versioning, server-side encryption, TLS-only policy and public access block | bucket with versioning | resource group, storage account, blob container, blob versioning |
| Lock | optional DynamoDB table (key `LockID`), or none with `use_lockfile` | a lock object, built into the backend | a blob lease, built into the backend |
| Needs in `config` | `bucket`, `key`, `region` | `bucket`, `prefix`, plus `project` and `location` to create | `storage_account_name`, `container_name`, `key`, plus `location` to create |
| Existing bucket | Terragrunt updates it to match your config | left alone, a warning if versioning is off | versioning (and soft delete, if asked for) is applied to existing accounts too |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="Decision flow of bootstrap. If the bucket does not exist, Terragrunt creates it with versioning, encryption and other defaults. If it exists on S3, Terragrunt updates it to match the config unless disable_bucket_update is set. If it exists on GCS or Azure, Terragrunt leaves it as it is. In all cases tofu init runs afterwards.">
    <defs><marker id="sb-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="50" width="150" height="40" rx="6"/><text x="75" y="71">bucket there?</text></g>
    <g class="node node--ok"><rect x="260" y="0" width="230" height="40" rx="6"/><text x="375" y="21">create with defaults</text></g>
    <g class="node node--call"><rect x="260" y="100" width="230" height="40" rx="6"/><text x="375" y="121">S3 update, else keep</text></g>
    <g class="node node--muted"><rect x="590" y="50" width="150" height="40" rx="6"/><text x="665" y="71">tofu init</text></g>
    <path class="edge" d="M150,60 L258,24" marker-end="url(#sb-a)"/>
    <path class="edge" d="M150,80 L258,116" marker-end="url(#sb-a)"/>
    <path class="edge" d="M490,20 L588,58" marker-end="url(#sb-a)"/>
    <path class="edge" d="M490,120 L588,82" marker-end="url(#sb-a)"/>
    <text class="edge-label" x="168" y="30">no</text>
    <text class="edge-label" x="168" y="122">yes</text>
  </svg>
  <figcaption>On S3 an existing bucket is brought in line with the config; on GCS and Azure it is left as it is (GCS only warns)</figcaption>
</figure>

## S3

```hcl
# root.hcl
remote_state {
  backend = "s3"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    bucket       = "acme-tofu-state"
    key          = "${path_relative_to_include()}/tofu.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true

    s3_bucket_tags = {
      owner = "platform"
    }
  }
}
```

With `use_lockfile` the only thing to create is the bucket. With the older `dynamodb_table` setting Terragrunt creates that table too, encrypted, with primary key `LockID`.

Terragrunt-only keys for S3 (never passed on): `s3_bucket_tags`, `dynamodb_table_tags`, `accesslogging_bucket_name`, `accesslogging_bucket_tags`, `accesslogging_target_prefix`, `enable_lock_table_ssencryption`, and the switches below.

| Key | Effect |
|---|---|
| `skip_bucket_versioning` | do not turn versioning on |
| `skip_bucket_ssencryption` | do not turn server-side encryption on |
| `skip_bucket_enforced_tls` | do not add the policy that denies plain HTTP |
| `skip_bucket_public_access_blocking` | do not add the public access block |
| `enable_bucket_root_access` | grant the whole account `s3:*` through the bucket policy; off by default, because state often holds secrets |
| `disable_bucket_update` | never change an existing bucket (also available as `--disable-bucket-update`) |

Two details worth knowing:

- A `bucket` name that ends with your account id, region and `-an`, such as `acme-state-111122223333-eu-west-1-an`, is created in your account's regional namespace, which only your account can use. A name that names a different region than the one you deploy to is refused before Terragrunt offers to create anything.
- Naming an `accesslogging_bucket_name` makes Terragrunt create that bucket as well, with a policy that lets S3 deliver logs. An access-log bucket that already exists keeps its own policy; if logs do not arrive, grant `s3:PutObject` to `logging.s3.amazonaws.com` yourself.

> **Note:** `skip_bucket_root_access` and `skip_bucket_accesslogging` are deprecated and do nothing useful any more. The first is moot because Terragrunt no longer grants the root principal access; for the second, set `accesslogging_bucket_name` to say where logs go.

## GCS and Azure

```hcl
# root.hcl
remote_state {
  backend = "gcs"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    project  = "acme-platform"
    location = "europe-west1"
    bucket   = "acme-tofu-state"
    prefix   = path_relative_to_include()
  }
}
```

`project`, `location`, `gcs_bucket_labels`, `skip_bucket_creation`, `skip_bucket_versioning` and `enable_bucket_policy_only` are Terragrunt-only. Settings apply only when Terragrunt creates the bucket; an existing bucket is not changed. Turn on Cloud Audit Logs yourself to see who touches state.

```hcl
# root.hcl
remote_state {
  backend = "azurerm"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    resource_group_name  = "rg-tofu-state"
    storage_account_name = "acmetofustate"
    container_name       = "tfstate"
    key                  = "${path_relative_to_include()}/tofu.tfstate"
    subscription_id      = "00000000-0000-0000-0000-000000000000"
    use_azuread_auth     = true

    location              = "westeurope"
    enable_soft_delete    = true
    assign_blob_data_role = true
  }
}
```

The last three keys are Terragrunt-only. Others you may need: `account_tier`, `account_replication_type` (default `LRS`), `minimum_tls_version` (default `TLS1_2`), `tags`, and `skip_resource_group_creation`, `skip_storage_account_creation`, `skip_container_creation` for parts that already exist.

> **Note:** On Azure, being allowed to create a storage account does not let you read blobs in it. With `use_azuread_auth` the identity needs the Storage Blob Data Contributor role on the account. `assign_blob_data_role = true` has bootstrap grant it, but that needs permission to write role assignments, which the Contributor role lacks, so it is opt-in.

## S3-compatible stores

Any object store that speaks the S3 API can hold state. Point the endpoint at it and switch off the steps that need AWS-only services:

```hcl
# root.hcl
remote_state {
  backend = "s3"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    bucket       = "tofu-state"
    key          = "${path_relative_to_include()}/tofu.tfstate"
    region       = "us-east-1"
    use_lockfile = true
    encrypt      = false

    endpoints = {
      s3 = "http://localhost:9000"
    }

    use_path_style              = true
    skip_credentials_validation = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true

    skip_bucket_versioning             = true
    skip_bucket_ssencryption           = true
    skip_bucket_enforced_tls           = true
    skip_bucket_public_access_blocking = true
  }
}
```

`use_lockfile` needs a store that supports conditional writes and OpenTofu 1.10 or later. Keep versioning on if the store has it: `backend delete` and `backend migrate` refuse an unversioned bucket without `--force`. Pass the store's keys in `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, and leave `AWS_PROFILE` unset (or pointing at a profile that exists).

> **Key idea:** Bootstrap creates a safe-by-default bucket (versioned, encrypted, TLS-only on S3) and keeps its own settings out of the backend file; know which keys are Terragrunt-only, and use the `skip_*` switches only for stores that cannot do the feature.

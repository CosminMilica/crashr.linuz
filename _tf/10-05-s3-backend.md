---
title: "S3 backend"
order: 5
level: backends
summary: "The S3 backend in practice: bucket and key layout, native locking with use_lockfile, retiring DynamoDB, IAM permissions, encryption and assuming a role."
topics: ["s3 backend", "use_lockfile", "workspace_key_prefix", "assume_role"]
takeaways:
  - "Set `bucket`, `key`, `region`, `encrypt = true` and `use_lockfile = true`, and enable versioning on the bucket."
  - "`use_lockfile` locks with a `.tflock` object in S3; `dynamodb_table` is deprecated."
  - "Retire DynamoDB by setting both locks, running init `-reconfigure`, then removing the table once all runners are updated."
  - "Runners need `s3:ListBucket` plus get and put on the state key; the lock object also needs `s3:DeleteObject`."
  - "Use `assume_role` to reach state in another account; the `aws` provider keeps its own separate credentials."
---

## The minimum

The S3 backend stores the state as one object, at `key`, in a bucket that already exists. Three arguments are required in practice: `bucket`, `key` and `region`. Add the two that make it safe:

```hcl
terraform {
  required_version = ">= 1.11"

  backend "s3" {
    bucket       = "acme-tfstate-prod"
    key          = "network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

| Argument | Effect |
|---|---|
| `bucket`, `key` | where the state object lives; one key per root module |
| `region` | the bucket's region (or the `AWS_REGION` variable) |
| `encrypt` | server-side encryption of the state and the lock file |
| `kms_key_id` | encrypt with this KMS key; the caller then also needs `kms:Encrypt`, `kms:Decrypt` and `kms:GenerateDataKey` on it |
| `use_lockfile` | lock with a second object in the same bucket (below) |
| `workspace_key_prefix` | where non-default workspaces go; default `env:` |
| `allowed_account_ids` | refuse to run if the credentials belong to another AWS account, a guard against hitting production by mistake |
| `use_path_style`, `endpoints` | for S3-compatible storage such as MinIO |

> **Note:** Turn on **bucket versioning**. Terraform never deletes the state object, but a bad push or a human mistake can overwrite or remove it, and versioning is how you get an older version back. The next lessons show the bucket setup.

## Key and workspace layout

All the states of a project can share one bucket. The `key` is the path; non-default workspaces sit under the prefix:

```text
acme-tfstate-prod/
├── network/terraform.tfstate                  default workspace
├── network/terraform.tfstate.tflock           lock object, exists only during a run
├── env:/staging/network/terraform.tfstate     workspace "staging"
└── apps/web/terraform.tfstate                 another root module
```

Choose keys that mirror your repository, for example `<team>/<stack>/terraform.tfstate`, so a state can be found from the code and the reverse. The state, the lock and the workspace paths are all plain object keys; there is no hidden structure.

## Locking without DynamoDB

Locking is off by default on this backend, and there are two mechanisms:

| Mechanism | Argument | Status |
|---|---|---|
| lock file in S3 | `use_lockfile = true` | current; the lock is an object named like the state with `.tflock` added |
| DynamoDB table | `dynamodb_table = "..."` with a `LockID` string key | **deprecated**, to be removed in a later minor version |

The lock file approach needs no extra service: a run creates the `.tflock` object, and a concurrent run that finds it fails instead of proceeding. It relies on S3's ability to refuse an overwrite, so it works on S3 and on compatible stores only if they support that feature.

Both can be set at the same time. That is how you move off DynamoDB without a gap:

1. Add `use_lockfile = true` next to the existing `dynamodb_table`, and run `terraform init -reconfigure` (the lock settings changed, no state moves). Every run now takes both locks.
2. When all runners use the new setting, remove `dynamodb_table`, init again, then delete the table.

> **Note:** `use_lockfile` arrived in Terraform 1.10 as experimental and is the supported way from 1.11. If any old runner is below that, it ignores the lock file, so upgrade all runners first.

## Permissions

The identity that runs Terraform needs S3 rights on the state object and the lock object, and the right to list the bucket. Without workspaces, that is:

| Action | On | Why |
|---|---|---|
| `s3:ListBucket` | the bucket (can be limited to the state prefix) | find the state |
| `s3:GetObject`, `s3:PutObject` | the state key | read and write state |
| `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` | the state key plus `.tflock` | take and release the lock |

`s3:DeleteObject` is not needed on the state key itself, because Terraform never deletes it, but workspaces do need it for `env:/*/key`, as deleting a workspace removes its object. Grant each team the prefix of its own stacks only: the policy is where "who may read the production network's state" is decided. With DynamoDB locking, add `DescribeTable`, `GetItem`, `PutItem` and `DeleteItem` on the table.

## Credentials and assuming a role

The backend uses the standard AWS credential chain: environment variables, a shared profile (`AWS_PROFILE`), SSO, or an instance or pod role. In a pipeline, use a short-lived role obtained by federation. When the state lives in a different account than the one you deploy to, set `assume_role`:

```hcl
terraform {
  backend "s3" {
    bucket       = "acme-tfstate-prod"
    key          = "network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    kms_key_id   = "arn:aws:kms:eu-west-1:111111111111:key/11111111-2222-3333-4444-555555555555"
    use_lockfile = true

    assume_role = {
      role_arn     = "arn:aws:iam::111111111111:role/terraform-state"
      session_name = "terraform"
    }
  }
}
```

This role is used only to reach the state. The `aws` provider has its own credentials, and it can assume a different role in the target account. That separation is the usual multi-account design:

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 240" role="img" aria-label="A runner holds an identity in the admin account. The S3 backend uses it to reach the state bucket in the admin account. The aws provider assumes a role in the production account to create the real resources there. The state is therefore kept apart from what it describes.">
    <defs><marker id="s35-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 54V94H290" marker-end="url(#s35-head)" />
    <path class="edge" d="M220 54V174H290" marker-end="url(#s35-head)" />
    <text class="edge-label" x="395" y="84">backend: state</text>
    <text class="edge-label" x="395" y="164">provider: assume role</text>
    <g class="node node--proc"><rect x="20" y="14" width="400" height="40" rx="8" /><text x="220" y="34">runner with one identity</text></g>
    <g class="node node--ok"><rect x="290" y="104" width="400" height="40" rx="8" /><text x="490" y="124">admin account: state bucket</text></g>
    <g class="node node--call"><rect x="290" y="184" width="400" height="40" rx="8" /><text x="490" y="204">prod account: real resources</text></g>
  </svg>
  <figcaption>The state sits in a small admin account, the resources in the account they belong to, and the runner reaches both with different roles</figcaption>
</figure>

Why split? A mistake or an attacker in the production account then cannot reach the state of everything else, and an `apply` there cannot damage the bucket that records it.

> **Note:** On a running system you may want state access restricted to the pipeline and a few operators, and plan-only access for everyone else. State holds secrets (the Secrets section of this course covers that), so "read state" is nearly as strong as "read the secrets".

> **Key idea:** For S3, set `bucket`, `key`, `region`, `encrypt` and `use_lockfile`, enable versioning on the bucket, and give each team access to its own prefix only. Retire DynamoDB locking by running both until every runner is on the lock file.

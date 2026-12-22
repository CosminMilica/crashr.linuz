---
title: "Cloud credentials"
order: 4
level: tg-state-auth
summary: "How Terragrunt gets credentials for AWS, Azure and GCP: assuming a role per unit, OIDC in CI, and the permissions the state backend needs."
topics: ["iam_role", "assume role", "OIDC", "permissions"]
takeaways:
  - "Let Terragrunt assume the role, so your code and backend block carry no role settings and credentials refresh automatically."
  - "Set the role by `--iam-assume-role`, `TG_IAM_ASSUME_ROLE` or `iam_role`; the flag beats the environment, which beats the file."
  - "In CI add `TG_IAM_ASSUME_ROLE_WEB_IDENTITY_TOKEN` and it uses OIDC instead of a long-lived key."
  - "State access needs little: list and get on the bucket, get, put, delete on objects; widen only when an error names an action."
  - "Never put secrets in `remote_state.config`; OpenTofu copies it into `.terraform/` and saved plans."
---

## Who calls assume-role?

State and resources usually live in different accounts, and a developer should not hold a standing key for each. The usual answer is a short-lived role. There are four places to do the assuming:

| Where | Weakness |
|---|---|
| a named profile in `~/.aws/config`, chosen by `AWS_PROFILE` | profile names differ between people; CI has no profile files |
| `aws sts assume-role` by hand before each run | everyone must remember it; the credentials expire, even in the middle of a long apply |
| `assume_role` in the provider block and `role_arn` in the backend | one role for every run, so developers and CI cannot use different roles |
| Terragrunt | none of these: one setting, refreshed automatically |

Terragrunt calls STS for you and passes the temporary keys to `tofu` as environment variables. Your Terraform code and backend block stay free of role settings.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 120" role="img" aria-label="Terragrunt reads the role from the command line flag, the TG_IAM_ASSUME_ROLE variable or iam_role in the config, calls sts assume-role, and starts tofu with temporary AWS environment variables. It refreshes them before they expire.">
    <defs><marker id="cc-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="200" height="40" rx="6"/><text x="100" y="31">flag, env or iam_role</text></g>
    <g class="node node--call"><rect x="260" y="10" width="200" height="40" rx="6"/><text x="360" y="31">sts assume-role</text></g>
    <g class="node node--ok"><rect x="520" y="10" width="220" height="40" rx="6"/><text x="630" y="31">tofu with temp keys</text></g>
    <path class="edge" d="M200,30 L258,30" marker-end="url(#cc-a)"/>
    <path class="edge" d="M460,30 L518,30" marker-end="url(#cc-a)"/>
    <text class="edge-label" x="360" y="96">refreshed before it expires</text>
  </svg>
  <figcaption>Terragrunt holds the role; tofu only ever sees the temporary keys</figcaption>
</figure>

## Setting the role

Three equal ways. The command line wins over the environment, which wins over the file.

| Where | Example |
|---|---|
| flag | `terragrunt apply --iam-assume-role "arn:aws:iam::111122223333:role/deploy"` |
| environment | `TG_IAM_ASSUME_ROLE=arn:aws:iam::111122223333:role/deploy` |
| config | `iam_role = "arn:aws:iam::111122223333:role/deploy"` in a `terragrunt.hcl` or in `root.hcl` |

Putting it in the config makes a unit pick its own account:

```hcl
# prod/terragrunt.hcl
include "root" {
  path = find_in_parent_folders("root.hcl")
}

iam_role = "arn:aws:iam::111122223333:role/deploy"
```

## OIDC in CI

A pipeline should not hold a long-lived key at all. It gets a signed token from the CI system (how that trust is set up is explained in [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}), and the role's scope in [Least privilege]({{ site.baseurl }}{% link _cicd/16-03-least-privilege.md %})). Hand the token to Terragrunt next to the role and it calls `AssumeRoleWithWebIdentity` instead of `AssumeRole`:

```bash
export TG_IAM_ASSUME_ROLE="arn:aws:iam::111122223333:role/deploy"
export TG_IAM_ASSUME_ROLE_WEB_IDENTITY_TOKEN="$TOKEN"
terragrunt run --all plan
```

The token setting accepts either the token itself or the path of a file that holds it. The config equivalents are `iam_role` and `iam_web_identity_token`, for example `iam_web_identity_token = get_env("AN_OIDC_TOKEN")`.

To use a different role per stage, say a read-only role for plans on pull requests and a read-write role after merge, set the variable differently in each job. To choose per unit at run time, use an auth provider command, covered in the next module.

## What the AWS role needs

State access is small. Terragrunt itself needs a little more when it bootstraps.

| Task | Permissions on the state bucket |
|---|---|
| read and write state | `s3:ListBucket` and `s3:GetBucketLocation` on the bucket, `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on the objects |
| lockfile locking | the same object permissions (the lock is an object next to the state) |
| DynamoDB locking | `dynamodb:GetItem`, `PutItem`, `DeleteItem`, `DescribeTable` on the table |
| bootstrap | creating the bucket and setting its versioning, encryption, policy, public access block, tags, logging, ownership controls |

Start narrow and widen when an error names a missing action: that is easier than auditing a broad policy later. If you create the bucket yourself and never bootstrap, grant only the first rows, and add `skip_bucket_versioning` and the other `skip_*` keys so Terragrunt does not try to check settings it may not read.

## Azure and GCP

On the other clouds Terragrunt reads the same credential sources as the backend and provider, so a variable you set once serves all three.

| Cloud | On a laptop | In CI | On the cloud itself |
|---|---|---|---|
| Azure | `az login` and `ARM_SUBSCRIPTION_ID` | `ARM_CLIENT_ID`, `ARM_TENANT_ID`, `ARM_CLIENT_SECRET`, or OIDC with `ARM_USE_OIDC=true` | managed identity with `ARM_USE_MSI=true` |
| GCP | `gcloud auth application-default login` | key file in `GOOGLE_APPLICATION_CREDENTIALS`, or Workload Identity Federation | the attached service account, nothing to set |

Rules that save an afternoon:

- Use the `ARM_*` names on Azure. Terragrunt also reads `AZURE_*`, but the backend inside OpenTofu does not, so a run that initializes the backend fails.
- On GCP, `gcloud auth login` is not enough; it signs in the CLI, not the libraries. Use `application-default login`.
- On GCP, leave `GOOGLE_APPLICATION_CREDENTIALS` and its relatives unset on a machine that should use its attached service account: they are tried before the metadata server.
- To act as another service account set `impersonate_service_account` in the `remote_state` config. The caller needs the Service Account Token Creator role on it. The backend-specific `GOOGLE_BACKEND_*` variables are ignored by Terragrunt, so using them makes Terragrunt and OpenTofu act as different identities.
- Never put a secret (`ARM_CLIENT_SECRET`, an access token) in `remote_state.config`. OpenTofu copies the backend config into `.terraform/` and into saved plans, so it would land on disk in clear text. Keep secrets in environment variables.
- Azure state access with `use_azuread_auth` needs the data-plane role Storage Blob Data Contributor; Owner or Contributor on the subscription is not enough. On GCP, reading and writing state needs object access (for example Storage Object User) and bootstrapping also reads bucket metadata (for example Storage Legacy Bucket Reader).

> **Key idea:** Let Terragrunt assume the role (flag, variable or `iam_role`), feed it an OIDC token in CI, keep secrets out of `remote_state.config`, and grant the backend identity only the object access it needs.

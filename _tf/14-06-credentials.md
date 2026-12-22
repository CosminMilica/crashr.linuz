---
title: "Credentials"
order: 6
level: sensitive-data
summary: "How Terraform and its providers get credentials without putting them in code: environment, short-lived roles, a secrets store and the CLI credentials file."
topics: ["credentials", "TF_VAR", "OIDC", "TF_TOKEN"]
takeaways:
  - "Three kinds of secrets: provider credentials, service credentials for the CLI, and data secrets that go into resources."
  - "Keep provider blocks free of secrets; give the pipeline a short-lived federated identity from OIDC or a role."
  - "Pass data secrets as `TF_VAR_name` on an `ephemeral` and `sensitive` variable, or read them from a store at run time."
  - "`-var password=...` shows in the process list and shell history; an environment variable does neither."
  - "CLI tokens go in `TF_TOKEN_app_terraform_io` or a credentials helper, not in a committed file."
---

## Three kinds of secrets

| Kind | Used for | Example |
|---|---|---|
| **provider credentials** | letting the provider call a cloud or a service API | AWS role, Google service account, a Vault token |
| **service credentials** | letting the Terraform CLI talk to a Terraform service | an HCP Terraform or Terraform Enterprise token, a private registry token |
| **data secrets** | values that go into resources | a database password |

The first two decide who Terraform is. The third was the topic of the earlier lessons. A provider block can contain a key (`access_key = "..."`), and that is what you must not do: it goes into Git, and into every module that calls it.

## The ladder for provider credentials

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="Four ways to give a provider credentials, from best to worst. Best: short-lived credentials from an identity federation such as OIDC, assumed by the pipeline. Good: credentials from the environment, injected by the pipeline from a secrets store. Weak: a shared profile file on a laptop. Never: a key written in a provider block or a tfvars file in Git.">
    <g class="node node--ok"><rect x="1" y="2" width="738" height="40" rx="8" /><text x="370" y="22">1. short-lived role from OIDC federation: no stored key at all</text></g>
    <g class="node node--proc"><rect x="1" y="52" width="738" height="40" rx="8" /><text x="370" y="72">2. environment variables, injected from a secrets store per run</text></g>
    <g class="node node--muted"><rect x="1" y="102" width="738" height="40" rx="8" /><text x="370" y="122">3. a profile file on a laptop: long-lived, one device</text></g>
    <g class="node node--call"><rect x="1" y="152" width="738" height="40" rx="8" /><text x="370" y="172">4. a key typed into .tf or .tfvars in Git: never</text></g>
  </svg>
  <figcaption>The higher on the list, the less there is to steal and the shorter it lives</figcaption>
</figure>

Provider blocks should stay free of secrets. Each provider reads the standard place for its cloud (the AWS provider reads `AWS_ACCESS_KEY_ID` and the profile or role settings, Google reads application default credentials), so the block carries only non-secret settings:

```hcl
provider "aws" {
  region = "eu-west-1"
}
```

In a pipeline, the best form is a federated login: the job proves who it is to the cloud with a signed token and receives credentials that expire in an hour, with no key stored anywhere. How that works, and how to scope it, is in the CI/CD course: [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) and [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}). The Terraform in automation section shows the pipeline side.

## Data secrets as input

A password for a resource comes in as an input variable. The order of preference:

| Source | How |
|---|---|
| read from a secrets store at run time | an `ephemeral` resource (previous lessons); nothing passes through the pipeline |
| passed by the pipeline | `TF_VAR_db_password` set from the pipeline's secret store, with the variable `ephemeral` and `sensitive` |
| a variable file kept outside Git | `-var-file`, for a single machine only |

The matching variable, which makes it impossible to store the value:

```hcl
variable "db_password" {
  type      = string
  ephemeral = true
  sensitive = true
}
```

Then, in the shell that runs Terraform:

```
export TF_VAR_db_password="$(read-from-your-store)"
terraform apply
```

A command line like `-var db_password=...` is worse: other users of the machine can see it in the process list, and it lands in the shell history. The environment variable avoids both.

> **Note:** an ephemeral variable only helps when the receiving argument is write-only or the value goes to a provider block. If the resource argument is an ordinary one, Terraform rejects the plan, and you must use the `sensitive` flag and a protected state instead.

## The CLI credentials file

Separate from providers, the Terraform CLI itself needs a token for HCP Terraform, Terraform Enterprise or a private registry. It lives in the CLI configuration file (`~/.terraformrc` on Linux and macOS, `terraform.rc` in `%APPDATA%` on Windows) in a `credentials` block, with the host name as the label:

```hcl
credentials "app.terraform.io" {
  token = "REPLACE_WITH_TOKEN"
}
```

`terraform login` writes this block for you after a browser login. You have two ways to avoid a token in a file:

| Way | How |
|---|---|
| environment variable | `TF_TOKEN_` plus the host name with dots turned into underscores: `TF_TOKEN_app_terraform_io` (since 1.2) |
| credentials helper | a program that stores tokens in your OS keychain; `credentials_helper "name" { }` in the CLI configuration |

The environment variable wins over a token in the file, and a helper is asked only for hosts that have no `credentials` block. Terraform does not ship a helper: you install your own.

A short checklist for any repository:

| Question | Right answer |
|---|---|
| does any `.tf` or `.tfvars` in Git hold a secret? | no; search the history too |
| are the credentials of the pipeline short-lived? | yes, from OIDC or a role |
| can a plan from a pull request read production secrets? | no: give plan jobs a read-only role |
| who can read the state and the saved plans? | the pipeline and a few people, and it is logged |

> **Key idea:** keep credentials out of the code by giving the provider a short-lived identity from the environment, passing data secrets as ephemeral variables or reading them from a secrets store at run time, and keeping tokens for the CLI in environment variables or a helper.

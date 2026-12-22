---
title: "The backend block"
order: 2
level: backends
summary: "How to declare a backend, what you cannot put in it, what terraform init writes to .terraform, and why credentials stay out of the file."
topics: ["backend block", "terraform init", ".terraform", "credentials"]
takeaways:
  - "One `backend` block per configuration, in the `terraform` block, and any change needs another `terraform init`."
  - "Backend values must be literals: no variables, locals or data sources, so `${var.env}` in a key is an error."
  - "`.terraform/terraform.tfstate` is the connection record, not your state; keep `.terraform/` out of Git."
  - "Never hardcode credentials: backend settings are stored in plain text in `.terraform/` and in every saved plan."
  - "Supply credentials through cloud environment variables or roles, so a saved plan applies with fresh ones."
---

## Declaring one

A backend lives in the top-level `terraform` block. The label is the backend type, and the arguments inside depend on that type.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>backend</code><small>inside terraform</small></span>
    <span class="part part--1"><code>"s3"</code><small>type, built in</small></span>
    <span class="part part--2"><code>bucket, key, region</code><small>where it lives</small></span>
    <span class="part part--3"><code>encrypt, use_lockfile</code><small>how it is kept</small></span>
  </div>
  <figcaption>The pieces of a backend block: the type, the location and the behaviour. Credentials are deliberately absent</figcaption>
</figure>

```hcl
terraform {
  backend "s3" {
    bucket       = "acme-tfstate-prod"
    key          = "network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

Run `terraform init` and Terraform connects to the backend, checks it, and remembers the choice. Any later change to the block needs another `terraform init` before `plan` or `apply` will work.

## Three limits

| Rule | Consequence |
|---|---|
| One backend block per configuration | one root module, one place for its state |
| No named values inside it: no variables, locals or data sources | the backend is set up before Terraform evaluates anything else, so values must be literals |
| You cannot reference the backend block from elsewhere | it is not an object you can read, such as `backend.s3.bucket` |

The second rule surprises people. A line such as `key = "${var.env}/terraform.tfstate"` is an error. The ways around it are partial configuration (next lesson), one directory per environment, or a wrapper tool such as Terragrunt that writes the block for you (see the Terragrunt part of the course).

> **Note:** A configuration with a `cloud` block (HCP Terraform) cannot also have a `backend` block. You choose one or the other.

## What init leaves behind

`terraform init` creates a hidden `.terraform/` directory in the working directory. Inside, `.terraform/terraform.tfstate` records which backend this directory is connected to. It is not your state: it is a small file describing the connection. For a local backend it looks like this:

```json
{
    "version": 3,
    "backend": {
        "type": "local",
        "config": {
            "path": "../state/part.tfstate",
            "workspace_dir": null
        },
        "hash": 666019178
    }
}
```

The `hash` lets Terraform notice when the block changed. Two practical rules follow:

- Put `.terraform/` in `.gitignore`. It holds the backend settings in plain text, including any credentials you passed to init.
- Do commit `.terraform.lock.hcl`: that file pins provider versions, and it is a different thing.

## Keep credentials out

The configuration is committed to Git and copied into plan files, so a secret written there leaks. Terraform stores the backend settings in two places in clear text: `.terraform/terraform.tfstate`, and every saved plan file (`-out`), which carries the backend settings from the moment it was made. The same is true for values passed with `-backend-config`.

| Way to supply a credential | Verdict |
|---|---|
| Environment variables or the cloud's standard credential files and role mechanisms (`AWS_PROFILE`, `GOOGLE_APPLICATION_CREDENTIALS`, `ARM_*`) | recommended: nothing is written to disk by Terraform |
| `-backend-config` file or key/value on the command line | fine for locations, avoid for secrets: they end up in `.terraform` and in plan files, and shell history keeps flags |
| Hardcoded in the block | never |

One more consequence: when you apply a **saved plan**, Terraform uses the backend settings stored in the plan, not the current block. If those include short-lived credentials they may have expired by the time you apply. Passing credentials through environment variables avoids this, because the apply step then picks up fresh ones. For CI, prefer a short-lived identity over stored keys; the CI/CD course covers [OIDC to the cloud]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) and why a pipeline should not hold long-lived keys.

> **Key idea:** The backend block says where state lives, with literal values only. Credentials never go in it: let the cloud's own environment variables or roles supply them, and keep `.terraform/` out of Git.

---
title: "Bootstrap & safety"
order: 7
level: backends
summary: "Who creates the state bucket, the two-step bootstrap, and a checklist to protect state: versioning, encryption, access and no copies in Git."
topics: ["bootstrap", "versioning", "encryption", "access control"]
takeaways:
  - "The bucket must exist before `init`: create it in a small bootstrap stack with local state, then migrate it into the bucket."
  - "Put `prevent_destroy` on the state bucket so any plan that would delete it fails."
  - "Bucket checklist: versioning, encryption, block public access, least privilege, access logs."
  - "Marking a value `sensitive` does not keep it out of state, so treat state like a vault."
  - "Keep state in a separate admin account so a mistake in the workload account cannot reach it."
---

## The chicken and the egg

The backend needs a bucket (or storage account) to exist before `terraform init` works. Terraform is the tool you would like to create it with, but it cannot store its state in something that is not there yet. There are three honest ways out:

| Way | How | Trade-off |
|---|---|---|
| **Bootstrap with local state** | a tiny separate configuration creates the bucket with the default local backend, then you migrate it | the common answer; one extra directory to look after |
| Create it by hand or by script | console, CLI or CloudFormation, once | nothing for Terraform to drift, but a manual step that is not in code |
| Let a wrapper do it | Terragrunt can create the bucket on first run (see the Terragrunt part of the course) | convenient; hides the step |

The bootstrap directory is small and changes rarely, so it is a good fit for the first option.

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 130" role="img" aria-label="Four steps from left to right. Step 1: apply the bootstrap configuration with local state to create the bucket. Step 2: add a backend block to the bootstrap configuration itself. Step 3: run init with migrate-state to move its state into the bucket. Step 4: all other stacks use the bucket from their first init.">
    <defs><marker id="bs7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 54H190" marker-end="url(#bs7-head)" />
    <path class="edge" d="M355 54H380" marker-end="url(#bs7-head)" />
    <path class="edge" d="M545 54H570" marker-end="url(#bs7-head)" />
    <text class="edge-label" x="85" y="22">step 1</text>
    <text class="edge-label" x="270" y="22">step 2</text>
    <text class="edge-label" x="460" y="22">step 3</text>
    <text class="edge-label" x="650" y="22">step 4</text>
    <g class="node node--call"><rect x="5" y="34" width="160" height="40" rx="8" /><text x="85" y="54">apply, local</text></g>
    <g class="node node--proc"><rect x="190" y="34" width="165" height="40" rx="8" /><text x="272" y="54">add backend</text></g>
    <g class="node node--proc"><rect x="380" y="34" width="165" height="40" rx="8" /><text x="462" y="54">migrate-state</text></g>
    <g class="node node--ok"><rect x="570" y="34" width="155" height="40" rx="8" /><text x="647" y="54">other stacks</text></g>
    <text class="edge-label" x="85" y="100">creates the bucket</text>
    <text class="edge-label" x="272" y="100">points at that bucket</text>
    <text class="edge-label" x="462" y="100">state moves in</text>
    <text class="edge-label" x="647" y="100">use it from day one</text>
  </svg>
  <figcaption>The bootstrap stack creates the bucket with local state, then moves its own state into it</figcaption>
</figure>

A bootstrap configuration for S3, with the protections the next section lists:

```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "eu-west-1"
}

resource "aws_s3_bucket" "state" {
  bucket = "acme-tfstate-prod"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket = aws_s3_bucket.state.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
```

Apply it, add a `backend "s3"` block pointing at the new bucket (with a `key` of its own, such as `bootstrap/terraform.tfstate`), and run `terraform init -migrate-state`. The bootstrap now keeps its state in the bucket it created. The `prevent_destroy` setting makes any plan that would delete the bucket fail, which is what you want for the place that records everything else.

## Treat state as a secret

State holds every attribute of every resource, and many are secrets: database passwords, private keys, tokens. Marking an output or variable `sensitive` hides it on screen but not in the state file. The Secrets section of this course covers what to do about that; at the storage level, this is the checklist:

| Control | What to do | Protects against |
|---|---|---|
| Versioning | on, with a rule that expires old versions after some time | overwritten or deleted state; a bad `state push` |
| Encryption at rest | server-side encryption, a KMS key if you need an audit trail or separate key access | a leaked disk or bucket copy |
| Block public access | on, at account level if you can | an exposed bucket |
| Least privilege | read and write only for the pipeline role; per-prefix access for teams; plan-only roles may still read state | one team reading another's secrets |
| Separate account | state in an admin account (previous lesson) | damage and lateral movement from the workload account |
| No state in Git | add `*.tfstate`, `*.tfstate.*` and `.terraform/` to `.gitignore` | secrets in history that cannot be removed |
| Audit trail | keep the cloud's access logs for the bucket | finding out who read or changed state |
| Deletion guard | `prevent_destroy` on the bucket; optional object lock or MFA delete | an accidental `destroy` of the bucket |

Backups come mostly from versioning. For a stricter plan, replicate the bucket to another region or account. When something goes wrong, `terraform state pull` against an older version gives you a file to compare with.

> **Note:** Access to the state is access to its secrets. `terraform_remote_state` (next lesson) reads the whole state of another stack, so granting it is as strong as granting read access to that stack's secrets.

OpenTofu offers an `encryption` block that encrypts state and plan files before they are written anywhere. That moves part of the trust from the storage to the key holder, and it is specific to OpenTofu.

> **Key idea:** Create the bucket first with local state, then migrate that stack into the bucket it made. Then treat the bucket like a vault: versioned, encrypted, private, reachable only by the pipeline and the few people who need it.

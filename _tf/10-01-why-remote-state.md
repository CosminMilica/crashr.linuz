---
title: "Remote state"
order: 1
level: backends
summary: "Why a team cannot share a local terraform.tfstate, what a backend is, and which backends exist."
topics: ["backend", "remote state", "locking", "local backend"]
takeaways:
  - "A local `terraform.tfstate` breaks with a second person or pipeline: stale copies, racing writes, a lost file, secrets on disks."
  - "A backend does two jobs: stores the state snapshot and, if it can, locks it so one run writes at a time."
  - "Backends are built in to Terraform; you cannot install one as a plugin."
  - "On a public cloud, the answer is nearly always that cloud's object storage: `s3`, `gcs` or `azurerm`."
  - "OpenTofu adds client-side state encryption with an `encryption` block; Terraform relies on the storage service."
---

## The problem with a local file

By default Terraform keeps its state in a file called `terraform.tfstate` next to your code. That is fine for learning. It breaks as soon as a second person, or a pipeline, touches the same infrastructure:

| What goes wrong | Why |
|---|---|
| Two runs use different copies | each person has an older or newer file; the plan is built on a stale picture |
| Two runs at the same time | nothing stops both from writing; one result silently wins |
| The file is lost | a dead laptop or a cleaned CI workspace, and Terraform forgets what it created |
| Secrets sit on disks | state holds resource attributes in plain text, including passwords |

A **backend** fixes this. It is the part of Terraform that decides where state is stored and, if it can, how a run takes a lock on it. You pick one in the configuration and every command (`plan`, `apply`, `output`, `state list`) then reads and writes through it.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Three runners, a laptop, a teammate and a CI job, all run terraform and talk to one shared backend that holds the state object and a lock. Each run first takes the lock, then reads the state, then writes the new state back.">
    <defs><marker id="rs1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 34H400" marker-end="url(#rs1-head)" />
    <path class="edge" d="M190 114H400" marker-end="url(#rs1-head)" />
    <path class="edge" d="M190 194H400" marker-end="url(#rs1-head)" />
    <text class="edge-label" x="295" y="22">lock, read, write</text>
    <text class="edge-label" x="295" y="102">lock, read, write</text>
    <text class="edge-label" x="295" y="182">lock, read, write</text>
    <g class="node node--proc"><rect x="10" y="14" width="180" height="40" rx="8" /><text x="100" y="34">your laptop</text></g>
    <g class="node node--proc"><rect x="10" y="94" width="180" height="40" rx="8" /><text x="100" y="114">a teammate</text></g>
    <g class="node node--proc"><rect x="10" y="174" width="180" height="40" rx="8" /><text x="100" y="194">CI job</text></g>
    <g class="node node--ok"><rect x="400" y="14" width="290" height="200" rx="8" /><text x="545" y="84">shared backend</text><text x="545" y="114">state object</text><text x="545" y="144">+ one lock</text></g>
  </svg>
  <figcaption>Every run goes through the same backend, so everyone plans against the same state and only one run writes at a time</figcaption>
</figure>

## What a backend does

Two jobs, and the second one is optional:

1. **Storage.** Keep the current state snapshot, and give it back to any run that asks.
2. **Locking.** Let one run at a time take a lock. A second run fails fast with a message naming the holder, instead of corrupting the state. (How locks behave and how to release a stuck one is covered in the State section.)

Everything else works as before. `terraform state list`, `output` and the other state commands behave the same with a remote backend. With a remote backend Terraform does not leave a copy of the state on disk, which is itself a benefit when the state contains secrets. The one exception is a failed write: Terraform then saves the state locally so nothing is lost, and you must push it to the backend yourself once the problem is fixed.

## Which backends exist

Backends are built into Terraform. You cannot install one as a plugin, and the one you name must exist in your Terraform version.

| Backend | Stores state in | Locking | Typical use |
|---|---|---|---|
| `local` | a file on disk (the default) | yes, through the operating system | learning, single-person work |
| `s3` | an object in Amazon S3 | opt-in (`use_lockfile`) | the most common choice on AWS |
| `gcs` | an object in a Google Cloud Storage bucket | yes | Google Cloud |
| `azurerm` | a blob in an Azure storage container | yes | Azure |
| `pg` | a table in PostgreSQL 10 or newer | yes, advisory locks | teams with a database, no object store |
| `http` | any REST endpoint you provide | optional | custom or self-built state services |
| `cloud` (HCP Terraform) | the HCP Terraform service | yes | teams using the hosted product |

There are more (Consul, Kubernetes secrets, Alibaba, Tencent and Oracle object storage), but if you work on a public cloud the answer is nearly always the object storage of that cloud. The next lessons cover how a backend is declared, how to change it, and the three big ones in detail.

## The local backend, for reference

If you declare nothing you already use the `local` backend. Declaring it lets you move the file:

```hcl
terraform {
  backend "local" {
    path = "../state/net.tfstate"
  }
}
```

With workspaces, the non-default ones live in a `terraform.tfstate.d/<name>/` directory next to the default file. The old flags `-state`, `-state-out` and `-backup` still work with this backend, but they exist only for old wrapper scripts. In a new setup, use a real remote backend instead.

> **Note:** OpenTofu keeps the same backends and adds client-side **state encryption** (an `encryption` block), so the bytes are encrypted before they reach the backend. Terraform has no such block; there you rely on encryption in the storage service.

> **Key idea:** A backend is the place where state lives and, if it supports it, the lock that keeps two runs from writing at once. For any shared infrastructure, use a remote backend with locking.

---
title: "Reading other state"
order: 8
level: backends
summary: "Use terraform_remote_state to read another stack's root outputs, what it exposes, why it couples stacks, and the explicit-publishing alternatives."
topics: ["terraform_remote_state", "outputs", "stack boundaries", "coupling"]
takeaways:
  - "`terraform_remote_state` reads another root module's latest state and exposes only its root outputs."
  - "The producer must publish an output; a child module output has to be passed up through the root."
  - "It orders nothing: a missing state or output is an error, so apply the producer first."
  - "Read access means the whole state, secrets included, and moving the producer's backend breaks every consumer."
  - "For other teams or secret-bearing state, publish to DNS, SSM or similar and read it with a normal data source."
---

## Why share data between stacks

Big infrastructure is split into several root modules, each with its own state: a network stack, a database stack, an application stack. The application needs the subnet IDs the network stack created. Terraform has a built-in way to pass them: the **`terraform_remote_state`** data source reads the latest state of another root module and exposes its outputs.

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 100" role="img" aria-label="The network stack applies and writes its state, including its root outputs, to the backend. The app stack reads that state through terraform_remote_state and uses only the root outputs, such as private subnet ids.">
    <defs><marker id="rr8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 54H270" marker-end="url(#rr8-head)" />
    <path class="edge" d="M470 54H540" marker-end="url(#rr8-head)" />
    <text class="edge-label" x="235" y="36">apply</text>
    <text class="edge-label" x="505" y="36">read</text>
    <g class="node node--proc"><rect x="10" y="34" width="190" height="40" rx="8" /><text x="105" y="54">network stack</text></g>
    <g class="node node--muted"><rect x="270" y="34" width="200" height="40" rx="8" /><text x="370" y="54">network state</text></g>
    <g class="node node--proc"><rect x="540" y="34" width="180" height="40" rx="8" /><text x="630" y="54">app stack</text></g>
  </svg>
  <figcaption>The app stack sees only the root outputs of the network stack, never its resources</figcaption>
</figure>

The producer must publish what it wants to share as an **output** in its root module:

```hcl
output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}
```

The consumer names the backend and gives the same settings the producer uses:

```hcl
data "terraform_remote_state" "network" {
  backend = "s3"

  config = {
    bucket = "acme-tfstate-prod"
    key    = "network/terraform.tfstate"
    region = "eu-west-1"
  }
}

locals {
  subnet_ids = data.terraform_remote_state.network.outputs.private_subnet_ids
}
```

It needs no provider block, because it comes from the built-in `terraform` provider. The `config` object takes whatever the equivalent `backend` block would, and a nested block becomes an attribute (`workspaces = { name = "..." }`). `workspace` picks a non-default workspace, and `defaults` gives fallback values for outputs when the state is empty or lacks one.

Here it is with the local backend, a producer and a consumer working end to end:

```hcl
data "terraform_remote_state" "net" {
  backend = "local"

  config = {
    path = "${path.module}/../state/net.tfstate"
  }
}

resource "terraform_data" "app" {
  input = "app in ${data.terraform_remote_state.net.outputs.subnet_name}"
}
```

```text
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

Outputs:

greeting = "app in powerful-corgi"
```

## Rules and pitfalls

| Fact | What it means for you |
|---|---|
| Only **root** outputs are visible | an output of a child module must be passed up with an output in the root module, or the consumer cannot see it |
| No ordering between stacks | the data source reads whatever the backend holds now; apply the producer first, or the plan fails |
| A missing state is an error | the consumer's plan stops with "Unable to find remote state" until the producer has applied |
| A missing output is an error | use `defaults`, or `try(..., fallback)` on the output |
| Read access means the whole state | the consumer's identity can fetch the entire snapshot, secrets included, even though only outputs are exposed |
| The consumer knows the producer's backend | moving the producer's state (a new bucket or key) breaks every consumer |

The sensitive flag on an output does not protect it from readers of the state: the value is stored in the file, and anyone who can read the file can read it. The right answer is not to put secrets in outputs that cross stacks, and the Secrets section covers the proper path.

> **Note:** If the state is in HCP Terraform, HashiCorp recommends the `tfe_outputs` data source (from the `tfe` provider) over `terraform_remote_state`, because it reads only the outputs and does not need access to the full workspace state.

## Publish explicitly instead

`terraform_remote_state` is quick, but it ties one stack to another's backend layout and grants full state access. Often better is to publish the shared values to a store with its own permissions and read them with ordinary data sources:

| Store | Producer writes | Consumer reads |
|---|---|---|
| DNS (private zone) | a record resource | a normal lookup, or the `dns` provider |
| Parameter store, such as AWS SSM | `aws_ssm_parameter` | the `aws_ssm_parameter` data source |
| Object storage | an object resource with `jsonencode` of a map | the object's data source and `jsondecode` |
| Kubernetes | a `ConfigMap` resource | the config map data source |
| Consul key/value | `consul_key_prefix` | the matching data source |

The gains: separate access control for the shared data and for the state, other tools (scripts, pods, a config tool) can read it too, and you can change the producer's backend without touching consumers. A small module that holds the lookup and decoding hides the details, so you can swap the mechanism later. Another route avoids the lookup altogether: query the real world with a data source, such as finding a VPC by tag.

| Choose | When |
|---|---|
| `terraform_remote_state` | a few values, both stacks owned by one team, same trust level |
| a published store | consumers in other teams or tools, or the state holds secrets you cannot expose |
| a module that wraps both | you want to start simple and keep the option to change |

> **Key idea:** `terraform_remote_state` hands you another stack's root outputs but requires read access to its whole state and ties you to its backend. Use it for a few values between trusted stacks, and publish to DNS, a parameter store or similar when the data has other readers.

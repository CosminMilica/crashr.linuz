---
title: "Plugins"
order: 1
level: providers
summary: "What a provider is, what it adds to the language, where providers come from and why they have their own versions."
topics: ["provider", "plugin", "registry", "terraform_data"]
takeaways:
  - "Core only reads files, builds the graph and plans; providers are separate plugins that know the real systems."
  - "A provider adds resource types, data sources, functions and its own `provider` block settings."
  - "Only one provider is built in, behind `terraform_data` and `terraform_remote_state`; never require the old `hashicorp/terraform`."
  - "Providers have their own release schedule, so upgrading Terraform does not upgrade them and behaviour can differ."
  - "Read the documentation page for the provider version you actually use."
---

## Core knows nothing about clouds

Terraform itself is a small engine. It reads your files, builds a dependency graph, compares it with the state and decides what to create, change or delete. It does not know what an S3 bucket, a DNS record or a Kubernetes namespace is.

That knowledge lives in **providers**: separate programs ("plugins") that Terraform starts when it needs them. Core talks to each provider over a local RPC connection. The provider talks to the real system.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 112" role="img" aria-label="Your .tf files are read by Terraform core. Core talks to a provider plugin over local RPC. The provider plugin calls the API of the remote system, such as a cloud, a SaaS product or the local disk.">
    <defs><marker id="plug-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 56H200" marker-end="url(#plug-head)" />
    <path class="edge" d="M350 56H420" marker-end="url(#plug-head)" />
    <path class="edge" d="M560 56H620" marker-end="url(#plug-head)" />
    <text class="edge-label" x="170" y="42">reads</text>
    <text class="edge-label" x="385" y="42">RPC</text>
    <text class="edge-label" x="590" y="42">calls</text>
    <g class="node node--muted"><rect x="10" y="28" width="130" height="56" rx="8" /><text x="75" y="56">.tf files</text></g>
    <g class="node node--proc"><rect x="200" y="28" width="150" height="56" rx="8" /><text x="275" y="46">Terraform</text><text x="275" y="68">core</text></g>
    <g class="node node--call"><rect x="420" y="28" width="140" height="56" rx="8" /><text x="490" y="46">provider</text><text x="490" y="68">plugin</text></g>
    <g class="node node--ok"><rect x="620" y="28" width="130" height="56" rx="8" /><text x="685" y="46">remote</text><text x="685" y="68">system</text></g>
  </svg>
  <figcaption>Core plans, the provider translates the plan into API calls</figcaption>
</figure>

## What a provider adds

Every resource type you have ever written belongs to some provider. A provider can add four kinds of things to the language:

| Adds | Example | Used in |
|---|---|---|
| **Resource types** | `random_pet`, `aws_s3_bucket` | `resource` blocks |
| **Data sources** | `aws_caller_identity` | `data` blocks |
| **Functions** | `provider::time::rfc3339_parse(...)` | any expression |
| **Its own settings** | `region`, `endpoint`, credentials | the `provider` block |

Without a provider there are no resource types at all, so there is nothing to manage. The functions that providers define get their own treatment in the Functions section.

Most providers target a platform: a public cloud, a SaaS product, a database, a self-hosted tool. Some do local work only:

| Provider | What it does | Touches the outside world? |
|---|---|---|
| `hashicorp/random` | random names, passwords, numbers (stored in state) | no |
| `hashicorp/local` | reads and writes files | local disk |
| `hashicorp/null`, `terraform_data` | glue and triggers | no |
| `hashicorp/tls` | keys and certificates | no |
| `hashicorp/time` | timestamps, sleeps | no |
| `hashicorp/aws` | AWS resources | yes |

## One provider is built in

Nearly all providers are downloaded. The exception is the provider that implements `terraform_data` and the `terraform_remote_state` data source. It ships inside Terraform, so you never declare it. Its full address, `terraform.io/builtin/terraform`, shows up in some messages and in `terraform providers` output.

> **Note:** A very old provider called `hashicorp/terraform` also exists on the registry. It is not compatible with anything modern. Never require it.

## Providers live outside Terraform

A provider is released by its own team on its own schedule, with its own version numbers. Upgrading Terraform does not upgrade your providers, and the reverse is also true. Two practical consequences:

- The same configuration can behave differently with a different provider version. The Version constraints and Lock file modules in this section exist to control that.
- Provider documentation is versioned. When you look up an argument, open the page for the version you actually use.

The main directory is the **Terraform Registry**, which hosts providers from HashiCorp, from platform vendors and from the community. A provider can also come from a private registry, a local directory or a mirror; the Cache and mirrors module covers those.

> **Note:** OpenTofu has its own registry and shows addresses as `registry.opentofu.org/...`. The provider names and the language are the same, and most providers on one registry are also on the other.

Providers are written in Go, with the Terraform plugin framework. You will rarely need to write one.

> **Key idea:** Terraform core only plans; every resource type, data source and provider function comes from a separate, separately versioned provider plugin that talks to the real system.

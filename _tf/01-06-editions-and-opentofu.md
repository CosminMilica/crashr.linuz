---
title: "Editions & OpenTofu"
order: 6
level: what-is-terraform
summary: "The three Terraform editions, the 2023 licence change, the OpenTofu fork, and what differs between the two tools in daily use."
topics: ["HCP Terraform", "Enterprise", "BUSL", "OpenTofu"]
takeaways:
  - "Community Edition is the free CLI; HCP Terraform and Enterprise add shared state, remote runs, access control and policy."
  - "Each paid extra can be rebuilt from parts: a bucket for state, CI for runs, a policy tool in the pipeline."
  - "In August 2023 Terraform 1.6 moved from MPL 2.0 to the Business Source License."
  - "OpenTofu is the Linux Foundation fork of Terraform 1.5, still MPL 2.0; the command is `tofu` instead of `terraform`."
  - "A feature unique to one tool will not run on the other; pick one tool per project and pin its version."
---

## Three editions

"Terraform" names a family. The tool you run is the same in all three; what changes is who runs it and what surrounds it.

| Edition | What it is | Who runs it | Typical reason to choose it |
|---|---|---|---|
| **Community Edition** | the free command-line program you install | you, on a laptop or in your own CI | start here; everything in this course runs on it |
| **HCP Terraform** | HashiCorp's hosted service that runs Terraform remotely and stores state | HashiCorp (SaaS) | you want remote runs, state storage, access control, a private module registry and policy checks without building them |
| **Terraform Enterprise** | a self-hosted distribution of the same platform | you, on your own infrastructure | strict security or compliance needs, air-gapped networks, private networking |

The paid editions add *around* the CLI, not instead of it: shared state with locking, remote execution in a clean environment, role-based access, single sign-on, policy enforcement (Sentinel or OPA), run history and approvals. Each one can also be rebuilt from parts: a storage bucket for state, a CI system for runs, a policy tool in the pipeline. The later sections of this course show that route, and name the products that package it (HCP Terraform, Atlantis, Spacelift and others) where it matters.

## The licence change and OpenTofu

For years Terraform was open source under the Mozilla Public License (MPL 2.0). In August 2023 HashiCorp moved all its products to the **Business Source License** (BUSL) starting with Terraform 1.6. The source code stays public, but the licence restricts using it to build a competing commercial product. For most companies that only *use* Terraform nothing changes, but vendors that build services around it, and organisations that require an open-source licence, were affected.

The community answered with a fork of the last MPL release, Terraform 1.5. It joined the **Linux Foundation** under the name **OpenTofu**, kept the MPL 2.0 licence, and made its first stable release, 1.6, in January 2024. It is developed in public by contributors from several companies.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 768 174" role="img" aria-label="One line splits in two. Terraform up to version 1.5 was released under the MPL 2.0 licence. In August 2023 Terraform 1.6 and later moved to the Business Source License and continue from HashiCorp. In September 2023 OpenTofu was forked from version 1.5, kept the MPL 2.0 licence and joined the Linux Foundation.">
    <defs><marker id="tofu-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 85H241V40H421" marker-end="url(#tofu-head)" />
    <path class="edge" d="M211 85H241V130H421" marker-end="url(#tofu-head)" />
    <text class="edge-label" x="331" y="28">Aug 2023: BUSL</text>
    <text class="edge-label" x="331" y="118">Sep 2023: fork</text>
    <g class="node node--muted"><rect x="1" y="55" width="210" height="60" rx="8" /><text x="106" y="77">Terraform to 1.5</text><text x="106" y="99">MPL 2.0 licence</text></g>
    <g class="node node--call"><rect x="421" y="10" width="340" height="60" rx="8" /><text x="591" y="32">Terraform 1.6 and later</text><text x="591" y="54">BUSL, from HashiCorp</text></g>
    <g class="node node--ok"><rect x="421" y="100" width="340" height="60" rx="8" /><text x="591" y="122">OpenTofu 1.6 and later</text><text x="591" y="144">MPL 2.0, Linux Foundation</text></g>
  </svg>
  <figcaption>Both tools share one ancestor and diverge from version 1.5</figcaption>
</figure>

## Using them side by side

OpenTofu keeps the same language, the same `.tf` files, the same providers and the same workflow. The command is `tofu` instead of `terraform`. What a reader will notice in practice:

| Topic | Terraform | OpenTofu |
|---|---|---|
| command | `terraform` | `tofu` |
| provider registry | `registry.terraform.io` | `registry.opentofu.org`; the lock file records the address it used |
| licence | BUSL 1.1 | MPL 2.0 |
| new features | some arrive only here (actions, `terraform query`, Stacks and tight HCP Terraform integration) | some arrive only here (for example client-side state encryption) |
| version numbers | 1.17 at the time of writing | 1.12 at the time of writing; the version numbers are not aligned |

Because both evolve, a configuration that uses a feature unique to one tool will not run on the other. Configuration that sticks to the common core does, and that core is large: nearly everything in this course.

- Moving from Terraform up to 1.5 to OpenTofu is usually a matter of installing `tofu` and running `tofu init`. From a newer Terraform, read OpenTofu's migration notes first, because state and features have moved on.
- Pick one tool per project and pin its version, as the module on installation advised, so that the whole team and the pipeline use the same one.
- The examples in this course run on both unless they say otherwise. A few features that exist only in Terraform (actions, listing resources, Stacks) are marked where they come up.
- Terragrunt, covered in the last part of the course, wraps either tool.

> **Note:** terms such as "Terraform code" or ".tf files" are used for both tools. When the course says Terraform it means Terraform 1.17; where OpenTofu differs in a way you will hit, a short note says so.

> **Key idea:** the Community Edition CLI does the work, the paid editions add shared state, remote runs and policy around it, and OpenTofu is the MPL-licensed fork from version 1.5 that uses the same language and workflow.

---
title: "Stacks"
order: 8
level: automation
summary: "Terraform Stacks in HCP Terraform: components, deployments, providers and OIDC at stack level, auto-approve rules, passing data between stacks, and when a workspace is still the better tool."
topics: ["Stacks", "component", "deployment", "tfdeploy.hcl"]
takeaways:
  - "Stacks separate what to build (components wrapping modules) from how many copies to deploy (deployments), each with its own state."
  - "Stacks run only in HCP Terraform; they are not in the open-source CLI or OpenTofu."
  - "Providers are declared once at stack level and passed to components; modules inside cannot declare their own."
  - "References between components build a graph, and unknown values are deferred to a later step of the same run."
  - "Use separate stacks for things with different lifecycles, linked by `publish_output` and `upstream_input`."
---

## The problem Stacks solve

One configuration, many copies: dev, staging and production; two regions; ten customer accounts. With ordinary Terraform you have three poor ways to do this. Copy the directory (the copies drift apart), use workspaces or variable files over one root module (all copies share one pipeline and one blast radius), or write a tool around many workspaces (the dependencies between them are yours to order). Earlier modules showed the hand-made version; the Terragrunt sections later show another.

**Stacks** are HashiCorp's built-in answer, and a feature of HCP Terraform (not of the open-source CLI, and not of OpenTofu). A stack describes **what** the infrastructure is, once, and then **how many times** to deploy it, with a separate state for each copy.

> **Note:** Stacks run only in HCP Terraform. `terraform stacks` commands on your machine can initialise and validate a stack, but the plans and applies happen in the service. A stack also cannot be used with `-invoke` for actions; use triggers instead (the Actions section).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Anatomy of a Stack. Component files, ending in tfcomponent.hcl, declare components that wrap modules, plus providers and variables. A deployment file, ending in tfdeploy.hcl, declares deployments that each pass input values to the same components. Each deployment gets its own state: staging, production in eu-west and production in us-east.">
    <defs><marker id="stk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M258 70H318" marker-end="url(#stk-head)" />
    <path class="edge" d="M498 70H538" marker-end="url(#stk-head)" />
    <path class="edge" d="M498 70L538 140" marker-end="url(#stk-head)" />
    <path class="edge" d="M498 70L538 210" marker-end="url(#stk-head)" />
    <text class="edge-label" x="288" y="60">inputs</text>
    <g class="node node--muted"><rect x="1" y="30" width="256" height="80" rx="8" /><text x="129" y="58">*.tfdeploy.hcl</text><text x="129" y="84">deployment blocks</text></g>
    <g class="node node--proc"><rect x="320" y="30" width="177" height="80" rx="8" /><text x="408" y="58">*.tfcomponent.hcl</text><text x="408" y="84">components</text></g>
    <g class="node node--ok"><rect x="540" y="50" width="219" height="40" rx="8" /><text x="649" y="70">state: staging</text></g>
    <g class="node node--ok"><rect x="540" y="120" width="219" height="40" rx="8" /><text x="649" y="140">state: prod eu</text></g>
    <g class="node node--ok"><rect x="540" y="190" width="219" height="40" rx="8" /><text x="649" y="210">state: prod us</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="256" height="40" rx="8" /><text x="129" y="170">modules (your code)</text></g>
    <path class="edge" d="M257 170H408V112" marker-end="url(#stk-head)" />
  </svg>
  <figcaption>Components say what; deployments say how many times and with which values; every deployment has an isolated state</figcaption>
</figure>

## Files and blocks

A stack is a directory with two kinds of files, plus a version file.

| File | Contains | Purpose |
|---|---|---|
| `*.tfcomponent.hcl` | `component`, `provider`, `required_providers`, `variable`, `output`, `locals`, `removed` | what the stack is made of |
| `*.tfdeploy.hcl` | `deployment`, `deployment_group`, `deployment_auto_approve`, `identity_token`, `store`, `publish_output`, `upstream_input`, `locals` | how often, with what values, and who approves |
| `.terraform-version` | one version number | the Terraform version the stack needs |

A **component** wraps one top-level module: it names the `source`, passes `inputs`, and receives providers. Child modules inside it need no extra blocks. Components can use `for_each`, which is how one stack covers several regions.

Providers work differently from a normal root module. They are declared once at stack level, with arguments inside a `config` block, and handed to each component in a `providers` map. The modules that components call **cannot declare their own provider blocks.** The provider block can also use `for_each`, so one definition yields a configured provider per region.

```hcl
required_providers {
  aws = {
    source  = "hashicorp/aws"
    version = "~> 6.0"
  }
}

variable "regions" {
  type = set(string)
}

variable "role_arn" {
  type = string
}

variable "identity_token" {
  type      = string
  ephemeral = true
}

provider "aws" "by_region" {
  for_each = var.regions

  config {
    region = each.value

    assume_role_with_web_identity {
      role_arn           = var.role_arn
      web_identity_token = var.identity_token
    }
  }
}
```

```hcl
component "network" {
  for_each = var.regions

  source = "./modules/network"

  inputs = {
    region = each.value
  }

  providers = {
    aws = provider.aws.by_region[each.value]
  }
}

component "app" {
  for_each = var.regions

  source = "./modules/app"

  inputs = {
    vpc_id = component.network[each.value].vpc_id
  }

  providers = {
    aws = provider.aws.by_region[each.value]
  }
}
```

The references between components (`component.network[...].vpc_id`) build a dependency graph across the whole stack. If an input is not known yet because the thing it comes from is not created, the service **defers** that part of the plan and finishes it in a later step of the same run. That solves cases that need two applies in a normal workspace, such as creating a Kubernetes cluster and then objects inside it.

## Deployments

The deployment file is where the copies are made. Each `deployment` block is one copy, with its own inputs and its own state.

```hcl
identity_token "aws" {
  audience = ["aws.workload.identity"]
}

deployment_auto_approve "no_changes" {
  check {
    condition = context.plan.changes.total == 0
    reason    = "The plan changes resources, so a person must approve it."
  }
}

deployment_group "staging" {
  auto_approve_checks = [deployment_auto_approve.no_changes]
}

deployment "staging" {
  inputs = {
    regions        = ["eu-west-1"]
    role_arn       = "arn:aws:iam::111122223333:role/stacks-staging"
    identity_token = identity_token.aws.jwt
  }

  deployment_group = deployment_group.staging
}

deployment "production" {
  inputs = {
    regions        = ["eu-west-1", "us-east-1"]
    role_arn       = "arn:aws:iam::444455556666:role/stacks-production"
    identity_token = identity_token.aws.jwt
  }
}
```

Adding a copy is adding a block, and HCP Terraform plans it on the next run. Removing a component is done with a `removed` block, which makes the service clean up its resources properly instead of leaving them orphaned.

| Block | Role |
|---|---|
| `deployment` | one copy: input values, optionally a group |
| `deployment_group` | a set of deployments that share rules |
| `deployment_auto_approve` | a condition on the plan (for example "no changes at all"); when it holds the run applies without a person. An empty plan is approved by default |
| `identity_token` | has the service mint a signed token for OIDC, so no static cloud keys exist (the [OIDC module]({{ site.baseurl }}{% link _tf/16-04-credentials-in-ci.md %}) shows the cloud side) |
| `store` | reads a value from an HCP Terraform variable set |

The trust policy on the cloud side names the organization, project and stack in the token's subject, and can narrow it to one deployment or operation, so a role created for staging cannot be used by production. Rules on deployment groups (auto-approve, and options such as eager planning and failure tolerance) belong to some HCP Terraform plans only.

## Several stacks

A stack should be one system with one lifecycle. Networking and an application usually change at different speeds, so they get separate stacks, and data flows between them in the deployment files:

| Block | In stack | Does |
|---|---|---|
| `publish_output` | the producer | exposes a value of a deployment to other stacks in the same project |
| `upstream_input` | the consumer | reads that value as an input; creates a dependency |

When a published value changes, the service triggers runs in the stacks that consume it. The consumer can only see stacks in the same project, and the producer must have applied once before others can read it. This is the stack-level form of "read the outputs of another state" from the Backends section, with the ordering managed for you.

## Limits

| Limit | Value |
|---|---|
| deployments per stack | 20 |
| components per stack | 100 |
| resources per stack | 10,000 |
| upstream stacks one stack can read | 20 |
| downstream stacks that can read one stack | 25 |

Stacks are also not available on the legacy team plans of HCP Terraform.

## Stack or workspace

Workspaces and stacks live side by side in a project. Use the one that fits the shape of the problem.

| Choose | When |
|---|---|
| **a workspace** (or a pipeline from this section) | one state, a different state per directory, no repetition; you want OpenTofu or the open-source CLI; the setup is small |
| **a stack** | the same infrastructure repeated across environments, regions or accounts; components with a strict order; you already run HCP Terraform and want one place to roll a change through every copy |

The open-source answer to "many copies of one configuration, with the ordering handled" is Terragrunt, which the next part of the course covers. It runs anywhere and does not need a service, at the cost of running the pipeline yourself, which is what the first six modules of this section described.

> **Key idea:** A Stack separates what to build (components over modules) from how many times (deployments), gives every deployment its own state and OIDC identity, and orders them with a dependency graph. It is an HCP Terraform feature: it removes copy-and-paste for multi-environment setups, but ties you to the service.

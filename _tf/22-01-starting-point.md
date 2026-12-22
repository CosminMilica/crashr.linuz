---
title: "Starting point"
order: 1
level: tg-in-practice
summary: "The start of the journey: one root module and one state for everything, the running example used in the whole section, and the eight-step path out."
topics: ["terralith", "blast radius", "state", "running example"]
takeaways:
  - "Teams grow into a terralith rather than choose one; one root and one state is the right start but a bad destination."
  - "The journey has eight steps, each a refactor you can review and apply alone without recreating anything."
  - "Random resources stand in for stateful ones: if one is replaced its value changes, like a database losing its data."
  - "The fix is giving every unit of risk its own state: first per environment, then per component."
  - "Terraform can split states alone; Terragrunt removes the boilerplate and runs the many states in order."
---

## A story with eight steps

Most teams do not choose a **terralith** (a *terra*form *monolith*): one root module, one state file, every resource in it. They grow into it. The first version of the infrastructure is one directory, and it works well. Then a database arrives, a second environment, a queue, a role for the new service, and nobody ever splits the state.

This section walks the whole path from that single directory to a Terragrunt repository, one small, safe step at a time. Every step leaves the infrastructure exactly as it was (except the step that adds a second environment), so each one is a refactoring you can review and apply on its own. The steps:

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 274" role="img" aria-label="Eight stages in two rows. Row one: 1 one root with 1 state; 2 modules with 1 state; 3 two environments with 1 state, marked as the risky stage; 4 a root per environment with 2 states. Row two: 5 Terragrunt with 2 states; 6 a unit per component with 8 states; 7 stacks with 8 states; 8 the final layout with 8 states.">
    <defs><marker id="tl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="6" width="160" height="84" rx="10" /><text x="81" y="28">1 one root</text><text x="81" y="52">1 state</text><text x="81" y="76">plain tofu</text></g>
    <g class="node node--muted"><rect x="195" y="6" width="160" height="84" rx="10" /><text x="275" y="28">2 modules</text><text x="275" y="52">1 state</text><text x="275" y="76">moved</text></g>
    <g class="node node--call"><rect x="389" y="6" width="160" height="84" rx="10" /><text x="469" y="28">3 two envs</text><text x="469" y="52">1 state</text><text x="469" y="76">copy a module</text></g>
    <g class="node node--proc"><rect x="583" y="6" width="160" height="84" rx="10" /><text x="663" y="28">4 root per env</text><text x="663" y="52">2 states</text><text x="663" y="76">pull, push</text></g>
    <g class="node node--proc"><rect x="1" y="176" width="160" height="84" rx="10" /><text x="81" y="198">5 Terragrunt</text><text x="81" y="222">2 states</text><text x="81" y="246">include</text></g>
    <g class="node node--proc"><rect x="195" y="176" width="160" height="84" rx="10" /><text x="275" y="198">6 per component</text><text x="275" y="222">8 states</text><text x="275" y="246">dependency</text></g>
    <g class="node node--ok"><rect x="389" y="176" width="160" height="84" rx="10" /><text x="469" y="198">7 stacks</text><text x="469" y="222">8 states</text><text x="469" y="246">values</text></g>
    <g class="node node--ok"><rect x="583" y="176" width="160" height="84" rx="10" /><text x="663" y="198">8 final layout</text><text x="663" y="222">8 states</text><text x="663" y="246">pull, push</text></g>
    <path class="edge" d="M162 48H193" marker-end="url(#tl-head)" />
    <path class="edge" d="M356 48H387" marker-end="url(#tl-head)" />
    <path class="edge" d="M550 48H581" marker-end="url(#tl-head)" />
    <path class="edge" d="M663 91V133H81V174" marker-end="url(#tl-head)" />
    <path class="edge" d="M162 218H193" marker-end="url(#tl-head)" />
    <path class="edge" d="M356 218H387" marker-end="url(#tl-head)" />
    <path class="edge" d="M550 218H581" marker-end="url(#tl-head)" />
  </svg>
  <figcaption>The eight stages; the middle line of each box counts the state files, the last line names the main tool of the step</figcaption>
</figure>

| Module | Steps | What you learn |
|---|---|---|
| This one | 1 | the starting point and the example |
| Refactor with moved | 2, 3 | modules and a second environment, without recreating anything |
| One root per environment | 4 | splitting a state with Terraform alone |
| Adding Terragrunt | 5 | a `terragrunt.hcl` per environment and one shared `root.hcl` |
| State per component | 6 | one unit per component and `dependency` blocks |
| Stacks and the final layout | 7, 8 | stacks that generate the units, and the last state move |

After that, two modules cover what a real repository looks like and how to run it in CI.

## The example

The original guide deploys a small web application on AWS: a function, a bucket for images and a table for votes. Here the same shape is built from stand-ins that need no cloud account, so you can run every command yourself. Four components, wired like the real thing:

| Component | Stand-in | Role in the story |
|---|---|---|
| `assets` | a `random_pet` | the stateful bucket: rarely changes, must never be recreated by accident |
| `table` | a `random_id` | the stateful table: the same |
| `role` | a `terraform_data` | reads the names of `assets` and `table`: depends on both |
| `app` | a `terraform_data` | uses the role: changes all the time |

The random resources are a good stand-in for stateful things on purpose: if one is replaced, its value changes, just as a replaced database loses its data. If you want to follow along, you need `tofu` (or `terraform`) and, from step 5 on, `terragrunt`, plus a Git repository for the later steps. Nothing else.

## Step 1: everything in one root

This is what you write when you only want it to work. The whole configuration is one directory:

```
live/
├── main.tf
├── outputs.tf
├── variables.tf
├── versions.tf
└── terraform.tfvars
```

`versions.tf` pins the tools and keeps the state outside the directory. A local backend stands in for a bucket:

```hcl
terraform {
  required_version = ">= 1.10"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "3.8.1"
    }
  }

  backend "local" {
    path = "../state/terraform.tfstate"
  }
}
```

`main.tf` holds all four components:

```hcl
resource "random_pet" "assets" {
  length    = 2
  prefix    = var.env
  separator = "-"
}

resource "random_id" "table" {
  prefix      = "${var.env}-table-"
  byte_length = 4
}

resource "terraform_data" "role" {
  input = {
    name   = "${var.env}-role"
    reads  = random_pet.assets.id
    writes = random_id.table.id
  }
}

resource "terraform_data" "app" {
  input = {
    name = "${var.env}-app"
    role = terraform_data.role.output.name
  }
}
```

`variables.tf` declares `env` (a string), `terraform.tfvars` sets it to `"prod"`, and `outputs.tf` prints `terraform_data.app.output`. Apply it:

```
$ tofu init
$ tofu apply -auto-approve
Apply complete! Resources: 4 added, 0 changed, 0 destroyed.

Outputs:

app = {
  "name" = "prod-app"
  "role" = "prod-role"
}
```

Nothing is wrong with this. For one small service in one environment it is the right amount of structure. The trouble comes with growth.

## Why it is a starting point and not a home

The Why Terragrunt section lists what a terralith costs: slow plans, one lock for everybody, noise, no way to split access. Two of those matter most for this journey. First, one state means one blast radius: a `tofu destroy` or a wrong `-target` has the whole estate in range. Second, once both environments live in that state (step 3), a plan meant for `dev` can touch `prod`, and the only safeguard is a human reading a long plan carefully. People read plans well for a long time, and then once badly.

The structural answer is to give every unit of risk its own state, so that the directory you are standing in decides what you can break. The path gets there in two moves: first one state per environment (steps 4 and 5), then one per component (step 6). Terragrunt is not what makes the split possible, since Terraform can do it alone, as step 4 shows. It removes the boilerplate that the split creates and runs the many states in the right order.

> **Note:** each step has costs as well as gains, and the section says so at every step. A directory per component is not always right. A small team with one environment can stop at step 2 and be fine.

> **Key idea:** one root and one state are the right start and a bad destination: the cure for growth is smaller states, reached by refactors that never recreate anything, and this section walks every one of them.

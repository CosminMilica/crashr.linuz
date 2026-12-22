---
title: "Platforms"
order: 7
level: automation
summary: "Build the pipeline yourself or use a platform: what Atlantis-style tools and HCP Terraform add, how the cloud block and CLI-driven runs work, and how to choose."
topics: ["HCP Terraform", "cloud block", "workspaces", "Atlantis"]
takeaways:
  - "A platform runs the same plan-review-apply loop for you, adding state, queues, policy, credentials and an audit trail."
  - "Judge platforms by where runs execute, who holds cloud credentials, OpenTofu support, locking, cost and how hard it is to leave."
  - "The `cloud` block connects a directory to HCP Terraform workspaces by `name`, `tags` or `project`."
  - "In CI, the token is the variable `TF_TOKEN_app_terraform_io`, with dots in the hostname turned into underscores."
  - "Script your own pipeline while it is a few scripts; move to a platform when states, policy or audit needs outgrow it."
---

## What you rebuild by hand

The first six modules assemble a Terraform pipeline from a CI system and a few scripts. It works, and many teams stop there. But the list of things you maintain grows with every state you add.

| Need | In a hand-built pipeline | In a platform |
|---|---|---|
| plan on pull request, comment the result | workflow + script + token to comment | built in |
| apply with approval | environment rules, artifacts, retries | per-workspace setting |
| serialise runs per state | concurrency groups | a run queue per workspace |
| state storage and locking | a bucket, a lock, access rules | included |
| cloud credentials | OIDC roles you create and trust | dynamic credentials configured per workspace |
| policy on plans | scripts, OPA, a policy repository | policy sets with enforcement levels |
| drift detection | a scheduled workflow per state | scheduled health checks |
| who ran what, when | CI logs, retention you configure | a run history per workspace |
| private module registry | Git tags, or a registry you host | built in |

Nothing in the right column is magic: it is the same plan, review and apply loop, run for you, with a UI and a permission model on top. The question is whether running that yourself is the best use of your time.

## Three kinds of option

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Terraform as a service</span><span class="stack-mode">HCP Terraform, Terraform Enterprise</span></div>
    <ul><li>Runs, state, locking, variables, policy, registry and a UI in one product. Terraform Enterprise is the self-hosted form of the same product.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Terraform automation tools</span><span class="stack-mode">Spacelift, env0, Scalr and similar</span></div>
    <ul><li>Commercial platforms built around Terraform and OpenTofu: plan and apply workflows, policy, stacks of dependent states, drift handling. They bring their own runners and permission model.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Pull request automation</span><span class="stack-mode">Atlantis</span></div>
    <ul><li>A server you host that listens to pull requests, runs the commands and replies by comment (<code>atlantis plan</code>, <code>atlantis apply</code>). It locks the directory while a plan is open. It is a small, open-source layer on top of your own backend and credentials.</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Your CI system</span><span class="stack-mode">GitHub Actions, GitLab CI, Jenkins</span></div>
    <ul><li>Everything above is yours to write. Most flexible, most work, cheapest at small scale.</li></ul>
  </div>
  <figcaption>From most managed at the top to most hand-made at the bottom</figcaption>
</figure>

The products change quickly, so judge them on the questions below, not on a feature list from a particular year.

| Question | Why it decides |
|---|---|
| Where do runs execute, and with what network access? | private resources need a runner inside your network; a hosted runner may not reach them |
| Who holds the cloud credentials? | a platform that stores keys is a bigger target than one that uses OIDC or runs on your runners |
| Does it support OpenTofu as well as Terraform? | the two have diverged; if you may switch, check |
| How does it lock and queue? | one run per state, in order, with a visible queue |
| What does it cost at your size? | usually priced per managed resource, per run or per user; compare with the engineer time you spend now |
| How hard is it to leave? | state and code stay standard Terraform; platform settings (variables, policies) do not |

## HCP Terraform and the CLI

HCP Terraform keeps your state and runs your plans and applies in its own environment, and the CLI can drive it. The link is the `cloud` block inside `terraform`:

```hcl
terraform {
  required_version = "~> 1.17.0"

  cloud {
    organization = "example-org"

    workspaces {
      project = "networking"

      tags = {
        layer = "networking"
      }
    }
  }
}
```

`terraform init` then connects the directory to every workspace in that project with the matching tags. After that, `terraform plan` and `terraform apply` are **CLI-driven runs**: the CLI uploads your configuration, the run executes remotely, and the log streams back to your terminal. A workspace can also be set to local execution, in which case the platform is only a state backend.

| `workspaces` setting | Links the directory to |
|---|---|
| `name` | exactly one existing workspace |
| `tags` | all workspaces with those tags (a map of strings, or a list of key-only tags in older versions) |
| `project` | narrows tags or name to one project |

The details that matter for automation:

| Detail | What to know |
|---|---|
| **Token** | `terraform login` stores a user token on a laptop. In CI, give the job an environment variable named `TF_TOKEN_` plus the hostname with dots turned to underscores: `TF_TOKEN_app_terraform_io` |
| **Settings from the environment** | `TF_CLOUD_ORGANIZATION`, `TF_CLOUD_HOSTNAME`, `TF_CLOUD_PROJECT` and `TF_WORKSPACE` fill the block when it omits them, so one configuration can serve several organizations or pipelines. An empty `cloud {}` block must still exist |
| **Workspace names** | names are unique per organization and are plain names, not the CLI workspaces of a backend. The `prefix` argument is not supported; select a workspace by its full name |
| **What is uploaded** | the whole working directory, except `.git/` and `.terraform/` (modules excepted). Add a `.terraformignore` at the root, with `.gitignore` rules, to exclude more |
| **Version match** | commands that change state locally need your CLI version to be compatible with the workspace's Terraform version. `-ignore-remote-version` overrides the check; avoid it, because it can leave a workspace that cannot run |
| **Moving from `backend "remote"`** | replace the block with `cloud`; the same workspaces keep working |

> **Note:** the environment variables hold credentials and run in CI, so protect them like any other secret. Do not print them, and keep the token's team permissions to what the pipeline needs.

## How the pieces map

HCP Terraform renames the ideas of this section, but they are the same ideas.

| This section | In HCP Terraform |
|---|---|
| a state and the pipeline that runs it | a **workspace** |
| plan on a pull request | a **speculative plan** from the VCS integration; it cannot be applied |
| apply on merge, with approval | a run on the main branch, with auto-apply on or off |
| OIDC roles for plan and apply | dynamic provider credentials, set per workspace |
| `TF_VAR_` secrets | workspace variables, marked sensitive, or shared variable sets |
| the policy gate | policy sets with the three enforcement levels |
| directory layout of many states | **projects** that group workspaces and share permissions |
| a shared module repository | the private registry |

The adoption path that HashiCorp describes has the same order as this section: start with version control and modules, then remote state with locking, reviews and a pipeline, then policy, and finally ownership boundaries and several accounts. A platform helps most from the third step.

## Choosing

| Situation | Reasonable choice |
|---|---|
| one team, a handful of states, comfortable with CI | scripts in your CI, as in this section |
| several teams, pull request workflow is what people want, you can host a service | Atlantis in front of your own backend |
| many states, policy, audit and self-service matter, you would rather pay than build | HCP Terraform, Terraform Enterprise or a competing platform |
| OpenTofu everywhere | check platform support first; a CI pipeline always works |

Whatever you pick, the rules of this section remain yours: no long-lived keys, plan separated from apply, one writer per state, review of the plan, and policy before apply. The platform only decides who runs them.

> **Key idea:** A platform is the same plan-review-apply pipeline run for you, plus state, queues, policy and an audit trail. Build it yourself while it is a few scripts; move to a platform when the maintenance, the number of states or the audit needs outgrow them.

---
title: "Pipeline shape"
order: 1
level: automation
summary: "The usual shape of a Terraform pipeline: plan on the pull request, review the plan, apply from the main branch, one pipeline per state, applies one at a time."
topics: ["plan on PR", "apply on merge", "concurrency", "one state per pipeline"]
takeaways:
  - "Check on every pull request (`fmt`, `init`, `validate`, `plan`), review the plan, then plan again and apply on main."
  - "The pull request plan is advice; the apply stage applies the saved plan from main, and a stale state makes it refuse."
  - "Plan jobs use `cancel-in-progress: true`; apply jobs use `false`, because killing an apply half-way loses track of resources."
  - "One pipeline per state: smaller root modules give smaller plans, separate locks and narrower credentials."
---

## Why automate

Running `terraform apply` from a laptop works for one person. With a team it breaks in familiar ways: two people apply at once, someone applies code that was never reviewed, a laptop has a different provider version or a stale checkout, and nobody can say afterwards who changed what. A pipeline fixes these by making one place, with one set of credentials and one tool version, responsible for every change.

The general ideas (review, build once, protected branches, deploy gates) are in the [CI/CD course]({{ site.baseurl }}{% link _cicd/14-01-pipeline-map.md %}). This section is about what is specific to Terraform: the change is described by a **plan**, the plan needs a human reader, and the thing being changed (the state) can only take one writer at a time.

## The loop

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="A Terraform pipeline in five steps. A pull request triggers a plan job that runs format check, validate and plan, and posts the plan. A reviewer reads the plan. After the merge, a job on the main branch plans again and applies the saved plan, waiting for an approval if the environment requires one. The plan job reads the state backend, the apply job locks and writes it.">
    <defs><marker id="shape-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 40H168" marker-end="url(#shape-head)" />
    <path class="edge" d="M308 40H336" marker-end="url(#shape-head)" />
    <path class="edge" d="M476 40H504" marker-end="url(#shape-head)" />
    <path class="edge" d="M644 40H672" marker-end="url(#shape-head)" />
    <path class="edge" d="M238 62V158" stroke-dasharray="6 5" marker-end="url(#shape-head)" />
    <path class="edge" d="M714 62V158H494" marker-end="url(#shape-head)" />
    <text class="edge-label" x="268" y="110">read</text>
    <text class="edge-label" x="600" y="146">lock, write</text>
    <g class="node node--muted"><rect x="1" y="20" width="138" height="40" rx="8" /><text x="70" y="40">pull request</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="138" height="40" rx="8" /><text x="239" y="40">plan job</text></g>
    <g class="node node--call"><rect x="338" y="20" width="138" height="40" rx="8" /><text x="407" y="40">review</text></g>
    <g class="node node--muted"><rect x="506" y="20" width="138" height="40" rx="8" /><text x="575" y="40">merge</text></g>
    <g class="node node--ok"><rect x="674" y="20" width="85" height="40" rx="8" /><text x="716" y="40">apply</text></g>
    <g class="node node--muted"><rect x="170" y="160" width="324" height="40" rx="8" /><text x="332" y="180">state backend (remote, locked)</text></g>
  </svg>
  <figcaption>The pull request gets a plan to read; only the main branch is allowed to apply</figcaption>
</figure>

| Stage | Trigger | What runs | Result |
|---|---|---|---|
| **Check** | every push to a pull request | `fmt -check`, `init`, `validate`, then `plan` | the plan, posted as a comment or job summary |
| **Review** | a person | reads the plan next to the diff | approval, or questions |
| **Apply** | push to the main branch | `plan` again, then `apply` of that plan | changed infrastructure, a new state version |

The plan on the pull request is **advice, not a contract.** By the time the change merges, another pull request may have landed, or the cloud may have drifted. That is why the apply stage plans again on the main branch and applies the file that this plan produced. [Saved plans]({{ site.baseurl }}{% link _tf/08-03-saved-plans.md %}) explains the stale-plan check that makes this safe: if the state moves between the plan and the apply, Terraform refuses and the job fails instead of doing something unreviewed.

If your process needs a person to look at the apply-time plan too, put an approval between the two steps (a protected environment on GitHub, a manual job on GitLab) and keep the plan file as an artifact so the approver sees the same thing that will run.

## Two small scripts

Keep the Terraform commands in scripts that the pipeline calls, so that a person can run exactly what the pipeline runs.

```shell
#!/bin/sh
set -eu

export TF_IN_AUTOMATION=1
export TF_INPUT=0

cd "$1"
terraform fmt -check -recursive
terraform init -lockfile=readonly
terraform validate
terraform plan -lock-timeout=5m -out=tfplan
terraform show -no-color tfplan > plan.txt
```

```shell
#!/bin/sh
set -eu

export TF_IN_AUTOMATION=1
export TF_INPUT=0

cd "$1"
terraform init -lockfile=readonly
terraform apply -lock-timeout=5m tfplan
```

Run against a small configuration, the first script ends with `Plan: 2 to add, 0 to change, 0 to destroy.` and leaves `tfplan` and `plan.txt` next to the code; the second ends with `Apply complete! Resources: 2 added, 0 changed, 0 destroyed.` and does not ask anything, because handing over a plan file is the approval. The meaning of `TF_IN_AUTOMATION`, `-lockfile=readonly` and the other flags is in the next module.

## The workflow file

Here is the skeleton in GitHub Actions. Only the parts that matter for Terraform are shown.

```yaml
{% raw %}name: infra

on:
  pull_request:
    paths: ["live/**"]
  push:
    branches: [main]
    paths: ["live/**"]

permissions:
  contents: read

jobs:
  plan:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    concurrency:
      group: plan-${{ github.ref }}
      cancel-in-progress: true
    steps:
      - uses: actions/checkout@v4
      - run: ./ci/plan.sh live
      - run: cat live/plan.txt >> "$GITHUB_STEP_SUMMARY"

  apply:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: production
    concurrency:
      group: apply-live
      cancel-in-progress: false
    steps:
      - uses: actions/checkout@v4
      - run: ./ci/plan.sh live
      - run: ./ci/apply.sh live{% endraw %}
```

Four details carry the safety:

| Detail | Why |
|---|---|
| `paths:` filter | a change in `docs/` does not take the state lock or call the cloud |
| plan job: `cancel-in-progress: true` | a newer push makes the older plan useless, so cancel it; plans change nothing |
| apply job: `cancel-in-progress: false` | killing an apply half-way leaves resources created but not recorded; queue the next run instead |
| `environment: production` | where reviewers, wait timers and environment-scoped credentials are configured |

Pin the actions by commit SHA, as the [CI/CD course]({{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %}) explains; the tags above keep the example short. The job above plans and applies in one job, so the plan file never leaves the runner. If you add an approval step between two jobs, upload `tfplan` as an artifact and download it in the apply job, and treat it as a secret (the next modules come back to this).

## One pipeline per state

A pipeline's unit of work is one **state**: one backend key, one root module, one lock. Everything in that state is planned and applied together, so its size sets how long a run takes and how much one mistake can damage.

| Layout | Effect |
|---|---|
| one root module for everything | every pull request plans every resource; one lock for the whole company; a typo can touch production |
| one root module per environment and layer (network, data, apps) | smaller plans, parallel runs, narrower credentials; dependencies between them need an order |
| a matrix job over the directories that changed | one workflow, many states; each gets its own lock and its own concurrency group |

Splitting states, and passing values between them, are covered in the Backends and Modules sections. Terragrunt, in the last sections, automates the "many small states" layout, including the ordering.

> **Note:** serialise applies per state with the concurrency group, even though the state lock already refuses a second writer. The lock makes the late job fail; the concurrency group makes it wait and then succeed, which is what you want from a merge queue.

> **Key idea:** A Terraform pipeline plans on every pull request for a human to read, then plans again and applies on the main branch, one run at a time per state. The plan on the pull request is advice; the saved plan that is applied is the contract.

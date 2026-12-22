---
title: "Terragrunt in CI"
order: 8
level: tg-in-practice
summary: "Plan the units a pull request changes, apply what a merge changed, in dependency order and with two different roles, and look for drift on a schedule."
topics: ["--filter-affected", "plan on PR", "apply on merge", "drift"]
takeaways:
  - "On a pull request, `terragrunt run --all --filter-affected` plans only the units Git says changed, plus users of an edited module."
  - "Git filters need full history (`fetch-depth: 0`) and a remote backend keyed by `path_relative_to_include()`, not the checkout."
  - "After merge, apply `[HEAD^...HEAD]`; a removed unit is destroyed only with `--filter-allow-destroy`."
  - "Use a read-only plan role for pull requests and an apply role only for main, tied to the OIDC `sub` claim."
  - "A scheduled `run --all -- plan -refresh-only -detailed-exitcode` is the drift check; set `TG_NON_INTERACTIVE` so nothing hangs."
---

## The same pipeline, with a different unit of work

A pipeline for a repository of many states has the same shape as any infrastructure pipeline: plan on the pull request so reviewers see the effect, apply on merge so the main branch is what is deployed, and a scheduled run that looks for drift. The CI/CD course covers [pipelines]({{ site.baseurl }}{% link _cicd/01-06-a-good-pipeline.md %}) and [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}), and the Terraform in automation section covers non-interactive runs, plan files and policy gates for a single root. This module only adds what is different when the repository holds dozens of units:

| Problem with many units | What Terragrunt gives the pipeline |
|---|---|
| a change touches two units out of forty: plan only those | Git-aware filters |
| the units depend on each other | runs in dependency order, destroys in reverse |
| one `terraform` per unit is not one command | `run --all` with one summary and exit code |
| a removed unit must be destroyed | a plan for removed units, from the old commit |

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 254" role="img" aria-label="Three lanes. A pull request starts the plan job with the plan role, which runs run --all with the affected filter and plan and posts the result. A merge to main starts the apply job with the apply role, which runs run --all with the filter from the previous commit to HEAD and apply. A schedule starts the drift job with the plan role, which runs run --all plan with detailed exit code and no filter.">
    <defs><marker id="ci-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="6" width="190" height="62" rx="10" /><text x="96" y="30">pull request</text><text x="96" y="54">opened, pushed</text></g>
    <g class="node node--proc"><rect x="234" y="6" width="210" height="62" rx="10" /><text x="339" y="30">plan job</text><text x="339" y="54">plan role</text></g>
    <g class="node node--ok"><rect x="487" y="6" width="256" height="62" rx="10" /><text x="615" y="30">--filter-affected</text><text x="615" y="54">plan, saved, shown</text></g>
    <g class="node node--muted"><rect x="1" y="94" width="190" height="62" rx="10" /><text x="96" y="118">merge to main</text><text x="96" y="142">one new commit</text></g>
    <g class="node node--call"><rect x="234" y="94" width="210" height="62" rx="10" /><text x="339" y="118">apply job</text><text x="339" y="142">apply role</text></g>
    <g class="node node--ok"><rect x="487" y="94" width="256" height="62" rx="10" /><text x="615" y="118">[HEAD^...HEAD]</text><text x="615" y="142">apply, in order</text></g>
    <g class="node node--muted"><rect x="1" y="182" width="190" height="62" rx="10" /><text x="96" y="206">schedule</text><text x="96" y="230">every night</text></g>
    <g class="node node--proc"><rect x="234" y="182" width="210" height="62" rx="10" /><text x="339" y="206">drift job</text><text x="339" y="230">plan role</text></g>
    <g class="node node--ok"><rect x="487" y="182" width="256" height="62" rx="10" /><text x="615" y="206">run --all, no filter</text><text x="615" y="230">plan -detailed-exitcode</text></g>
    <path class="edge" d="M192 37H232" marker-end="url(#ci-head)" />
    <path class="edge" d="M445 37H485" marker-end="url(#ci-head)" />
    <path class="edge" d="M192 125H232" marker-end="url(#ci-head)" />
    <path class="edge" d="M445 125H485" marker-end="url(#ci-head)" />
    <path class="edge" d="M192 213H232" marker-end="url(#ci-head)" />
    <path class="edge" d="M445 213H485" marker-end="url(#ci-head)" />
  </svg>
  <figcaption>Three triggers, two roles: reading is allowed everywhere, changing only after a merge</figcaption>
</figure>

## Plan what changed

Running a plan in all forty units on every pull request is slow and noisy. The flag `--filter-affected` selects the units that differ between the default branch and `HEAD`, and `run --all` runs the command in them:

```
$ terragrunt run --all --filter-affected --filter-allow-destroy --non-interactive -- plan
```

It is shorthand for the Git filter `[main...HEAD]`, with the default branch detected for you (the Dependencies & stacks section covers filters, graph expressions and the worktree mechanics). What counts as changed is wider than the unit's own file:

| Change in the branch | Units selected |
|---|---|
| a unit file or stack file edited | that unit, or every unit the stack generates or changes |
| a unit added to a stack | the new unit |
| a local module under `catalog/modules` edited | every unit whose `source` points at it |
| a unit or stack removed | the removed units, planned as a destroy when `--filter-allow-destroy` is given (see below) |
| a file outside every unit | none |

The third row is easy to miss and is the right behaviour: a template change must be planned in every environment that uses it. Terragrunt tracks the files a unit reads, and a unit that points at a local module reads that module's `.tf` and `.hcl` files.

The filter compares Git references, so the job needs history. In GitHub Actions that means `fetch-depth: 0` on the checkout, because the default shallow clone has no `main` to compare to. Commit the `.terragrunt-filters` file from the previous module so that the catalog templates are left out of the run.

Terragrunt does the comparison in temporary Git worktrees of the two references. That has a consequence for state, and it is the main thing to get right:

> **Note:** a unit planned from a worktree runs in a different directory from your checkout. A state location built from the checkout path (a local `path = "${get_repo_root()}/state/..."`) points somewhere else there, and a removed unit looks as if it had nothing to destroy. Key the state by `path_relative_to_include()` in a remote backend (an S3 key, a bucket in GCS), which does not depend on where the files are. The docs recommend remote state for any use of Git filters.

## Show the plan

Reviewers read plans on the pull request, so save them where a later step can find them:

```
$ terragrunt run --all --filter-affected --filter-allow-destroy --non-interactive \
    --out-dir "$RUNNER_TEMP/plans" --json-out-dir "$RUNNER_TEMP/plans" -- plan
```

`--out-dir` writes one binary plan per unit and `--json-out-dir` the same plan as JSON, in a tree that mirrors the unit paths:

```
plans/live/dev/.terragrunt-stack/assets/tfplan.tfplan
plans/live/dev/.terragrunt-stack/assets/tfplan.json
```

Upload them as artifacts, or turn the JSON into a comment or a policy check (the Terraform in automation section shows the gate). A report file adds one line per unit, with the result and the duration, which is handy for a summary:

```
$ terragrunt run --all --report-file report.json --report-format json -- plan
```

Running `apply` with the same `--out-dir` applies exactly the saved plans, and fails for a unit that has none. That is the strict form, "apply what was reviewed"; it only makes sense when the apply happens on the same commit as the plan and nothing has changed in the state in between.

## Apply what the merge changed

After the merge the default branch has no difference from itself, so `--filter-affected` would select nothing. The apply job instead compares the new commit with its parent:

```
$ terragrunt run --all --filter '[HEAD^...HEAD]' --filter-allow-destroy \
    --non-interactive -- apply
```

(with squash merges, the usual setting for a trunk-based repository, `HEAD^` is the previous state of the branch.) `run --all` applies the dependencies of a unit before the unit, and a failure stops the units that depend on the failed one. This is what you would otherwise script by hand, and with mock outputs allowed only for `validate` and `plan`, an apply can never run with pretend values.

**Destroys.** A unit that a commit removes is, in Terragrunt's terms, orphaned. A Git-aware run handles it as a destroy, in the worktree of the old commit, because that is where its configuration still exists. Without `--filter-allow-destroy` the run only warns that the unit is excluded and does nothing for it. That makes the flag a deliberate choice for each job: give it to the plan job, so that the pull request shows "N to destroy" in plain sight, and decide whether the apply job may use it too. Leave it out there if you want deletions to stay a manual step. A removed unit with real data deserves a person's look at the plan before the merge either way.

> **Note:** a Git filter sees only what changed in files. If a stack builds its list of units from an environment variable, or any input outside the repository, changing that input changes no file, and the units that disappear are not found. Destroy those by hand.

## Two roles, one trust boundary

The plan job only reads, and the apply job changes. Give them different cloud roles, and let the OIDC token decide which a job may assume: the plan role can be assumed by any pull request of the repository, the apply role only by the main branch. The Terraform in automation section and the [OIDC module]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) explain the mechanism. For AWS the difference is one condition on the token's `sub` claim:

| Role | Trusts the `sub` claim | Permissions |
|---|---|---|
| plan | `repo:acme/infra:*` | read the cloud, read and lock the state |
| apply | `repo:acme/infra:ref:refs/heads/main` | create, change and delete resources |

Then branch protection on `main` is infrastructure protection: whoever cannot push to `main` or bypass its required checks cannot get the apply role either. Note that the plan role runs the code of the pull request's author, so keep it strictly read-only.

## A workflow

All of it in one GitHub Actions file. The tool versions come from the pinned `mise.toml`, and the account id is a placeholder:

```yaml
{% raw %}name: infra

on:
  pull_request:
    paths: ["live/**", "catalog/**", ".terragrunt-filters"]
  push:
    branches: [main]
  schedule:
    - cron: "17 5 * * *"

permissions:
  contents: read
  id-token: write

env:
  TG_NON_INTERACTIVE: "true"
  TG_NO_COLOR: "true"

jobs:
  plan:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: jdx/mise-action@v2
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/infra-plan
          aws-region: eu-west-1
      - run: terragrunt run --all --filter-affected --filter-allow-destroy --out-dir "$RUNNER_TEMP/plans" -- plan
      - uses: actions/upload-artifact@v4
        with:
          name: plans
          path: ${{ runner.temp }}/plans

  apply:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: production
    concurrency: infra-apply
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: jdx/mise-action@v2
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/infra-apply
          aws-region: eu-west-1
      - run: terragrunt run --all --filter '[HEAD^...HEAD]' --filter-allow-destroy -- apply

  drift:
    if: github.event_name == 'schedule'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: jdx/mise-action@v2
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/infra-plan
          aws-region: eu-west-1
      - run: terragrunt run --all -- plan -refresh-only -detailed-exitcode -lock-timeout=5m{% endraw %}
```

Points worth a second look:

- `TG_NON_INTERACTIVE` is the environment form of `--non-interactive`: it answers Terragrunt's confirmation prompts. A pipeline without it hangs or fails at the first destructive command.
- `concurrency: infra-apply` queues applies one after the other. Two merges in quick succession must not run two applies on the same states at the same time (the state lock would stop them anyway, with a failure instead of a wait).
- `environment: production` on the apply job is what the apply role's trust policy can match on and where required approvals go. Use the form of the `sub` claim that matches how you gate it.
- Pin the actions to commit hashes in a real repository; see [third-party actions and pinning]({{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %}).

## Drift

The drift job needs no filter and no history: it looks at every unit as it is deployed. `plan -refresh-only -detailed-exitcode` exits `0` when the real world matches the state and `2` when it does not, and `run --all` passes a non-zero exit code on, so the job fails in the CI system's normal way and the failure notification does the alerting:

```
$ terragrunt run --all -- plan -refresh-only -detailed-exitcode
$ echo $?
0
```

Run it with the plan role, at an odd minute, and read what to do with a finding in the drift module of the Terraform in automation section.

## Or let a product do it

The pipeline above is a few dozen lines, and you own it. Gruntwork sells the same pattern as a product (Terragrunt Scale, with Pipelines): GitHub workflows that plan on a pull request, post the plan as a comment, apply on merge, create the OIDC provider and the two roles for you, and configure which units use which account by path. If you would rather not maintain a workflow, that is its use. Everything it does is built from the commands in this module.

> **Key idea:** a Terragrunt pipeline selects units by what Git says changed (`--filter-affected` on the pull request, `[HEAD^...HEAD]` after the merge), runs them in dependency order with a plan role first and an apply role only on the main branch, and checks everything for drift on a timer; keep state keys independent of the checkout path.

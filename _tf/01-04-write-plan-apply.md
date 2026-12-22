---
title: "Write, plan, apply"
order: 4
level: what-is-terraform
summary: "The core workflow for one person and for a team: how write, plan and apply change when more people, a pipeline and review are involved."
topics: ["workflow", "saved plan", "speculative plan", "review"]
takeaways:
  - "Every change is write, plan, apply; the first two are free and safe, only apply changes real things."
  - "`terraform plan -out=tfplan` then `terraform apply tfplan` applies exactly what was reviewed, and a stale plan is refused."
  - "In a team, the speculative plan goes on the pull request and the apply runs from the merged branch."
  - "The plan at merge time can differ from the one on the pull request, so read it again before applying."
  - "Ask of every plan: does each line match my intent, is any data destroyed or replaced, will a running service be interrupted?"
---

## One loop for every change

Every change to infrastructure goes through the same three steps, whoever you are:

| Step | What you do | Terraform command |
|---|---|---|
| **Write** | edit the configuration | `terraform fmt`, `terraform validate` |
| **Plan** | preview the difference between files and reality | `terraform plan` |
| **Apply** | run the approved changes | `terraform apply` |

It is a loop: after an apply, the next change starts again at Write. Each step has a different cost. Writing and planning are free and safe, so repeat them as often as you like. Apply is the only step that changes real things, so it is the one you want a person, or a reviewed pipeline, to approve.

## Working alone

Alone, the loop is short and fits on one machine:

1. Keep the directory in Git, even for a private project. History is worth more than it costs.
2. Edit, then run `terraform plan` repeatedly. A plan finds syntax errors, wrong references and surprises long before they matter.
3. When the plan looks right, commit, and run `terraform apply`. Read the plan it prints before typing `yes`.

Plain `apply` plans and applies in one go, which is fine alone. There is a stricter form when the plan itself must be the thing that gets approved: save it to a file and apply exactly that file.

```
$ terraform plan -out=tfplan
$ terraform apply tfplan
```

An applied saved plan does not ask for confirmation again and does not compute a new plan. If someone else applied a change in between, so the state is no longer the one the plan was made from, Terraform refuses the stale plan instead of doing something nobody reviewed. Pipelines rely on this, and the Automation section builds on it.

## Working as a team

When several people change the same infrastructure, the same three steps gain collaboration around them.

<figure class="flow" style="--w: 762px">
  <svg viewBox="-2 -2 766 146" role="img" aria-label="The team workflow in five steps: write on a branch, open a pull request with a plan posted to it, review the code and the plan, merge to the main branch, then apply from the final plan. An arrow returns from apply to the first step for the next change.">
    <defs><marker id="loop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H161" marker-end="url(#loop-head)" />
    <path class="edge" d="M281 40H321" marker-end="url(#loop-head)" />
    <path class="edge" d="M441 40H481" marker-end="url(#loop-head)" />
    <path class="edge" d="M601 40H641" marker-end="url(#loop-head)" />
    <path class="edge" d="M701 70V118H61V70" marker-end="url(#loop-head)" />
    <text class="edge-label" x="381" y="108">next change</text>
    <g class="node node--proc"><rect x="1" y="10" width="120" height="60" rx="8" /><text x="61" y="32">Write</text><text x="61" y="54">edit, plan</text></g>
    <g class="node node--proc"><rect x="161" y="10" width="120" height="60" rx="8" /><text x="221" y="32">Pull request</text><text x="221" y="54">plan posted</text></g>
    <g class="node node--call"><rect x="321" y="10" width="120" height="60" rx="8" /><text x="381" y="32">Review</text><text x="381" y="54">code + plan</text></g>
    <g class="node node--muted"><rect x="481" y="10" width="120" height="60" rx="8" /><text x="541" y="32">Merge</text><text x="541" y="54">main updated</text></g>
    <g class="node node--ok"><rect x="641" y="10" width="120" height="60" rx="8" /><text x="701" y="32">Apply</text><text x="701" y="54">final plan</text></g>
  </svg>
  <figcaption>The loop of an individual becomes branch, pull request, review, merge, apply</figcaption>
</figure>

| Step | What changes for a team |
|---|---|
| **Write** | each person works on a **branch**, so incompatible infrastructure changes surface as ordinary merge conflicts |
| **Plan** | the plan becomes review material: a **speculative plan** (one that can never be applied) is attached to the pull request, by the author or by a pipeline |
| **Review** | reviewers read the code *and* the plan. The code says what the author meant; the plan says what will really happen, and the two can disagree |
| **Apply** | after the merge, a new plan runs against the main branch and the latest state, and a person or pipeline applies it |

Two details deserve attention.

**The plan at merge time can differ from the plan on the pull request.** Another change may have merged first, or someone may have changed the real infrastructure by hand since the review. That is why the plan is shown again before the apply, and why teams ask questions at that moment: do we expect downtime, who must be told, what should we watch while it runs.

**Local plans stop scaling.** A plan needs credentials and input values, some of them secret, and the more infrastructure there is, the more of them every laptop would need. Teams therefore move planning and applying to a shared pipeline that holds the credentials once. The pull request, the pipeline and approvals are the subject of the CI/CD course, starting with [Pull requests]({{ site.baseurl }}{% link _cicd/14-02-pull-requests.md %}); how to run Terraform inside one gets its own section here (Terraform in automation).

## Where the plan is not enough

Terraform tells you exactly what it will do, which is not the same as telling you it is a good idea. A plan that says "1 to destroy" is correct about a database that you did not mean to delete. A good review asks three things of every plan:

- Does every line in it match something I meant to change?
- Is anything being **destroyed** or **replaced** that holds data?
- Would any of this interrupt a running service, and if so, is now the time?

> **Note:** a plan is a prediction made at one moment. Values marked `(known after apply)` are not predictions at all, and the real result can still fail halfway, for example because of a quota or a permission. A failed apply keeps what it already created in the state, so the next plan picks up where it stopped.

> **Key idea:** write and plan as often as you want, apply only what was reviewed, and for a team put the plan in the pull request and apply from the merged branch.

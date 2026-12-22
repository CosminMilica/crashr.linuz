---
title: "Saved plans"
order: 3
level: cli-workflow
summary: "The two-step workflow: terraform plan -out, inspect the file with show, apply exactly that plan, and what makes a saved plan stale."
topics: ["-out", "terraform show", "apply planfile", "-auto-approve"]
takeaways:
  - "`plan -out=tfplan` then `apply tfplan` applies exactly what was reviewed, with no prompt and no planning flags."
  - "If the state changed after planning, apply fails with `Saved plan is stale`; plan and review again."
  - "A plan file can hold secrets in clear text, so treat it as a sensitive artifact."
  - "The apply job needs the same code, Terraform version and provider versions as the plan job."
  - "Use `-auto-approve` only after a plan someone or something has already approved."
---

## Two ways to apply

`terraform apply` has two modes, and the difference is the most important thing to understand about the command.

| | Automatic plan mode | Saved plan mode |
|---|---|---|
| Command | `terraform apply` | `terraform apply tfplan` |
| Plan | computed now | read from the file |
| Asks for approval | yes, shows the plan first | no: handing over the file is the approval |
| Planning flags (`-var`, `-target`, `-replace`, `-destroy`...) | allowed | not allowed: they were fixed when the plan was made |
| Typical user | a person at a terminal | a pipeline with a review step in the middle |

In automatic mode you approve something you saw seconds ago, so it is a fine default for a laptop. The trouble starts when the plan and the apply are separated in time, for example a pull request plan that a reviewer reads in the morning and a merge that applies in the afternoon. A fresh plan at apply time can contain other changes (a teammate's merge, drift in the cloud). A saved plan removes that surprise: it applies exactly what was reviewed, or nothing.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="The saved plan workflow in four steps: terraform plan with -out writes a plan file, terraform show lets a person or a tool review it, then terraform apply with the file runs exactly those changes. If the state changed after the plan was made, apply refuses with a stale plan error.">
    <defs><marker id="saved-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 40H198" marker-end="url(#saved-head)" />
    <path class="edge" d="M350 40H398" marker-end="url(#saved-head)" />
    <path class="edge" d="M550 40H598" marker-end="url(#saved-head)" />
    <path class="edge" d="M624 62V138" marker-end="url(#saved-head)" />
    <text class="edge-label" x="612" y="106" style="text-anchor: end">state moved</text>
    <g class="node node--proc"><rect x="1" y="20" width="148" height="40" rx="8" /><text x="75" y="40">plan -out</text></g>
    <g class="node node--muted"><rect x="200" y="20" width="148" height="40" rx="8" /><text x="274" y="40">tfplan file</text></g>
    <g class="node node--call"><rect x="400" y="20" width="148" height="40" rx="8" /><text x="474" y="40">show: review</text></g>
    <g class="node node--ok"><rect x="600" y="20" width="98" height="40" rx="8" /><text x="649" y="40">apply</text></g>
    <g class="node node--call"><rect x="480" y="140" width="218" height="40" rx="8" /><text x="589" y="160">stale plan: refused</text></g>
  </svg>
  <figcaption>The plan is made once, reviewed as a file and applied as a file; a changed state stops the apply</figcaption>
</figure>

## Saving and inspecting a plan

```
$ terraform plan -var greeting=hi -out=tfplan
...
Plan: 1 to add, 1 to change, 1 to destroy.
```

Name it anything, but do not end the name in `.tf` or another extension Terraform reads (it would try to parse the plan as code). `tfplan` is the usual convention.

The file is not meant to be read directly. It holds your whole configuration, the values of the variables and every planned value (OpenTofu writes a zip archive, and Terraform documents the format as opaque). Treat it as sensitive: any secret in the plan is in the file in clear text even though the screen shows `(sensitive value)`. Do not attach it to a public ticket or store it in a cache anyone can read.

`terraform show` turns it back into something readable:

```
$ terraform show tfplan
...
Plan: 1 to add, 1 to change, 1 to destroy.

$ terraform show -json tfplan > plan.json
```

The JSON form is for tools: policy checks, cost estimates, a bot that comments on pull requests. In the demo it listed each resource change with its actions (`["delete", "create"]` for the replaced file, `["update"]`, `["no-op"]`) and the saved variables. Reading that JSON is the basis of most plan automation; the Automation section builds on it. Without a file, `terraform show` prints the current state.

## Applying the file

```
$ terraform apply tfplan
terraform_data.note: Modifying... [id=3815aea1-a47e-4081-8303-49494dada5e2]
terraform_data.note: Modifications complete after 0s [id=3815aea1-a47e-4081-8303-49494dada5e2]
local_file.motd: Destroying... [id=254a056d40c9a963fd55fccd0e249785a4e11ed7]
local_file.motd: Destruction complete after 0s
local_file.motd: Creating...
local_file.motd: Creation complete after 0s [id=c2e6c76a8d443665358fddec0b9e70900dc4ee7f]

Apply complete! Resources: 1 added, 1 changed, 1 destroyed.

Outputs:

file = "./motd.txt"
pet = "allowed-deer"
```

No prompt appears. `-auto-approve` has no effect here, because the file is already the approval. Trying to change a planning input fails, for example `terraform apply -var greeting=x tfplan` stops with "Mismatch between input and plan variable value".

### Stale plans

A saved plan is a promise about a particular state. If anything changes the state between plan and apply, Terraform refuses:

```
$ terraform apply old.plan

Error: Saved plan is stale

The given plan file can no longer be applied because the state was changed by
another operation after the plan was created.
```

This is a feature. In the demo, a second apply changed the state after `old.plan` was written, and the old plan could not be used. The fix is to plan again, review again and apply the new file. Make your pipeline do exactly that: run `plan -out`, store the file as an artifact, apply that same artifact, and fail the job when the apply says the plan is stale.

To make a saved plan work in a separate job, the apply job needs the same code at the same commit, the same Terraform version and the same provider versions (run `init` there too, using the committed lock file). Pin the Terraform version in your pipeline image rather than "latest".

## Skipping the prompt

`-auto-approve` makes automatic mode apply without asking:

```
$ terraform apply -auto-approve
```

It is fine for a throwaway environment and in tests. For anything shared, use it only after a plan that someone or something has approved, and only when nobody can change the infrastructure outside the pipeline. Otherwise you are applying a plan nobody looked at, including its destroys.

## Machine-friendly runs

| Setting | Effect |
|---|---|
| `-input=false` (or `TF_INPUT=0`) | never prompt; a missing variable or an unanswered approval is an error |
| `-no-color` | plain logs |
| `-json` | one JSON object per line, for `plan`, `apply` and `init`; with `apply` it needs `-auto-approve` or a plan file |
| `TF_IN_AUTOMATION=1` | stops the output from suggesting commands to run next, such as "run terraform apply" |
| `-lock-timeout=5m` | wait for another run's lock instead of failing |

`-json` prints one message per line, each with a `type` field: `version`, `refresh_start`, `planned_change`, `change_summary` (the `Plan: ...` line) and `outputs`. Filter them with `jq`, for example on `select(.type == "planned_change")`.

> **Key idea:** `terraform plan -out=FILE` then `terraform apply FILE` applies exactly what was reviewed and refuses if the state moved in between; treat the plan file as a sensitive artifact and re-plan when it goes stale.

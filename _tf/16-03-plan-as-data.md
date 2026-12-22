---
title: "Plan as data"
order: 3
level: automation
summary: "Reading plans with programs instead of eyes: the JSON event stream, show -json for plan files, the fields a pipeline uses, a jq gate for deletes and the version promises that make it safe."
topics: ["-json", "show -json", "resource_changes", "jq"]
takeaways:
  - "Never grep the human plan text; use `-json` for the event stream or `terraform show -json tfplan` for the plan."
  - "Read `resource_changes[].change.actions`: a replace is `[\"delete\",\"create\"]` or `[\"create\",\"delete\"]`, so test `index(\"delete\")`."
  - "A small `jq` gate that fails when a plan deletes anything catches what a reviewer skimming 400 lines can miss."
  - "Check `format_version`, ignore unknown keys, and reject a major version you do not support."
  - "Plan JSON holds sensitive values in clear text; use `after_sensitive` to redact before posting a plan anywhere."
---

## Text is for people, JSON is for programs

The coloured diff that `terraform plan` prints is meant for a terminal. Its wording, spacing and symbols can change in any release, so a script that greps it will break one day. Terraform gives programs three structured outputs instead.

| Source | Command | Shape | Use it for |
|---|---|---|---|
| **Event stream** | `terraform plan -json`, `apply -json` | one JSON object per line, while the command runs | live progress, log processors, a summary line |
| **Plan file** | `terraform show -json tfplan` | one JSON document, after the plan is made | gates, comments, cost and policy tools |
| **State and outputs** | `terraform show -json`, `output -json` | one JSON document | inspection, handing values to later jobs |

`validate -json` also exists: it returns `valid`, the two counts and a `diagnostics` list with file and line, which is enough to annotate a pull request.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Two ways to read a Terraform plan by machine. Top row: plan with the json flag streams JSON event lines, a jq filter summarises them, and the result is a log line or pull request comment. Bottom row: plan with the out flag writes a plan file, show with the json flag turns it into one JSON document, jq or a policy tool reads it, and the result is a gate that passes or fails the job.">
    <defs><marker id="pdata-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H199" marker-end="url(#pdata-head)" />
    <path class="edge" d="M371 40H399" marker-end="url(#pdata-head)" />
    <path class="edge" d="M571 40H599" marker-end="url(#pdata-head)" />
    <path class="edge" d="M171 130H199" marker-end="url(#pdata-head)" />
    <path class="edge" d="M371 130H399" marker-end="url(#pdata-head)" />
    <path class="edge" d="M571 130H599" marker-end="url(#pdata-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">plan -json</text></g>
    <g class="node node--muted"><rect x="201" y="20" width="170" height="40" rx="8" /><text x="286" y="40">JSON event lines</text></g>
    <g class="node node--call"><rect x="401" y="20" width="170" height="40" rx="8" /><text x="486" y="40">jq: summary</text></g>
    <g class="node node--ok"><rect x="601" y="20" width="158" height="40" rx="8" /><text x="680" y="40">log, PR comment</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="170" height="40" rx="8" /><text x="86" y="130">plan -out=tfplan</text></g>
    <g class="node node--muted"><rect x="201" y="110" width="170" height="40" rx="8" /><text x="286" y="130">show -json</text></g>
    <g class="node node--call"><rect x="401" y="110" width="170" height="40" rx="8" /><text x="486" y="130">jq or policy tool</text></g>
    <g class="node node--ok"><rect x="601" y="110" width="158" height="40" rx="8" /><text x="680" y="130">gate: pass/fail</text></g>
  </svg>
  <figcaption>The stream describes a run as it happens; the plan file describes the whole plan and is the one to gate on</figcaption>
</figure>

## The event stream

With `-json`, every line is an object with `@level`, `@message`, `@timestamp` and a `type` that says how to read the rest. A plan over four resources produces these types:

```
$ terraform plan -input=false -json | jq -r '.type' | sort | uniq -c
   1 change_summary
   3 planned_change
   4 refresh_complete
   4 refresh_start
   1 version
```

| `type` | Means | Typical use |
|---|---|---|
| `version` | first line: tool version and the UI schema version | check you understand the format |
| `planned_change` | one resource and its `action` | list what will change |
| `change_summary` | the counts (`add`, `change`, `remove`) | the one-line summary |
| `resource_drift` | a resource that changed outside Terraform | drift reports |
| `diagnostic` | a warning or error | annotations, failure reasons |
| `apply_start`, `apply_complete`, `apply_errored` | per-resource progress during apply | progress, timing |
| `outputs` | the root outputs | hand values to later steps |

```
$ terraform plan -input=false -json | jq -c 'select(.type == "change_summary") | .changes'
{"add":2,"change":0,"import":0,"remove":2,"forget":0,"operation":"plan"}
```

Messages from different resources are interleaved when Terraform works in parallel, so link them by the `resource.addr` field and not by position. The stream has no details of what changed inside a resource; that is what the plan file is for. Policy checks also have message types in the stream (the Policy gates module comes back to them).

## The plan file as JSON

`terraform show -json tfplan` prints one document. These are the top-level keys a pipeline uses:

| Key | Holds |
|---|---|
| `format_version` | the version of this format; see the promises below |
| `resource_changes` | one entry per resource instance, with `address`, `type` and a `change` object |
| `resource_changes[].change.actions` | what will happen, as a list |
| `resource_changes[].change.before` / `after` | the object before and after, so you can compare values |
| `resource_drift` | resources whose real state differed from the state file |
| `output_changes` | what the root outputs will do |
| `variables` | the input values this plan was made with |
| `prior_state`, `planned_values`, `configuration` | the full state, the planned result and the parsed configuration |
| `errored` | `true` if planning failed; the plan cannot be applied |
| `applyable`, `complete` | Terraform's own judgement of whether a wrapper should try to apply it, and whether one apply will reach the desired state |

The `actions` list is the most useful part, and it is a **list** for a reason:

| `actions` | Meaning |
|---|---|
| `["no-op"]` | nothing to do |
| `["create"]`, `["update"]`, `["read"]` | what they say |
| `["delete"]` | removed |
| `["delete", "create"]` | replaced, destroy first |
| `["create", "delete"]` | replaced, create first (`create_before_destroy`) |

Because both replace forms contain `"delete"`, one test (`index("delete")`) catches every case where an object goes away. That is the check a pipeline most often wants.

## A gate in a few lines

A reviewer skimming a 400-line plan can miss one deletion. A script does not. This gate lists the real changes and refuses a plan that deletes anything:

```shell
#!/bin/sh
set -eu

plan="$1"
terraform show -json "$plan" > plan.json

jq -r '.resource_changes[]
  | select(.change.actions != ["no-op"])
  | "\(.change.actions | join("+"))  \(.address)"' plan.json

deletes=$(jq '[.resource_changes[] | select(.change.actions | index("delete"))] | length' plan.json)
if [ "$deletes" -gt 0 ]; then
  echo "plan deletes $deletes object(s): needs the destroy label" >&2
  exit 1
fi
```

On a plan that adds one pet, removes another and replaces a random port, it prints

```
delete+create  random_integer.port
create  random_pet.svc["cache"]
delete  random_pet.svc["db"]
plan deletes 2 object(s): needs the destroy label
```

and exits with 1. A real pipeline would let the job pass when the pull request carries an agreed label, so that deletions need an explicit human decision. The same plan, counted by action, makes a good one-line comment:

```
$ jq -r '[.resource_changes[].change.actions | join("+")] | group_by(.) | map("\(.[0]): \(length)") | .[]' plan.json
create: 1
delete: 1
delete+create: 1
no-op: 2
```

Other gates follow the same pattern: no change of type `aws_iam_*` without a security reviewer, no `update` of a `lifecycle.prevent_destroy` resource, at most N changes per run so that a runaway refactor stops early. Policy engines (next but one module) are this idea with a proper language and a shared rule set.

## Stable, but not forever

The streams and the plan document both carry a version, and the rules are the same for each.

| Version | You do |
|---|---|
| minor increases (`"1.0"` to `"1.1"`) | keep working: ignore keys you do not know |
| major increases (`"1.x"` to `"2.0"`) | stop: reject input with a major version you do not support |

The stream's `version` message has a `ui` field, the plan document has `format_version`. A script that checks it, and ignores unknown keys, survives upgrades. The Terraform 1.0 [compatibility promises]({{ site.baseurl }}{% link _tf/01-08-stability-promises.md %}) cover which commands and formats this applies to. The check results (`checks`) in the plan document are marked experimental in the docs, so do not build a gate on them alone.

> **Note:** the plan file and its JSON contain the planned values of every attribute, **including sensitive ones**. In `show -json` a secret appears in clear text in `after`, together with a parallel `after_sensitive` object that marks which leaves are sensitive. Redact with that mask before posting a plan anywhere. A plan comment on a pull request is visible to everyone who can read the repository. The Secrets section covers keeping values out of plans in the first place.

> **Key idea:** Do not parse the human text of a plan. Use `show -json` on the saved plan and read `resource_changes[].change.actions`; check the format version, ignore unknown keys, and treat the file as a secret.

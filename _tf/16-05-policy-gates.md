---
title: "Policy gates"
order: 5
level: automation
summary: "Checking a plan against rules before it is applied: where checks live, static linters against plan-based policy, advisory, soft and hard enforcement, and a small policy written with jq."
topics: ["policy as code", "Sentinel", "OPA", "enforcement levels"]
takeaways:
  - "Policy as code runs the same rules on every change; check the plan, which holds final values and the action per resource."
  - "Use all four check points: static, in the language, on the plan JSON, and after apply; each catches what the others miss."
  - "A policy shape that works: select resources, test an attribute, print a reason per violation, fail if any exist."
  - "Roll rules out advisory first, then soft mandatory, then hard mandatory; keep exceptions as reviewed data with an end date."
  - "A plan gate cannot see resources created by hand or by other tools."
---

## Why rules need a machine

Review catches design mistakes. It is poor at the tedious, repeated kind: a security group open to the world, a bucket without encryption, an instance type ten times too big, a database without backups. Each reviewer knows some of the rules, and nobody reads line 380 of a plan with the same attention as line 3. **Policy as code** writes the rules once, runs them on every change and gives the same answer every time.

The governance phase in HashiCorp's adoption path puts it like this: standards for the infrastructure itself (which ports, which sizes, which regions) and for the workflow around it (for example, no production deploys on a Friday). The first kind is the common one and the one covered here.

## Four places to check

Checks differ by when they run and what they can see.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 114" role="img" aria-label="Four checkpoints on the way from code to infrastructure. Before plan: format, validate and static linters read the code only. In the configuration: variable validation, preconditions and checks run during plan and apply. On the plan: policy tools read the plan JSON with real computed values and block the apply. After apply: cloud-native rules and drift detection watch what exists.">
    <defs><marker id="pol-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M169 40H196" marker-end="url(#pol-head)" />
    <path class="edge" d="M366 40H393" marker-end="url(#pol-head)" />
    <path class="edge" d="M563 40H590" marker-end="url(#pol-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="168" height="40" rx="8" /><text x="85" y="40">static: code only</text></g>
    <g class="node node--muted"><rect x="198" y="20" width="168" height="40" rx="8" /><text x="282" y="40">in the language</text></g>
    <g class="node node--ok"><rect x="395" y="20" width="168" height="40" rx="8" /><text x="479" y="40">on the plan</text></g>
    <g class="node node--muted"><rect x="592" y="20" width="168" height="40" rx="8" /><text x="676" y="40">after apply</text></g>
    <text class="edge-label" x="85" y="86">fmt, validate, linters</text>
    <text class="edge-label" x="282" y="86">validation, check</text>
    <text class="edge-label" x="479" y="86">policy on plan JSON</text>
    <text class="edge-label" x="676" y="86">cloud rules, drift</text>
  </svg>
  <figcaption>The earlier a check runs the cheaper it is; the plan is the first moment computed values are known and the last before anything changes</figcaption>
</figure>

| Where | Tools | Sees | Weakness |
|---|---|---|---|
| **Static** | `fmt`, `validate`, linters such as `tflint`, scanners of configuration for insecure patterns (see [the toolbox]({{ site.baseurl }}{% link _cicd/10-01-the-toolbox.md %})) | the code | cannot know values that are computed at plan time, or what a module expands to |
| **In the language** | variable `validation`, `precondition`, `postcondition`, `check` blocks (the Testing section) | the values at run time | the rule lives with the code it checks, so the author can remove it |
| **On the plan** | policy engines reading the plan JSON: Sentinel and OPA in HCP Terraform, or OPA with `conftest` and your own scripts in a pipeline | the real change, with final values | only as good as the rules; needs a plan |
| **After apply** | cloud-native config rules, drift jobs | what exists | after the fact: the bad thing already exists |

Use all four. Each one catches what the others miss, and a rule that is cheap to check statically should not wait for a plan.

## Policy on the plan

The plan is the right input for policy for two reasons: it contains the final values (`file_permission`, `cidr_blocks`, `instance_type`) even when they came from variables and modules, and it contains the **action**, so a rule can say "no deletion of a database". The input is the JSON from the previous module, so any language that reads JSON can express policy.

| Engine | Language | Runs |
|---|---|---|
| **Sentinel** | Sentinel (HashiCorp's policy language) | in HCP Terraform and Terraform Enterprise |
| **OPA** (Open Policy Agent) | Rego | in HCP Terraform, or yourself with `opa` or `conftest` on `plan.json` |
| **your own script** | `jq`, Python, Go | in any pipeline |

An engine is not required to start. This small policy flags any file that Terraform creates or changes with a mode that others can write to, and takes the `jq` program as its rule file:

```
.resource_changes[]
| select(.type == "local_file")
| select(.change.actions | index("create") or index("update"))
| select(.change.after.file_permission | test("^0?[0-7][0-7][2367]$"))
| "\(.address): file_permission \(.change.after.file_permission) is world-writable"
```

The wrapper turns a non-empty result into a failed job:

```shell
#!/bin/sh
set -eu

terraform show -json "$1" > plan.json
violations=$(jq -r -f policy.jq plan.json)

if [ -n "$violations" ]; then
  echo "$violations" >&2
  exit 1
fi
echo "policy: ok"
```

On a configuration that leaves `local_file.app_config` at its default mode, the check prints `local_file.app_config: file_permission 0777 is world-writable` and exits with 1, while a sibling file with `file_permission = "0600"` passes. The point is the shape, not the rule: **select the resources, test an attribute, print a reason for each violation, fail if there are any.** The reason matters as much as the failure, because an author who sees only "policy failed" will argue with the pipeline.

When rules number in the dozens, a proper engine pays for itself: rules are separate files with their own tests, they can be composed, and the same policy runs in the pipeline and in the platform. Test policies like code, with sample plans that must pass and plans that must fail.

## Enforcement levels

Not every rule is a hard stop. Policy engines let you set how strict a rule is, and HCP Terraform names three levels:

| Level | A violation | Use it for |
|---|---|---|
| **Advisory** | is reported, the run continues | new rules, while you learn how many existing resources break them |
| **Soft mandatory** | stops the run, but an authorised person can override it | rules with legitimate exceptions, such as a larger instance for a batch job |
| **Hard mandatory** | stops the run, no override | rules that must never be broken: public databases, disabled encryption |

A pipeline built by hand has the same choices: a job allowed to fail (advisory), a job a labelled pull request can pass (soft), a required check with no bypass (hard). When you add a rule, **start advisory**, read the report for a week, fix or exempt what it finds, and only then raise the level. A rule that blocks every pull request on day one teaches the team to disable rules.

Treat exceptions as data: a list in the repository, each entry with an owner and an expiry date, reviewed like any other change. "Temporary" exceptions without an end date are permanent.

Terraform 1.17 also defines policy message types in the machine-readable stream (`policy_info`, `policy_diagnostic`, `policy_result` and `policy_query_summary`), so a wrapper that runs policy can show results next to the plan.

## Who owns the rules

Rules written by the team that wants to deploy are easy to skip. Rules written by a distant central team and never explained get worked around. A workable middle: a small group (security, platform) owns the policy repository, rules have a one-line reason and a link to the fix, changes to rules go through review like any other code, and application teams can propose exceptions. The ideas about deploy-time policy for artifacts are in [Deploy policy]({{ site.baseurl }}{% link _srs/14-04-deploy-policy.md %}), and admission control for Kubernetes in [Admission policy]({{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}); the principles are the same.

> **Note:** a gate that reads the plan only sees what Terraform manages. Resources created by hand, or by another tool, are invisible to it. Pair plan-time policy with after-the-fact scans and the drift jobs of the next module.

> **Key idea:** Check the plan, not just the code: the plan JSON holds the final values and the action for each resource. Write each rule to name the violation, roll rules out as advisory first, and keep exceptions as reviewed data with an end date.

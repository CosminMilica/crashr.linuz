---
title: "Drift"
order: 6
level: automation
summary: "Finding changes made outside Terraform with a scheduled plan: -detailed-exitcode, refresh-only plans, resource_drift in the JSON, and the four honest answers to a drift alert."
topics: ["drift", "-refresh-only", "scheduled plan", "ignore_changes"]
takeaways:
  - "Drift is any difference between state and reality caused by something other than Terraform."
  - "`terraform plan -refresh-only -detailed-exitcode` on a schedule, with a read-only role, makes exit code 2 your drift alert."
  - "A normal plan mixes unapplied code and drift; refresh-only shows only what changed in the world."
  - "Answer drift deliberately: revert, adopt into the code, accept with `apply -refresh-only`, or `ignore_changes`."
  - "Start by alerting only; auto-remediation turns a monitoring job into a deploy job."
---

## What drift is

Terraform believes what its state says. **Drift** is any difference between that belief and the real world, caused by something other than Terraform: a person who fixed an incident in the console, an autoscaler, another tool that edits the same resource, a cloud provider that changes a default. Drift is not rare. In a team that applies from a pipeline, it is the main way the code stops describing reality.

A pipeline that only runs when someone merges will not notice. Nothing triggers a plan until the next change, and then the plan contains the old drift mixed with the new change, which is the worst moment to meet it. So you look for drift on a schedule.

## Three kinds of difference

At any moment the code, the state and the real world can disagree in different ways. The plan alone does not tell you which.

| Situation | How it arose | What a normal `plan` shows |
|---|---|---|
| **Code ahead** | a change merged but not applied (or the apply failed) | the change, as expected |
| **World ahead** (drift) | someone changed the real object | a change that **undoes** theirs |
| **Both** | an unapplied merge plus a console edit | the two mixed together |

The refresh-only mode separates the second kind. It compares the state with the real world and ignores the code:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="A scheduled drift job. A timer starts a plan with the refresh-only and detailed-exitcode flags on the main branch. Exit code 0 ends the job quietly. Exit code 2 opens an alert with the list of drifted resources. A person then chooses one of four answers: revert with an apply, adopt by changing the code, accept by applying the refresh-only plan to the state, or ignore with lifecycle ignore_changes.">
    <defs><marker id="drift-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 40H168" marker-end="url(#drift-head)" />
    <path class="edge" d="M388 40H416" marker-end="url(#drift-head)" />
    <path class="edge" d="M556 40H584" marker-end="url(#drift-head)" />
    <path class="edge" d="M487 62V98" marker-end="url(#drift-head)" />
    <text class="edge-label" x="500" y="85">2</text>
    <g class="node node--muted"><rect x="1" y="20" width="138" height="40" rx="8" /><text x="70" y="40">schedule</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="218" height="40" rx="8" /><text x="279" y="40">plan -refresh-only</text></g>
    <g class="node node--call"><rect x="418" y="20" width="138" height="40" rx="8" /><text x="487" y="40">exit code?</text></g>
    <g class="node node--ok"><rect x="586" y="20" width="173" height="40" rx="8" /><text x="672" y="40">0: quiet, done</text></g>
    <g class="node node--call"><rect x="1" y="100" width="758" height="40" rx="8" /><text x="380" y="120">2: alert with the list of drifted resources; a person chooses</text></g>
    <path class="edge" d="M91 142V168" marker-end="url(#drift-head)" />
    <path class="edge" d="M284 142V168" marker-end="url(#drift-head)" />
    <path class="edge" d="M477 142V168" marker-end="url(#drift-head)" />
    <path class="edge" d="M670 142V168" marker-end="url(#drift-head)" />
    <g class="node node--proc"><rect x="1" y="170" width="180" height="40" rx="8" /><text x="91" y="190">revert: apply</text></g>
    <g class="node node--proc"><rect x="194" y="170" width="180" height="40" rx="8" /><text x="284" y="190">adopt: edit code</text></g>
    <g class="node node--proc"><rect x="387" y="170" width="180" height="40" rx="8" /><text x="477" y="190">accept: state only</text></g>
    <g class="node node--proc"><rect x="580" y="170" width="180" height="40" rx="8" /><text x="670" y="190">ignore a field</text></g>
  </svg>
  <figcaption>The job only finds and reports; a person decides which of the four answers fits</figcaption>
</figure>

## Finding it

```shell
terraform plan -refresh-only -detailed-exitcode -input=false
```

In `-refresh-only` mode Terraform reads the real objects, compares them with the state, and reports only the differences it found there. With `-detailed-exitcode` the exit code is `0` when nothing differs and `2` when something does. A test run, where a file managed by Terraform was edited behind its back, printed:

```
Note: Objects have changed outside of Terraform

Terraform detected the following changes made outside of Terraform since the
last "terraform apply" which may have affected this plan:

  # local_file.motd has been deleted
  - resource "local_file" "motd" {
...
This is a refresh-only plan, so Terraform will not take any actions to undo
these. If you were expecting these changes then you can apply this plan to
record the updated values in the Terraform state without changing any remote
objects.
```

and exited with `2`. (The file provider reports a file whose content changed as deleted, because the object it manages no longer exists as it was; most providers report an `update` with before and after values.) A normal plan on the same code would have printed the same drift as a `Note` and then planned to recreate the file.

For machines, the plan JSON has a `resource_drift` list with the address and the action Terraform would need to see the real object as the state does:

```
$ terraform plan -refresh-only -out=drift && terraform show -json drift \
    | jq -c '.resource_drift[] | {address, actions: .change.actions}'
{"address":"local_file.motd","actions":["delete"]}
```

The same information is available as `resource_drift` messages in the `-json` stream. Put it in the alert, so that the person who gets paged sees which resource changed without opening a log.

## A scheduled job

The job is the pipeline from the first module with a different trigger and no apply step:

```yaml
{% raw %}name: drift

on:
  schedule:
    - cron: "17 5 * * *"
  workflow_dispatch:

permissions:
  contents: read

jobs:
  detect:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - run: ./ci/drift.sh live{% endraw %}
```

```shell
#!/bin/sh
set -eu

export TF_IN_AUTOMATION=1
export TF_INPUT=0

cd "$1"
terraform init -lockfile=readonly

set +e
terraform plan -refresh-only -detailed-exitcode -lock-timeout=5m -no-color
code=$?
set -e

if [ "$code" -eq 2 ]; then
  echo "drift detected" >&2
fi
exit "$code"
```

The job fails on `1` (it could not look) and on `2` (it found drift), and the CI system's normal failure notification does the alerting. Run it with the plan role of the credentials module, not the apply role: finding drift is a read. Use an odd minute in the cron expression, since many schedules fire on the hour and get delayed. Do not run it while an apply is in progress; the state lock makes the job wait, and `-lock-timeout` sets how long.

## What to do about it

An alert is a question, and there are four honest answers.

| Answer | Do | When | Effect |
|---|---|---|---|
| **Revert** | apply the code as it is | the manual change was a mistake or an emergency fix that is now over | the world returns to what the code says |
| **Adopt** | change the code to match, review, merge, apply | the manual change was right and should stay | code, state and world agree; the next plan is empty |
| **Accept** | `terraform apply -refresh-only` | only the state is stale (for example an attribute the provider computes), nothing should change | state is updated, the world and the code are untouched |
| **Ignore** | `lifecycle { ignore_changes = [...] }` | something else owns that attribute on purpose (an autoscaler's count, tags added by a platform) | Terraform stops comparing that attribute |

The wrong answers are also four: apply without looking (the apply reverts an emergency fix during an incident), disable the job because it is noisy, silence it by ignoring whole resources, and fix drift by hand-editing the state (see the State section).

After an "accept", the next plan is not necessarily clean. In the test, applying the refresh-only plan wrote the state without the file, and the next normal plan still wanted to create it. That is correct: the state now matches the world, and the *code* is what disagrees.

> **Note:** a drift job that always reports something is a job people stop reading. Chase the permanent noise: a provider that returns a normalised value (fix the code to use it), a field another system owns (`ignore_changes`), a tag added by a policy (ignore it, or set it in the code). The goal is a job that is silent most days.

Auto-remediation, where the job applies after finding drift, is possible, but it turns a monitoring job into a deploy job with all the credentials and approvals that implies. Start by alerting. Automatic revert is reasonable only for resources where "the code is right and manual edits are always wrong" is a rule people agreed to.

> **Key idea:** Run `plan -refresh-only -detailed-exitcode` on a schedule with a read-only role; exit code 2 is the alert. Then choose deliberately between revert, adopt, accept and ignore, and fix what keeps making the job noisy.

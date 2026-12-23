---
title: "Run Command"
order: 7
level: scaling-and-fleet
summary: "Run a script on many instances without SSH: documents, targets by tag, concurrency and error limits, reading results, then State Manager associations for keeping a state."
topics: ["Run Command", "SSM document", "send-command", "State Manager"]
takeaways:
  - "`send-command` runs an SSM document on nodes picked by tag or ID; `AWS-RunShellScript` runs plain shell commands."
  - "`--max-concurrency` (default 50) and `--max-errors` turn a fleet-wide command into a controlled rollout."
  - "The exit code of the last command is the exit code of the script: use `set -e` or check each step."
  - "Never put secrets in command text; it is stored in the history and CloudTrail. Read them from Parameter Store."
  - "A State Manager association re-applies a document on a schedule and also to new nodes that match its tag."
---

## One command, many instances

You need to restart a service, read a file or run a one-off script on a dozen instances that nobody can log in to. **Run Command** sends a document to managed nodes (the previous module) and collects the results. There is no SSH, no inventory file and no inbound port. IAM decides who may send, and the sender and each result are in the history.

```
CMD_ID=$(aws ssm send-command \
  --document-name AWS-RunShellScript \
  --comment "restart shop-web" \
  --targets Key=tag:app,Values=shop Key=tag:tier,Values=web \
  --parameters 'commands=["set -e","systemctl restart shop-web","systemctl is-active shop-web"]' \
  --max-concurrency 10% --max-errors 1 --timeout-seconds 120 \
  --cloud-watch-output-config CloudWatchOutputEnabled=true,CloudWatchLogGroupName=/ssm/run-command \
  --query Command.CommandId --output text)

aws ssm list-command-invocations --command-id "$CMD_ID" \
  --query 'CommandInvocations[].[InstanceId,Status]' --output table

aws ssm get-command-invocation --command-id "$CMD_ID" --instance-id i-0abc123def456789a \
  --query '[Status,ResponseCode,StandardOutputContent,StandardErrorContent]'
```

The API is eventually consistent: a `get-command-invocation` right after `send-command` can fail with an "invocation does not exist" error. Wait first with `aws ssm wait command-executed --command-id "$CMD_ID" --instance-id i-0abc123def456789a`, or retry after a few seconds.

## Documents

What a node runs is an **SSM document**: a JSON or YAML file that defines parameters and steps. AWS owns many (names start with `AWS-`); you can write your own, version them and share them with other accounts.

| Document | Does |
|---|---|
| `AWS-RunShellScript` | runs the commands you pass (Linux, macOS); `AWS-RunPowerShellScript` on Windows |
| `AWS-RunPatchBaseline` | scans for or installs patches (Patching module) |
| `AWS-UpdateSSMAgent` | updates the agent |
| `AWS-ConfigureAWSPackage` | installs or removes an AWS package, for instance the CloudWatch agent |
| your own | a fixed procedure with named parameters, so people fill in values instead of editing shell |

Command documents are for single nodes. Multi-step work with branches, approvals or AWS API calls (build an AMI, stop and snapshot an instance) uses an **Automation runbook**, which is the Systems Manager tool for that; it is outside this section.

If a document uses `AWS-RunShellScript`, your script runs as `root`. A custom document with parameters is safer to hand out than the general shell document: you can allow `ssm:SendCommand` only on the custom document's ARN and keep `AWS-RunShellScript` for administrators. As of mid 2025 documents with schema 2.2 can take parameters through environment variables, which prevents a parameter value from being interpreted as shell code.

## Choosing targets and a pace

| Option | Picks |
|---|---|
| `--targets Key=tag:KEY,Values=V1,V2` | nodes with that tag value; values under one key are alternatives, and separate keys all have to match |
| `--targets Key=instanceids,Values=i-...` | listed nodes |
| `--targets Key=resource-groups:Name,Values=GROUP` | a Resource Groups group (one per command) |

Tags again carry the weight: the same `app` and `tier` tags that the launch template sets (first module) address the fleet here.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 144" role="img" aria-label="How a fleet command is paced. send-command selects the targets by tag. The service delivers the command in batches up to max-concurrency, and collects one invocation result per node. When the number of failed invocations passes max-errors, the service stops sending to more nodes.">
    <defs><marker id="a1007-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="160" height="50" rx="8" /><text x="80" y="25">send-command</text></g>
    <g class="node node--muted"><rect x="194" y="0" width="160" height="50" rx="8" /><text x="274" y="25">targets by tag</text></g>
    <g class="node node--call"><rect x="388" y="0" width="160" height="50" rx="8" /><text x="468" y="25">max-concurrency</text></g>
    <g class="node node--ok"><rect x="582" y="0" width="160" height="50" rx="8" /><text x="662" y="25">invocations</text></g>
    <g class="node node--call"><rect x="582" y="90" width="160" height="50" rx="8" /><text x="662" y="115">stop sending</text></g>
    <path class="edge" d="M160 25H194" marker-end="url(#a1007-arrow)" />
    <path class="edge" d="M354 25H388" marker-end="url(#a1007-arrow)" />
    <path class="edge" d="M548 25H582" marker-end="url(#a1007-arrow)" />
    <path class="edge" d="M662 50V90" marker-end="url(#a1007-arrow)" />
    <text class="edge-label" x="540" y="76">errors &gt; max-errors</text>
  </svg>
  <figcaption>The service starts with one node, then more, until it reaches the concurrency limit; it stops when failures pass the error limit</figcaption>
</figure>

| Parameter | Meaning | Default |
|---|---|---|
| `--max-concurrency` | nodes that run it at the same time, a number or a percent | 50 |
| `--max-errors` | failures allowed before the service stops sending to more nodes, a number or a percent | 0 (stop at the first error) |
| `--timeout-seconds` | how long the service waits for a node to start the command | 600 |

Invocations already running when the error limit is hit finish, and some of them can fail too. To guarantee that no more than `max-errors` nodes fail, use `--max-concurrency 1`. For a risky change, send to one tag first: `Key=tag:canary,Values=yes`.

## Reading results

| Status | Meaning |
|---|---|
| `Pending`, `InProgress` | delivered or running |
| `Success` | exit code 0 |
| `Failed` | non-zero exit code; `ResponseCode` has it |
| `TimedOut`, `DeliveryTimedOut` | the node did not take or finish it in time; often the agent is offline |
| `Cancelled` | you or the error limit stopped it before it ran |

The console and `get-command-invocation` keep only the start and end of long output. Send the complete output to CloudWatch Logs (`--cloud-watch-output-config`) or to S3 (`--output-s3-bucket-name`, `--output-s3-key-prefix`) as in the example. The history of a command is kept for 30 days.

By default the exit code of the **last** command is the status of the whole script. A script that has three commands where the first one fails and the last one succeeds ends as `Success`. Start with `set -e` (as above), or test each step and `exit 1`. On PowerShell, call `exit` explicitly.

> **Note:** The text of a command is stored in the history and in CloudTrail, and anyone who can read those can read it. Never put passwords, tokens or keys in `commands`. Fetch them on the node from Parameter Store or Secrets Manager (instance role) or pass the **name** of a `SecureString` parameter.

Also: Run Command will fail on a node whose `/var` is mounted `noexec`, and one-off scripts are code: keep reusable ones in a document under version control rather than in shell history.

## State Manager: keep it that way

Run Command acts once. **State Manager** applies a document again and again, to keep a state: the agent is current, the monitoring package is installed, a port is closed. The object is an **association**: a document, its parameters, targets and a schedule.

```
aws ssm create-association --name AWS-UpdateSSMAgent \
  --association-name keep-ssm-agent-current \
  --targets Key=tag:app,Values=shop \
  --schedule-expression "rate(14 days)" \
  --max-concurrency 10% --max-errors 10%
```

- It runs at once when you create it, then on the schedule (a `cron` or `rate` expression; cron has no month field).
- Targets can be tags, node IDs, a resource group or all nodes. With a **tag target**, a new node that gets the tag runs the association immediately: exactly what an Auto Scaling group produces all day. Tag the group's instances (`PropagateAtLaunch`) and one association covers the whole fleet.
- If you target by tag or all nodes without a concurrency value, State Manager caps it at 50 nodes at once; without an error threshold it allows 100 percent failures. Set both for anything risky.
- A node can be targeted by at most 20 associations.
- Each association reports compliance for its targets.
- Use a custom IAM role for the association (the dispatch assume role) so you decide what State Manager may do. The older service-linked role is being phased out.

| | State Manager | Maintenance windows |
|---|---|---|
| Idea | hold a state, re-apply continuously | do work inside a time window you define |
| Fits | agent updates, baseline packages, compliance reports, auto-scaling fleets | patching, ordered multi-task changes in a planned period |
| Time | cron or rate, no months | windows with start and end; tasks can have priorities |

Patching is the usual meeting point of the two, next module.

> **Key idea:** Run Command is the safe replacement for a loop of `ssh host command`: pick nodes by tag, pace the rollout with concurrency and error limits, keep secrets out of the command text, and turn anything you repeat into a State Manager association.

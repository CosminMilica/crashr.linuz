---
title: "Rollouts"
order: 5
level: scaling-and-fleet
summary: "Rolling a new AMI or template version through a group with instance refresh: healthy percentages, checkpoints, rollback, maximum lifetime; then lifecycle hooks and warm pools."
topics: ["instance refresh", "rollback", "lifecycle hook", "warm pool"]
takeaways:
  - "Changing a launch template changes nothing for running instances; an instance refresh replaces them in batches."
  - "`MinHealthyPercentage` 100 launches before it terminates; 90 with max 100 replaces 10 percent at a time."
  - "Auto rollback needs a desired configuration with a numbered template version, and works only while the refresh runs."
  - "A lifecycle hook holds an instance in `Pending:Wait` or `Terminating:Wait` for one hour by default, until you complete it."
  - "A warm pool of stopped instances cuts boot time but needs an EBS root volume; use it only if boots are slow."
---

## New template, old instances

Editing a launch template, or moving the group to a new version, only affects instances launched **afterwards**. The 6 instances already running keep the old AMI until something replaces them. There are three ways to get a new image into a fleet:

| Way | How | Trade-off |
|---|---|---|
| **Instance refresh** | the group replaces its own instances in batches | simple, one group, no extra infrastructure; old and new run side by side while it works |
| **New group, then swap** | build a second group with the new version and move the load balancer (or DNS weights) over | the old group stays as an instant fallback; costs double capacity for a while; see [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) |
| **Change the instances in place** | scripts through Run Command or SSH | drifts from the template, the next replacement undoes it; use for emergencies and patches only |

## Instance refresh

An **instance refresh** replaces the group's instances with new ones built from a desired configuration, as fast as the healthy percentages allow. Start it by naming the template version:

```
aws autoscaling start-instance-refresh --auto-scaling-group-name shop-web \
  --desired-configuration '{"LaunchTemplate":{"LaunchTemplateName":"shop-web","Version":"3"}}' \
  --preferences file://refresh-prefs.json
```

```json
{
  "MinHealthyPercentage": 100,
  "MaxHealthyPercentage": 110,
  "InstanceWarmup": 120,
  "CheckpointPercentages": [20, 50, 100],
  "CheckpointDelay": 600,
  "SkipMatching": true,
  "AutoRollback": true,
  "BakeTime": 300,
  "ScaleInProtectedInstances": "Ignore",
  "StandbyInstances": "Ignore",
  "AlarmSpecification": { "Alarms": ["shop-web-alb-5xx"] }
}
```

When the refresh succeeds, the group's own setting is updated to the desired configuration, so later scale-out uses the new version too.

| Preference | What it does | Default (CLI and SDK) |
|---|---|---|
| `MinHealthyPercentage` | share of the desired capacity that must stay healthy and ready; the rest may be replaced at the same time | 90, unless a maintenance policy sets it |
| `MaxHealthyPercentage` | how far above the desired capacity the group may go while replacing | 100 (none), unless a maintenance policy sets it |
| `InstanceWarmup` | seconds to wait after a new instance is `InService` before moving on | the group's default warmup, else the health check grace period |
| `CheckpointPercentages`, `CheckpointDelay` | pause when this share of instances is new, then wait before continuing | off; delay 3600 seconds |
| `SkipMatching` | skip instances that already match the desired configuration | off in the CLI, on in the console |
| `AutoRollback`, `AlarmSpecification` | roll back on failure or when a listed alarm fires | off |
| `BakeTime` | seconds to wait at the end before the refresh counts as done | 0 |
| `ScaleInProtectedInstances`, `StandbyInstances` | what to do with protected or standby instances: replace or terminate them, ignore them, or wait | `Wait`: after one hour of waiting the refresh fails |

The healthy percentages set the pace:

| Min | Max | Result for a group of 10 |
|---|---|---|
| 90 | 100 | 1 instance at a time (10 percent), terminate then launch |
| 100 | 110 | launch one extra first, then terminate one old: capacity never drops |
| 80 | 100 | 2 at a time, capacity falls to 8 |
| 0 | 100 | all at once: an outage unless you meant it |

The difference between min and max cannot exceed 100. With a **single instance** and a minimum under 100, a refresh can take the service down, because the group cannot keep 90 percent of one machine. Use 100 and room above it for tiny groups.

### Checkpoints and bake time

Checkpoints split a refresh into phases. With `[20, 50, 100]` the refresh pauses once 20 percent of the group is new, waits `CheckpointDelay`, continues to 50 percent, waits, then finishes. Each checkpoint also emits an EventBridge event, so a person or a script can run tests on the new instances and cancel if they fail. The last checkpoint must be 100, or the refresh stops short without telling you. A small group can skip a checkpoint (with 2 instances, replacing one is already 50 percent). **Bake time** adds a pause at the very end, so slow failures show up before the refresh reports success.

### Monitor, cancel, roll back

```
aws autoscaling describe-instance-refreshes --auto-scaling-group-name shop-web \
  --query 'InstanceRefreshes[0].[Status,PercentageComplete,StatusReason]'
aws autoscaling cancel-instance-refresh --auto-scaling-group-name shop-web
aws autoscaling rollback-instance-refresh --auto-scaling-group-name shop-web
```

`cancel` only stops further replacements: instances that were already replaced stay new. `rollback` replaces what was deployed so far with the configuration saved before the refresh began. Rollback has prerequisites:

- the refresh was started with a desired configuration,
- the previous template version is a **number**, not `$Latest` or `$Default`, and it does not use an SSM AMI alias,
- the previous configuration is stable (it still launches working instances),
- the refresh is still running: after it finishes you start a new one instead.

With `AutoRollback` the group rolls back by itself when the refresh fails or one of up to 10 listed alarms goes to `ALARM`. A listed alarm must not be in `ALARM` or `INSUFFICIENT_DATA` when you start, and should treat missing data sensibly, or the refresh stalls. If replacements keep failing (a bad AMI, a failed health check) the refresh keeps trying for up to an hour before it fails and rolls back. Good alarms are the load balancer's 5xx count and the target group's unhealthy host count (CloudWatch section).

> **Note:** Skip matching compares the template version and instance types, not what your user data downloads at boot. If your instances fetch "the latest build" on start, skip matching sees no difference and leaves old code running. Turn it off, or bake the release into the AMI.

Two more settings belong to refreshes:

- **Replace root volume** is a second strategy. It swaps only the root volume and keeps the instance, its network interfaces and its non-root volumes. It needs a mixed instances policy with an `ImageId` on every override, and AMIs with a single root volume.
- **Maximum instance lifetime** (`--max-instance-lifetime`, at least 86400 seconds, 0 clears it) replaces every instance when it gets that old. Use it to age out long-running instances, for compliance or to limit drift. It uses the group's current template, and under a low value several instances can be replaced at once (up to 10 percent of the group).

## Lifecycle hooks

By default an instance goes from `Pending` to `InService` as soon as it is up, and from `Terminating` to gone as soon as it is deregistered. A **lifecycle hook** adds a pause on either side so your own code can act first.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Lifecycle hooks. On the way in an instance goes from Pending to Pending:Wait, where your action runs, then Pending:Proceed and InService. On scale in it goes from Terminating to Terminating:Wait, where your action runs, then Terminating:Proceed and Terminated.">
    <defs><marker id="a1005-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="160" height="50" rx="8" /><text x="80" y="25">Pending</text></g>
    <g class="node node--proc"><rect x="194" y="0" width="160" height="50" rx="8" /><text x="274" y="25">Pending:Wait</text></g>
    <g class="node node--muted"><rect x="388" y="0" width="160" height="50" rx="8" /><text x="468" y="25">Proceed</text></g>
    <g class="node node--ok"><rect x="582" y="0" width="160" height="50" rx="8" /><text x="662" y="25">InService</text></g>
    <g class="node node--call"><rect x="0" y="130" width="160" height="50" rx="8" /><text x="80" y="155">Terminating</text></g>
    <g class="node node--proc"><rect x="194" y="130" width="160" height="50" rx="8" /><text x="274" y="155">Terminating:Wait</text></g>
    <g class="node node--muted"><rect x="388" y="130" width="160" height="50" rx="8" /><text x="468" y="155">Proceed</text></g>
    <g class="node node--muted"><rect x="582" y="130" width="160" height="50" rx="8" /><text x="662" y="155">Terminated</text></g>
    <path class="edge" d="M160 25H194" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M354 25H388" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M548 25H582" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M662 50V90H80V130" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M160 155H194" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M354 155H388" marker-end="url(#a1005-arrow)" />
    <path class="edge" d="M548 155H582" marker-end="url(#a1005-arrow)" />
    <text class="edge-label" x="274" y="72">your action runs</text>
    <text class="edge-label" x="274" y="202">your action runs</text>
    <text class="edge-label" x="480" y="84">scale in</text>
  </svg>
  <figcaption>The instance leaves a wait state when you complete the action or when the timeout ends</figcaption>
</figure>

You need two hooks, one per direction:

```
aws autoscaling put-lifecycle-hook --auto-scaling-group-name shop-worker \
  --lifecycle-hook-name drain-on-terminate \
  --lifecycle-transition autoscaling:EC2_INSTANCE_TERMINATING \
  --heartbeat-timeout 900 --default-result CONTINUE
```

Use `autoscaling:EC2_INSTANCE_LAUNCHING` for the launch side. The settings that matter:

| Setting | Meaning |
|---|---|
| `--heartbeat-timeout` | how long the instance may wait; 3600 seconds (1 hour) by default, and you can extend it with heartbeats |
| `--default-result` | what happens at the timeout: `CONTINUE` goes on with the launch or the termination; `ABANDON` stops a launch (the instance is terminated) and skips other remaining hooks |
| `record-lifecycle-action-heartbeat` | restarts the timeout when you need more time |
| `complete-lifecycle-action` | ends the wait early with `CONTINUE` or `ABANDON` |

```
aws autoscaling complete-lifecycle-action --lifecycle-action-result CONTINUE \
  --auto-scaling-group-name shop-worker --lifecycle-hook-name drain-on-terminate \
  --instance-id i-0abc123def456789a
```

How your code hears about the wait:

| Route | Use it when |
|---|---|
| inside the instance: poll IMDS `autoscaling/target-lifecycle-state` (with an IMDSv2 token), or a user data script | the action runs on the instance: drain connections, flush a buffer, upload logs |
| outside: an EventBridge rule on `EC2 Instance-launch Lifecycle Action` or `EC2 Instance-terminate Lifecycle Action` events, with a Lambda function, SNS topic or SQS queue as target | the action runs elsewhere: update a registry, deregister from a monitor, call an API |

The event carries a token; the code that finishes the job calls `complete-lifecycle-action` with it (or with the instance ID). An instance role that calls the API needs `autoscaling:CompleteLifecycleAction`. With the console, hooks notify EventBridge by default; hooks created in the CLI send notifications to SNS, SQS or Lambda targets when you give a target ARN (and a role for SNS and SQS).

Typical uses:

- **Launch:** fetch secrets and config, warm caches or run a smoke test, then join the load balancer. With a launch hook the instance is initialized before `InService`, so the grace period can be 0.
- **Terminate:** stop taking jobs, finish the current one, upload logs or a dump, then let go. A hook is best effort: when its action is abandoned the instance still terminates. For mandatory cleanup an **instance lifecycle policy** can move such instances to a retained state for a human to look at.

> **Note:** A hook nobody completes holds the instance until the timeout. A broken launch hook turns every scale-out into an hour of waiting, and counts as capacity you pay for but do not have. Alarm on instances sitting in `Pending:Wait` and put a short heartbeat timeout on new hooks.

## Warm pools

A **warm pool** keeps pre-initialized instances next to the group. On scale-out the group takes one from the pool instead of booting from scratch (a warm start). If the pool is empty, the group launches normally (a cold start).

| Setting | Notes |
|---|---|
| pool state | `Stopped` (pay only for volumes and addresses), `Hibernated` (RAM saved to the root volume) or `Running` (full price, discouraged) |
| size | by default maximum capacity minus desired capacity; `MaxGroupPreparedCapacity` and a minimum size bound it |
| reuse policy | optionally return instances to the pool on scale-in instead of terminating them |

```
aws autoscaling put-warm-pool --auto-scaling-group-name shop-web \
  --pool-state Stopped --min-size 2
```

Constraints: the root device must be EBS; user data does not finish before a stop, so initialization belongs in a launch lifecycle hook; no Spot in mixed groups, no instance weights, no SSM AMI alias. A refresh replaces the in-service instances first and the pool afterwards. A warm pool costs money even when idle, so add one only when the first boot (a long data load, a big image) causes visible latency.

> **Key idea:** To change what runs in a group, start an instance refresh with a numbered template version, sensible healthy percentages and a rollback alarm; use lifecycle hooks when code must run before an instance joins or after it leaves.

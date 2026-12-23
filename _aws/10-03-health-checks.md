---
title: "Health & replacement"
order: 3
level: scaling-and-fleet
summary: "How a group decides an instance is unhealthy, why you must switch on load balancer checks, the grace period, the 10 percent replacement rule and the instance maintenance policy."
topics: ["health check", "grace period", "maintenance policy", "set-instance-health"]
takeaways:
  - "By default only EC2 status checks count; add `--health-check-type ELB` or the group ignores a failing target."
  - "A stopped or terminated instance is replaced at once; an `impaired` status check gets a few minutes of patience."
  - "The grace period defaults to 300 s in the console and to 0 in the CLI and SDKs."
  - "Unhealthy instances are replaced at most 10 percent of the group at a time, or one at a time for small groups."
  - "A maintenance policy with min 100 percent launches the replacement first; the default terminates first."
---

## What the group looks at

A group checks every `InService` instance on a schedule and replaces the ones it finds unhealthy. What counts as unhealthy depends on the check types you turned on.

| Check | What it tests | On by default |
|---|---|---|
| EC2 status checks and scheduled events | the instance is `running` and the system and instance status checks are not `impaired` | yes, cannot be removed |
| Elastic Load Balancing | the target group reports the instance as unhealthy | **no**: set `--health-check-type ELB` |
| VPC Lattice | the Lattice target group says unhealthy | no |
| EBS | the attached volumes are reachable and pass I/O status checks | no |
| custom | your own tool calls `set-instance-health` | n/a |

The EC2 check answers "is the machine alive". It does not know whether your web server answers. That is the load balancer's job, and the group only listens to the balancer after you ask:

```
aws autoscaling update-auto-scaling-group --auto-scaling-group-name shop-web \
  --health-check-type ELB --health-check-grace-period 120
```

From then on, when the target group reports an instance `unhealthy`, the group marks it unhealthy on its next periodic check and replaces it. If the target group has a deregistration delay, the group waits for in-flight requests (or the delay) before it terminates the instance. How the balancer decides is in [Target groups]({{ site.baseurl }}{% link _aws/08-07-target-groups.md %}).

> **Note:** The group trusts the target group health check, so keep that check shallow: "the process answers" or "the database pool works". A health endpoint that calls every dependency turns one slow downstream into a replacement of the whole fleet.

### How the EC2 check reacts

| Situation | Group action |
|---|---|
| state is `stopping`, `stopped`, `shutting-down` or `terminated` | unhealthy immediately, replaced |
| status check `impaired` | waits a few minutes for AWS to fix it, then replaces |
| status check `insufficient-data` | no action |
| a scheduled event with high confidence of impairment (for example degraded GPUs) | replaced at once |
| other scheduled events | replaced when the event begins |

Because a `stop` counts as failure, do maintenance on a group member through Standby (previous module), not through `stop-instances`.

## The grace period

A new instance needs time to boot, start the app and pass its first load balancer checks, and the balancer starts checking it as soon as it is registered. The **health check grace period** is the time the group ignores health results for a new instance after it reaches `InService`.

| Setting | Value |
|---|---|
| default in the console | 300 seconds |
| default in the CLI and SDKs | 0 seconds, which turns the grace period off |
| applies to | new instances, instances back from Standby, instances you attach by hand |
| does **not** protect against | the instance leaving the `running` state: that is still immediate |

Too short a grace period causes the classic **replacement loop**: the group starts an instance, the app is not ready yet, the balancer says unhealthy, the group kills it and starts another. Look for many short-lived instances in the activity history. Too long a grace period leaves a really broken instance serving errors. Measure your slowest healthy boot and add a margin.

If you use a launch lifecycle hook (Rollouts module), the instance is initialized before it is `InService`, so the grace period can be 0.

The grace period is about *health*. A separate setting, the **default instance warmup**, is about *metrics*: how long a new instance is left out of the averages that scaling policies read (next module). Set both.

## How fast it replaces

By default the group launches the replacement while it terminates the old one. To avoid wiping out a fleet because of one bad check, it throttles itself:

- An instance that is no longer `running` is replaced immediately.
- For other unhealthy instances, while a scaling activity is in progress and the group is 10 percent or more under its desired capacity, the group waits for that activity first.
- When replacing, it takes at most **10 percent** of the desired capacity at a time and waits for each batch to pass its first check and its warmup. If 10 percent is less than one instance (a group of fewer than 10), it replaces one at a time, which can cause a dip.
- If a load balancer reports **all** instances unhealthy, the group may mark fewer of them than 10 percent, to give you time to fix the cause before it terminates everything.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Three signals lead to a replacement. EC2 status checks, load balancer health checks and a custom call to set-instance-health all lead to the group marking the instance unhealthy. The group then terminates it and launches a new one, at most 10 percent of the group at a time. Below, a note says that new instances are not judged during the grace period.">
    <defs><marker id="a1003-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="0" width="230" height="50" rx="8" /><text x="115" y="25">EC2 status checks</text></g>
    <g class="node node--proc"><rect x="0" y="70" width="230" height="50" rx="8" /><text x="115" y="95">ELB target health</text></g>
    <g class="node node--muted"><rect x="0" y="140" width="230" height="50" rx="8" /><text x="115" y="165">set-instance-health</text></g>
    <g class="node node--call"><rect x="320" y="70" width="190" height="50" rx="8" /><text x="415" y="95">mark unhealthy</text></g>
    <g class="node node--proc"><rect x="570" y="70" width="170" height="50" rx="8" /><text x="655" y="95">replace</text></g>
    <path class="edge" d="M230 25H275V95H320" marker-end="url(#a1003-arrow)" />
    <path class="edge" d="M230 95H320" marker-end="url(#a1003-arrow)" />
    <path class="edge" d="M230 165H275V95" />
    <path class="edge" d="M510 95H570" marker-end="url(#a1003-arrow)" />
    <text class="edge-label" x="540" y="62">max 10% at</text>
    <text class="edge-label" x="540" y="78">a time</text>
    <g class="node node--muted"><rect x="320" y="150" width="420" height="40" rx="8" /><text x="530" y="170">grace period: new instances are not judged</text></g>
  </svg>
  <figcaption>The EC2 check is always on; the load balancer check and your own checks count only when you turn them on</figcaption>
</figure>

## Replace first, then terminate

For a web tier that must not lose capacity while it heals, set an **instance maintenance policy**. It applies to health replacements, instance refreshes, maximum instance lifetime and rebalancing.

| Mode | You set | Behaviour |
|---|---|---|
| no policy (the default) | nothing | terminate and launch: the new instance starts while the old one is removed, so capacity can dip |
| terminate and launch | a minimum healthy percentage, 0 to 100 | the same, with a floor for how far capacity may fall |
| launch before terminating | a maximum healthy percentage, 100 to 200 (the minimum is fixed at 100) | a new instance is `InService` and warm before the old one is removed; costs a little extra during the swap |
| custom | both; the difference between them can be at most 100 | your balance of speed against availability |

```
aws autoscaling update-auto-scaling-group --auto-scaling-group-name shop-web \
  --instance-maintenance-policy MinHealthyPercentage=100,MaxHealthyPercentage=110
```

An instance counts as healthy and ready only after its first health check passes **and** the warmup time has gone by, so set the default instance warmup too. The policy does not cover an instance that vanishes (human termination, a Spot interruption, a scheduled retirement): those are replaced as fast as possible, and capacity can fall below the minimum meanwhile.

> **Note:** A `MinHealthyPercentage` of 100 needs room above `desired`. With a maximum size equal to the desired capacity, there is nowhere to launch the extra instance, so keep `--max-size` above the normal desired value and check the account's instance quota.

## Debugging an unhealthy instance

1. **Read the reason.** The scaling activity records why the group acted.

   ```
   aws autoscaling describe-scaling-activities --auto-scaling-group-name shop-web \
     --query 'Activities[?contains(Cause, `health`)].[StartTime,Description,Cause]' --max-items 10
   ```

2. **Find the layer.** An EC2 status check failure points at the machine (disk full, kernel panic, network). An ELB failure points at the app, the port, the security group between balancer and instance, or the check path. The target group lists a reason code per target.
3. **Keep the evidence.** Put the instance into Standby, which also stops health checks, then connect with Session Manager and read the logs. A terminated instance takes its logs and disk with it unless you shipped them elsewhere.
4. **Stop the churn** while you investigate: suspend only the processes you need to stop (`ReplaceUnhealthy`, or `Terminate`), and resume them afterwards.

   ```
   aws autoscaling suspend-processes --auto-scaling-group-name shop-web \
     --scaling-processes ReplaceUnhealthy
   aws autoscaling resume-processes --auto-scaling-group-name shop-web \
     --scaling-processes ReplaceUnhealthy
   ```

| Process | What suspending it stops |
|---|---|
| `Launch`, `Terminate` | adding and removing instances |
| `ReplaceUnhealthy` | terminating and replacing unhealthy instances |
| `HealthCheck` | marking instances unhealthy at all |
| `AddToLoadBalancer` | registering new instances with the target group |
| `AlarmNotification`, `ScheduledActions` | dynamic scaling and scheduled actions |
| `AZRebalance`, `InstanceRefresh` | rebalancing zones and instance refreshes |

A suspended process is a loaded gun on the table: write the resume step into the same ticket. The service can also suspend processes itself (an "administrative suspension") for a group that has failed to launch anything for over 24 hours.

To tell the group about a problem only your monitoring can see, mark the instance yourself; it will be replaced like any other:

```
aws autoscaling set-instance-health --instance-id i-0abc123def456789a --health-status Unhealthy
```

The same command with `Healthy` undoes it, but that is only useful while `ReplaceUnhealthy` or `Terminate` is suspended; otherwise the instance is probably already terminating and the call fails.

> **Note:** A replacement is a new machine. An Elastic IP that was on the old instance is not moved, and EBS volumes are detached or deleted with it (by their `DeleteOnTermination` flag). Anything the instance must keep belongs outside it, or in a lifecycle hook that moves it.

> **Key idea:** Turn on the load balancer health check type, size the grace period to your real boot time, and let a maintenance policy launch the replacement before it removes the old instance.

---
title: "Groups"
order: 2
level: scaling-and-fleet
summary: "The Auto Scaling group: minimum, desired and maximum, zones and subnets, attaching a load balancer, instance states, and how the group picks which instance to remove."
topics: ["Auto Scaling group", "desired capacity", "termination policy", "scale-in protection"]
takeaways:
  - "A group holds `min <= desired <= max` and always works toward `desired`; policies and schedules only move that number."
  - "Give the group one subnet per Availability Zone, at least two zones; it balances instances across them by default."
  - "New instances are registered with the load balancer before they count as `InService`."
  - "On scale-in the group first picks the fullest zone, then the instance on an outdated template version."
  - "Scale-in protection does not stop health-check replacement, Spot interruptions or manual termination."
---

## What a group does

An **Auto Scaling group** is a named set of instances managed as one unit. You give it three numbers and a template:

| Setting | Meaning |
|---|---|
| `min-size` | the group never goes below it; policies cannot lower the desired capacity under it |
| `max-size` | the group never goes above it; policies cannot raise the desired capacity over it |
| `desired-capacity` | how many instances it tries to run right now |
| launch template + version | what each new instance looks like (previous module) |
| `vpc-zone-identifier` | the subnets it may launch into, as a comma separated list |

With no scaling policy and no schedule the group stays at the desired capacity forever: if an instance dies, a new one replaces it. That alone is useful: a group of size 1 is a self-healing single server. A manual change of the desired capacity is capped by min and max, except that in the console a value above max raises max for you.

There is no charge for the group. You pay for the instances, volumes and alarms it creates, and an instance is billed from the moment it launches, including the time before it is `InService`.

```
aws autoscaling create-auto-scaling-group \
  --auto-scaling-group-name shop-web \
  --launch-template 'LaunchTemplateName=shop-web,Version=$Default' \
  --min-size 2 --max-size 6 --desired-capacity 2 \
  --vpc-zone-identifier "subnet-0a1111111111111aa,subnet-0b2222222222222bb,subnet-0c3333333333333cc" \
  --target-group-arns arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-web/943f017f100becff \
  --health-check-type ELB --health-check-grace-period 120 \
  --default-instance-warmup 120 \
  --tags 'Key=Name,Value=shop-web,PropagateAtLaunch=true' 'Key=app,Value=shop,PropagateAtLaunch=true'
```

The health check and warmup options are explained in the next two modules. `PropagateAtLaunch=true` copies a tag onto each instance, so cost reports can group by it.

## Zones and subnets

The subnets you list decide the Availability Zones. Use **one private subnet per zone**, in at least two zones, so that a zone failure removes only part of the capacity. The group spreads instances evenly; that is the main reason to use a group instead of a few hand-made instances. Build the subnets as in [Subnets]({{ site.baseurl }}{% link _aws/06-02-subnets.md %}).

What happens when a zone cannot give an instance (no capacity, or a bad subnet) is the **Availability Zone distribution** strategy:

| Strategy | If launches fail in one zone | Pick it for |
|---|---|---|
| `balanced-best-effort` (default) | tries another healthy zone, so the group may be uneven for a while | stateless web and worker tiers |
| `balanced-only` | keeps trying the same zone to stay even | quorum systems, or groups that can lose a zone and still serve |
| `reservations-then-balanced` | fills Capacity Reservations first, then balances | cost-driven use of reserved GPU or HPC capacity |

When an uneven group can be fixed (a zone recovers, or you add one), the group **rebalances**: it launches into the thin zone and then terminates in the full one. Plan capacity so that losing one zone still leaves enough instances: with 3 zones and a need for 4 instances, run at least 6.

> **Note:** Do not list a subnet in a zone where the chosen instance type is not sold. The launch there fails again and again, and the activity history shows "instance type not supported in your requested Availability Zone".

## Behind a load balancer

Attach the group to one or more target groups (`--target-group-arns`), and it registers and deregisters instances for you. A new instance is registered **before** it is marked `InService`. On scale-in the instance is deregistered first, existing connections drain until the target group's deregistration delay ends (300 seconds by default, see [Target groups]({{ site.baseurl }}{% link _aws/08-07-target-groups.md %})) and only then does the instance go away.

Attaching a target group does not by itself make the group react to load-balancer health: that needs `--health-check-type ELB` (next module).

## Instance states

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Instance states in an Auto Scaling group. A new instance is Pending and becomes InService once it is configured and passes its EC2 checks. From InService it can go to Terminating and then Terminated on scale in or when unhealthy. It can also enter Standby and exit again, or be detached from the group.">
    <defs><marker id="a1002-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="140" height="56" rx="8" /><text x="70" y="28">Pending</text></g>
    <g class="node node--ok"><rect x="190" y="0" width="150" height="56" rx="8" /><text x="265" y="28">InService</text></g>
    <g class="node node--call"><rect x="390" y="0" width="170" height="56" rx="8" /><text x="475" y="28">Terminating</text></g>
    <g class="node node--muted"><rect x="610" y="0" width="130" height="56" rx="8" /><text x="675" y="28">Terminated</text></g>
    <g class="node node--proc"><rect x="190" y="140" width="150" height="56" rx="8" /><text x="265" y="168">Standby</text></g>
    <g class="node node--muted"><rect x="390" y="140" width="170" height="56" rx="8" /><text x="475" y="168">detached</text></g>
    <path class="edge" d="M140 28H190" marker-end="url(#a1002-arrow)" />
    <path class="edge" d="M340 28H390" marker-end="url(#a1002-arrow)" />
    <path class="edge" d="M560 28H610" marker-end="url(#a1002-arrow)" />
    <path class="edge" d="M235 56V140" marker-end="url(#a1002-arrow)" />
    <path class="edge" d="M295 140V56" marker-end="url(#a1002-arrow)" />
    <path class="edge" d="M330 56V92H475V140" marker-end="url(#a1002-arrow)" />
    <text class="edge-label" x="165" y="18">ready</text>
    <text class="edge-label" x="365" y="18">out</text>
    <text class="edge-label" x="585" y="18">done</text>
    <text class="edge-label" x="190" y="104">enter</text>
    <text class="edge-label" x="344" y="116">exit</text>
    <text class="edge-label" x="405" y="84">detach</text>
  </svg>
  <figcaption>Scale-in, an unhealthy check or a manual terminate lead to Terminating; hooks add wait states on both sides (Rollouts module)</figcaption>
</figure>

| State | What it means |
|---|---|
| `Pending` | launched, still being configured; counts for billing, not for capacity |
| `InService` | part of the group, counted in the desired capacity, registered with the load balancer |
| `Standby` | still managed and billed, but out of service and not health checked; use it to debug or to patch by hand |
| `Terminating` | deregistered from the load balancer; cannot be put back |
| detached | no longer in the group; you manage it alone, or attach it to another group |

Standby is the safe way to stop or reboot a group member. A plain `stop` or `reboot` from the EC2 side makes the group see an instance that is not `running`, mark it unhealthy and replace it.

```
aws autoscaling enter-standby --auto-scaling-group-name shop-web \
  --instance-ids i-0abc123def456789a --should-decrement-desired-capacity
aws autoscaling exit-standby --auto-scaling-group-name shop-web \
  --instance-ids i-0abc123def456789a
```

`--should-decrement-desired-capacity` stops the group from launching a replacement while the instance is parked.

## Which instance goes first

When the group must shrink, it does not pick at random. The **default termination policy** works in this order:

1. Find the Availability Zone with the most instances (and at least one unprotected one). Balance across zones beats any policy.
2. In that zone, prefer an instance that uses an outdated configuration: first one launched from a launch configuration, then one from a different launch template, then one on the oldest version of the current template.
3. Among the rest, the one closest to its next billing hour, otherwise a random one. (Most EC2 usage is billed per second now, so this rule matters little.)

You can replace the policy with a predefined one:

| Policy | Terminates | Use it when |
|---|---|---|
| `Default` | as above | almost always |
| `OldestLaunchTemplate` | instances on the oldest or a non-current template | you are phasing out an old configuration |
| `OldestInstance` | the longest-running instance | you are moving to a new instance type gradually |
| `NewestInstance` | the newest instance | you are testing a new configuration and want it gone quickly |
| `AllocationStrategy` | the instance that least fits the Spot or On-Demand allocation strategy | a mixed instances group whose preferred types changed |

Instances that the group already marked unhealthy bypass the policy.

### Protecting an instance

**Scale-in protection** lists instances the group must not pick on scale-in. Set it for new instances with `--new-instances-protected-from-scale-in`, or per instance:

```
aws autoscaling set-instance-protection --auto-scaling-group-name shop-web \
  --instance-ids i-0abc123def456789a --protected-from-scale-in
```

A worker can protect itself while it holds a long job and clear the flag when it is idle. It is no shield against:

- replacement after a failed health check,
- a Spot interruption,
- a manual `terminate-instance-in-auto-scaling-group`,
- an instance refresh, unless the refresh is told how to treat protected instances (Rollouts module).

If every instance is protected and the group needs to shrink, the desired capacity drops but nothing is terminated until protection is removed.

For a worker that needs time to finish its job, protection is a blunt tool. A **termination lifecycle hook** gives it a bounded window to drain instead (Rollouts module).

## Deleting a group

Deleting a group terminates its instances. `--force-delete` skips the termination hooks. The group has a **deletion protection** setting with three levels: none (default), prevent force deletion (empty groups can still be deleted) and prevent all deletion. Use the middle level for production groups.

## Looking at a group

```
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names shop-web \
  --query 'AutoScalingGroups[0].Instances[].[InstanceId,AvailabilityZone,LifecycleState,HealthStatus,ProtectedFromScaleIn]' \
  --output table
aws autoscaling describe-scaling-activities --auto-scaling-group-name shop-web --max-items 10
aws autoscaling enable-metrics-collection --auto-scaling-group-name shop-web --granularity "1Minute"
```

The group's own metrics (`GroupInServiceInstances`, `GroupDesiredCapacity` and others in the `AWS/AutoScaling` namespace) are off by default and free at one-minute resolution once enabled. Turn them on: dashboards and the queue-backlog scaling policy in the next modules need them. For output filtering see [Output & query]({{ site.baseurl }}{% link _aws/02-04-output-and-query.md %}).

> **Key idea:** A group is `min`, `max` and `desired` plus a template and subnets; everything else (policies, checks, refreshes) only moves those numbers or replaces members, so read its scaling activities first when something looks wrong.

---
title: "Scaling policies"
order: 4
level: scaling-and-fleet
summary: "Target tracking, step, scheduled and predictive scaling, instance warmup, and scaling a worker fleet on SQS backlog per instance with metric math."
topics: ["target tracking", "step scaling", "scheduled action", "predictive scaling"]
takeaways:
  - "Start with target tracking: pick a metric that falls when you add instances and a target value, like 50 percent CPU."
  - "With several target tracking policies the group scales out if any wants to, and in only if all agree."
  - "Set the default instance warmup, or new instances distort the averages and cause extra scale-out."
  - "Queue depth alone is a bad target; queue backlog per instance (messages divided by `InService` instances) works."
  - "Run predictive scaling in `ForecastOnly` first; it only adds capacity, so keep a dynamic policy for scale-in."
---

## Four ways to change the desired capacity

A scaling policy never launches an instance itself. It changes **desired capacity**, always inside `min` and `max`, and the group does the rest.

| Method | Reacts to | Use it for |
|---|---|---|
| fixed size | nothing; the group heals itself | a singleton, a small stable service |
| scheduled action | the clock | a known pattern: business hours, a nightly batch |
| dynamic: target tracking | a metric drifting from a target | the default choice for load that follows CPU, requests or backlog |
| dynamic: step scaling | a CloudWatch alarm, in sized steps | when you want different reactions for small and big breaches |
| predictive | a forecast from the past two weeks | cyclical traffic and slow-booting instances |

(A manual `set-desired-capacity` is the fifth way, and the quickest during an incident.) You can combine them. When several policies each compute a desired capacity, the group takes the **largest**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 160" role="img" aria-label="The control loop of a dynamic scaling policy. A CloudWatch metric feeds an alarm, which triggers the scaling policy, which changes the desired capacity, which makes the group launch or remove instances. The instances change the load per instance, and the metric is measured again.">
    <defs><marker id="a1004-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="120" height="50" rx="8" /><text x="60" y="25">metric</text></g>
    <g class="node node--muted"><rect x="156" y="0" width="120" height="50" rx="8" /><text x="216" y="25">alarm</text></g>
    <g class="node node--call"><rect x="312" y="0" width="120" height="50" rx="8" /><text x="372" y="25">policy</text></g>
    <g class="node node--ok"><rect x="468" y="0" width="120" height="50" rx="8" /><text x="528" y="25">desired</text></g>
    <g class="node node--proc"><rect x="624" y="0" width="120" height="50" rx="8" /><text x="684" y="25">instances</text></g>
    <path class="edge" d="M120 25H156" marker-end="url(#a1004-arrow)" />
    <path class="edge" d="M276 25H312" marker-end="url(#a1004-arrow)" />
    <path class="edge" d="M432 25H468" marker-end="url(#a1004-arrow)" />
    <path class="edge" d="M588 25H624" marker-end="url(#a1004-arrow)" />
    <path class="edge" d="M684 50V120H60V50" marker-end="url(#a1004-arrow)" />
    <text class="edge-label" x="372" y="110">load per instance changes, the metric is read again</text>
    <text class="edge-label" x="60" y="72">70% vs 50</text>
    <text class="edge-label" x="216" y="72">made for you</text>
    <text class="edge-label" x="372" y="72">add 2</text>
    <text class="edge-label" x="528" y="72">within min, max</text>
  </svg>
  <figcaption>A target tracking policy is this loop with the alarm and the arithmetic managed by the service</figcaption>
</figure>

## Target tracking

You give a metric and a target value. The service creates and manages the CloudWatch alarms (a high one and a low one) and computes how many instances to add or remove, like a thermostat.

```json
{
  "PredefinedMetricSpecification": { "PredefinedMetricType": "ASGAverageCPUUtilization" },
  "TargetValue": 50.0
}
```

```
aws autoscaling put-scaling-policy --auto-scaling-group-name shop-web \
  --policy-name cpu-50 --policy-type TargetTrackingScaling \
  --target-tracking-configuration file://cpu-50.json
```

Predefined metrics:

| Metric | Measures |
|---|---|
| `ASGAverageCPUUtilization` | average CPU of the group |
| `ASGAverageNetworkIn`, `ASGAverageNetworkOut` | average bytes in or out per instance |
| `ALBRequestCountPerTarget` | requests per target for one target group (needs `ResourceLabel`) |
| `ASGAverageCPUUtilizationHighResolution` | CPU at sub-minute resolution, when the instances publish it |

For the request count, name the target group in the specification: `"ResourceLabel": "app/shop-alb/50dc6c495c0c9188/targetgroup/shop-web/943f017f100becff"`. For throughput metrics the target value is the average per instance for one minute.

How to choose:

- **Pick a metric that moves in proportion to the number of instances.** CPU averaged over the group falls when you add instances, so it works. The load balancer's `RequestCount` (all requests, not per target), the `Latency` metric and the SQS queue length do not: they do not change when the group grows.
- **Use one-minute data.** EC2 metrics come every five minutes unless the template enables detailed monitoring. A policy on five-minute data reacts slowly.
- **Aim as high as you can afford.** The target value is your normal utilization; keep a buffer for spikes. At 50 percent CPU the load can double before the group saturates; at 70 percent the buffer is much smaller.
- **Expect a gap on small groups.** The group rounds up when adding (1.5 instances needed means two) and does not scale in unless it is sure it would not oscillate. With 2 instances, CPU can sit well under the target.
- **Do not touch its alarms.** The service edits, replaces and deletes them as it learns the pattern.
- **Missing data stops it.** If the metric has no data points, the alarm goes `INSUFFICIENT_DATA` and the group cannot scale until data returns.

With several target tracking policies on different metrics, availability wins: the group scales out when **any** policy wants to, and scales in only when **all** of them (with scale-in turned on) want to. `DisableScaleIn: true` in the configuration turns off the scale-in half, for instance during a rollout.

## Instance warmup

A new instance has high CPU while it boots and warms caches, and it takes no traffic at full rate yet. If those numbers enter the group average, the policy over-reacts. **Default instance warmup** is the number of seconds after `InService` that an instance is left out of the aggregated metrics. It is not on by default; set it on the group (`--default-instance-warmup`).

During warmup the group:

- scales out only if the instances that are *not* warming up are above the target,
- counts warming instances as capacity, so one breach is not answered twice,
- blocks scale-in by policies until the warmup is over.

300 seconds is a reasonable starting point; shorten it until scale-out gets quicker without overshooting. The same value is used for instance refresh and for the maintenance policy, which is why it should be set once on the group. If you use a launch lifecycle hook, the instance is already initialized when it arrives and the warmup can be shorter.

## Step scaling

Step scaling reacts to a CloudWatch alarm you create, with different amounts for different breach sizes. Use it when target tracking does not fit: a metric that is not proportional, or a need to add many instances at once for a big breach.

An alarm on average CPU above 50 percent calls this scale-out policy. The bounds are measured from the alarm threshold:

```
aws autoscaling put-scaling-policy --auto-scaling-group-name shop-web \
  --policy-name cpu-step-out --policy-type StepScaling \
  --adjustment-type ChangeInCapacity --metric-aggregation-type Average \
  --step-adjustments MetricIntervalLowerBound=0,MetricIntervalUpperBound=20,ScalingAdjustment=2 \
                     MetricIntervalLowerBound=20,ScalingAdjustment=4
```

| Breach (threshold 50) | Metric value | Adds |
|---|---|---|
| 0 to under 20 | 50 up to 70 | 2 instances |
| 20 and above | 70 or more | 4 instances |

Adjustment types: `ChangeInCapacity` (add or remove N), `ExactCapacity` (set to N) and `PercentChangeInCapacity` (a percent of the current size, rounded toward zero but never below 1 instance, with `MinAdjustmentMagnitude` as a floor). Steps must not overlap or leave a gap, and the outermost steps leave one end open. You need a second alarm and policy for scale-in, and the alarms are yours to maintain. **Simple scaling** (one adjustment and a cooldown period between activities) is the older form; AWS recommends target tracking or step scaling instead of it.

## Scheduled actions

A scheduled action sets min, max and desired capacity at a time, once or on a cron rhythm. The cron format has five fields (minute, hour, day of month, month, day of week) and a time zone. In the CLI the start and end times are in UTC, while `--time-zone` uses IANA names and follows daylight saving.

```
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name shop-web \
  --scheduled-action-name weekday-morning --recurrence "30 6 * * 1-5" \
  --time-zone Europe/Bucharest --min-size 4 --desired-capacity 6
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name shop-web \
  --scheduled-action-name weekday-evening --recurrence "0 20 * * 1-5" \
  --time-zone Europe/Bucharest --min-size 2 --desired-capacity 2
```

After the morning action runs, dynamic policies continue to adjust within the new min and max. Do not forget the matching scale-in action: for every scale-out you schedule, schedule the way back down. For a cheaper night, also lower `min-size`, or dynamic scale-in stops at the day's minimum.

## Predictive scaling

Predictive scaling reads the load history of the group (at least 24 hours of data; two weeks work best; it looks at up to the past 14 days), forecasts the next 48 hours hour by hour, refreshes the forecast every 6 hours, and launches capacity **ahead** of the load. It suits traffic with a daily or weekly rhythm, and applications that take long to boot.

```json
{
  "MetricSpecifications": [
    { "TargetValue": 40, "PredefinedMetricPairSpecification": { "PredefinedMetricType": "ASGCPUUtilization" } }
  ],
  "Mode": "ForecastOnly"
}
```

```
aws autoscaling put-scaling-policy --auto-scaling-group-name shop-web \
  --policy-name cpu40-predictive --policy-type PredictiveScaling \
  --predictive-scaling-configuration file://predictive.json
```

- **Start in `ForecastOnly`.** It records forecasts without scaling. Read them in the console, and switch `Mode` to `ForecastAndScale` when they match reality.
- **It only scales out.** Forecast load falling does not remove instances; keep a target tracking policy for scale-in.
- **Lead time.** By default capacity is added at the start of the forecast hour; `SchedulingBufferTime` (seconds) launches earlier so instances are warm in time. Set the default instance warmup with it.
- **Maximum capacity.** By default it respects `max-size`. The `MaxCapacityBreachBehavior` and `MaxCapacityBuffer` settings can raise the maximum when a forecast approaches it, and the raised value stays until you lower it by hand; use with care.
- **Same-size instances.** It assumes every instance has equal capacity; with mixed instance types the forecast can be wrong.
- **New group, new history.** Replacing a group with a fresh one restarts the 24 hours of learning.

## Scaling workers on queue backlog

The order workers read from an SQS queue. The number of messages waiting is not a usable target by itself, because it does not fall in proportion to the group size. The usable metric is **backlog per instance**: waiting messages divided by instances in service. The target value is the backlog one instance can clear within your allowed delay: allowed latency divided by processing time per message. Allowed 30 seconds and 0.3 seconds per message gives 100.

Metric math builds that metric without any code of your own:

```json
{
  "CustomizedMetricSpecification": {
    "Metrics": [
      {
        "Label": "Messages waiting in the queue",
        "Id": "m1",
        "MetricStat": {
          "Metric": {
            "MetricName": "ApproximateNumberOfMessagesVisible",
            "Namespace": "AWS/SQS",
            "Dimensions": [{ "Name": "QueueName", "Value": "shop-orders" }]
          },
          "Stat": "Sum"
        },
        "ReturnData": false
      },
      {
        "Label": "Instances in service",
        "Id": "m2",
        "MetricStat": {
          "Metric": {
            "MetricName": "GroupInServiceInstances",
            "Namespace": "AWS/AutoScaling",
            "Dimensions": [{ "Name": "AutoScalingGroupName", "Value": "shop-worker" }]
          },
          "Stat": "Average"
        },
        "ReturnData": false
      },
      { "Label": "Backlog per instance", "Id": "e1", "Expression": "m1 / m2", "ReturnData": true }
    ]
  },
  "TargetValue": 100
}
```

Save it as `backlog.json` and attach it with `put-scaling-policy ... --policy-type TargetTrackingScaling --target-tracking-configuration file://backlog.json`. `GroupInServiceInstances` exists only after you enable group metrics (previous module). Messages that a stopped worker did not finish go back to the queue after the visibility timeout, but protect busy workers from scale-in (Groups module) or drain them with a termination hook, so that work is not repeated.

> **Note:** If the metric can reach zero (an empty queue), the group may scale in to its `min-size`. Set `min-size` to 0 only for a worker group that you are happy to see start from nothing.

## Reading and testing scaling

| To see | Look at |
|---|---|
| what the group did and why | `describe-scaling-activities` (cause text names the alarm or policy) |
| which policies exist | `describe-policies --auto-scaling-group-name shop-web` |
| whether a policy is fighting a schedule | the largest desired capacity wins; check each policy |
| why nothing scales | `INSUFFICIENT_DATA` on the alarm, `max-size` reached, group in warmup, a suspended `AlarmNotification` process |
| to run a policy by hand | `execute-policy --auto-scaling-group-name shop-web --policy-name cpu-step-out` |

For the alarm side (periods, missing data, composite alarms) see the CloudWatch section; for alerting on a scaling loop that has run away, the [alerting rules in the Observability course]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) is the place to start.

> **Key idea:** Choose target tracking on a metric that really falls when instances are added, tell the group how long a new instance needs to warm up, and let schedules and forecasts handle the patterns you can predict.

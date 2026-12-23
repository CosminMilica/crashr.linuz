---
title: "Alarms"
order: 3
level: cloudwatch
summary: "How a CloudWatch metric alarm decides its state: period, evaluation periods and datapoints to alarm, missing data, percentile alarms, and what an alarm can do on a state change."
topics: ["put-metric-alarm", "datapoints to alarm", "missing data", "SNS"]
takeaways:
  - "An alarm has three states, `OK`, `ALARM` and `INSUFFICIENT_DATA`; actions run on a change of state, not while it lasts."
  - "`DatapointsToAlarm` out of `EvaluationPeriods` (M of N) filters blips; the points need not be consecutive."
  - "Choose `--treat-missing-data` per metric: `notBreaching` for error counts, `breaching` for heartbeats, `missing` for EC2 actions."
  - "The alarm period must be at least the metric's resolution: EC2 basic monitoring needs 300 seconds or more."
  - "The SNS topic policy must let `cloudwatch.amazonaws.com` publish, scoped by `aws:SourceArn` and `aws:SourceAccount`."
---

## What an alarm is

An alarm watches one metric (or a metric expression) and compares it with a threshold over time. When the verdict changes, the alarm changes state and can run actions. It is the part of CloudWatch that wakes people or machines. The principles of what is worth waking someone for are in the Observability course ([alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) and [paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %})); this module is how CloudWatch evaluates one. The next module covers composite, anomaly and other alarm types, and the [scaling module]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}) shows alarms driving Auto Scaling.

| State | Meaning |
|---|---|
| `OK` | the metric is inside the threshold |
| `ALARM` | the metric is outside the threshold for long enough |
| `INSUFFICIENT_DATA` | the alarm is new, the metric has no data, or there are too few points to decide |

Next to the state there is an **evaluation state** you read with `describe-alarms`: `PARTIAL_DATA` (a quota stopped some data from being read), `IN_WARM_UP` (the alarm is not evaluating yet), `EVALUATION_ERROR` (a configuration mistake; read `StateReason`) and `EVALUATION_FAILURE` (a temporary CloudWatch problem).

## How the evaluation works

Three settings decide the verdict.

| Setting | CLI option | Meaning |
|---|---|---|
| **Period** | `--period` | seconds per data point the alarm looks at (the length of one aggregation) |
| **Evaluation periods** | `--evaluation-periods` | N: how many of the latest points are examined |
| **Datapoints to alarm** | `--datapoints-to-alarm` | M: how many of those N must breach to go to `ALARM` |

With M equal to N, the metric must breach on every point. With M smaller than N you have an "M out of N" alarm, and the breaching points need not be consecutive. A 3-of-5 alarm tolerates a metric that jumps around the threshold; a 5-of-5 alarm waits for a clean, sustained breach.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 176" role="img" aria-label="Five one-minute data points are evaluated against a threshold of 10 with the setting 3 out of 5. The values from oldest to newest are 7, 12, 6, 14 and 13. The points 12, 14 and 13 are above the threshold. Three points breach, so the alarm goes to ALARM.">
    <defs><marker id="a1803-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="55" y="10">oldest</text>
    <text class="edge-label" x="645" y="10">newest</text>
    <g class="node node--ok"><rect x="0" y="22" width="110" height="40" rx="8" /><text x="55" y="42">7</text></g>
    <g class="node node--call"><rect x="148" y="22" width="110" height="40" rx="8" /><text x="203" y="42">12</text></g>
    <g class="node node--ok"><rect x="296" y="22" width="110" height="40" rx="8" /><text x="351" y="42">6</text></g>
    <g class="node node--call"><rect x="444" y="22" width="110" height="40" rx="8" /><text x="499" y="42">14</text></g>
    <g class="node node--call"><rect x="592" y="22" width="108" height="40" rx="8" /><text x="646" y="42">13</text></g>
    <path class="edge" d="M350 66V108" marker-end="url(#a1803-arrow)" />
    <text class="edge-label" x="500" y="92">threshold 10, 3 of 5 breach</text>
    <g class="node node--call"><rect x="200" y="110" width="300" height="40" rx="8" /><text x="350" y="130">ALARM</text></g>
  </svg>
  <figcaption>Period 60 s, evaluation periods 5, datapoints to alarm 3: three breaching points in the window are enough, even with gaps</figcaption>
</figure>

Rules that explain most surprises:

- **Evaluated every minute.** For periods of one minute or longer the alarm runs once a minute over a sliding window of `period x evaluation periods`, not once per period. Sub-minute (high-resolution) alarms run every 10 seconds and cost more.
- **Period at least the resolution.** The alarm period must be equal to or longer than how often the metric is written. EC2 basic monitoring is one point per five minutes, so use 300 or more. For a one-minute alarm on EC2, turn on detailed monitoring.
- **Long windows.** If `period x evaluation periods` is longer than one day, the alarm is evaluated once an hour, and only on data up to the top of the hour. Do not use such an alarm to catch a failure fast.
- **Calendar windows.** By default the window slides. For jobs tied to a day or a week (a nightly backup that must have run each calendar day) use the `EvaluationWindow` setting with a wall clock window in a time zone; it supports periods of 1 minute, 5 minutes, 1 hour, 1 day and 1 week. Never use it for alarms that drive Auto Scaling: it sees new data only after the period ends.
- **Timestamps.** Custom data stamped with the wrong clock makes alarms flip to `INSUFFICIENT_DATA` or fire late. Use UTC and the current time.

## Missing data

A metric can have no data point in a period: the job did not run, the host is down, or the metric only exists when something happens. Each alarm chooses how to count a gap.

| `--treat-missing-data` | A gap counts as | Use it for |
|---|---|---|
| `missing` (default) | no information; if every point is missing the alarm goes to `INSUFFICIENT_DATA` | EC2 alarms that stop, terminate, reboot or recover an instance |
| `notBreaching` | good | metrics that only exist when something goes wrong, such as an error count or `ThrottledRequests` |
| `breaching` | bad | a heartbeat or a metric that should always arrive: the producer stopping is the outage |
| `ignore` | keeps the current state | alarms that should not change on silence (DynamoDB metrics default to this) |

CloudWatch looks a little further back than N points to fill a window with real data before it applies this setting, and it avoids jumping to `ALARM` on one lone breaching point in an otherwise empty window. For the shop: the API 5xx count is `notBreaching` (no errors, no data), while the worker's "orders processed" heartbeat is `breaching`.

## Percentile alarms and few samples

An alarm can use a percentile such as `p99` instead of a statistic (`--extended-statistic p99`). With few requests a percentile is noisy: at night one slow request is the p99. Set `--evaluate-low-sample-count-percentile` to `ignore` and the alarm skips evaluation when there are fewer than 10 divided by (1 minus the percentile) points, which is 1,000 for p99. With `evaluate` it decides on whatever it has.

## What an alarm can do

Each state (`ALARM`, `OK`, `INSUFFICIENT_DATA`) has its own action list. Actions run when the state changes, not while it stays; Auto Scaling actions are the exception and repeat while the alarm stays in the state.

| Action | Notes |
|---|---|
| **SNS topic** | the standard way to notify people, chat and pagers (SNS in the messaging section) |
| **Lambda function** | custom automation, for example posting to a ticket system |
| **EC2 action** | stop, terminate, reboot or recover an instance (ARN `arn:aws:automate:eu-central-1:ec2:recover` and so on); needs the service-linked role for CloudWatch Events. Use `recover` for system status check failures and `reboot` for instance status check failures, and do not give both the same evaluation period |
| **Auto Scaling** | a scaling policy ARN, for step and simple scaling |
| **Systems Manager** | create an OpsItem or an Incident Manager incident; `ALARM` only |
| **Investigation** | start a CloudWatch investigation; `ALARM` only |

Every state change also goes to **EventBridge** as a `CloudWatch Alarm State Change` event (guaranteed delivery), which is how you route alarms to many targets. A rule for any alarm entering `ALARM` in the shop:

```json
{
  "source": ["aws.cloudwatch"],
  "detail-type": ["CloudWatch Alarm State Change"],
  "detail": {"state": {"value": ["ALARM"]}}
}
```

### Letting the alarm publish to SNS

The topic's resource policy must allow the CloudWatch service. Scope it to the alarms of your account, or the topic can be used by anyone's alarms (the confused deputy problem, explained in the [trust policies module]({{ site.baseurl }}{% link _aws/04-02-trust-policies.md %})):

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudWatchAlarms",
    "Effect": "Allow",
    "Principal": {"Service": "cloudwatch.amazonaws.com"},
    "Action": "sns:Publish",
    "Resource": "arn:aws:sns:eu-central-1:123456789012:shop-alerts",
    "Condition": {
      "ArnLike": {"aws:SourceArn": "arn:aws:cloudwatch:eu-central-1:123456789012:alarm:*"},
      "StringEquals": {"aws:SourceAccount": "123456789012"}
    }
  }]
}
```

If the topic is in another account, use the alarm account in both conditions. If the alarm name has non-ASCII characters, drop `aws:SourceArn` and keep `aws:SourceAccount`. A new email subscription must be confirmed before it receives anything.

## Create, test, read

A burst of 5xx from the shop API: at least three of five one-minute points with ten or more target 5xx responses. Missing data is fine because the metric only appears with errors.

```
aws cloudwatch put-metric-alarm --alarm-name shop-api-5xx --namespace AWS/ApplicationELB --metric-name HTTPCode_Target_5XX_Count --dimensions Name=LoadBalancer,Value=app/shop-alb/50dc6c495c0c9188 --statistic Sum --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 10 --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts --ok-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
aws cloudwatch wait alarm-exists --alarm-names shop-api-5xx
```

`put-metric-alarm` with an existing name replaces the alarm, so the same command in a script is idempotent; in Terraform the `aws_cloudwatch_metric_alarm` resource does it (see the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %})). Prove that the notification path works before the first real incident by forcing a state, which changes the state without touching the metric and reverts at the next evaluation:

```
aws cloudwatch set-alarm-state --alarm-name shop-api-5xx --state-value ALARM --state-reason "notification test"
aws cloudwatch describe-alarm-history --alarm-name shop-api-5xx --history-item-type StateUpdate --max-items 5
aws cloudwatch describe-alarms --state-value ALARM --query "MetricAlarms[].[AlarmName,StateReason]" --output table
```

`StateReason` and `StateReasonData` list the data points that caused the verdict; read them first when an alarm fires and the graph looks fine (often a gap treated as breaching, or a different statistic).

### Cost and housekeeping

Alarms are billed per alarm per hour, per metric the alarm references (a math alarm with four inputs costs four), with a higher price for high resolution and anomaly detection. They cost money only while they exist, so remove alarms for deleted resources: an alarm on a gone instance sits in `INSUFFICIENT_DATA` forever. Tag alarms with `service` and `owner` so a person can be found, and keep their definitions in code. Alarm limits and a list of recommended alarms per service are in the next module.

> **Key idea:** An alarm is M breaching points out of N periods of one metric, evaluated every minute; set the period to match the metric's resolution, choose how gaps count on purpose, and test the whole path with `set-alarm-state` before you need it.

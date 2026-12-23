---
title: "Alarm design"
order: 4
level: cloudwatch
summary: "Alarm types beyond one metric and one threshold: metric math, composite, anomaly detection, Metrics Insights, log and PromQL alarms, and how to mute alarms during planned work."
topics: ["composite alarms", "metric math alarms", "anomaly detection", "alarm mute rules"]
takeaways:
  - "A metric math alarm can reference at most 10 metrics, and an error-rate expression alarms on a ratio instead of a count."
  - "A composite alarm combines alarms with AND, OR, NOT and AT_LEAST, and can notify once instead of once per symptom."
  - "An actions suppressor alarm keeps a composite quiet during a deployment, with wait and extension periods."
  - "Anomaly detection learns a band from up to two weeks of data and alarms when the metric leaves it."
  - "Log alarms and PromQL alarms evaluate queries instead of one stored metric; pick the type that needs the least data."
---

## One metric is not always the right signal

The alarm in the previous module watches one metric against a fixed number. That is enough for a queue depth or a disk, and wrong for many others: a count of errors means little without the count of requests, a fixed threshold is wrong for traffic that has a daily shape, and five alarms for one broken dependency produce five pages. CloudWatch has a type for each of these cases. The principle (alert on symptoms, keep the number of pages low) is in the Observability course: [symptoms and causes]({{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %}) and [paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %}).

| Need | Alarm type | Reads |
|---|---|---|
| a ratio or a sum of metrics | metric math | up to 10 metrics, one expression |
| the top or worst series of many | Metrics Insights | one SQL query over a namespace |
| a metric that follows a daily or weekly shape | anomaly detection | a learned band |
| one page for several symptoms | composite | other alarms |
| a pattern in log lines | log alarm | a Logs Insights query |
| a series from the OpenTelemetry path | PromQL alarm | a PromQL query |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 246" role="img" aria-label="Two alarms feed a composite alarm. The shop-api-5xx alarm and the shop-api-latency alarm are both inputs to the composite alarm shop-api-degraded, whose rule is ALARM of 5xx AND ALARM of latency. A third alarm, shop-deploy-in-progress, is the actions suppressor. The composite alarm sends one notification to the SNS topic shop-alerts, unless the suppressor is in ALARM.">
    <defs><marker id="a1804-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="220" height="40" rx="8" /><text x="110" y="20">shop-api-5xx</text></g>
    <g class="node node--proc"><rect x="0" y="70" width="220" height="40" rx="8" /><text x="110" y="90">shop-api-latency</text></g>
    <g class="node node--muted"><rect x="0" y="190" width="220" height="40" rx="8" /><text x="110" y="210">shop-deploy-in-progress</text></g>
    <path class="edge" d="M222 20L300 60" marker-end="url(#a1804-arrow)" />
    <path class="edge" d="M222 90L300 75" marker-end="url(#a1804-arrow)" />
    <g class="node node--call"><rect x="302" y="40" width="190" height="56" rx="8" /><text x="397" y="60">shop-api-degraded</text><text x="397" y="80">5xx AND latency</text></g>
    <path class="edge" d="M222 210L397 210V100" marker-end="url(#a1804-arrow)" />
    <text class="edge-label" x="520" y="206">suppresses actions</text>
    <path class="edge" d="M494 68H548" marker-end="url(#a1804-arrow)" />
    <g class="node node--ok"><rect x="550" y="48" width="150" height="40" rx="8" /><text x="625" y="68">shop-alerts</text></g>
    <text class="edge-label" x="625" y="112">one notification</text>
  </svg>
  <figcaption>A composite alarm turns two symptoms into one notification, and a third alarm switches its actions off during a deployment</figcaption>
</figure>

## Metric math alarms

An alarm can evaluate an expression over up to ten metrics. The classic case is an error rate: five hundred errors per hour are fine at ten million requests and a disaster at ten thousand. Give each input an `Id`, mark only the expression with `ReturnData` true, and alarm on the result. The file `rate-alarm.json` holds the queries:

```json
[
  {"Id": "errors", "ReturnData": false, "MetricStat": {
     "Metric": {"Namespace": "AWS/ApplicationELB", "MetricName": "HTTPCode_Target_5XX_Count",
                "Dimensions": [{"Name": "LoadBalancer", "Value": "app/shop-alb/50dc6c495c0c9188"}]},
     "Period": 60, "Stat": "Sum"}},
  {"Id": "requests", "ReturnData": false, "MetricStat": {
     "Metric": {"Namespace": "AWS/ApplicationELB", "MetricName": "RequestCount",
                "Dimensions": [{"Name": "LoadBalancer", "Value": "app/shop-alb/50dc6c495c0c9188"}]},
     "Period": 60, "Stat": "Sum"}},
  {"Id": "error_rate", "ReturnData": true, "Label": "5xx percent",
   "Expression": "100 * errors / requests"}
]
```

```
aws cloudwatch put-metric-alarm --alarm-name shop-api-5xx-rate --metrics file://rate-alarm.json --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 2 --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

When `requests` is zero the division has no result for that minute, which is why `notBreaching` is the right setting here. The expression language is the same one as in the [metrics module]({{ site.baseurl }}{% link _aws/18-01-metrics.md %}); functions such as `FILL`, `METRICS` and `SUM` are valid in an alarm too. Each input metric is billed as an alarm metric.

## Composite alarms

A composite alarm watches the **state** of other alarms and combines them with a rule. It has its own actions, so the underlying alarms can stay silent (no actions) and only the composite notifies.

| Operator | Example |
|---|---|
| `AND`, `OR`, `NOT` | `ALARM("shop-api-5xx") AND ALARM("shop-api-latency")` |
| `AT_LEAST` | `AT_LEAST(2, ALARM("a"), ALARM("b"), ALARM("c"))`: any two of three |
| state functions | `ALARM(name)`, `OK(name)`, `INSUFFICIENT_DATA(name)`, with the alarm name or the ARN |

```
aws cloudwatch put-composite-alarm --alarm-name shop-api-degraded --alarm-rule 'ALARM("shop-api-5xx-rate") AND ALARM("shop-api-latency")' --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts --ok-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

A rule can name up to 100 alarms, composites can feed other composites, and the alarms normally live in the same account and Region. Composite alarms can notify SNS, run a Lambda function, create an OpsItem or an Incident Manager incident; they cannot scale or touch EC2. Two uses matter most:

- **Fewer pages.** Page on `OR` of the user-visible symptoms and leave the cause alarms (CPU, queue depth) as dashboard lines or ticket-only alarms.
- **Fewer false alarms.** `AND` of two weak signals (high latency and high error rate) is far more certain than either.

### Suppressing during planned work

A composite alarm can name an **actions suppressor**: another alarm whose `ALARM` state turns the composite's actions off. When the suppressor goes to `ALARM`, the composite waits `--actions-suppressor-wait-period` seconds before it stops acting (time for a quick flap to settle) and after the suppressor returns to `OK` it keeps the actions off for `--actions-suppressor-extension-period` seconds more, so late alarms of a finishing deployment do not page anyone.

```
aws cloudwatch put-composite-alarm --alarm-name shop-api-degraded --alarm-rule 'ALARM("shop-api-5xx-rate") AND ALARM("shop-api-latency")' --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts --actions-suppressor shop-deploy-in-progress --actions-suppressor-wait-period 120 --actions-suppressor-extension-period 300
```

The suppressor can be any alarm, for example one on a custom metric your pipeline writes with `put-metric-data` at the start and the end of a deploy. For maintenance windows known in advance, **alarm mute rules** are simpler: a rule has a schedule (a cron or an `at` expression with a duration) and a list of alarms it applies to, and during the window those alarms evaluate and change state as usual but run no actions. Use a mute rule for a planned window and a suppressor for something an event decides.

## Anomaly detection

Instead of a number you give a band. CloudWatch trains a model on up to two weeks of the metric, including hourly, daily and weekly shape, and draws an expected band around it. The width is in standard deviations: a larger number is a wider band and fewer alarms.

```
aws cloudwatch put-anomaly-detector --single-metric-anomaly-detector 'Namespace=AWS/ApplicationELB,MetricName=RequestCount,Stat=Sum,Dimensions=[{Name=LoadBalancer,Value=app/shop-alb/50dc6c495c0c9188}]'
```

The alarm uses the band as its threshold. `anomaly.json` has the metric `m1` and the band expression `ad1`:

```json
[
  {"Id": "m1", "ReturnData": true, "MetricStat": {
     "Metric": {"Namespace": "AWS/ApplicationELB", "MetricName": "RequestCount",
                "Dimensions": [{"Name": "LoadBalancer", "Value": "app/shop-alb/50dc6c495c0c9188"}]},
     "Period": 300, "Stat": "Sum"}},
  {"Id": "ad1", "ReturnData": true, "Label": "expected range",
   "Expression": "ANOMALY_DETECTION_BAND(m1, 2)"}
]
```

```
aws cloudwatch put-metric-alarm --alarm-name shop-traffic-anomaly --metrics file://anomaly.json --threshold-metric-id ad1 --comparison-operator LessThanLowerOrGreaterThanUpperThreshold --evaluation-periods 3 --datapoints-to-alarm 3 --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

The comparison can also be `GreaterThanUpperThreshold` or `LessThanLowerThreshold`. For the shop, a drop in requests below the band at midday is a stronger sign of a broken checkout than any fixed number. Bands fit seasonal traffic and fit badly where data is flat, rare or driven by events. Exclude the days of a deployment or an outage from training, and remember that the cost is the alarm metric plus the two band metrics.

## Metrics Insights alarms

An alarm can use a Metrics Insights query that returns **one** series, such as the highest CPU across all shop databases, so the alarm follows new databases without an edit:

```
SELECT MAX(CPUUtilization) FROM SCHEMA("AWS/RDS", DBInstanceIdentifier)
```

A query that groups (`GROUP BY DBInstanceIdentifier`) makes a multi-series alarm with one contributor per series, up to 100 contributors in `ALARM` at a time. Metrics Insights alarms are limited to standard-resolution metrics, a default of 200 per Region, and a three-hour evaluation limit.

## Log alarms and PromQL alarms

Two newer types read a query instead of a stored metric.

| Type | Evaluates | Settings that matter |
|---|---|---|
| **Log alarm** | a Logs Insights query that runs on a schedule (the [Logs Insights module]({{ site.baseurl }}{% link _aws/18-06-logs-insights.md %}) has the language) | the query must return a number; M of N is counted over query executions; the alarm role must trust `logs.amazonaws.com` |
| **PromQL alarm** | a PromQL query over OpenTelemetry metrics | evaluation interval, a pending period before `ALARM`, a recovery period before `OK`; one contributor per series |

Use them when the signal is not a metric yet. If you already count `ERROR` lines, a [metric filter]({{ site.baseurl }}{% link _aws/18-05-log-groups.md %}) plus an ordinary alarm is cheaper and older. A log alarm is better when the condition needs a query (errors for one route, or a ratio of two kinds of lines).

## Recommended alarms and a decision table

CloudWatch publishes a list of **recommended alarms** for each AWS service and metric, with a suggested statistic, period and threshold logic, and can generate the definitions as infrastructure as code. Use it as a starting set for a service you do not know well, then tune the numbers on your own traffic.

| Situation | Use |
|---|---|
| queue age, disk, a count with a known limit | plain metric alarm |
| errors per request, hit ratio | metric math |
| worst database or instance in a fleet | Metrics Insights |
| daily shape, no stable number | anomaly detection |
| two symptoms must agree, or one page per incident | composite |
| a pattern that exists only in log text | log alarm |
| planned maintenance | mute rule or actions suppressor |

Alarms are code: keep them in Terraform or CloudFormation next to the service, with the SNS topic and the runbook link in the alarm description. For where alarm state goes after CloudWatch (chat, a pager, a ticket) use EventBridge and SNS as in the previous module.

> **Key idea:** Alarm on the signal that matches the question: a ratio with metric math, a seasonal shape with anomaly detection, several symptoms with a composite that pages once and can be suppressed during a deployment.

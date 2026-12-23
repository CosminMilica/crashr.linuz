---
title: "Metrics"
order: 1
level: cloudwatch
summary: "How a CloudWatch metric is identified, how long it is kept at which resolution, which statistic to read, and how to query metrics from the CLI with metric math and Metrics Insights."
topics: ["namespace", "dimensions", "get-metric-data", "Metrics Insights"]
takeaways:
  - "A metric is named by namespace, metric name and every dimension; a different dimension set is a different metric."
  - "One-minute data stays 15 days, 5-minute data 63 days and 1-hour data 455 days; finer data is rolled up as it ages."
  - "Use `Sum` for counts, `Maximum` or a percentile for latency; percentiles need raw data points, not pre-summed ones."
  - "Basic monitoring is free and automatic; detailed monitoring (EC2 at 1 minute instead of 5) is opt-in and billed."
  - "`get-metric-data` is the read API; a Metrics Insights query answers fleet questions such as top 5 CPU in one call."
---

## What a metric is

CloudWatch is the place where AWS services write their numbers, and where you write yours. Everything else in this section (alarms, dashboards, Grafana) reads from it. The unit of storage is the **metric**: a time-ordered series of data points, each with a timestamp, a value and an optional unit.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>AWS/ApplicationELB</code><small>namespace</small></span>
    <span class="part part--2"><code>HTTPCode_Target_5XX_Count</code><small>metric name</small></span>
    <span class="part part--3"><code>LoadBalancer=app/shop-alb/50dc6c495c0c9188</code><small>dimension</small></span>
    <span class="part part--4"><code>Sum, 60 s</code><small>statistic and period, chosen when you read</small></span>
  </div>
  <figcaption>The first three parts identify the metric; the statistic and the period are picked each time you ask for data</figcaption>
</figure>

| Part | What it is | Rules |
|---|---|---|
| **Namespace** | a container that keeps metrics of different sources apart | AWS services use `AWS/<service>`; there is no default, you name one on every write |
| **Metric name** | what is measured | free text for your own metrics |
| **Dimensions** | name and value pairs that are part of the identity | up to 30 per metric; every unique combination is a separate metric |
| **Unit** | `Count`, `Seconds`, `Bytes`, `Percent`, `None` and others | data points with different units are aggregated separately |

Two consequences matter in practice. First, you can only read a metric with the dimension combination it was published with. For your own metrics, `Service=api,Env=prod` does not give you the total for `Service=api` over both environments. Some AWS namespaces aggregate for you (`AWS/EC2` without dimensions returns the total over all instances); your own metrics never do. Second, metrics live in one Region. A dashboard in `eu-central-1` does not see `us-east-1` metrics unless you ask for that Region.

A metric cannot be deleted. It disappears from the console and from `list-metrics` after two weeks without new data, and it expires after 15 months. Timestamps may be up to two weeks old and up to two hours in the future.

## Retention and resolution

Every data point is stored at the resolution it arrived with and rolled up as it ages.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 306" role="img" aria-label="Metric retention in four steps from top to bottom. Data with a period under 60 seconds is kept 3 hours. Data at 1 minute is kept 15 days. Data at 5 minutes is kept 63 days. Data at 1 hour is kept 455 days, which is 15 months. Each step is the aggregation of the one above it.">
    <defs><marker id="a1801-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="360" height="40" rx="8" /><text x="180" y="20">1 to 30 seconds: 3 hours</text></g>
    <path class="edge" d="M180 40V84" marker-end="url(#a1801-arrow)" />
    <text class="edge-label" x="262" y="66">rolled up</text>
    <g class="node node--proc"><rect x="0" y="86" width="360" height="40" rx="8" /><text x="180" y="106">1 minute: 15 days</text></g>
    <path class="edge" d="M180 126V170" marker-end="url(#a1801-arrow)" />
    <text class="edge-label" x="270" y="152">after 15 days</text>
    <g class="node node--proc"><rect x="0" y="172" width="360" height="40" rx="8" /><text x="180" y="192">5 minutes: 63 days</text></g>
    <path class="edge" d="M180 212V256" marker-end="url(#a1801-arrow)" />
    <text class="edge-label" x="270" y="238">after 63 days</text>
    <g class="node node--ok"><rect x="0" y="258" width="360" height="40" rx="8" /><text x="180" y="278">1 hour: 455 days (15 months)</text></g>
    <g class="node node--call"><rect x="420" y="86" width="280" height="126" rx="8" /><text x="560" y="116">only metrics you</text><text x="560" y="140">publish with a period</text><text x="560" y="164">under 60 s are</text><text x="560" y="188">high resolution</text></g>
  </svg>
  <figcaption>The same metric answers with coarser data as it gets older; a graph of last month cannot show single minutes</figcaption>
</figure>

A metric is **standard resolution** (one-minute granularity) or **high resolution** (down to one second). AWS services publish standard resolution. Your own metrics can be high resolution, at the price of more `PutMetricData` calls (each is billed) and, for alarms with a period of 10 or 30 seconds, a higher alarm price.

The **period** is the length of one aggregated point when you read: 1, 5, 10, 30 or any multiple of 60 seconds. Pick a period that is at least the resolution the data was stored at. EC2 basic monitoring writes one point per five minutes, so a one-minute period on it is empty most of the time.

## Statistics and percentiles

A statistic is how the data points inside one period are folded into one number.

| Statistic | Meaning | Good for |
|---|---|---|
| `Sum` | total of the values | counts: requests, errors, messages, bytes |
| `Average` | `Sum` divided by `SampleCount` | utilization, when load is even |
| `Maximum`, `Minimum` | extremes | saturation (max CPU, min free storage) |
| `SampleCount` | number of data points | how many measurements there were; check it before trusting an average |
| `p50`, `p95`, `p99` | percentile, up to ten decimals (`p99.9`) | latency and any other skewed value |
| `TM(5%:95%)`, `tm99`, `IQM` | trimmed means: the average without the outliers | typical latency without a few slow requests |
| `PR(:300)` | percent of data points at or under 300 | "how many requests were faster than 300 ms" |

Averages hide the tail: one request in a hundred can take ten seconds while the average stays fine. The reasoning behind tail statistics is in [Percentiles]({{ site.baseurl }}{% link _obs/02-04-percentiles.md %}) and [Tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}); the CloudWatch part is only the syntax above.

Percentiles and trimmed means need the raw data points. If you publish pre-summed data (a statistic set), you can read percentiles from it only when the set describes identical values. They are not available if any value in the metric is negative. Many AWS services publish metrics that support percentiles, among them the load balancers, Lambda, API Gateway and RDS.

## Basic and detailed monitoring

AWS services publish a default set of metrics at no charge, and this is switched on automatically. That is **basic monitoring**. A few services offer **detailed monitoring** that you must turn on and pay for.

| Service | Basic | Detailed (opt in) |
|---|---|---|
| EC2 | per instance every 5 minutes | every 1 minute |
| S3 | daily storage metrics | request metrics per minute, filtered by prefix, tag or access point |
| API Gateway, CloudFront, Kinesis, MSK, Lambda event source mappings | a default set | more granular sets |

The name changes with the service (EC2 calls it detailed monitoring, S3 calls it request metrics). EC2 metrics come from the hypervisor, so they never contain memory or disk space used inside the instance; that needs the agent in the next module. The RDS, ECS and Lambda specifics are in their own sections, for instance the [RDS monitoring module]({{ site.baseurl }}{% link _aws/15-07-monitoring.md %}).

## Reading metrics from the CLI

`list-metrics` finds what exists, and `get-metric-data` reads it. `get-metric-data` takes up to 500 queries in one call and can compute expressions over them; `get-metric-statistics` is the older single-metric call.

```
aws cloudwatch list-metrics --namespace AWS/ApplicationELB --metric-name RequestCount --query "Metrics[].Dimensions[].Value"
aws cloudwatch get-metric-data --metric-data-queries file://queries.json --start-time "$(date -u -d '-3 hours' +%FT%TZ)" --end-time "$(date -u +%FT%TZ)" --query "MetricDataResults[].[Id,Values[:3]]"
```

The query file defines the inputs and one derived series, the shop API's error rate in percent:

```json
[
  {
    "Id": "errors",
    "MetricStat": {
      "Metric": {
        "Namespace": "AWS/ApplicationELB",
        "MetricName": "HTTPCode_Target_5XX_Count",
        "Dimensions": [{"Name": "LoadBalancer", "Value": "app/shop-alb/50dc6c495c0c9188"}]
      },
      "Period": 300,
      "Stat": "Sum"
    },
    "ReturnData": false
  },
  {
    "Id": "requests",
    "MetricStat": {
      "Metric": {
        "Namespace": "AWS/ApplicationELB",
        "MetricName": "RequestCount",
        "Dimensions": [{"Name": "LoadBalancer", "Value": "app/shop-alb/50dc6c495c0c9188"}]
      },
      "Period": 300,
      "Stat": "Sum"
    },
    "ReturnData": false
  },
  {"Id": "error_rate", "Expression": "100 * errors / requests", "Label": "5xx percent", "ReturnData": true}
]
```

Ids start with a lowercase letter. `ReturnData: false` keeps an input out of the result. Results come back in pages when there are many points, so use the CLI's automatic pagination (the default) or follow `NextToken` in a script. Each call costs money per metric requested, which matters for loops that poll every few seconds; for alarms, use an alarm instead of polling.

## Metric math and Metrics Insights

**Metric math** is the `Expression` above. It works on whole time series: arithmetic, `SUM(METRICS())`, `FILL(m1, 0)` to replace gaps, `IF`, `RATE`, `ANOMALY_DETECTION_BAND`, and `SEARCH` to pick many metrics by pattern. It is the way to build ratios (errors over requests) because one alarm or one graph then shows a number that means something.

**Metrics Insights** is a SQL-like query over all metrics in a namespace, for questions about a fleet where you do not want to list every resource.

```
SELECT AVG(CPUUtilization)
FROM SCHEMA("AWS/RDS", DBInstanceIdentifier)
GROUP BY DBInstanceIdentifier
ORDER BY AVG() DESC
LIMIT 5
```

| Clause | Notes |
|---|---|
| `SELECT` | one function (`AVG`, `COUNT`, `MAX`, `MIN`, `SUM`) over one metric name |
| `FROM` | a namespace, or `SCHEMA("ns", dim1, dim2)` to match only metrics with exactly that dimension set |
| `WHERE` | `=`, `!=` and `AND` on dimension values (single quotes); tag filters as `tag.env = 'prod'` once tags are enabled in the settings |
| `GROUP BY`, `ORDER BY`, `LIMIT` | one series per group; `ORDER BY` with `LIMIT` is a "top N" query |

A query returns at most 500 time series and reads up to two weeks of data. Run it through `get-metric-data` by putting the SQL string in `Expression` with a `Period`. In the console the query editor is free; through the API it is billed with the metrics it analyzes. The same query shape is what Grafana sends for its "Metric Query" mode and what an alarm can watch (alarm design module).

## Two metric models

CloudWatch now has two ways to store metrics, side by side.

| | Classic | OpenTelemetry |
|---|---|---|
| Written by | AWS services, `PutMetricData`, the agent's `metrics` section, embedded metric format | the OTLP endpoint (SDKs, collectors, the agent's `opentelemetry` section) |
| Identity | namespace, name, up to 30 dimensions | open-source metric name and up to 150 labels per data point |
| Query language | `get-metric-data`, metric math, Metrics Insights | PromQL |
| Billing | per metric (each dimension combination), plus API calls | per GB ingested, no per-metric charge |
| Retention | rolled up as above, 15 months | 15 months included |

AWS vended metrics stay classic. You can switch on **OTel enrichment** for them (`aws cloudwatch start-otel-enrichment`), which also makes them queryable with PromQL and adds resource labels, optionally with the resource tags. Basic enrichment is free; adding tags is billed. For new custom metrics the documentation recommends the OpenTelemetry path; everything AWS services publish by themselves stays classic. The next module shows how data gets in on either path, and the Grafana modules show PromQL against it.

> **Key idea:** A metric is namespace plus name plus the exact dimension set, kept at 1 minute for 15 days and then coarser; read it with `get-metric-data`, pick the statistic that fits (counts `Sum`, latency percentiles), and let metric math or Metrics Insights compute ratios and top N.

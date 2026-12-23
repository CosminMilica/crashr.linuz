---
title: "Grafana queries"
order: 9
level: cloudwatch
summary: "Querying CloudWatch from Grafana: Metric Search, Metrics Insights, PromQL, the Logs editor, template variables, cost and quotas, and alerting in Grafana against CloudWatch alarms."
topics: ["Metric Search", "Logs Insights in Grafana", "template variables", "PromQL"]
takeaways:
  - "The metrics editor has three modes: Metric Search with dimensions, Metric Query with Metrics Insights SQL, and PromQL."
  - "With period `auto`, Grafana picks the range divided by 2000, rounded up to a valid CloudWatch period."
  - "The Logs editor runs Logs Insights on up to 20 log groups; a `stats ... by bin()` query becomes a time series."
  - "Variable queries like `dimension_values()` fill dropdowns, but each pick is a billed `ListMetrics` call."
  - "Alert on a dependable few signals in CloudWatch alarms; use Grafana alerting where several data sources meet."
---

## Metric Search

Add a panel, choose the CloudWatch data source, and select the **Metrics** mode with the query type **Metric Search**. The fields follow the data model from the [metrics module]({{ site.baseurl }}{% link _aws/18-01-metrics.md %}). For the 5xx count of the shop load balancer:

| Field | Value |
|---|---|
| Region | `eu-central-1` (or `default`) |
| Namespace | `AWS/ApplicationELB` |
| Metric name | `HTTPCode_Target_5XX_Count` |
| Statistic | `Sum` |
| Dimensions | `LoadBalancer` = `app/shop-alb/50dc6c495c0c9188` |
| Period | `auto` |
| Id, Label or Alias | optional; the id must start with a lowercase letter |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="Which Grafana query mode to use. For one known resource use Metric Search. For a fleet or top N use Metric Query with Metrics Insights. For OpenTelemetry metrics use PromQL. For log text use the CloudWatch Logs editor. All four call CloudWatch APIs: GetMetricData, ListMetrics and StartQuery.">
    <defs><marker id="a1809-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="360" height="40" rx="8" /><text x="180" y="20">one known resource: Metric Search</text></g>
    <g class="node node--proc"><rect x="0" y="56" width="360" height="40" rx="8" /><text x="180" y="76">a fleet or top N: Metric Query (SQL)</text></g>
    <g class="node node--proc"><rect x="0" y="112" width="360" height="40" rx="8" /><text x="180" y="132">OpenTelemetry metrics: PromQL</text></g>
    <g class="node node--proc"><rect x="0" y="168" width="360" height="40" rx="8" /><text x="180" y="188">log text and fields: Logs editor</text></g>
    <path class="edge" d="M362 20L438 80" marker-end="url(#a1809-arrow)" />
    <path class="edge" d="M362 76L438 92" marker-end="url(#a1809-arrow)" />
    <path class="edge" d="M362 132L438 112" marker-end="url(#a1809-arrow)" />
    <path class="edge" d="M362 188L438 124" marker-end="url(#a1809-arrow)" />
    <g class="node node--ok"><rect x="440" y="62" width="260" height="80" rx="8" /><text x="570" y="86">CloudWatch APIs, billed</text><text x="570" y="106">GetMetricData, ListMetrics</text><text x="570" y="126">StartQuery (scanned data)</text></g>
  </svg>
  <figcaption>Four query modes, one bill: each ends in a CloudWatch API call</figcaption>
</figure>

An exact match on all dimensions returns one series. Turn off **Match exact** or use a wildcard (`*`) for a dimension value and Grafana builds a search expression that returns one series per resource, which is how you get a line per instance or per load balancer in one panel. Metric math works as in CloudWatch ([metrics module]({{ site.baseurl }}{% link _aws/18-01-metrics.md %})): give the queries ids such as `errors` and `requests` and add an expression query `100 * errors / requests`.

**Period.** A period must be 1, 5, 10 or 30 seconds, or a multiple of a minute. With `auto` (or blank) Grafana divides the time range in seconds by 2000 and moves to the next higher value in a list of 60, 300, 900, 3600, 21600 and 86400. A six-hour view therefore asks for 60 s points (21,600 / 2,000 is about 11, so the next valid value, 60), a 30-day view asks for 3600 s points. Do not set a fixed one-minute period on a long range: it asks for data CloudWatch no longer keeps at that resolution.

**Alias.** The legend of each series can be built with patterns:

{% raw %}
| Pattern | Gives |
|---|---|
| `{{region}}`, `{{namespace}}`, `{{metric}}`, `{{stat}}`, `{{period}}` | the query's own settings |
| `{{label}}` | the label CloudWatch returned |
| `{{LoadBalancer}}` | the value of that dimension (any dimension name) |

Example alias: `{{LoadBalancer}} 5xx`
{% endraw %}

## Metrics Insights and PromQL

Choose the query type **Metric Query** to write [Metrics Insights]({{ site.baseurl }}{% link _aws/18-01-metrics.md %}) SQL. It suits panels over a fleet that changes: no per-resource dimension list.

```
SELECT MAX(CPUUtilization)
FROM SCHEMA("AWS/RDS", DBInstanceIdentifier)
GROUP BY DBInstanceIdentifier
ORDER BY MAX() DESC
LIMIT 5
```

That is the five busiest shop databases, drawn as five lines. In an account linked to a monitoring account, add `WHERE AWS.AccountId = '123456789012'` or `GROUP BY AWS.AccountId`.

**PromQL** is the third type. It queries the metrics that reached CloudWatch through OpenTelemetry (see the [classic versus OpenTelemetry table]({{ site.baseurl }}{% link _aws/18-01-metrics.md %})), with the same language as in the [Observability course's PromQL modules]({{ site.baseurl }}{% link _obs/08-01-selectors.md %}). Two ways to use it:

- **CloudWatch data source, version 13 workspaces:** the editor shows a PromQL query type.
- **Prometheus data source pointing at CloudWatch** (needs a workspace on 12.4 or newer and the Amazon Managed Service for Prometheus plugin on 3.0.0 or newer): add a data source of type Amazon Managed Service for Prometheus with the URL `https://monitoring.eu-central-1.amazonaws.com`, authentication **SigV4**, and **Service** `monitoring`. The workspace role needs `cloudwatch:GetMetricData` and `cloudwatch:ListMetrics`.

Metric and label names with dots are quoted. Labels are prefixed by where they come from: `@resource.` for the OpenTelemetry resource, `@datapoint.` for data point attributes, `@aws.` for the enrichment AWS adds (account, Region, tags):

```
{"system.memory.utilization", "@resource.host.id"="i-0abc123def456789a"}
```

## Logs in Grafana

Switch the editor to **CloudWatch Logs**, choose the Region and up to 20 log groups, and write Logs Insights ([the language]({{ site.baseurl }}{% link _aws/18-06-logs-insights.md %})). Two queries for the shop:

```
fields @timestamp, level, route, msg
| filter level = "ERROR"
| sort @timestamp desc
| limit 100
```

```
filter level = "ERROR"
| stats count(*) as errors by bin(5m)
```

The first shows as a log table (use the Logs panel or Explore). The second returns numbers over time, so a Time series panel draws it, and it works in Grafana alerting too; in Explore choose the metrics view for `stats` queries. The **CloudWatch Logs Insights** button next to the editor opens the same query in the AWS console, which is the quickest way to continue an investigation with the console's full tooling. If a log line holds an `@xrayTraceId` field and you linked an X-Ray data source in the data source settings, the line gets a link to the trace.

Every dashboard refresh reruns the Logs query, and Insights is billed by data scanned. Use a Logs panel with a short range for live looking, set the dashboard refresh to a sensible value (not 5 s), and put long range counts on metric filters instead.

## Variables

A variable replaces a hardcoded Region, load balancer or instance. The CloudWatch data source adds query functions for the variable's **Query** field:

| Query | Returns |
|---|---|
| `regions()` | all AWS Regions |
| `namespaces()` | namespaces CloudWatch supports |
| `metrics(AWS/RDS)` | metrics in a namespace |
| `dimension_keys(AWS/RDS)` | dimension names in a namespace |
| `dimension_values(eu-central-1,AWS/ApplicationELB,RequestCount,LoadBalancer)` | load balancer ids |
| `resource_arns(eu-central-1,ec2:instance,{"service":["shop-api"]})` | ARNs of resources with a tag |
| `ec2_instance_attribute(region, attribute, filters)`, `ebs_volume_ids(region, instance_id)` | EC2 attributes, volumes of an instance |

Use `default` in place of the Region to follow the data source's default Region. Chain variables: the first picks the Region (`regions()`), the second asks `dimension_values($region,AWS/ApplicationELB,RequestCount,LoadBalancer)`, and the panel's dimension value is `$lb`. Enable multi-value and Grafana creates one series per selection. The general mechanics (multi-value, All, repeats) are in [variables]({{ site.baseurl }}{% link _obs/10-03-variables.md %}).

## Cost, quotas and curated boards

- **Every dimension you pick in the editor is a `ListMetrics` call, and every change to a query sends one `GetMetricData` call.** `GetMetricData` is billed per metric requested, so a panel with a wildcard that matches 200 series on a board that 20 people refresh every 10 seconds is the way to get a surprising bill. Raise the refresh interval, limit wildcards, use `auto` periods, and prefer one Metrics Insights query to many single-metric queries.
- **Quotas are per account and Region**, and shared with everyone and everything else in that account, so a busy workspace can throttle the same API calls your scripts and alarms use. See the quotas page of CloudWatch before a large rollout.
- **Curated dashboards.** The data source ships boards for EC2, EBS, Lambda, CloudWatch Logs and RDS. Open the data source, choose the **Dashboards** tab and import one, and save it under a new name before editing so that an update does not overwrite your work.
- **Dashboards as code.** Export the JSON, keep it in Git and provision it as described in [dashboards as code]({{ site.baseurl }}{% link _obs/10-06-dashboards-as-code.md %}).

## Alerts: Grafana or CloudWatch

Both can alert on CloudWatch data. The split that works in practice:

| | CloudWatch alarm | Grafana alert rule |
|---|---|---|
| Runs in | CloudWatch, with no dependency on a workspace | the workspace |
| Reads | CloudWatch only | CloudWatch, Prometheus, SQL and others, in one rule |
| Acts on | SNS, EC2, Auto Scaling, Systems Manager | contact points: chat, pager, email |
| Right for | what must work even when Grafana does not: autoscaling, EC2 recovery, the page for the service itself | rules that combine sources, or a team that routes all alerts in one place |

Keep the alarms that drive AWS actions and the "is the observability itself alive" alarms in CloudWatch. For the rest, [Grafana alerting]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %}) gives one set of routing and silences. Do not alert on the same condition twice.

## Choosing: CloudWatch dashboards or Grafana

| Choose | When |
|---|---|
| CloudWatch dashboards | one account or a monitoring account, only AWS sources, no extra users to manage, dashboards next to alarms |
| Grafana | many data sources, teams that already use it, richer panels, alerting across sources, one tool outside AWS too |

> **Key idea:** In Grafana, pick the mode for the question: Metric Search for one resource, Metrics Insights for a fleet, PromQL for OpenTelemetry metrics and Logs Insights for text; remember that each query and each dropdown calls a billed CloudWatch API.

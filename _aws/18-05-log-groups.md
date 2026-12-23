---
title: "Log groups"
order: 5
level: cloudwatch
summary: "How CloudWatch Logs stores data: log groups and streams, log classes, retention, metric filters, subscription filters, export, and what each of them costs."
topics: ["log groups", "retention", "metric filters", "subscription filters"]
takeaways:
  - "Log groups never expire by default; set a retention period, or an account-level retention policy, on every group."
  - "The log class is chosen when the group is created and cannot change; Essentials classes lack metric filters and Live Tail."
  - "A metric filter turns matching lines into a metric, only for events ingested after the filter exists."
  - "Subscription filters stream events in real time to Kinesis, Firehose, Lambda or an OTLP endpoint; S3 export is a slow batch job."
  - "Cost has three parts: ingestion, storage and queries; ingestion is usually the largest and is decided by what the app writes."
---

## Groups, streams and events

CloudWatch Logs has three levels. An **event** is one record with a timestamp and a message, at most 1 MB (1,024 KB). A **log stream** is a sequence of events from one source, such as one container or one instance. A **log group** is a set of streams that share retention, access control, encryption and filters; it is the unit you configure. A Region can hold up to a million log groups.

The shop writes one group per service, named by convention so that policies and queries can use a prefix: `/shop/api`, `/shop/worker`, and the services' own `/aws/lambda/...` and `/aws/rds/...` groups. The prefix pays back later: retention policies, data protection and IAM all match on name prefixes.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 262" role="img" aria-label="Log sources on the left (ECS tasks with the awslogs driver, Lambda functions, the CloudWatch agent, AWS services such as flow logs) write to the log group shop-api. From the log group, four paths lead out: a metric filter produces a metric for alarms, a subscription filter streams events to Kinesis, Firehose or Lambda, a Logs Insights query reads them on demand, and an export task writes a batch to S3.">
    <defs><marker id="a1805-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="190" height="40" rx="8" /><text x="95" y="20">ECS awslogs driver</text></g>
    <g class="node node--muted"><rect x="0" y="62" width="190" height="40" rx="8" /><text x="95" y="82">Lambda</text></g>
    <g class="node node--muted"><rect x="0" y="124" width="190" height="40" rx="8" /><text x="95" y="144">CloudWatch agent</text></g>
    <g class="node node--muted"><rect x="0" y="186" width="190" height="40" rx="8" /><text x="95" y="206">AWS services</text></g>
    <path class="edge" d="M192 20L248 100" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M192 82L248 108" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M192 144L248 122" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M192 206L248 130" marker-end="url(#a1805-arrow)" />
    <g class="node node--proc"><rect x="250" y="80" width="150" height="70" rx="8" /><text x="325" y="104">log group</text><text x="325" y="124">/shop/api</text></g>
    <path class="edge" d="M402 96L458 20" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M402 106L458 82" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M402 124L458 144" marker-end="url(#a1805-arrow)" />
    <path class="edge" d="M402 134L458 206" marker-end="url(#a1805-arrow)" />
    <g class="node node--ok"><rect x="460" y="0" width="240" height="40" rx="8" /><text x="580" y="20">metric filter → metric</text></g>
    <g class="node node--ok"><rect x="460" y="62" width="240" height="40" rx="8" /><text x="580" y="82">subscription → stream</text></g>
    <g class="node node--ok"><rect x="460" y="124" width="240" height="40" rx="8" /><text x="580" y="144">Logs Insights query</text></g>
    <g class="node node--ok"><rect x="460" y="186" width="240" height="40" rx="8" /><text x="580" y="206">export task → S3</text></g>
  </svg>
  <figcaption>Many sources write into a group; four things read from it, and the group's class decides which are available</figcaption>
</figure>

How data gets in depends on the compute, and the earlier modules cover most of it: ECS tasks use the `awslogs` log driver, Lambda writes `stdout` to `/aws/lambda/<function>`, EC2 uses the agent ([getting data in]({{ site.baseurl }}{% link _aws/18-02-getting-data-in.md %})), and services such as VPC flow logs, CloudTrail, and RDS exports deliver to a group you name ([flow logs]({{ site.baseurl }}{% link _aws/07-08-flow-logs.md %}), [secrets and logs]({{ site.baseurl }}{% link _aws/11-05-secrets-and-logs.md %})).

```
aws logs create-log-group --log-group-name /shop/api --tags service=shop-api,owner=platform
aws logs put-retention-policy --log-group-name /shop/api --retention-in-days 30
```

## Log classes

The class is set at creation and cannot be changed afterwards. The CLI option is `--log-group-class`.

| Class | For | What it lacks |
|---|---|---|
| **Standard** (default) | logs you alarm on, search often and stream | nothing |
| **Infrequent Access** (named Essentials in the console) | logs you only query by hand sometimes, at a lower ingestion price | metric filters, subscription filters, Live Tail, field indexes, anomaly detection, `GetLogEvents` and `FilterLogEvents` |
| **Delivery** | Lambda logs that only pass through to S3 or Firehose; events stay two days, fixed | Logs Insights queries and the other rich features |

Logs Insights works on Standard and Infrequent Access, except that the `pattern`, `diff` and `unmask` commands are not available on Infrequent Access. A good split for the shop: application logs in Standard (the metric filters and the streams need it), flow logs and verbose audit logs in a cheaper class, because nobody alarms on them.

## Retention

A new log group **never expires**. That default is the largest silent cost in most accounts: ten years of debug logs from a service that was removed in the first one. Retention takes a fixed set of values, from a single day through weeks and months to years (for example 7, 30, 90, 365 or 731 days, up to ten years), and expired events are deleted within about three days after they expire.

Do not rely on every team to remember. An **account-level retention policy** sets a default by name prefix. The command below keeps everything under `/aws/lambda` for 90 days, also for groups that already exist:

```
aws logs put-account-policy --policy-name lambda-retention --policy-type RETENTION_POLICY --scope ALL --policy-document '{"retentionInDays": 90, "enforcementMode": "RETROACTIVE"}' --selection-criteria 'LogGroupNamePrefix="/aws/lambda"'
```

Details: the minimum for an account policy is 30 days, an account can hold up to 20 retention policies, a policy takes up to 24 hours to apply, and when a group has its own setting and a policy applies, the longer period wins. Add `--dry-run` to see which groups a policy would change before it deletes data. When a group holds something you cannot lose by accident (an audit trail), turn on **deletion protection** for the group, which makes `delete-log-group` fail until you switch it off.

## Metric filters

A metric filter scans events as they arrive and increases a metric when a line matches. It is how a log line becomes something an alarm can watch. The filter is **not retroactive**: it counts events ingested after it was created, and only in Standard groups. A group can have 100 filters.

| Pattern | Matches |
|---|---|
| `ERROR` | lines containing the term |
| `?ERROR ?WARN` | either term |
| `"payment declined"` | the exact phrase |
| `ERROR -healthcheck` | `ERROR` but not `healthcheck` |
| `{ $.level = "ERROR" }` | JSON events where the field has the value |
| `{ $.status >= 500 && $.route = "/checkout" }` | JSON with a numeric comparison and a condition |
| `[ip, user, ts, request, status=5*, bytes]` | space-delimited lines, with names for the columns |

```
aws logs put-metric-filter --log-group-name /shop/api --filter-name checkout-errors --filter-pattern '{ $.level = "ERROR" && $.route = "/checkout" }' --metric-transformations metricName=CheckoutErrors,metricNamespace=Shop,metricValue=1,defaultValue=0,unit=Count
```

Choices that matter:

- **Default value 0.** Without it the metric has no data in quiet minutes, and the alarm's missing-data rule has to guess. With `defaultValue=0` quiet minutes are zeros. It cannot be combined with dimensions.
- **Dimensions.** JSON and space-delimited filters can add up to three dimensions taken from the event (`dimensions` in the transformation). Every distinct value is a separate custom metric and is billed as one, so never use an id, an IP address or a path with parameters. CloudWatch may disable a filter that creates 1,000 distinct dimension sets.
- **Use JSON logs.** A structured line (`{"level":"ERROR","route":"/checkout","duration_ms":84}`) is matched by exact field instead of a text search, and the same lines serve Logs Insights ([next module]({{ site.baseurl }}{% link _aws/18-06-logs-insights.md %})).

## Subscription filters

A subscription filter sends matching events, in real time and gzip-compressed, to another place. Destinations are a Kinesis data stream, Amazon Data Firehose (and through it S3, OpenSearch or a third party), a Lambda function, or an OTLP endpoint over HTTPS. A group can have up to 5 subscription filters, and an account can have one account-level filter per Region that covers many groups.

```
aws logs put-subscription-filter --log-group-name /shop/api --filter-name to-firehose --filter-pattern "" --destination-arn arn:aws:firehose:eu-central-1:123456789012:deliverystream/shop-logs --role-arn arn:aws:iam::123456789012:role/shop-logs-to-firehose
```

The role must trust `logs.amazonaws.com` and be allowed to put records to the destination; for Lambda a resource policy on the function replaces the role. Delivery is at least once, so consumers must tolerate duplicates, and CloudWatch retries a failing destination for up to 24 hours. An empty filter pattern means all events. Use this for a continuous archive, a search cluster, or sending logs to another account.

## Export to S3

`aws logs create-export-task` copies a time range of a group to an S3 bucket. It is a batch job: data can take up to 12 hours to be available, tasks time out at 24 hours, one task is active at a time in each Region, and the bucket needs a policy that lets `logs.eu-central-1.amazonaws.com` write. It fits a one-off copy for an audit; for a continuous archive, use a subscription to Firehose instead, and keep the S3 side under a lifecycle rule ([S3 lifecycle]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %})).

## What logs cost

Logs have three cost lines: **ingestion** (per GB written), **storage** (per GB-month, after compression) and **queries** (per GB scanned by Logs Insights). Ingestion is the big one, and it is decided by the code, not by CloudWatch: a debug log level in production, a health check logged on every request, or a stack trace printed per line. Reduce it at the source first (log level, sampling, no health checks in the log), then pick a cheaper class for logs you never alarm on, and then set retention. Custom metrics made by filters with dimensions and metrics from `PutMetricData` are billed separately, as described in the [metrics module]({{ site.baseurl }}{% link _aws/18-01-metrics.md %}).

> **Key idea:** A log group is the unit of retention, class, access and filters: set a retention period on every group, write JSON, put alarm-worthy logs in Standard, and remember that what the app writes decides the bill.

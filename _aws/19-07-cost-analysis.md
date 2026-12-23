---
title: "Cost analysis"
order: 7
level: audit-and-cost
summary: "Reading the bill with Cost Explorer and its API, the cost metrics, how fresh the data is, line-item exports with Data Exports, and Cost Optimization Hub for ready-made savings."
topics: ["Cost Explorer", "get-cost-and-usage", "Data Exports", "Cost Optimization Hub"]
takeaways:
  - "Cost Explorer is free in the console, is enabled by opening it once, and keeps about 13 months of history."
  - "Unblended cost is what was billed, amortized spreads Reserved Instance and Savings Plans fees, and net applies discounts."
  - "Drill down by service, then usage type, then tag or resource; the Cost Explorer API does the same in scripts, billed per request."
  - "Data Exports delivers line items to S3 with SQL column selection, for per-resource analysis Cost Explorer cannot give."
  - "Cost Optimization Hub merges rightsizing, idle-resource and commitment advice with your discounts; opt in once in us-east-1."
---

## Cost Explorer

**Cost Explorer** is the first place to look when the bill grows. It charts cost and usage, groups and filters it, and forecasts the rest of the month.

| Fact | Detail |
|---|---|
| Turning it on | open it once in the console; there is no API for it, and you cannot turn it off. Enabling it also creates default anomaly monitoring (the next module) |
| Freshness | costs up to the previous day; refreshed at least once every 24 hours, some lines later; the first data for a new account takes about a day, history a few days |
| History | the current month and 13 months back by default, plus a forecast; **multi-year data** (up to 38 months, monthly) is an opt-in preference |
| Cost | the console is free; every paginated API request is billed, so scripts should not poll |
| Who | the management account sees every member; a member account sees its own, if the management account allows it |
| Currency | US dollars only |

Two preferences, set in the management account under **Cost Management preferences**, add detail: **hourly** data for all services, and **resource-level** data (daily for chosen services, hourly for EC2 instances), for the past 14 days. They take up to 48 hours to apply and cannot be changed again for 48 hours.

### Metrics

| Metric | Shows | Use it for |
|---|---|---|
| **Unblended** | what each line cost on the day it was charged; a commitment's upfront fee lands on the purchase day | matching the invoice |
| **Amortized** | commitment fees (Reserved Instances, Savings Plans) spread across the usage they cover | comparing months fairly and splitting by tag |
| **Net unblended** | cost after all discounts | the real price paid |
| **Net amortized** | amortized, after discounts | the true cost of a commitment over time |

### Filter, group, drill down

Every value you can filter by can also be a group: service, linked account, Region, usage type, API operation, instance type, purchase option, charge type, tag and others. A cost investigation always goes the same way.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="A cost investigation in four steps. Group a month by service to find the top service. Filter to that service and group by usage type to find what is billed. Group by tag or linked account to find who owns it. Group by day to find when it started.">
    <defs><marker id="a1907-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="26" width="164" height="70" rx="6" /><text x="83" y="50">1 service</text><text x="83" y="74">which is big?</text></g>
    <path class="edge" d="M165 61H199" marker-end="url(#a1907-head)" />
    <g class="node node--proc"><rect x="199" y="26" width="164" height="70" rx="6" /><text x="281" y="50">2 usage type</text><text x="281" y="74">what is billed?</text></g>
    <path class="edge" d="M363 61H397" marker-end="url(#a1907-head)" />
    <g class="node node--proc"><rect x="397" y="26" width="164" height="70" rx="6" /><text x="479" y="50">3 tag, account</text><text x="479" y="74">whose is it?</text></g>
    <path class="edge" d="M561 61H595" marker-end="url(#a1907-head)" />
    <g class="node node--ok"><rect x="595" y="26" width="164" height="70" rx="6" /><text x="677" y="50">4 day</text><text x="677" y="74">since when?</text></g>
  </svg>
  <figcaption>Group by service, then usage type, then owner, then day: four questions narrow a surprise to a cause</figcaption>
</figure>

The same drill-down as API calls. `End` dates are exclusive.

```
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE --region us-east-1
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --filter file://prod-compute.json --group-by Type=DIMENSION,Key=USAGE_TYPE --region us-east-1
aws ce get-cost-and-usage --time-period Start=2026-12-01,End=2026-12-08 --granularity DAILY --metrics AmortizedCost --group-by Type=TAG,Key=Service --region us-east-1
aws ce get-cost-forecast --time-period Start=2026-12-08,End=2027-01-01 --metric UNBLENDED_COST --granularity MONTHLY --region us-east-1
```

The filter file for the second call says: production resources only, EC2 compute only.

```json
{
  "And": [
    { "Dimensions": { "Key": "SERVICE", "Values": ["Amazon Elastic Compute Cloud - Compute"] } },
    { "Tags": { "Key": "Environment", "Values": ["prod"] } }
  ]
}
```

A tag group only works for keys you activated ([Cost tags]({{ site.baseurl }}{% link _aws/19-06-cost-tags.md %})). To find what changed between two periods, Cost Explorer also compares one month to another and ranks the drivers of the difference.

> **Note:** Costs before the previous day are the ones you can trust. The "month to date" figure is an estimate that moves, and an account that joins or leaves an organization loses access to the cost data of its earlier status, so export before moving an account.

## Data Exports

Cost Explorer shows aggregates. When you need every line (this resource, this day, this tag), use **Data Exports**: a scheduled delivery of billing data as files in your S3 bucket.

| Table | Contains |
|---|---|
| **CUR 2.0** | the detailed cost and usage report: one row per line item, with resource IDs, usage types, tags and discounts; the recommended version of the Cost and Usage Report |
| **FOCUS 1.0 and 1.2 with AWS columns** | the same data in the open FOCUS format, for tools that read it |
| **Cost optimization recommendations** | the Hub's recommendations as a table |
| **Carbon emissions** | emissions estimates |

You choose columns and rows with a small SQL statement (`SELECT`, `FROM`, `WHERE`, `LIMIT`, aliases) and table settings such as hourly, daily or monthly granularity; with the CLI or SDK you write the statement yourself, and in the console a wizard builds it. Files arrive as gzip CSV or Parquet, with a manifest, in `s3://bucket/prefix/export-name/data/`. The management account can export every account; a member exports only its own data. The older Cost and Usage Report is still available as a legacy export.

A useful query statement for a per-resource cost report:

```
SELECT line_item_usage_account_id, line_item_product_code, line_item_usage_type, line_item_resource_id, resource_tags, line_item_unblended_cost FROM COST_AND_USAGE_REPORT
```

Resource IDs appear only if the export's table settings include resources (the `INCLUDE RESOURCES` configuration), and `resource_tags` only holds the keys you activated as cost allocation tags. Put Athena or QuickSight on the bucket to query it. You pay for the S3 storage and for whatever queries you run.

## Cost Optimization Hub

**Cost Optimization Hub** collects recommendations from AWS services (rightsizing from Compute Optimizer, idle resources, Savings Plans and Reserved Instance purchases) into one list, estimates the saving with **your** discounts applied, and removes overlaps between related recommendations. The older rightsizing view inside Cost Explorer now points you to the Hub.

```
aws cost-optimization-hub update-enrollment-status --status Active --include-member-accounts --region us-east-1
aws cost-optimization-hub list-recommendation-summaries --group-by ActionType --region us-east-1
aws cost-optimization-hub list-recommendations --region us-east-1
```

You opt in once; from a management account you choose whether member accounts join, and you can name one **delegated administrator** (the Delegated admins module). Recommendations are stored in `us-east-1`. Idle EC2 instances can be stopped straight from a recommendation, which ends the compute charge but keeps the instance and its volumes. Treat every item as a ticket to review, not a command: rightsizing based on average CPU hurts a bursty service (the [Burstable CPU]({{ site.baseurl }}{% link _aws/09-02-burstable-cpu.md %}) module).

## Which tool for which question

| Question | Tool |
|---|---|
| Why did November cost more than October? | Cost Explorer, grouped by service and usage type |
| What did each service cost last month? | Cost Explorer by `Service` tag, or `get-cost-and-usage` in a script |
| What is the daily cost of this one resource? | Data Exports (CUR 2.0) with resource-level data |
| Tell me when the month passes a limit | Budgets (next module) |
| Tell me when something odd happens | Cost Anomaly Detection (next module) |
| Where can I save without thinking? | Cost Optimization Hub |

Nothing here is real time. Cost Explorer refreshes about daily, Budgets and anomaly detection check a few times a day, and Data Exports arrive on a schedule. A newer account preference called **cost data delivery** can prioritize timeliness over consistency, so that most costs reach these tools within 24 hours of usage; it is set on the payer account and applies to exports, Cost Explorer, Budgets and anomaly detection. For faster feedback on a runaway workload, watch usage metrics in CloudWatch.

> **Key idea:** Drill from service to usage type to tag to day in Cost Explorer, pull line items with Data Exports when you need resources, and start a savings review from Cost Optimization Hub, remembering that every figure lags by about a day.

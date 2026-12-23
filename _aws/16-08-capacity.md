---
title: "Capacity"
order: 8
level: caching-and-nosql
summary: "On-demand versus provisioned throughput, how read and write units are counted, what throttling is and how to find its cause, auto scaling, and the metrics to alarm on."
topics: ["on-demand", "provisioned", "RCU and WCU", "throttling"]
takeaways:
  - "On-demand is the default: pay per request, no planning; provisioned bills the units you set per hour, used or not."
  - "One read unit is a strong read of up to 4 KB (half if eventual); one write unit is a write of up to 1 KB."
  - "Sizes round up per request: a 1.2 KB item write costs 2 write units, and a transactional operation costs double."
  - "Throttling comes from the table, an index, a hot partition or a fast ramp; the SDK retries with backoff, but find the cause."
  - "Provisioned tables need auto scaling (target 70% is the usual start); on-demand tables can still throttle past twice the old peak."
---

## Two ways to pay

Every table has a **throughput mode** that decides how its capacity is managed and billed.

| | On-demand | Provisioned |
|---|---|---|
| You set | nothing (optionally a maximum) | read and write capacity units per second |
| Billing | per request unit used; nothing when idle | per capacity unit per hour, whether or not used |
| Scaling | automatic | Application Auto Scaling, or manual |
| Over the limit | throttled only past the account limit, a maximum you chose, or a very steep ramp | throttled when traffic passes the provisioned units (after burst capacity) |
| Best for | new tables, spiky or unknown traffic, the safe default | steady, predictable traffic where you can forecast and want the lowest unit price |
| Switching | to provisioned at any time | to on-demand up to 4 times in 24 hours |

On-demand is the recommended start: a new table sustains 4,000 writes and 12,000 reads per second from the start. It serves up to **double its previous peak** at once; if traffic grows past that within 30 minutes of the last peak, some requests can be throttled while DynamoDB adds capacity. For a planned launch, raise the **warm throughput** (it costs money, as the pre-warming requests are billed) or ramp up over half an hour. By default a table accepts up to 40,000 read and 40,000 write units per second, a quota you can raise.

A maximum protects the bill from a runaway loop: requests over it are throttled.

```
aws dynamodb update-table \
  --table-name shop-orders \
  --on-demand-throughput MaxReadRequestUnits=2000,MaxWriteRequestUnits=1000
```

## Counting units

A **read unit** is one strongly consistent read of an item up to 4 KB. An eventually consistent read costs half. A transactional read costs two. A **write unit** is one write of an item up to 1 KB, and a transactional write costs two. In provisioned mode the same units are called read and write **capacity units** (RCU and WCU); on-demand bills them as request units.

Sizes **round up** for each operation: reads to the next 4 KB, writes to the next 1 KB. Reading a missing item still costs a unit. Asking for fewer attributes (a projection) does not make a read cheaper, because the whole item is read.

| Operation | Item or result | Units |
|---|---|---|
| `GetItem`, strong | 3 KB | 1 read unit |
| `GetItem`, eventual | 3 KB | 0.5 read unit |
| `GetItem`, strong | 10 KB (rounds to 12 KB) | 3 read units |
| `Query`, strong | 10 items, 40.8 KB in total (rounds to 44 KB) | 11 read units |
| `Scan` | the sum of all items evaluated, filter or not | 1 read unit per 4 KB |
| `PutItem` | 512 bytes | 1 write unit |
| `PutItem` | 2.5 KB (rounds to 3 KB) | 3 write units |
| `UpdateItem` | the larger of the item before and after | by that size, even for one attribute |
| `TransactWriteItems` | 1 KB item | 2 write units |

So 80 strongly consistent reads per second of 3 KB items need 80 read units, or 40 when eventual reads are fine. Writing 100 items per second of 512 bytes needs 100 write units. A write also writes every global secondary index that holds the changed attributes, and each index bills its own units. Keep items small, and shorten attribute names: names count toward the size.

## Throttling

Capacity is enforced at two levels: the table (or index) as a whole, and each **partition**, which tops out at 1,000 write and 3,000 read units per second. A request that would pass either is **throttled**: DynamoDB answers with `ProvisionedThroughputExceededException` (or `ThrottlingException`) and does not run it.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 262" role="img" aria-label="What happens to a request. The request reaches DynamoDB, which checks whether the partition and the table have capacity. If yes, the request is served and consumes units. If no, it is throttled and returns an exception. The SDK then retries with exponential backoff and the request goes round again.">
    <defs><marker id="a1608-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="70" width="130" height="56" rx="8" /><text x="65" y="98">request</text></g>
    <g class="node node--call"><rect x="175" y="50" width="210" height="96" rx="8" /><text x="280" y="72">enough capacity on</text><text x="280" y="96">the partition and</text><text x="280" y="120">the table?</text></g>
    <g class="node node--ok"><rect x="450" y="0" width="200" height="56" rx="8" /><text x="550" y="18">served</text><text x="550" y="40">units consumed</text></g>
    <g class="node node--call"><rect x="450" y="120" width="200" height="56" rx="8" /><text x="550" y="138">throttled</text><text x="550" y="160">exception returned</text></g>
    <g class="node node--muted"><rect x="430" y="204" width="240" height="48" rx="8" /><text x="550" y="228">SDK retries with backoff</text></g>
    <path class="edge" d="M130 98H175" marker-end="url(#a1608-arrow)" />
    <path class="edge" d="M385 80L450 30" marker-end="url(#a1608-arrow)" />
    <path class="edge" d="M385 116L450 146" marker-end="url(#a1608-arrow)" />
    <path class="edge" d="M550 176V204" marker-end="url(#a1608-arrow)" />
    <path class="edge" d="M430 228H65V126" marker-end="url(#a1608-arrow)" />
    <text class="edge-label" x="395" y="42" style="text-anchor:start">yes</text>
    <text class="edge-label" x="395" y="146" style="text-anchor:start">no</text>
  </svg>
  <figcaption>The AWS SDKs retry throttled requests by themselves, so throttling shows up first as latency and later as errors</figcaption>
</figure>

The usual causes, and the fix for each:

| Cause | Symptom | Fix |
|---|---|---|
| provisioned units too low | `ThrottledRequests` while consumed units sit at the provisioned value | auto scaling, a higher minimum, or on-demand |
| a **hot partition key** | throttles although the table total is low; one key gets most traffic | a key with more values, or add a suffix to spread writes |
| a **GSI** without enough write units | writes to the table throttle (`WriteThrottleEvents` on the index) | give the index the table's write capacity, or use on-demand |
| on-demand ramp too steep | throttles at a launch, more than double the old peak | raise warm throughput, spread the ramp |
| a maximum you set, or the account quota | throttles at a round number | raise it on purpose |
| `Scan` jobs | a batch job eats the capacity of the live app | a smaller page rate, a separate table or export |

Two features reduce throttling without your help. **Burst capacity** keeps up to five minutes of unused units for sudden spikes. **Adaptive capacity** gives a busy partition more of the table's capacity, up to the partition limit. Neither one replaces a good key.

Code must treat throttling as normal. The SDK's retry logic (see [Errors and retries]({{ site.baseurl }}{% link _aws/02-07-errors-and-retries.md %}) for the settings) already uses exponential backoff, so do not wrap it in a tight loop of your own. For bulk writes, `BatchWriteItem` can return `UnprocessedItems`, and you must resend those with a delay; the SDK's higher-level batch writers do it for you.

## Auto scaling for provisioned tables

Provisioned mode scales through **Application Auto Scaling**, a separate service. You register the table's read and write capacity as scalable targets, with a minimum and a maximum, and add a target tracking policy that keeps utilization (consumed divided by provisioned) near a target, 70% as a good start:

```
aws application-autoscaling register-scalable-target \
  --service-namespace dynamodb \
  --resource-id table/shop-orders \
  --scalable-dimension dynamodb:table:WriteCapacityUnits \
  --min-capacity 5 \
  --max-capacity 500

aws application-autoscaling put-scaling-policy \
  --service-namespace dynamodb \
  --resource-id table/shop-orders \
  --scalable-dimension dynamodb:table:WriteCapacityUnits \
  --policy-name shop-orders-write-target \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration file://scaling-policy.json
```

```json
{
  "PredefinedMetricSpecification": {
    "PredefinedMetricType": "DynamoDBWriteCapacityUtilization"
  },
  "ScaleOutCooldown": 60,
  "ScaleInCooldown": 300,
  "TargetValue": 70.0
}
```

Repeat for `ReadCapacityUnits`, and for each GSI with the resource id `table/shop-orders/index/order-id-index` and the dimension `dynamodb:index:WriteCapacityUnits`. Auto scaling reacts after consumption has been over the target for two minutes in a row, so a spike that lasts seconds is absorbed by burst capacity or throttled. Two traps: deleting a table does not delete its scalable targets, policies and alarms, and Terraform or CloudFormation will fight the scaler over the capacity value unless you ignore changes to it.

> **Note:** Two cost levers apart from the mode: the **Standard-IA table class** has lower storage and higher throughput prices, so it fits tables where storage is the bigger bill (the table class can change at most twice in 30 days), and **reserved capacity** discounts provisioned units for a stable base load.

## What to alarm on

Metrics are in the `AWS/DynamoDB` namespace with the `TableName` dimension (add `GlobalSecondaryIndexName` for an index).

| Metric | Why |
|---|---|
| `ThrottledRequests`, `ReadThrottleEvents`, `WriteThrottleEvents` | any sustained value above zero; the events metrics count each throttled read or write, and `ThrottledRequests` counts whole requests |
| `ConsumedReadCapacityUnits`, `ConsumedWriteCapacityUnits` | compare with provisioned units (use the Sum over a period divided by its seconds) |
| `SuccessfulRequestLatency` | a rising latency without throttles points at big items or hot keys |
| `SystemErrors` | 5xx on the service side; rare, retry |
| `UserErrors` | 4xx from your requests: bad parameters, failed conditions, throttles |

The metrics above are aggregated once a minute, and DynamoDB reports many of its other metrics every five minutes. The CloudWatch section covers alarms and dashboards.

> **Key idea:** start on-demand, count units by rounded item size, and treat throttling as a signal to find its cause (a table limit, an index, a hot key or a steep ramp); on provisioned tables, auto scaling at about 70% is not optional.

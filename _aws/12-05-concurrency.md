---
title: "Concurrency"
order: 5
level: serverless
summary: "Concurrency as requests per second times duration, the 1,000 default account pool, reserved concurrency as guarantee and ceiling, provisioned concurrency against cold starts, throttling and the metrics to alarm on."
topics: ["concurrency", "reserved", "provisioned", "throttling"]
takeaways:
  - "Concurrency = requests per second times average duration in seconds; the default account pool is 1,000 per Region."
  - "Reserved concurrency is both a guarantee and a ceiling, costs nothing, and `0` turns the function off."
  - "At least 100 units always stay unreserved, so one function can reserve at most 900 of the default 1,000."
  - "Provisioned concurrency keeps environments initialized on a version or alias, costs extra, and spills over when exceeded."
  - "A throttle is a `429` on sync calls and a retry for async; alarm on `Throttles` and `ClaimedAccountConcurrency`."
---

## What concurrency means

One execution environment serves one request at a time, so the number of requests **in flight** is the number of environments in use. That number is the function's **concurrency**, and you can estimate it before you launch:

```
concurrency = requests per second × average duration in seconds
```

100 requests per second at 500 ms each is 50 concurrent environments. The same 100 requests per second at 3 seconds each is 300. A slow dependency raises your concurrency without any change in traffic, which is how a database slowdown becomes a Lambda throttle.

Two limits apply. The **account concurrency** is shared by all functions in a Region and is 1,000 by default (a new account may start lower, and Lambda raises it with use; ask for more through Service Quotas). In addition, the **request rate** for synchronous calls is capped at ten times the concurrency, so 1,000 concurrency allows 10,000 requests per second even when each request is very short: at 50 ms per request, 20,000 requests per second would need only 1,000 concurrency but still hit the rate cap.

```
aws lambda get-account-settings --query 'AccountLimit.[ConcurrentExecutions, UnreservedConcurrentExecutions]'
```

## Reserved concurrency

**Reserved concurrency** carves a number out of the account pool for one function. It does two things at once:

- **guarantee**: no other function can use those units, so a noisy neighbour cannot starve this one;
- **ceiling**: this function can never use more, which protects whatever it calls (a database with 100 connections, a partner API with a rate limit).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 176" role="img" aria-label="The account concurrency limit of 1,000 split into three parts: 200 reserved for the order worker, 300 reserved for the API of which 50 are provisioned and kept initialized, and 500 in the shared pool for every other function, of which at least 100 always stay unreserved.">
    <text class="edge-label" x="0" y="14" style="text-anchor:start">account limit: 1,000 concurrent executions per Region</text>
    <g class="node node--proc"><rect x="0" y="30" width="149" height="56" rx="6" /><text x="75" y="58">worker 200</text></g>
    <g class="node node--call"><rect x="149" y="30" width="223" height="56" rx="6" /><text x="260" y="58">shop-api 300</text></g>
    <g class="node node--muted"><rect x="372" y="30" width="372" height="56" rx="6" /><text x="558" y="58">shared pool 500</text></g>
    <g class="node node--ok"><rect x="149" y="94" width="37" height="12" rx="3" /></g>
    <text class="edge-label" x="196" y="104" style="text-anchor:start">50 provisioned (pre-initialized)</text>
    <text class="edge-label" x="0" y="140" style="text-anchor:start">reserved: guaranteed and capped</text>
    <text class="edge-label" x="744" y="140" style="text-anchor:end">everything else shares this; 100 always stay here</text>
  </svg>
  <figcaption>Reservations come out of the account pool; provisioned concurrency lives inside a reservation or the pool</figcaption>
</figure>

```
aws lambda put-function-concurrency --function-name shop-order-worker --reserved-concurrent-executions 200
aws lambda get-function-concurrency --function-name shop-order-worker
aws lambda delete-function-concurrency --function-name shop-order-worker
```

Rules to remember:

- It costs nothing to configure.
- You cannot reserve all of the pool: **100 units always stay unreserved**, so with the default limit one function reserves at most 900, and all reservations together at most 900.
- A reservation lowers the pool for everyone else, **even when the function is idle**. Over-reserving makes other functions throttle.
- `0` stops the function. It is the emergency brake for a runaway loop (the Invocation lesson).
- For a queue worker, the cap belongs on the event source mapping (maximum concurrency, the Event sources lesson). A reservation below what the mapping can ask for causes throttling instead of a smooth limit.

## Provisioned concurrency

Provisioned concurrency keeps a number of environments **initialized and waiting**, so requests that land on them skip the cold start. It is set on a **published version or an alias**, never on `$LATEST`, and costs money for as long as it is configured, whether it is used or not. Init code runs when the environments are allocated and again whenever Lambda recycles one.

```
aws lambda put-provisioned-concurrency-config --function-name shop-api --qualifier live --provisioned-concurrent-executions 50
aws lambda get-provisioned-concurrency-config --function-name shop-api --qualifier live
```

The status goes from `IN_PROGRESS` to `READY`. If the event source points at the function without the alias, the requests do not use the provisioned environments, so point the API integration, the mapping or the rule at the alias.

How to size it: read `ConcurrentExecutions` over a typical week and take the peak you want to be fast, plus about 10%. Requests beyond the provisioned number **spill over** to normal on-demand environments, with cold starts and no throttle (`ProvisionedConcurrencySpilloverInvocations` counts them). If you also set reserved concurrency, the provisioned amount cannot exceed it.

To follow a daily pattern, let **Application Auto Scaling** change the number: scheduled actions for predictable peaks, or target tracking on utilization (for example, 70%).

```
aws application-autoscaling register-scalable-target --service-namespace lambda --resource-id function:shop-api:live --scalable-dimension lambda:function:ProvisionedConcurrency --min-capacity 5 --max-capacity 100
aws application-autoscaling put-scaling-policy --service-namespace lambda --resource-id function:shop-api:live --scalable-dimension lambda:function:ProvisionedConcurrency --policy-name shop-api-utilization --policy-type TargetTrackingScaling --target-tracking-scaling-policy-configuration '{"TargetValue": 0.7, "PredefinedMetricSpecification": {"PredefinedMetricType": "LambdaProvisionedConcurrencyUtilization"}}'
```

Set an initial provisioned value first, and note that a function with no traffic emits no utilization metric, so the scaling alarms have no data.

| Need | Reach for |
|---|---|
| a background job must never starve, or must never exceed N | reserved concurrency |
| an interactive API must answer fast after idle periods | provisioned concurrency on the alias (or SnapStart, for the runtimes that support it) |
| keep a queue worker from overloading a database | maximum concurrency on the mapping |
| stop a function right now | reserved concurrency `0` |

## Scaling speed and throttles

A function can add **1,000 new environments every 10 seconds** (about 10,000 requests per second more every 10 seconds), up to the available concurrency. A sudden jump faster than that is throttled until Lambda catches up. Beyond the scaling rate, the usual cause of throttling is plain exhaustion: the account pool or the function's reservation is full.

What a throttle looks like depends on the invocation model:

| Invocation | On throttle |
|---|---|
| synchronous | the caller gets `429` (`TooManyRequestsException`) and decides whether to retry |
| asynchronous | Lambda keeps the event and retries, for up to 6 hours |
| SQS mapping | the batch goes back to the queue, and Lambda backs off by lowering the concurrency it uses |
| stream mapping | the shard waits and is retried |

## What to watch

| Metric (`AWS/Lambda`) | Statistic | Tells you |
|---|---|---|
| `ConcurrentExecutions` | Maximum | how close a function is to its cap or to the account limit |
| `Throttles` | Sum | invocations rejected for lack of concurrency; alarm on more than zero for any function that matters |
| `UnreservedConcurrentExecutions` | Maximum | what the unreserved functions use together |
| `ClaimedAccountConcurrency` | Maximum | unreserved use plus all reserved and provisioned amounts: this, not use alone, is what runs out; ask for a higher limit before it nears the account value |
| `ProvisionedConcurrencyUtilization` | Maximum | how full the provisioned environments are; steadily near 1.0 means spillover |
| `ProvisionedConcurrencySpilloverInvocations` | Sum | requests that missed the warm pool |

Put the alarms in the CloudWatch section's style: a `Maximum` per minute against a threshold at about 80% of the cap, and a `Sum` of `Throttles` above zero. Concurrency is the one Lambda limit that grows with your own success, so check it whenever you add a new heavy trigger to the account.

> **Key idea:** concurrency is requests per second times duration; reserve it to guarantee and to cap, provision it only where cold starts hurt users, and alarm on `Throttles` and `ClaimedAccountConcurrency`.

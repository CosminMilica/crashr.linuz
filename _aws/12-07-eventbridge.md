---
title: "EventBridge"
order: 7
level: serverless
summary: "Event buses, rules and event patterns, targets and their permissions, retry and dead-letter queues, custom events with PutEvents, and archive and replay, with an EC2 state-change alert as the example."
topics: ["event bus", "rules", "event patterns", "DLQ"]
takeaways:
  - "AWS services publish events to the default bus; a rule with an event pattern routes matching events to up to 5 targets."
  - "A pattern has the shape of the event: fields are ANDed and the values in an array are ORed."
  - "EventBridge retries a failed delivery for 24 hours and up to 185 times; add an SQS DLQ or the event is dropped."
  - "A Lambda target needs a resource policy naming `events.amazonaws.com` and the rule ARN, or the rule fires into silence."
  - "Make patterns precise: a rule that reacts to its own change creates a loop that costs money."
---

## The idea

**EventBridge** is the router for things that happen. Something produces an **event** (a small JSON document), sends it to an **event bus**, and **rules** on that bus decide which **targets** get a copy. Producers and consumers never know each other, so you can add a consumer without touching the producer.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="AWS services and your own applications send events to an event bus. Two rules on the bus, one for EC2 state changes and one for orders, each match events by pattern and forward them to a target: a Lambda function and an SQS queue. Events that cannot be delivered after the retries go to a dead-letter queue.">
    <defs><marker id="a1207-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="140" height="56" rx="8" /><text x="70" y="28">AWS events</text></g>
    <g class="node node--muted"><rect x="0" y="70" width="140" height="56" rx="8" /><text x="70" y="98">your app</text></g>
    <g class="node node--call"><rect x="200" y="0" width="130" height="126" rx="8" /><text x="265" y="63">event bus</text></g>
    <g class="node node--proc"><rect x="390" y="0" width="150" height="56" rx="8" /><text x="465" y="28">rule: EC2</text></g>
    <g class="node node--proc"><rect x="390" y="70" width="150" height="56" rx="8" /><text x="465" y="98">rule: orders</text></g>
    <g class="node node--ok"><rect x="600" y="0" width="144" height="56" rx="8" /><text x="672" y="28">Lambda</text></g>
    <g class="node node--ok"><rect x="600" y="70" width="144" height="56" rx="8" /><text x="672" y="98">SQS queue</text></g>
    <g class="node node--muted"><rect x="600" y="154" width="144" height="56" rx="8" /><text x="672" y="182">DLQ</text></g>
    <path class="edge" d="M140 28H200" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M140 98H200" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M330 28H390" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M330 98H390" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M540 28H600" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M540 98H600" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M672 126V154" marker-end="url(#a1207-arrow)" />
    <text class="edge-label" x="560" y="170" style="text-anchor:end">failed delivery</text>
  </svg>
  <figcaption>Every rule belongs to one bus and checks every event on it against its own pattern</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **event** | JSON with `source`, `detail-type`, `account`, `region`, `time`, `resources` and a free-form `detail` object |
| **default bus** | exists in every account and Region; AWS services in the account publish their events here |
| **custom bus** | extra buses you create, for your own applications or for events shared across accounts |
| **rule** | a pattern plus up to 5 targets, on one bus (default quota: 300 rules per bus) |
| **target** | Lambda, SQS, SNS, Step Functions, Kinesis, an ECS task, another bus (even in another account or Region), an HTTPS endpoint (API destination), a CloudWatch Logs group, and more |

The newer **Custom Event Bus** type in the console works with subscribers and retention instead of rules and targets. The rule model above is the one used by the default bus and by every AWS service event, so it is what you will meet first.

## Event patterns

A pattern is a JSON document **shaped like the event**. An event matches if every field in the pattern matches. Within one field, the values in the array are alternatives (OR).

An EC2 event, as the default bus receives it:

```json
{
  "version": "0",
  "id": "6a7e8feb-b491-4cf7-a9f1-bf3703467718",
  "detail-type": "EC2 Instance State-change Notification",
  "source": "aws.ec2",
  "account": "123456789012",
  "time": "2026-12-23T08:15:00Z",
  "region": "eu-central-1",
  "resources": ["arn:aws:ec2:eu-central-1:123456789012:instance/i-0abc123def456789a"],
  "detail": { "instance-id": "i-0abc123def456789a", "state": "stopped" }
}
```

A pattern that catches the shop's instances being stopped or terminated:

```json
{
  "source": ["aws.ec2"],
  "detail-type": ["EC2 Instance State-change Notification"],
  "detail": { "state": ["stopped", "terminated"] }
}
```

| Match | Pattern fragment |
|---|---|
| one of several values | `"state": ["stopped", "terminated"]` |
| prefix, suffix | `"key": [{"prefix": "uploads/"}]`, `[{"suffix": ".jpg"}]` |
| anything but | `"state": [{"anything-but": ["running"]}]` |
| number range | `"amount": [{"numeric": [">", 100, "<=", 500]}]` |
| field exists | `"coupon": [{"exists": true}]` |
| either of two fields | `"$or": [{"detail": {"state": ["stopped"]}}, {"detail": {"retry": [true]}}]` |
| wildcard | `"key": [{"wildcard": "uploads/*/raw.png"}]` |

Test a pattern against a sample event without creating anything:

```
aws events test-event-pattern --event-pattern file://pattern.json --event file://event.json
```

It answers `true` or `false`. A field that is not in the pattern is ignored, which is why a pattern with only `source` matches **every** event from that service. Always name the `source` and the `detail-type`, plus the detail fields you care about.

## A rule that alerts

```
aws events put-rule --name shop-instance-stopped --event-pattern file://pattern.json
aws events put-targets --rule shop-instance-stopped --targets 'Id=notify,Arn=arn:aws:lambda:eu-central-1:123456789012:function:shop-ops-notifier:live,RetryPolicy={MaximumRetryAttempts=20,MaximumEventAgeInSeconds=3600},DeadLetterConfig={Arn=arn:aws:sqs:eu-central-1:123456789012:events-dlq}'
aws lambda add-permission --function-name shop-ops-notifier --qualifier live --statement-id events-stopped --principal events.amazonaws.com --action lambda:InvokeFunction --source-arn arn:aws:events:eu-central-1:123456789012:rule/shop-instance-stopped
```

The third command is the one people forget. EventBridge has no identity in your account until you give the target a **resource-based policy** (or give the target an IAM execution role). Without it the rule matches, the delivery is refused, and the symptom is a function that is never invoked. The same applies to SQS and SNS targets: the queue policy must let `events.amazonaws.com` send, scoped to the rule's ARN.

Lambda targets are invoked **asynchronously**, so the retry rules of the Invocation lesson apply on top of EventBridge's own.

## Retries and dead-letter queues

If delivery to a target fails, EventBridge retries with exponential backoff and jitter, by default **for up to 24 hours and 185 attempts**. You can lower both on the target (`RetryPolicy`). Some failures are not retried at all: missing permission, a target that no longer exists, a bad address. After the retries, the event is **dropped**, unless the target has a **dead-letter queue**, which is a standard SQS queue that receives the event with attributes such as `ERROR_CODE`, `ERROR_MESSAGE` and `RETRY_ATTEMPTS`.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "events.amazonaws.com" },
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:events-dlq",
      "Condition": {
        "ArnEquals": { "aws:SourceArn": "arn:aws:events:eu-central-1:123456789012:rule/shop-instance-stopped" }
      }
    }
  ]
}
```

| CloudWatch metric (`AWS/Events`) | Use it to |
|---|---|
| `TriggeredRules` | see that a rule matches; a silent drop to zero can mean the publisher changed the event |
| `Invocations`, `FailedInvocations` | count deliveries and permanent failures per rule |
| `InvocationsSentToDlq`, `InvocationsFailedToBeSentToDlq` | find events parked in the DLQ, or lost because the DLQ policy is wrong |
| `ThrottledRules` | see rules held back when the account exceeds its invocation rate; events are still retried |

Alarm on `FailedInvocations` and on the DLQ's `ApproximateNumberOfMessagesVisible`.

## Your own events

Applications publish to a bus with `PutEvents`. The `source` is yours to choose, but names starting with `aws.` are reserved.

```
aws events create-event-bus --name shop-orders
aws events put-events --entries '[{"EventBusName": "shop-orders", "Source": "shop.orders", "DetailType": "OrderPlaced", "Detail": "{\"orderId\": \"o-1001\", \"total\": 120}"}]'
aws events put-rule --name big-orders --event-bus-name shop-orders --event-pattern '{"source": ["shop.orders"], "detail-type": ["OrderPlaced"], "detail": {"total": [{"numeric": [">=", 100]}]}}'
```

`Detail` is a **string** that holds JSON. One request carries up to 10 entries and under 1 MB in total. `put-events` can partly succeed: the response has a `FailedEntryCount`, so a script has to check it. A call to a bus name that does not exist returns `200` and the event is silently dropped, so check the name too. Delivery is at least once, so consumers stay idempotent.

Useful extras:

- **Input transformer**: reshape the event before the target sees it (pick fields with JSON paths into a template), for example to send a short text to a chat webhook instead of the full document.
- **Cross-account and cross-Region**: a rule can target a bus in another account or Region, which the receiving bus must allow with a resource policy. A common design is a central bus in one account that collects events from all of them.
- **Archive and replay**: an archive stores the events of one bus (optionally only those matching a pattern, for a retention period, indefinite by default). A replay sends a time range of archived events back **to the same bus**, with a `replay-name` field added, so you can rebuild a consumer or test a new rule on real events. Wait about 10 minutes after the event time before replaying, as archives arrive with a delay.
- **API destinations**: call an HTTPS endpoint with stored credentials, with a rate limit, as a target.

## Avoiding trouble

- **Loops.** A rule that reacts to a change and a target that makes the same change fires forever. Typical case: a rule on S3 object events whose function writes an object to the same bucket and prefix. Match precisely, write elsewhere, and watch the invocation count and your budget.
- **Do not use scheduled rules for new cron jobs.** They are the older way to run things on a timetable; EventBridge Scheduler (the next lesson) replaces them.
- **Service events are not all guaranteed.** Some AWS services deliver events on a best-effort basis, so use them to react and notify, and keep a periodic check for anything you cannot afford to miss.
- **One target per rule** keeps rules simple to change; copy the rule for a second consumer.
- **Infrastructure as code.** Keep rules, targets and permissions in Terraform or CloudFormation so that the resource policy cannot be forgotten.

> **Key idea:** a rule is a pattern shaped like the event plus a target; give the target permission, set a dead-letter queue, keep the pattern precise, and test it with `test-event-pattern` before it goes live.

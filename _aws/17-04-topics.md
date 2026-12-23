---
title: "Topics"
order: 4
level: messaging
summary: "Amazon SNS publish and subscribe: topics and subscriptions, fan-out to SQS queues with the queue policy, raw delivery, filter policies, retries and dead-letter queues, and FIFO topics."
topics: ["SNS", "fan-out", "filter policy", "FIFO topic"]
takeaways:
  - "A topic pushes every message to all its subscriptions; fan-out to one SQS queue per consumer keeps consumers independent."
  - "The queue's access policy must allow `sns.amazonaws.com` to `sqs:SendMessage`, scoped by `aws:SourceArn` to the topic."
  - "Turn on raw message delivery for SQS subscribers, or the body arrives wrapped in a JSON envelope."
  - "A filter policy decides per subscription which messages arrive: AND across keys, OR across the values of one key, changes take up to 15 minutes."
  - "FIFO topics deliver only to SQS queues, keep order per message group and drop duplicates for 5 minutes."
---

## Publish and subscribe

A queue hands each message to **one** consumer. Often the shop needs the opposite: one event, several independent reactions. When an order is paid, the receipt service, the warehouse and the analytics pipeline all want to know. **Amazon SNS** (Simple Notification Service) is publish and subscribe: a producer **publishes** to a **topic**, and SNS **pushes** a copy to every **subscription** of that topic.

| Term | Meaning |
|---|---|
| **topic** | a named channel with an ARN such as `arn:aws:sns:eu-central-1:123456789012:order-events`; the name and the type (standard or FIFO) cannot change later |
| **publisher** | anything allowed to call `Publish` on the topic |
| **subscription** | one endpoint attached to the topic: an SQS queue, a Lambda function, an HTTP(S) endpoint, a Firehose delivery stream, an email address, an SMS number or a mobile push endpoint |
| **message attributes** | typed key-value metadata sent next to the body (`String`, `String.Array`, `Number` or `Binary`); filter policies read them |

SNS is about **delivery**, not storage. If the endpoint is down, SNS retries (see below) and then gives up. That is why the usual shape for services is fan-out into queues, which add the storage.

## Fan-out to queues

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="Fan-out. The order API publishes to the order-events topic. The topic pushes copies to three SQS queues. The receipts queue has a filter policy for the event order_paid. The warehouse queue has a filter for order_paid and order_cancelled. The audit queue has no filter and receives every message.">
    <defs><marker id="a1704-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="62" width="130" height="56" rx="8" /><text x="65" y="90">order API</text></g>
    <g class="node node--call"><rect x="172" y="62" width="160" height="56" rx="8" /><text x="252" y="90">order-events</text></g>
    <g class="node node--proc"><rect x="534" y="0" width="210" height="44" rx="8" /><text x="639" y="22">receipts</text></g>
    <g class="node node--proc"><rect x="534" y="68" width="210" height="44" rx="8" /><text x="639" y="90">warehouse</text></g>
    <g class="node node--muted"><rect x="534" y="140" width="210" height="44" rx="8" /><text x="639" y="162">audit</text></g>
    <path class="edge" d="M130 90H172" marker-end="url(#a1704-arrow)" />
    <path class="edge" d="M332 90H372V22H534" marker-end="url(#a1704-arrow)" />
    <path class="edge" d="M332 90H534" marker-end="url(#a1704-arrow)" />
    <path class="edge" d="M332 90H372V162H534" marker-end="url(#a1704-arrow)" />
    <text class="edge-label" x="382" y="14" style="text-anchor:start">order_paid</text>
    <text class="edge-label" x="382" y="82" style="text-anchor:start">paid, cancelled</text>
    <text class="edge-label" x="382" y="154" style="text-anchor:start">no filter: all</text>
  </svg>
  <figcaption>One publish, three queues; each consumer reads at its own speed and fails on its own</figcaption>
</figure>

Each queue is a separate buffer, so a slow warehouse does not delay receipts, and each has its own retry and DLQ. Adding a fourth consumer is one more subscription and no change in the publisher.

The setup has four parts: topic, queue, permission, subscription.

```
aws sns create-topic --name order-events
aws sqs create-queue --queue-name receipts
aws sqs set-queue-attributes --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/receipts --attributes file://receipts-policy.json
aws sns subscribe --topic-arn arn:aws:sns:eu-central-1:123456789012:order-events --protocol sqs --notification-endpoint arn:aws:sqs:eu-central-1:123456789012:receipts --attributes file://receipts-subscription.json
```

The queue starts closed, so it needs a policy that lets the topic, and only that topic, write to it. `receipts-policy.json` wraps the policy as a string:

```json
{
  "Policy": "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Sid\":\"AllowOrderEvents\",\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"sns.amazonaws.com\"},\"Action\":\"sqs:SendMessage\",\"Resource\":\"arn:aws:sqs:eu-central-1:123456789012:receipts\",\"Condition\":{\"ArnEquals\":{\"aws:SourceArn\":\"arn:aws:sns:eu-central-1:123456789012:order-events\"}}}]}"
}
```

Without the `aws:SourceArn` condition, any topic in any account could fill your queue. If this policy is missing or wrong, the symptom is a subscription that shows as confirmed while the queue stays empty. A queue policy has a limit of 20 statements, and each subscription made in the console adds one: with dozens of topics feeding one queue, use one broader statement instead.

A subscription from a queue in the same account needs no confirmation. For a queue in another account, let the **queue owner** create the subscription (it confirms itself), and give that account `sns:Subscribe` in the topic's access policy.

## Raw delivery

By default SNS wraps what you published in a JSON envelope (`Type`, `MessageId`, `TopicArn`, `Message`, `Timestamp`, a signature and an unsubscribe URL). Your consumer then has to unwrap `Message`. With **raw message delivery** the queue gets exactly the body that was published, and the same message attributes arrive as SQS message attributes (up to 100). Switch it on in the subscription:

```json
{
  "RawMessageDelivery": "true",
  "FilterPolicy": "{\"event\":[\"order_paid\"]}"
}
```

Use raw delivery for SQS queues unless you need the envelope's metadata. A consumer written for one form breaks on the other, so decide before the first message.

## Filter policies

By default every subscription receives everything. A **filter policy** is a JSON document on the subscription that lists what it wants; SNS drops the rest before delivery, so the consumer never sees it.

```
aws sns publish --topic-arn arn:aws:sns:eu-central-1:123456789012:order-events --message '{"order_id": 1042, "total": 59.9}' --message-attributes '{"event": {"DataType": "String", "StringValue": "order_paid"}}'
aws sns set-subscription-attributes --subscription-arn "$SUBSCRIPTION_ARN" --attribute-name FilterPolicy --attribute-value '{"event": ["order_paid", "order_cancelled"], "country": ["DE", "AT"]}'
```

| Rule | Detail |
|---|---|
| **AND** | every key in the policy must match: here `event` and `country` |
| **OR** | the values of one key are alternatives: `order_paid` or `order_cancelled` |
| operators | exact value, `anything-but`, `prefix`, `suffix`, `equals-ignore-case`, numeric comparisons and ranges, `exists`, IP address matching, and an explicit `$or` across keys |
| scope | `FilterPolicyScope` is `MessageAttributes` by default; set it to `MessageBody` to match fields of a JSON body instead (nested keys allowed) |
| size limits | at most 5 keys and 150 value combinations (multiply the length of each key's list), 256 KB per policy, 200 policies per topic |
| case | string matching is case sensitive |
| delay | a new or changed policy can take up to 15 minutes to be fully in effect |

A message that matches no subscription is simply not delivered anywhere, and nothing reports it: a typo in an attribute name looks like a quiet queue. Test a policy with one publish and check the queue, and keep the attribute names in one shared contract.

## Retries and dead letters

If SNS cannot deliver, what happens depends on the error.

- **Client-side errors** (the endpoint was deleted, or a policy forbids the delivery) are not retried.
- **Server-side errors** are retried. For SQS and Lambda endpoints the policy is long: 3 immediate tries, 2 tries 1 second apart, 10 tries with exponential backoff from 1 to 20 seconds, then every 20 seconds, up to 100,015 attempts over 23 days. Email, SMS and mobile push stop after 50 attempts in about 6 hours. Only HTTP(S) endpoints can have a custom delivery policy (total retry time at most one hour).

After the last attempt the message is discarded unless the subscription has a **dead-letter queue**. It is an SQS queue attached to the **subscription**, not to the topic, so you can tell which endpoint failed. Same account and Region, standard for standard topics and FIFO for FIFO topics, and its queue policy must allow `sns.amazonaws.com` to send, as above.

```
aws sns set-subscription-attributes --subscription-arn "$SUBSCRIPTION_ARN" --attribute-name RedrivePolicy --attribute-value '{"deadLetterTargetArn": "arn:aws:sqs:eu-central-1:123456789012:receipts-sns-dlq"}'
```

Alarm on `ApproximateNumberOfMessagesVisible` of that queue, as in the previous lesson. It catches deliveries that fail for good, for example after someone removes the queue policy or disables the KMS key, and it is the main safety net for Lambda, HTTP and Firehose subscribers.

## FIFO topics

A **FIFO topic** (name ends in `.fifo`) keeps the order within a message group and removes duplicates, the way a FIFO queue does:

```
aws sns create-topic --name order-events.fifo --attributes FifoTopic=true,ContentBasedDeduplication=true
aws sns publish --topic-arn arn:aws:sns:eu-central-1:123456789012:order-events.fifo --message '{"order_id": 1042, "event": "order_packed"}' --message-group-id order-1042
```

- A publish needs a **message group id** (order id is a good one) and a deduplication id, or content-based deduplication. A repeat within 5 minutes is accepted but not delivered.
- Subscribers can only be **SQS queues**, FIFO for strict order or standard for cheaper best effort. Email, SMS, HTTP and mobile push are refused, because order cannot be promised there. To reach Lambda, subscribe a queue and let the queue trigger the function.
- Different groups are delivered in parallel; one group delivers at most 300 messages per second, so use many groups for volume.
- A filter policy works on FIFO topics, but a filtered subscription gives at-most-once delivery, because the filter may drop messages.
- A FIFO topic can archive messages and replay them to a subscriber.

Use a standard topic unless a subscriber truly needs order or dedup.

## Other details

- **Size.** A message is up to 256 KiB by default, and a topic can be set up to 1,024 KiB. For larger data, publish a pointer to S3.
- **Encryption.** Topics can use KMS server-side encryption. If a subscriber queue is itself encrypted with a customer managed KMS key, the key policy must allow SNS to use it, or the delivery fails.
- **Access.** Only the owner may publish and subscribe until a topic access policy says otherwise. A private path from a VPC uses an interface endpoint.
- **SNS is not only for apps.** The same topic type sends email, SMS and push to people; this is how CloudWatch alarms reach a human.

> **Key idea:** Put an SNS topic in front of several SQS queues to fan one event out to independent consumers; allow the topic in each queue policy, enable raw delivery, filter per subscription, and attach a DLQ where a subscriber can fail.

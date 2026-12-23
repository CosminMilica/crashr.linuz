---
title: "Queue types"
order: 1
level: messaging
summary: "Why the shop puts a queue between its API and its workers, what an SQS queue stores, standard versus FIFO queues, the message lifecycle, the main limits and the first commands."
topics: ["SQS", "standard queue", "FIFO queue", "message lifecycle"]
takeaways:
  - "A queue lets the API answer fast and lets workers catch up later; the queue absorbs bursts and survives worker crashes."
  - "Standard queues give near-unlimited throughput with at-least-once delivery and best-effort order; FIFO gives order per message group and dedup."
  - "A received message is not removed: the consumer must call `DeleteMessage` after it succeeds."
  - "Defaults to remember: 4 days retention (60 seconds to 14 days), 30 seconds visibility, 1 MiB message size, batches of 10."
  - "A FIFO queue name must end in `.fifo`, and the type cannot be changed after creation."
---

## Why a queue

When a customer pays, the shop API has work to do that the customer does not need to wait for: send the receipt, reserve stock, tell the warehouse. If the API did it all inline, one slow warehouse call would make checkout slow, and a crash would lose the work.

Instead the API writes one **message** per order to a **queue** called `order-jobs` and answers at once. A pool of **workers** reads the queue at its own pace. This is called **decoupling**, and it gives you three things for free: bursts are absorbed (the queue grows, the workers do not fall over), a dead worker loses nothing (its message comes back), and you can add or remove workers without telling the API.

**Amazon SQS** (Simple Queue Service) is the managed queue. There is nothing to provision: no servers, no disk size, no cluster. A queue is a name, a few settings and an HTTPS endpoint. You pay per request, and the number of messages waiting is unlimited. Messages are stored redundantly in several Availability Zones before `SendMessage` returns.

## The message lifecycle

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 186" role="img" aria-label="The life of an SQS message. The order API sends a message to the order-jobs queue. A worker receives it, which hides it from other workers for the visibility timeout. When the work succeeds the worker deletes the message. The queue keeps copies in several Availability Zones.">
    <defs><marker id="a1701-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="170" height="56" rx="8" /><text x="85" y="28">order API</text></g>
    <g class="node node--call"><rect x="262" y="0" width="170" height="56" rx="8" /><text x="347" y="28">order-jobs</text></g>
    <g class="node node--proc"><rect x="574" y="0" width="170" height="56" rx="8" /><text x="659" y="28">worker</text></g>
    <g class="node node--muted"><rect x="232" y="124" width="230" height="40" rx="8" /><text x="347" y="144">copies in several AZs</text></g>
    <path class="edge" d="M170 28H262" marker-end="url(#a1701-arrow)" />
    <path class="edge" d="M432 28H574" marker-end="url(#a1701-arrow)" />
    <path class="edge" d="M659 56V96H400V56" marker-end="url(#a1701-arrow)" />
    <text class="edge-label" x="216" y="20">send</text>
    <text class="edge-label" x="503" y="20">receive</text>
    <text class="edge-label" x="530" y="88">delete when done</text>
  </svg>
  <figcaption>Receiving does not remove a message: it only hides it, and the delete is the consumer's job</figcaption>
</figure>

Four API calls cover the whole cycle:

| Call | Who | What it does |
|---|---|---|
| `SendMessage` (or `SendMessageBatch`, up to 10) | producer | stores a message body of up to 1 MiB, plus up to 100 attributes |
| `ReceiveMessage` | consumer | returns up to 10 messages and hides them for the visibility timeout |
| `DeleteMessage` (or `DeleteMessageBatch`) | consumer | removes a message for good, using the receipt handle from the receive |
| `ChangeMessageVisibility` | consumer | makes a hidden message visible again early, or hides it longer |

Each receive hands out a **receipt handle**, a token that is different every time the same message is received. You delete with the handle of the latest receive. The next lesson (Receiving) covers the hiding and what happens when a worker crashes.

## Standard or FIFO

You choose the queue type when you create the queue, and you cannot change it afterwards.

| | **Standard** (default) | **FIFO** |
|---|---|---|
| throughput | nearly unlimited calls per second | limited per partition (300 calls per second per action, or 3,000 messages with batching); high throughput mode raises it |
| delivery | at least once: a message can arrive twice | each message is delivered once and stays hidden until deleted |
| order | best effort, can be out of order | strict order inside one **message group** |
| duplicates | possible, your consumer must cope | none introduced by the queue, within a 5 minute dedup window |
| name | any | must end in `.fifo` |
| extra send fields | none | `MessageGroupId` (required), `MessageDeduplicationId` |

**Start with standard.** It is cheaper to run, scales without thinking, and most work (resize an image, send an email, post to a warehouse API) can tolerate a duplicate if the handler is idempotent. The next lessons show how. Choose FIFO when the order of events for one entity matters, for example the status changes of order 1042 (`paid`, `packed`, `shipped`) must be applied in that order.

A FIFO queue orders messages **within a group**, not across the queue. Use the order id as the group id: all events of one order stay in sequence, while different orders are processed in parallel. While one message of a group is in flight, the queue does not hand out the next message of the same group. A single group id for everything would serialize the whole queue, so use many distinct group ids.

Deduplication works on a **deduplication id**. If two messages with the same id are sent within five minutes, only the first is kept. Either send the id yourself (for example the payment id), or turn on **content-based deduplication** so that the queue hashes the body (the attributes are not part of the hash).

> **Note:** Some AWS features cannot target a FIFO queue: S3 event notifications, Auto Scaling lifecycle hooks, IoT rule actions and the dead-letter queue of an asynchronous Lambda invocation. Use a standard queue for those.

Standard queues also accept a `MessageGroupId`. That turns on **fair queues**, a mode that keeps one noisy tenant from starving the others. It does not give strict order.

## Create a queue

```
aws sqs create-queue --queue-name order-jobs --attributes VisibilityTimeout=60,ReceiveMessageWaitTimeSeconds=20,MessageRetentionPeriod=345600
aws sqs create-queue --queue-name order-events.fifo --attributes FifoQueue=true,ContentBasedDeduplication=true
aws sqs get-queue-url --queue-name order-jobs
```

`create-queue` returns the **queue URL**, the identity that every other call uses, for example `https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs`. The ARN has the form `arn:aws:sqs:eu-central-1:123456789012:order-jobs` and is what policies, topics and event source mappings take. Creating a queue that already exists with the same settings succeeds, so the command is safe in a script.

Try the cycle by hand:

```
aws sqs send-message --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --message-body '{"order_id": 1042, "action": "send-receipt"}'
aws sqs receive-message --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --wait-time-seconds 10 --max-number-of-messages 1
aws sqs delete-message --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --receipt-handle "$RECEIPT_HANDLE"
aws sqs get-queue-attributes --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
```

For a FIFO queue the send needs `--message-group-id order-1042` and, without content-based deduplication, `--message-deduplication-id <payment id>`.

## Limits to know

| Item | Value |
|---|---|
| message size | 1 byte to 1 MiB; for bigger payloads store the data in S3 and send a pointer (the Extended Client libraries for Java and Python do this, up to 2 GB) |
| message attributes | up to 100 per message |
| retention | 4 days by default, 60 seconds to 14 days |
| visibility timeout | 30 seconds by default, 0 seconds to 12 hours |
| delay | 0 by default, up to 15 minutes |
| long polling wait | up to 20 seconds |
| batch | up to 10 messages per call |
| messages waiting | unlimited |
| messages in flight (received, not deleted) | about 120,000 per queue |
| queue name | up to 80 characters: letters, digits, `-` and `_` (plus `.fifo`) |

## Security basics

A new queue is open only to its owner. Other accounts, and AWS services such as SNS or EventBridge, get access through the **queue access policy**, a resource policy of the kind explained in [Policy anatomy]({{ site.baseurl }}{% link _aws/03-02-policy-anatomy.md %}). Encryption at rest is on by default with keys that SQS manages (**SSE-SQS**, no extra fee); you can choose a KMS key instead. With encryption on, anonymous requests are rejected, which is what you want. Create queues through the HTTPS endpoint, and use a VPC interface endpoint when workers run in private subnets without a NAT gateway ([Interface endpoints]({{ site.baseurl }}{% link _aws/07-04-interface-endpoints.md %}) explains how).

> **Key idea:** SQS is a managed queue where receiving only hides a message and deleting removes it; take a standard queue unless the order of events for one entity matters, then use FIFO with one message group per entity.

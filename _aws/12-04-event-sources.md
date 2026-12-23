---
title: "Event sources"
order: 4
level: serverless
summary: "Event source mappings: how Lambda polls an SQS queue, batches and partial failures, the visibility timeout rule, scaling and maximum concurrency, plus how streams differ and how S3 events trigger a function."
topics: ["event source mapping", "SQS trigger", "batch item failures", "maximum concurrency"]
takeaways:
  - "An event source mapping is a Lambda resource: pollers read the queue or stream and invoke your function with a batch."
  - "Set the queue's visibility timeout to at least 6 times the function timeout, and never below it."
  - "Return `batchItemFailures` (with `ReportBatchItemFailures` enabled) so one bad message does not replay the whole batch."
  - "Cap a queue worker with the mapping's maximum concurrency (2 to 1,000), not with a tiny reserved concurrency."
  - "A failing stream batch blocks its shard and is retried until it works or expires; a queue message just reappears."
---

## Triggers and mappings

Lambda has two ways to get events from other services, and the difference matters when you debug.

| | **Trigger** (push) | **Event source mapping** (pull) |
|---|---|---|
| who stores the configuration | the source service (a bucket notification, a rule target) | Lambda itself, as an `EventSourceMapping` resource |
| who calls the function | the service, mostly asynchronously | Lambda pollers, synchronously, with a batch |
| examples | S3, SNS, EventBridge, API Gateway | SQS, Kinesis, DynamoDB streams, Kafka, Amazon MQ |
| built for | single events, real time | high-volume queues and streams, batched |

You create, change and delete mappings through the Lambda API (`create-event-source-mapping`, `update-event-source-mapping`, `list-event-source-mappings`). Mappings are **at least once**: a record can be delivered again, so handlers must be idempotent (the Invocation lesson).

This lesson covers the Lambda side of an SQS queue. The queue itself, with visibility timeouts, long polling, FIFO and dead-letter queues, is in the Queues & messaging section.

## An SQS worker

The shop puts one message per paid order on a queue, `order-jobs`, and a function works through them.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 204" role="img" aria-label="An SQS event source mapping. A Lambda poller long-polls the order-jobs queue and invokes the worker function with a batch. If the whole batch succeeds, the messages are deleted; on an error the messages become visible again after the visibility timeout. Messages received more often than the queue's maxReceiveCount move to the dead-letter queue.">
    <defs><marker id="a1204-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="190" height="56" rx="8" /><text x="95" y="28">order-jobs queue</text></g>
    <g class="node node--call"><rect x="260" y="0" width="150" height="56" rx="8" /><text x="335" y="28">poller</text></g>
    <g class="node node--proc"><rect x="480" y="0" width="190" height="56" rx="8" /><text x="575" y="28">shop-order-worker</text></g>
    <g class="node node--muted"><rect x="0" y="146" width="190" height="56" rx="8" /><text x="95" y="174">dead-letter queue</text></g>
    <path class="edge" d="M260 28H190" marker-end="url(#a1204-arrow)" />
    <path class="edge" d="M410 28H480" marker-end="url(#a1204-arrow)" />
    <path class="edge" d="M575 56V100H150V56" marker-end="url(#a1204-arrow)" />
    <path class="edge" d="M40 56V146" marker-end="url(#a1204-arrow)" />
    <text class="edge-label" x="225" y="20">polls</text>
    <text class="edge-label" x="445" y="20">batch</text>
    <text class="edge-label" x="362" y="92">ok: deleted. error: visible again later</text>
    <text class="edge-label" x="52" y="130" style="text-anchor:start">too many receives</text>
  </svg>
  <figcaption>Lambda deletes a batch only after the function returns without an error</figcaption>
</figure>

```
aws lambda create-event-source-mapping --function-name shop-order-worker:live --event-source-arn arn:aws:sqs:eu-central-1:123456789012:order-jobs --batch-size 10 --maximum-batching-window-in-seconds 5 --function-response-types ReportBatchItemFailures --scaling-config MaximumConcurrency=10
aws lambda list-event-source-mappings --function-name shop-order-worker --query 'EventSourceMappings[].[UUID,State,EventSourceArn]'
```

Point the mapping at an **alias** (`:live`) so a new version does not change the mapping; the Releases lesson covers aliases. The mapping goes through `Creating` and `Enabling` to `Enabled`; `update-event-source-mapping --no-enabled` pauses it without deleting the queue.

The function's execution role needs to read and delete from the queue. The managed policy `AWSLambdaSQSQueueExecutionRole` includes these, or write them yourself:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "sqs:ReceiveMessage",
        "sqs:DeleteMessage",
        "sqs:GetQueueAttributes"
      ],
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:order-jobs"
    }
  ]
}
```

If the queue is encrypted with a customer managed KMS key, the role also needs `kms:Decrypt` on that key. The queue and the function must be in the same Region, though they may be in different accounts.

## Batching

| Setting | Default | Range | Effect |
|---|---|---|---|
| `BatchSize` | 10 | 1 to 10 for FIFO, 1 to 10,000 for standard | maximum messages per invocation; above 10 you must also set a batching window of at least 1 second |
| `MaximumBatchingWindowInSeconds` | 0 | 0 to 300 | how long Lambda collects messages before invoking; 0 means invoke as soon as messages exist |
| payload size | fixed | 6 MB | a batch is sent when this size is reached, whatever the other settings say |
| `FilterCriteria` | none | up to 5 filters | only matching messages reach the function; **messages that do not match are deleted from the queue** |

A window saves money on busy queues (fewer, larger invocations) and adds delay on quiet ones. A FIFO queue needs provisioned mode for a window, and each batch holds at most 10 messages per message group.

## When a batch fails

Two numbers have to agree with each other: the function timeout and the queue's **visibility timeout**. While your function holds a batch, Lambda hides it from other readers for the visibility timeout; if the function fails or runs too long, the messages reappear.

- Set the visibility timeout to **at least six times the function timeout**; the extra time covers retries when the function is throttled.
- Lambda refuses to create or update a mapping when the function timeout is **longer** than the visibility timeout, but it does not re-check when you later raise the function timeout. Raise the queue's value first, then the function's. Otherwise a message becomes visible while it is still being worked on, and runs twice.

By default one failed message fails the **whole batch**: all ten go back, including the nine that worked. **Partial batch responses** fix that. Enable `ReportBatchItemFailures` on the mapping (done above), and return the IDs of the messages that failed. Everything not listed is deleted.

```python
import json
import logging

log = logging.getLogger()
log.setLevel("INFO")


def process(order):
    if "orderId" not in order:
        raise ValueError("missing orderId")


def lambda_handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))
        except Exception:
            log.exception("message %s failed", record["messageId"])
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}
```

An empty `batchItemFailures` list means the whole batch succeeded. If the function raises instead of returning, the whole batch counts as failed. On a FIFO queue, stop at the first failure and return that message and every one after it, or the order is lost.

A message that keeps failing would loop forever, so give the **queue** a dead-letter queue with a `maxReceiveCount` (the Queues & messaging section). This is separate from the async destinations of the previous lesson, which do not apply to a mapping on a queue. Alarm on the dead-letter queue's depth, and on `ApproximateAgeOfOldestMessage` of the main queue.

## Scaling

By default Lambda starts with five concurrent batches and adds up to 300 more invocations per minute while messages wait, up to **1,250** concurrent invocations for one queue. When the queue is quiet it scales back down. That is fast, and it is how a backlog can hammer a database or a rate-limited API.

| Control | What it does | Notes |
|---|---|---|
| **maximum concurrency** on the mapping | caps parallel invocations from this queue, 2 to 1,000 | free; set per mapping, so two queues on one function can have different caps |
| **reserved concurrency** on the function | caps and reserves capacity for the function (the Concurrency lesson) | keep it at or above the sum of the mappings' maximums, or messages are throttled |
| **provisioned mode** | keeps a configured range of dedicated pollers (`--provisioned-poller-config`), scales faster and higher | extra cost; cannot be combined with maximum concurrency |

```
aws lambda update-event-source-mapping --uuid a1b2c3d4-5678-90ab-cdef-111111111111 --scaling-config MaximumConcurrency=5
```

For a FIFO queue the parallelism is also capped by the number of message groups: six groups never run on more than six invocations at once. Watch `ApproximateNumberOfMessagesVisible` on the queue, the function's `Errors` and `Throttles`, and the opt-in mapping metrics such as `FailedInvokeEventCount` (`--metrics-config Metrics=EventCount`).

## Streams are different

Kinesis and DynamoDB streams keep ordered records in shards. A mapping reads each shard in order, so a failing batch cannot be skipped: Lambda retries it, and the shard is **blocked** behind it until it succeeds or the records expire. The watch metric is `IteratorAge`, the age of the newest record in the batch it just handled: if it climbs, the shard is stuck or the function is too slow.

| Setting for streams | Default | Use it to |
|---|---|---|
| `MaximumRetryAttempts` | -1 (retry until the record expires) | stop retrying a poison record |
| `MaximumRecordAgeInSeconds` | -1 (never discard) | skip records that are too old to matter |
| `BisectBatchOnFunctionError` | false | split a failing batch in two to isolate the bad record |
| `DestinationConfig` (on failure) | none | send the metadata of discarded batches to an SQS queue or SNS topic |
| `ParallelizationFactor` | 1 (up to 10) | run several batches per shard at once, still in order per partition key |

Partial batch responses work for streams too: return the sequence number of the first failed record.

## S3 and the other triggers

S3 does not use a mapping. The **bucket** holds the notification configuration and invokes the function asynchronously, so the function needs the resource policy from the Functions lesson, and failures follow the async rules (retries, destinations). Use a prefix or suffix filter so that the function's own output does not trigger it again, and do not write results into the bucket that triggers the function. The notification settings are in the S3 section; the thumbnail function above is the typical consumer.

EC2 instance state changes, scheduled work and API calls recorded by CloudTrail arrive the same way, through EventBridge rules (the EventBridge lesson).

> **Key idea:** for a queue, make the visibility timeout six times the function timeout, report failures per message, and cap parallelism on the mapping; for a stream, remember that one bad record holds up its shard.

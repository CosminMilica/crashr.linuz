---
title: "Dead letters"
order: 3
level: messaging
summary: "At-least-once delivery and idempotent consumers, poison messages, dead-letter queues with a redrive policy, DLQ retention, the alarm, redriving messages back, and purging a queue."
topics: ["dead-letter queue", "redrive", "idempotency", "maxReceiveCount"]
takeaways:
  - "Standard queues deliver at least once, so every handler must be idempotent: a repeat of the same message changes nothing."
  - "A redrive policy moves a message to the dead-letter queue after `maxReceiveCount` receives; the DLQ must be the same type, account and Region."
  - "Give the DLQ a longer retention than the source queue: in a standard queue the clock keeps running from the original send."
  - "Alarm on `ApproximateNumberOfMessagesVisible` of the DLQ; `NumberOfMessagesSent` does not count messages moved by a redrive policy."
  - "`start-message-move-task` redrives a DLQ back to its source; it cannot filter or edit messages and the messages get a new id and a fresh retention."
---

## Two things will go wrong

A queue consumer meets two kinds of trouble, and a good design handles both.

1. **Duplicates.** Standard queues store copies on several servers. Rarely, a server that holds a copy is unreachable when you delete, and the copy comes back later. A message can also be delivered twice because your own worker was too slow. Delivery is **at least once**.
2. **Poison messages.** A message that can never succeed, for example an order whose customer was deleted, or a body that is not valid JSON. The worker fails, the message returns after the visibility timeout, the worker fails again, and so on forever, using capacity every time.

## Idempotent consumers

The answer to duplicates is not a smarter queue, it is a handler whose second run changes nothing. An operation is **idempotent** when doing it twice has the same result as doing it once.

| Technique | Example in the shop |
|---|---|
| natural key in the database | `UNIQUE (order_id, job_type)` on the jobs table, and the handler inserts first |
| conditional update | `UPDATE orders SET status = 'shipped' WHERE id = 1042 AND status = 'packed'` does nothing on a repeat |
| idempotency key to a downstream API | pass the order id as the key when you call the payment or warehouse API |
| processed-messages table | store the business key (not the SQS message id, which changes if a producer retries) before the side effect |

```
INSERT INTO processed_jobs (order_id, job_type) VALUES (1042, 'send-receipt') ON CONFLICT DO NOTHING;
```

If the insert reports zero rows, the job was done before: delete the message and move on. Keep the side effect and the record of it in the same database transaction when you can. A FIFO queue stops the queue itself from adding duplicates within five minutes, but your worker can still crash after the work and before the delete, so FIFO does not make the handler optional.

## Dead-letter queues

A **dead-letter queue** (DLQ) is an ordinary queue that receives the messages another queue gave up on. You set the rule on the **source queue** with a **redrive policy**:

| Field | Meaning |
|---|---|
| `deadLetterTargetArn` | the ARN of the DLQ |
| `maxReceiveCount` | how many times a message may be received without being deleted before it moves |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 204" role="img" aria-label="A source queue order-jobs hands messages to a worker. When the worker fails, the message returns to the queue after the visibility timeout. After more receives than maxReceiveCount, SQS moves the message to the dead-letter queue, which raises an alarm. After the fix, a redrive task moves messages from the dead-letter queue back to the source queue.">
    <defs><marker id="a1703-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="170" height="56" rx="8" /><text x="85" y="28">order-jobs</text></g>
    <g class="node node--proc"><rect x="300" y="0" width="170" height="56" rx="8" /><text x="385" y="28">worker</text></g>
    <g class="node node--call"><rect x="330" y="146" width="190" height="56" rx="8" /><text x="425" y="174">order-jobs-dlq</text></g>
    <g class="node node--muted"><rect x="584" y="146" width="160" height="56" rx="8" /><text x="664" y="174">alarm</text></g>
    <path class="edge" d="M170 28H300" marker-end="url(#a1703-arrow)" />
    <path class="edge" d="M385 56V100H130V56" marker-end="url(#a1703-arrow)" />
    <path class="edge" d="M40 56V174H330" marker-end="url(#a1703-arrow)" />
    <path class="edge" d="M450 146V122H85V56" marker-end="url(#a1703-arrow)" />
    <path class="edge" d="M520 174H584" marker-end="url(#a1703-arrow)" />
    <text class="edge-label" x="235" y="20">receive</text>
    <text class="edge-label" x="257" y="92">failed: visible again</text>
    <text class="edge-label" x="205" y="164">over maxReceiveCount</text>
    <text class="edge-label" x="265" y="140" style="text-anchor:start">redrive</text>
  </svg>
  <figcaption>Failures cycle through the queue until the receive count passes the limit; then the message waits in the DLQ for a person</figcaption>
</figure>

Set it up in three steps: create the DLQ, allow the source, attach the policy.

```
aws sqs create-queue --queue-name order-jobs-dlq --attributes MessageRetentionPeriod=1209600
aws sqs get-queue-attributes --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs-dlq --attribute-names QueueArn
aws sqs set-queue-attributes --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --attributes file://order-jobs-redrive.json
```

where `order-jobs-redrive.json` holds the policy as a JSON string inside a JSON document:

```json
{
  "RedrivePolicy": "{\"deadLetterTargetArn\":\"arn:aws:sqs:eu-central-1:123456789012:order-jobs-dlq\",\"maxReceiveCount\":\"5\"}"
}
```

Rules that surprise people:

- The DLQ and the source must be in the **same account and Region**, and a FIFO source needs a FIFO DLQ (standard with standard).
- The DLQ also has a **redrive allow policy**: by default any queue may use it, and you can restrict it to named source queues (`byQueue`, up to 10 ARNs) or to none (`denyAll`).
- `maxReceiveCount` counts receives, not failures. A value of 1 sends a message to the DLQ after one bad try, even a harmless timeout. Take 3 to 10 so that a transient error gets its retries.
- **Retention.** In a standard queue, a message expires by its **original send time**, and moving it does not restart that clock. A message that spent 3 days in the source queue and has 4 days of DLQ retention lives only 1 more day. Give the DLQ the maximum of 14 days, and always more than the source queue. A FIFO queue resets the timestamp on the move.
- Do not put a DLQ behind a FIFO queue if the order of messages must stay intact: the failed message jumps out of its sequence.
- Not every consumer is a poller. Amazon SNS and EventBridge have their own dead-letter settings (the Topics lesson and the EventBridge lesson cover them), and they use the same kind of queue.

## Alarm on the DLQ

A message in a DLQ is a bug or an outage that nobody has seen yet. Alarm on any message waiting there:

```
aws cloudwatch put-metric-alarm --alarm-name order-jobs-dlq-not-empty --namespace AWS/SQS --metric-name ApproximateNumberOfMessagesVisible --dimensions Name=QueueName,Value=order-jobs-dlq --statistic Maximum --period 60 --evaluation-periods 1 --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

Use the visible-messages metric. The `NumberOfMessagesSent` metric of the DLQ does not count messages that SQS moved there through a redrive policy, so an alarm on it stays silent. CloudWatch alarms in general are in the CloudWatch section.

## Look, fix, redrive

1. **Read a few messages** from the DLQ with a receive (set a short visibility timeout, and do not delete). The body usually shows the cause. Logs from the worker show the exception.
2. **Fix the bug** and deploy, or decide that the message is garbage.
3. **Redrive.** A redrive task moves messages from the DLQ back to their source queue (or to another queue of the same type), oldest first, asynchronously:

```
aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-central-1:123456789012:order-jobs-dlq --max-number-of-messages-per-second 50
aws sqs list-message-move-tasks --source-arn arn:aws:sqs:eu-central-1:123456789012:order-jobs-dlq
aws sqs cancel-message-move-task --task-handle "$TASK_HANDLE"
```

Start with a low rate and watch the source queue and the consumers; the highest rate you can ask for is 500 messages per second. Facts about a redrive task:

- It cannot filter or edit messages. If only some are good, receive and resend those yourself.
- Moved messages get a **new message id and a new retention period**. They look like new messages, so a handler that keyed on the SQS id will not recognise them: another reason to key on the business id.
- A task runs for at most 36 hours, and an account can have 100 active tasks. Cancelling keeps what has already moved.
- The caller needs `sqs:StartMessageMoveTask`, `sqs:ReceiveMessage`, `sqs:DeleteMessage` and `sqs:GetQueueAttributes` on the DLQ, and `sqs:SendMessage` on the target. With KMS-encrypted queues it also needs `kms:Decrypt` and `kms:GenerateDataKey`. If you lock a queue to a VPC with `aws:SourceVpc`, add an exception for calls made by SQS on your behalf (`aws:CalledViaLast` set to `sqs.amazonaws.com`), or the redrive is denied.

## Purging

To throw everything away, including messages in flight, use `aws sqs purge-queue --queue-url ...`. It takes up to 60 seconds to finish, it cannot be undone, and messages sent during that minute may be deleted too. It is for test queues and for the day a producer sent garbage, not for routine use.

> **Key idea:** Assume every message can arrive twice and make the handler idempotent; send what keeps failing to a DLQ with a longer retention, alarm when it is not empty, and redrive it once the cause is fixed.

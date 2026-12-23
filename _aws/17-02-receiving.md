---
title: "Receiving"
order: 2
level: messaging
summary: "How workers read an SQS queue: visibility timeout and heartbeats, long polling, delay and timers, batching, the in-flight limit, a boto3 consumer loop and how to scale workers on backlog."
topics: ["visibility timeout", "long polling", "batching", "boto3"]
takeaways:
  - "The visibility timeout (30 seconds by default, 12 hours at most) must exceed the time a worker needs, or the message is handled twice."
  - "Extend the timeout with `ChangeMessageVisibility` while working; the 12 hour cap counts from the first receive and is not reset."
  - "Use long polling (`WaitTimeSeconds` up to 20) to cut empty receives and cost; short polling can miss messages on a small queue."
  - "A batch call can succeed while single entries fail, so always read the `Failed` list and retry only those."
  - "Delay queues and timers hide a message at send time, up to 15 minutes; visibility hides it after a receive."
---

## Visibility timeout

SQS has no way to know whether a worker is still busy or has died. It solves that with a clock. When a worker receives a message, the message stays in the queue but is **invisible** to every other receive for the **visibility timeout**. If the worker deletes the message in time, it is gone. If not, the clock runs out and the message becomes visible again for the next receive.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="One message after a receive. It becomes invisible for the visibility timeout. If the worker deletes it in time, it is gone. If the worker crashes, the timeout runs out and the message becomes visible again, ready for the next receive by any worker.">
    <defs><marker id="a1702-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="70" width="130" height="56" rx="8" /><text x="65" y="98">receive</text></g>
    <g class="node node--muted"><rect x="190" y="70" width="170" height="56" rx="8" /><text x="275" y="98">invisible</text></g>
    <g class="node node--ok"><rect x="494" y="0" width="250" height="44" rx="8" /><text x="619" y="22">deleted: gone</text></g>
    <g class="node node--proc"><rect x="494" y="152" width="250" height="44" rx="8" /><text x="619" y="174">visible again</text></g>
    <path class="edge" d="M130 98H190" marker-end="url(#a1702-arrow)" />
    <path class="edge" d="M360 98H400V22H494" marker-end="url(#a1702-arrow)" />
    <path class="edge" d="M360 98H400V174H494" marker-end="url(#a1702-arrow)" />
    <text class="edge-label" x="406" y="14" style="text-anchor:start">in time</text>
    <text class="edge-label" x="406" y="166" style="text-anchor:start">timeout</text>
  </svg>
  <figcaption>The timeout starts at the receive; a crashed worker needs no cleanup, the message simply returns</figcaption>
</figure>

| Setting | Value | Rule |
|---|---|---|
| queue default (`VisibilityTimeout`) | 30 seconds, range 0 seconds to 12 hours | set it to the longest normal processing time, plus a margin |
| per receive (`--visibility-timeout`) | overrides the queue default for those messages | use it when one worker type is slower than the rest |
| per message (`ChangeMessageVisibility`) | any time while the message is in flight | extend it as a heartbeat, or set it to 0 to give the message back now |

Both extremes hurt. Too short and a second worker receives the message while the first is still busy, so the work is done twice. Too long and, after a crash, the message waits that long before anybody retries it. If you do not know the duration, start near 2 minutes and run a **heartbeat**: every minute, extend the timeout by another 2 minutes while the job is alive.

> **Note:** The 12 hour ceiling counts from the first receive, and extending the timeout does not reset it. A job that can run longer than that does not belong on a queue consumer: split it into steps or hand it to a workflow service. For a Lambda consumer the timeout must be at least six times the function timeout, as the [Event sources]({{ site.baseurl }}{% link _aws/12-04-event-sources.md %}) lesson explains.

In a FIFO queue the timeout also protects order: while a message of one group is in flight, the queue does not release the next message of that group.

## Short and long polling

`ReceiveMessage` can return at once or wait.

| | **Short polling** | **Long polling** |
|---|---|---|
| how | `WaitTimeSeconds` is 0 (the default) | `WaitTimeSeconds` from 1 to 20 |
| behavior | asks a sample of the queue's servers and answers immediately, even with nothing | asks all servers and answers when a message arrives, or after the wait |
| side effects | can return nothing although messages exist; on a queue with fewer than 1,000 messages a repeat call finds them | few empty answers; messages arrive as soon as they are there |
| billing | per request | per request, so fewer empty requests cost less |

Use long polling nearly always. Set it once on the queue with `ReceiveMessageWaitTimeSeconds=20` (the create command in the previous lesson did) and every receive that does not choose a wait inherits it. Use short polling only when a caller needs an immediate answer from a call that cannot block.

An empty answer from a standard queue therefore does not prove the queue is empty. To check, poll with long polling several times, and read the counters:

| Attribute | Meaning |
|---|---|
| `ApproximateNumberOfMessages` (visible) | waiting to be received |
| `ApproximateNumberOfMessagesNotVisible` | in flight |
| `ApproximateNumberOfMessagesDelayed` | hidden by a delay, not yet available |

All three are approximate. They are also the CloudWatch metrics (`ApproximateNumberOfMessagesVisible` and so on, in the `AWS/SQS` namespace) that alarms and scaling use.

## Delay queues and message timers

Sometimes a message must not be seen yet: retry a webhook in five minutes, send the "how was your order" email later. Two settings hide a message **from the moment it is sent**:

| Feature | Scope | Range |
|---|---|---|
| **delay queue** (`DelaySeconds` on the queue) | every message in the queue | 0 seconds (default) to 15 minutes |
| **message timer** (`DelaySeconds` on `SendMessage`) | one message | 0 seconds to 15 minutes, overrides the queue value (standard queues only) |

Do not confuse the two hiding mechanisms. A delay hides a message when it is **sent**; the visibility timeout hides it after it is **received**. For anything later than 15 minutes, use EventBridge Scheduler (see [Scheduler]({{ site.baseurl }}{% link _aws/12-08-scheduler.md %})), which can target a queue.

## In flight, batches and throughput

A queue can have about 120,000 messages in flight (received, not deleted). Past that, a short-polling receive fails with `OverLimit`, and a long-polling receive simply returns nothing new. The usual cause is a consumer that receives but never deletes: after the timeout the same messages come back, and the in-flight pool never drains. Delete after every success and alarm on `ApproximateNumberOfMessagesNotVisible`.

One call has a latency (say 20 ms), and one thread on one connection can only do 50 calls per second. SQS has no limit that you hit first; you scale by:

- more **threads or processes** per consumer and more consumers: throughput grows almost linearly;
- **batching**: up to 10 messages per receive, send, delete and visibility call. Receive 10 at a time and delete with `DeleteMessageBatch`. Batching also divides the cost, because SQS bills per request.

A batch call can return HTTP 200 while single entries failed. The response has a `Successful` list and a `Failed` list; you must look at `Failed` and retry just those entries.

## A worker loop

This consumer long-polls, processes each message and deletes only the successes, so a failed message returns after the timeout. Save it as `worker.py`.

```
import json
import logging
import os

import boto3

QUEUE_URL = os.environ["ORDER_JOBS_QUEUE_URL"]
log = logging.getLogger("worker")
sqs = boto3.client("sqs", region_name="eu-central-1")


def process(order):
    ...


def main():
    while True:
        resp = sqs.receive_message(
            QueueUrl=QUEUE_URL,
            MaxNumberOfMessages=10,
            WaitTimeSeconds=20,
            VisibilityTimeout=120,
        )
        done = []
        for msg in resp.get("Messages", []):
            try:
                process(json.loads(msg["Body"]))
            except Exception:
                log.exception("message %s failed", msg["MessageId"])
                continue
            done.append({"Id": msg["MessageId"], "ReceiptHandle": msg["ReceiptHandle"]})
        if done:
            result = sqs.delete_message_batch(QueueUrl=QUEUE_URL, Entries=done)
            for failure in result.get("Failed", []):
                log.error("delete failed: %s", failure)


if __name__ == "__main__":
    main()
```

The loop never ends, so run it under a supervisor (a container, a systemd unit, an ECS service). It leaves a failed message alone: after 120 seconds it is received again, and the next lesson (Dead letters) shows how to stop it from being retried forever. Stop the process on `SIGTERM` between batches, not in the middle of one, so a deploy does not abandon half a batch.

## Scaling workers on backlog

The signal for how many workers you need is the backlog, not the CPU of the workers. The [Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}) lesson builds a target tracking policy on **backlog per instance** (visible messages divided by instances in service) for an Auto Scaling group; the same ratio works for any worker fleet that you scale from CloudWatch. A Lambda consumer needs none of this: the event source mapping scales its pollers itself and has a maximum concurrency setting.

> **Key idea:** Receive with long polling and batches of 10, keep the visibility timeout above the real processing time (extend it as a heartbeat), delete only what succeeded, and scale workers on backlog per worker.

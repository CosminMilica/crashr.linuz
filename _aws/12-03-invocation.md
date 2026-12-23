---
title: "Invocation"
order: 3
level: serverless
summary: "Synchronous, asynchronous and poll-based invocation: who waits, who retries, how async failures are captured with destinations and dead-letter queues, and how to stop loops and duplicates."
topics: ["sync vs async", "retries", "destinations", "idempotency"]
takeaways:
  - "Synchronous callers wait and handle errors; async callers get `202` at once and Lambda retries for them."
  - "A failed async event is retried twice by default (after 1 and 2 minutes), then dropped unless a destination or DLQ catches it."
  - "A synchronous invoke returns status `200` even when your code fails; the error is in the `FunctionError` field."
  - "Prefer an on-failure destination to a DLQ: it carries the error and the request details, not just the event."
  - "Delivery is at least once, so write idempotent handlers; reserved concurrency `0` is the emergency off switch."
---

## Three ways in

Every event reaches a function in one of three ways, and the way decides who waits, who retries and where errors go.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 286" role="img" aria-label="Three invocation models. Synchronous: the caller sends the event to the function and waits for the result or error. Asynchronous: the source hands the event to a Lambda event queue and gets an immediate 202; Lambda delivers it to the function, retries twice, and sends events that still fail to a destination or dead-letter queue. Poll-based: a Lambda poller reads batches from a queue or stream and invokes the function.">
    <defs><marker id="a1203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="12" style="text-anchor:start">synchronous</text>
    <g class="node node--muted"><rect x="0" y="24" width="130" height="50" rx="8" /><text x="65" y="49">caller</text></g>
    <g class="node node--proc"><rect x="300" y="24" width="150" height="50" rx="8" /><text x="375" y="49">function</text></g>
    <g class="node node--muted"><rect x="560" y="24" width="184" height="50" rx="8" /><text x="652" y="49">result or error</text></g>
    <path class="edge" d="M130 49H300" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M450 49H560" marker-end="url(#a1203-arrow)" />
    <text class="edge-label" x="215" y="41">event, caller waits</text>
    <text class="edge-label" x="505" y="41">reply</text>
    <text class="edge-label" x="0" y="112" style="text-anchor:start">asynchronous</text>
    <g class="node node--muted"><rect x="0" y="124" width="120" height="50" rx="8" /><text x="60" y="149">source</text></g>
    <g class="node node--call"><rect x="190" y="124" width="140" height="50" rx="8" /><text x="260" y="149">event queue</text></g>
    <g class="node node--proc"><rect x="400" y="124" width="130" height="50" rx="8" /><text x="465" y="149">function</text></g>
    <g class="node node--ok"><rect x="580" y="124" width="164" height="50" rx="8" /><text x="662" y="149">destination</text></g>
    <path class="edge" d="M120 149H190" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M330 149H400" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M530 149H580" marker-end="url(#a1203-arrow)" />
    <text class="edge-label" x="155" y="141">202</text>
    <text class="edge-label" x="365" y="141">+2</text>
    <text class="edge-label" x="555" y="141">fail</text>
    <text class="edge-label" x="0" y="212" style="text-anchor:start">poll-based</text>
    <g class="node node--muted"><rect x="0" y="224" width="190" height="50" rx="8" /><text x="95" y="249">queue or stream</text></g>
    <g class="node node--call"><rect x="260" y="224" width="140" height="50" rx="8" /><text x="330" y="249">poller</text></g>
    <g class="node node--proc"><rect x="470" y="224" width="130" height="50" rx="8" /><text x="535" y="249">function</text></g>
    <path class="edge" d="M260 249H190" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M400 249H470" marker-end="url(#a1203-arrow)" />
    <text class="edge-label" x="225" y="241">polls</text>
    <text class="edge-label" x="435" y="241">batch</text>
  </svg>
  <figcaption>Poll-based invocation is its own lesson (Event sources); here we cover the first two</figcaption>
</figure>

| Model | Who invokes | Who waits | Who retries | Typical callers |
|---|---|---|---|---|
| **synchronous** (`RequestResponse`) | the caller pushes the event | the caller, for the result | the caller, if it chooses to | API Gateway, an ALB, function URLs, your SDK code, Step Functions |
| **asynchronous** (`Event`) | the caller pushes, Lambda queues | nobody | Lambda, by configuration | S3, SNS, EventBridge, Scheduler, CloudFormation, CloudWatch Logs subscriptions |
| **poll-based** | a Lambda poller pulls | nobody | the source's own rules | SQS, Kinesis, DynamoDB streams, Kafka, Amazon MQ |

## Synchronous

```
aws lambda invoke --function-name shop-order-worker --cli-binary-format raw-in-base64-out --payload '{"orderId": "o-1001"}' out.json
aws lambda invoke --function-name shop-order-worker --cli-binary-format raw-in-base64-out --payload '{"orderId": "o-1001"}' --log-type Tail --query LogResult --output text out.json | base64 -d
```

The call returns when the handler returns, and the reply body is written to `out.json`. Three things to know:

- **`StatusCode` 200 does not mean your code worked.** It means Lambda ran the function. If the handler raised an error, the response also carries `FunctionError` (`Unhandled` for an exception, a timeout or a crash) and the body holds the error message and stack trace. A script that only checks the status code treats every failure as success.
- **Errors on Lambda's side are real HTTP errors**: `429` when there is no concurrency left (a throttle), `5xx` for service trouble, `4xx` for a bad request or a missing permission.
- **The caller may give up before the function does.** The function keeps running, and you keep paying, after the caller has stopped waiting.

| Caller | How long it waits |
|---|---|
| API Gateway REST API | 29 seconds by default |
| API Gateway HTTP API | 30 seconds at most |
| Cognito user pool trigger | 5 seconds |
| Step Functions, function URL | until the function returns |
| your SDK or CLI | set the read timeout above the function timeout, and enable TCP keep-alive; with the CLI, `--cli-read-timeout 0` waits without limit |

The request and the response are each limited to 6 MB. Lambda does **no retry** for a synchronous call: whatever called it decides. API Gateway passes the error to the client; an SDK client retries throttles and `5xx` on its own ([errors and retries]({{ site.baseurl }}{% link _aws/02-07-errors-and-retries.md %})).

## Asynchronous

With `--invocation-type Event` (or when S3, EventBridge and similar services call), Lambda puts the event in an internal queue, returns `202` and is done with the caller. A separate process delivers the event to your function.

```
aws lambda invoke --function-name shop-thumbnailer --invocation-type Event --cli-binary-format raw-in-base64-out --payload '{"Records": []}' out.json
```

The payload limit here is 1 MB. What happens when delivery fails depends on the kind of failure:

| Failure | What Lambda does | Defaults |
|---|---|---|
| your function raises an error, times out or crashes | runs it again | 2 retries: after 1 minute, then after 2 more minutes |
| throttled (`429`) or a Lambda `5xx` | puts the event back in the queue, retries with exponential backoff | up to 6 hours, with waits between 1 second and 5 minutes |
| the event is older than the maximum age, or all retries are used | **drops it**, unless something captures it | nothing captures it by default |

You tune the first two per function, per version or per alias:

```
aws lambda put-function-event-invoke-config --function-name shop-thumbnailer --maximum-retry-attempts 1 --maximum-event-age-in-seconds 3600
```

`MaximumRetryAttempts` is 0 to 2 and `MaximumEventAgeInSeconds` is 60 seconds to 6 hours. For a job that is not idempotent, set the retries to 0. `put-function-event-invoke-config` replaces the whole configuration, while `update-function-event-invoke-config` changes only the options you pass.

### Catching what fails

Two mechanisms keep a record of an event Lambda gave up on.

| | **On-failure destination** | **Dead-letter queue (DLQ)** |
|---|---|---|
| carries | a JSON record: the request, the response or error, the attempts | only the original event |
| targets | SQS standard queue, SNS standard topic, S3 bucket (failures only), another Lambda function, EventBridge bus | SQS standard queue, SNS standard topic |
| level | function, version or alias | function only |
| also on success | yes, an **on-success** destination | no |

Use a destination in new work; the DLQ is the older mechanism. FIFO queues and FIFO topics are not supported by either. The function's **execution role** needs the matching permission on the target (`sqs:SendMessage`, `sns:Publish`, `s3:PutObject`, `lambda:InvokeFunction` or `events:PutEvents`), and `put-function-event-invoke-config` fails if it is missing.

```
aws lambda update-function-event-invoke-config --function-name shop-thumbnailer --destination-config '{"OnFailure": {"Destination": "arn:aws:sqs:eu-central-1:123456789012:thumbnail-failures"}}'
```

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:thumbnail-failures"
    }
  ]
}
```

> **Note:** If you point an S3 destination at a bucket and later delete the bucket without removing the destination, someone who creates a bucket with the same name in their own account receives your failure records. Remove the destination first, and limit `s3:PutObject` in the role to buckets you own.

Watch the queue with CloudWatch: `AsyncEventsReceived` (events accepted), `AsyncEventAge` (how long they wait, which grows during retries and throttling), `AsyncEventsDropped`, and `DestinationDeliveryFailures` or `DeadLetterErrors` when the capture itself fails. Alarm on dropped events being above zero, and on the age of the oldest event.

## Duplicates, loops and the off switch

- **At least once.** Even without an error, the same event can arrive twice, and a failed attempt may have done part of the work. Make handlers **idempotent**: use the event's own ID as a key, write with a conditional put, and check before sending an email or charging a card. Lambda cannot do that for you.
- **Loops.** A function that writes to the thing that triggers it can run forever: an S3 trigger on a bucket whose function writes into the same bucket, or a function that sends to the queue it reads from. Use a different bucket or a prefix filter on the trigger. Lambda also watches request chains: after about 16 invocations in one chain it stops the next one and counts it in `RecursiveInvocationsDropped`. That is a safety net, not a design.
- **The off switch.** Setting reserved concurrency to `0` throttles every invocation. For an async function, new events then go straight to the DLQ or destination without retries, so you can fix the code and replay them later.

```
aws lambda put-function-concurrency --function-name shop-thumbnailer --reserved-concurrent-executions 0
```

> **Key idea:** know which model brings the event: synchronous callers own the retry, asynchronous events are retried twice and then lost unless a destination catches them, and every handler must tolerate duplicates.

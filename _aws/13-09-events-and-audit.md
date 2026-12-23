---
title: "Events & audit"
order: 9
level: s3
summary: "Reacting to S3 events with SQS, SNS, Lambda or EventBridge, and watching a bucket afterwards: CloudTrail data events, server access logs, CloudWatch metrics, Inventory and Storage Lens."
topics: ["event notifications", "EventBridge", "server access logs", "S3 Inventory"]
takeaways:
  - "Native notifications go to SQS, SNS or Lambda with prefix and suffix filters; EventBridge gets every event and filters in rules."
  - "Events are delivered at least once and can arrive out of order, and the key in the message is URL-encoded."
  - "Never let a function write to the bucket and prefix that triggers it, or the loop runs until you stop it."
  - "CloudTrail data events answer who touched an object, but they are opt-in and billed per event."
  - "S3 Inventory lists objects with encryption, replication and tier fields, and request metrics are opt-in and filterable."
---

## Reacting to what happens in a bucket

S3 can tell other services when something changes. For the shop: a merchant uploads a photo, the bucket emits an event, a worker makes thumbnails. The upload needs no polling and no API server in the middle.

The events you will use:

| Event | Fires on |
|---|---|
| `s3:ObjectCreated:*` | `Put`, `Post`, `Copy`, `CompleteMultipartUpload` |
| `s3:ObjectRemoved:*` | a permanent delete (`Delete`) or a delete marker (`DeleteMarkerCreated`) |
| `s3:ObjectRestore:Completed` | a Glacier or Intelligent-Tiering restore finished |
| `s3:LifecycleExpiration:*`, `s3:LifecycleTransition`, `s3:IntelligentTiering` | what lifecycle and tiering did |
| `s3:Replication:*` | a replication operation failed, missed 15 minutes or finished late |
| `s3:ObjectTagging:*`, `s3:ObjectAcl:Put`, `s3:MultipartUpload:*` | tag, ACL and multipart changes |

There are two delivery mechanisms.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 136" role="img" aria-label="A bucket sends events two ways. The first is a notification configuration with prefix and suffix filters that delivers to an SQS queue, an SNS topic or a Lambda function. The second is EventBridge: all events go to the default event bus, where rules with event patterns route them to any EventBridge target.">
    <defs><marker id="a1309-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="22" width="180" height="88" rx="8" /><text x="90" y="56">S3 bucket</text><text x="90" y="78">object created</text></g>
    <g class="node node--call"><rect x="260" y="0" width="210" height="52" rx="8" /><text x="365" y="16">notification config</text><text x="365" y="36">prefix, suffix filter</text></g>
    <g class="node node--call"><rect x="260" y="80" width="210" height="52" rx="8" /><text x="365" y="96">EventBridge rule</text><text x="365" y="116">event pattern filter</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="204" height="52" rx="8" /><text x="642" y="26">SQS, SNS or Lambda</text></g>
    <g class="node node--ok"><rect x="540" y="80" width="204" height="52" rx="8" /><text x="642" y="106">any rule target</text></g>
    <path class="edge" d="M180 52H220V26H260" marker-end="url(#a1309-arrow)" />
    <path class="edge" d="M180 80H220V106H260" marker-end="url(#a1309-arrow)" />
    <path class="edge" d="M470 26H540" marker-end="url(#a1309-arrow)" />
    <path class="edge" d="M470 106H540" marker-end="url(#a1309-arrow)" />
  </svg>
  <figcaption>The native path is simple and cheap; EventBridge costs a little more and gives more filtering, more targets and replay</figcaption>
</figure>

| | Native notification | EventBridge |
|---|---|---|
| targets | SQS standard queue, SNS standard topic, Lambda function | any EventBridge target, including SQS FIFO, Step Functions, API destinations |
| filter | event type, key prefix and suffix | any field of the event: key, size, tags, source IP, and more |
| setup | one notification configuration on the bucket; the destination must allow S3 | one switch on the bucket, then rules in EventBridge |
| number | filters on the same event type may not overlap | many rules, many targets |
| price | no S3 charge | EventBridge event charges |

Choose native for one simple consumer, EventBridge when several teams listen or the filter is more than a prefix. The next section covers EventBridge as an event bus (see the Lambda and events section).

### A native notification for the shop

```
aws s3api put-bucket-notification-configuration \
  --bucket shop-images-123456789012-eu-central-1-an --notification-configuration file://notification.json
```

```json
{
  "QueueConfigurations": [
    {
      "Id": "new-uploads",
      "QueueArn": "arn:aws:sqs:eu-central-1:123456789012:shop-image-resize",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": {
        "Key": {
          "FilterRules": [
            { "Name": "prefix", "Value": "uploads/" },
            { "Name": "suffix", "Value": ".jpg" }
          ]
        }
      }
    }
  ]
}
```

The queue must trust S3. Its resource policy lets the S3 service principal send, and pins it to your bucket and account so another bucket cannot fill your queue (the confused-deputy guard from the cross-account lesson):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowS3Events",
      "Effect": "Allow",
      "Principal": { "Service": "s3.amazonaws.com" },
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:shop-image-resize",
      "Condition": {
        "ArnLike": { "aws:SourceArn": "arn:aws:s3:*:*:shop-images-123456789012-eu-central-1-an" },
        "StringEquals": { "aws:SourceAccount": "123456789012" }
      }
    }
  ]
}
```

For SNS the same statement uses `sns:Publish`; for Lambda you add a permission for `s3.amazonaws.com` to invoke the function, with the same source ARN and account. If the queue or topic is encrypted with a KMS key, its key policy must also allow S3. `put-bucket-notification-configuration` **replaces** the whole configuration, and S3 checks the destinations when you save and sends an `s3:TestEvent`, so a typo in the queue ARN or a missing policy fails at once and not later.

To use EventBridge, enable it with an empty `EventBridgeConfiguration` object in the same call: `{"EventBridgeConfiguration": {}}`. From then on every event type goes to the default bus (the event is named `Object Created`, `Object Deleted` and so on) and you pick what you want in rules.

### Rules for consumers

- **At least once, any order.** An event can be delivered twice and two events for one key can arrive swapped. Make the consumer idempotent and, when order matters, compare the `sequencer` field of the two events or the object's `versionId` (the Messaging section covers idempotent workers).
- **The key is URL-encoded**: `red flower.jpg` arrives as `red+flower.jpg`. Decode it before you call S3, or files with spaces or accents fail.
- **Delivery usually takes seconds** and sometimes a minute or more. An event is not a transaction: re-read the object and handle a `NoSuchKey` for a quick delete.
- **No loops.** A function that writes into the bucket that triggers it, on a matching prefix, triggers itself. Write the output to another bucket or to a prefix that the filter excludes (`thumbs/` versus `uploads/`).
- **A failing consumer loses events.** For native notifications, a failed delivery is not kept forever. Put an SQS queue with a dead-letter queue between S3 and the worker (the Messaging section) and you can redrive what failed.

## Watching a bucket

Events are for reacting. To investigate, count and audit you need the logs and metrics. They overlap a little and none of them is on by default except the cheapest.

| Question | Tool | Notes |
|---|---|---|
| Who changed this bucket's policy or lifecycle? | **CloudTrail management events** | on by default in Event history for 90 days; a trail keeps them longer; the bucket-level API calls |
| Who read, wrote or deleted this object? | **CloudTrail data events** | opt in per bucket or prefix, billed per event; JSON; minutes of delay; filter with advanced event selectors |
| Which IP and which referrer, including failed auth? What did lifecycle do? | **server access logs** | to a bucket or to CloudWatch Logs; best-effort, hours of delay; includes lifecycle and authentication failures |
| How big is each bucket? | **CloudWatch daily storage metrics** | `BucketSizeBytes` and `NumberOfObjects`, free, once a day |
| Is the bucket slow or erroring right now? | **CloudWatch request metrics** | opt in; per minute; `AllRequests`, `4xxErrors`, `5xxErrors`, `FirstByteLatency`, `TotalRequestLatency`; filter by prefix, tag or access point |
| Which objects are unencrypted, unreplicated or in which tier? | **S3 Inventory** | a daily or weekly list of objects and fields, in CSV, ORC or Parquet |
| Which buckets grow fastest, lack lifecycle rules or versioning? | **Storage Lens** | account or organization dashboards, free metrics plus an advanced tier |

Some details:

- **CloudTrail data events** are the authoritative answer to "who deleted that file?", and they include the caller's identity. They are also billed, so turn them on for the sensitive buckets, not for a bucket with millions of reads. Lifecycle deletes are not in CloudTrail, because lifecycle runs inside S3.
- **Server access logs** come in two destinations: a bucket (no delivery charge, space-delimited text) or CloudWatch Logs (JSON, searchable in Logs Insights, billed at vended-log rates). The destination bucket must be in the same Region and account, must use SSE-S3, must not have Object Lock, and needs a bucket policy that lets `logging.s3.amazonaws.com` write; do not log a bucket into itself.
- **Request metrics** are billed like CloudWatch custom metrics and delivered on a best-effort basis, so use them for alarms and graphs, not for counting requests exactly. Alarms and dashboards are in the CloudWatch section, and the principles behind them in the Observability course.
- **Inventory** is a scheduled report to another bucket, and the cheap way to audit millions of objects, because a list call per 1,000 keys is slow and billed. Query it with Athena.

```
aws s3api put-bucket-inventory-configuration \
  --bucket shop-images-123456789012-eu-central-1-an --id weekly-audit \
  --inventory-configuration file://inventory.json
aws s3api put-bucket-logging \
  --bucket shop-images-123456789012-eu-central-1-an --bucket-logging-status file://logging.json
```

```json
{
  "Id": "weekly-audit",
  "IsEnabled": true,
  "IncludedObjectVersions": "Current",
  "Schedule": { "Frequency": "Weekly" },
  "Destination": {
    "S3BucketDestination": {
      "Bucket": "arn:aws:s3:::shop-audit-123456789012-eu-central-1-an",
      "Format": "Parquet",
      "Prefix": "inventory/shop-images"
    }
  },
  "OptionalFields": ["Size", "StorageClass", "EncryptionStatus", "BucketKeyStatus", "ReplicationStatus", "IntelligentTieringAccessTier", "LifecycleExpirationDate"]
}
```

The `LifecycleExpirationDate` field shows when your rules will delete each object, and finds objects that are past due. The bucket that receives the report needs a bucket policy that allows `s3.amazonaws.com` to write, scoped to your source bucket and account like the queue policy above.

Security services do more of this for you: AWS Config rules and Security Hub controls flag buckets without Block Public Access, encryption or logging, and GuardDuty can watch S3 data events for odd access (see the audit and the security sections). The CloudTrail trail and its log archive bucket are in the Audit section; the pattern there is a bucket with Object Lock, versioning, a deny on deletes and a lifecycle rule, which are all lessons of this section.

> **Key idea:** Use native notifications for one simple consumer and EventBridge for fan-out, expect duplicates and URL-encoded keys, and turn on the logs you will need (data events for sensitive buckets, request metrics, Inventory) before the incident.

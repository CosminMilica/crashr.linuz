---
title: "Replication"
order: 8
level: s3
summary: "Same-Region and cross-Region replication: requirements, the replication role and rule, cross-account copies, what is and is not copied, deletes, existing objects, and watching the lag."
topics: ["CRR", "SRR", "replication role", "Batch Replication"]
takeaways:
  - "Replication copies new object versions asynchronously, needs versioning on both buckets, and skips older objects."
  - "Delete markers are not copied by default, and a delete of a specific version is never copied, which protects the replica."
  - "Replicas are not re-replicated, so chains need Batch Replication; lifecycle actions and archived objects are skipped."
  - "A `FAILED` status never retries on its own; fix the cause, then run S3 Batch Replication or upload the object again."
  - "Replication Time Control adds a 15-minute target and metrics; replication copies mistakes too, so it is no backup."
---

## What replication is for

**S3 Replication** copies new objects from a **source bucket** to one or more **destination buckets** automatically, in the background. The destination can be in the same Region (**SRR**) or another Region (**CRR**), in the same account or a different one.

| Use | Type | How |
|---|---|---|
| keep a recoverable copy in another Region | CRR | a bucket in `eu-west-1` for the shop's images |
| keep a copy where a compromised production account cannot reach it | CRR or SRR, other account | destination in a backup account, replicas owned by that account |
| aggregate logs from many buckets into one | SRR | all rules point to one destination |
| copy production data into a test bucket | SRR | with a prefix or tag filter |
| keep users near the data | CRR | copies in more than one Region (and, optionally, a Multi-Region Access Point as one endpoint over them) |
| meet a rule for geographic distance | CRR | the second Region is far enough |

Replication is **asynchronous**: the object is committed in the source first and copied afterwards. For a small object that takes seconds; a large object can take hours.

## Requirements

- Versioning enabled on **both** buckets. Do not suspend it later.
- A **replication role** that S3 assumes, with permission on both buckets. It is a normal IAM role whose trust policy names the service principal `s3.amazonaws.com`.
- If the buckets belong to different accounts, a **bucket policy on the destination** that lets the role replicate.
- If the source has Object Lock, the destination needs Object Lock too, and the role needs `s3:GetObjectRetention` and `s3:GetObjectLegalHold`.
- The source Region and the destination Region enabled for the accounts.
- A destination bucket that is not Requester Pays.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 150" role="img" aria-label="Replication of new object versions from a source bucket in eu-central-1 to a backup bucket in eu-west-1 in another account. S3 assumes a replication role, which reads from the source bucket and writes to the destination bucket.">
    <defs><marker id="a1308-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="200" height="56" rx="8" /><text x="100" y="18">source bucket</text><text x="100" y="38">eu-central-1</text></g>
    <g class="node node--ok"><rect x="544" y="0" width="200" height="56" rx="8" /><text x="644" y="18">backup bucket</text><text x="644" y="38">eu-west-1, acct B</text></g>
    <g class="node node--call"><rect x="222" y="96" width="300" height="44" rx="8" /><text x="372" y="118">replication role (S3 assumes)</text></g>
    <path class="edge" d="M200 28H544" marker-end="url(#a1308-arrow)" />
    <path class="edge" d="M222 118H100V56" stroke-dasharray="6 5" marker-end="url(#a1308-arrow)" />
    <path class="edge" d="M522 118H644V56" stroke-dasharray="6 5" marker-end="url(#a1308-arrow)" />
    <text class="edge-label" x="372" y="20">async copy of new versions</text>
    <text class="edge-label" x="156" y="112">reads</text>
    <text class="edge-label" x="588" y="112">writes</text>
  </svg>
  <figcaption>Delete markers, permanent version deletes, lifecycle actions and objects from before the rule are not copied by default</figcaption>
</figure>

## Setting it up

The role needs, on the source: `s3:GetReplicationConfiguration` and `s3:ListBucket` (on the bucket), and `s3:GetObjectVersionForReplication`, `s3:GetObjectVersionAcl`, `s3:GetObjectVersionTagging` (on the objects). On the destination: `s3:ReplicateObject`, `s3:ReplicateDelete` and `s3:ReplicateTags` (on the objects). Use `GetObjectVersionForReplication` rather than the broader `GetObjectVersion`: it gives S3 only the minimum.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetReplicationConfiguration", "s3:ListBucket"],
      "Resource": "arn:aws:s3:::shop-images-123456789012-eu-central-1-an"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:GetObjectVersionForReplication", "s3:GetObjectVersionAcl", "s3:GetObjectVersionTagging"],
      "Resource": "arn:aws:s3:::shop-images-123456789012-eu-central-1-an/*"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:ReplicateObject", "s3:ReplicateDelete", "s3:ReplicateTags"],
      "Resource": "arn:aws:s3:::shop-images-backup-111122223333-eu-west-1-an/*"
    }
  ]
}
```

If objects are encrypted with SSE-KMS, the role also needs `kms:Decrypt` on the source key, and `kms:Encrypt` (and `kms:GenerateDataKey` when replicating unencrypted objects into a bucket whose default is SSE-KMS) on the key that protects the replica. With a Bucket Key, the encryption context in those key conditions is the bucket ARN. For a cross-account destination, the destination account's bucket policy gives the role `s3:ReplicateObject`, `s3:ReplicateDelete` and, on the bucket, the actions `s3:List*`, `s3:GetBucketVersioning` and `s3:PutBucketVersioning`.

The rule itself:

```
aws s3api put-bucket-replication \
  --bucket shop-images-123456789012-eu-central-1-an --replication-configuration file://replication.json
```

```json
{
  "Role": "arn:aws:iam::123456789012:role/shop-s3-replication",
  "Rules": [
    {
      "ID": "images-to-backup",
      "Priority": 1,
      "Status": "Enabled",
      "Filter": { "Prefix": "images/" },
      "DeleteMarkerReplication": { "Status": "Disabled" },
      "SourceSelectionCriteria": { "SseKmsEncryptedObjects": { "Status": "Enabled" } },
      "Destination": {
        "Bucket": "arn:aws:s3:::shop-images-backup-111122223333-eu-west-1-an",
        "Account": "111122223333",
        "StorageClass": "STANDARD_IA",
        "AccessControlTranslation": { "Owner": "Destination" },
        "EncryptionConfiguration": {
          "ReplicaKmsKeyID": "arn:aws:kms:eu-west-1:111122223333:key/01234567-89ab-cdef-0123-456789abcdef"
        },
        "ReplicationTime": { "Status": "Enabled", "Time": { "Minutes": 15 } },
        "Metrics": { "Status": "Enabled", "EventThreshold": { "Minutes": 15 } }
      }
    }
  ]
}
```

Reading the rule:

| Element | Meaning |
|---|---|
| `Filter` | which objects: a prefix, a tag, or both with `And`; an empty filter is the whole bucket. A rule with a `Filter` is the current format; the older prefix-only format behaves differently for delete markers |
| `Priority` | decides between rules when the filters overlap |
| `DeleteMarkerReplication` | `Enabled` copies delete markers (not with a tag filter, and not for lifecycle-made markers) |
| `SourceSelectionCriteria` | opt in to replicating SSE-KMS objects; without it they are skipped |
| `StorageClass` | the class of the replica; if omitted, the replica keeps the source class |
| `AccessControlTranslation` + `Account` | **owner override**: replicas belong to the destination account, so the source account loses control of them. This is what makes a backup account safe |
| `EncryptionConfiguration` | the KMS key for replicas, in the **destination** Region (S3 does not check it; a wrong key makes replication fail) |
| `ReplicationTime`, `Metrics` | Replication Time Control and replication metrics, below |

You can have several rules in one configuration, for example one that sends `images/` to a backup account and one that sends everything to a read-only analysis bucket. Replication is configured per source bucket and the other side needs nothing except a bucket policy.

## What is, and is not, replicated

| Copied | Not copied (by default) |
|---|---|
| objects created after the rule was added | objects that were in the bucket before; use Batch Replication |
| unencrypted, SSE-S3, SSE-KMS (if opted in), DSSE-KMS and SSE-C objects | objects that are themselves replicas from another rule (no chains) |
| metadata, tags, Object Lock retention, ACL updates | anything in Glacier Flexible Retrieval, Deep Archive or an Intelligent-Tiering archive tier (restore first) |
| delete markers only if you enable it | permanent deletes of one **version**, never copied (the destination keeps it) |
| | actions of **lifecycle**: configure the same lifecycle on both buckets |
| | bucket settings: policies, notifications and lifecycle stay on one side |

Two consequences. First, a replica is **a mirror of changes, not a safe copy of the past**: an overwrite or a malicious upload is replicated as another version. The old version stays in the destination because versioning is on and the permanent delete of a version is not copied, so the replica protects you only if you keep versions there (with its own lifecycle) and nobody who attacks the source can write to the destination account. Second, the copy of an object takes the **encryption of the destination**: an unencrypted source object goes to a destination with default encryption and gets a different ETag, which breaks code that compares ETags.

### Existing objects, and failures

**Live replication** (the rule above) handles new objects. **S3 Batch Replication** is an on-demand S3 Batch Operations job that copies existing objects, objects that failed, and objects that were replicas, using the same rule. Use it once after creating the rule, and again after you fix a failure.

Each object has a replication status in the `x-amz-replication-status` header of `head-object`: `PENDING`, `COMPLETED`, `FAILED` on the source, and `REPLICA` on the destination.

```
aws s3api head-object \
  --bucket shop-images-123456789012-eu-central-1-an --key images/logo.png \
  --query ReplicationStatus
```

`FAILED` comes from permanent problems: missing role permissions, a KMS key the role cannot use, a destination bucket policy or Object Lock mismatch. It does **not** retry by itself. Temporary problems (a Region having trouble) stay `PENDING` and resume. A lifecycle rule skips objects that are `PENDING` or `FAILED`, so failed objects also keep costing money after they should have expired. When it breaks, check in this order: the rule is `Enabled` and the destination ARN is right; versioning is on at both ends; the role's trust and permissions; the key policy of the source and destination keys; the destination bucket policy; Object Lock on both sides.

## Watching the lag

Most objects arrive within 15 minutes, but that is not a promise unless you buy one. **Replication Time Control (RTC)** adds a target of 15 minutes, backed by an SLA, plus metrics and events. Replication **metrics** alone (they cost the same as CloudWatch custom metrics) show the bytes and operations pending, the maximum replication lag and the failed operations in CloudWatch. With RTC or metrics on, S3 can also send `s3:Replication:OperationMissedThreshold`, `OperationFailedReplication` and `OperationReplicatedAfterThreshold` events to SNS, SQS, Lambda or EventBridge (the Events module). Alarm on the lag metric, the way you would on any queue depth.

What replication costs: storage of every replica in its class, **requests** on both sides, **data transfer** between Regions, KMS requests, RTC and metrics fees, and a Batch Operations fee for Batch Replication. Cross-Region traffic is usually the largest part, so filter by prefix and keep thumbnails you can regenerate out of the rule.

> **Key idea:** Replication is a one-way, asynchronous mirror of new versions: add it with a versioned destination, an owner override into a separate account, monitoring of the lag and a plan for failed objects, and keep real backups next to it.

---
title: "Storage classes"
order: 2
level: s3
summary: "The S3 storage classes and how to choose one, Intelligent-Tiering, restoring archived objects, minimum durations and sizes, and where an S3 bill really comes from."
topics: ["storage class", "Intelligent-Tiering", "Glacier restore", "S3 cost"]
takeaways:
  - "The storage class belongs to each object: set it on upload, copy the object to change it, or let a lifecycle rule do it."
  - "Standard-IA and One Zone-IA bill at least 30 days and 128 KB per object; Glacier Instant Retrieval bills 90 days."
  - "Intelligent-Tiering has no retrieval fee but a per-object monitoring fee, and objects under 128 KB never leave Frequent Access."
  - "Glacier Flexible Retrieval and Deep Archive objects need `restore-object` first, which creates a temporary copy."
  - "The bill is storage, requests, retrievals and transfer out: lots of tiny objects make requests, not gigabytes, the cost."
---

## One class per object

Every object has a **storage class**. It sets the price per GB-month, whether you pay to read the data back and how long a read takes. The data is equally safe in all classes (designed for eleven nines of durability); the classes differ in cost shape and in how many Availability Zones hold the data.

| Class (API name) | Meant for | AZs | Minimum billed duration | Minimum billed size | Reading it |
|---|---|---|---|---|---|
| Standard (`STANDARD`) | data you read often; the default | 3 or more | none | none | milliseconds |
| Intelligent-Tiering (`INTELLIGENT_TIERING`) | unknown or changing access | 3 or more | none | none (objects under 128 KB are not tiered) | milliseconds, unless you opt in to the archive tiers |
| Standard-IA (`STANDARD_IA`) | copies read about once a month | 3 or more | 30 days | 128 KB | milliseconds, per-GB retrieval fee |
| One Zone-IA (`ONEZONE_IA`) | the same, if you can re-create the data | 1 | 30 days | 128 KB | milliseconds, per-GB retrieval fee |
| Glacier Instant Retrieval (`GLACIER_IR`) | archives read about once a quarter | 3 or more | 90 days | 128 KB | milliseconds, per-GB retrieval fee |
| Glacier Flexible Retrieval (`GLACIER`) | archives read about once a year | 3 or more | 90 days | 40 KB of metadata overhead | restore first: minutes to hours |
| Glacier Deep Archive (`DEEP_ARCHIVE`) | compliance archives, rarely read | 3 or more | 180 days | 40 KB of metadata overhead | restore first: hours |
| Express One Zone (`EXPRESS_ONEZONE`) | latency-critical data in a directory bucket | 1, your choice | none | none | single-digit milliseconds |

Do not use `REDUCED_REDUNDANCY`: it is an old class that costs more than Standard. "S3 Glacier" here is a set of S3 classes. The objects stay in your bucket, with your bucket policy, and you cannot reach them through the separate Amazon Glacier service.

The two minimums are the part that surprises people. If you delete, overwrite or transition an Infrequent Access object after 10 days, you still pay for 30. A 10 KB object in Standard-IA is billed as 128 KB. So the cold classes are for objects that are **large and long-lived**. For Glacier Flexible Retrieval and Deep Archive, each object also carries 40 KB of index data (32 KB at the archive price, 8 KB at the Standard price), so archiving millions of small files costs more than their size suggests. Bundle small files (a tar or a zip per day) before you archive them.

## Choosing and setting a class

| If the data is... | Use |
|---|---|
| read all the time, or short-lived (thumbnails, build artifacts, temporary exports) | Standard |
| long-lived and you cannot predict access | Intelligent-Tiering |
| backups read rarely but within milliseconds, a primary copy | Standard-IA |
| a replica or something you can rebuild | One Zone-IA |
| a compliance archive read once a quarter, needing an immediate read | Glacier Instant Retrieval |
| an archive where waiting hours is fine | Glacier Flexible Retrieval or Deep Archive |

There are four ways to set it:

```
aws s3 cp orders-2026-12.csv s3://shop-exports-123456789012-eu-central-1-an/exports/ \
  --storage-class STANDARD_IA
aws s3api put-bucket-default-storage-class \
  --bucket shop-images-123456789012-eu-central-1-an \
  --default-storage-class-configuration DefaultStorageClass=INTELLIGENT_TIERING
```

- the `x-amz-storage-class` header of the upload (`--storage-class` in the CLI, `StorageClass` in the SDKs), which defaults to Standard;
- the **bucket default storage class**, which can be Standard or Intelligent-Tiering and applies to new objects without the header (not to copies without it: a copy gets the destination bucket default, so pass the class when you copy);
- a **lifecycle rule** that transitions objects as they age (next lessons);
- a copy of the object onto itself with a new class, for a one-off change.

Replicas keep the class of the source unless the replication rule names another one.

## Intelligent-Tiering

**Intelligent-Tiering** moves each object between access tiers according to when it was last read, and it never charges to read data back. You pay a small monthly **monitoring and automation fee per object** instead, and that is why objects under 128 KB are not monitored: they always stay in Frequent Access at the Standard price.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="The tiers of S3 Intelligent-Tiering. A new object starts in Frequent Access. After 30 days without access it moves to Infrequent Access, and after 90 days without access to Archive Instant Access. Any read returns it to Frequent Access. Two optional tiers can be switched on: Archive Access after 90 days or more without access, and Deep Archive Access after 180 days or more.">
    <defs><marker id="a1302-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="50" width="180" height="56" rx="8" /><text x="90" y="70">Frequent</text><text x="90" y="90">Access</text></g>
    <g class="node node--ok"><rect x="282" y="50" width="180" height="56" rx="8" /><text x="372" y="70">Infrequent</text><text x="372" y="90">Access</text></g>
    <g class="node node--ok"><rect x="564" y="50" width="180" height="56" rx="8" /><text x="654" y="70">Archive Instant</text><text x="654" y="90">Access</text></g>
    <g class="node node--muted"><rect x="272" y="150" width="200" height="56" rx="8" /><text x="372" y="170">Archive Access</text><text x="372" y="190">minutes to hours</text></g>
    <g class="node node--muted"><rect x="544" y="150" width="200" height="56" rx="8" /><text x="644" y="170">Deep Archive Access</text><text x="644" y="190">hours</text></g>
    <path class="edge" d="M180 78H282" marker-end="url(#a1302-arrow)" />
    <path class="edge" d="M462 78H564" marker-end="url(#a1302-arrow)" />
    <path class="edge" d="M372 106V150" stroke-dasharray="6 5" marker-end="url(#a1302-arrow)" />
    <path class="edge" d="M472 178H544" stroke-dasharray="6 5" marker-end="url(#a1302-arrow)" />
    <path class="edge" d="M372 50V22H90V50" marker-end="url(#a1302-arrow)" />
    <text class="edge-label" x="231" y="68">30 days</text>
    <text class="edge-label" x="513" y="68">90 days</text>
    <text class="edge-label" x="231" y="14">any read or write: back to Frequent Access</text>
    <text class="edge-label" x="440" y="132">opt in: 90 d+</text>
    <text class="edge-label" x="508" y="170">180 d+</text>
  </svg>
  <figcaption>The first three tiers are automatic and answer in milliseconds; the two grey tiers are optional and need a restore</figcaption>
</figure>

A real read (`GetObject`, a copy, `PutObject` of the same key, a restore) counts as access and sends the object back to Frequent Access. A `HeadObject`, a tag read or a bucket list does not. For the optional archive tiers you set the days of no access (90 to 730 for Archive Access, 180 to 730 for Deep Archive Access) in an Intelligent-Tiering configuration on the bucket:

```
aws s3api put-bucket-intelligent-tiering-configuration \
  --bucket shop-exports-123456789012-eu-central-1-an --id archive-old-exports \
  --intelligent-tiering-configuration file://tiering.json
```

```json
{
  "Id": "archive-old-exports",
  "Status": "Enabled",
  "Filter": { "Prefix": "exports/" },
  "Tierings": [
    { "Days": 180, "AccessTier": "ARCHIVE_ACCESS" },
    { "Days": 365, "AccessTier": "DEEP_ARCHIVE_ACCESS" }
  ]
}
```

Switch the archive tiers on only if the application can wait: a `GET` on an object in them fails until you restore it. For the shop's product images, which are read at random, leave the three automatic tiers alone and let Intelligent-Tiering be the default class of the bucket.

## Restoring an archived object

An object in Glacier Flexible Retrieval, Deep Archive or an Intelligent-Tiering archive tier is not readable. You ask S3 for a **temporary copy**, wait, read the copy, and S3 deletes the copy when its days run out. The archived original never moves.

```
aws s3api restore-object \
  --bucket shop-exports-123456789012-eu-central-1-an --key exports/orders-2024-01.csv \
  --restore-request '{"Days":7,"GlacierJobParameters":{"Tier":"Standard"}}'
aws s3api head-object \
  --bucket shop-exports-123456789012-eu-central-1-an --key exports/orders-2024-01.csv \
  --query Restore
```

The `Restore` field of `head-object` reads `ongoing-request="true"` while the job runs and later `ongoing-request="false"` with an expiry date. Rather than polling, use the **Object Restore Completed** event (the Events module). You pick the speed with `Tier`:

| Tier | Flexible Retrieval or IT Archive Access | Deep Archive or IT Deep Archive Access |
|---|---|---|
| Expedited | 1 to 5 minutes, for urgent single objects | not available |
| Standard (default) | 3 to 5 hours | within 12 hours |
| Bulk | 5 to 12 hours, the cheapest | within 48 hours |

Notes: Bulk retrievals from Glacier Flexible Retrieval and from Intelligent-Tiering are free, and so are Standard ones from Intelligent-Tiering. Restore requests for Intelligent-Tiering take no `Days`, because the object moves back to Frequent Access. Restores are throttled at about 1,000 requests per second per account and Region, so for millions of objects use an S3 Batch Operations restore job. Glacier Instant Retrieval needs none of this: it reads like Standard.

## Where the S3 bill comes from

You rarely have a storage problem. You have a request or transfer problem. The shape of the bill:

| Part | Billed by | Watch for |
|---|---|---|
| storage | GB-month, by class (versions and delete markers count) | old versions, incomplete multipart parts, the 128 KB and 40 KB minimums |
| requests | per 1,000 requests, by type and class; writes and lists cost more than reads | millions of small objects, a loop that lists a big bucket, an app that `HEAD`s every key |
| retrieval | per GB read from IA and Glacier classes, plus restore requests | moving "cold" data that turns out to be read daily |
| transitions | one request per object moved by lifecycle | transitioning billions of small objects |
| data transfer | per GB out to the internet or to another Region; same-Region traffic to AWS compute is not charged for transfer | public downloads (put CloudFront in front), cross-Region replication and copies |
| management add-ons | per object or per million objects | Intelligent-Tiering monitoring, Inventory, Storage Lens advanced metrics, S3 Replication Time Control, request metrics |
| neighbours | other services' bills | KMS requests for SSE-KMS, CloudTrail data events, NAT gateway processing (see the gateway endpoints module in the VPC section) |

For objects in a **Requester Pays** bucket, the requester pays for requests and downloads, and anonymous access is not possible; use it to share large datasets without paying for everyone's downloads. Cost allocation tags work on buckets, so tag each bucket with `Service` and `Environment` and read the costs per tag, as in the billing and tags module of the accounts section. For analysis use **Storage Class Analysis** (it watches access patterns and suggests when Standard objects are cold enough for IA), **Storage Lens** (the Events module) and your Cost Explorer grouped by usage type.

> **Key idea:** Pick the class by how often and how fast you read, remember the minimum duration and size of the cold classes, and treat requests and transfer, not gigabytes, as the part of the bill to watch.

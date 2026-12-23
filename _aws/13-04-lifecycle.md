---
title: "Lifecycle rules"
order: 4
level: s3
summary: "Automatic transitions, expiration, noncurrent versions and stale multipart uploads: rule anatomy, filters, timing, conflicts, and a boto3 audit of buckets that never clean up."
topics: ["lifecycle", "expiration", "noncurrent versions", "boto3"]
takeaways:
  - "Every bucket needs `AbortIncompleteMultipartUpload` (try 7 days), and every versioned bucket needs `NoncurrentVersionExpiration`."
  - "A lifecycle configuration has one list of up to 1,000 rules; rules filter by prefix, tag or size and cannot exclude a prefix."
  - "Days count from creation (or from when a version went noncurrent), round up to midnight UTC, and run later."
  - "Objects under 128 KB do not transition by default, and expiring a current version only adds a delete marker."
  - "Lifecycle deletes ignore bucket policies, and an expired object can only be recovered from versions, so review rules like code."
---

## What a rule does

A **lifecycle configuration** tells S3 to move or delete objects by age, without any job of yours. It is the standard answer to three problems: cold data that stays in Standard for years, old versions that pile up, and invisible leftovers from failed uploads. You attach one configuration to a bucket. It holds up to 1,000 rules (a fixed limit), and each rule has an ID, a status, a filter and one or more actions.

| Part | Choices |
|---|---|
| `Status` | `Enabled` or `Disabled` |
| `Filter` | a key `Prefix`, an object `Tag`, `ObjectSizeGreaterThan`, `ObjectSizeLessThan`, or several of them under `And` (all must match); an empty prefix means the whole bucket |
| `Transitions` | move the current version to another class after `Days` since creation (or on a `Date`) |
| `Expiration` | delete the current version after `Days`; remove expired delete markers |
| `NoncurrentVersionTransitions` | move old versions to another class, `NoncurrentDays` after they became noncurrent |
| `NoncurrentVersionExpiration` | permanently delete old versions after `NoncurrentDays`, and optionally keep the newest `NewerNoncurrentVersions` (1 to 100) |
| `AbortIncompleteMultipartUpload` | abort uploads not finished `DaysAfterInitiation` days after they started |

The filter has two limits to know. There is **no way to exclude a prefix**: put a tag on the objects you want included (or restructure the prefixes) instead. And the multipart abort and the expired-marker action cannot sit in a rule that filters by tag.

## A configuration for the shop

The exports bucket gets cold quickly and nobody reads exports older than two years. The images bucket is versioned, so it needs the cleanup rules:

```json
{
  "Rules": [
    {
      "ID": "abort-stale-uploads",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    },
    {
      "ID": "expire-old-versions",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30, "NewerNoncurrentVersions": 5 }
    },
    {
      "ID": "age-out-exports",
      "Status": "Enabled",
      "Filter": { "Prefix": "exports/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER" }
      ],
      "Expiration": { "Days": 730 }
    }
  ]
}
```

```
aws s3api put-bucket-lifecycle-configuration \
  --bucket shop-exports-123456789012-eu-central-1-an --lifecycle-configuration file://lifecycle.json
aws s3api get-bucket-lifecycle-configuration \
  --bucket shop-exports-123456789012-eu-central-1-an
```

`put-bucket-lifecycle-configuration` **replaces** the whole configuration, so always `get` first, edit the JSON and put it back, or keep the file in Terraform. In Terraform that is the `aws_s3_bucket_lifecycle_configuration` resource, which also owns the whole list.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="Three lifecycle paths. Top: a new export starts in Standard, moves to Standard-IA after 30 days, to Glacier Flexible Retrieval after 90 days, and is deleted after 730 days. Middle: a version that was replaced is deleted for good 30 days later. Bottom: a multipart upload that was started is aborted after 7 days and its parts are removed.">
    <defs><marker id="a1304-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="136" height="46" rx="8" /><text x="68" y="14">new export</text><text x="68" y="32">Standard</text></g>
    <g class="node node--proc"><rect x="200" y="0" width="136" height="46" rx="8" /><text x="268" y="14">Standard-IA</text><text x="268" y="32">cheaper</text></g>
    <g class="node node--proc"><rect x="400" y="0" width="136" height="46" rx="8" /><text x="468" y="14">Glacier</text><text x="468" y="32">Flexible</text></g>
    <g class="node node--call"><rect x="600" y="0" width="136" height="46" rx="8" /><text x="668" y="23">deleted</text></g>
    <g class="node node--muted"><rect x="0" y="70" width="136" height="46" rx="8" /><text x="68" y="84">version</text><text x="68" y="102">replaced</text></g>
    <g class="node node--call"><rect x="200" y="70" width="136" height="46" rx="8" /><text x="268" y="93">deleted</text></g>
    <g class="node node--muted"><rect x="0" y="140" width="136" height="46" rx="8" /><text x="68" y="154">upload</text><text x="68" y="172">started</text></g>
    <g class="node node--call"><rect x="200" y="140" width="136" height="46" rx="8" /><text x="268" y="156">aborted,</text><text x="268" y="174">parts freed</text></g>
    <path class="edge" d="M136 23H200" marker-end="url(#a1304-arrow)" />
    <path class="edge" d="M336 23H400" marker-end="url(#a1304-arrow)" />
    <path class="edge" d="M536 23H600" marker-end="url(#a1304-arrow)" />
    <path class="edge" d="M136 93H200" marker-end="url(#a1304-arrow)" />
    <path class="edge" d="M136 163H200" marker-end="url(#a1304-arrow)" />
    <text class="edge-label" x="168" y="16">30 d</text>
    <text class="edge-label" x="368" y="16">90 d</text>
    <text class="edge-label" x="568" y="16">730 d</text>
    <text class="edge-label" x="168" y="86">30 d</text>
    <text class="edge-label" x="168" y="156">7 d</text>
  </svg>
  <figcaption>Three independent rules from one configuration: an aging path for exports, an old-version cleanup and a multipart cleanup</figcaption>
</figure>

## Timing and surprises

- **Days are counted from creation**, or for noncurrent actions from the moment a newer version replaced the version. S3 adds the days and rounds up to the next midnight UTC. A rule that says 3 days on an object created at 10:30 acts at midnight UTC after day 3 has passed.
- **Actions are asynchronous.** The object is billed at the new rate as soon as it is eligible, but the physical change can come days later, and a new or changed configuration needs a few minutes to spread. A bucket list right after the due date can still show the object.
- **Rules apply to existing objects too.** Adding a rule that expires `logs/` after 30 days queues every existing object older than that for deletion at once. Test a new rule on a small prefix first.
- **Small objects stay put.** By default, nothing smaller than 128 KB is transitioned (the transition request would cost more than the saving). To allow it, add `ObjectSizeLessThan` or `ObjectSizeGreaterThan` to the filter on purpose. Archiving millions of tiny files is rarely a good idea anyway.
- **Minimum durations apply.** You cannot move an object out of a class sooner than its minimum duration within one rule: Glacier Instant Retrieval has 90 days, so a later transition to Deep Archive must wait at least that long. Moves out earlier are billed for the rest of the period.
- **Replication can block it.** Objects with a replication status of `PENDING` or `FAILED` are skipped (and keep costing money) until replication succeeds or you handle them.
- **One action per object per day.** If two rules match, the cheaper outcome wins: permanent deletion beats transition, transition beats creating a delete marker, and when a Glacier and an IA transition are both due, Glacier is used. Overlapping prefixes are legal, but read the result, not just the rules.

### Versioned buckets: two kinds of delete

On a versioned bucket, `Expiration` on the **current** version does not free anything: S3 adds a delete marker and the object becomes noncurrent. Space is freed only by `NoncurrentVersionExpiration`, so a versioned bucket needs both. A rule with `Expiration` days also cleans up expired markers by itself. To clean only markers, use `"Expiration": {"ExpiredObjectDeleteMarker": true}` in a rule without `Days` and without a tag filter.

`NewerNoncurrentVersions` keeps a floor of versions regardless of age: with `5`, the five newest noncurrent versions stay even when they are older than `NoncurrentDays`. It needs a `Filter` element in the rule, as above. Locked versions (Object Lock) are skipped.

> **Note:** A bucket policy that denies everything does **not** stop lifecycle, because lifecycle runs inside S3, and CloudTrail does not log lifecycle deletes. Use S3 event notifications for expiration and transition events, or the server access log, to see what the rules did (the Events module). An object deleted for good by lifecycle can only be restored if versioning kept an older copy.

## Auditing for missing rules

A script that lists buckets without the two rules that matter most beats finding the problem in the bill. The `NoSuchLifecycleConfiguration` error is the normal answer for a bucket with no rules, so the script treats it as data, as the errors module in the CLI section recommends.

```python
#!/usr/bin/env python3
"""Report buckets whose lifecycle rules do not clean up after themselves."""
import argparse

import boto3
from botocore.exceptions import ClientError


def lifecycle_rules(s3, bucket):
    try:
        return s3.get_bucket_lifecycle_configuration(Bucket=bucket)["Rules"]
    except ClientError as err:
        if err.response["Error"]["Code"] == "NoSuchLifecycleConfiguration":
            return []
        raise


def problems(versioning, rules):
    enabled = [rule for rule in rules if rule["Status"] == "Enabled"]
    found = []
    if not any("AbortIncompleteMultipartUpload" in rule for rule in enabled):
        found.append("incomplete multipart uploads are never aborted")
    if versioning in ("Enabled", "Suspended"):
        if not any("NoncurrentVersionExpiration" in rule for rule in enabled):
            found.append("versioned, but old versions never expire")
    return found


def main():
    parser = argparse.ArgumentParser(description="Find buckets without lifecycle cleanup")
    parser.add_argument("--profile", help="AWS profile name")
    args = parser.parse_args()

    session = boto3.Session(profile_name=args.profile)
    clients = {}
    for page in session.client("s3").get_paginator("list_buckets").paginate():
        for bucket in page["Buckets"]:
            name = bucket["Name"]
            region = bucket.get("BucketRegion", "us-east-1")
            if region not in clients:
                clients[region] = session.client("s3", region_name=region)
            s3 = clients[region]
            versioning = s3.get_bucket_versioning(Bucket=name).get("Status", "Unversioned")
            for text in problems(versioning, lifecycle_rules(s3, name)):
                print(f"{name}\t{region}\t{text}")


if __name__ == "__main__":
    main()
```

It needs `s3:ListAllMyBuckets`, `s3:GetBucketVersioning` and `s3:GetLifecycleConfiguration` on every bucket, so run it from the audit role of the security account. Feed the list to a pull request that adds the missing rules in Terraform.

> **Key idea:** Lifecycle rules are cheap, automatic cleanup: give every bucket an abort-incomplete-uploads rule, give versioned buckets a noncurrent expiration, age cold data down by prefix, and remember that rules run on existing objects and cannot be undone.

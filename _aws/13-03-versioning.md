---
title: "Versioning"
order: 3
level: s3
summary: "How S3 Versioning keeps every version, what a delete marker is, how to restore and permanently delete, protecting versions from deletion, and Object Lock for write-once data."
topics: ["versioning", "delete marker", "Object Lock", "MFA delete"]
takeaways:
  - "Once enabled, versioning can only be suspended, never removed; every version is a full object and is billed as one."
  - "A `DELETE` without a version ID adds a delete marker; deleting that marker by its ID brings the object back."
  - "To restore an old version, copy it onto the same key, which makes a new current version and keeps the history."
  - "Versioning is not a backup: anyone who may call `DeleteObjectVersion` can erase the history, so restrict that action."
  - "Object Lock needs versioning, works per version, and in Compliance mode not even the root user can delete before the date."
---

## Why turn it on

Without versioning, an overwrite replaces the bytes and a delete removes them, for good. A buggy deploy that rewrites `images/logo.png` with an empty file, or a cleanup script with a wrong prefix, is then an incident. With **versioning** the bucket keeps every state of every key. The shop enables it on every bucket that holds data you cannot regenerate.

```
aws s3api put-bucket-versioning \
  --bucket shop-images-123456789012-eu-central-1-an --versioning-configuration Status=Enabled
aws s3api get-bucket-versioning --bucket shop-images-123456789012-eu-central-1-an
```

A bucket is in one of three states: **unversioned** (the default), **enabled** and **suspended**. You can go from unversioned to enabled and between enabled and suspended, but never back to unversioned. Objects written before you enabled versioning keep the version ID `null` and stay as they are. Suspending stops new versions (new writes get the `null` version, replacing an older `null`) but keeps all the versions that exist. After you first enable it, give the change about 15 minutes to spread before relying on it.

Every version is a **complete object**, not a diff, and billed in full. That is the cost of versioning: a 1 GB file overwritten daily is 30 GB after a month. The Lifecycle module has the rule that expires old versions, and it is not optional.

## Versions and delete markers

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 224" role="img" aria-label="Three states of one key in a versioned bucket. Left: after three uploads the key has versions v3, v2 and v1, and v3 is the current one. Middle: after a delete without a version ID, a delete marker is the newest entry and the current version, and v3, v2, v1 are still stored below it. Right: after the delete marker is deleted by its version ID, v3 is the current version again.">
    <defs><marker id="a1303-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="105" y="12">three uploads</text>
    <text class="edge-label" x="372" y="12">simple DELETE</text>
    <text class="edge-label" x="639" y="12">remove the marker by ID</text>
    <g class="node node--ok"><rect x="0" y="28" width="210" height="40" rx="6" /><text x="105" y="48">v3 (current)</text></g>
    <g class="node node--muted"><rect x="0" y="78" width="210" height="40" rx="6" /><text x="105" y="98">v2</text></g>
    <g class="node node--muted"><rect x="0" y="128" width="210" height="40" rx="6" /><text x="105" y="148">v1</text></g>
    <g class="node node--call"><rect x="267" y="28" width="210" height="40" rx="6" /><text x="372" y="48">delete marker</text></g>
    <g class="node node--muted"><rect x="267" y="78" width="210" height="40" rx="6" /><text x="372" y="98">v3</text></g>
    <g class="node node--muted"><rect x="267" y="128" width="210" height="40" rx="6" /><text x="372" y="148">v2</text></g>
    <g class="node node--muted"><rect x="267" y="178" width="210" height="40" rx="6" /><text x="372" y="198">v1</text></g>
    <g class="node node--ok"><rect x="534" y="28" width="210" height="40" rx="6" /><text x="639" y="48">v3 (current)</text></g>
    <g class="node node--muted"><rect x="534" y="78" width="210" height="40" rx="6" /><text x="639" y="98">v2</text></g>
    <g class="node node--muted"><rect x="534" y="128" width="210" height="40" rx="6" /><text x="639" y="148">v1</text></g>
    <path class="edge" d="M210 98H267" marker-end="url(#a1303-arrow)" />
    <path class="edge" d="M477 98H534" marker-end="url(#a1303-arrow)" />
  </svg>
  <figcaption>A plain GET on the middle state returns 404 with the header x-amz-delete-marker, yet nothing was erased</figcaption>
</figure>

The rules, for a versioned bucket:

| Action | What S3 does |
|---|---|
| `PutObject` on an existing key | adds a new version; the old one becomes **noncurrent** |
| `DeleteObject` without a version ID | adds a **delete marker** as the current version; the key looks deleted |
| `DeleteObject` with a version ID | deletes that version permanently, with no way back |
| `GetObject` without a version ID | returns the current version, or `404` if it is a delete marker |
| `GetObject` with the ID of a delete marker | `405 Method Not Allowed` |

A delete marker has no data and costs only the bytes of its key name. A marker with no versions left under it is an **expired** marker, and lifecycle can remove those for you.

### Finding, restoring and cleaning up

```
aws s3api list-object-versions \
  --bucket shop-images-123456789012-eu-central-1-an --prefix images/logo.png \
  --query '{Versions:Versions[].[VersionId,IsLatest,LastModified],Markers:DeleteMarkers[].[VersionId,IsLatest]}'
aws s3api delete-object \
  --bucket shop-images-123456789012-eu-central-1-an --key images/logo.png \
  --version-id MARKER-VERSION-ID
aws s3api copy-object \
  --bucket shop-images-123456789012-eu-central-1-an --key images/logo.png \
  --copy-source "shop-images-123456789012-eu-central-1-an/images/logo.png?versionId=OLD-VERSION-ID"
```

- **Undo a delete**: delete the marker by its version ID (second command). The newest real version is current again.
- **Roll back an overwrite**: copy the old version onto the same key (third command). That adds a new current version and keeps the whole history, which is the safer way. Deleting the bad current version by ID also works, but it destroys evidence and is the method that races with lifecycle rules, which are only eventually consistent.
- **Download an old version**: `aws s3api get-object --version-id ... --bucket ... --key ... outfile`.

Reading old versions and deleting them are separate permissions: `s3:GetObjectVersion`, `s3:DeleteObjectVersion` and `s3:ListBucketVersions`. A role that is allowed `s3:DeleteObject` alone can only add markers, which is exactly what you want an application to be able to do.

## Making the history hard to erase

Versioning protects against mistakes, but an attacker or a bad script with `s3:DeleteObjectVersion` removes versions as easily as objects. Close that door:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyCleanupRoleDeletesVersions",
      "Effect": "Deny",
      "Principal": "*",
      "Action": ["s3:DeleteObjectVersion", "s3:PutBucketVersioning"],
      "Resource": [
        "arn:aws:s3:::shop-images-123456789012-eu-central-1-an",
        "arn:aws:s3:::shop-images-123456789012-eu-central-1-an/*"
      ],
      "Condition": {
        "StringNotEquals": { "aws:PrincipalArn": "arn:aws:iam::123456789012:role/shop-s3-cleanup" }
      }
    }
  ]
}
```

A bucket policy cannot stop **lifecycle** from deleting versions, even a policy that denies everything, because lifecycle is an S3 internal action. That is why the lifecycle configuration itself is something to protect with `s3:PutLifecycleConfiguration` permissions.

**MFA delete** is an older, narrower guard: with it on, deleting a version or changing the versioning state needs the root user's MFA code on every call. It can be turned on only by the root user with the CLI or API (not the console), and it does not work with lifecycle rules. Most teams choose Object Lock and a restricted role instead.

Versioning is also not a backup. It lives in the same bucket, the same account and the same Region. For the data that matters, add replication to another account and Region (Replication module) or AWS Backup for S3 (the Backup module of the EBS, EFS and backups section).

## Object Lock: write once, read many

**Object Lock** makes object versions immutable for a period, or until you release them. Regulations call this WORM storage; for you it is also the best defence against ransomware and against a stolen admin credential. It needs versioning, and it protects a **specific version**: a new upload still creates a new version, and a simple delete still adds a marker on top. What the lock blocks is deleting or overwriting the locked version.

| Control | What it does | Who can undo it |
|---|---|---|
| **Retention, Governance mode** | version is locked until a retain-until date | principals with `s3:BypassGovernanceRetention` who send the bypass header (`--bypass-governance-retention` in the CLI) |
| **Retention, Compliance mode** | the same, but the date cannot be shortened and the mode cannot be changed | nobody, not even the root user; the only way out before the date is closing the account |
| **Legal hold** | locked until someone removes the hold; independent of any retention | principals with `s3:PutObjectLegalHold` |

A retention can be set per version or as a **default retention** on the bucket (a number of days or years). An explicit setting on the upload overrides the default, and a retention can only be extended. Newer buckets also support a **variable retention** (an event hold plus a duration) for when the end date is unknown at upload time, for example "keep for a year after the account closes".

```
aws s3api create-bucket \
  --bucket shop-audit-123456789012-eu-central-1-an --bucket-namespace account-regional \
  --region eu-central-1 --create-bucket-configuration LocationConstraint=eu-central-1 \
  --object-lock-enabled-for-bucket
aws s3api put-object-lock-configuration \
  --bucket shop-audit-123456789012-eu-central-1-an --object-lock-configuration file://lock.json
```

```json
{
  "ObjectLockEnabled": "Enabled",
  "Rule": { "DefaultRetention": { "Mode": "GOVERNANCE", "Days": 30 } }
}
```

Object Lock cannot work without versioning, so enable both explicitly in your template. You can turn Object Lock on for an existing bucket, but you can never turn it off or suspend versioning again. Lifecycle does not expire locked versions, replication needs Object Lock on the destination too, and a bucket with Object Lock cannot be the target of server access logs. Start with Governance mode and a short default, test the process, and move to Compliance only when a rule requires it, because a wrong Compliance date cannot be fixed and you pay for the storage until it passes.

> **Key idea:** Versioning turns deletes and overwrites into new versions you can undo, so enable it for data you cannot rebuild, restrict who may delete versions, expire old ones with lifecycle, and add Object Lock where the data must be immutable.

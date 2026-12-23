---
title: "Audit archive"
order: 3
level: audit-and-cost
summary: "One organization trail into a log archive bucket, the bucket policy that makes it safe, log file validation with validate-logs, protecting the evidence and the state of CloudTrail Lake."
topics: ["organization trail", "log archive", "validate-logs", "CloudTrail Lake"]
takeaways:
  - "An organization trail is made once in the management account and applies to every member account, which cannot change it."
  - "Write the logs to a bucket in a separate log archive account, and scope its policy with `aws:SourceArn` to your trail."
  - "Log file validation adds hourly signed digest files that validate-logs checks; organization trails also need --account-id."
  - "Validation fails with `INVALID` for a modified or missing log file, and it only covers files the digests list."
  - "CloudTrail Lake closed to new customers on 31 May 2026; trails, Insights and existing data stores are unaffected."
---

## One trail for the whole organization

With ten accounts, ten separate trails mean ten buckets to secure, ten configurations to keep identical, and a gap whenever someone creates account eleven. An **organization trail** fixes this: it is one trail that logs every account in the AWS Organization, and it covers new accounts automatically.

| Property | Behavior |
|---|---|
| Who creates it | the management account, or a **delegated administrator** for CloudTrail (see the Delegated admins module) |
| What it covers | the management account and every member account, in all enabled Regions if it is multi-Region (the console always makes it multi-Region) |
| In member accounts | a copy with the same name appears in each; members can see it but cannot change, stop or delete it |
| New accounts | the trail and a service-linked role (`AWSServiceRoleForCloudTrail`) arrive when the account joins; the copy goes away when it leaves, but the logs already written stay |
| Who reads the logs | by default only the management account, through the bucket; members get nothing unless you grant it |
| Opt-in Regions | a multi-Region trail whose home Region is an opt-in Region covers only accounts that enabled that Region; pick a default Region as home |

Two steps before the first trail: all features must be on in the organization, and CloudTrail must be a trusted service.

```
aws organizations enable-aws-service-access --service-principal cloudtrail.amazonaws.com
aws cloudtrail create-trail --name shop-org-trail --s3-bucket-name shop-audit-archive --is-organization-trail --is-multi-region-trail --enable-log-file-validation
aws cloudtrail start-logging --name shop-org-trail
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 218" role="img" aria-label="The shop organization trail is created once in the management account. A copy of it runs in each member account: shop-prod, shop-staging and shop-dev. All of them deliver log files and digest files to one S3 bucket in the log archive account, under a folder named after the organization ID and then the account ID.">
    <defs><marker id="a1903-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="210" height="40" rx="6" /><text x="106" y="21">management account</text></g>
    <g class="node node--proc"><rect x="1" y="61" width="210" height="40" rx="6" /><text x="106" y="81">shop-prod</text></g>
    <g class="node node--proc"><rect x="1" y="111" width="210" height="40" rx="6" /><text x="106" y="131">shop-staging</text></g>
    <g class="node node--proc"><rect x="1" y="161" width="210" height="40" rx="6" /><text x="106" y="181">shop-dev</text></g>
    <path class="edge" d="M211 21L331 91" marker-end="url(#a1903-head)" />
    <path class="edge" d="M211 81L331 101" marker-end="url(#a1903-head)" />
    <path class="edge" d="M211 131H331" marker-end="url(#a1903-head)" />
    <path class="edge" d="M211 181L331 141" marker-end="url(#a1903-head)" />
    <g class="node node--ok"><rect x="331" y="61" width="428" height="100" rx="8" /><text x="545" y="85">log archive account</text><text x="545" y="111">bucket shop-audit-archive</text><text x="545" y="137">AWSLogs/o-exampleorgid/ACCOUNT/</text></g>
    <text class="edge-label" x="270" y="12">trail copies</text>
  </svg>
  <figcaption>The organization trail is defined once and every account delivers to one bucket that only the log archive account owns</figcaption>
</figure>

The bucket sits in the **log archive** account from the [OU layout]({{ site.baseurl }}{% link _aws/05-02-ou-layout.md %}) module, not in the management account and not next to workloads. Keys are `AWSLogs/<organization-id>/<account-id>/CloudTrail/<region>/<date>/`, so you can grant a team the prefix of its own account.

## The bucket policy

CloudTrail is a service principal, so the bucket policy names it and then restricts it to your trail with `aws:SourceArn` (the confused-deputy guard from the [Cross-account]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %}) module). An organization trail needs three statements: a read of the bucket ACL, writes for the management account's own logs, and writes for the whole organization.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CloudTrailAclCheck",
      "Effect": "Allow",
      "Principal": { "Service": "cloudtrail.amazonaws.com" },
      "Action": "s3:GetBucketAcl",
      "Resource": "arn:aws:s3:::shop-audit-archive",
      "Condition": {
        "StringEquals": { "aws:SourceArn": "arn:aws:cloudtrail:eu-central-1:123456789012:trail/shop-org-trail" }
      }
    },
    {
      "Sid": "CloudTrailWriteManagement",
      "Effect": "Allow",
      "Principal": { "Service": "cloudtrail.amazonaws.com" },
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::shop-audit-archive/AWSLogs/123456789012/*",
      "Condition": {
        "StringEquals": {
          "s3:x-amz-acl": "bucket-owner-full-control",
          "aws:SourceArn": "arn:aws:cloudtrail:eu-central-1:123456789012:trail/shop-org-trail"
        }
      }
    },
    {
      "Sid": "CloudTrailWriteOrganization",
      "Effect": "Allow",
      "Principal": { "Service": "cloudtrail.amazonaws.com" },
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::shop-audit-archive/AWSLogs/o-exampleorgid/*",
      "Condition": {
        "StringEquals": {
          "s3:x-amz-acl": "bucket-owner-full-control",
          "aws:SourceArn": "arn:aws:cloudtrail:eu-central-1:123456789012:trail/shop-org-trail"
        }
      }
    }
  ]
}
```

`123456789012` is the management account that owns the trail and `o-exampleorgid` the organization ID. A bucket that encrypts with SSE-KMS also needs a key policy that lets CloudTrail use the key. If you change a trail from organization to account level, the second statement keeps it writing.

## Protect the evidence

An intruder with admin rights does two things: stop the recording and edit the record. Close both.

| Threat | Control |
|---|---|
| Stop or delete a trail in a member account | the organization trail cannot be changed by members; an SCP that denies `cloudtrail:StopLogging`, `DeleteTrail`, `UpdateTrail` and `PutEventSelectors` also protects any trails they create themselves (the [Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}) module); SCPs do not apply to the management account, so keep its use rare |
| Delete or overwrite log files | the bucket is in a separate account with a tiny set of principals; turn on S3 versioning; for hard guarantees use Object Lock (the [Versioning]({{ site.baseurl }}{% link _aws/13-03-versioning.md %}) module) |
| Edit a log file without being noticed | log file validation |
| Read logs you should not see | SSE-KMS with a key policy limited to the audit role; read-only roles; no wide `AWSCloudTrail_FullAccess` |
| Logs piling up forever | S3 lifecycle rules (the [Lifecycle rules]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %}) module): the default is to keep files until you delete them, so decide on a retention and a cheaper storage class |
| Trails quietly missing from an account | the AWS Config rule `multi-region-cloud-trail-enabled` flags accounts without a multi-Region trail (next two modules) |

S3 MFA delete cannot be used together with lifecycle rules, so for a bucket that needs both, rely on Object Lock and versioning instead.

## Log file validation

With `--enable-log-file-validation`, CloudTrail hashes every log file it delivers and, every hour, writes a **digest file** that lists the files of the last hour with their hashes. The digest is signed with SHA-256 and RSA, using a key pair that CloudTrail manages (a different pair per Region), and each digest carries the signature of the previous one. That chain lets you prove a file is unchanged, and also prove that a stretch of time has no files at all. Digests go in the same bucket, in their own folder.

```
aws cloudtrail validate-logs --trail-arn arn:aws:cloudtrail:eu-central-1:123456789012:trail/shop-org-trail --account-id 210987654321 --start-time 2026-12-01T00:00:00Z --end-time 2026-12-02T00:00:00Z --region eu-central-1
```

| Option | Notes |
|---|---|
| `--trail-arn`, `--start-time` | required; times are UTC; `--end-time` defaults to now |
| `--account-id` | required for an organization trail: one member account per run |
| `--s3-bucket`, `--s3-prefix` | only when the trail's bucket or prefix changed during the range |
| `--verbose` | one line per file instead of only failures |
| `--region` | validation is per Region, so run it for each Region you care about |

The command starts at the newest digest, checks its signature, checks every log file it names, then walks back digest by digest. The caller needs `ListBucket`, `GetObject` and `GetBucketLocation` on the bucket, and the files must still sit where CloudTrail wrote them: copies on a laptop cannot be checked with the CLI.

| Message | Meaning |
|---|---|
| `valid` (verbose only) | the digest or log file is untouched |
| `INVALID: hash value doesn't match` | the log file changed after delivery |
| `INVALID: not found` | a digest or log file that should exist is gone |
| `INVALID: signature verification failed` | the digest itself was altered, so the files it lists cannot be trusted |
| `INVALID: has been moved from its original location` | the object is not at the path its digest records |

Only files named in a digest are checked, so a forged extra file is not "invalid", it is simply unlisted. Run validation on a schedule from the audit account, not only during an incident.

## Reading the archive

For a one-off look, download a day and filter with `jq`:

```
aws s3 cp s3://shop-audit-archive/AWSLogs/o-exampleorgid/210987654321/CloudTrail/eu-central-1/2026/12/01/ ./logs --recursive
zcat logs/*.json.gz | jq -r '.Records[] | select(.errorCode != null) | [.eventTime, .eventName, .userIdentity.arn, .errorCode] | @tsv'
```

For anything larger, put Amazon Athena over the bucket: files are plain JSON, so SQL over a day or a month is cheaper than writing parsers.

## CloudTrail Lake

**CloudTrail Lake** stores events in an **event data store** and lets you run SQL on them without moving files; it also offers dashboards and can hold events from outside AWS. AWS closed it to new customers on 31 May 2026. Customers who already use it can continue: an organization event data store keeps covering new member accounts and Regions, while account-level stores do not extend to accounts added later. CloudTrail trails, Insights and aggregated events are not affected. The docs point new users to CloudWatch for similar capabilities, so for a new setup choose a trail plus Athena or CloudWatch Logs.

> **Key idea:** Run one multi-Region organization trail into a locked-down bucket in the log archive account with validation on; protect it with an SCP and a separate account, and check it with `validate-logs`.

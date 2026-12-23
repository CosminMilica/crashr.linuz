---
title: "Trails"
order: 2
level: audit-and-cost
summary: "Creating a multi-Region trail that keeps events in S3, what it costs, and turning on data events with advanced event selectors without paying for noise."
topics: ["trail", "advanced event selectors", "data events", "multi-Region"]
takeaways:
  - "Create one multi-Region trail per account; the CLI makes single-Region trails unless you add `--is-multi-region-trail`."
  - "The first copy of management events per Region is free; a second trail, or any data event, is billed."
  - "Advanced event selectors replace the old list, so keep the Management selector or management logging stops."
  - "Scope data events with `resources.ARN`, `readOnly` and `eventName` instead of logging every S3 call."
  - "A trail delivers about 5 minutes after the call, and a trail that cannot write to its bucket keeps retrying for 30 days, billed."
---

## From 90 days to a record you keep

Event history forgets after 90 days and has no data events. A **trail** is a saved configuration that tells CloudTrail to deliver events to an S3 bucket you own, where they stay as long as the bucket's lifecycle rules allow. Every account that matters should have one. The [Event history]({{ site.baseurl }}{% link _aws/19-01-event-history.md %}) module is what you read in an incident, and a trail is what makes that possible after day 90.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="A multi-Region trail collects events from every enabled Region. It delivers compressed JSON log files and hourly digest files to an S3 bucket. It can also send the same events to a CloudWatch Logs log group for metric filters and alarms, to EventBridge for rules, and send an SNS message when a log file is delivered.">
    <defs><marker id="a1902-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="21" width="170" height="40" rx="6" /><text x="86" y="41">eu-central-1</text></g>
    <g class="node node--muted"><rect x="1" y="101" width="170" height="40" rx="6" /><text x="86" y="121">us-east-1</text></g>
    <g class="node node--muted"><rect x="1" y="181" width="170" height="40" rx="6" /><text x="86" y="201">other Regions</text></g>
    <path class="edge" d="M171 41L231 105" marker-end="url(#a1902-head)" />
    <path class="edge" d="M171 121H231" marker-end="url(#a1902-head)" />
    <path class="edge" d="M171 201L231 137" marker-end="url(#a1902-head)" />
    <g class="node node--call"><rect x="231" y="91" width="170" height="60" rx="6" /><text x="316" y="113">shop-trail</text><text x="316" y="135">multi-Region</text></g>
    <path class="edge" d="M401 105L471 41" marker-end="url(#a1902-head)" />
    <path class="edge" d="M401 121H471" marker-end="url(#a1902-head)" />
    <path class="edge" d="M401 137L471 201" marker-end="url(#a1902-head)" />
    <g class="node node--ok"><rect x="471" y="1" width="288" height="60" rx="6" /><text x="615" y="23">S3 bucket</text><text x="615" y="45">logs + digest files</text></g>
    <g class="node node--proc"><rect x="471" y="91" width="288" height="60" rx="6" /><text x="615" y="113">CloudWatch Logs</text><text x="615" y="135">metric filters, alarms</text></g>
    <g class="node node--muted"><rect x="471" y="181" width="288" height="60" rx="6" /><text x="615" y="203">EventBridge, SNS</text><text x="615" y="225">rules, delivery notices</text></g>
  </svg>
  <figcaption>One multi-Region trail gathers every enabled Region into one bucket, and can fan the same events out to alarms and rules</figcaption>
</figure>

## Creating one

The bucket must exist first and have a policy that lets `cloudtrail.amazonaws.com` write to it (the [Audit archive]({{ site.baseurl }}{% link _aws/19-03-audit-archive.md %}) module shows the policy). Then three commands:

```
aws cloudtrail create-trail --name shop-trail --s3-bucket-name shop-audit-logs --is-multi-region-trail --enable-log-file-validation
aws cloudtrail start-logging --name shop-trail
aws cloudtrail get-trail-status --name shop-trail
```

In the status output look at `IsLogging` (must be `true`), `LatestDeliveryTime` and `LatestDeliveryError`. An empty error and a recent delivery time mean the trail works.

| Option of `create-trail` | What it does | Use it when |
|---|---|---|
| `--is-multi-region-trail` | records every enabled Region and keeps new Regions covered | always; a trail that covers one Region misses the Region an attacker picks |
| `--include-global-service-events` | adds IAM, STS and CloudFront events (always on for a multi-Region trail) | a single-Region trail must see IAM changes |
| `--enable-log-file-validation` | writes hourly signed digest files | always; the next module explains it |
| `--kms-key-id` | encrypts log files with your KMS key | you need to control who can decrypt the logs |
| `--s3-key-prefix` | puts files under a prefix in the bucket | the bucket holds other data too |
| `--cloud-watch-logs-log-group-arn` and `--cloud-watch-logs-role-arn` | also sends events to a log group | you want alarms on events such as root sign-ins |
| `--sns-topic-name` | notifies you of each log file delivered | a downstream job processes files; most teams skip it |
| `--is-organization-trail` | covers every account in the organization | you run more than one account (next module) |

A multi-Region trail shows up in every Region, but you can change it only in its **home Region**, the one where you created it. Files land in the bucket under a predictable key:

```
shop-audit-logs/AWSLogs/123456789012/CloudTrail/eu-central-1/2026/12/01/123456789012_CloudTrail_eu-central-1_20261201T0910Z_Mu0KsOhtH1ar15ZZ.json.gz
```

The file name holds the account, Region and the delivery minute in UTC. A file delivered at 09:10 can hold events written earlier, so search by a wider window than the minute you care about. Insights events and network activity events go under their own folder names (`CloudTrail-Insight`, `CloudTrail-NetworkActivity`).

> **Note:** Delivery averages about 5 minutes after the call, with no guarantee. If the bucket cannot be written (wrong policy, deleted bucket), CloudTrail keeps retrying for 30 days and those attempts are billed. Check `LatestDeliveryError` after any bucket change, and delete a trail you no longer want.

## What a trail costs

Cost is the main reason teams under-log, so know its shape.

| Item | Billed? |
|---|---|
| First copy of management events in a Region | free (you still pay for the S3 storage) |
| Second trail logging the same management events in that Region | yes, per event |
| A multi-Region trail plus a single-Region trail in one Region | the single-Region trail is the second copy |
| Data events | always, per event, including the first copy |
| Insights events | yes, separately for trails and for data stores |
| KMS key for the log files | KMS requests |

Two details matter in practice. With SSE-KMS on your buckets, every S3 call that touches an encrypted object makes KMS calls, and those are management events: the trail console offers **Exclude AWS KMS events** to drop them from the trail (Event history keeps them anyway). And an organization trail is copied into every member account, so a member that adds its own trail for the same management events pays for a second copy.

The rule of thumb: **one multi-Region management trail per account (or one organization trail), plus extra trails only for a specific reason** such as a different audience or retention.

## Data events and selectors

Data events are off because they are huge: an S3 bucket serving images makes a `GetObject` per download. You choose which resource types and which calls to log with **advanced event selectors**, a list of named selectors, each a set of field conditions.

| Field | Operators | Use it to |
|---|---|---|
| `eventCategory` | `Equals` | choose `Management` or `Data` (required) |
| `resources.type` | `Equals` | choose the kind of data event, for example `AWS::S3::Object`, `AWS::Lambda::Function`, `AWS::DynamoDB::Table` (required for data) |
| `resources.ARN` | `Equals`, `StartsWith`, `EndsWith` and their `Not` forms | limit to a bucket or a prefix; use `StartsWith` with the bucket ARN and a trailing `/` for all its objects |
| `readOnly` | `Equals` | log only writes (`false`) or only reads (`true`) |
| `eventName` | the same string operators | include or exclude specific calls |
| `userIdentity.arn`, `eventSource`, `sessionCredentialFromConsole` | | include or exclude callers, services or console sessions |

For the shop, the useful question is "who deleted or replaced an image?", so log **writes** on the images bucket only. Save this as `shop-selectors.json`:

```json
[
  {
    "Name": "Management events",
    "FieldSelectors": [
      { "Field": "eventCategory", "Equals": ["Management"] }
    ]
  },
  {
    "Name": "Shop images: writes and deletes",
    "FieldSelectors": [
      { "Field": "eventCategory", "Equals": ["Data"] },
      { "Field": "resources.type", "Equals": ["AWS::S3::Object"] },
      { "Field": "resources.ARN", "StartsWith": ["arn:aws:s3:::shop-images-123456789012/"] },
      { "Field": "readOnly", "Equals": ["false"] }
    ]
  }
]
```

```
aws cloudtrail get-event-selectors --trail-name shop-trail
aws cloudtrail put-event-selectors --trail-name shop-trail --advanced-event-selectors file://shop-selectors.json
```

> **Note:** `put-event-selectors` replaces the trail's whole list. The first selector above is what a new trail has by default; leave it out and the trail stops logging management events. Run `get-event-selectors` first and copy what is there.

Other tuning moves:

- Exclude noisy callers with `userIdentity.arn` and `NotEquals`, for example a health checker that reads one object every second.
- If the trail logs S3 data events for its own log bucket, each log delivery is itself a `PutObject` event, which creates another. Set the trail's **recursive logging** off to suppress these, or keep the log bucket out of the selector with a `NotStartsWith` condition on `resources.ARN`.
- Basic selectors (the older style) only handle S3, Lambda and DynamoDB data events and cannot filter by call. Do not mix the two styles on one trail: moving to advanced selectors overwrites the basic ones.
- **Network activity events** use the same selector syntax with `eventCategory` set to `NetworkActivity`, and you filter them by `vpcEndpointId` and `errorCode`. They are the way to see denied calls at an endpoint.

> **Key idea:** A multi-Region trail with log file validation in every account is the baseline; keep it to one copy of management events and turn on data events only for chosen buckets and writes, remembering that selectors replace the old list.

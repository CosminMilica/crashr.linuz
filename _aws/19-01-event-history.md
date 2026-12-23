---
title: "Event history"
order: 1
level: audit-and-cost
summary: "What CloudTrail records, the four kinds of events, the free 90-day Event history and how to read one event record to answer who did what, when and from where."
topics: ["CloudTrail", "Event history", "lookup-events", "userIdentity"]
takeaways:
  - "CloudTrail records API calls as events; management events are on by default, data, network and Insights events are opt-in."
  - "Event history is free and needs no setup, but it keeps only 90 days of management events, per Region."
  - "`lookup-events` takes one attribute per call and is limited to two requests per second per Region."
  - "In a record, `userIdentity` says who, `eventName` what, `sourceIPAddress` where from and `errorCode` whether it failed."
  - "For an assumed role, the session name at the end of `userIdentity.arn` names the person or job that acted."
---

## What CloudTrail records

Something in your account changed: a security group lost a rule, a bucket policy was replaced, an instance disappeared. **CloudTrail** is the service that can tell you who did it. It records calls to the AWS API as **events**: the console, the CLI, the SDKs and AWS services acting for you all make API calls, so all of them leave a record. It also records a few events that are not API calls, such as a console sign-in.

There are four kinds of event, and only the first is on by default.

| Kind | What it covers | Examples | Default |
|---|---|---|---|
| **Management** | control plane: creating, changing and deleting resources, plus sign-ins | `RunInstances`, `AttachRolePolicy`, `CreateSubnet`, `ConsoleLogin` | on |
| **Data** | data plane: work done on the data inside a resource | S3 `GetObject`, Lambda `Invoke`, DynamoDB `PutItem` | off, billed per event |
| **Network activity** | API calls made through your VPC endpoints, including denied ones | an S3 call through a gateway endpoint | off |
| **Insights** | unusual rates of write calls or of API errors compared to your normal baseline | a burst of `TerminateInstances` | off, billed separately |

Management events split into **read** events (`DescribeSecurityGroups`: they change nothing) and **write** events (`RunInstances`, `TerminateInstances`). An audit usually cares about write events first.

## Where events go

Every event is recorded once. What you keep depends on where you send it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 218" role="img" aria-label="An API call from the console, CLI, an SDK or an AWS service is recorded by CloudTrail. CloudTrail feeds three places. Event history needs no setup and keeps 90 days of management events. A trail delivers log files to an S3 bucket and optionally to CloudWatch Logs and EventBridge, and keeps them as long as you choose. A CloudTrail Lake event data store keeps events for SQL queries and is closed to new customers.">
    <defs><marker id="a1901-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="87" width="150" height="40" rx="6" /><text x="76" y="107">API call</text></g>
    <path class="edge" d="M151 107H201" marker-end="url(#a1901-head)" />
    <g class="node node--call"><rect x="201" y="87" width="150" height="40" rx="6" /><text x="276" y="107">CloudTrail</text></g>
    <path class="edge" d="M351 100L421 36" marker-end="url(#a1901-head)" />
    <path class="edge" d="M351 107H421" marker-end="url(#a1901-head)" />
    <path class="edge" d="M351 114L421 178" marker-end="url(#a1901-head)" />
    <g class="node node--ok"><rect x="421" y="1" width="338" height="68" rx="6" /><text x="590" y="25">Event history</text><text x="590" y="51">no setup, 90 days</text></g>
    <g class="node node--proc"><rect x="421" y="79" width="338" height="56" rx="6" /><text x="590" y="99">trail: S3, CloudWatch Logs</text><text x="590" y="121">kept as long as you choose</text></g>
    <g class="node node--muted"><rect x="421" y="145" width="338" height="68" rx="6" /><text x="590" y="169">Lake event data store</text><text x="590" y="195">SQL, closed to new customers</text></g>
  </svg>
  <figcaption>One recording, three destinations: Event history for the last 90 days, a trail for the long-term archive, Lake for SQL queries</figcaption>
</figure>

| Destination | Setup | Keeps | Covers |
|---|---|---|---|
| **Event history** | none, on in every account | 90 days | management events only, in the Region where they happened |
| **Trail** | you create it (the Trails module) | as long as the S3 bucket keeps files | management, data, network activity and Insights events |
| **Event data store (Lake)** | you create it | the retention you choose | the same, queried with SQL |

Event history is separate from trails: it is not affected by any trail or data store you create or delete. Viewing it costs nothing. It cannot hide events either: excluding KMS or RDS Data API events from a trail does not remove them from Event history.

Global services are recorded in a Region too. Events of IAM, STS and CloudFront are logged in `us-east-1` for most calls, so when you look for "who changed this IAM policy", look in that Region, whichever Region your workload runs in.

## Searching Event history

```
aws cloudtrail lookup-events --max-items 10
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteSecurityGroup
aws cloudtrail lookup-events --lookup-attributes AttributeKey=ResourceName,AttributeValue=sg-0abc123def456789a
aws cloudtrail lookup-events --lookup-attributes AttributeKey=ReadOnly,AttributeValue=false --start-time 2026-12-01T00:00:00Z --end-time 2026-12-02T00:00:00Z
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin --query "Events[].[EventTime,Username]" --output table
```

| Rule | Detail |
|---|---|
| One attribute per call | `EventId`, `EventName`, `EventSource`, `ReadOnly`, `ResourceName`, `ResourceType`, `Username` or `AccessKeyId`; values are case sensitive |
| Narrow by time | `--start-time` and `--end-time` cut the result before you filter by hand |
| Per Region | the command shows events of the Region you call; set `--region` |
| Rate limit | two requests per second per account per Region; a loop over many accounts needs a pause |
| Output | each event is a small wrapper (`EventId`, `EventName`, `Username`, `EventTime`, `Resources`) with the full record as a JSON string in `CloudTrailEvent` |

To see the full record of one event, pull that string out and parse it:

```
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteSecurityGroup --max-items 1 --query "Events[0].CloudTrailEvent" --output text | jq .
```

When you start from a resource ("who deleted `sg-0abc123def456789a`?"), use `ResourceName`. When you start from a credential ("what did this leaked key do?"), use `AccessKeyId`. The second is the first command to run in a key-leak incident, and it works for the last 90 days with no preparation.

## Reading an event record

Whatever the destination, the record has the same fields. Five of them answer almost every audit question.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>userIdentity</code><small>who</small></span>
    <span class="part part--2"><code>eventName</code><small>what</small></span>
    <span class="part part--3"><code>requestParameters</code><small>on which resource</small></span>
    <span class="part part--4"><code>sourceIPAddress</code><small>from where</small></span>
    <span class="part part--plain"><code>errorCode</code><small>did it fail</small></span>
  </div>
  <figcaption>Five fields that answer who, what, on which resource, from where and with what result</figcaption>
</figure>

A trimmed record of the shop's deploy role stopping a test instance:

```json
{
  "eventVersion": "1.08",
  "userIdentity": {
    "type": "AssumedRole",
    "principalId": "AROAEXAMPLEEXAMPLE1234:jenkins-build-412",
    "arn": "arn:aws:sts::123456789012:assumed-role/shop-deploy/jenkins-build-412",
    "accountId": "123456789012",
    "sessionContext": {
      "sessionIssuer": {
        "type": "Role",
        "arn": "arn:aws:iam::123456789012:role/shop-deploy",
        "userName": "shop-deploy"
      },
      "attributes": { "mfaAuthenticated": "false" }
    }
  },
  "eventTime": "2026-12-01T09:14:22Z",
  "eventSource": "ec2.amazonaws.com",
  "eventName": "StopInstances",
  "awsRegion": "eu-central-1",
  "sourceIPAddress": "192.0.2.10",
  "userAgent": "aws-cli/2",
  "requestParameters": { "instancesSet": { "items": [ { "instanceId": "i-0abc123def456789a" } ] } },
  "eventType": "AwsApiCall",
  "readOnly": false,
  "managementEvent": true,
  "recipientAccountId": "123456789012",
  "eventCategory": "Management"
}
```

| Field | Tells you | Notes |
|---|---|---|
| `userIdentity.type` | the kind of caller | `Root`, `IAMUser`, `AssumedRole`, `FederatedUser`, `AWSAccount`, `AWSService`, `IdentityCenterUser` |
| `userIdentity.arn` | the exact caller | for a role it ends with the **session name** you chose when you assumed the role |
| `sessionContext.sessionIssuer` | the role or user behind a temporary session | the stable name to group by |
| `eventSource`, `eventName` | the service and the API | the name matches the API action, `ec2.amazonaws.com` plus `StopInstances` |
| `awsRegion`, `sourceIPAddress`, `userAgent` | where and with what tool | for calls made by AWS itself, the address is a DNS name or `AWS Internal` and the agent is the calling service |
| `requestParameters` | the arguments of the call | capped at 100 KB; a larger one is left out |
| `responseElements` | what came back for write calls | `null` for read calls |
| `errorCode`, `errorMessage` | present only when the call failed | `AccessDenied` and similar |
| `readOnly`, `managementEvent`, `eventCategory` | the kind of event | filter on these in a trail |
| `recipientAccountId` | the account that received the event | a cross-account call logs one event in each account |

Four habits make records quick to read.

- **Look at the session name first.** A role shared by a pipeline and fifty people is useless in an audit unless every session carries a name. A name such as `jenkins-build-412` points to one build; see the [Temporary credentials]({{ site.baseurl }}{% link _aws/04-01-temporary-credentials.md %}) and [Cross-account]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %}) modules for how to set it.
- **Read the failures too.** A burst of `AccessDenied` from one identity is either a broken deploy or someone probing. The [Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}) module shows how to tell which policy type denied the call.
- **Follow a chain.** When a CloudFormation stack or an Auto Scaling group calls other services, the records show that service as the caller (`invokedBy` in `userIdentity`). The human is in the first call of the chain.
- **Time is UTC.** `eventTime` is always UTC, and a trail delivers a record about 5 minutes after the call, not at once.

> **Note:** Event history shows nothing for a resource whose creation happened more than 90 days ago, and nothing at all for data events. "Who deleted that file last month?" needs a trail with data events turned on **before** the deletion.

> **Key idea:** CloudTrail turns every API call into an event; Event history gives you the last 90 days of management events for free, and the `userIdentity`, `eventName`, `sourceIPAddress` and `errorCode` fields answer who, what, from where and whether it worked.

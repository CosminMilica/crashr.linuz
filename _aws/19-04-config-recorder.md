---
title: "Config recorder"
order: 4
level: audit-and-cost
summary: "AWS Config as a time machine for resource settings: the recorder, delivery channel and configuration items, setting them up, controlling the recording bill, querying inventory and aggregating accounts."
topics: ["AWS Config", "configuration recorder", "configuration item", "aggregator"]
takeaways:
  - "CloudTrail says who made a call; Config says what a resource looked like before and after, and which resources exist now."
  - "A recorder writes a configuration item on each change; a delivery channel sends history to S3 and optionally SNS."
  - "You get one customer managed recorder and one delivery channel per account and Region."
  - "Recording bills per change recorded, so exclude churny types, use DAILY frequency or isolate ephemeral workloads."
  - "select-resource-config runs SQL-like queries on current state; an aggregator gives a read-only multi-account view."
---

## Two tools, two questions

[CloudTrail]({{ site.baseurl }}{% link _aws/19-01-event-history.md %}) records **calls**. It cannot tell you what a security group allowed last Tuesday, or list every volume that nobody uses today. **AWS Config** records **state**: it keeps the configuration of supported resources over time, relates them to each other, and can judge them against rules (the next module).

| Question | Tool |
|---|---|
| Who deleted this security group, and from which IP? | CloudTrail |
| What rules did this security group have last Tuesday? | Config history |
| Which EBS volumes are not attached to anything right now? | Config query |
| Which buckets are not encrypted, in every account? | Config rule plus aggregator |
| Is a trail enabled in every account? | Config rule |

The two work as a pair. A configuration item's own `relatedEvents` field is empty in current versions, so you go from a Config change to its author with CloudTrail `lookup-events` on the resource ID.

## The parts

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 188" role="img" aria-label="AWS Config discovers resources in the account, the configuration recorder turns each change into a configuration item, and the delivery channel sends them to three places: history files and snapshots in an S3 bucket, a configuration stream in an SNS topic, and the rules that evaluate each item. Rule results show as compliant or noncompliant.">
    <defs><marker id="a1904-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="61" width="150" height="50" rx="6" /><text x="76" y="81">resources</text><text x="76" y="101">EC2, S3, SG...</text></g>
    <path class="edge" d="M151 86H191" marker-end="url(#a1904-head)" />
    <g class="node node--call"><rect x="191" y="61" width="150" height="50" rx="6" /><text x="266" y="81">recorder</text><text x="266" y="101">one per Region</text></g>
    <path class="edge" d="M341 86H381" marker-end="url(#a1904-head)" />
    <g class="node node--call"><rect x="381" y="61" width="150" height="50" rx="6" /><text x="456" y="81">config item</text><text x="456" y="101">point in time</text></g>
    <path class="edge" d="M531 78L571 36" marker-end="url(#a1904-head)" />
    <path class="edge" d="M531 86H571" marker-end="url(#a1904-head)" />
    <path class="edge" d="M531 94L571 142" marker-end="url(#a1904-head)" />
    <g class="node node--ok"><rect x="571" y="1" width="188" height="50" rx="6" /><text x="665" y="21">S3 bucket</text><text x="665" y="41">history, snapshots</text></g>
    <g class="node node--muted"><rect x="571" y="61" width="188" height="50" rx="6" /><text x="665" y="81">SNS topic</text><text x="665" y="101">change stream</text></g>
    <g class="node node--proc"><rect x="571" y="121" width="188" height="50" rx="6" /><text x="665" y="141">rules</text><text x="665" y="161">compliant or not</text></g>
  </svg>
  <figcaption>The recorder turns each change into a configuration item, and the delivery channel fans it out to storage, notifications and rules</figcaption>
</figure>

| Part | What it is |
|---|---|
| **Configuration recorder** | the switch and the scope: which resource types to record, how often, with which IAM role. One customer managed recorder per account per Region (a few AWS services run service-linked recorders of their own) |
| **Configuration item (CI)** | a point-in-time record of one resource: metadata, attributes (ID, ARN, tags, AZ), relationships (volume attached to instance attached to security group) and the current configuration as the service's `Describe` call returns it |
| **Configuration history** | all CIs of one resource over time; S3 receives a history file per resource type about every six hours, only if something changed |
| **Configuration snapshot** | the CIs of every recorded resource at one moment, delivered on request |
| **Configuration stream** | the CIs as they happen, sent to an SNS topic within minutes |
| **Delivery channel** | where the above go: an S3 bucket for history and snapshots and an SNS topic for the stream; one per account per Region |

Config finds changes by calling the services' `Describe` and `List` APIs and by looking again at the configuration from time to time, so it also catches changes that did not come through the API. Recording is best effort and sometimes late.

## Setting it up

You need an IAM role that Config can assume, an S3 bucket with a policy that lets Config write, and an SNS topic for notifications. Two calls create the pieces and a third starts recording.

```json
{
  "name": "default",
  "roleARN": "arn:aws:iam::123456789012:role/shop-config-role",
  "recordingGroup": {
    "allSupported": true,
    "includeGlobalResourceTypes": true,
    "recordingStrategy": { "useOnly": "ALL_SUPPORTED_RESOURCE_TYPES" }
  },
  "recordingMode": {
    "recordingFrequency": "CONTINUOUS",
    "recordingModeOverrides": [
      {
        "description": "Network interfaces churn, record once a day",
        "recordingFrequency": "DAILY",
        "resourceTypes": ["AWS::EC2::NetworkInterface"]
      }
    ]
  }
}
```

```json
{
  "name": "default",
  "s3BucketName": "shop-config-archive",
  "snsTopicARN": "arn:aws:sns:eu-central-1:123456789012:shop-config-stream",
  "configSnapshotDeliveryProperties": { "deliveryFrequency": "TwentyFour_Hours" }
}
```

Save them as `recorder.json` and `delivery-channel.json`:

```
aws configservice put-configuration-recorder --configuration-recorder file://recorder.json
aws configservice put-delivery-channel --delivery-channel file://delivery-channel.json
aws configservice start-configuration-recorder --configuration-recorder-name default
aws configservice describe-configuration-recorder-status
aws configservice deliver-config-snapshot --delivery-channel-name default
```

| Recording setting | Choices | Effect |
|---|---|---|
| `recordingStrategy.useOnly` | `ALL_SUPPORTED_RESOURCE_TYPES`, `INCLUSION_BY_RESOURCE_TYPES`, `EXCLUSION_BY_RESOURCE_TYPES` | record everything, only a list, or everything except a list; the exclusion form also picks up new resource types automatically |
| `recordingFrequency` | `CONTINUOUS`, `DAILY` | a CI per change, or one CI a day if the state differs from the last one |
| `recordingModeOverrides` | per resource type | `DAILY` for the noisy ones, `CONTINUOUS` for the rest |
| `includeGlobalResourceTypes` | true or false | IAM users, groups, roles and customer managed policies |

IAM resources are global: record them in **one Region only**, because every Region that records them writes duplicate CIs and extra evaluations. Some global types (Route 53, CloudFront, WAF) are recorded only in their home Region, usually `us-east-1`, so rules about them belong there too.

A resource type you do not record still appears in a discovery list, with only creation and deletion noted, but advanced queries cannot see it. Excluding a type keeps history already collected.

> **Note:** Config needs `Describe` access to what it records. If a service control policy or an IAM policy blocks what the recorder's role can read, Config can record less, while rules judge the resource's settings without taking those policies into account. When recording looks incomplete, check the role against your SCPs first.

## What recording costs

Config is billed on the **configuration items recorded** (and, in the next module, on **rule evaluations**), so its cost follows how often your infrastructure changes, not how big it is.

- The first month is higher: Config evaluates every selected resource while it bootstraps.
- **Ephemeral workloads** (Spot instances, Auto Scaling, EMR jobs) create and delete resources all day, and each change is a CI.
- Fixes, in order: move churny types to `DAILY`, exclude types you never judge, and run throwaway workloads in a separate account where Config is off.
- Deleting many rules creates a burst of CIs for the `AWS::Config::ResourceCompliance` type. Exclude that type from recording before a big cleanup and re-enable it afterwards.
- Control Tower has no fee of its own, but it turns Config on in every enrolled account, so you pay for those recorders (the [Control Tower]({{ site.baseurl }}{% link _aws/05-09-control-tower.md %}) module).

## Looking at history and inventory

```
aws configservice list-discovered-resources --resource-type AWS::EC2::SecurityGroup
aws configservice get-resource-config-history --resource-type AWS::EC2::SecurityGroup --resource-id sg-0abc123def456789a --limit 3
aws configservice select-resource-config --expression "SELECT resourceId, configuration.size, configuration.volumeType, tags WHERE resourceType = 'AWS::EC2::Volume' AND configuration.state.value = 'available'"
```

The second command returns the latest CIs of that group, newest first, each with its full configuration, so you can diff two of them to see which rule appeared. The third is an **advanced query**: a subset of SQL `SELECT` over the current state, with `COUNT`, `SUM`, `MIN` and `MAX` available. It answers inventory and cost questions without describing each service by hand (here, volumes that are `available`, meaning attached to nothing).

Advanced query limits: no `JOIN`, `FROM`, `AS`, `DISTINCT`, `UNION` or `HAVING`, only recorded resource types, and IAM types need `awsRegion = 'global'`. The queryable property names are listed in Config's public resource schema on GitHub; start from a sample query and adapt it.

## Many accounts, one view

An **aggregator** replicates configuration and compliance data from many accounts and Regions into one account, as a **read-only** view. It does not push rules or change anything in the source accounts, and it costs nothing extra. For an organization it is created in the management account or a delegated administrator (the Delegated admins module), with no per-account authorization; for individual accounts outside an organization each source account must authorize the aggregator first.

```
aws configservice put-configuration-aggregator --configuration-aggregator-name shop-all --organization-aggregation-source RoleArn=arn:aws:iam::123456789012:role/shop-config-aggregator,AllAwsRegions=true
aws configservice select-aggregate-resource-config --configuration-aggregator-name shop-all --expression "SELECT accountId, awsRegion, resourceId WHERE resourceType = 'AWS::EC2::NatGateway'"
```

The role must trust `config.amazonaws.com` and carry the `AWSConfigRoleForOrganizations` managed policy. Aggregated queries should name the account and Region in the `SELECT`, or you cannot tell where a row came from.

> **Key idea:** Config is the time machine and the inventory: set one recorder and delivery channel per Region, record only what you will judge, and use queries and an aggregator for the questions CloudTrail cannot answer.

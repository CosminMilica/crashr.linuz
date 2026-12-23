---
title: "Cost traps"
order: 9
level: audit-and-cost
summary: "The recurring ways an AWS bill grows without anyone deciding it: NAT and cross-AZ traffic, idle addresses, volumes and snapshots, log groups with no expiry, forgotten Regions, and a weekly sweep script to catch them."
topics: ["idle resources", "NAT gateway", "cross-AZ traffic", "cost sweep"]
takeaways:
  - "Surprises are either unused resources (volumes, addresses, load balancers) or traffic crossing a billed line (NAT, AZ, Region)."
  - "Stopping an instance ends compute charges only; its EBS volumes and Elastic IPs keep billing until you delete them."
  - "A log group never expires unless you set retention, and deleting one snapshot may free little because later ones share its blocks."
  - "Delete resources through the service that made them, or Beanstalk and Auto Scaling groups restart what you stop."
  - "A weekly CLI sweep for unattached volumes, idle addresses, old snapshots and log groups beats an annual cost project."
---

## Two kinds of leak

When a bill grows, the cause is almost always one of two things.

1. **Idle resources** that exist and bill by the hour or the GB but serve nobody: a volume left after its instance died, an address, a test load balancer, ten-month-old snapshots.
2. **Traffic that crosses a billed line**: through a NAT gateway, between Availability Zones, between Regions, or out to the internet.

The first kind you delete; the second you redesign. The leak map for the shop shows where both sit.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 238" role="img" aria-label="A leak map of the shop. A load balancer sends requests to API tasks in zone a. The tasks call a payment provider through a NAT gateway, which bills per hour and per GB processed. The tasks read the database in zone b, which bills cross-zone traffic per GB. The tasks write logs to a log group that never expires unless retention is set.">
    <defs><marker id="a1909-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="91" width="130" height="50" rx="6" /><text x="66" y="111">load</text><text x="66" y="131">balancer</text></g>
    <path class="edge" d="M131 116H181" marker-end="url(#a1909-head)" />
    <g class="node node--proc"><rect x="181" y="91" width="160" height="50" rx="6" /><text x="261" y="111">API tasks</text><text x="261" y="131">zone a</text></g>
    <path class="edge" d="M341 105L401 42" marker-end="url(#a1909-head)" />
    <path class="edge" d="M341 116H401" marker-end="url(#a1909-head)" />
    <path class="edge" d="M341 127L401 190" marker-end="url(#a1909-head)" />
    <g class="node node--proc"><rect x="401" y="11" width="160" height="60" rx="6" /><text x="481" y="33">NAT gateway</text><text x="481" y="55">to provider</text></g>
    <g class="node node--proc"><rect x="401" y="86" width="160" height="60" rx="6" /><text x="481" y="108">database</text><text x="481" y="130">zone b</text></g>
    <g class="node node--proc"><rect x="401" y="161" width="160" height="60" rx="6" /><text x="481" y="183">log group</text><text x="481" y="205">/shop/api</text></g>
    <g class="node node--call"><rect x="601" y="11" width="158" height="60" rx="6" /><text x="680" y="33">per hour and</text><text x="680" y="55">per GB processed</text></g>
    <g class="node node--call"><rect x="601" y="86" width="158" height="60" rx="6" /><text x="680" y="108">cross-AZ</text><text x="680" y="130">per GB</text></g>
    <g class="node node--call"><rect x="601" y="161" width="158" height="60" rx="6" /><text x="680" y="183">no expiry</text><text x="680" y="205">by default</text></g>
    <path class="edge" d="M561 41H601" marker-end="url(#a1909-head)" />
    <path class="edge" d="M561 116H601" marker-end="url(#a1909-head)" />
    <path class="edge" d="M561 191H601" marker-end="url(#a1909-head)" />
  </svg>
  <figcaption>Every box on the request path has a meter: gateways bill per hour and GB, zones bill per GB crossed, logs bill per GB stored</figcaption>
</figure>

## The traps

| Trap | Why it bills | How to find it | Fix |
|---|---|---|---|
| **NAT processing** | per hour plus per GB processed, including traffic to AWS services in the same Region | Cost Explorer usage types with `NatGateway` in the name; `describe-nat-gateways` | gateway endpoints for S3 and DynamoDB, interface endpoints for chatty services, delete gateways in idle environments ([NAT gateway]({{ site.baseurl }}{% link _aws/06-05-nat-gateway.md %}), [Gateway endpoints]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %})) |
| **Cross-AZ traffic** | data between AZs in a Region is billed per GB in the usual case, and also adds to the NAT fee when a gateway is in another AZ | usage types with `DataTransfer-Regional` | keep a chatty pair (app and cache) in the same AZ where HA allows it, one NAT gateway per AZ, zone-aware routing ([Load balancers]({{ site.baseurl }}{% link _aws/08-05-load-balancers.md %}) for cross-zone) |
| **Data out to the internet** | per GB leaving AWS | `DataTransfer-Out` usage types | CloudFront in front of S3 or the ALB, compress, cache ([Pricing]({{ site.baseurl }}{% link _aws/01-07-pricing.md %})) |
| **Idle Elastic IPs and public IPv4** | public IPv4 addresses bill by the hour, used or not | `describe-addresses` with no association | release, or drop public addresses from workloads ([Internet gateway]({{ site.baseurl }}{% link _aws/06-04-internet-gateway.md %})) |
| **Unattached EBS volumes** | a volume bills for its size whether or not it is attached; the delete-on-termination flag may be off | `describe-volumes` with status `available`; Config `ec2-volume-inuse-check` | snapshot if needed, then delete; set the flag on new volumes |
| **Old snapshots and AMIs** | storage per GB for the changed blocks; an AMI keeps its snapshot after you deregister it | `describe-snapshots --owner-ids self`, oldest first | lifecycle policies or Backup plans with expiry ([Snapshots]({{ site.baseurl }}{% link _aws/14-03-snapshots.md %})); deleting one snapshot may free little, as the rest share its blocks |
| **Stopped instances** | compute stops, but EBS volumes and attached Elastic IPs continue | `describe-instances` with state `stopped` | terminate what you will not start; snapshot and delete the volumes |
| **Idle load balancers** | billed per hour while it exists, plus capacity units | `describe-load-balancers` against its request metrics | delete the load balancer before the instances behind it, or it restarts them |
| **Log groups without retention** | stored until you delete them; verbose debug logs add ingestion cost | `describe-log-groups` where retention is not set | `put-retention-policy`, an account-level default, and sane log levels (the CloudWatch section) |
| **S3 without lifecycle** | old versions, incomplete multipart uploads and cold data in Standard | Storage Lens, Inventory ([Lifecycle rules]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %})) | lifecycle rules for expiry, noncurrent versions and tiering |
| **Idle non-production** | dev and staging run at night and on weekends | tag `Environment`, Cost Explorer by tag | schedule stop and start with EventBridge Scheduler and Systems Manager, or run it only when needed |
| **Unused Regions** | resources in a Region nobody checks keep billing, even in a Region you later disable | Cost Explorer grouped by Region | an SCP that denies unused Regions (the [Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}) module); delete resources before disabling a Region |
| **Duplicate audit and recording** | a second trail copy, data events on a busy bucket, Config recording churning types | the CloudTrail and Config bills | [Trails]({{ site.baseurl }}{% link _aws/19-02-trails.md %}) and [Config recorder]({{ site.baseurl }}{% link _aws/19-04-config-recorder.md %}) |

Two traps from the process side.

- **Resources made by other services come back.** An Elastic Beanstalk environment, a load balancer and an Auto Scaling group restart instances you stop by hand. Delete through the owning service (the stack, the group, the environment), not the pieces.
- **Closing an account does not end commitments.** Reserved Instances and Savings Plans keep billing until their term ends, and Marketplace subscriptions have to be cancelled by hand. Plan these before you shut a sandbox account.

## Find them in the bill

Cost Explorer finds a trap by name. Group a month by usage type and keep the lines that mention a gateway or data transfer:

```
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=USAGE_TYPE --query "ResultsByTime[0].Groups[?contains(Keys[0], 'NatGateway') || contains(Keys[0], 'DataTransfer')].[Keys[0], Metrics.UnblendedCost.Amount]" --output table --region us-east-1
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=REGION --region us-east-1
```

Usage type names start with a Region code (`EUC1-` for Frankfurt) followed by the item, so the same filter works in every account. A trap that shows up as a top-five line gets an owner and a ticket.

## The weekly sweep

Most of the idle kind can be found by a handful of read-only calls. Run this from a role with `ec2:Describe*` and `logs:DescribeLogGroups`, per account and Region, on a schedule (a CI job or an EventBridge Scheduler rule and a Lambda function, as in the Serverless section), and send the output to the team channel.

```
#!/usr/bin/env bash
set -euo pipefail
REGION="${1:-eu-central-1}"

echo "== volumes attached to nothing"
aws ec2 describe-volumes --region "$REGION" --filters Name=status,Values=available --query "Volumes[].[VolumeId,Size,VolumeType,CreateTime]" --output table

echo "== Elastic IPs with no association"
aws ec2 describe-addresses --region "$REGION" --query "Addresses[?AssociationId==null].[PublicIp,AllocationId]" --output table

echo "== twenty oldest snapshots"
aws ec2 describe-snapshots --region "$REGION" --owner-ids self --query "sort_by(Snapshots,&StartTime)[:20].[SnapshotId,VolumeSize,StartTime,Description]" --output table

echo "== stopped instances"
aws ec2 describe-instances --region "$REGION" --filters Name=instance-state-name,Values=stopped --query "Reservations[].Instances[].[InstanceId,InstanceType,StateTransitionReason]" --output table

echo "== NAT gateways"
aws ec2 describe-nat-gateways --region "$REGION" --filter Name=state,Values=available --query "NatGateways[].[NatGatewayId,VpcId,SubnetId]" --output table

echo "== log groups without retention"
aws logs describe-log-groups --region "$REGION" --query "logGroups[?retentionInDays==null].[logGroupName,storedBytes]" --output table
```

The sweep only reads. Deleting is a decision, so it belongs in a ticket with an owner, and in an account with Config enabled the `ec2-volume-inuse-check` and `eip-attached` rules ([Config rules]({{ site.baseurl }}{% link _aws/19-05-config-rules.md %})) give you the first two as a live list with no scheduled job. For an organization, the aggregator query from the [Config recorder]({{ site.baseurl }}{% link _aws/19-04-config-recorder.md %}) module returns the volumes of every account at once.

A rhythm that works for a small team:

| When | What |
|---|---|
| each week | the sweep, plus a look at the Anomaly Detection alerts of the week |
| each month | Cost Explorer by service and by tag; the untagged share; Cost Optimization Hub items |
| each quarter | the commitment review: Savings Plans and Reserved Instance coverage and utilization |
| on every launch | the pricing shape of each new service in the design review, as in the [Pricing]({{ site.baseurl }}{% link _aws/01-07-pricing.md %}) module |

> **Key idea:** Bills grow from idle resources and from traffic crossing NAT, zone and Region lines; find the lines in Cost Explorer by usage type, sweep for idle resources every week, and delete only through the service that created them.

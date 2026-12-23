---
title: "Buying options"
order: 8
level: ec2
summary: "On-Demand, Savings Plans, Reserved Instances, Capacity Reservations and Spot compared: what you commit to, what you get, and how to split the shop's fleet between them."
topics: ["Savings Plans", "Reserved Instances", "Capacity Reservations", "On-Demand"]
takeaways:
  - "Savings Plans and Reserved Instances are billing discounts; only a Capacity Reservation holds capacity, and it gives no discount."
  - "A Savings Plan commits money per hour for 1 or 3 years; Compute plans are flexible, EC2 Instance plans fix a family and Region."
  - "Commit to the steady floor of your usage, not the average, because the hourly amount is owed whether you use it or not."
  - "AWS recommends Savings Plans over Reserved Instances; a regional Reserved Instance holds no capacity, a zonal one does."
  - "An unused Capacity Reservation is billed at the On-Demand rate, and it counts against your On-Demand vCPU quota."
---

## Two separate questions

Buying EC2 compute answers two questions that people mix up.

1. **How much do I pay?** On-Demand rates, or a lower rate in exchange for a commitment, or a deep discount in exchange for being interruptible.
2. **Will capacity be there when I ask?** Normally yes, but a launch can fail with `InsufficientInstanceCapacity`; only a reservation guarantees it.

| Option | You commit to | You get | Capacity guaranteed |
|---|---|---|---|
| **On-Demand** | nothing | pay per second for running time | no |
| **Savings Plans** | a spend in USD per hour for 1 or 3 years | a lower rate on matching usage | no |
| **Reserved Instances** | an instance configuration for 1 or 3 years | a lower rate on matching usage | zonal ones only |
| **Spot** | nothing, but AWS can take the instance back | a deep discount on spare capacity | no, and it can disappear |
| **Capacity Reservation** | nothing for immediate use (a fixed period if future-dated) | reserved capacity in one zone | yes |
| Dedicated Hosts and Instances | host or instance type | single-tenant hardware, for licensing or compliance | per host |

None of these changes the instance. A discount is applied on the bill to usage that matches, so you do not "launch a reserved instance": you launch an ordinary one, and the invoice finds the match.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 232" role="img" aria-label="How the shop's compute is split. The bottom band is the steady floor of always-on hosts, covered by a Savings Plan. The middle band is the predictable daily peak, paid On-Demand. The top band is interruptible background work such as queue workers on Spot. A side box shows an On-Demand Capacity Reservation, which guarantees capacity for a launch you cannot risk and is billed whether or not it is used.">
    <g class="node node--ok"><rect x="0" y="150" width="440" height="70" rx="6" /><text x="220" y="176">steady floor, always on</text><text x="220" y="200">Savings Plan</text></g>
    <g class="node node--proc"><rect x="0" y="80" width="440" height="60" rx="6" /><text x="220" y="102">daily peaks and unknowns</text><text x="220" y="124">On-Demand</text></g>
    <g class="node node--call"><rect x="0" y="0" width="440" height="70" rx="6" /><text x="220" y="26">interruptible background work</text><text x="220" y="50">Spot</text></g>
    <g class="node node--muted"><rect x="490" y="80" width="230" height="140" rx="6" /><text x="605" y="110">launch you cannot</text><text x="605" y="134">risk failing</text><text x="605" y="170">Capacity</text><text x="605" y="194">Reservation</text></g>
  </svg>
  <figcaption>Stack the purchase options by how steady the demand is: commit to the floor, pay on demand for the peaks, use Spot for work that can be interrupted</figcaption>
</figure>

## Savings Plans

A **Savings Plan** is a promise to spend a fixed amount per hour (for example a small number of dollars an hour) for **one or three years**. Usage that qualifies is billed at the plan's lower rate until the hourly amount is used up; anything above that is billed On-Demand. You can pay all upfront, partly upfront or nothing upfront, and the term cannot be changed after purchase, though you can add plans.

| Type | Applies to | Flexibility | Discount |
|---|---|---|---|
| **Compute** | EC2 in any family, size, Region, OS and tenancy, plus Fargate and Lambda | highest: you can move from `m` to `c`, from x86 to Graviton, from one Region to another, or from EC2 to Fargate | the smaller one |
| **EC2 Instance** | one instance family in one Region (for example `m7g` in `eu-central-1`), any size, OS or tenancy | only the size inside that family | the larger one |
| Database | RDS, Aurora, DynamoDB, ElastiCache and other database services | across engines and instance families | see the RDS section |

A Savings Plan reserves no capacity. EKS control plane charges are not covered, but the EC2 instances in an EKS, ECS or EMR cluster are. Dedicated Instance regional fees are not discounted.

To size one, look at your past usage and commit to the **lowest steady level**, not the average. Whatever you commit is owed every hour, used or not, so a plan sized to the average is partly wasted every night. Cost Explorer produces recommendations from your own history:

```
aws ce get-savings-plans-purchase-recommendation --savings-plans-type COMPUTE_SP --term-in-years ONE_YEAR --payment-option NO_UPFRONT --lookback-period-in-days THIRTY_DAYS
aws savingsplans describe-savings-plans --states active
```

> **Note:** A Savings Plan you just bought by mistake can be returned if its hourly commitment is $100 or less, within seven days of the purchase and within the same calendar month (UTC). After that it is yours for the full term. In an organization the discount goes first to usage in the account that owns the plan, then to other accounts according to the sharing preferences; see the Audit & cost section.

## Reserved Instances

A **Reserved Instance** (RI) is the older commitment: a specific configuration (type, platform, scope, tenancy) for one or three years. AWS recommends Savings Plans for new purchases because they are simpler and as cheap, and you will mostly meet RIs in accounts that bought them years ago, or where a reservation of capacity in one zone was wanted.

| Choice | Option A | Option B |
|---|---|---|
| **Scope** | **regional**: discount in any zone of the Region, applies across sizes in a family (for Linux with default tenancy), reserves **no capacity** | **zonal**: discount only in one zone and one size, **reserves capacity** there |
| **Class** | **Standard**: bigger discount, cannot be exchanged, can be sold on the Reserved Instance Marketplace | **Convertible**: smaller discount, can be exchanged for another Convertible RI, cannot be sold |

A reservation is not an instance: if you terminate the matching instance, you keep paying for the RI until the end of its term.

## Capacity Reservations

An **On-Demand Capacity Reservation** holds a number of instances of one type in one Availability Zone for you, from the moment you create it, for as long as you keep it. It matches instances by type, platform, zone and tenancy. Use it before a launch day, for a disaster-recovery site that must be able to start, or for regulatory needs.

```
aws ec2 create-capacity-reservation --instance-type m7g.large --instance-platform Linux/UNIX --availability-zone eu-central-1a --instance-count 4
aws ec2 describe-capacity-reservations --query "CapacityReservations[].[CapacityReservationId,InstanceType,AvailabilityZone,TotalInstanceCount,AvailableInstanceCount]" --output text
aws ec2 cancel-capacity-reservation --capacity-reservation-id cr-0abc123def456789a
```

| Fact | Detail |
|---|---|
| Cost | the On-Demand rate for every reserved instance, **running or not**; a running matching instance simply uses the reservation, so you pay once |
| Commitment | none for immediate use: cancel any time and billing stops; a future-dated reservation has a committed period |
| Discount | none by itself; combine with a Savings Plan or a regional RI to get one |
| Matching | open reservations catch any matching instance automatically; a targeted one is used only by instances that ask for it |
| Quota | an unused reservation counts against your On-Demand vCPU quota |
| Not in | spread and partition placement groups (a cluster group is supported) |

Auto Scaling, ECS, EKS and Batch can launch into reservations. A reservation is cheap insurance for a few critical hosts and an expensive way to hold a whole fleet idle.

## A split for the shop

| Part of the shop | Pattern | Purchase |
|---|---|---|
| API hosts that run all day in every zone | steady | Compute Savings Plan sized to the minimum |
| The same hosts at the evening peak | variable | On-Demand through Auto Scaling |
| Order queue workers, image resizing | stateless, can retry | Spot (next module) |
| Dev and staging | used in office hours only | On-Demand, switched off at night; no commitment |
| A launch event that cannot fail | one-off | a Capacity Reservation for the days around it |

Review the commitment every quarter: it should still be covered by what you actually run. A big migration (to Graviton, to containers on Fargate) is a reason to prefer Compute Savings Plans, which follow the usage.

> **Key idea:** pay On-Demand for what is uncertain, commit through a Compute Savings Plan to the steady floor, run interruptible work on Spot, and use a Capacity Reservation only when a launch must not fail, because only a reservation holds capacity and only a commitment lowers the rate.

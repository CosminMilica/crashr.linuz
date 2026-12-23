---
title: "Pricing"
order: 7
level: aws-basics
summary: "How AWS bills you: the three cost drivers, the pricing models, the Free Tier plans, estimating with the Pricing Calculator and reading the bill."
topics: ["pay as you go", "data transfer", "Free Tier", "Pricing Calculator"]
takeaways:
  - "Cost has three drivers: compute time, storage per GB and data transferred out of AWS."
  - "Data in is mostly free; data out is charged and aggregated across services, so a cheap-looking design can have an expensive path."
  - "On-Demand needs no commitment; Savings Plans and reservations trade a commitment for a lower rate; Spot trades interruption."
  - "A Free account plan ends after six months or when credits run out, and then the account closes."
  - "Estimate before you build with the Pricing Calculator, and check the Bills page every month."
---

## What you pay for

Prices differ per service, but three drivers sit behind almost every bill.

| Driver | How it is measured | Examples |
|---|---|---|
| **Compute** | time a resource exists, billed per hour or per second | EC2 instances, RDS instances, Fargate vCPU and memory, NAT gateways |
| **Storage** | GB per month, often with extra charges for requests or provisioned speed | S3, EBS volumes and snapshots, database storage and backups |
| **Data transfer** | GB moved, mostly outbound | traffic to the internet, between Regions, sometimes between AZs |

Services add their own units on top: requests (SQS, S3), invocations (Lambda), capacity units (load balancers), log GB ingested (CloudWatch). Each service's pricing page names its units, and the cost shape is the first thing to learn about a new service.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 166" role="img" aria-label="Three usage drivers, compute time, storage per GB and data out per GB, each multiplied by a rate, add up to the monthly bill of an account. The bill is read in the Billing console, Cost Explorer and Budgets.">
    <defs><marker id="a0107-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="4" width="230" height="34" rx="6" /><text x="115" y="21">compute: time running</text></g>
    <g class="node node--proc"><rect x="0" y="62" width="230" height="34" rx="6" /><text x="115" y="79">storage: GB-months</text></g>
    <g class="node node--proc"><rect x="0" y="120" width="230" height="34" rx="6" /><text x="115" y="137">transfer: GB out</text></g>
    <g class="node node--call"><rect x="300" y="62" width="190" height="34" rx="6" /><text x="395" y="79">bill = usage x rate</text></g>
    <g class="node node--ok"><rect x="530" y="62" width="226" height="34" rx="6" /><text x="643" y="79">Bills, Cost Explorer</text></g>
    <path class="edge" d="M230 21L300 70" marker-end="url(#a0107-arrow)" />
    <path class="edge" d="M230 79H300" marker-end="url(#a0107-arrow)" />
    <path class="edge" d="M230 137L300 88" marker-end="url(#a0107-arrow)" />
    <path class="edge" d="M490 79H530" marker-end="url(#a0107-arrow)" />
    <text class="edge-label" x="510" y="66">read</text>
  </svg>
  <figcaption>Usage times rate, summed per account and per month</figcaption>
</figure>

## Data transfer

Three rules cover most surprises.

- **Inbound** traffic from the internet is, in most cases, free.
- Traffic **between AWS services in the same Region** is, in most cases, free, with exceptions you must check. Traffic that crosses AZs and traffic through a NAT gateway are the usual ones; the Audit & cost section has the full list of traps.
- **Outbound** traffic to the internet is charged per GB. It is added up across all services in the account first, and then priced in tiers: the more you send, the lower the price per GB.

A design decision therefore has a cost shape. Serving images from S3 straight to users pays transfer on every download; putting CloudFront in front can change that. Moving data between Regions pays for the transfer too. Put the cost shape in the design review, not in the first bill.

## Pricing models

For a service that can be bought more than one way, the models are:

| Model | You commit to | Trade-off |
|---|---|---|
| **On-Demand** | nothing; pay by the hour or second for what runs | the highest rate per unit, the most freedom |
| **Savings Plans** | a steady amount of usage, measured in money per hour, for one or three years | a lower rate; covers EC2, Fargate, Lambda and SageMaker AI usage |
| **Reservations** | capacity for a term, in services such as EC2, RDS, Redshift and DynamoDB | a lower rate; less flexible |
| **Spot** | nothing, but AWS may take the capacity back | a deep discount for fault-tolerant work |

A free, simpler lever beats all of them: a resource that is off costs nothing for compute. A development environment that runs only in working hours spends about a quarter of the time of one that runs all week. The EC2 and Auto Scaling sections show the mechanics of Spot and scheduled scaling.

> **Note:** Prices are quoted without taxes (VAT, sales tax) and the exact numbers change. Never copy a price from a blog post into a design document; use the Pricing Calculator for the day you decide.

## The Free Tier

New accounts choose a plan when they sign up.

| | Free account plan | Paid account plan |
|---|---|---|
| Credits | sign-up credits, with more to earn by completing activities | same |
| Always Free offers (monthly allowances) | yes | yes |
| Short-term trials | no | yes |
| Services available | a selected set; none that can drain the credits fast | all |
| Charges | none; no pay-as-you-go | pay-as-you-go beyond the credits |
| When it ends | after six months, or when credits are used, whichever comes first, and **the account closes** | it does not close |

A closed free-plan account keeps its content for 90 days, during which you can upgrade to the paid plan. A free account also **upgrades automatically** to the paid plan when you join AWS Organizations, set up a Control Tower landing zone, or take a few other steps. For a company, the practical answer is the paid plan, with the Free Tier as a source of credits and Always Free allowances.

To check how much of the free usage you have used, the Billing console shows it and the Free Tier API returns it:

```
aws freetier get-account-plan-state
aws freetier get-free-tier-usage
```

> **Note:** When free usage ends, you pay standard rates for everything still running, even if you stopped signing in. Before the end date, list what is running in each Region (the Bills page, grouped by service and Region, shows it) and delete what you do not need.

## Estimating before you build

**AWS Pricing Calculator** (calculator.aws) turns a design into a monthly estimate. You create an estimate, add each service with a Region and its sizing (instance type, hours, storage, requests), and read the upfront and monthly totals. Estimates can be grouped, shared by link and exported. The public site uses On-Demand rates; the calculator inside the Billing console can also model your own discounts and commitments.

For the shop, the inputs are:

| Component | What to enter |
|---|---|
| containers | task count, vCPU and memory per task, hours per month |
| load balancer | one, plus expected traffic |
| RDS PostgreSQL | instance class, Multi-AZ or not, storage GB, backup retention |
| S3 | GB stored, requests, GB served out |
| queue | millions of requests per month |
| NAT gateway | how many, and GB through them |
| everything | the Region `eu-central-1` |

Run it twice: once for the first month, once for the traffic you expect in a year. If the answer surprises you, change the design before building it.

## Reading the bill

Charges are billed monthly per account. The **Bills** page in the Billing and Cost Management console shows a running estimate for the month in progress and settled amounts for past months, grouped by service, Region and, in an organization, account; it also gives the invoice as a PDF. The same console holds the tools that you will meet in the Audit & cost section:

| Tool | Answers |
|---|---|
| **Cost Explorer** | where did the money go, by service, account, tag, over time, with a forecast |
| **Budgets** | tell me (or act) when cost or usage passes a limit |
| **Cost Anomaly Detection** | alert me on an unexpected jump |
| **Cost allocation tags and Cost categories** | split the bill by team, application or environment |
| **Data exports (Cost and Usage Report)** | every line item, for your own analysis |

Some leftovers keep billing after you think everything is gone: resources in a Region you disabled, load balancers, EBS volumes and snapshots (deleting a volume does not delete its snapshots), Elastic IP addresses no longer attached to anything, and resources that another service launched for you. Delete things through the service that created them, or it may re-create them.

> **Key idea:** Compute time, storage and outbound transfer drive the bill, so estimate each before building, commit only to steady usage, and look at the Bills page every month.

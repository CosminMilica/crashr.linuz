---
title: "Regions & zones"
order: 2
level: aws-basics
summary: "Regions, Availability Zones, Local Zones and edge locations: how AWS is laid out, what is global, regional or zonal, and how to pick where the shop runs."
topics: ["Region", "Availability Zone", "AZ ID", "Local Zone"]
takeaways:
  - "A Region is an isolated geographic area; AWS never copies your resources to another Region for you."
  - "Every Region has at least three Availability Zones, and spreading a workload over several of them survives a zone failure."
  - "A zone name like `eu-central-1a` can map to a different building per account; the AZ ID is the same for everyone."
  - "Regions launched after 20 March 2019 are off until you enable them; `eu-central-1` is on by default."
  - "Most services are regional, subnets and instances are zonal, and IAM, Route 53 and CloudFront are global."
---

## Four kinds of places

AWS runs in many locations, and a resource always belongs to one of a few kinds of place.

| Place | What it is | Use it for |
|---|---|---|
| **Region** | a separate geographic area with its own copy of the services | where a workload lives; the unit of isolation |
| **Availability Zone (AZ)** | an isolated location inside a Region: one or more data centers with their own power, networking and building | spreading one workload so a single failure does not stop it |
| **Local Zone** | an extension of a Region placed near a large city | low latency to users or data that must stay in a place |
| **Wavelength Zone** | AWS compute and storage inside a telecom provider's 5G network | very low latency to mobile devices |

Separately, **edge locations** are the many small sites of the content delivery network (Amazon CloudFront) that cache content close to viewers. You do not run servers there; they come with CloudFront, covered in the DNS & load balancing section.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 216" role="img" aria-label="A Region contains three Availability Zones, each made of one or more data centers, joined by low-latency links. Outside the Region box, a Local Zone, an edge location and a Wavelength Zone are extensions that connect to it. A separate other Region is isolated from it.">
    <defs><marker id="a0102-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="560" height="212" rx="10" />
    <text class="band-label" x="16" y="18">Region eu-central-1</text>
    <g class="node node--proc"><rect x="20" y="50" width="150" height="34" rx="6" /><text x="95" y="67">eu-central-1a</text></g>
    <g class="node node--proc"><rect x="205" y="50" width="150" height="34" rx="6" /><text x="280" y="67">eu-central-1b</text></g>
    <g class="node node--proc"><rect x="390" y="50" width="150" height="34" rx="6" /><text x="465" y="67">eu-central-1c</text></g>
    <g class="node node--muted"><rect x="20" y="100" width="150" height="34" rx="6" /><text x="95" y="117">data centers</text></g>
    <g class="node node--muted"><rect x="205" y="100" width="150" height="34" rx="6" /><text x="280" y="117">data centers</text></g>
    <g class="node node--muted"><rect x="390" y="100" width="150" height="34" rx="6" /><text x="465" y="117">data centers</text></g>
    <path class="edge" d="M95 84V100" />
    <path class="edge" d="M280 84V100" />
    <path class="edge" d="M465 84V100" />
    <text class="edge-label" x="280" y="168">AZs are joined by fast, redundant fiber</text>
    <text class="edge-label" x="280" y="190">each AZ fails on its own</text>
    <g class="node node--call"><rect x="600" y="8" width="156" height="34" rx="6" /><text x="678" y="25">Local Zone</text></g>
    <g class="node node--call"><rect x="600" y="58" width="156" height="34" rx="6" /><text x="678" y="75">edge location</text></g>
    <g class="node node--call"><rect x="600" y="108" width="156" height="34" rx="6" /><text x="678" y="125">Wavelength Zone</text></g>
    <g class="node node--muted"><rect x="600" y="170" width="156" height="34" rx="6" /><text x="678" y="187">other Region</text></g>
    <path class="edge" d="M560 25H600" marker-end="url(#a0102-arrow)" />
    <path class="edge" d="M560 75H600" marker-end="url(#a0102-arrow)" />
    <path class="edge" d="M560 125H600" marker-end="url(#a0102-arrow)" />
  </svg>
  <figcaption>The zones sit inside a Region; the amber places extend it; another Region shares nothing with it by default</figcaption>
</figure>

## Regions

Each Region is built to be isolated from all others. That is the point: a problem in one Region should not spread. It also means **nothing is copied between Regions unless you set that up** (S3 replication, database copies and so on). When you list resources, you list them for one Region at a time.

A Region has a **code** (`eu-central-1`) and a name (Europe, Frankfurt). The documentation lists 34 Regions for a standard account, in North America, South America, Europe, Africa, the Middle East and Asia Pacific. The US East (N. Virginia) Region `us-east-1` has six AZs; most others have three or four.

Pick a Region with these questions, in this order:

| Question | Why it matters |
|---|---|
| Does it offer every service and feature you need? | not every service exists in every Region |
| Where is the data allowed to live? | laws and contracts: the Region's geography is the physical location of its infrastructure |
| Where are the users? | distance adds latency |
| Does the choice of Region change the price? | the same service can cost differently per Region, so check the calculator |

For the shop, data protection and the customers are in Europe, so it runs in Frankfurt (`eu-central-1`, Germany).

Two special account types exist. AWS GovCloud (US) accounts and Amazon AWS (China) accounts live in their own **partitions** with their own Regions, and you cannot see one partition's Regions from an account in another. An ordinary account works in the `aws` partition.

### Opt-in Regions

Regions launched after 20 March 2019 are **disabled until you enable them** in your account. Older ones are enabled by default, including Frankfurt, Ireland, Paris, Stockholm, London, N. Virginia, Oregon, Tokyo, Singapore and Sydney. Regions such as Zurich, Milan, Spain, Hong Kong or Cape Town need a one-time enable step (in the Account settings, or the Global View console).

```
aws account list-regions --region-opt-status-contains ENABLED_BY_DEFAULT ENABLED --query "Regions[*].RegionName"
aws account get-region-opt-status --region-name af-south-1
```

The second command prints the status of one Region:

```json
{
    "RegionName": "af-south-1",
    "RegionOptStatus": "DISABLED"
}
```

> **Note:** A Region you do not use should stay disabled where you can. A resource nobody can create there cannot be abused there, and it is a common guardrail in multi-account setups (the Accounts & Organizations section shows how to enforce it).

## Availability Zones

A Region has at least three AZs, and they are the tool for **high availability**: run copies of a component in two or three AZs, and one failing zone leaves the rest serving. The AZs of a Region are joined by high-bandwidth, low-latency, redundant fiber, so spreading across them costs little speed. The [failure domains]({{ site.baseurl }}{% link _srs/08-06-failure-domains.md %}) module explains the idea in general.

An AZ **name** is the Region code plus a letter: `us-east-2a`, `us-east-2b`, `us-east-2c`. Some Regions have more: `us-east-1` has six.

### Zone names and AZ IDs

In the oldest Regions, AWS used to map the letters to buildings differently in every account, so that customers did not all pile into `a`. For accounts created before November 2025 that is still true in these Regions: N. Virginia, N. California, Oregon, Singapore, Sydney, Tokyo, Ireland and São Paulo. Newer accounts get the same mapping everywhere, but you may work with older accounts for years.

So the name is not enough to say two accounts are in the same place. The **AZ ID** is: `use1-az1` is the same physical zone in every account.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>use2</code><small>Region short code</small></span>
    <span class="part part--plain"><code>-</code><small></small></span>
    <span class="part part--2"><code>az1</code><small>zone number</small></span>
  </div>
  <figcaption>An AZ ID names a physical zone; the same ID means the same place in every account</figcaption>
</figure>

Use AZ IDs whenever two accounts must agree: sharing a subnet through AWS Resource Access Manager, placing a database in the same zone as a consumer in another account, or checking that two accounts really use different zones.

```
aws ec2 describe-availability-zones --region us-east-2 --query "AvailabilityZones[].{Name:ZoneName,ID:ZoneId}" --output table
```

```
----------------------------
| DescribeAvailabilityZones|
+-----------+--------------+
|    ID     |    Name      |
+-----------+--------------+
|  use2-az1 |  us-east-2a  |
|  use2-az2 |  us-east-2b  |
|  use2-az3 |  us-east-2c  |
+-----------+--------------+
```

Two more rules. AWS may mark an AZ **constrained** when it cannot grow it any more: you cannot create zonal resources there unless you already have some, and new accounts may eventually stop seeing it. And some Regions show newer accounts fewer zones: N. California gives two to newer accounts. So never hard-code zone names or a count of three; ask the API (or let Terraform's data source do it).

## What belongs where

The scope of a resource decides what you must repeat for resilience.

| Scope | Meaning | Examples |
|---|---|---|
| **Global** | one endpoint, spans Regions | IAM, AWS Organizations, Route 53, CloudFront, Global Accelerator |
| **Regional** | lives in one Region, serves all its AZs | a VPC, an SQS queue, an S3 bucket, an RDS subnet group |
| **Zonal** | lives in one AZ | a subnet, an EC2 instance, an EBS volume |

Three habits follow. Create subnets, and the instances in them, in at least two AZs. Use regional services (a queue, a bucket) for anything that must survive a zone failure. And check the Region selector or `--region` before you panic about "missing" resources: they are almost always in another Region.

## Endpoints

Every API call goes to an **endpoint**, a URL for one service in one Region. SDKs and the CLI build it for you.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>https://</code><small>protocol</small></span>
    <span class="part part--1"><code>dynamodb</code><small>service code</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--2"><code>eu-central-1</code><small>Region code</small></span>
    <span class="part part--3"><code>.amazonaws.com</code><small>domain</small></span>
  </div>
  <figcaption>A regional endpoint: the same service in another Region has its own, independent URL</figcaption>
</figure>

The services with a global endpoint are the global ones above (and the short list in the General Reference: IAM, Organizations, Route 53, CloudFront, Global Accelerator, Cloud WAN, Shield Advanced, WAF Classic). Some services also offer FIPS and dual-stack (IPv4 and IPv6) endpoints. How the CLI and SDKs choose the Region is part of the CLI & SDKs section.

## Local Zones and Wavelength

A **Local Zone** extends a Region towards a city. You enable it, create a subnet in it, and launch supported resources there. It has its own internet connection, and a parent Region handles part of its control plane (API calls). There is no extra fee for enabling it; you pay for the resources, whose prices differ from the parent Region's. Not every service runs there: for example, you cannot create VPC endpoints in Local Zone subnets and Site-to-Site VPN is not available in them.

```
aws ec2 describe-availability-zones --region eu-central-1 --all-availability-zones --filters Name=zone-type,Values=local-zone --query "AvailabilityZones[].[ZoneName,OptInStatus,ParentZoneName]" --output table
```

`--all-availability-zones` includes zones you have not opted in to. A **Wavelength Zone** works the same way inside a telecom carrier's 5G network. The shop uses neither.

> **Key idea:** A Region isolates, AZs inside it fail separately, and the AZ ID, not the zone letter, names a physical place; spread zonal resources over at least two AZs and rely on regional services for state.

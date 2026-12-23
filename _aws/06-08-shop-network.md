---
title: "Shop network"
order: 8
level: vpc
summary: "Putting the pieces together: what the default VPC is and why production does not use it, the three-tier layout for the shop, the order to build it in, Block Public Access and what costs money."
topics: ["default VPC", "three-tier layout", "Block Public Access", "network cost"]
takeaways:
  - "The default VPC is `172.31.0.0/16` with one public `/20` subnet per AZ; use it for experiments, not for the shop."
  - "The shop uses three tiers in each AZ: public (load balancer, NAT), app (private) and data (isolated)."
  - "Build order matters: VPC, subnets, internet gateway, route tables, NAT gateways, then the routes that point at them."
  - "VPC Block Public Access blocks internet gateway traffic for a whole account and Region, with exclusions for what must stay public."
  - "Gateways and tables are free; NAT processing, public IPv4 addresses and cross-AZ traffic are what you pay for."
---

## The default VPC

Every account created after 4 December 2013 has a **default VPC** in each Region, made so that an instance launched without any network settings just works.

| Part | Value |
|---|---|
| VPC block | `172.31.0.0/16` |
| Subnets | one `/20` **default subnet** per AZ, each public |
| Gateway | an internet gateway, attached |
| Routing | the main route table sends `0.0.0.0/0` to the gateway |
| Addressing | default subnets auto-assign a public IPv4 address; DNS hostnames are on |
| Also | a default security group, a default network ACL, the default DHCP options |
| IPv6 | none until you add it |

It is meant for getting started and for something like a public blog. For the shop it is the wrong base: every subnet is public, every account has the same range, so two default VPCs cannot be connected, and a launch that names no subnet silently lands there.

What teams do about it:

- **Leave it alone and never launch into it.** The risk is the instance that was launched by accident.
- **Delete it** in every Region of new accounts. You can create a fresh one later with `create-default-vpc`, but you cannot restore the old one and you cannot mark another VPC as the default. A recreated default VPC may map its subnet ranges to different zones.
- **Stop it from coming back** with the guardrails in the Accounts & Organizations section.

```
aws ec2 describe-vpcs --filters Name=isDefault,Values=true --query "Vpcs[].[VpcId,CidrBlock]" --output text
aws ec2 describe-subnets --filters Name=default-for-az,Values=true --query "Subnets[].[SubnetId,AvailabilityZone,CidrBlock]" --output table
```

> **Note:** A policy that denies `ec2:CreateInternetGateway` does not stop a default VPC from getting a gateway: AWS creates the default VPC for you, and IAM does not apply to what it builds there. Deny `ec2:CreateDefaultVpc` as well.

## The three-tier layout

The shop gets one VPC per environment with the same shape in every AZ it uses (two here; production adds the third the same way).

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 330" role="img" aria-label="The shop VPC in two Availability Zones, a and b. The internet connects to an internet gateway, which reaches the public subnets in both zones; these hold the load balancer and the NAT gateways. Below them are the private app subnets with containers, and below those the isolated data subnets with the database. Each tier exists once per zone.">
    <defs><marker id="a0608-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="322" y="0" width="120" height="34" rx="6" /><text x="382" y="17">internet</text></g>
    <g class="node node--ok"><rect x="322" y="52" width="120" height="34" rx="6" /><text x="382" y="69">igw</text></g>
    <path class="edge" d="M382 34V52" marker-end="url(#a0608-arrow)" />
    <rect class="band" x="0" y="104" width="760" height="218" rx="10" />
    <text class="band-label" x="16" y="120">VPC 10.20.0.0/16</text>
    <path class="edge" d="M366 86L300 134" marker-end="url(#a0608-arrow)" />
    <path class="edge" d="M398 86L464 134" marker-end="url(#a0608-arrow)" />
    <g class="node node--call"><rect x="10" y="134" width="350" height="54" rx="6" /><text x="185" y="152">public a  10.20.0.0/24</text><text x="185" y="174">load balancer, NAT</text></g>
    <g class="node node--call"><rect x="400" y="134" width="350" height="54" rx="6" /><text x="575" y="152">public b  10.20.1.0/24</text><text x="575" y="174">load balancer, NAT</text></g>
    <g class="node node--proc"><rect x="10" y="196" width="350" height="54" rx="6" /><text x="185" y="214">app a  10.20.16.0/20</text><text x="185" y="236">containers, private</text></g>
    <g class="node node--proc"><rect x="400" y="196" width="350" height="54" rx="6" /><text x="575" y="214">app b  10.20.32.0/20</text><text x="575" y="236">containers, private</text></g>
    <g class="node node--ok"><rect x="10" y="258" width="350" height="54" rx="6" /><text x="185" y="276">data a  10.20.64.0/24</text><text x="185" y="298">database, isolated</text></g>
    <g class="node node--ok"><rect x="400" y="258" width="350" height="54" rx="6" /><text x="575" y="276">data b  10.20.65.0/24</text><text x="575" y="298">database, isolated</text></g>
  </svg>
  <figcaption>Left column is zone a, right column zone b: the same three tiers, each in its own subnet</figcaption>
</figure>

| Tier | Route table | Why |
|---|---|---|
| public | `0.0.0.0/0` to the internet gateway | holds only what must face the internet: the load balancer nodes and the NAT gateways |
| app | `0.0.0.0/0` to the NAT gateway of the same AZ (and `::/0` to the egress-only gateway) | the API containers call out to a payment provider but accept traffic only from the load balancer |
| data | `local` only | the database has no path to or from the internet at all |

Who may talk to whom inside the VPC is decided by security groups, not by subnets: the load balancer group may reach the app group on its port, and the app group may reach the database group on 5432. The next section, Securing & connecting VPCs, covers them, and the DNS & load balancing section covers the load balancer.

## Order of building

Some resources need others to exist first, so the order is not arbitrary:

| Step | Create | Needs |
|---|---|---|
| 1 | VPC, with both DNS attributes on | CIDR plan |
| 2 | subnets, tagged, in each AZ | VPC |
| 3 | internet gateway, attached | VPC |
| 4 | route tables and associations | VPC, subnets |
| 5 | Elastic IPs | nothing |
| 6 | NAT gateways (or one regional) | an attached internet gateway, a public subnet and an Elastic IP |
| 7 | routes: `0.0.0.0/0` to the gateway or NAT | the gateways in `available` state |
| 8 | VPC flow logs, security groups, endpoints | the VPC (next section) |

Doing this by hand is fine once, to learn it. After that, write it as code: modules for this exact layout are common in [Terraform and Terragrunt]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}), and CloudFormation can do it too (Deploying to AWS section). The reasons are the same as everywhere else: a review before the change, and the ability to rebuild the same network in staging.

Tag every network object with `Name` and, for cost reports, the tags your tagging plan uses (see the [pricing]({{ site.baseurl }}{% link _aws/01-07-pricing.md %}) module and the Audit & cost section). A `describe-route-tables` full of untagged `rtb-...` rows is unreadable.

## Block Public Access

**VPC Block Public Access (BPA)** is an account-level switch that stops internet traffic through gateways, whatever the route tables and security groups say. It works per Region, and has two modes.

| Mode | Blocks |
|---|---|
| **Bidirectional** | every packet that would enter or leave through an internet gateway or an egress-only gateway |
| **Ingress-only** | everything coming from the internet; NAT gateways and egress-only gateways still allow outbound connections |

It affects internet gateways, egress-only gateways, NAT gateways, internet-facing load balancers, CloudFront VPC origins and a few more. Private traffic (peering, Transit Gateway, VPN, endpoints) is untouched.

**Exclusions** exempt one VPC or subnet from the mode. For the shop, turn on ingress-only mode for the Region and exclude only the public subnets that hold the load balancer. It is a second guard behind the route tables: a mistaken route in the app tier cannot expose it.

```
aws ec2 describe-vpc-block-public-access-options
aws ec2 modify-vpc-block-public-access-options --internet-gateway-block-mode block-ingress
aws ec2 create-vpc-block-public-access-exclusion --subnet-id subnet-0abc123def456789a --internet-gateway-exclusion-mode allow-bidirectional
```

> **Note:** Turn the mode on in a non-production account first, and read what would be affected before the switch in production: the docs have an impact assessment page, and turning on bidirectional mode cuts every public service in that Region at once.

## What costs money

| Free | Billed |
|---|---|
| VPC, subnets, route tables | NAT gateway: per hour and per GB processed |
| internet gateway and egress-only gateway (their traffic is billed as data transfer) | public IPv4 addresses, attached or idle |
| security groups and network ACLs | data transfer out, and traffic between AZs |
| the Amazon DNS resolver | interface endpoints and Transit Gateway attachments (next section) |

For the shop the NAT gateways are the line to watch. Each zone with workloads has one running all month, and every image pulled and package installed through them is processed per gigabyte. The Audit & cost section lists it among the usual cost traps.

## Which design when

| Need | Design |
|---|---|
| a quick test, no production data | the default VPC |
| a small development environment | one NAT gateway (or a NAT instance), accepting that a zone failure cuts egress |
| production | NAT per AZ, or one regional NAT gateway, plus endpoints for AWS services |
| fewest public IPv4 addresses | dual stack with the egress-only gateway for IPv6 destinations |
| strict compliance | isolated subnets, BPA on, and no internet gateway at all in that VPC |

> **Key idea:** The shop's network is one `10.20.0.0/16` VPC with public, app and data subnets in each AZ, built in dependency order and kept private by routes first; leave the default VPC out of it, switch on Block Public Access as a safety net and watch the NAT gateway line on the bill.

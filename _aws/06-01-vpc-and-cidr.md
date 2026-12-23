---
title: "VPC & CIDR"
order: 1
level: vpc
summary: "What a VPC is, what it comes with, how to choose its address range so it never collides with another network, and the quotas that bound it."
topics: ["VPC", "CIDR", "RFC 1918", "secondary CIDR"]
takeaways:
  - "A VPC belongs to one Region and spans all its AZs; its subnets, not the VPC, are tied to a single zone."
  - "An IPv4 VPC block is between `/16` and `/28`; you can add up to four more blocks, but never resize or replace the first."
  - "Pick a `10.x.0.0/16` block that no other VPC, office or data center uses: overlap blocks peering and VPN routing."
  - "Avoid `172.31.0.0/16` (the default VPC) and `172.17.0.0/16` (used by some AWS services and Docker)."
  - "Every new VPC gets a main route table, a default security group, a default network ACL and a DHCP option set."
---

## What a VPC is

A **virtual private cloud (VPC)** is a private network that exists only in your account. Nothing else can reach it unless you build a path in. It looks like a network you would run in a data center (address range, subnets, routers, firewalls), but AWS runs the hardware.

Three facts to keep in mind from the start:

- A VPC lives in **one Region** and covers **every AZ** of that Region. Section 1 called it a regional resource.
- The VPC itself has no zone. Its **subnets** do: each one sits in exactly one AZ (next module).
- The default quota is **5 VPCs per Region** per account, adjustable ([quotas]({{ site.baseurl }}{% link _aws/01-08-arns-and-quotas.md %}) explains how to raise it).

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 210" role="img" aria-label="A VPC named shop with the address block 10.20.0.0/16 inside the Region eu-central-1. Inside it, four planned address groups: public subnets, app subnets, data subnets and a large spare range. Below the VPC, a list of what every VPC includes: main route table, default security group, default network ACL and DHCP option set.">
    <rect class="band" x="0" y="0" width="760" height="150" rx="10" />
    <text class="band-label" x="16" y="18">VPC shop  10.20.0.0/16  in eu-central-1</text>
    <g class="node node--call"><rect x="8" y="40" width="176" height="52" rx="6" /><text x="96" y="57">public</text><text x="96" y="77">/24 at .0 .1 .2</text></g>
    <g class="node node--proc"><rect x="196" y="40" width="176" height="52" rx="6" /><text x="284" y="57">app</text><text x="284" y="77">/20 at .16 .32 .48</text></g>
    <g class="node node--ok"><rect x="384" y="40" width="176" height="52" rx="6" /><text x="472" y="57">data</text><text x="472" y="77">/24 at .64 .65 .66</text></g>
    <g class="node node--muted"><rect x="572" y="40" width="176" height="52" rx="6" /><text x="660" y="57">spare</text><text x="660" y="77">10.20.128.0/17</text></g>
    <text class="edge-label" x="380" y="122">the third octet shows where each group starts</text>
    <g class="node node--muted"><rect x="8" y="164" width="176" height="34" rx="6" /><text x="96" y="181">main route table</text></g>
    <g class="node node--muted"><rect x="196" y="164" width="176" height="34" rx="6" /><text x="284" y="181">default SG</text></g>
    <g class="node node--muted"><rect x="384" y="164" width="176" height="34" rx="6" /><text x="472" y="181">default NACL</text></g>
    <g class="node node--muted"><rect x="572" y="164" width="176" height="34" rx="6" /><text x="660" y="181">DHCP options</text></g>
  </svg>
  <figcaption>The shop VPC: one address block cut into planned groups, plus the four objects every VPC starts with</figcaption>
</figure>

## What comes with a VPC

Creating a VPC also creates four objects you did not ask for.

| Object | What it does | What to do with it |
|---|---|---|
| **Main route table** | decides routing for subnets that have no table of their own | leave it with only the `local` route (Route tables module) |
| **Default security group** | the firewall that new resources get if you name none | do not rely on it; create one group per role (Securing & connecting VPCs section) |
| **Default network ACL** | a subnet-level filter that allows everything | keep until you have a reason to filter |
| **DHCP option set** | tells instances which DNS server and domain to use | the default points at the Amazon DNS server (VPC DNS module) |

Everything else (subnets, gateways, other route tables) you create yourself. A VPC created with the console wizard may add some of these for you; one created with the CLI or Terraform adds none. See the Terraform course for how to describe them as code: [Terraform and Terragrunt]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}).

## The address range

You give a VPC an **IPv4 CIDR block** when you create it. If you need a refresher on CIDR notation and subnet arithmetic, [Addresses & subnets]({{ site.baseurl }}{% link _modules/09-04-addresses-and-subnets.md %}) in the Linux course covers it.

| Rule | Value |
|---|---|
| Block size | between `/16` (65,536 addresses) and `/28` (16 addresses) |
| Recommended ranges | private ranges from RFC 1918: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` |
| Not allowed | `0.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `224.0.0.0/4` |
| Normal form | the CLI and API rewrite `100.68.0.18/18` to `100.68.0.0/18` |
| Public ranges | possible, but the docs then still call the VPC addresses "private IPs" |

A VPC can also have an **IPv6 block** (covered in the IPv6 module). A VPC with only IPv4 is "IPv4 only"; with both it is "dual stack".

### Adding and removing blocks

You cannot resize a block. You can **associate secondary IPv4 blocks** when the first one runs out.

- Default: 5 IPv4 blocks per VPC (the first counts), adjustable up to 50.
- Each new block must be `/16` to `/28` and must not overlap any block already in the VPC.
- AWS adds a `local` route for it to every route table by itself.
- You may remove a secondary block, but never the one you created the VPC with.
- A new block cannot be the same size or larger than a destination already used by a route in any of the VPC's tables.
- Some combinations are refused: if the VPC has a `10.0.0.0/8` block you cannot add `172.16.0.0/12` or `192.168.0.0/16` blocks (and the reverse), and a `10.0.0.0/15` range blocks adding `10.0.0.0/16`. Publicly routable and `100.64.0.0/10` blocks are allowed next to a `10.0.0.0/8` block.

```
aws ec2 associate-vpc-cidr-block --vpc-id vpc-0abc123def456789a --cidr-block 10.21.0.0/16
```

The block goes through the states `associating` then `associated`; use it once it is `associated`.

## Choosing a range that will not hurt later

The address range is the one setting you cannot change afterwards, so spend ten minutes on it.

| Rule | Why |
|---|---|
| Never reuse a range across VPCs that may ever talk to each other | peering and Transit Gateway need non-overlapping ranges; a Direct Connect gateway refuses overlapping VPCs |
| Keep it away from the office and data center ranges | a VPN or Direct Connect link would have to route to two places with the same address |
| Keep a `/16` per VPC even if you use a tenth of it | the cost of a big block is zero; the cost of running out is a migration |
| Avoid `172.31.0.0/16` | the default VPC uses it |
| Avoid `172.17.0.0/16` | some AWS services use it internally, and it is also Docker's usual bridge range |
| Keep a table of who owns which range | a plain file in a repo is enough |

For the shop, one `/16` per environment and Region from `10.20.0.0/14` leaves room:

| Environment | VPC block |
|---|---|
| production, `eu-central-1` | `10.20.0.0/16` |
| staging, `eu-central-1` | `10.21.0.0/16` |
| development, `eu-central-1` | `10.22.0.0/16` |
| spare | `10.23.0.0/16` |

Creating the VPC takes one command; the tag makes it findable.

```
aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=shop-prod}]'
aws ec2 describe-vpcs --filters Name=tag:Name,Values=shop-prod --query "Vpcs[].[VpcId,CidrBlock,State,IsDefault]" --output table
```

## Limits to remember

| Quota | Default | Adjustable |
|---|---|---|
| VPCs per Region | 5 | yes (raising it raises internet gateways per Region too) |
| Subnets per VPC | 200 | yes |
| IPv4 CIDR blocks per VPC | 5 | yes, up to 50 |
| IPv6 CIDR blocks per VPC | 5 | yes, up to 50 |
| Route tables per VPC | 200 | yes |

> **Note:** A VPC is not a security boundary against your own mistakes. A peering link or a Transit Gateway can join two VPCs, and a wrong route can expose a subnet. Separate accounts remain the strong boundary; the Accounts & Organizations section explains the layout.

> **Key idea:** A VPC is a regional private network whose first address block you cannot change, so choose a `10.x.0.0/16` that no other network will ever use, and add secondary blocks only when you must.

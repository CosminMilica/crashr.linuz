---
title: "VPC peering"
order: 5
level: vpc-security
summary: "Connect two VPCs with private addresses: request and accept, routes on both sides, security group references, DNS, the no-overlap and not-transitive rules, quotas, and when a mesh becomes too much."
topics: ["VPC peering", "pcx", "non-transitive", "overlapping CIDR"]
takeaways:
  - "Peering needs a request and an accept, then a route in both VPCs' route tables, then security group rules."
  - "The two VPCs must not overlap in any CIDR block, and a pair can have only one peering connection."
  - "Peering is not transitive, and a peer cannot borrow your internet gateway, NAT, VPN, Direct Connect or gateway endpoint."
  - "Creating a peering connection is free; data crossing AZs or Regions is billed, same-AZ traffic is not."
  - "A request expires after 7 days; the default is 50 active connections per VPC, adjustable up to 125."
---

## Two VPCs, one link

A **VPC peering connection** (ID `pcx-...`) lets resources in two VPCs talk over **private IP addresses** as if they were on one network. The VPCs can belong to one account or two, and can be in the same Region or different ones (inter-Region peering stays on the AWS backbone and is encrypted before it leaves AWS facilities). It is not a gateway, a VPN or a piece of hardware, so there is no single point of failure and no bandwidth cap of its own.

In the shop, CI runners, monitoring and the artifact registry live in a `shared` VPC. Production and staging each peer with it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="Three VPCs in a row: shop-prod 10.20.0.0/16 on the left, shared 10.30.0.0/16 in the middle and shop-staging 10.21.0.0/16 on the right. A peering connection joins prod and shared, and another joins shared and staging. Below, a box says that prod to staging has no path, because peering is not transitive.">
    <defs><marker id="a0705-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="20" width="200" height="64" rx="8" /><text x="100" y="42">shop-prod</text><text x="100" y="64">10.20.0.0/16</text></g>
    <g class="node node--ok"><rect x="280" y="20" width="200" height="64" rx="8" /><text x="380" y="42">shared</text><text x="380" y="64">10.30.0.0/16</text></g>
    <g class="node node--proc"><rect x="560" y="20" width="200" height="64" rx="8" /><text x="660" y="42">shop-staging</text><text x="660" y="64">10.21.0.0/16</text></g>
    <path class="edge" d="M200 52H280" marker-start="url(#a0705-head)" marker-end="url(#a0705-head)" />
    <text class="edge-label" x="240" y="40">pcx-1</text>
    <path class="edge" d="M480 52H560" marker-start="url(#a0705-head)" marker-end="url(#a0705-head)" />
    <text class="edge-label" x="520" y="40">pcx-2</text>
    <path class="edge" d="M100 84V140H210" />
    <path class="edge" d="M660 84V140H550" />
    <g class="node node--call"><rect x="210" y="116" width="340" height="48" rx="8" /><text x="380" y="140">prod to staging: no path</text></g>
    <text class="edge-label" x="380" y="190">peering is not transitive: shared does not forward between its two peers</text>
  </svg>
  <figcaption>Two peering connections do not make a triangle: prod and staging can reach shared, not each other</figcaption>
</figure>

## Setting it up

1. The **requester** asks; the **accepter** (the owner of the other VPC, maybe another account) accepts. An unaccepted request expires after 7 days.
2. **Each side** adds a route for the other VPC's CIDR with the `pcx-` as target.
3. Each side adds **security group** rules (or network ACL rules) that allow the traffic.
4. Optionally, turn on DNS resolution for the peering.

```
aws ec2 create-vpc-peering-connection --vpc-id vpc-0abc123def456789a --peer-vpc-id vpc-0def456789abc0123
aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id pcx-0a1b2c3d4e5f60001
aws ec2 create-route --route-table-id rtb-0a1b2c3d4e5f60001 --destination-cidr-block 10.30.0.0/16 --vpc-peering-connection-id pcx-0a1b2c3d4e5f60001
aws ec2 describe-vpc-peering-connections --query "VpcPeeringConnections[].[VpcPeeringConnectionId,Status.Code,RequesterVpcInfo.CidrBlock,AccepterVpcInfo.CidrBlock]" --output table
```

For another account or Region, add `--peer-owner-id 210987654321` and `--peer-region eu-west-1` to the first command. The last command is the one to run when something does not work: the status must be `active`.

Routes are where you choose **how much** to expose. The destination can be the peer's whole CIDR, a part of it (only the data-tier range) or one `/32`. The same-VPC `local` route is still there. Remember that routing is two-way: a route only on your side lets packets leave, but the reply has no way back. A route that you add while the connection is still `pending-acceptance` shows as `blackhole` until it turns active.

| Step | Common mistake |
|---|---|
| Routes | added to one VPC only, or only to the main route table while the subnets use their own tables |
| Security groups | rule still allows only the local CIDR; reference the peer's group (`sg-...`, or `123456789012/sg-...` across accounts) or its CIDR |
| Network ACLs | blocks the peer CIDR on the subnet |
| Overlap | the request fails when CIDRs overlap; see below |

Referencing a security group of a peer works inside one Region and when the connection is active. A rule that names a group in a peer VPC turns **stale** if that group or the peering connection is deleted, and you remove it like any rule.

## DNS across the link

By default a public DNS hostname of an EC2 instance in the peer VPC resolves to its **public** address, so the traffic would leave the private path. Enable DNS resolution on the peering and the hostname resolves to the **private** address.

```
aws ec2 modify-vpc-peering-connection-options --vpc-peering-connection-id pcx-0a1b2c3d4e5f60001 --requester-peering-connection-options AllowDnsResolutionFromRemoteVpc=true
```

The accepter VPC's owner sets `--accepter-peering-connection-options` for their side; if both VPCs are in one account you can set both at once. The connection must be active, and both VPCs need DNS resolution and DNS hostnames enabled. You cannot query the peer VPC's Amazon DNS server directly. If a VPC uses CIDRs outside the RFC 1918 private ranges, DNS resolution support is also needed for private names to resolve to private addresses.

## Rules and limits

| Rule | Consequence |
|---|---|
| **No overlapping or matching CIDRs**, IPv4 or IPv6, in any block of either VPC | plan the address space first (VPC basics section); you cannot fix it later |
| One peering connection between two VPCs at a time | there is no second link to add for redundancy |
| **Not transitive** | if A-B and A-C exist, B and C still cannot talk; they need their own connection |
| No edge-to-edge routing | the peer cannot use your internet gateway, NAT device, VPN, Direct Connect link or gateway endpoint |
| Jumbo frames | MTU 9001 in one Region, 8500 between Regions |
| Only the VPC owner manages it | participants of a shared VPC cannot create peerings |
| No reverse path forwarding | replies follow your route tables, not the packet's source address, so with several peers that share a CIDR make sure each route sends responses to the right VPC |

Quotas: 50 active peering connections per VPC (raise to 125), 25 outstanding requests, and a request expires after one week (fixed).

**Cost shape:** nothing to create or keep. Data that stays inside one AZ is free, even across accounts. Data that crosses AZs or Regions is billed at the normal transfer rates.

| State | Meaning | Visible for |
|---|---|---|
| `pending-acceptance` | waiting for the accepter | expires after 7 days |
| `active` | traffic can flow, given routes and rules | until deleted |
| `rejected` | accepter said no | 2 days for the requester |
| `failed` | creation failed | 2 hours |
| `deleted` | either side deleted it | 2 hours for the deleter, 2 days for the other |

## When a mesh is too much

For three VPCs a full mesh needs 3 connections, for five it needs 10 and for ten it needs 45, and every one of them needs routes and rules on both sides. Peering stays good for **two or three VPCs** with a simple path: it adds no hourly charge per attachment and no processing fee. Beyond that, or the moment you need on-premises traffic to reach many VPCs or to isolate groups of VPCs, use a transit gateway (next module).

> **Key idea:** peering is a private one-to-one link that costs nothing to hold; add routes on both sides, reference security groups, keep CIDRs unique, and switch to a transit gateway before the mesh grows past a handful of VPCs.

---
title: "Transit Gateway"
order: 6
level: vpc-security
summary: "A Regional hub that connects many VPCs and on-premises links: attachments, TGW route tables with association and propagation, isolation patterns, VPC-side routes, cost shape and peering versus hub."
topics: ["Transit Gateway", "attachment", "route table association", "propagation"]
takeaways:
  - "A transit gateway is a Regional router: each VPC, VPN or Direct Connect gateway is one attachment, not a mesh of links."
  - "An attachment is associated with exactly one TGW route table (used for its outgoing lookups) and may propagate into many."
  - "The defaults associate and propagate everything to one table, so all attachments reach each other; turn them off to isolate."
  - "Attach one subnet per AZ in each VPC (a small dedicated `/28`), and add a route to the TGW in the VPC route tables."
  - "Overlapping VPC CIDRs cannot both be routed (the later routes are not propagated); billing is per attachment-hour plus per GB."
---

## One hub instead of a mesh

A **transit gateway** (TGW, `tgw-...`) is a Regional virtual router that you attach networks to. Each VPC, VPN connection, Direct Connect gateway, peered transit gateway or SD-WAN appliance joins as an **attachment**, and traffic then flows between any two attachments that the routing allows. For 10 VPCs that means 10 attachments, not the 45 peering connections of a full mesh. A transit gateway scales by itself and is highly available by design, so you do not build a second one for redundancy inside a Region.

| Attachment type | Connects | Routes |
|---|---|---|
| VPC | a VPC, through one subnet per AZ | the VPC CIDRs propagate; you add routes in the VPC |
| VPN | a Site-to-Site VPN connection | BGP routes propagate; static routes also possible |
| Direct Connect gateway | an on-premises network over Direct Connect | allowed prefixes propagate |
| Peering | another transit gateway, same or other Region | **static routes only** |
| Connect | an SD-WAN or third-party appliance in a VPC | BGP |

Routing works at layer 3: a packet goes to the attachment named by the **most specific** matching route. A transit gateway supports an MTU of 8500 bytes between VPCs, Direct Connect and peering, and 1500 over VPN.

## Association and propagation

The heart of the design is the **TGW route table**. Two settings tie an attachment to it.

| Term | Meaning |
|---|---|
| **Association** | which table an attachment uses to look up where *its own packets* go. An attachment has exactly one. |
| **Propagation** | which tables learn the attachment's CIDRs, so others can reach it. An attachment can propagate into many tables. |
| **Static route** | a route you write, including a **blackhole** that drops matching traffic; it beats a propagated route to the same CIDR |

A new transit gateway has one default route table that is both the default association and the default propagation table. Every attachment therefore joins it and learns every other, which means **all attachments reach all attachments**. To isolate, disable the two defaults and build your own tables.

The shop needs: production and staging may reach shared services (CI, monitoring) and the office, but not each other. Two tables do it.

| TGW route table | Associated attachments | Propagated into it | Effect |
|---|---|---|---|
| `spokes` | `shop-prod`, `shop-staging` | `shared`, `vpn` | prod and staging learn only shared and on-premises routes |
| `hub` | `shared`, `vpn` | all four | shared and on-premises reach everything |

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="A reachability matrix for the transit gateway. Rows are the source and columns the destination, over prod, staging, shared and on premises. Prod and staging can each reach shared and on premises but not each other. Shared and on premises can reach every other network.">
    <g class="node node--muted"><rect x="0" y="0" width="140" height="36" rx="6" /><text x="70" y="19">from / to</text></g>
    <g class="node node--muted"><rect x="150" y="0" width="140" height="36" rx="6" /><text x="220" y="19">prod</text></g>
    <g class="node node--muted"><rect x="300" y="0" width="140" height="36" rx="6" /><text x="370" y="19">staging</text></g>
    <g class="node node--muted"><rect x="450" y="0" width="140" height="36" rx="6" /><text x="520" y="19">shared</text></g>
    <g class="node node--muted"><rect x="600" y="0" width="140" height="36" rx="6" /><text x="670" y="19">on premises</text></g>
    <g class="node node--proc"><rect x="0" y="46" width="140" height="36" rx="6" /><text x="70" y="65">prod</text></g>
    <g class="node node--muted"><rect x="150" y="46" width="140" height="36" rx="6" /><text x="220" y="65">-</text></g>
    <g class="node node--call"><rect x="300" y="46" width="140" height="36" rx="6" /><text x="370" y="65">no route</text></g>
    <g class="node node--ok"><rect x="450" y="46" width="140" height="36" rx="6" /><text x="520" y="65">yes</text></g>
    <g class="node node--ok"><rect x="600" y="46" width="140" height="36" rx="6" /><text x="670" y="65">yes</text></g>
    <g class="node node--proc"><rect x="0" y="92" width="140" height="36" rx="6" /><text x="70" y="111">staging</text></g>
    <g class="node node--call"><rect x="150" y="92" width="140" height="36" rx="6" /><text x="220" y="111">no route</text></g>
    <g class="node node--muted"><rect x="300" y="92" width="140" height="36" rx="6" /><text x="370" y="111">-</text></g>
    <g class="node node--ok"><rect x="450" y="92" width="140" height="36" rx="6" /><text x="520" y="111">yes</text></g>
    <g class="node node--ok"><rect x="600" y="92" width="140" height="36" rx="6" /><text x="670" y="111">yes</text></g>
    <g class="node node--proc"><rect x="0" y="138" width="140" height="36" rx="6" /><text x="70" y="157">shared</text></g>
    <g class="node node--ok"><rect x="150" y="138" width="140" height="36" rx="6" /><text x="220" y="157">yes</text></g>
    <g class="node node--ok"><rect x="300" y="138" width="140" height="36" rx="6" /><text x="370" y="157">yes</text></g>
    <g class="node node--muted"><rect x="450" y="138" width="140" height="36" rx="6" /><text x="520" y="157">-</text></g>
    <g class="node node--ok"><rect x="600" y="138" width="140" height="36" rx="6" /><text x="670" y="157">yes</text></g>
    <g class="node node--proc"><rect x="0" y="184" width="140" height="36" rx="6" /><text x="70" y="203">on premises</text></g>
    <g class="node node--ok"><rect x="150" y="184" width="140" height="36" rx="6" /><text x="220" y="203">yes</text></g>
    <g class="node node--ok"><rect x="300" y="184" width="140" height="36" rx="6" /><text x="370" y="203">yes</text></g>
    <g class="node node--ok"><rect x="450" y="184" width="140" height="36" rx="6" /><text x="520" y="203">yes</text></g>
    <g class="node node--muted"><rect x="600" y="184" width="140" height="36" rx="6" /><text x="670" y="203">-</text></g>
  </svg>
  <figcaption>Who can start traffic to whom with the two tables above: the lookup uses the table of the sending attachment</figcaption>
</figure>

A reply is a new packet from the other side, so a connection works only if **both** directions have a route. That is why `hub` must hold the prod and staging CIDRs.

## Build it

```
aws ec2 create-transit-gateway --description "shop hub" --options DefaultRouteTableAssociation=disable,DefaultRouteTablePropagation=disable
aws ec2 create-transit-gateway-vpc-attachment --transit-gateway-id tgw-0a1b2c3d4e5f60001 --vpc-id vpc-0abc123def456789a --subnet-ids subnet-0a1b2c3d4e5f60021 subnet-0a1b2c3d4e5f60022
aws ec2 create-transit-gateway-route-table --transit-gateway-id tgw-0a1b2c3d4e5f60001 --tag-specifications 'ResourceType=transit-gateway-route-table,Tags=[{Key=Name,Value=spokes}]'
aws ec2 associate-transit-gateway-route-table --transit-gateway-route-table-id tgw-rtb-0a1b2c3d4e5f60001 --transit-gateway-attachment-id tgw-attach-0a1b2c3d4e5f60001
aws ec2 enable-transit-gateway-route-table-propagation --transit-gateway-route-table-id tgw-rtb-0a1b2c3d4e5f60001 --transit-gateway-attachment-id tgw-attach-0a1b2c3d4e5f60003
aws ec2 search-transit-gateway-routes --transit-gateway-route-table-id tgw-rtb-0a1b2c3d4e5f60001 --filters Name=state,Values=active,blackhole
```

The VPC side is plain routing: **the TGW only receives what your VPC routes send it.**

```
aws ec2 create-route --route-table-id rtb-0a1b2c3d4e5f60001 --destination-cidr-block 10.30.0.0/16 --transit-gateway-id tgw-0a1b2c3d4e5f60001
```

| Detail | Rule |
|---|---|
| Subnets | name **exactly one subnet per AZ** per attachment; the TGW puts an interface there. Workloads in an AZ with no attachment subnet cannot reach the gateway. Traffic bound for a VPC AZ without an attachment subnet is sent by the TGW to another AZ that has one, at no extra TGW charge |
| Dedicated subnets | use a small `/28` subnet only for the attachment, keep its network ACL open and give all attachment subnets the same route table |
| VPC routes | every subnet whose traffic should use the gateway needs a route to it; routes in subnets that are not attachment subnets work only if the same AZ has an attachment subnet |
| Overlap | an attached VPC whose CIDR matches or overlaps an already attached one is attached, but its routes are **not propagated** |
| Appliance (firewall) VPCs | turn on **appliance mode** on that attachment so both directions of a flow use the same AZ |
| Peering attachments | no propagation; add static routes |
| DNS | the TGW does not resolve private hosted zone names of attached VPCs for the others (see the DNS section) |
| Sharing | share the TGW with other accounts through AWS Resource Access Manager; attachments from those accounts need accepting unless auto-accept is on |

**Security groups** can name groups across VPCs on the same TGW in inbound rules, but only when *security group referencing support* is enabled on both the TGW and the VPC attachments. It does not work across TGW peering and not for PrivateLink endpoints, where you fall back to CIDR rules.

A central **shared-services VPC** with interface endpoints, a NAT gateway or a firewall is a common use: spokes route `0.0.0.0/0` or the endpoint CIDRs to the TGW and share one copy of the expensive things.

## Cost and operations

You pay for each **attachment per hour** and for **data processed** through the gateway; by default the account that owns the sending attachment bears the processing charge. A hub with many busy attachments costs more than peering, which is the price of central control.

| Symptom | Check |
|---|---|
| Traffic does not arrive | VPC route to the TGW; TGW route table of the **sending** attachment has the destination; the reply path has its route too |
| Route missing from a table | propagation not enabled for that attachment, or overlapping CIDR, or a static route hides it |
| One AZ cannot reach the TGW | no attachment subnet in that AZ |
| Intermittent drops after migrating from peering | MTU 8500 on both sides: update both VPCs together |

Keep the number of TGW route tables small and write the association and propagation plan down; the console shows the pieces, but not the intent.

## Peering or transit gateway

| | VPC peering | Transit gateway |
|---|---|---|
| Fits | 2 to 3 VPCs, simple paths | many VPCs, on-premises links, isolation groups |
| Transitive | no | yes, as routing allows |
| Share a VPN or Direct Connect | no | yes, through attachments |
| Hourly or per-GB fee | none (cross-AZ and Region data is billed) | per attachment-hour plus per GB |
| Overlapping CIDRs | not allowed | not usable either |
| Isolation | by not peering | by route tables |

> **Key idea:** a transit gateway is a routing hub: association says which table an attachment looks up, propagation says who can find it, and you add a route to the TGW in every VPC; turn off the default table when you need isolation.

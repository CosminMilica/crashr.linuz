---
title: "Route tables"
order: 3
level: vpc
summary: "How the VPC router picks a route: the local route, the main route table, explicit associations, longest-prefix match, route priority and the separate IPv4 and IPv6 rules."
topics: ["route table", "local route", "main route table", "longest prefix"]
takeaways:
  - "Every route table has a `local` route for the VPC range; you cannot delete it, and it makes all subnets reachable from each other."
  - "A subnet uses exactly one route table: the one it is explicitly associated with, or else the main route table."
  - "The most specific matching route wins (longest prefix); `0.0.0.0/0` is the catch-all and loses to everything else."
  - "IPv4 and IPv6 routes are separate: `0.0.0.0/0` says nothing about `::/0`."
  - "A route whose target was deleted stays as `blackhole` until you remove or fix it."
---

## The router and its tables

Every VPC has an implicit router. You never see it as a resource, but the address `.1` of each subnet is its door. Its only input is **route tables**: lists of rules of the form "traffic for this range goes to this target".

| Term | Meaning |
|---|---|
| **Destination** | an IP range (a CIDR), such as `10.20.0.0/16` or `0.0.0.0/0` |
| **Target** | where matching traffic goes: `local`, an internet gateway, a NAT gateway, a peering connection, a Transit Gateway, a gateway endpoint, a network interface, a virtual private gateway |
| **Local route** | the default route for traffic inside the VPC; one per IPv4 block and one for IPv6; always present |
| **Main route table** | the table a subnet uses when you did not choose another one |
| **Custom route table** | any table you create |
| **Association** | the link between a table and a subnet (or a gateway) |

A table has no zone: it belongs to the VPC, and one table can serve many subnets. A subnet is linked to **one** table at a time.

## Reading the lookup

When an instance sends a packet, the router compares the destination with every route and takes the **most specific** one that matches, the one with the longest prefix. `0.0.0.0/0` matches everything, so it is the fallback.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 218" role="img" aria-label="Three example packets from an app instance and the route each one matches in the app route table. A packet to 10.20.64.9 matches the 10.20.0.0/16 route, whose target is local. A packet to 172.30.4.4 matches the 172.30.0.0/16 route, whose target is a peering connection. A packet to 192.0.2.10 matches only the 0.0.0.0/0 route, whose target is a NAT gateway.">
    <text class="edge-label" x="110" y="14">packet to</text>
    <text class="edge-label" x="390" y="14">most specific route</text>
    <text class="edge-label" x="650" y="14">target</text>
    <g class="node node--proc"><rect x="0" y="30" width="220" height="44" rx="6" /><text x="110" y="52">10.20.64.9</text></g>
    <g class="node node--proc"><rect x="0" y="86" width="220" height="44" rx="6" /><text x="110" y="108">172.30.4.4</text></g>
    <g class="node node--proc"><rect x="0" y="142" width="220" height="44" rx="6" /><text x="110" y="164">192.0.2.10</text></g>
    <g class="node node--muted"><rect x="280" y="30" width="220" height="44" rx="6" /><text x="390" y="52">10.20.0.0/16</text></g>
    <g class="node node--muted"><rect x="280" y="86" width="220" height="44" rx="6" /><text x="390" y="108">172.30.0.0/16</text></g>
    <g class="node node--muted"><rect x="280" y="142" width="220" height="44" rx="6" /><text x="390" y="164">0.0.0.0/0</text></g>
    <g class="node node--ok"><rect x="560" y="30" width="196" height="44" rx="6" /><text x="658" y="52">local</text></g>
    <g class="node node--call"><rect x="560" y="86" width="196" height="44" rx="6" /><text x="658" y="108">pcx-0abc...</text></g>
    <g class="node node--call"><rect x="560" y="142" width="196" height="44" rx="6" /><text x="658" y="164">nat-0abc...</text></g>
    <path class="edge" d="M220 52H280" />
    <path class="edge" d="M220 108H280" />
    <path class="edge" d="M220 164H280" />
    <path class="edge" d="M500 52H560" />
    <path class="edge" d="M500 108H560" />
    <path class="edge" d="M500 164H560" />
    <text class="edge-label" x="380" y="206">/16 beats /0, and a /32 would beat both</text>
  </svg>
  <figcaption>The router picks the longest matching prefix; the last row only matches the catch-all</figcaption>
</figure>

Ties and special cases follow a fixed order:

1. longest prefix first, regardless of target type;
2. for the same prefix, a **static** route (internet gateway, NAT gateway, peering, Transit Gateway, gateway endpoint, network interface) beats a route **propagated** from a VPN or Direct Connect;
3. a route that points at a **prefix list** beats a propagated route for the same range;
4. among propagated routes: Direct Connect BGP, then VPN static, then VPN BGP.

Two prefix lists with overlapping ranges and different targets are decided at random (and the winner then stays). Avoid that setup.

## The shop's tables

Keep the **main route table untouched**, with only the `local` route, and give every subnet an explicit association. A new subnet you forget to associate then gets no internet path by accident, which is the safer failure.

| Table | Used by | Routes |
|---|---|---|
| `shop-public` | the three public subnets | `10.20.0.0/16` local; `0.0.0.0/0` to the internet gateway |
| `shop-app-a` | the app subnet in zone a | `10.20.0.0/16` local; `0.0.0.0/0` to the NAT gateway in zone a |
| `shop-app-b` | the app subnet in zone b | `10.20.0.0/16` local; `0.0.0.0/0` to the NAT gateway in zone b |
| `shop-data` | the three data subnets | `10.20.0.0/16` local only |
| main | nothing, explicitly | `10.20.0.0/16` local only |

One table per app subnet is deliberate: each sends outbound traffic to the NAT gateway in its own AZ (NAT gateway module).

```
aws ec2 create-route-table --vpc-id vpc-0abc123def456789a --tag-specifications 'ResourceType=route-table,Tags=[{Key=Name,Value=shop-public}]'
aws ec2 create-route --route-table-id rtb-0abc123def456789a --destination-cidr-block 0.0.0.0/0 --gateway-id igw-0abc123def456789a
aws ec2 associate-route-table --route-table-id rtb-0abc123def456789a --subnet-id subnet-0abc123def456789a
```

Read them back, one row per route:

```
aws ec2 describe-route-tables --filters Name=vpc-id,Values=vpc-0abc123def456789a --query "RouteTables[].{Table:RouteTableId,Subnets:Associations[].SubnetId,Routes:Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]}"
```

To see why one subnet behaves as it does, filter on `association.subnet-id`. If the list is empty, the subnet is using the main table.

## Rules and limits

| Rule | Detail |
|---|---|
| IPv4 and IPv6 | separate: `0.0.0.0/0` does not cover IPv6, so add `::/0` where needed |
| Route more specific than local | allowed when the destination is exactly the range of one subnet and the target is a NAT gateway, a network interface or a Gateway Load Balancer endpoint |
| Reserved ranges | you cannot route `169.254.168.0/22` or `fd00:ec2::/32`; AWS keeps them for the metadata service and the DNS server |
| Main table | you can edit it, but not delete it; replacing it changes the default for every subnet that has no explicit association |
| Deleting a table | only when no subnet is associated with it |
| Quotas | 200 route tables per VPC, 500 routes per table (adjustable to 1,000), 100 propagated routes (fixed) |
| Dead targets | deleting a NAT gateway leaves its routes in the state `blackhole` until you remove them |

**Gateway route tables** are a table associated with an internet gateway or a virtual private gateway instead of a subnet. They steer traffic that enters the VPC through an inspection appliance. It is a niche pattern; you will meet it only in a firewall design.

> **Note:** Repointing a route from one gateway to another can reset connections that were using the old one, which the NAT documentation says explicitly for a switch between NAT devices. Change one table, test, then change the next. For the main table the docs suggest the same: build the replacement as a custom table, attach one subnet to test it, and only then make it the main table.

> **Key idea:** Route tables are the whole network policy of a VPC at layer 3: the most specific route wins, the `local` route keeps the VPC connected, and the shop's rule is a bare main table plus an explicit table for every subnet.

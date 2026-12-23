---
title: "NAT gateway"
order: 5
level: vpc
summary: "How private subnets reach the internet outbound only: zonal and regional NAT gateways, one per AZ, limits, the cost shape, what to watch and when a NAT instance still makes sense."
topics: ["NAT gateway", "regional NAT", "Elastic IP", "egress cost"]
takeaways:
  - "A public NAT gateway lets private resources start connections to the internet; nothing outside can start one back."
  - "A zonal NAT gateway lives in one AZ's public subnet: build one per AZ and route each private subnet to its own."
  - "A regional NAT gateway needs no public subnet, grows with your workloads across AZs and is set up with `--availability-mode regional`."
  - "You pay per hour and per GB processed; traffic to AWS services is cheaper through VPC endpoints."
  - "One IP supports 55,000 simultaneous connections to one destination; watch `ErrorPortAllocation`."
---

## Outbound only

Instances in a private subnet often must call out: install packages, pull images, reach a payment provider's API. A **NAT gateway** lets them do that. Connections must start inside the VPC; the gateway translates the source address, and replies come back through the same translation. A host on the internet cannot open a connection to what sits behind it.

NAT gateways come in two **connectivity types**.

| Type | Needs | Used for |
|---|---|---|
| **Public** (default) | an Elastic IP; a path to an internet gateway | outbound internet access |
| **Private** | no Elastic IP; a route to a Transit Gateway or virtual private gateway | reaching other VPCs or an on-premises network, for example when ranges overlap |

The rest of this module is about public NAT gateways, which are what the shop uses. A private NAT gateway cannot give internet access: if you route its traffic to an internet gateway, the gateway drops it.

## The classic layout: one per AZ

A **zonal** NAT gateway is created in one subnet, so in one AZ. The subnet must be **public**, because the gateway's own traffic goes out through the internet gateway.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Two private app subnets, one in zone a and one in zone b. Each sends its default route to a NAT gateway placed in the public subnet of its own zone. Both NAT gateways send traffic to the single internet gateway of the VPC, which connects to the internet.">
    <defs><marker id="a0605-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="24" width="170" height="44" rx="6" /><text x="85" y="46">app subnet a</text></g>
    <g class="node node--proc"><rect x="0" y="108" width="170" height="44" rx="6" /><text x="85" y="130">app subnet b</text></g>
    <g class="node node--call"><rect x="220" y="24" width="170" height="44" rx="6" /><text x="305" y="46">NAT gateway a</text></g>
    <g class="node node--call"><rect x="220" y="108" width="170" height="44" rx="6" /><text x="305" y="130">NAT gateway b</text></g>
    <g class="node node--ok"><rect x="450" y="66" width="140" height="44" rx="6" /><text x="520" y="88">igw</text></g>
    <g class="node node--muted"><rect x="640" y="66" width="116" height="44" rx="6" /><text x="698" y="88">internet</text></g>
    <path class="edge" d="M170 46H220" marker-end="url(#a0605-arrow)" />
    <path class="edge" d="M170 130H220" marker-end="url(#a0605-arrow)" />
    <path class="edge" d="M390 46L450 82" marker-end="url(#a0605-arrow)" />
    <path class="edge" d="M390 130L450 94" marker-end="url(#a0605-arrow)" />
    <path class="edge" d="M590 88H640" marker-end="url(#a0605-arrow)" />
    <text class="edge-label" x="195" y="14">0.0.0.0/0</text>
    <text class="edge-label" x="195" y="176">0.0.0.0/0</text>
    <text class="edge-label" x="420" y="14">NAT gateways sit in public subnets</text>
  </svg>
  <figcaption>Each AZ routes to the NAT gateway in the same AZ, so a zone failure takes out only its own outbound path</figcaption>
</figure>

Why one per AZ:

- If all AZs share one NAT gateway and its zone fails, every other zone loses internet access.
- Traffic from AZ b through a gateway in AZ a is **cross-AZ traffic**, which is billed on top of the NAT processing fee.

Steps for each zone:

```
aws ec2 allocate-address --domain vpc --tag-specifications 'ResourceType=elastic-ip,Tags=[{Key=Name,Value=shop-nat-a}]'
aws ec2 create-nat-gateway --subnet-id subnet-0abc123def456789a --allocation-id eipalloc-0abc123def456789a --tag-specifications 'ResourceType=natgateway,Tags=[{Key=Name,Value=shop-a}]'
aws ec2 wait nat-gateway-available --nat-gateway-ids nat-0abc123def456789a
aws ec2 create-route --route-table-id rtb-0abc123def456789b --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-0abc123def456789a
```

Notes:

- The VPC must have an internet gateway, or the NAT gateway fails to create (it shows `Failed`, and is deleted after about an hour).
- The subnet needs a free address: the gateway takes a network interface.
- If the zone is "constrained" (the [Regions & zones]({{ site.baseurl }}{% link _aws/01-02-regions-and-zones.md %}) module), NAT gateways cannot be created there; use one from another zone.
- When you delete a NAT gateway, its Elastic IP stays allocated to you (and billed as idle) and the routes pointing at it turn `blackhole`.

## Regional NAT gateway

A **regional** NAT gateway is one resource for the whole VPC. It needs **no public subnet**, has its own route table with a route to the internet gateway, and follows your workloads: when a network interface appears in a new AZ, it expands there, and it contracts when a zone has no workloads. Expansion can take up to 60 minutes; until then, traffic from the new zone is processed in an existing zone.

| | Zonal | Regional |
|---|---|---|
| Created in | one public subnet | the VPC, no subnet |
| Routes | one table per AZ pointing at that AZ's gateway | the same route target for every AZ |
| High availability | you build it (one per AZ) | automatic |
| Elastic IPs | 2 by default, up to 8 | up to 32 per AZ |
| Modes | n/a | automatic (AWS manages addresses and zones, recommended) or manual (you do) |
| Private connectivity | supported | not supported |

```
aws ec2 create-nat-gateway --vpc-id vpc-0abc123def456789a --availability-mode regional
```

The docs recommend a regional gateway for every case that does not need private connectivity. It is the simpler design: one gateway ID in all private route tables. Moving from zonal to regional resets existing connections, so do it in a maintenance window; either create the new one and repoint the routes (new addresses), or delete the old ones first and reuse their addresses (brief outage).

## Limits

| Limit | Value |
|---|---|
| Bandwidth | 5 Gbps, scales automatically to 100 Gbps |
| Packets | 1 million per second, scales to 10 million; above that it drops packets |
| Connections | 55,000 at once per IP address per destination (destination IP, port and protocol) |
| Addresses | 2 Elastic IPs by default per zonal gateway, adjustable up to 8 |
| Gateways per AZ | 5 by default |
| Protocols | TCP, UDP, ICMP |
| Security groups | none can be attached; protect the resources behind it, and use a network ACL on the subnet (ports 1024 to 65535) |
| Idle connections | a connection with no activity for 350 seconds becomes idle and later traffic gets a reset |
| Reached through | not from a peering connection; not from a VPN or Direct Connect gateway unless it goes through a Transit Gateway |

To go beyond a limit, spread resources over more subnets, each with its own gateway, or add addresses.

Long idle connections (database pools, websockets) are the usual victims of the 350-second timeout: set TCP keepalives below it.

## Cost and what to watch

A NAT gateway is billed **per hour while it exists** and **per GB it processes**, on top of data transfer. The processing fee applies to all of it, including traffic that goes to AWS services in the same Region, so a quiet-looking workload that pulls large images or logs through NAT can be a surprise on the bill. Three levers:

1. Keep resources in the same AZ as the gateway they use (or use one per AZ).
2. Send traffic for S3, DynamoDB and other AWS services through **VPC endpoints**, which skip the gateway (Securing & connecting VPCs section).
3. Delete gateways in environments that are idle; they cost money doing nothing.

The metrics (namespace `AWS/NATGateway`, dimension `NatGatewayId`, plus `AvailabilityZone` for regional ones) worth alarming:

| Metric | Means | Alert when |
|---|---|---|
| `ErrorPortAllocation` | the gateway could not get a source port | greater than 0: too many connections to one destination |
| `PacketsDropCount` | packets dropped | more than 0.01 percent of traffic; check the service health page |
| `IdleTimeoutCount` | connections that went idle after 350 s | rising: clients reuse stale connections |
| `BytesOutToDestination` | traffic to the internet | for cost spikes |
| `ActiveConnectionCount` | concurrent TCP connections | trending toward the limits |

The CloudWatch section shows how to alarm on metrics like these.

## NAT instance

A **NAT instance** is an EC2 instance configured to do the same job. The docs recommend a NAT gateway: it is highly available, scales to 100 Gbps and needs no patching. A NAT instance is worth knowing for the cases it still covers: port forwarding, use as a bastion, or a tiny development setup where hourly price matters more than robustness. It can take a security group; you manage its failover and updates yourself.

> **Note:** If private instances cannot reach the internet, check in this order: the gateway state is `available`; the NAT gateway sits in a public subnet whose table routes to the internet gateway; the private subnet's table routes `0.0.0.0/0` to it; no other route steals part of the traffic; the instance's security group allows outbound traffic. The gateway does not answer `ping`, so use `curl` from an instance to test.

> **Key idea:** A NAT gateway gives private resources outbound-only internet access; build one per AZ (or one regional gateway), keep each zone's traffic in its own zone, and treat the per-GB processing fee as the cost that grows with your traffic.

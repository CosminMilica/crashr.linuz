---
title: "Subnets"
order: 2
level: vpc
summary: "How a subnet is tied to one AZ, which five addresses AWS keeps, how to size subnets, and why public, private and isolated are routing decisions, not subnet settings."
topics: ["subnet", "reserved addresses", "public subnet", "auto-assign public IP"]
takeaways:
  - "A subnet lives in exactly one AZ and takes a `/28` to `/16` slice of the VPC block; subnets in one VPC cannot overlap."
  - "AWS keeps five addresses in every IPv4 subnet: `.0`, `.1` (router), `.2` (DNS), `.3` and the last one."
  - "A `/24` gives 251 usable addresses and a `/28` only 11, so size app subnets generously."
  - "Public, private and isolated describe the route table, not a subnet flag."
  - "The subnet attribute `MapPublicIpOnLaunch` is `false` in new subnets and `true` in default-VPC subnets."
---

## One subnet, one zone

A **subnet** is a slice of the VPC's address range that sits in **one AZ**. You launch resources into subnets, never into the VPC directly. To survive a zone failure you need subnets in at least two AZs, and the same layout in each.

| Property | Rule |
|---|---|
| Zone | exactly one AZ; a subnet cannot span zones |
| Size (IPv4) | `/28` to `/16`, carved from a VPC block |
| Overlap | subnets of one VPC cannot overlap |
| Route table | exactly one at a time; many subnets may share one |
| Network ACL | exactly one at a time; the default ACL allows everything |
| IP family | IPv4 only, dual stack, or IPv6 only (needs an IPv6 VPC block) |

There is no way to edit the CIDR of an existing subnet: to get a bigger one you create a new subnet, move the resources and delete the old one. This is why you plan the address table first.

```
aws ec2 create-subnet --vpc-id vpc-0abc123def456789a --availability-zone eu-central-1a --cidr-block 10.20.0.0/24 --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=shop-public-a}]'
```

`--availability-zone-id euc1-az1` is the same option by AZ ID, which is the way to guarantee the same physical zone across accounts (see [Regions & zones]({{ site.baseurl }}{% link _aws/01-02-regions-and-zones.md %})).

## The five reserved addresses

In every IPv4 subnet AWS keeps the first four addresses and the last one. For `10.20.0.0/24`:

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="The addresses of the subnet 10.20.0.0/24 in order: 10.20.0.0 is the network address, 10.20.0.1 is the VPC router, 10.20.0.2 is the DNS server, 10.20.0.3 is reserved for future use, 10.20.0.4 to 10.20.0.254 are yours, and 10.20.0.255 is reserved as the broadcast address.">
    <g class="node node--call"><rect x="0" y="10" width="104" height="60" rx="6" /><text x="52" y="30">.0</text><text x="52" y="52">network</text></g>
    <g class="node node--call"><rect x="112" y="10" width="104" height="60" rx="6" /><text x="164" y="30">.1</text><text x="164" y="52">router</text></g>
    <g class="node node--call"><rect x="224" y="10" width="104" height="60" rx="6" /><text x="276" y="30">.2</text><text x="276" y="52">DNS</text></g>
    <g class="node node--call"><rect x="336" y="10" width="104" height="60" rx="6" /><text x="388" y="30">.3</text><text x="388" y="52">future</text></g>
    <g class="node node--ok"><rect x="448" y="10" width="200" height="60" rx="6" /><text x="548" y="30">.4 to .254</text><text x="548" y="52">yours: 251</text></g>
    <g class="node node--call"><rect x="656" y="10" width="104" height="60" rx="6" /><text x="708" y="30">.255</text><text x="708" y="52">last</text></g>
    <text class="edge-label" x="380" y="104">amber = kept by AWS, teal = usable</text>
    <text class="edge-label" x="380" y="128">a /28 subnet has 16 addresses and 11 usable</text>
  </svg>
  <figcaption>Five of every subnet's addresses are never available to your resources</figcaption>
</figure>

The router and DNS addresses matter later: `.1` is the VPC router your route tables drive, and `.2` is where DNS queries go (VPC DNS module). In a VPC with several blocks, the DNS server address sits in the primary block.

Usable addresses per size:

| Subnet | Addresses | Usable |
|---|---|---|
| `/28` | 16 | 11 |
| `/26` | 64 | 59 |
| `/24` | 256 | 251 |
| `/22` | 1,024 | 1,019 |
| `/20` | 4,096 | 4,091 |

IPv6 subnets reserve the same first four and the last address.

## How big?

Every resource that sits in a subnet uses one or more addresses: instances and their network interfaces, load balancer nodes, NAT gateways, interface endpoints, database instances and container tasks. Autoscaling and rolling deploys briefly need extra addresses on top.

A useful split for a three-tier shop:

| Tier | What lives there | Size | Why |
|---|---|---|---|
| public | load balancer, NAT gateway | `/24` | few resources |
| app | containers, instances | `/20` | scales out; deploys double it for a while |
| data | database, cache | `/24` | few, long-lived |

Do not make subnets as small as possible. Addresses in a `/16` are free; running out of them in the app subnet stops a scale-out in the middle of an incident.

## Public, private, isolated

Nothing in a subnet's settings says "public". The type comes from what its route table contains:

| Type | Route table has | Resources can |
|---|---|---|
| **Public** | a route to an internet gateway | reach the internet, and be reached, if they have a public IP |
| **Private** | no internet gateway route, but a NAT device | reach the internet outward only |
| **Isolated** | only `local` routes | talk to the VPC and nothing else |
| **VPN-only** | a route to a virtual private gateway | talk to your own network over a VPN |

The Route tables module shows the routes; the Internet gateway and NAT gateway modules add the gateways. The docs advise using private subnets for anything that does not need to be reachable from the internet, and a NAT device or a bastion host (or, better, Session Manager from the Systems Manager section) for access.

## Public addresses at launch

Each subnet has an attribute that decides whether a new network interface gets a public IPv4 address (and, for IPv6, an IPv6 address).

| Attribute | Default in a new subnet | Default in a default-VPC subnet |
|---|---|---|
| auto-assign public IPv4 (`MapPublicIpOnLaunch`) | `false` | `true` |
| auto-assign IPv6 | `false` | `false` |

The EC2 launch wizard in the console flips the first attribute to `true` for a subnet it creates. You can still override either setting for a single instance at launch.

```
aws ec2 modify-subnet-attribute --subnet-id subnet-0abc123def456789a --map-public-ip-on-launch
aws ec2 describe-subnets --filters Name=vpc-id,Values=vpc-0abc123def456789a --query "Subnets[].[SubnetId,AvailabilityZone,CidrBlock,MapPublicIpOnLaunch,AvailableIpAddressCount]" --output table
```

The last column, `AvailableIpAddressCount`, is the one to watch: alert on it for app subnets before a scale-out fails.

> **Note:** Set auto-assign only on public subnets, and only if every resource there should be reachable. A resource that gets a public address in a private subnet still cannot be reached from outside, because there is no route to an internet gateway; but the address is billed and the setting hides a design mistake.

> **Key idea:** A subnet is one AZ and one slice of the VPC block, with five addresses taken by AWS; whether it is public, private or isolated is decided by its route table, so size it for growth and keep each tier in its own subnet in every AZ.

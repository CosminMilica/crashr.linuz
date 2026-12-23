---
title: "Internet gateway"
order: 4
level: vpc
summary: "How an internet gateway gives a public subnet its internet path, the four things a resource needs to be reachable, Elastic IP addresses and a checklist for 'it cannot reach the internet'."
topics: ["internet gateway", "public IPv4", "Elastic IP", "reachability"]
takeaways:
  - "An internet gateway is free, redundant and attached to one VPC; one VPC can have only one."
  - "A resource is reachable from the internet only with all four: attached gateway, route to it, public address, and rules that allow the traffic."
  - "The gateway translates addresses one to one: the instance only ever sees its private IP."
  - "An Elastic IP is a static public address that you own until you release it; default quota is 5 per Region."
  - "Public IPv4 addresses are billed, and an unattached Elastic IP shows as an idle address in Cost Explorer."
---

## What the gateway does

An **internet gateway (IGW)** is the door between a VPC and the internet. It is a managed, redundant component that scales by itself, so it brings no availability risk and no bandwidth limit of its own. It supports IPv4 and IPv6. There is **no charge for the gateway**, only the usual data transfer charges of the instances that use it.

- It is **attached to one VPC**, and a VPC can have only one internet gateway.
- It is a **target in route tables**. Without a route that points at it, it does nothing.
- For IPv4 it performs **one-to-one NAT**: your instance only knows its private address; on the way out the gateway rewrites the source to the instance's public address, and on the way in it rewrites the destination back.
- IPv6 addresses are globally unique and public, so there is no translation.

A **public subnet** is a subnet whose route table has a route to the gateway. That is the full definition.

## The four things you need

An instance in a VPC becomes reachable from the internet only when all four of these are true. A fault in any one gives the same symptom (a timeout), so check them in this order.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Four checks in order for internet reachability: first, the internet gateway is attached to the VPC; second, the subnet route table has a route for 0.0.0.0/0 to the gateway; third, the instance has a public IPv4 or an IPv6 address; fourth, the security group and the network ACL allow the traffic. Each check leads to the next.">
    <defs><marker id="a0604-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="20" width="164" height="64" rx="6" /><text x="82" y="42">1 attached</text><text x="82" y="64">gateway</text></g>
    <g class="node node--proc"><rect x="198" y="20" width="164" height="64" rx="6" /><text x="280" y="42">2 route</text><text x="280" y="64">0.0.0.0/0</text></g>
    <g class="node node--proc"><rect x="396" y="20" width="164" height="64" rx="6" /><text x="478" y="42">3 public</text><text x="478" y="64">address</text></g>
    <g class="node node--call"><rect x="594" y="20" width="164" height="64" rx="6" /><text x="676" y="42">4 SG and</text><text x="676" y="64">NACL allow</text></g>
    <path class="edge" d="M164 52H198" marker-end="url(#a0604-arrow)" />
    <path class="edge" d="M362 52H396" marker-end="url(#a0604-arrow)" />
    <path class="edge" d="M560 52H594" marker-end="url(#a0604-arrow)" />
    <text class="edge-label" x="380" y="118">no route: a public IP alone does nothing</text>
    <text class="edge-label" x="380" y="140">no public IP: a route alone does nothing</text>
  </svg>
  <figcaption>All four must hold; the first three are network plumbing, the fourth is the firewall (next section of the course)</figcaption>
</figure>

| Check | Look at | Command |
|---|---|---|
| 1 gateway attached | the gateway's `Attachments` | `describe-internet-gateways` |
| 2 route | the subnet's table (not the main table, unless it has no association) | `describe-route-tables` |
| 3 address | the instance's public IPv4 or IPv6 | `describe-instances` |
| 4 rules | security group and network ACL | Securing & connecting VPCs section |

```
aws ec2 create-internet-gateway --tag-specifications 'ResourceType=internet-gateway,Tags=[{Key=Name,Value=shop}]'
aws ec2 attach-internet-gateway --internet-gateway-id igw-0abc123def456789a --vpc-id vpc-0abc123def456789a
aws ec2 describe-internet-gateways --query "InternetGateways[].[InternetGatewayId,Attachments[0].VpcId,Attachments[0].State]" --output table
```

> **Note:** A public IP address on an instance in a **private** subnet changes nothing: with no route to a gateway, it cannot talk to the internet. The reverse also holds: a route to the gateway without a public address leaves the instance unreachable and unable to start a connection (it needs a NAT gateway for outbound).

## Public IPv4 addresses

There are three ways for an interface to get a public IPv4 address.

| Way | Behaviour |
|---|---|
| **Auto-assign** | the subnet attribute (or the launch option) gives the interface one from Amazon's pool; it is released when the instance stops or terminates |
| **Elastic IP** | an address you allocate to your account and attach; it stays yours until you release it |
| **Bring your own** | an address range you own (BYOIP), a niche option |

A public DNS name for the address (like `ec2-203-0-113-25.eu-central-1.compute.amazonaws.com`) only exists when the VPC has both DNS attributes enabled (VPC DNS module).

### Elastic IP addresses

An **Elastic IP (EIP)** is a static public IPv4 address that is a property of a network interface. Use it when something outside AWS must have a fixed address to allow-list: a customer firewall, an email provider, a NAT gateway's egress address.

| Rule | Detail |
|---|---|
| Quota | 5 per Region by default, adjustable |
| Attached to | one instance or interface at a time; you can move it in one step |
| Primary interface | attaching an EIP releases the interface's auto-assigned public IP; detaching gives it a new one within minutes |
| Scope | regional; IPv6 has no Elastic IPs because IPv6 addresses are already static |
| Tags | you can tag it; to use the tag for cost reports, activate it as a cost allocation tag |
| Cost | public IPv4 addresses are billed by the hour; Cost Explorer shows them as `PublicIPv4InUseAddress (Hrs)`, and an EIP attached to nothing or to a stopped instance as `PublicIPv4IdleAddress (Hrs)` |

```
aws ec2 allocate-address --domain vpc --tag-specifications 'ResourceType=elastic-ip,Tags=[{Key=Name,Value=shop-egress-a}]'
aws ec2 associate-address --allocation-id eipalloc-0abc123def456789a --instance-id i-0abc123def456789a
aws ec2 describe-addresses --query "Addresses[?AssociationId==null].[PublicIp,AllocationId,Tags[?Key=='Name']|[0].Value]" --output table
```

The last command lists **idle** addresses, the ones you pay for and use for nothing. Run it in your regular cost review (the Audit & cost section lists the other traps).

The shop avoids public addresses on workloads altogether: the load balancer lives in the public subnets, the app and data tiers have only private addresses, and the only Elastic IPs are the ones on the NAT gateways.

## When it does not work

| Symptom | Likely cause |
|---|---|
| `curl` from the instance to the internet times out | its subnet's table has no route to a NAT gateway (private subnet) or to the internet gateway (public subnet), or the NAT gateway failed |
| the internet cannot reach a public instance | no public address, or the security group has no inbound rule |
| it worked, then the address changed after a stop and start | it was an auto-assigned address, not an Elastic IP |
| `describe-route-tables` shows `blackhole` | the target was deleted |
| the subnet shows no explicit table | it uses the main table, which should have no gateway route |

For packet-level proof use VPC Flow Logs and Reachability Analyzer, covered in the Securing & connecting VPCs section.

> **Key idea:** The internet gateway is only a door; a resource is public when the gateway is attached, a route points at it, the resource has a public address and the firewall rules allow it, and that last check is where most mistakes hide.

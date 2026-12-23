---
title: "Security groups"
order: 1
level: vpc-security
summary: "The stateful, allow-only firewall on every network interface: rule anatomy, referencing other groups instead of addresses, connection tracking, quotas and a three-tier layout for the shop."
topics: ["security group", "stateful", "source-group", "connection tracking"]
takeaways:
  - "A security group only allows traffic: a new one has no inbound rule and one allow-all outbound rule."
  - "Security groups are stateful, so replies to allowed traffic pass without a matching rule in the other direction."
  - "Name another group as the source (`--source-group`) instead of a CIDR, and a tier follows its instances."
  - "Defaults to know: 60 rules per group and direction, 5 groups per interface, 2,500 groups per Region."
  - "Deleting a rule does not cut a tracked connection at once; a network ACL deny does."
---

## A firewall on the interface

A **security group** is a set of rules attached to **network interfaces**, so it protects whatever owns the interface: an EC2 instance, a load balancer, an RDS database, an interface endpoint. It does not sit on the subnet or on the VPC. Every VPC has security groups, and there is no extra charge for them.

| Property | Rule |
|---|---|
| Rule type | **allow** only; there is no deny rule |
| A new group | no inbound rules (nothing may come in) and one outbound rule that allows everything |
| State | **stateful**: a reply to allowed traffic is allowed in the other direction whatever the rules say |
| Several groups on one interface | their rules are merged; if any rule allows the packet, it passes |
| Changing a rule | applies at once to every interface that uses the group |
| Scope | one VPC; a group can also be associated with other VPCs of the same Region |

Some traffic never meets a security group at all: DNS to the Route 53 Resolver, DHCP, the instance metadata service, the ECS task metadata endpoints, the Amazon Time Sync Service and the addresses reserved for the VPC router. You cannot block them here (DNS has its own firewall product in the Route 53 Resolver).

## Anatomy of a rule

A rule says which traffic may reach the interface (inbound) or leave it (outbound).

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>inbound</code><small>direction</small></span>
    <span class="part part--2"><code>tcp</code><small>protocol</small></span>
    <span class="part part--3"><code>5432</code><small>port</small></span>
    <span class="part part--4"><code>sg-0a1b2c3d4e5f60002</code><small>source: who may connect</small></span>
    <span class="part part--plain"><code>"API to database"</code><small>description</small></span>
  </div>
  <figcaption>One rule of the database group: PostgreSQL from everything that wears the app group</figcaption>
</figure>

| Part | Values |
|---|---|
| Protocol | `tcp` (6), `udp` (17), `icmp` (1) or any protocol number; `-1` means all |
| Port range | one port (`22`) or a range (`7000-8000`); for ICMP a type and code instead |
| Source or destination | an IPv4 or IPv6 CIDR (one host is `/32` or `/128`), a **managed prefix list** ID, or a **security group** ID |
| Description | free text up to 255 characters; fill it in, it is the only documentation a rule has |

Every rule gets an ID (`sgr-...`), which the API and CLI use to change or delete it.

## Point at groups, not at addresses

The strongest feature is the source that is **another security group**. The rule then means "any interface that has that group". New tasks and instances join the tier by wearing the group, and no address list needs updating.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 128" role="img" aria-label="Four boxes in a row. The internet reaches the shop-alb group on port 443. The shop-alb group reaches the shop-app group on port 8080. The shop-app group reaches the shop-db group on port 5432. Each group's inbound rule names the group before it as the source, except shop-alb, which accepts 0.0.0.0/0.">
    <defs><marker id="a0701-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="90" height="84" rx="8" /><text x="45" y="52">internet</text></g>
    <path class="edge" d="M90 52H140" marker-end="url(#a0701-head)" />
    <text class="edge-label" x="115" y="40">443</text>
    <g class="node node--call"><rect x="140" y="10" width="170" height="84" rx="8" /><text x="225" y="32">shop-alb</text><text x="225" y="54">inbound 443</text><text x="225" y="76">from 0.0.0.0/0</text></g>
    <path class="edge" d="M310 52H360" marker-end="url(#a0701-head)" />
    <text class="edge-label" x="335" y="40">8080</text>
    <g class="node node--proc"><rect x="360" y="10" width="170" height="84" rx="8" /><text x="445" y="32">shop-app</text><text x="445" y="54">inbound 8080</text><text x="445" y="76">from shop-alb</text></g>
    <path class="edge" d="M530 52H580" marker-end="url(#a0701-head)" />
    <text class="edge-label" x="555" y="40">5432</text>
    <g class="node node--ok"><rect x="580" y="10" width="170" height="84" rx="8" /><text x="665" y="32">shop-db</text><text x="665" y="54">inbound 5432</text><text x="665" y="76">from shop-app</text></g>
    <text class="edge-label" x="380" y="118">each group names the one before it, never an address range</text>
  </svg>
  <figcaption>The shop as three groups: only the load balancer is open to the world</figcaption>
</figure>

```
aws ec2 create-security-group --group-name shop-app --description "shop API tasks" --vpc-id vpc-0abc123def456789a --tag-specifications 'ResourceType=security-group,Tags=[{Key=Name,Value=shop-app}]'
aws ec2 authorize-security-group-ingress --group-id sg-0a1b2c3d4e5f60002 --protocol tcp --port 8080 --source-group sg-0a1b2c3d4e5f60001
aws ec2 authorize-security-group-ingress --group-id sg-0a1b2c3d4e5f60003 --ip-permissions 'IpProtocol=tcp,FromPort=5432,ToPort=5432,UserIdGroupPairs=[{GroupId=sg-0a1b2c3d4e5f60002,Description="API to database"}]'
```

`--protocol` and `--port` add one rule with one port. A range, a prefix list, an IPv6 CIDR or a description needs `--ip-permissions`, as in the third command.

| Layer | Attached to | Inbound | Outbound |
|---|---|---|---|
| `shop-alb` | the load balancer | 443 from `0.0.0.0/0` | 8080 to `shop-app` |
| `shop-app` | API tasks | 8080 from `shop-alb` | 5432 to `shop-db`, 443 to what the API calls |
| `shop-db` | the database | 5432 from `shop-app` | nothing: replies are allowed by state |

A few rules decide where a group reference works.

| Case | Inbound rule | Outbound rule |
|---|---|---|
| Both groups in the same VPC | yes | yes |
| Across a VPC peering connection (same Region) | yes | yes |
| Across a transit gateway (feature switched on for the gateway and the attachments) | yes | no |
| Peering across Regions | no, use the peer CIDR | no |

A reference matches the **private** addresses of the interfaces in the other group. Traffic that arrives through a NAT gateway or a public address carries a different source address and does not match. A group in another account is written `123456789012/sg-...`.

> **Note:** if a middlebox appliance routes traffic between two subnets, a rule that names the other instance's group does **not** let that traffic pass. Name the other instance's private address or its subnet CIDR instead.

## Stateful in practice

The firewall remembers each allowed connection. That is why the database group needs no outbound rule for replies. Two details matter when you change rules.

| Situation | What happens |
|---|---|
| You delete the rule that allowed a tracked connection | the open connection **keeps working** until it times out |
| A flow is allowed by `0.0.0.0/0` rules in **both** directions on every port | it is **not tracked**, so removing its rule cuts it at once |
| Traffic through a NAT gateway, a Network Load Balancer, an interface endpoint, an egress-only gateway or Lambda | always tracked, whatever the rules look like |
| Tracking table of one instance is full | new packets are dropped; watch the `conntrack_allowance_exceeded` network metric |

When a rule change must end sessions immediately, add a deny in a network ACL (next module). Protocols other than TCP, UDP and ICMP are tracked by address and protocol number only, and a reply of the same kind within 600 seconds is accepted.

## Limits and housekeeping

| Quota | Default | Raise it |
|---|---|---|
| Security groups per Region | 2,500 | yes |
| Rules per group, counted per direction and IP version | 60 | yes |
| Groups per network interface | 5 | yes, up to 16 |
| Rules per network interface | 300 | yes, up to 1,000 |

A customer-managed prefix list in a rule counts as its **maximum size**, not as one rule, so a list that can hold 50 entries uses 50 of your 60. A reference to another group always counts as one. The optional per-group `MaxRules` setting lets one group go beyond 60 while others stay small, as long as the sum on an interface stays under 300.

Habits that keep the layout readable:

- One group per **role** (load balancer, API, database), named after the role, not one per instance.
- Never open 22 or 3389 to `0.0.0.0/0`. Use Session Manager (Systems Manager section) and no inbound administration port at all.
- Do not open wide port ranges, and put a description on every rule.
- The default group allows traffic **from itself** and all outbound. You cannot delete it, and a resource launched without a group gets it, so create your own groups and attach the default group to nothing.
- Before you delete a group, list the interfaces that still use it:

```
aws ec2 describe-network-interfaces --filters Name=group-id,Values=sg-0a1b2c3d4e5f60002 --query "NetworkInterfaces[].[NetworkInterfaceId,Description,PrivateIpAddress]" --output table
aws ec2 describe-security-group-rules --filters Name=group-id,Values=sg-0a1b2c3d4e5f60003 --query "SecurityGroupRules[].[SecurityGroupRuleId,IsEgress,IpProtocol,FromPort,ToPort,CidrIpv4,ReferencedGroupInfo.GroupId]" --output table
```

Only trusted roles should be able to change groups: an `ec2:AuthorizeSecurityGroupIngress` permission is effectively "may open the database to the internet" (IAM section).

> **Key idea:** a security group is a stateful allow-list on the interface; build one per role, let each tier name the group before it as its source, and remember that deleting a rule does not cut an already tracked connection.

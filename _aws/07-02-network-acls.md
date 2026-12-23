---
title: "Network ACLs"
order: 2
level: vpc-security
summary: "The stateless, ordered firewall at the subnet edge: rule numbers, the default and custom ACLs, why replies need ephemeral-port rules, and when to use one next to security groups."
topics: ["network ACL", "stateless", "ephemeral ports", "rule number"]
takeaways:
  - "A network ACL is stateless and ordered: rules are numbered 1 to 32766 and the first match wins."
  - "Replies need their own rule: allow ports 1024-65535 in the other direction and every client type is covered."
  - "A new custom ACL denies everything and is attached to no subnet until you associate it."
  - "Use an ACL for what a security group cannot do: deny a CIDR, or cut established connections at once."
  - "Each subnet has exactly one ACL; the default limit is 20 rules per direction, up to 40."
---

## A filter on the subnet border

A **network ACL** (NACL) allows or denies traffic where it crosses the border of a **subnet**, in either direction. One ACL can serve many subnets, but each subnet has exactly one ACL at a time. There is no charge for ACLs.

| | Security group | Network ACL |
|---|---|---|
| Attached to | the network interface | the subnet (all interfaces in it) |
| Rule types | allow only | allow **and deny** |
| Evaluation | all rules together | numbered rules in order, first match wins |
| Replies | automatic (stateful) | need their own rule (stateless) |
| Source or destination | CIDR, prefix list or security group | CIDR only |
| Traffic inside one subnet | filtered | **not** evaluated: only traffic entering or leaving the subnet |

A packet from the internet to the shop API meets the ACL of the subnet first, then the security group of the interface. On the way out the order is reversed. You can run with security groups alone; an ACL is an optional second layer.

Like security groups, ACLs do not filter DNS to the Route 53 Resolver, DHCP, the instance metadata service, the Time Sync Service or the reserved router addresses.

## Rules and numbers

A rule has a **number** (1 to 32766), a protocol, a port range, a source (inbound) or destination (outbound) CIDR, and **allow or deny**. The ACL checks the rules from the lowest number up and stops at the first match, so a deny with a lower number beats an allow with a higher one. At the end sits an unchangeable rule `*` that denies everything.

- Number in steps of 10 or 100 so you can insert a rule later.
- IPv4 and IPv6 are evaluated separately: a rule for `0.0.0.0/0` never matches IPv6 traffic, so add the `::/0` twin.
- If you give the CLI a CIDR like `100.68.0.18/18`, it is stored in canonical form (`100.68.0.0/18`).

| ACL | What it contains | Attached to |
|---|---|---|
| **Default** (one per VPC) | rule 100 allows all IPv4, 101 allows all IPv6, `*` denies the rest, in both directions | every subnet you did not associate elsewhere |
| **Custom** | only the `*` deny rules until you add more | no subnet until you associate it |

A custom ACL with no rules therefore blocks every packet of the subnets you attach it to, including health checks and replies.

## Stateless: the reply is a second packet

An ACL does not remember anything. A rule that lets requests in does not let the reply out; you write that rule too. The client picks a random **ephemeral port** as its source port, so the reply goes to a port you do not know in advance.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="Two rows. Top row, the request: a client sends to the subnet's network ACL, which needs an inbound allow rule for 443, then to the security group, which allows 443, then to the app. Bottom row, the reply: the app answers through the security group, which allows it automatically because it is stateful, then through the network ACL, which needs an outbound allow rule for ports 1024 to 65535, to the client.">
    <defs><marker id="a0702-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="10">request, destination port 443</text>
    <g class="node node--muted"><rect x="0" y="24" width="100" height="56" rx="8" /><text x="50" y="52">client</text></g>
    <path class="edge" d="M100 52H150" marker-end="url(#a0702-head)" />
    <g class="node node--call"><rect x="150" y="24" width="200" height="56" rx="8" /><text x="250" y="42">network ACL</text><text x="250" y="64">in: allow 443</text></g>
    <path class="edge" d="M350 52H400" marker-end="url(#a0702-head)" />
    <g class="node node--proc"><rect x="400" y="24" width="180" height="56" rx="8" /><text x="490" y="42">security group</text><text x="490" y="64">allows 443</text></g>
    <path class="edge" d="M580 52H630" marker-end="url(#a0702-head)" />
    <g class="node node--ok"><rect x="630" y="24" width="100" height="56" rx="8" /><text x="680" y="52">app</text></g>
    <text class="edge-label" x="380" y="112">reply, destination port = the client's ephemeral port</text>
    <g class="node node--muted"><rect x="0" y="126" width="100" height="56" rx="8" /><text x="50" y="154">client</text></g>
    <path class="edge" d="M150 154H100" marker-end="url(#a0702-head)" />
    <g class="node node--call"><rect x="150" y="126" width="200" height="56" rx="8" /><text x="250" y="144">network ACL</text><text x="250" y="166">out: 1024-65535</text></g>
    <path class="edge" d="M400 154H350" marker-end="url(#a0702-head)" />
    <g class="node node--proc"><rect x="400" y="126" width="180" height="56" rx="8" /><text x="490" y="144">security group</text><text x="490" y="166">automatic</text></g>
    <path class="edge" d="M630 154H580" marker-end="url(#a0702-head)" />
    <g class="node node--ok"><rect x="630" y="126" width="100" height="56" rx="8" /><text x="680" y="154">app</text></g>
  </svg>
  <figcaption>The security group lets the reply through by itself; the network ACL needs an explicit rule for it</figcaption>
</figure>

The range depends on the client's operating system.

| Client | Ephemeral source ports |
|---|---|
| Many Linux kernels, including Amazon Linux | 32768-61000 |
| Windows Server 2008 and later | 49152-65535 |
| Elastic Load Balancing, a NAT gateway, AWS Lambda | 1024-65535 |

Open `1024-65535` for replies unless you know every client. This is the number that people forget most often: a web server whose ACL allows 443 in and nothing out looks completely dead.

If your instance is the **client** (updates, calls to an API), the roles flip: the outbound rule names the server port (443) and the inbound rule allows the ephemeral range.

## A deny list for the public subnet

Security groups cannot say "no", so an ACL is where you block a hostile range. A reasonable ACL for the shop's public subnets:

| Direction | Rule | Protocol and port | CIDR | Action |
|---|---|---|---|---|
| inbound | 90 | all | `198.51.100.0/24` | deny |
| inbound | 100 | TCP 443 | `0.0.0.0/0` | allow |
| inbound | 110 | TCP 1024-65535 | `0.0.0.0/0` | allow (replies to calls the subnet makes) |
| outbound | 100 | TCP 443 | `0.0.0.0/0` | allow |
| outbound | 110 | TCP 1024-65535 | `0.0.0.0/0` | allow (replies to clients) |

Rule 90 sits **before** the allows. If it were numbered 120, rule 100 would match first and the deny would never be reached.

```
aws ec2 create-network-acl --vpc-id vpc-0abc123def456789a --tag-specifications 'ResourceType=network-acl,Tags=[{Key=Name,Value=shop-public}]'
aws ec2 create-network-acl-entry --network-acl-id acl-0a1b2c3d4e5f60001 --ingress --rule-number 90 --protocol -1 --cidr-block 198.51.100.0/24 --rule-action deny
aws ec2 create-network-acl-entry --network-acl-id acl-0a1b2c3d4e5f60001 --ingress --rule-number 100 --protocol tcp --port-range From=443,To=443 --cidr-block 0.0.0.0/0 --rule-action allow
aws ec2 create-network-acl-entry --network-acl-id acl-0a1b2c3d4e5f60001 --ingress --rule-number 110 --protocol tcp --port-range From=1024,To=65535 --cidr-block 0.0.0.0/0 --rule-action allow
aws ec2 create-network-acl-entry --network-acl-id acl-0a1b2c3d4e5f60001 --egress --rule-number 100 --protocol tcp --port-range From=443,To=443 --cidr-block 0.0.0.0/0 --rule-action allow
aws ec2 create-network-acl-entry --network-acl-id acl-0a1b2c3d4e5f60001 --egress --rule-number 110 --protocol tcp --port-range From=1024,To=65535 --cidr-block 0.0.0.0/0 --rule-action allow
```

Attaching the ACL replaces the subnet's current association. Find the association ID first:

```
aws ec2 describe-network-acls --filters Name=association.subnet-id,Values=subnet-0a1b2c3d4e5f60001 --query "NetworkAcls[].Associations[?SubnetId=='subnet-0a1b2c3d4e5f60001'].[NetworkAclAssociationId,NetworkAclId]" --output text
aws ec2 replace-network-acl-association --association-id aclassoc-0a1b2c3d4e5f60001 --network-acl-id acl-0a1b2c3d4e5f60001
```

Rollback is the same command with the ID of the old ACL, so write it down before you switch.

## When to bother

| Use an ACL to | Why not a security group |
|---|---|
| deny a CIDR (abusive range, a partner you cut off) | security groups have no deny rules |
| stop traffic **now**, even on open connections | a tracked connection survives a deleted security group rule; an ACL deny breaks it |
| add a coarse guardrail that survives a careless security group change | for instance, an ACL that only allows SSH from one office range still holds if someone opens port 22 to the world in a security group |

For everything else keep the default ACL and let security groups do the work: a custom ACL is one more place where a forgotten reply rule causes an outage.

> **Note:** a custom ACL with a deny for all traffic from `0.0.0.0/0` or from the subnet's own CIDR also stops load balancer health checks to the targets in that subnet. Keep ACLs open on subnets that hold transit gateway attachment interfaces. Quotas are 20 rules per direction (raisable to 40) and 200 ACLs per VPC; if one change deletes rules and adds more than the quota allows, the deletions happen and the additions do not.

> **Key idea:** a network ACL is a stateless, numbered, first-match filter at the subnet border; it is not your main firewall, but it is the only place to write a deny, and the place where replies need an explicit ephemeral-port rule.

---
title: "Hosted zones"
order: 1
level: dns-and-load-balancing
summary: "How a DNS lookup reaches Route 53, what a hosted zone is, the NS and SOA records, delegating a name from a registrar or a parent zone, and private zones for names inside a VPC."
topics: ["Route 53", "hosted zone", "delegation", "private zone"]
takeaways:
  - "A hosted zone holds the records of one domain; Route 53 gives every zone its own four name servers."
  - "A zone only answers once the parent (registrar or parent zone) delegates to its four name servers."
  - "Two zones with the same name get different name servers, so copy the NS values from the zone you actually fill."
  - "A private hosted zone answers only inside the VPCs you associate, and those VPCs need both DNS attributes set to `true`."
  - "Inside a VPC a missing name in a private zone gives NXDOMAIN, it does not fall back to public DNS."
---

## From a name to an address

Before your shop gets a single request, a browser has to turn `shop.example.com` into an IP address. A **recursive resolver** (usually the internet provider's) does that work for the client, asking one **authoritative name server** after another until one knows the answer.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A recursive resolver on the left asks three authoritative servers on the right in order. First it asks a root server, which points to the .com servers. Second it asks a .com server, which points to the four Route 53 name servers of the zone. Third it asks a Route 53 name server, which returns the address from the record. The resolver caches each answer for its time to live.">
    <defs><marker id="a0801-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="190" height="194" rx="8" /><text x="95" y="86">recursive</text><text x="95" y="108">resolver</text></g>
    <g class="node node--muted"><rect x="450" y="0" width="290" height="46" rx="8" /><text x="595" y="23">root servers</text></g>
    <g class="node node--muted"><rect x="450" y="74" width="290" height="46" rx="8" /><text x="595" y="97">.com servers</text></g>
    <g class="node node--ok"><rect x="450" y="148" width="290" height="46" rx="8" /><text x="595" y="171">Route 53 name servers</text></g>
    <path class="edge" d="M190 23H450" marker-end="url(#a0801-arrow)" />
    <path class="edge" d="M190 98H450" marker-end="url(#a0801-arrow)" />
    <path class="edge" d="M190 171H450" marker-end="url(#a0801-arrow)" />
    <text class="edge-label" x="318" y="14">1 ask: go to .com</text>
    <text class="edge-label" x="318" y="88">2 ask: go to 4 NS</text>
    <text class="edge-label" x="318" y="162">3 ask: 192.0.2.10</text>
  </svg>
  <figcaption>The .com servers know which four Route 53 name servers hold the zone; those four hold the records you wrote</figcaption>
</figure>

The resolver keeps what it learns: the name servers of your domain are typically cached for about two days, and an answer lives as long as the record's TTL. That is why a change in DNS is never instant (the Records module has the numbers).

## What a hosted zone is

A **hosted zone** is the container for the records of one domain and everything below it. It has the same name as the domain: the zone `example.com` holds `www.example.com`, `shop.example.com` and `a.b.shop.example.com`. Every record in it must end with the zone name.

When you create a public zone, Route 53 adds two records by itself:

| Record | Holds | Touch it? |
|---|---|---|
| **NS** (same name as the zone) | the four authoritative name servers of this zone, such as `ns-2048.awsdns-64.com` | almost never |
| **SOA** | zone base data and the **negative caching** time: how long resolvers remember "this name or type does not exist" (the lesser of the SOA minimum and the SOA record's TTL, 900 seconds by default) | rarely |

The four names are different for every zone. Two details follow from that:

- You can create **more than one zone with the same name**. Each gets its own name servers, and Route 53 never mixes their records. Only the zone the world is delegated to is ever asked.
- You cannot change the name servers of an existing zone. If you have many domains to migrate, the API (not the console) can build a **reusable delegation set**, one group of four servers shared by many zones, so the registrar entry is the same for all of them.

## Delegation: who points at your zone

A zone answers only if its parent says so. The parent holds NS records that name the child's servers:

| You own | Where the NS records go |
|---|---|
| a domain you registered | the registrar's name server setting (Route 53 sets it for domains it registers) |
| a subdomain such as `shop.example.com` in its own zone | an NS record named `shop` in the **parent** zone `example.com`, with the four child servers as values |

Delegate always from the direct parent. Delegating `www.dept.example.com` from the `example.com` zone, skipping the `dept.example.com` zone, may fail or work only sometimes.

Splitting a subdomain into its own zone is the usual way to give a team or an AWS account control of a part of the namespace. The parent keeps the delegation and the child owns every record below it.

> **Note:** A common outage: someone creates a second zone for the same domain, fills it with records, and the registrar still points at the first zone. Nothing changes for users. Always read the name servers from the zone you edited and compare them with what the registrar lists.

## Registering a domain

Route 53 is also a registrar (a reseller for Amazon Registrar and a partner registrar). Registering a domain there creates a public hosted zone with the matching name and points the registration at it. You choose the auto-renewal setting and the transfer lock. Domain registration is managed only through the Route 53 control plane in `us-east-1`. If the domain is registered elsewhere, nothing forces you to move it: keep the registrar and point its name server setting at your Route 53 zone.

## Private hosted zones

A **private hosted zone** holds names that only your VPCs should resolve, such as `db.shop.internal` for the database endpoint. It answers queries that come from the VPCs you associate with it, through the VPC resolver (the DNS inside a VPC is explained in the VPC section) and from nowhere else.

| | Public hosted zone | Private hosted zone |
|---|---|---|
| Answers | anyone on the internet | only the associated VPCs |
| Delegation | needed (registrar or parent zone) | none; association replaces it |
| Name servers | four, visible in the zone | not used by clients |
| Needs | nothing | VPC attributes `enableDnsSupport` and `enableDnsHostnames` both `true` |
| Routing policies | all | simple, failover, multivalue, weighted, latency, geolocation, geoproximity, AZ-affinity |

Rules that decide which zone answers inside a VPC:

- The resolver picks the **most specific matching zone name**: with private zones `example.com` and `accounting.example.com`, a query for `seattle.accounting.example.com` goes to `accounting.example.com`.
- If a private zone matches but the **name does not exist** in it, the answer is NXDOMAIN. The resolver does **not** try public DNS. Only the advanced hosted zone tier has a switch (public DNS fallback) that changes this.
- A **Resolver forwarding rule** for the same domain wins over a private zone.
- Same name in a public and a private zone gives **split-view DNS**: the world sees the public records and the VPC sees the private ones, which is a clean way to point `shop.example.com` at a private load balancer inside the VPC.
- If you run your own DNS servers in the VPC, they must forward private names to the VPC resolver at the base address plus two (`10.0.0.2` for a `10.0.0.0/16` VPC).
- Creating a private zone needs EC2 permissions as well as Route 53 permissions.

The zone is created with one VPC from the same account. Further VPCs can be associated later, including VPCs of other accounts, but only from the CLI or API: the zone's account first authorizes the association, then the VPC's account makes it, and the authorization is best deleted afterwards (that does not undo the association).

## Hosted zone tiers

Each zone has one tier. `STANDARD` is the default and costs nothing extra: it includes standard change guardrails and accelerated recovery. `ADVANCED` costs more and adds guardrails that block deleting records and delegations still in use, change history (who changed which record, and when) and public DNS fallback for private zones. Changing the tier changes no record. Route 53 itself is billed per hosted zone per month plus per query, with no minimum.

## Commands

```
aws route53 create-hosted-zone --name example.com --caller-reference 2026-12-23-example-com
aws route53 list-hosted-zones-by-name --dns-name example.com
aws route53 get-hosted-zone --id $ZONE_ID --query DelegationSet.NameServers
```

The first command prints the zone ID and the four name servers. The caller reference is a unique string that makes a retry safe (the same reference is rejected as a duplicate instead of creating a second zone). The last command is the one to run when you need the values for the registrar or the parent zone.

A private zone is created with a VPC, and more VPCs, even from another account, are added in two steps:

```
aws route53 create-hosted-zone --name shop.internal --caller-reference 2026-12-23-shop-internal --vpc VPCRegion=eu-central-1,VPCId=vpc-0abc123def456789a --hosted-zone-config PrivateZone=true,Comment="shop private names"
aws route53 create-vpc-association-authorization --hosted-zone-id $ZONE_ID --vpc VPCRegion=eu-central-1,VPCId=vpc-0abc123def456789a
aws route53 associate-vpc-with-hosted-zone --hosted-zone-id $ZONE_ID --vpc VPCRegion=eu-central-1,VPCId=vpc-0abc123def456789a
```

For a VPC of another account, run the second command in the account that owns the zone and the third in the account that owns the VPC. A VPC of the same account needs only the third. Terraform does the same with the `aws_route53_zone` resource (see the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %})).

> **Key idea:** a hosted zone is a set of records plus four name servers, and it only answers after the registrar or parent zone delegates to those four; a private zone answers only inside the VPCs it is associated with.

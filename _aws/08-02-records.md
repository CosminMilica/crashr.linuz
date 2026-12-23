---
title: "Records"
order: 2
level: dns-and-load-balancing
summary: "The record types you actually use, alias records versus CNAME, TTL choices, and how to change records safely with change batches."
topics: ["record types", "alias record", "TTL", "change-resource-record-sets"]
takeaways:
  - "An alias record points at an AWS resource, works at the zone apex, is free to query and has no TTL setting."
  - "A CNAME cannot sit at the zone apex or share its name with any other record."
  - "Lower the TTL to 300 before a risky change and raise it again once the change proves right."
  - "Use `UPSERT` in a change batch: it creates the record or replaces it, so a rerun does nothing new."
  - "A record is in force worldwide when its change reaches `INSYNC`; wait for it in automation."
---

## What a record is

A **record** (also called a resource record set) tells Route 53 how to answer one question: "what is the value of this name, for this type?" Every record has the same core:

| Field | Meaning | Example |
|---|---|---|
| **Name** | the domain or subdomain, ending with the zone name | `shop.example.com` |
| **Type** | what kind of value it holds | `A` |
| **Value(s)** | one or more values, one per line in the console | `192.0.2.10` |
| **TTL** | seconds a resolver may cache the answer | `300` |

Records with a routing policy (next module) add a **set identifier** and the policy's own fields. A trailing dot on a name is optional: `shop.example.com` and `shop.example.com.` are the same.

## The types you will meet

| Type | Holds | Typical use |
|---|---|---|
| **A** / **AAAA** | an IPv4 / IPv6 address | a server or an Elastic IP; alias targets use these types too |
| **CNAME** | another name | `www` pointing at a name in another DNS service |
| **MX** | priority and mail server name (lowest priority number first) | mail; the target must be a name with an A or AAAA record, never a CNAME |
| **TXT** | quoted strings, up to 255 characters each (split longer values into several strings) | domain verification, SPF-style mail policy |
| **NS** | name servers | delegating a subdomain to another zone (hosted zones module) |
| **CAA** | which certificate authorities may issue for the name | pin issuance to the CA you use |
| **SRV** | priority, weight, port and host | services that discover each other by DNS |
| **PTR** | a name for an address | reverse lookups |
| **SOA** | zone base data | created for you |

Newer types such as HTTPS and SVCB exist; you will only need them when a client or CDN feature asks for them. The old `SPF` type is not recommended: put the policy in a `TXT` record.

Use CAA to allow only the CA that issues your certificates. For ACM the value must name one of `amazon.com`, `amazontrust.com`, `awstrust.com` or `amazonaws.com`, for example `0 issue "amazon.com"`. A CA that finds no CAA record for a subdomain looks at the parent domain.

## Alias or CNAME

Your shop's load balancer has a name like `shop-alb-1234567890abcdef.eu-central-1.elb.amazonaws.com`. Two record kinds can point `shop.example.com` at it.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Two ways to resolve shop.example.com. With a CNAME record the resolver asks Route 53, gets the load balancer name back, then asks again for the address, so there are two queries. With an alias record the resolver asks Route 53 once and Route 53 answers with the load balancer addresses directly.">
    <defs><marker id="a0802-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="24">CNAME</text>
    <g class="node node--muted"><rect x="110" y="0" width="140" height="40" rx="6" /><text x="180" y="20">resolver</text></g>
    <g class="node node--call"><rect x="340" y="0" width="190" height="40" rx="6" /><text x="435" y="20">Route 53: name</text></g>
    <g class="node node--muted"><rect x="620" y="0" width="120" height="40" rx="6" /><text x="680" y="20">resolver</text></g>
    <path class="edge" d="M250 20H340" marker-end="url(#a0802-arrow)" />
    <path class="edge" d="M530 20H620" marker-end="url(#a0802-arrow)" />
    <text class="edge-label" x="295" y="60">1 query</text>
    <text class="edge-label" x="575" y="60">2 asks again</text>
    <text class="edge-label" x="40" y="124">alias</text>
    <g class="node node--muted"><rect x="110" y="100" width="140" height="40" rx="6" /><text x="180" y="120">resolver</text></g>
    <g class="node node--ok"><rect x="340" y="100" width="190" height="40" rx="6" /><text x="435" y="120">Route 53: IPs</text></g>
    <path class="edge" d="M250 120H340" marker-end="url(#a0802-arrow)" />
    <text class="edge-label" x="295" y="156">1 query, answer</text>
  </svg>
  <figcaption>A CNAME costs the resolver a second lookup; an alias is answered by Route 53 in one step</figcaption>
</figure>

| | Alias | CNAME |
|---|---|---|
| Can point at | selected AWS resources (load balancers, CloudFront, S3 website endpoints, API Gateway, interface endpoints, Global Accelerator and others) or another record in the same zone | any name, inside or outside Route 53 |
| At the zone apex (`example.com`) | yes | **no**, the DNS protocol forbids it |
| Other records at the same name | allowed (it is a normal A or AAAA) | **none**: a CNAME must be alone at its name |
| Query charge | free when the target is an AWS resource | charged; a CNAME to a name in a Route 53 zone counts as two queries |
| TTL | not settable: Route 53 uses the resource's own TTL (60 seconds for a load balancer) | you set it |
| Seen with `dig` | as an `A` or `AAAA` record | as a `CNAME` |
| Answers | only when name and type match the query | for any type asked at that name |
| Tracks the target | yes: if the load balancer's addresses change, answers change | name only, the resolver does the second step |

Rules for alias records:

- The alias has the **type of the thing it points to**, almost always `A`, and also `AAAA` if the load balancer or CloudFront distribution has IPv6.
- It needs the target's **hosted zone ID** and DNS name. For a load balancer, read both from `describe-load-balancers` (`CanonicalHostedZoneId` and `DNSName`); CloudFront always uses `Z2FDTNDATAQYW2`.
- A CloudFront alias works only in a public zone, and the record name must match an alternate domain name of the distribution.
- An S3 alias works only for a bucket set up as a website endpoint, and the record name must equal the bucket name.
- **Evaluate Target Health** lets the alias inherit the health of the target (failover module).

Use an alias for AWS targets and a CNAME only where you must point at a name outside Route 53 or inside a service that gives no alias.

## TTL

The **TTL** is how long a resolver may keep an answer. A long TTL means fewer queries, lower cost and faster lookups, but a change reaches users slowly. A short TTL does the opposite. The recommended range is 60 to 172,800 seconds.

| Record | Common TTL |
|---|---|
| delegations (NS), MX and other records that rarely change | 3,600 to 86,400 |
| web records you may repoint | 300 |
| records used for failover | 60 to 120 |

Before a risky change (a migration, a cutover), drop the TTL to a short value such as 300 and wait at least the **old** TTL, make the change, watch it, and then raise the TTL. The old, long TTL is already in caches around the world: lowering it only helps once those copies have expired.

Missing names are cached too. A resolver that got "does not exist" (NXDOMAIN) or "no record of that type" (NODATA) keeps that answer for the lesser of the SOA minimum and the SOA's own TTL. If you delete a record by mistake and recreate it, users can keep seeing "not found" until that time passes.

## Changing records

You change records with **change batches**: a list of actions applied together as one atomic change. The actions are `CREATE` (fails if the record exists), `DELETE` (must repeat the exact current values) and `UPSERT` (create or replace). Prefer `UPSERT`: running the same file twice leaves the same state.

```json
{
  "Comment": "shop entry point",
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z0ALB123EXAMPLE",
          "DNSName": "shop-alb-1234567890abcdef.eu-central-1.elb.amazonaws.com",
          "EvaluateTargetHealth": true
        }
      }
    },
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "www.shop.example.com",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{ "Value": "shop.example.com" }]
      }
    }
  ]
}
```

```
aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID --change-batch file://shop-records.json
aws route53 list-resource-record-sets --hosted-zone-id $ZONE_ID --query "ResourceRecordSets[?Type=='A'].[Name,TTL]" --output table
aws route53 test-dns-answer --hosted-zone-id $ZONE_ID --record-name shop.example.com --record-type A
aws route53 get-change --id /change/C0123456789EXAMPLE
```

`change-resource-record-sets` returns a change ID with status `PENDING`. It becomes `INSYNC` when the change is on all Route 53 name servers, usually within a minute. A pipeline that needs the new record before the next step (for example before requesting a certificate that validates through it) should wait for `INSYNC`. `test-dns-answer` asks Route 53 itself what it would answer, so it checks the zone before you touch the registrar or any resolver cache.

> **Note:** With a records file in Git and `UPSERT`, a pipeline can own the zone. Keep one owner per record: a value edited by hand is overwritten by the next `UPSERT`, and a `CREATE` of an existing name fails the whole batch.

> **Key idea:** pick the alias for anything on AWS and a short, deliberate TTL for anything you may need to move, and change records through `UPSERT` batches that you wait on until `INSYNC`.

---
title: "Routing policies"
order: 3
level: dns-and-load-balancing
summary: "How Route 53 picks an answer when a name has several records: simple, weighted, latency, geolocation, geoproximity, failover and multivalue, with a decision table and a weighted canary."
topics: ["routing policy", "weighted", "latency", "geolocation"]
takeaways:
  - "Every record set of one name and type uses exactly one routing policy, and each record needs a unique set identifier."
  - "Weighted weights run 0 to 255; share = weight divided by the sum, and weight 0 stops traffic to that record."
  - "Latency routing follows measured delay to AWS Regions, geolocation follows where the user is: pick by what you need to promise."
  - "For latency, geolocation and geoproximity always add a default record, or some users get no answer."
  - "DNS splits answers per resolver and cache, not per request, so it is a coarse tool compared with a load balancer."
---

## One name, several records

A simple record gives one answer. When the same name must lead to different places depending on who asks, how healthy things are or what you want to test, you create **several records with the same name and type** and give each a routing policy. Route 53 then chooses one record per query.

Rules that apply to all policies:

- Records of one name and type share one policy. You cannot mix a weighted record and a plain record at the same name and type.
- Each record in the group has a unique **set identifier**, a label you choose (`blue`, `frankfurt`).
- A policy can sit on top of other policies by using alias records, for example latency first, then weighted inside each Region. Route 53 walks the tree from the top.
- Health checks (next module) remove unhealthy records from the choice for every policy except simple.
- All of them work in public zones. Private zones support all except IP-based routing.

## The policies

| Policy | Picks the record by | Use it for | Pitfall |
|---|---|---|---|
| **Simple** | nothing; all values of one record come back in random order | one resource, or a few that you do not need to health check | values are not health checked |
| **Weighted** | the weight of each record (0 to 255) | canary releases, migrations, A/B tests | splits DNS answers, not requests |
| **Latency** | lowest measured latency from the user to the Region of each record | the same app in several Regions | latency data comes from AWS Regions and shifts over time |
| **Geolocation** | where the query comes from: continent, country, or US state | content language, licensing limits, a predictable user-to-endpoint mapping | an unmapped location needs a default record |
| **Geoproximity** | distance between user and resource, moved by a bias | steer more or less traffic to a Region | needs a bias plan; maps live in Traffic Flow |
| **IP-based** | the client's source IP range, from CIDR collections you define | send known networks (a partner, an ISP) to a chosen endpoint | you must own the list of ranges |
| **Multivalue answer** | up to eight healthy records, chosen at random | cheap health-checked spread across a few IPs | not a replacement for a load balancer |
| **Failover** | primary healthy, otherwise secondary | active-passive disaster recovery | the secondary must really work (next module) |
| **AZ-affinity** | the Availability Zone, zone group or Region the query comes from, with fallback | keep traffic in the same AZ | needs a global record as the fallback |

### Weighted

Weights are relative: Route 53 sums the weights of the group and each record gets its weight divided by that sum. Weights 95 and 5 give a 95 to 5 split. A weight of 0 sends no traffic to that record, and if every weight in the group is 0 the traffic is split equally, so you cannot switch a whole group off by accident. Use delete to stop routing to a record for good.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 184" role="img" aria-label="A resolver asks Route 53 for shop.example.com. Route 53 holds two weighted records. The first, blue, has weight 95 and points to the current load balancer. The second, green, has weight 5 and points to the new load balancer. About 95 out of 100 answers contain the blue address and 5 out of 100 contain the green one.">
    <defs><marker id="a0803-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="56" width="150" height="56" rx="8" /><text x="75" y="75">resolver</text><text x="75" y="97">asks A</text></g>
    <g class="node node--call"><rect x="220" y="56" width="190" height="56" rx="8" /><text x="315" y="75">Route 53</text><text x="315" y="97">weighted set</text></g>
    <g class="node node--proc"><rect x="500" y="0" width="240" height="56" rx="8" /><text x="620" y="19">blue, weight 95</text><text x="620" y="41">current ALB</text></g>
    <g class="node node--ok"><rect x="500" y="116" width="240" height="56" rx="8" /><text x="620" y="135">green, weight 5</text><text x="620" y="157">new ALB</text></g>
    <path class="edge" d="M150 84H220" marker-end="url(#a0803-arrow)" />
    <path class="edge" d="M410 70L500 36" marker-end="url(#a0803-arrow)" />
    <path class="edge" d="M410 98L500 140" marker-end="url(#a0803-arrow)" />
    <text class="edge-label" x="428" y="40">95%</text>
    <text class="edge-label" x="428" y="158">5%</text>
  </svg>
  <figcaption>The shares are the weight over the sum; changing the two numbers moves the traffic step by step</figcaption>
</figure>

```json
{
  "Comment": "canary: 5 percent to the new load balancer",
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "SetIdentifier": "blue",
        "Weight": 95,
        "AliasTarget": {
          "HostedZoneId": "Z0ALB123EXAMPLE",
          "DNSName": "shop-blue-1234567890abcdef.eu-central-1.elb.amazonaws.com",
          "EvaluateTargetHealth": true
        }
      }
    },
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "SetIdentifier": "green",
        "Weight": 5,
        "AliasTarget": {
          "HostedZoneId": "Z0ALB123EXAMPLE",
          "DNSName": "shop-green-1234567890abcdef.eu-central-1.elb.amazonaws.com",
          "EvaluateTargetHealth": true
        }
      }
    }
  ]
}
```

Raise the green weight in steps and compare error rate and latency between the two ([Golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}) lists what to watch). Finish with blue at 0 and then delete it; [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) covers canary and blue-green in general. A weighted shift needs a short TTL to be quick, and it never moves clients that hold a cached answer. For a per-request split between two target groups behind one load balancer, use the weighted forward action of the load balancer (Listeners module): it works on requests, not on DNS answers.

### Latency and geolocation

**Latency** routing needs one record per AWS Region, each with the `Region` field. Route 53 looks up measured latency between the user's network and each Region and answers with the best record. The data reflects traffic between users and AWS Regions, so it is only an estimate for resources outside AWS Regions.

**Geolocation** routing answers by the user's location: a continent, a country or a US state. If records overlap (one for Europe, one for Germany), the smallest region wins. Locations are guessed from the resolver or from the client subnet that the resolver passes along (EDNS0), and some addresses map to no location.

Both need a **default record** for users that match nothing. Without one, those users get an answer-less response. Use latency when you want the fastest Region and can live with it changing; use geolocation or geoproximity when you need predictable, explainable routing, for example "German users stay in Frankfurt".

### Geoproximity, IP-based, multivalue, AZ-affinity

- **Geoproximity** sends users to the closest resource (an AWS Region or a latitude and longitude). A **bias** from 1 to 99 grows the area a resource serves and one from -1 to -99 shrinks it, which moves load to neighbours. The map editor is part of Traffic Flow.
- **IP-based** routing matches the client address against CIDR blocks (/0 to /24 for IPv4) grouped in CIDR locations and collections.
- **Multivalue answer** returns up to eight healthy records, different for different resolvers. Clients that cache one address can try another when it fails.
- **AZ-affinity** answers with a resource in the same AZ, zone group or Region as the query, and falls back to a less specific record.

### Failover

A **primary** and a **secondary** record: the primary answers while it is healthy, the secondary when it is not. It is the subject of the next module.

## Which policy

| You want to | Use |
|---|---|
| point one name at one load balancer | simple alias |
| try a new release on a small share | weighted |
| run the shop in two Regions and serve the closer one | latency, each Region with an alias and Evaluate Target Health |
| keep users of a country in a given Region | geolocation, plus a default record |
| stay up when the main site is down | failover, or health-checked records in any policy |
| spread over a few IPs without a load balancer | multivalue |

> **Note:** DNS only chooses an address. Each resolver, and every browser or library behind it, caches the answer for the TTL, and one resolver can serve millions of users. A 95 to 5 weighted split is an average over many lookups, not a promise per request, and it cannot drain a record faster than the TTL.

> **Key idea:** a routing policy is the rule for choosing among records of one name; pick weighted for gradual shifts, latency or geolocation for where the user is, failover for standby, and always give location-based sets a default.

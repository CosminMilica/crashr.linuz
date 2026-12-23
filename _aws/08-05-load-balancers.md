---
title: "Load balancers"
order: 5
level: dns-and-load-balancing
summary: "The Elastic Load Balancing family, when to pick an Application, Network or Gateway Load Balancer, how nodes and Availability Zones work, cross-zone balancing, security groups and the settings worth knowing."
topics: ["ALB", "NLB", "load balancer node", "cross-zone"]
takeaways:
  - "ALB works on HTTP requests (layer 7), NLB on connections and packets (layer 4), GWLB sends traffic through security appliances."
  - "A load balancer has one node per enabled Availability Zone; its DNS name resolves to the node addresses, with a 60 second TTL."
  - "An ALB needs two or more subnets in different AZs, each with room to grow (at least a `/27` and 8 free addresses)."
  - "Cross-zone balancing is always on for an ALB and off by default for an NLB, which skews load when zones hold different target counts."
  - "The ALB idle timeout is 60 seconds; keep the target's keep-alive longer or you see random 502 errors."
---

## The family

**Elastic Load Balancing (ELB)** spreads incoming traffic over healthy targets in several Availability Zones, checks their health, and scales itself with the traffic. You choose a type by the layer it works at.

| Type | Layer | Listens for | Pick it when |
|---|---|---|---|
| **Application (ALB)** | 7, HTTP and HTTPS | requests; routes by host, path, header, query string | web apps and APIs: the default choice for the shop |
| **Network (NLB)** | 4, TCP, UDP, TLS, QUIC | connections; routes by listener and port | non-HTTP protocols, very high rates, static IP addresses, PrivateLink services |
| **Gateway (GWLB)** | 3, IP packets | all traffic of a VPC route | firewalls and inspection appliances that you insert in the path |
| Classic (CLB) | 4 and 7 | | the previous generation; do not start new work on it |

A short decision list:

- HTTP or HTTPS with routing by name or path, redirects, authentication or WAF: **ALB**.
- A database proxy, MQTT, a game server, a fixed IP that partners can allow-list, or an endpoint service that you offer to other VPCs: **NLB**.
- An NLB in front of an ALB gives you both: the fixed IPs and PrivateLink of the NLB and the request routing of the ALB (one ALB per target group).
- All traffic must pass a third-party firewall: **GWLB**, reached through Gateway Load Balancer endpoints that are next hops in route tables.

## Anatomy

Every ELB is the same set of parts. Learn the names, because the next two modules are about the last three.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="The parts of an Application Load Balancer. A load balancer holds a listener, such as HTTPS on port 443. The listener has rules in priority order, each with conditions and one action, and a default rule at the end. An action forwards to a target group, and a target group holds the registered targets with their health checks.">
    <defs><marker id="a0805-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="66" width="150" height="64" rx="8" /><text x="75" y="88">load</text><text x="75" y="110">balancer</text></g>
    <g class="node node--proc"><rect x="195" y="66" width="150" height="64" rx="8" /><text x="270" y="88">listener</text><text x="270" y="110">HTTPS 443</text></g>
    <g class="node node--call"><rect x="390" y="0" width="150" height="64" rx="8" /><text x="465" y="22">rule 10</text><text x="465" y="44">host + path</text></g>
    <g class="node node--call"><rect x="390" y="132" width="150" height="64" rx="8" /><text x="465" y="154">default</text><text x="465" y="176">rule</text></g>
    <g class="node node--ok"><rect x="590" y="66" width="150" height="64" rx="8" /><text x="665" y="88">target group</text><text x="665" y="110">+ targets</text></g>
    <path class="edge" d="M150 98H195" marker-end="url(#a0805-arrow)" />
    <path class="edge" d="M345 88L390 40" marker-end="url(#a0805-arrow)" />
    <path class="edge" d="M345 108L390 156" marker-end="url(#a0805-arrow)" />
    <path class="edge" d="M540 40L590 84" marker-end="url(#a0805-arrow)" />
    <path class="edge" d="M540 156L590 112" marker-end="url(#a0805-arrow)" />
  </svg>
  <figcaption>The listener checks rules in priority order; whichever rule matches, or the default, forwards to a target group</figcaption>
</figure>

| Part | Job |
|---|---|
| **Load balancer** | the single entry point; has a scheme (internet-facing or internal), subnets and security groups |
| **Listener** | a protocol and port it waits on (ALB: HTTP or HTTPS; NLB: TCP, UDP, TLS, QUIC) |
| **Rules** | conditions plus an action; the **default rule** catches everything else (an NLB mostly uses just the default action; its only extra rules split IPv4 and IPv6 clients on a dualstack balancer) |
| **Target group** | the pool of targets, with their protocol, port and health check |
| **Target** | an instance, an IP address, a Lambda function or, for an NLB, an ALB |

## Nodes and zones

When you enable an Availability Zone (by choosing a subnet in it), ELB puts a **load balancer node** there. The load balancer's DNS name, `name-id.elb.region.amazonaws.com`, resolves to the addresses of the nodes, with a TTL of 60 seconds, and ELB scales the nodes and updates DNS as traffic changes. That is why you point a record at the **name** with an alias and never copy its IP addresses.

- **Scheme.** An **internet-facing** balancer has nodes with public addresses, put in public subnets. An **internal** one has private addresses only. Both talk to targets over **private addresses**, so targets need no public IP. A normal shop has an internet-facing ALB and, if needed, internal balancers between its tiers.
- **Zones.** An ALB needs at least two subnets in different AZs; for an NLB it is a strong recommendation. Enable every zone that has targets: targets in a zone that is not enabled get no traffic. Give each zone at least one target.
- **Room to grow.** For an ALB each subnet should be at least a `/27` with at least 8 free addresses; an internet-facing NLB also needs 8 free addresses. If a subnet is full while the balancer scales, you get an impaired balancer (`active_impaired`) and 5xx errors under load. ELB creates network interfaces in your subnets with the description `ENI reserved by ELB for subnet`. Do not delete them.
- **Addresses.** An ALB's addresses change over time. An NLB has **one static address per zone**, and for an internet-facing NLB you can assign your own Elastic IP per zone. Partners that must allow-list an IP need an NLB (or Global Accelerator in front of an ALB).
- **IP type.** `ipv4`, `dualstack`, or (ALB only) `dualstack-without-public-ipv4`. For dualstack, also create `AAAA` alias records.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 266" role="img" aria-label="A client resolves the shop name through a Route 53 alias to the load balancer name, which resolves to two node addresses, one per Availability Zone. Each node sits in a public subnet of its zone and forwards over private addresses to the targets in the private subnet of the same zone. A note says that with cross-zone balancing on, each node also sends to the targets of the other zone.">
    <defs><marker id="a0805-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="150" height="44" rx="6" /><text x="75" y="22">client</text></g>
    <g class="node node--call"><rect x="230" y="0" width="280" height="44" rx="6" /><text x="370" y="22">DNS: shop.example.com</text></g>
    <path class="edge" d="M150 22H230" marker-end="url(#a0805-arrow2)" />
    <g class="node node--proc"><rect x="90" y="98" width="230" height="44" rx="6" /><text x="205" y="120">node in eu-central-1a</text></g>
    <g class="node node--proc"><rect x="420" y="98" width="230" height="44" rx="6" /><text x="535" y="120">node in eu-central-1b</text></g>
    <path class="edge" d="M330 44L205 98" marker-end="url(#a0805-arrow2)" />
    <path class="edge" d="M410 44L535 98" marker-end="url(#a0805-arrow2)" />
    <g class="node node--ok"><rect x="90" y="190" width="230" height="40" rx="6" /><text x="205" y="210">targets in 1a</text></g>
    <g class="node node--ok"><rect x="420" y="190" width="230" height="40" rx="6" /><text x="535" y="210">targets in 1b</text></g>
    <path class="edge" d="M205 142V190" marker-end="url(#a0805-arrow2)" />
    <path class="edge" d="M535 142V190" marker-end="url(#a0805-arrow2)" />
    <text class="edge-label" x="370" y="256">cross-zone on: nodes also use the other zone's targets</text>
  </svg>
  <figcaption>DNS hands out the node addresses; each node sends to targets in its own zone, and with cross-zone balancing on, to all zones</figcaption>
</figure>

## Cross-zone balancing

Clients pick nodes about equally. If cross-zone is **off**, a node only uses targets of its own zone. Take two targets in zone A and eight in zone B:

| Cross-zone | Each target in A | Each target in B |
|---|---|---|
| on | 10% of traffic | 10% of traffic |
| off | 25% | 6.25% |

So with it off, keep the same number of targets in each zone, or the small zone is overloaded. Defaults: an **ALB always has it on** at the balancer, and you can turn it off for a single target group; an **NLB and GWLB have it off** and you can turn it on. Sticky sessions on an ALB need it on. Turn it off only when you want to keep traffic inside a zone and have the same capacity in each. Cross-zone traffic crosses AZ borders, which is part of the cost story (Audit and cost section).

## Security groups

An ALB always has security groups. The common layout:

| Group | Inbound | Outbound |
|---|---|---|
| balancer | 443 (and 80 for the redirect) from the clients | the targets' port and the health check port, to the targets' group |
| targets | their port from the **balancer's group** (not from the internet) | as needed |

Rules must allow traffic **both ways on the listener port and the health check port**, so recheck them whenever you add a listener or change a health check port. Referencing groups and the rest of the firewall story are in the VPC security section. An NLB can have security groups too, but only if you attach them **when you create it**; you cannot add them later, so attach one by default.

## Settings worth knowing

| Setting | Default | Notes |
|---|---|---|
| `idle_timeout.timeout_seconds` (ALB) | 60 | a connection with no data for this long is closed; raise it for long requests, and set the targets' keep-alive higher |
| `deletion_protection.enabled` | false | turn on for production balancers |
| `access_logs.s3.enabled` | false | request logs to S3: turn on early, you cannot log a past outage afterwards |
| `routing.http.drop_invalid_header_fields.enabled` (ALB) | false | drop malformed headers |
| `routing.http.xff_header_processing.mode` (ALB) | append | what to do with `X-Forwarded-For`: `append`, `preserve` or `remove` |
| `routing.http.desync_mitigation_mode` (ALB) | defensive | protection against HTTP desync attacks |
| TCP idle timeout (NLB) | 350 s, range 60 to 6000 | TLS listeners fixed at 350 s, UDP flows 120 s |
| `load_balancing.cross_zone.enabled` | on (ALB), off (NLB) | see above |

The ALB adds `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Port` to each request. The app sees the load balancer as the caller, so it must read the client's address and scheme from these headers. Trust them only because the ALB sets them: a header your own proxy chain lets a client forge is not evidence.

An NLB preserves the client's source address for instance targets by default, so the app sees the real client. For IP targets using TCP or TLS it does not, and the app sees the NLB's address.

```
aws elbv2 create-load-balancer --name shop-alb --type application --scheme internet-facing --subnets subnet-0abc123def456789a subnet-0abc123def456789b --security-groups sg-0abc123def456789a --ip-address-type ipv4
aws elbv2 describe-load-balancers --names shop-alb --query "LoadBalancers[0].[DNSName,CanonicalHostedZoneId,State.Code]"
aws elbv2 modify-load-balancer-attributes --load-balancer-arn $ALB_ARN --attributes Key=deletion_protection.enabled,Value=true Key=idle_timeout.timeout_seconds,Value=120
```

The second command gives the two values a Route 53 alias needs. The state moves from `provisioning` to `active`. `active_impaired` means the balancer works but cannot scale, usually because a subnet is out of addresses.

> **Note:** ELB bills per hour and per unit of traffic processed, and an internet-facing balancer holds public addresses. A forgotten test balancer costs money every hour, so give each one a name and tags that say who owns it.

> **Key idea:** an ALB routes requests, an NLB routes connections and gives static addresses, and both run one node per enabled zone behind a DNS name; enable at least two zones with room to grow, and point records at the name with an alias.

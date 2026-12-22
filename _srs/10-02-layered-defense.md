---
title: "Layered defense"
order: 2
level: denial-of-service
summary: "Put shared defenses at the edge, layer them so each protects the next, and spread attacks over many sites with anycast."
topics: ["edge filtering", "anycast", "shared infrastructure", "CDN"]
takeaways:
  - "Drop attack traffic at the outermost layer that can spot it; inner layers then only need sizing for what gets through."
  - "Shared defenses such as a CDN or DDoS service spread huge capacity cost over many customers."
  - "Never put a stateful firewall with connection tracking on inbound traffic; attackers fill its state table."
  - "Use stateless ACLs for the ports you serve, and keep connection tracking for outbound traffic."
  - "Anycast and load balancing across sites stop an attack from focusing on one datacenter."
---

## Attacks get more expensive as they go deeper

Traffic that reaches your database is a small number of requests, each aimed at the narrowest part of your system, and each costly to answer. Traffic at the network edge is huge but dumb. So the rule is: **drop attack traffic as early as you can**, and let each layer protect the one behind it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 346" role="img" aria-label="Five layers from the Internet inward: edge routers and CDN, network load balancers, application load balancers, service frontends, and backends. Each layer has a matching defense on its right: router ACLs, anycast and scrubbing; SYN cookies and packet limits; per-client rate limits and caching; per-user quotas and load shedding; query limits and admission control. Attack traffic shrinks and gets more focused at each step inward.">
    <defs><marker id="dos2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 44V72" marker-end="url(#dos2-head)" />
    <path class="edge" d="M111 114V142" marker-end="url(#dos2-head)" />
    <path class="edge" d="M111 184V212" marker-end="url(#dos2-head)" />
    <path class="edge" d="M111 254V282" marker-end="url(#dos2-head)" />
    <g class="node node--muted"><rect x="1" y="4" width="220" height="40" rx="8" /><text x="111" y="24">edge + CDN</text></g>
    <g class="node node--muted"><rect x="1" y="74" width="220" height="40" rx="8" /><text x="111" y="94">network LB</text></g>
    <g class="node node--proc"><rect x="1" y="144" width="220" height="40" rx="8" /><text x="111" y="164">app LB / proxy</text></g>
    <g class="node node--proc"><rect x="1" y="214" width="220" height="40" rx="8" /><text x="111" y="234">frontends</text></g>
    <g class="node node--call"><rect x="1" y="284" width="220" height="40" rx="8" /><text x="111" y="304">backends</text></g>
    <text class="edge-label" style="text-anchor:start" x="250" y="24">ACLs, anycast, scrubbing: huge volume</text>
    <text class="edge-label" style="text-anchor:start" x="250" y="94">SYN cookies, packet limits</text>
    <text class="edge-label" style="text-anchor:start" x="250" y="164">per-client rate limits, caching, challenges</text>
    <text class="edge-label" style="text-anchor:start" x="250" y="234">per-user quotas, load shedding</text>
    <text class="edge-label" style="text-anchor:start" x="250" y="304">query limits, admission control</text>
  </svg>
  <figcaption>Each layer sheds what it can, so inner layers only plan for what gets through</figcaption>
</figure>

Layering is cheap because you size each inner layer only for the attacks that **beat the outer ones**. Dropping traffic at the edge also saves bandwidth and CPU all the way down. Caching proxies at the edge do double duty: they cut cost and latency for real users and absorb repeated requests during an attack.

## Share the defense

Defenses in shared infrastructure have an economy of scale. One service cannot afford a huge scrubbing capacity, but a platform serving thousands of sites can, because an attack on one site is a ripple in the total. A big cloud provider, CDN or DDoS-protection service sells exactly this bundle. If you run your own network, put the first limits on edge routers and load balancers, and let them throttle for everything behind.

| Layer | Typical control | Watch out for |
|---|---|---|
| edge routers | ACLs on ports and protocols, rate limits on abusable UDP | block only what you are sure about, and keep a way to lift it |
| network load balancer | SYN cookies, connection limits, packet filters | per-connection state that an attacker can fill |
| application load balancer | per-client rate limits, request size limits, WAF rules | one IP can be a whole office or a mobile carrier |
| service | per-user quotas, priority classes, load shedding | limits that only protect when the system is already slow |

> **Note:** do not put a **stateful firewall** with connection tracking in front of a service that takes inbound connections. An attacker can open huge numbers of half-used connections and fill its state table (a state exhaustion attack), and your firewall becomes the outage. Use stateless ACLs to allow only the ports you serve, and keep connection tracking for outbound traffic. The Linux defence against SYN floods is `net.ipv4.tcp_syncookies`; see [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %}).

## Don't let an attack focus

A big attack is like a magnifying glass on one datacenter: it only works if all the traffic lands in one place. Two ways to keep it from focusing:

- **Load balancing across sites**: balancers watch demand and send traffic to the nearest site with spare capacity.
- **Anycast**: announce the same IP address from many locations. Each location draws nearby users, so a distributed attack is **split across the world** and no single site takes all of it. This works without a controller reacting, which is why large CDNs build on it.

> **Key idea:** drop attack traffic at the outermost layer that can recognise it, and share that layer with many services so its cost is spread. Never let attack traffic concentrate: spread it with load balancing and anycast, and avoid putting a state-holding box on the inbound path.

---
title: "Default route"
order: 6
level: networking
summary: "The catch-all route, the default gateway, and how the kernel picks the most specific matching route."
topics: ["default gateway", "0.0.0.0/0", "longest prefix"]
takeaways:
  - "The `default` route is `0.0.0.0/0` (`::/0` for IPv6): a zero-length prefix that matches any address."
  - "The default gateway is the router that rule points to, and without a default route the host reaches only its own subnet."
  - "A LAN that works while the internet fails, with \"Network is unreachable\", points to a missing default route."
  - "The kernel picks the longest matching prefix, ignoring line order, and uses the lower `metric` on ties."
---

## The catch-all

The `default` line in the routing table matches **any** address. In CIDR it is `0.0.0.0/0` for IPv4 (`::/0` for IPv6): a prefix of length zero, so no bits have to match.

| Term | Meaning |
|---|---|
| **default route** | the rule used when no other rule matches |
| **default gateway** | the router that rule points to (`via ...`) |

A host without a default route can only reach the destinations listed in its table, usually just its own subnet. The typical symptom: the LAN works, the internet doesn't, and programs report "Network is unreachable".

On a `/24` network the router usually sits at address 1 (`192.168.1.1` in `192.168.1.0/24`). That is only a habit: `.254` and other addresses are common too.

## The longest prefix wins

An address can match several rules. `192.168.1.37` matches both `192.168.1.0/24` and `default`. The kernel ignores the order of the lines and picks the rule with the **longest matching prefix**, the most specific one:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Destination 192.168.1.37 matches 192.168.1.0/24 with 24 bits and the default route with 0 bits; the /24 rule wins. Destination 203.0.113.9 matches only the default route.">
    <defs><marker id="default-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 35H438" marker-end="url(#default-head)" />
    <path class="edge" d="M172 47L438 103" style="stroke-dasharray: 5 5" marker-end="url(#default-head)" />
    <path class="edge" d="M172 115H438" marker-end="url(#default-head)" />
    <text class="edge-label" x="305" y="25">longest match, wins</text>
    <text class="edge-label" x="250" y="94">also matches</text>
    <text class="edge-label" x="305" y="137">only match</text>
    <g class="node node--proc"><rect x="10" y="15" width="160" height="40" rx="8" /><text x="90" y="35">192.168.1.37</text></g>
    <g class="node node--proc"><rect x="10" y="95" width="160" height="40" rx="8" /><text x="90" y="115">203.0.113.9</text></g>
    <g class="node node--ok"><rect x="440" y="15" width="250" height="40" rx="8" /><text x="565" y="35">192.168.1.0/24</text></g>
    <g class="node node--call"><rect x="440" y="95" width="250" height="40" rx="8" /><text x="565" y="115">default (/0)</text></g>
  </svg>
  <figcaption>A /24 rule beats the /0 default route; the default route catches whatever is left</figcaption>
</figure>

| Destination | Rules that match | Chosen |
|---|---|---|
| `192.168.1.37` | `192.168.1.0/24` (24 bits), `default` (0 bits) | `192.168.1.0/24`: send directly |
| `203.0.113.9` | `default` only | `default`: send via `192.168.1.1` |

This is where CIDR pays off: the prefix length is the rule's priority. When two rules have the same prefix length, the lower `metric` wins. To check the result, use `ip route get` (see [The routing table]({{ site.baseurl }}{% link _modules/09-05-routes.md %})).

> **Key idea:** the default route matches everything and points to the default gateway. The kernel always prefers the most specific route, so the default is only used when nothing else fits.

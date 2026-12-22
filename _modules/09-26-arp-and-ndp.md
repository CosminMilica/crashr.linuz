---
title: "ARP & NDP"
order: 26
level: networking
summary: "How a host finds the hardware (MAC) address behind an IP address on its own subnet, and how to read the neighbor table with ip neigh."
topics: ["ARP", "NDP", "ip neigh", "MAC"]
takeaways:
  - "Ethernet frames carry MAC addresses, so the kernel must map the next hop's IP address to a MAC before sending."
  - "IPv4 uses ARP: broadcast \"who has this address?\" and the owner answers; it works only inside your own subnet."
  - "For remote destinations the only MAC needed is the router's."
  - "`ip neigh` shows the cache with states like `REACHABLE`, `STALE` and `FAILED`; `ip neigh flush dev DEV` clears it."
  - "IPv6 uses NDP in ICMPv6 with multicast instead of broadcast, and `ip neigh` shows both."
---

## The missing link

To send an IP packet over Ethernet, a host wraps it in an Ethernet frame. Frames carry **MAC** (hardware) addresses, not IP addresses. So before sending to `10.23.2.1`, the host has to know which MAC address belongs to it.

In IPv4 the answer comes from the **Address Resolution Protocol** (ARP). The kernel keeps the answers in a small table, the **ARP cache** or neighbor table.

## How ARP asks

When the address isn't in the cache yet:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Host A broadcasts a question to the whole subnet: who has 10.23.2.1? Host B ignores it because it is not its address. The router, which owns 10.23.2.1, replies directly to A with its MAC address 24:05:88:00:ca:a5.">
    <defs><marker id="arp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M100 50V190M380 50V110M665 50V190" />
    <path class="edge" d="M102 85H376" marker-end="url(#arp-head)" />
    <path class="edge" d="M384 85H661" marker-end="url(#arp-head)" />
    <path class="edge" d="M663 160H104" marker-end="url(#arp-head)" />
    <text class="edge-label" x="240" y="77">who has 10.23.2.1?</text>
    <text class="edge-label" x="522" y="77">broadcast</text>
    <text class="edge-label" x="380" y="128">not me</text>
    <text class="edge-label" x="383" y="152">10.23.2.1 is at 24:05:88:00:ca:a5</text>
    <g class="node node--proc"><rect x="20" y="10" width="160" height="40" rx="8" /><text x="100" y="30">A 10.23.2.4</text></g>
    <g class="node node--muted"><rect x="300" y="10" width="160" height="40" rx="8" /><text x="380" y="30">B 10.23.2.37</text></g>
    <g class="node node--call"><rect x="580" y="10" width="170" height="40" rx="8" /><text x="665" y="30">router 10.23.2.1</text></g>
  </svg>
  <figcaption>Ask everyone, the owner answers, and the answer is cached</figcaption>
</figure>

1. A builds an ARP request: "who has `10.23.2.1`?"
2. It **broadcasts** the request to every machine on the subnet.
3. The owner of that address answers with its MAC address. The others ignore it.
4. A stores the pair in its cache and sends the packet.

ARP only works inside your own subnet. For anything farther away, the host sends the frame to its router, so the one MAC address it needs is the router's.

## ip neigh

`ip neigh` shows the kernel's neighbor table (the older command was `arp`):

```
$ ip -4 neigh
10.23.2.57 dev enp0s31f6 lladdr 1c:f2:9a:1e:88:fb REACHABLE
10.23.2.141 dev enp0s31f6 lladdr 00:11:32:0d:ca:82 STALE
10.23.2.1 dev enp0s31f6 lladdr 24:05:88:00:ca:a5 REACHABLE
```

| State | Meaning |
|---|---|
| `REACHABLE` | confirmed recently |
| `STALE` | not confirmed for a while; checked again on next use |
| `DELAY`, `PROBE` | being checked right now |
| `FAILED` | nobody answered |
| `PERMANENT` | set by hand, never expires |

Entries expire on their own, so ARP rarely causes trouble. The usual exception: you move an IP address to a different network card (a new MAC), and other hosts keep the old pair for a little while. To clear an entry at once:

```
# ip neigh del 10.23.2.57 dev enp0s31f6
# ip neigh flush dev enp0s31f6
```

## IPv6: NDP

IPv6 has no ARP. It uses the **Neighbor Discovery Protocol** (NDP), carried in ICMPv6 and sent to multicast addresses instead of a broadcast. That is why the command says "neigh" and not "arp": it shows both.

| NDP message | Purpose |
|---|---|
| neighbor solicitation | "who has this address?", also used to check that a new address is free |
| neighbor advertisement | the answer, with the MAC address |
| router solicitation / advertisement | find routers and the network prefix, see [SLAAC]({{ site.baseurl }}{% link _modules/09-20-slaac.md %}) |

```
$ ip -6 neigh
fe80::1 dev enp0s31f6 lladdr 24:05:88:00:ca:a5 router REACHABLE
```

> **Key idea:** before a packet can go out on Ethernet, the kernel must map the next hop's IP address to a MAC address. IPv4 asks with ARP, IPv6 with NDP, and `ip neigh` shows the cached answers.

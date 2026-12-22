---
title: "The routing table"
order: 5
level: networking
summary: "How the kernel decides whether to send a packet straight to a host or through a router, and how to read ip route."
topics: ["ip route", "routing table", "via", "dev"]
takeaways:
  - "The kernel's routing table decides whether a packet goes directly or through a router; `ip route show` prints it."
  - "A rule without `via` delivers directly through `dev`; with `via` it hands the packet to that router."
  - "`src` is the source address put on packets, and the lower `metric` wins between equally specific routes."
  - "`ip route get ADDRESS` shows which rule the kernel would use."
  - "Use `-n` in network tools to skip name lookups, which are slow and fail when the network is broken."
---

## Direct or through a router

Subnets are joined by hosts that sit on more than one of them. Host A (`192.168.1.10`) is on `192.168.1.0/24`, so it reaches every host there directly. For anything else, it must go through the router at `192.168.1.1`:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="Host A at 192.168.1.10 sends directly to 192.168.1.37 on its own subnet. To reach 203.0.113.9 on the internet it sends through the router at 192.168.1.1, which forwards the packet.">
    <defs><marker id="routes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 62L318 32" marker-end="url(#routes-head)" />
    <path class="edge" d="M152 78L318 108" marker-end="url(#routes-head)" />
    <path class="edge" d="M472 110H578" marker-end="url(#routes-head)" />
    <text class="edge-label" x="222" y="34">direct</text>
    <text class="edge-label" x="222" y="120">via router</text>
    <text class="edge-label" x="525" y="100">forwards</text>
    <g class="node node--proc"><rect x="10" y="50" width="140" height="40" rx="8" /><text x="80" y="70">192.168.1.10</text></g>
    <g class="node node--ok"><rect x="320" y="10" width="150" height="40" rx="8" /><text x="395" y="30">192.168.1.37</text></g>
    <g class="node node--call"><rect x="320" y="90" width="150" height="40" rx="8" /><text x="395" y="110">192.168.1.1</text></g>
    <g class="node node--muted"><rect x="580" y="90" width="170" height="40" rx="8" /><text x="665" y="110">203.0.113.9</text></g>
  </svg>
  <figcaption>Hosts on the local subnet are reached directly; everything else goes through the router</figcaption>
</figure>

The kernel picks between these with its **routing table**.

## Reading the table

```
$ ip route show
default via 192.168.1.1 dev enp3s0 proto dhcp src 192.168.1.10 metric 100
192.168.1.0/24 dev enp3s0 proto kernel scope link src 192.168.1.10 metric 100
```

Each line is one rule. It starts with a **destination**, then says how to get there:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>default</code><small>destination</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>via 192.168.1.1</code><small>send to this router</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>dev enp3s0</code><small>out of this interface</small></span>
    <span class="part part--plain"><code> proto dhcp ...</code><small>details</small></span>
  </div>
  <figcaption>Where the packet is going, who to hand it to, and which interface sends it</figcaption>
</figure>

- `192.168.1.0/24 dev enp3s0`: the local subnet. No `via`, so the host sends packets straight to the destination through `enp3s0`.
- `default via 192.168.1.1 dev enp3s0`: matches every address. Packets go to the router `192.168.1.1`, through `enp3s0`. This is the **default route**, explained in the next module.

| Field | Meaning |
|---|---|
| `via addr` | hand the packet to this router instead of sending it straight to the destination |
| `dev name` | the network interface that sends the packet |
| `proto` | who added the route: `kernel` (from an address), `dhcp`, `static`, `ra` (IPv6 router advertisement) |
| `scope link` | the destination is directly attached |
| `src` | the source address the host puts on packets that use this route |
| `metric` | preference between equally specific routes: lower wins |

## Which rule will it use?

`ip route get` asks the kernel which rule it would use for an address:

```
$ ip route get 203.0.113.9
203.0.113.9 via 192.168.1.1 dev enp3s0 src 192.168.1.10 uid 1000
    cache
```

> **Note:** old guides show the table with `route -n` or `netstat -rn`. The `-n` means "numbers only, don't look up names", a habit worth keeping in many network tools, since name lookups are slow and fail when the network is broken.

> **Key idea:** the routing table maps destinations to a way out. Without `via` the host delivers directly; with `via` it hands the packet to a router.

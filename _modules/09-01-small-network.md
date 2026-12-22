---
title: "A small network"
order: 1
level: networking
summary: "Hosts, routers, the LAN and the uplink: the simple network this section is built on."
topics: ["host", "router", "LAN", "WAN"]
takeaways:
  - "Every part of a network helps answer either where the data goes (lower layers) or what the receiver got (upper layers)."
  - "A host is any connected machine; a router is a host that moves data between networks."
  - "A LAN is a group of nearby hosts; the uplink or WAN is the router's link to a bigger network such as the internet."
  - "Hosts reach each other on the LAN directly and everything else through the router."
---

## Two questions

Networking means connecting computers and moving data between them. Every part of a network helps answer one of two questions:

| Question | Answered by |
|---|---|
| **Where** should the data go? | the lower layers: addresses, routes, hardware |
| **What** did the receiver just get? | the upper layers: protocols and applications |

The parts are grouped into **layers** stacked on top of each other, much like the kernel's disk layers in [SCSI inside]({{ site.baseurl }}{% link _modules/03-06-scsi.md %}). Each layer is fairly independent, so you can combine them in many ways. That freedom is also what makes network configuration complicated.

This section starts with a very simple network and how to read your own settings. Then it moves to configuring the layers yourself, and later to building small networks and firewalls.

## A typical LAN

Most homes and small offices look like this:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 162" role="img" aria-label="Host A, Host B, Host C and a router are connected to the same local area network. The router also has an uplink to the internet.">
    <rect class="band" x="0" y="6" width="544" height="150" rx="10" />
    <text class="band-label" x="16" y="138">LAN</text>
    <path class="edge" d="M72 64V112M204 64V112M336 64V112M470 64V112M72 112H470" />
    <path class="edge" d="M532 44H650" />
    <text class="edge-label" x="591" y="34">uplink</text>
    <text class="edge-label" x="591" y="64">(WAN)</text>
    <g class="node node--proc"><rect x="14" y="24" width="116" height="40" rx="8" /><text x="72" y="44">Host A</text></g>
    <g class="node node--muted"><rect x="146" y="24" width="116" height="40" rx="8" /><text x="204" y="44">Host B</text></g>
    <g class="node node--muted"><rect x="278" y="24" width="116" height="40" rx="8" /><text x="336" y="44">Host C</text></g>
    <g class="node node--call"><rect x="410" y="24" width="120" height="40" rx="8" /><text x="470" y="44">router</text></g>
    <g class="node node--muted"><rect x="652" y="24" width="100" height="40" rx="8" /><text x="702" y="44">internet</text></g>
  </svg>
  <figcaption>Every host on the LAN reaches the internet through the router</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **host** | any machine connected to the network |
| **router** | a host that moves data from one network to another |
| **LAN** | local area network: machines close to each other, wired or wireless, usually sharing most settings and access rights |
| **uplink** / **WAN** | the router's link to a bigger network (wide area network), here the internet |

The router sits on both the LAN and the internet, so every host on the LAN can use it to get out. How it does that is one of the goals of this section. Most examples look at the network from Host A, a Linux machine on the LAN.

> **Key idea:** hosts on a LAN talk to each other directly and reach everything else through a router, the one host connected to both the LAN and the outside world.

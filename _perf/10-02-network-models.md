---
title: "Network models"
order: 2
level: network
summary: "Three simple pictures: the interface, the network controller behind it, and the stack of protocols a message passes through."
topics: ["NIC", "controller", "OSI", "TCP/IP"]
takeaways:
  - "A NIC holds ports and a controller; the ports, the controller and the bus slot can each become the limit."
  - "Data goes down the protocol stack on the sender and up on the receiver, gaining one header per layer."
  - "Messages have layer names: segment or datagram at transport, packet at network, frame at data link."
  - "Encryption (IPsec, WireGuard) and tunnels (VXLAN, Geneve) add headers and CPU work, leaving less room for data."
---

## Interface and controller

An **interface** is the operating system's endpoint for the network: a name like `eth0` that you configure. Each interface maps to a **port** on a network card, and a port usually has separate transmit and receive channels.

The card itself is the **NIC** (network interface card). It holds one or more ports and a **controller**: a small processor that moves packets between the ports and the system's I/O bus. The NIC can be an expansion card, built into the motherboard, or (rarely on servers) attached by USB.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 366" role="img" aria-label="Four kernel interfaces, eth0 to eth3, connect through a PCIe slot to one controller on the network card. The controller drives four ports. Each port has a transmit and a receive channel to the network.">
    <defs><marker id="nmodels-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="720" height="52" rx="10" />
    <rect class="band" x="0" y="138" width="720" height="134" rx="10" />
    <text class="band-label" x="12" y="26">Kernel</text>
    <text class="band-label" x="12" y="160">NIC</text>
    <path class="edge" d="M170 46V78M320 46V78M470 46V78M620 46V78" />
    <path class="edge" d="M395 114V150" />
    <path class="edge" d="M170 190V222M320 190V222M470 190V222M620 190V222" />
    <path class="edge" d="M158 258V316" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M182 318V260" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M308 258V316" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M332 318V260" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M458 258V316" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M482 318V260" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M608 258V316" marker-end="url(#nmodels-head)" />
    <path class="edge" d="M632 318V260" marker-end="url(#nmodels-head)" />
    <text class="edge-label" x="130" y="298">tx</text>
    <text class="edge-label" x="208" y="298">rx</text>
    <g class="node node--call"><rect x="110" y="6" width="120" height="40" rx="8" /><text x="170" y="26">eth0</text></g>
    <g class="node node--call"><rect x="260" y="6" width="120" height="40" rx="8" /><text x="320" y="26">eth1</text></g>
    <g class="node node--call"><rect x="410" y="6" width="120" height="40" rx="8" /><text x="470" y="26">eth2</text></g>
    <g class="node node--call"><rect x="560" y="6" width="120" height="40" rx="8" /><text x="620" y="26">eth3</text></g>
    <g class="node node--muted"><rect x="110" y="78" width="570" height="36" rx="8" /><text x="395" y="96">PCIe slot (I/O transport)</text></g>
    <g class="node node--proc"><rect x="110" y="150" width="570" height="40" rx="8" /><text x="395" y="170">controller</text></g>
    <g class="node node--ok"><rect x="110" y="222" width="120" height="36" rx="8" /><text x="170" y="240">port 0</text></g>
    <g class="node node--ok"><rect x="260" y="222" width="120" height="36" rx="8" /><text x="320" y="240">port 1</text></g>
    <g class="node node--ok"><rect x="410" y="222" width="120" height="36" rx="8" /><text x="470" y="240">port 2</text></g>
    <g class="node node--ok"><rect x="560" y="222" width="120" height="36" rx="8" /><text x="620" y="240">port 3</text></g>
    <g class="node node--muted"><rect x="110" y="320" width="570" height="40" rx="8" /><text x="395" y="340">network (switch)</text></g>
  </svg>
  <figcaption>A four-port card: the controller and the PCIe slot are shared by all four ports</figcaption>
</figure>

Keep this picture in mind: the ports, the controller and the slot can each become the limit. [Network hardware]({{ site.baseurl }}{% link _perf/10-06-network-hardware.md %}) shows how.

## The protocol stack

Networking is done by a stack of protocols, each with one job. Two models describe it:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 284" role="img" aria-label="The seven OSI layers next to the TCP/IP layers. OSI layers 7, 6 and 5 map to the TCP/IP application layer, with HTTP, TLS and DNS. Layer 4 is transport, with TCP and UDP. Layer 3 is internet, with IPv4 and IPv6. Layers 2 and 1 are the link layer, with Ethernet and Wi-Fi.">
    <text class="edge-label" x="101" y="16">OSI</text>
    <text class="edge-label" x="330" y="16">TCP/IP</text>
    <text class="edge-label" x="580" y="16">examples</text>
    <g class="node node--muted"><rect x="1" y="28" width="200" height="30" rx="6" /><text x="101" y="43">7 application</text></g>
    <g class="node node--muted"><rect x="1" y="64" width="200" height="30" rx="6" /><text x="101" y="79">6 presentation</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="200" height="30" rx="6" /><text x="101" y="115">5 session</text></g>
    <g class="node node--muted"><rect x="1" y="136" width="200" height="30" rx="6" /><text x="101" y="151">4 transport</text></g>
    <g class="node node--muted"><rect x="1" y="172" width="200" height="30" rx="6" /><text x="101" y="187">3 network</text></g>
    <g class="node node--muted"><rect x="1" y="208" width="200" height="30" rx="6" /><text x="101" y="223">2 data link</text></g>
    <g class="node node--muted"><rect x="1" y="244" width="200" height="30" rx="6" /><text x="101" y="259">1 physical</text></g>
    <g class="node node--proc"><rect x="230" y="28" width="200" height="102" rx="8" /><text x="330" y="79">application</text></g>
    <g class="node node--call"><rect x="230" y="136" width="200" height="30" rx="6" /><text x="330" y="151">transport</text></g>
    <g class="node node--call"><rect x="230" y="172" width="200" height="30" rx="6" /><text x="330" y="187">internet</text></g>
    <g class="node node--muted"><rect x="230" y="208" width="200" height="66" rx="8" /><text x="330" y="241">link</text></g>
    <text class="edge-label" x="580" y="84">HTTP, TLS, DNS</text>
    <text class="edge-label" x="580" y="156">TCP, UDP</text>
    <text class="edge-label" x="580" y="192">IPv4, IPv6</text>
    <text class="edge-label" x="580" y="246">Ethernet, Wi-Fi</text>
  </svg>
  <figcaption>TCP/IP is what runs; OSI gives the layer numbers people use in conversation</figcaption>
</figure>

A message you send goes **down** the stack, gaining a header at each layer, and goes **up** the stack on the receiver. Each layer has its own name for a message:

| Layer | OSI number | Message is called |
|---|---|---|
| transport | 4 | **segment** (TCP) or **datagram** (UDP) |
| network / internet | 3 | **packet** |
| data link | 2 | **frame** |

Extra layers are common in real systems:

- **Encryption between hosts:** IPsec or WireGuard sit on top of IP.
- **Tunnels:** VXLAN or Geneve (used by many container and cloud networks) carry a whole Ethernet frame inside a UDP packet, so one stack rides inside another.

Every extra layer adds headers and CPU work, and shrinks the room left for data in each packet.

> **Key idea:** an interface is the kernel's name for a port on a NIC, whose controller and bus are shared by all its ports. Data goes down a stack of protocols on the sender and up on the receiver, wrapped in one more header per layer.

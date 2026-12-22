---
title: "The network stack"
order: 3
level: networking
summary: "The four layers of the internet stack, what each one does, and which run in the kernel."
topics: ["layers", "TCP", "IP", "Ethernet"]
takeaways:
  - "The internet stack has four layers: application, transport, internet and physical."
  - "In Linux the application layer runs in user space, while the kernel handles transport and the layers below."
  - "Data goes down the stack on the sender and up on the receiver."
  - "Layer slang comes from the OSI model: layer 2 is link, 3 is IP, 4 is TCP/UDP, 7 is the application."
  - "Names mislead: TLS means Transport Layer Security but lives in the application layer."
---

## Four layers

A working network is a stack of layers, called the **network stack**. The internet stack has four, from top to bottom:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Application layer</span><span class="stack-mode">user space</span></div>
    <ul><li>HTTP</li><li>TLS</li><li>SSH</li><li>DNS</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Transport layer</span><span class="stack-mode">kernel</span></div>
    <ul><li>TCP</li><li>UDP</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Internet layer</span><span class="stack-mode">kernel</span></div>
    <ul><li>IPv4</li><li>IPv6</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Physical layer</span></div>
    <ul><li>Ethernet</li><li>Wi-Fi</li><li>drivers and network cards</li></ul>
  </div>
  <figcaption>The internet stack. Applications speak at the top, the kernel handles the rest</figcaption>
</figure>

| Layer | Its job |
|---|---|
| **Application** | the "language" programs and servers speak. Protocols often combine: TLS on top of HTTP gives HTTPS |
| **Transport** | ports, data integrity checks, cutting data into packets and putting it back together. Also called the protocol layer |
| **Internet** (network) | moving packets from the source host to the destination host. On the internet the rules are the **internet protocol** (IP) |
| **Physical** (link) | sending raw data over a medium such as an Ethernet cable or radio |

In Linux, the application layer runs in user space. The transport layer and everything below it is mostly handled by the kernel, with a few exceptions that hand packets to user space.

The internet layer doesn't care about the hardware, so one host can run several of them side by side, such as IPv4 and IPv6.

## The trip through the stack

Your data passes through the layers at least twice: down on the sender, up on the receiver.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 244" role="img" aria-label="Data leaves the application layer on Host A and goes down through transport, internet and physical layers. It crosses to the router, which goes up only to the internet layer and back down, then crosses to Host B and goes up to the application layer.">
    <defs><marker id="stack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="14">Host A</text>
    <text class="edge-label" x="380" y="14">router</text>
    <text class="edge-label" x="650" y="14">Host B</text>
    <text class="edge-label" x="380" y="100">only the</text>
    <text class="edge-label" x="380" y="118">lower layers</text>
    <path class="edge" d="M110 64V82" marker-end="url(#stack-head)" />
    <path class="edge" d="M110 120V138" marker-end="url(#stack-head)" />
    <path class="edge" d="M110 176V194" marker-end="url(#stack-head)" />
    <path class="edge" d="M200 214H288" marker-end="url(#stack-head)" />
    <path class="edge" d="M350 196V178" marker-end="url(#stack-head)" />
    <path class="edge" d="M410 176V194" marker-end="url(#stack-head)" />
    <path class="edge" d="M470 214H558" marker-end="url(#stack-head)" />
    <path class="edge" d="M650 196V178" marker-end="url(#stack-head)" />
    <path class="edge" d="M650 140V122" marker-end="url(#stack-head)" />
    <path class="edge" d="M650 84V66" marker-end="url(#stack-head)" />
    <g class="node node--proc"><rect x="20" y="28" width="180" height="36" rx="8" /><text x="110" y="46">application</text></g>
    <g class="node node--call"><rect x="20" y="84" width="180" height="36" rx="8" /><text x="110" y="102">transport</text></g>
    <g class="node node--call"><rect x="20" y="140" width="180" height="36" rx="8" /><text x="110" y="158">internet</text></g>
    <g class="node node--muted"><rect x="20" y="196" width="180" height="36" rx="8" /><text x="110" y="214">physical</text></g>
    <g class="node node--call"><rect x="290" y="140" width="180" height="36" rx="8" /><text x="380" y="158">internet</text></g>
    <g class="node node--muted"><rect x="290" y="196" width="180" height="36" rx="8" /><text x="380" y="214">physical</text></g>
    <g class="node node--proc"><rect x="560" y="28" width="180" height="36" rx="8" /><text x="650" y="46">application</text></g>
    <g class="node node--call"><rect x="560" y="84" width="180" height="36" rx="8" /><text x="650" y="102">transport</text></g>
    <g class="node node--call"><rect x="560" y="140" width="180" height="36" rx="8" /><text x="650" y="158">internet</text></g>
    <g class="node node--muted"><rect x="560" y="196" width="180" height="36" rx="8" /><text x="650" y="214">physical</text></g>
  </svg>
  <figcaption>Down the stack on the sender, across the wire, up on the receiver. A router in between usually needs only the lower layers</figcaption>
</figure>

Real networks blur the lines a bit:

- Some devices that used to handle only the physical layer now peek at internet and transport data to filter and route faster.
- Names mislead: TLS means Transport Layer Security, yet it lives in the application layer.

> **Note:** you will also meet the seven-layer **OSI model** in books and job ads. Its numbers are common slang: "layer 2" is the link (physical) layer, "layer 3" is IP, "layer 4" is TCP/UDP and "layer 7" is the application.

This section starts at the bottom, with the internet and physical layers that answer the **where** question. The transport and application layers, which answer the **what** question, are covered later in this section.

> **Key idea:** application, transport, internet, physical. Applications live at the top in user space; the kernel handles transport and internet; the hardware moves the bits.

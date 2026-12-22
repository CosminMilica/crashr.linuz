---
title: "Ethernet & MAC"
order: 9
level: networking
summary: "The physical layer under IP: Ethernet frames, MAC addresses, and why a router has to repackage data."
topics: ["Ethernet", "MAC address", "frame"]
takeaways:
  - "A MAC address is a 6-byte hardware address, unrelated to the IP address; see it on the `link/ether` line of `ip link show`."
  - "A frame carries source and destination MAC addresses and cannot leave its own Ethernet network."
  - "Each Ethernet network is usually one IP subnet, and a router rewraps the IP packet in a new frame for the next network."
  - "To send a frame the kernel needs the MAC for an IP address; `ip neigh` lists what it has learned."
---

## Hardware under the software

Nothing in IP is tied to hardware, which is a big reason the internet works on almost any machine and network. But to actually reach another computer, IP has to ride on some physical layer. The most common one is **Ethernet**.

The IEEE 802 family of standards defines many kinds of Ethernet, wired (802.3) and wireless (Wi-Fi, 802.11). They share two ideas:

| Idea | Meaning |
|---|---|
| **MAC address** | the hardware address of every device on the network: 6 bytes, like `3c:52:82:4a:1e:07`. It has nothing to do with the IP address. It is unique on its own Ethernet network, not necessarily on the internet |
| **frame** | the wrapper Ethernet puts around the data it sends. It holds the source and destination MAC addresses |

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>52:54:00:a1:0c:01</code><small>destination MAC</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>3c:52:82:4a:1e:07</code><small>source MAC</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>0800</code><small>type: IPv4</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>IP packet</code><small>payload</small></span>
    <span class="part part--plain"><code> CRC</code><small>checksum</small></span>
  </div>
  <figcaption>A simplified Ethernet frame. The IP packet travels inside it as the payload</figcaption>
</figure>

See your interfaces' MAC addresses on the `link/ether` lines of `ip link show`.

> **Note:** Wi-Fi devices often use a random MAC address for each network, for privacy. So on wireless the MAC address can change from one network to the next.

## Frames stay home

A frame can't leave its own Ethernet network. Even a host plugged into two Ethernet networks can't pass frames from one to the other, unless it is set up as an **Ethernet bridge**.

That is where the internet layer comes in. Each Ethernet network is usually one IP subnet, and a router moves data between them: it takes the IP packet out of the incoming frame and wraps it in a new frame for the next network.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 100" role="img" aria-label="Host A sends a frame addressed from Host A to the router on network 1. The router takes out the IP packet and sends it in a new frame, from the router to Host D, on network 2.">
    <defs><marker id="eth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 40H318" marker-end="url(#eth-head)" />
    <path class="edge" d="M442 40H628" marker-end="url(#eth-head)" />
    <text class="edge-label" x="225" y="30">frame A → router</text>
    <text class="edge-label" x="535" y="30">frame router → D</text>
    <text class="edge-label" x="225" y="64">network 1</text>
    <text class="edge-label" x="535" y="64">network 2</text>
    <g class="node node--proc"><rect x="10" y="20" width="120" height="40" rx="8" /><text x="70" y="40">Host A</text></g>
    <g class="node node--call"><rect x="320" y="20" width="120" height="40" rx="8" /><text x="380" y="40">router</text></g>
    <g class="node node--ok"><rect x="630" y="20" width="120" height="40" rx="8" /><text x="690" y="40">Host D</text></g>
    <text class="edge-label" x="380" y="92">same IP packet, new frame</text>
  </svg>
  <figcaption>The IP packet goes end to end; each frame lives on one network only</figcaption>
</figure>

To send a frame, a host needs the MAC address that goes with an IP address on its subnet. The kernel learns these with ARP (IPv4) or neighbor discovery (IPv6), and you can list what it knows with `ip neigh`. Both are covered later in this section.

> **Key idea:** Ethernet moves frames between MAC addresses on one network. IP packets ride inside frames, and routers rewrap them to cross from one network to the next.

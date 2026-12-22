---
title: "Network terms"
order: 1
level: network
summary: "The words this section uses: interface, packet, frame, socket, and the difference between bandwidth, throughput and latency."
topics: ["bandwidth", "throughput", "latency", "interface"]
takeaways:
  - "Slow network is often a full queue or a busy CPU, so find out what is really happening before blaming it."
  - "An interface (`eth0`) is the kernel's view of a port; `lo`, bridges and `veth` pairs have no hardware behind them."
  - "Bandwidth is the size of the pipe per direction; throughput is what flows now."
  - "Full duplex means a 100 GbE link can send and receive 100 Gbit/s at once."
  - "Link speeds are in bits and tools often show bytes, so divide by 8: 10 Gbit/s is about 1.25 GB/s."
---

## Why the network gets blamed

The network is shared, complex and mostly out of sight, so it is often blamed when something is slow. This section gives you the terms, models and tools to find out what is really happening: sometimes it is the network, often it is a full queue or a busy CPU on one of the hosts.

Network performance spans two worlds:

| Part | What is in it |
|---|---|
| **hardware** | network cards, switches, routers, firewalls (each with its own software) |
| **software** | the kernel network stack: drivers, packet queues, IP, TCP and UDP. Higher protocols such as HTTP live in libraries and applications |

The basics of TCP/IP are assumed here. If you need a refresher, start with [The network stack]({{ site.baseurl }}{% link _modules/09-03-network-stack.md %}) and [TCP & UDP]({{ site.baseurl }}{% link _modules/09-17-tcp-and-udp.md %}) in the Linux course.

## The words

| Term | Meaning |
|---|---|
| **interface port** | the physical connector on the network card |
| **interface** or **link** | the kernel's view of a port, the thing you configure (`eth0`, `ens5`). Some have no hardware behind them: `lo`, bridges, `veth` pairs for containers |
| **packet** | one message on a packet-switched network, such as an IP packet |
| **frame** | one message at the physical network level, such as an Ethernet frame |
| **socket** | the programming interface (from BSD) for a network endpoint. See [Sockets]({{ site.baseurl }}{% link _modules/10-08-sockets.md %}) |
| **bandwidth** | the most data the link can move per second, in bits. 100 GbE means 100 Gbit/s |
| **throughput** | how much data is actually moving right now, in bits or bytes per second |
| **latency** | the time for a message to go and come back, or the time to set up a connection (without the data transfer after it) |

`ip -br link` lists the interfaces. Only `eth0` here is backed by a real port:

```
$ ip -br link
lo               UNKNOWN        00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0             UP             0a:1b:2c:3d:4e:5f <BROADCAST,MULTICAST,UP,LOWER_UP>
docker0          UP             02:42:9c:11:7a:03 <BROADCAST,MULTICAST,UP,LOWER_UP>
veth3f9a2c1@if5  UP             8e:21:5b:0c:44:d1 <BROADCAST,MULTICAST,UP,LOWER_UP>
```

More on reading interfaces in [Interfaces]({{ site.baseurl }}{% link _modules/09-10-interfaces.md %}).

## Bandwidth is not throughput

Bandwidth is the size of the pipe. Throughput is how much is flowing through it. Most links are **full duplex**: transmit and receive each get the full bandwidth at the same time, so a 100 GbE link can move 100 Gbit/s out and 100 Gbit/s in together.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 142" role="img" aria-label="Two lanes of a 100 gigabit per second link. The transmit lane carries 38 gigabits per second and the receive lane 21 gigabits per second; the rest of each lane is unused bandwidth.">
    <text class="edge-label" x="52" y="41">transmit</text>
    <text class="edge-label" x="52" y="111">receive</text>
    <g class="node node--muted"><rect x="110" y="16" width="500" height="40" rx="8" /></g>
    <g class="node node--ok"><rect x="110" y="16" width="190" height="40" rx="8" /><text x="205" y="36">38 Gbit/s</text></g>
    <g class="node node--muted"><rect x="110" y="86" width="500" height="40" rx="8" /></g>
    <g class="node node--proc"><rect x="110" y="86" width="105" height="40" rx="8" /><text x="162" y="106">21 Gbit/s</text></g>
    <text class="edge-label" x="665" y="41">100 Gbit/s</text>
    <text class="edge-label" x="665" y="111">100 Gbit/s</text>
  </svg>
  <figcaption>Each direction has its own bandwidth; throughput fills part of it</figcaption>
</figure>

> **Note:** link speeds are in **bits**, while many tools show **bytes**. Divide by 8: a 10 Gbit/s link tops out near 1.25 GB/s, and a bit less after protocol headers.

> **Key idea:** an interface is the kernel's handle on a port; bandwidth is what a link could carry per direction, throughput is what it carries now, and latency is how long one exchange takes.

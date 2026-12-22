---
title: "The Linux stack"
order: 7
level: network
summary: "The path of a packet through Linux: socket buffers and connection queues, offloads, qdiscs, NAPI and softirqs, spreading packets over CPUs, and bypassing the stack with XDP or DPDK."
topics: ["NAPI", "softirq", "RSS/RPS", "XDP"]
takeaways:
  - "A received packet goes NIC, ring buffer, NAPI poll in softirq (XDP first), GRO, IP, TCP, socket buffer, application."
  - "A listening socket has a SYN queue and an accept queue; a full accept queue means the application is slow to `accept()`."
  - "TSO, GSO and GRO handle big super packets to cut per-packet CPU cost; LRO is often off."
  - "`fq_codel` fights bufferbloat; `fq` paces flows and is the usual choice for busy TCP servers and BBR."
  - "RSS, RPS, RFS and XPS spread network work; one CPU with high `%soft` in `mpstat -P ALL` means it is not spread."
---

## The path of a packet

In Linux the network stack is part of the core kernel, and NIC drivers are modules. A packet travels through it as one data structure, `struct sk_buff` (socket buffer), which each layer reads and extends. Here are both directions, with every place a packet can wait:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 494" role="img" aria-label="Send path, top to bottom: the application calls write or send; data goes into the socket send buffer; TCP or UDP; IP; the qdisc; GSO splits the packet if the NIC can't; the driver TX ring, limited by BQL; the NIC segments with TSO and reads the data by DMA, then sends it to the network. Receive path, bottom to top: the NIC picks a queue with RSS and writes the packet by DMA into the driver RX ring; an interrupt schedules a softirq; NAPI polls the ring, running XDP first; GRO merges packets and RPS or RFS may move them to another CPU; IP; TCP or UDP; the socket receive buffer; and the application calls read or recv.">
    <defs><marker id="lstack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="740" height="54" rx="10" />
    <rect class="band" x="0" y="64" width="740" height="314" rx="10" />
    <rect class="band" x="0" y="388" width="740" height="54" rx="10" />
    <text class="band-label" x="12" y="27">User</text>
    <text class="band-label" x="12" y="84">Kernel</text>
    <text class="band-label" x="12" y="415">NIC</text>
    <path class="edge" d="M240 44V72" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 108V124" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 160V176" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 212V228" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 264V280" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 316V332" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 368V396" marker-end="url(#lstack-head)" />
    <path class="edge" d="M240 432V466" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 468V434" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 396V370" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 332V318" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 280V266" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 228V214" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 176V162" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 124V110" marker-end="url(#lstack-head)" />
    <path class="edge" d="M600 72V46" marker-end="url(#lstack-head)" />
    <text class="edge-label" x="420" y="388">DMA</text>
    <text class="edge-label" x="420" y="330">IRQ + softirq</text>
    <text class="edge-label" x="240" y="486">to the network</text>
    <text class="edge-label" x="600" y="486">from the network</text>
    <g class="node node--proc"><rect x="130" y="10" width="220" height="34" rx="8" /><text x="240" y="27">write() / send()</text></g>
    <g class="node node--call"><rect x="130" y="74" width="220" height="34" rx="8" /><text x="240" y="91">socket send buffer</text></g>
    <g class="node node--call"><rect x="130" y="126" width="220" height="34" rx="8" /><text x="240" y="143">TCP / UDP</text></g>
    <g class="node node--call"><rect x="130" y="178" width="220" height="34" rx="8" /><text x="240" y="195">IP</text></g>
    <g class="node node--call"><rect x="130" y="230" width="220" height="34" rx="8" /><text x="240" y="247">qdisc</text></g>
    <g class="node node--call"><rect x="130" y="282" width="220" height="34" rx="8" /><text x="240" y="299">GSO split (no TSO)</text></g>
    <g class="node node--call"><rect x="130" y="334" width="220" height="34" rx="8" /><text x="240" y="351">driver TX ring, BQL</text></g>
    <g class="node node--muted"><rect x="130" y="398" width="220" height="34" rx="8" /><text x="240" y="415">NIC: TSO, DMA</text></g>
    <g class="node node--proc"><rect x="490" y="10" width="220" height="34" rx="8" /><text x="600" y="27">read() / recv()</text></g>
    <g class="node node--call"><rect x="490" y="74" width="220" height="34" rx="8" /><text x="600" y="91">socket recv buffer</text></g>
    <g class="node node--call"><rect x="490" y="126" width="220" height="34" rx="8" /><text x="600" y="143">TCP / UDP</text></g>
    <g class="node node--call"><rect x="490" y="178" width="220" height="34" rx="8" /><text x="600" y="195">IP</text></g>
    <g class="node node--call"><rect x="490" y="230" width="220" height="34" rx="8" /><text x="600" y="247">GRO, RPS / RFS</text></g>
    <g class="node node--ok"><rect x="490" y="282" width="220" height="34" rx="8" /><text x="600" y="299">NAPI poll + XDP</text></g>
    <g class="node node--call"><rect x="490" y="334" width="220" height="34" rx="8" /><text x="600" y="351">driver RX ring</text></g>
    <g class="node node--muted"><rect x="490" y="398" width="220" height="34" rx="8" /><text x="600" y="415">NIC: RSS, DMA</text></g>
  </svg>
  <figcaption>Send runs down on the writer's CPU; receive runs up in softirq context</figcaption>
</figure>

**Receiving**, step by step:

1. The NIC picks one of its receive queues by hashing the packet's addresses and ports (**RSS**) and writes the packet by DMA into that queue's **ring buffer** in kernel memory.
2. It raises an interrupt, unless interrupt coalescing holds it back to batch packets. The interrupt handler does almost nothing: it switches the queue's interrupts off and schedules NAPI.
3. A **softirq** (`NET_RX`) runs the driver's **NAPI poll**: it takes packets from the ring, up to a budget. An **XDP** program, if loaded, sees each raw frame first and can drop, redirect or pass it. Passed packets get an `sk_buff`.
4. **GRO** merges packets of the same flow into larger ones, so the layers above run once per batch. **RPS/RFS** may hand the packet to another CPU.
5. IP checks it, runs the firewall hooks, and delivers it locally. TCP acknowledges it, puts it in order and appends it to the socket **receive buffer**, then wakes the reader.
6. The application's `read()` or `recv()` copies the data out.

**Sending** is the reverse, done by the thread that writes: `write()` copies into the socket **send buffer** (and blocks if it is full), TCP cuts segments as its windows allow, IP adds headers, the **qdisc** queues and schedules them, and the driver puts them on the **TX ring** for the NIC to read by DMA.

When softirq work piles up, the kernel moves it to the per-CPU `ksoftirqd/N` threads. Either way, it shows up as `%soft` time in `mpstat` (see the CPUs section).

## Connection queues

A listening socket has two queues, so that half-open connections can't block finished ones:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 112" role="img" aria-label="A client's SYN goes into the SYN queue. When the final ACK of the handshake arrives, the connection moves to the accept queue, where it waits until the application calls accept. With SYN cookies, the SYN queue is skipped. The SYN queue is sized by tcp_max_syn_backlog and the accept queue by the smaller of the listen backlog and somaxconn.">
    <defs><marker id="lstack-q-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M41 44V22H446V42" style="stroke-dasharray: 5 4" marker-end="url(#lstack-q-head)" />
    <text class="edge-label" x="244" y="16">SYN cookies: skip the SYN queue</text>
    <path class="edge" d="M81 64H119" marker-end="url(#lstack-q-head)" />
    <path class="edge" d="M261 64H369" marker-end="url(#lstack-q-head)" />
    <path class="edge" d="M521 64H619" marker-end="url(#lstack-q-head)" />
    <text class="edge-label" x="100" y="57">SYN</text>
    <text class="edge-label" x="315" y="57">final ACK</text>
    <text class="edge-label" x="570" y="57">accept()</text>
    <g class="node node--muted"><rect x="1" y="44" width="80" height="40" rx="8" /><text x="41" y="64">client</text></g>
    <g class="node node--call"><rect x="121" y="44" width="140" height="40" rx="8" /><text x="191" y="64">SYN queue</text></g>
    <g class="node node--call"><rect x="371" y="44" width="150" height="40" rx="8" /><text x="446" y="64">accept queue</text></g>
    <g class="node node--proc"><rect x="621" y="44" width="98" height="40" rx="8" /><text x="670" y="64">app</text></g>
    <text class="edge-label" x="191" y="104">tcp_max_syn_backlog</text>
    <text class="edge-label" x="446" y="104">min(backlog, somaxconn)</text>
  </svg>
  <figcaption>The SYN queue absorbs floods; the accept queue waits for the application</figcaption>
</figure>

| Queue | Holds | Sized by |
|---|---|---|
| **SYN queue** (SYN backlog) | handshakes not yet finished | `net.ipv4.tcp_max_syn_backlog` |
| **accept queue** (listen backlog) | finished connections waiting for `accept()` | the `listen()` backlog, capped by `net.core.somaxconn` |

A SYN flood fills only the first queue. When it is full, **SYN cookies** (`net.ipv4.tcp_syncookies`, on by default) let handshakes finish without storing anything. A full **accept** queue means the application is too slow to call `accept()`. See also [Sockets]({{ site.baseurl }}{% link _modules/10-08-sockets.md %}) for how a server accepts connections.

## Socket buffers

Every socket has a send and a receive buffer. Bigger buffers allow more data in flight (higher throughput on long paths) but cost memory per connection. Linux **autotunes** each TCP buffer between a minimum and a maximum:

```
$ sysctl net.ipv4.tcp_rmem net.ipv4.tcp_wmem
net.ipv4.tcp_rmem = 4096	131072	6291456
net.ipv4.tcp_wmem = 4096	16384	4194304
```

The three numbers are min, default and max, in bytes. An application that sets `SO_RCVBUF` or `SO_SNDBUF` itself turns autotuning off for that socket and is capped by `net.core.rmem_max` and `net.core.wmem_max`.

## Segmentation offload

Pushing 1500-byte packets one by one through every layer costs CPU per packet. So the stack works with large "super packets" and splits them as late as possible:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 96" role="img" aria-label="One 64 kilobyte sk_buff makes one trip down the stack. TSO in the NIC, or GSO in the kernel, splits it into about 45 MTU-sized packets.">
    <defs><marker id="lstack-gso-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 40H249" marker-end="url(#lstack-gso-head)" />
    <path class="edge" d="M431 40H469" marker-end="url(#lstack-gso-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="200" height="40" rx="8" /><text x="101" y="40">64 KB skb</text></g>
    <g class="node node--call"><rect x="251" y="20" width="180" height="40" rx="8" /><text x="341" y="40">TSO or GSO</text></g>
    <g class="node node--muted"><rect x="471" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="495" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="519" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="543" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="567" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="591" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="615" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="639" y="26" width="20" height="28" rx="4" /></g>
    <g class="node node--muted"><rect x="663" y="26" width="20" height="28" rx="4" /></g>
    <text class="edge-label" x="704" y="45">…</text>
    <text class="edge-label" x="101" y="84">one trip down the stack</text>
    <text class="edge-label" x="341" y="84">NIC or kernel</text>
    <text class="edge-label" x="577" y="84">~45 packets of 1448 B</text>
  </svg>
  <figcaption>The layers above the split pay once instead of 45 times</figcaption>
</figure>

| Offload | Where | What it does |
|---|---|---|
| **TSO** | NIC hardware | the NIC cuts a large TCP buffer into MSS-sized segments |
| **GSO** | kernel | the same split, in software, just before the driver, when the NIC can't do TSO |
| **GRO** | kernel | the reverse on receive: merges packets of one flow into a large one |
| **LRO** | NIC hardware | hardware merging on receive. Less careful than GRO, so it is often off, and must be off when the host forwards packets |

```
$ ethtool -k eth0 | grep -E '^(tcp-seg|generic|large)'
tcp-segmentation-offload: on
generic-segmentation-offload: on
generic-receive-offload: on
large-receive-offload: off
```

The super packets used to be capped at 64 KB. **BIG TCP** lifts that limit (IPv6 since Linux 5.19, IPv4 since 6.3) for fast links. UDP gained GSO and GRO in 2018, mainly for QUIC. Linux deliberately does **not** support full TCP offload engines (TOE), where the NIC runs all of TCP.

## Queueing disciplines

Between IP and the driver sits the **qdisc** (queueing discipline): it classifies, schedules, shapes and drops outgoing packets. You manage it with `tc`, and `man -k tc-` lists the algorithms. The ones you will meet:

| qdisc | Use |
|---|---|
| `pfifo_fast` | the kernel's built-in default: three priority bands, first in first out |
| `fq_codel` | fair queueing per flow plus CoDel, which drops packets that waited too long. systemd sets it as the default (`net.core.default_qdisc`) to fight bufferbloat |
| `fq` | fair queueing with per-flow **pacing**. The usual choice for busy TCP servers and for BBR |
| `mq` | the root on multi-queue NICs: one child qdisc per transmit queue |

```
$ tc qdisc show dev eth0
qdisc mq 0: root
qdisc fq_codel 0: parent :2 limit 10240p flows 1024 quantum 1514 target 5ms interval 100ms memory_limit 32Mb ecn drop_batch 64
qdisc fq_codel 0: parent :1 limit 10240p flows 1024 quantum 1514 target 5ms interval 100ms memory_limit 32Mb ecn drop_batch 64
```

BPF programs can also attach at the tc ingress and egress hooks to filter, rewrite or redirect packets; load balancers and container networks use this (with the lighter `tcx` attach point since Linux 6.6).

## Driver rings and NAPI

The driver shares a **ring buffer** per queue with the NIC: descriptors pointing at packet memory. Too small a receive ring drops packets during bursts.

Interrupting the CPU for every packet would melt it at millions of packets per second. Two features prevent that:

| Feature | How it works |
|---|---|
| **interrupt coalescing** | the NIC waits for a few packets or a few microseconds before interrupting. More throughput, a little more latency |
| **NAPI** | at low rates each packet triggers an interrupt; at high rates interrupts stay off and the kernel **polls** the ring in softirq, up to a budget per round so busy NICs share the CPU fairly |

A few NAPI options are worth knowing: **busy polling** (`SO_BUSY_POLL`, `net.core.busy_poll`) lets a latency-critical application spin on its socket instead of sleeping; **threaded NAPI** (Linux 5.12+, `/sys/class/net/eth0/threaded`) runs polling in kernel threads you can see and pin, instead of in softirq.

| Command | Shows |
|---|---|
| `ethtool -g eth0` | ring sizes: current and maximum |
| `ethtool -c eth0` | interrupt coalescing settings |
| `ethtool -l eth0` | number of queues (channels) |
| `grep eth0 /proc/interrupts` | interrupts per queue, per CPU |

## Spreading the work over CPUs

One CPU can only process so many packets. Linux has several ways to use more (the kernel's `Documentation/networking/scaling.rst` describes them all):

| Method | Done by | What it does |
|---|---|---|
| **RSS** (receive side scaling) | NIC | several receive queues, each with its own interrupt and CPU. A hash of addresses and ports keeps each connection on one queue |
| **RPS** (receive packet steering) | kernel | RSS in software for NICs with one queue: the first CPU hashes the packet and hands it to another |
| **RFS** (receive flow steering) | kernel | like RPS, but picks the CPU where the application reading that socket last ran, for warm caches |
| **aRFS** (accelerated RFS) | NIC | RFS done by the NIC, which the kernel tells where each flow should go |
| **XPS** (transmit packet steering) | kernel | maps CPUs to transmit queues, so CPUs don't fight over one queue |

`irqbalance` spreads interrupt lines over CPUs automatically. Without any of this, one CPU takes every interrupt and softirq, hits 100% while the others idle, and caps the whole host. Load balancers and proxies, which do little but move packets, hit this first.

> **Note:** look for one CPU with high `%soft` in `mpstat -P ALL 1` while the others are quiet. That pattern means the network work isn't spread out.

## Send-side helpers

On the way out, several mechanisms keep queues short and traffic smooth:

| Mechanism | What it does |
|---|---|
| **pacing** | spaces a flow's packets out over time instead of sending bursts, which avoids drops in switches and queueing when many senders hit one receiver at once (incast) |
| **TCP small queues** (TSQ) | limits how much of each flow may sit in the qdisc and driver, against bufferbloat |
| **byte queue limits** (BQL) | sizes the driver TX ring by bytes: big enough to keep the NIC busy, small enough to keep latency low (Linux 3.3) |
| **earliest departure time** (EDT) | each packet gets a departure timestamp and the `fq` qdisc releases it on time, replacing queues with a timing wheel (Linux 4.20) |

A TCP packet may pass congestion control, pacing, TSQ, TSO and the qdisc before it reaches the NIC.

## Bypassing the stack

When the kernel stack is too slow for the packet rate, there are ways around it:

| Technique | How it works |
|---|---|
| **DPDK** | the application drives the NIC from user space (through VFIO) and runs its own protocols. Highest packet rates, but the kernel no longer sees the traffic, and the CPUs poll all the time |
| **XDP** | a BPF program in the driver, run on each frame before the stack allocates anything. It can drop (DDoS filtering), bounce, redirect, or pass to the normal stack. Part of the kernel, not a bypass |
| **AF_XDP** | an XDP program hands frames straight to a user-space socket: DPDK-like speed while the NIC stays under kernel control |
| **zero copy** | avoid copying data instead of avoiding the stack: `MSG_ZEROCOPY` on send, `TCP_ZEROCOPY_RECEIVE` with `mmap()` on receive |
| **io_uring** | asynchronous socket I/O with fewer system calls. Zero-copy send since Linux 6.0, zero-copy receive since 6.15 |

> **Note:** traffic that bypasses the kernel also bypasses its counters and tracepoints. `ss`, `nstat` and the tracing tools later in this section see nothing of it; you depend on the bypass framework's own statistics.

> **Key idea:** a received packet goes NIC → ring buffer → softirq NAPI poll (XDP first) → GRO → IP → TCP → socket buffer → application, and every arrow is a queue that can fill. Offloads cut the per-packet cost, and RSS, RPS and RFS keep one CPU from becoming the bottleneck.

---
title: "Buffers & limits"
order: 4
level: network
summary: "Buffers and bufferbloat, the connection backlog, negotiated speed and duplex, congestion signals, interface utilization, and talking to yourself over loopback or Unix sockets."
topics: ["bufferbloat", "backlog", "ethtool", "utilization"]
takeaways:
  - "Bandwidth times RTT is the data that must be in flight to fill a pipe; smaller buffers cap throughput."
  - "Oversized network buffers cause bufferbloat: queues stay full and every packet waits; `fq_codel` and BQL fight it."
  - "Backlog drops and SYN retransmits mean the server is overloaded, not the network; see `ss -lnt`."
  - "A link that autonegotiated low speed or half duplex is a classic hidden bottleneck; check with `ethtool eth0`."
  - "Utilization is bytes against negotiated bandwidth, per direction; packet counts say nothing about bytes."
---

## Buffering

A sender can't wait for an acknowledgment after every packet: on a 70 ms path it would send one packet per 70 ms. Buffers on both ends let it keep sending while earlier data is still in flight. TCP does this with a sliding window (see [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %})), sockets have their own send and receive buffers, and applications often add one more to batch small writes.

How much must be in flight to fill the pipe? The **bandwidth-delay product**: bandwidth × RTT. A 10 Gbit/s path with a 20 ms RTT needs 10 Gbit/s × 0.02 s = 25 MB in flight. Buffers smaller than that cap your throughput, however fast the link.

Buffers in the network itself are another story. Switches and routers with oversized buffers let queues grow long, and every packet waits behind them:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 120" role="img" aria-label="A sender sends packets into a long queue in front of a router, which forwards them to the receiver. Packets wait in the queue, so latency grows with the queue length.">
    <defs><marker id="buffers-bloat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 60H158" marker-end="url(#buffers-bloat-head)" />
    <path class="edge" d="M414 60H458" marker-end="url(#buffers-bloat-head)" />
    <path class="edge" d="M570 60H598" marker-end="url(#buffers-bloat-head)" />
    <text class="edge-label" x="286" y="28">queue: packets wait here</text>
    <text class="edge-label" x="286" y="108">latency grows with its length</text>
    <g class="node node--proc"><rect x="1" y="40" width="120" height="40" rx="8" /><text x="61" y="60">sender</text></g>
    <g class="node node--call"><rect x="160" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="192" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="224" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="256" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="288" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="320" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="352" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--call"><rect x="384" y="46" width="28" height="28" rx="5" /></g>
    <g class="node node--muted"><rect x="460" y="40" width="110" height="40" rx="8" /><text x="515" y="60">router</text></g>
    <g class="node node--muted"><rect x="600" y="40" width="119" height="40" rx="8" /><text x="659" y="60">receiver</text></g>
  </svg>
  <figcaption>Bufferbloat: big buffers trade drops for long waits</figcaption>
</figure>

This is **bufferbloat**. TCP only notices congestion late, when the queue finally overflows, so it keeps the queue full and latency high. Linux fights it on the host side with **byte queue limits** (BQL), the **fq_codel** and **fq** queueing disciplines, and **TCP small queues**. The rule of thumb: buffer at the ends (the hosts), keep queues in the middle short.

## Connection backlog

New TCP connections also queue. The kernel completes the handshake and holds the connection until the application calls `accept()`. When the application can't keep up, the queue fills, new SYNs are dropped, and each client waits for its SYN to be resent: one second the first time.

| Limit | Set by |
|---|---|
| per socket | the `backlog` argument of `listen()` |
| system-wide cap | `net.core.somaxconn` (4096 by default since Linux 5.4; it was 128) |

For a listening socket, `ss -lnt` shows the current queue in `Recv-Q` and its limit in `Send-Q`:

```
$ ss -lnt 'sport = :443'
State   Recv-Q  Send-Q   Local Address:Port   Peer Address:Port
LISTEN  0       4096           0.0.0.0:443         0.0.0.0:*
```

> **Note:** backlog drops and SYN retransmits mean the **server** is overloaded, not the network. The two queues behind this are in [The Linux stack]({{ site.baseurl }}{% link _perf/10-07-linux-network-stack.md %}).

## Interface negotiation

The two ends of a link **autonegotiate** their mode:

| Setting | Values |
|---|---|
| **speed** | 10 Mbit/s up to 400 Gbit/s and more on Ethernet |
| **duplex** | **full**: both directions at once, each at full speed. **half**: one direction at a time |

A link can settle lower than its rating if the other end is slower or the cable is bad. A 10 GbE port that came up at 1 Gbit/s, or a half-duplex link, is a classic hidden bottleneck:

```
# ethtool eth0 | grep -E 'Speed|Duplex|Auto-negotiation'
	Speed: 1000Mb/s
	Duplex: Full
	Auto-negotiation: on
```

## Congestion avoidance

Networks are shared, so they congest. Switches and routers drop packets, which costs TCP retransmits; hosts flooded with packets drop them too. Each layer has a way to slow senders down:

| Layer | Mechanism |
|---|---|
| Ethernet | **pause frames** (IEEE 802.3x) ask the sender to stop for a moment; priority flow control does it per traffic class |
| IP | **ECN** (explicit congestion notification) bits: routers mark packets instead of dropping them |
| TCP | the **congestion window** and a choice of congestion control algorithms |

ECN and the TCP algorithms are covered in [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %}).

## Utilization

Interface utilization is current throughput divided by the **negotiated** bandwidth, **per direction** on full-duplex links:

- A 10 GbE link sending 8.2 Gbit/s and receiving 0.6 Gbit/s is 82% utilized for transmit and 6% for receive.
- Servers mostly transmit and clients mostly receive, so usually one direction matters.
- At 100% in one direction, that direction is a bottleneck.

> **Note:** a packet count says nothing about bytes, because packets range from about 64 bytes to 9000. You need byte counts to compute throughput or utilization. On cloud VMs the interface speed is often unknown or fake; the real limit is the instance's network allowance.

## Local connections

Programs on the same host often talk over the network anyway: web server to database, app to cache, sidecar to app. Two ways to do it:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 136" role="img" aria-label="App A can reach app B over TCP on the loopback interface, which goes down the TCP/IP stack, through lo and back up the stack. Or it can use a Unix domain socket, which goes straight to app B.">
    <defs><marker id="buffers-local-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 30H139" marker-end="url(#buffers-local-head)" />
    <path class="edge" d="M261 30H299" marker-end="url(#buffers-local-head)" />
    <path class="edge" d="M411 30H449" marker-end="url(#buffers-local-head)" />
    <path class="edge" d="M571 30H609" marker-end="url(#buffers-local-head)" />
    <path class="edge" d="M101 110H139" marker-end="url(#buffers-local-head)" />
    <path class="edge" d="M571 110H609" marker-end="url(#buffers-local-head)" />
    <text class="edge-label" x="356" y="74">headers, TCP state, two trips through the stack</text>
    <g class="node node--proc"><rect x="1" y="10" width="100" height="120" rx="8" /><text x="51" y="70">app A</text></g>
    <g class="node node--call"><rect x="141" y="10" width="120" height="40" rx="8" /><text x="201" y="30">TCP/IP</text></g>
    <g class="node node--muted"><rect x="301" y="10" width="110" height="40" rx="8" /><text x="356" y="30">lo</text></g>
    <g class="node node--call"><rect x="451" y="10" width="120" height="40" rx="8" /><text x="511" y="30">TCP/IP</text></g>
    <g class="node node--ok"><rect x="141" y="90" width="430" height="40" rx="8" /><text x="356" y="110">Unix domain socket</text></g>
    <g class="node node--proc"><rect x="611" y="10" width="108" height="120" rx="8" /><text x="665" y="70">app B</text></g>
  </svg>
  <figcaption>Loopback TCP pays for the whole stack; a Unix socket skips it</figcaption>
</figure>

| Way | How it works | See |
|---|---|---|
| TCP to `127.0.0.1` | goes through TCP/IP and the `lo` interface, with full protocol overhead | [Localhost]({{ site.baseurl }}{% link _modules/09-16-localhost.md %}) |
| **Unix domain socket** | a socket file; data goes straight from one process to the other | [Unix sockets]({{ site.baseurl }}{% link _modules/10-09-unix-sockets.md %}) |

Unix sockets are usually faster. Where you can't change the application, BPF can short-circuit local TCP: with a BPF socket map (`sockmap`), the kernel passes data from one local TCP socket straight to its peer, skipping most of the stack. Container networking projects such as Cilium have used this.

> **Key idea:** buffers keep the pipe full, but too much buffering in the network turns into latency. Check the negotiated speed and duplex, compute utilization per direction in bytes, and watch the connection backlog: its drops point at a busy server, not a busy network.

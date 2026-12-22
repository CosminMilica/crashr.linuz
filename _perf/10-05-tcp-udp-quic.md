---
title: "TCP, UDP, QUIC"
order: 5
level: network
summary: "The protocol features that decide network performance: the TCP handshake and states, sliding window, retransmits, congestion control, Nagle and delayed ACKs, UDP, and QUIC with HTTP/3."
topics: ["TCP", "congestion control", "TIME_WAIT", "QUIC"]
takeaways:
  - "TCP speed comes from its window, loss recovery and congestion control; the window must reach the bandwidth-delay product."
  - "Timer retransmits are the expensive ones: Linux waits at least 200 ms and doubles on each retry."
  - "CUBIC is the Linux default; BBR models bandwidth and RTT and can win on lossy long paths."
  - "Nagle plus delayed ACKs stall small requests about 40 ms; latency-sensitive protocols set `TCP_NODELAY`."
  - "QUIC runs over UDP in user space with independent streams, so kernel TCP counters never see it."
---

This module covers what each protocol does that affects speed. How Linux implements it (queues, buffers, offloads) is in [The Linux stack]({{ site.baseurl }}{% link _perf/10-07-linux-network-stack.md %}). For ports, connections and `ss` basics, see [TCP & UDP]({{ site.baseurl }}{% link _modules/09-17-tcp-and-udp.md %}).

## IP: two fields for performance

The old IPv4 Type of Service byte (Traffic Class in IPv6) now holds two fields:

| Field | What it does |
|---|---|
| **DSCP** | marks a packet's service class (voice, video, bulk, low priority) so networks that honor it can treat classes differently |
| **ECN** | lets a congested router **mark** a packet instead of dropping it. The receiver echoes the mark, and the sender slows down without losing anything. Only works if every hop handles the bits correctly |

## TCP's toolbox

TCP gives reliable connections, and its features exist to keep throughput high on networks that are slow, lossy or shared:

| Feature | What it does |
|---|---|
| **sliding window** | many packets in flight before the first ACK returns; the receiver advertises how much it will take |
| **congestion control** | the sender keeps a **congestion window** so it doesn't flood the path |
| **slow start** | start with a small congestion window and grow it quickly while ACKs arrive on time |
| **SACK** | selective ACKs: the receiver reports which blocks arrived, so only the gaps are resent |
| **fast retransmit** | resend a lost packet as soon as duplicate ACKs show the gap, without waiting for a timer |
| **fast recovery** | keep sending at a reduced rate after such a loss instead of starting from zero |
| **TCP Fast Open** | the client puts data in its SYN (with a cookie from an earlier visit), saving a round trip |
| **timestamps** | each packet carries a timestamp echoed back in the ACK, for accurate RTT |
| **SYN cookies** | during a SYN flood, encode the connection in the SYN-ACK instead of storing it, so real clients still get in |

Many of these live in TCP header **options** negotiated during the handshake.

## The three-way handshake

The server **listens** (passive open), the client **connects** (active open):

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 232" role="img" aria-label="The client sends SYN to the server and enters SYN-SENT. The server replies with SYN-ACK and enters SYN-RECEIVED. When the client receives the SYN-ACK it is ESTABLISHED and sends the ACK, which can carry data; then the server is ESTABLISHED too. Connection latency, from SYN sent to SYN-ACK received, is one round trip.">
    <defs><marker id="tcpq-hs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 38V226M570 38V226" />
    <path class="edge" d="M150 60L566 98" marker-end="url(#tcpq-hs-head)" />
    <path class="edge" d="M570 112L154 150" marker-end="url(#tcpq-hs-head)" />
    <path class="edge" d="M150 164L566 202" marker-end="url(#tcpq-hs-head)" />
    <path class="edge" d="M140 60H128V150H140" />
    <text class="edge-label" x="360" y="70">SYN</text>
    <text class="edge-label" x="360" y="122">SYN-ACK</text>
    <text class="edge-label" x="360" y="174">ACK (+ data)</text>
    <text class="edge-label" x="62" y="64">SYN-SENT</text>
    <text class="edge-label" x="62" y="100">connection</text>
    <text class="edge-label" x="62" y="118">latency</text>
    <text class="edge-label" x="62" y="136">= 1 RTT</text>
    <text class="edge-label" x="62" y="170">ESTABLISHED</text>
    <text class="edge-label" x="650" y="104">SYN-RECEIVED</text>
    <text class="edge-label" x="650" y="208">ESTABLISHED</text>
    <g class="node node--proc"><rect x="90" y="4" width="120" height="34" rx="8" /><text x="150" y="21">client</text></g>
    <g class="node node--muted"><rect x="510" y="4" width="120" height="34" rx="8" /><text x="570" y="21">server</text></g>
  </svg>
  <figcaption>Best case: one round trip before the client can send. A lost SYN adds a 1-second timeout</figcaption>
</figure>

## States and timers

A TCP connection moves through states: `LISTEN`, `SYN-SENT`, `SYN-RECEIVED`, `ESTABLISHED`, `FIN-WAIT-1`, `FIN-WAIT-2`, `CLOSE-WAIT`, `CLOSING`, `LAST-ACK`, `TIME-WAIT`, `CLOSED`. Performance work mostly looks at `ESTABLISHED` connections (busy or idle) and two others. Linux tools write the names with underscores, as in `TIME_WAIT`:

| State | Why it matters |
|---|---|
| `TIME_WAIT` | the side that closes first keeps the connection for a while, so late packets can't be mistaken for a new connection on the same ports. On Linux this lasts a fixed **60 seconds**. A client opening thousands of short connections per second to one server can run out of local ports. `net.ipv4.tcp_tw_reuse` lets new outgoing connections reuse them safely |
| `CLOSE_WAIT` | the peer closed, but your application never called `close()`. Many of them mean a bug (a socket leak), not a network problem |

An idle `ESTABLISHED` connection can also have a **keepalive** timer that probes the peer; Linux waits 2 hours by default (`net.ipv4.tcp_keepalive_time`).

## Sliding window

The window is the part of the byte stream the sender may have in flight at once. Each ACK slides it to the right:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--3"><code>1 2 3</code><small>ACKed</small></span>
    <span class="part part--1"><code> 4 5 6 7</code><small>in flight</small></span>
    <span class="part part--2"><code> 8 9 10</code><small>may send now</small></span>
    <span class="part part--plain"><code> 11 12 …</code><small>must wait</small></span>
  </div>
  <figcaption>The window is "in flight" plus "may send now": the smaller of the receiver's window and the congestion window</figcaption>
</figure>

To fill a path, the window must reach the bandwidth-delay product (see [Buffers & limits]({{ site.baseurl }}{% link _perf/10-04-buffers-and-limits.md %})). Window scaling lets it grow far past the original 64 KB.

## When packets get lost

**Duplicate ACKs** reveal a loss quickly. The sender sends 11, 12 and 13, and 11 is lost. The receiver answers 12 and 13 with "still waiting for 11" twice. Those duplicate ACKs tell the sender to resend 11 now.

| Mechanism | When it fires | Cost |
|---|---|---|
| **fast retransmit** | duplicate ACKs or SACK blocks show a gap | about one RTT |
| **tail loss probe** (TLP) | the **last** packets were lost, so no later packet can trigger duplicate ACKs. Resend a probe after a short timeout | about two RTTs |
| **RACK** | uses the send times of packets, not only ACK order, to decide what is lost. With TLP it is Linux's default loss detection (RACK-TLP) | about one RTT |
| **timer** (RTO) | nothing else worked. The timeout comes from the measured RTT but is at least **200 ms** on Linux, and it doubles on every retry | 200 ms, 400 ms, 800 ms... |

Timer-based retransmits are the expensive ones: a 0.3 ms RTT connection that hits one waits 200 ms. That is why later modules count retransmits.

## Congestion control

The congestion control algorithm decides how fast the sender grows and shrinks its window. It can change throughput several times over, and Linux lets you choose it:

| Algorithm | How it works |
|---|---|
| **Reno** | halves the window on loss (three duplicate ACKs), then grows it by one packet per RTT. The classic, rarely the best today |
| **CUBIC** | grows the window along a cubic curve, so it gets back to speed quickly after a loss. **The Linux default** |
| **BBR** | ignores loss as a signal; models the path's bandwidth and minimum RTT and paces to match. Can be much faster on lossy long paths, and unfair to CUBIC flows on others |
| **DCTCP** | for data centers whose switches mark ECN early. Reacts to how many packets are marked. Not for the internet |
| **BPF** | since Linux 5.6 you can write your own algorithm in BPF and load it at run time |

```
$ sysctl net.ipv4.tcp_congestion_control net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_congestion_control = cubic
net.ipv4.tcp_available_congestion_control = reno cubic
# modprobe tcp_bbr
# sysctl -w net.ipv4.tcp_congestion_control=bbr
```

`ss -ti` shows the algorithm and live state of each connection:

```
$ ss -tin dst 10.0.1.25
State  Recv-Q Send-Q   Local Address:Port   Peer Address:Port
ESTAB  0      0            10.0.1.14:48212     10.0.1.25:5432
	 cubic wscale:7,7 rto:204 rtt:0.31/0.08 mss:8949 cwnd:10 bytes_acked:51234 send 2.31Gbps retrans:0/0
```

> **Note:** the `bbr` module in mainline Linux (since 4.9) has long been BBR version 1. BBRv2 was never merged; Google moved on to BBRv3, developed in its own kernel tree. Check which one your kernel ships before comparing results. Applications can also pick an algorithm per socket with the `TCP_CONGESTION` socket option.

## Nagle and delayed ACKs

Two old tricks cut the number of tiny packets, and they can fight each other:

| Algorithm | What it does | Turn off with |
|---|---|---|
| **Nagle** | holds back a small write while earlier data is still unacknowledged, to merge it with the next | `TCP_NODELAY` socket option |
| **delayed ACKs** | waits a little before ACKing, hoping to piggyback the ACK on a reply. Linux waits 40 to 200 ms | `TCP_QUICKACK` socket option |

Together they produce a classic stall: the sender's Nagle waits for an ACK, the receiver's delayed ACK waits for more data, and every small request pays about 40 ms. Latency-sensitive protocols (databases, RPC, SSH) set `TCP_NODELAY`.

## Initial window

The **initial window** is how many packets a new connection may send before the first ACK. Linux uses **10** (about 14 KB), so a small HTTP response can go out in one round trip. Larger windows finish short transfers faster but risk drops when many connections start at once; it can be set per route with `ip route ... initcwnd`.

## UDP

UDP is a thin layer over IP:

| Property | Effect |
|---|---|
| tiny header, no state | little CPU and memory per message |
| no retransmits | no retransmit delays, but data may be lost or reordered |
| no congestion control | the application must avoid flooding the network itself |

DNS is the classic user. Because UDP passes through almost every firewall, new protocols are now built on top of it and add their own reliability and congestion control. Linux supports GSO and GRO for UDP (see [The Linux stack]({{ site.baseurl }}{% link _perf/10-07-linux-network-stack.md %})), mostly for QUIC.

## QUIC and HTTP/3

**QUIC** is a transport on top of UDP, designed for HTTP and TLS. It became an IETF standard in 2021 (RFC 9000), and HTTP over QUIC, **HTTP/3**, in 2022 (RFC 9114). Browsers, large websites and CDNs use it widely. Its features:

- **streams:** many independent streams in one connection; a lost packet stalls only its own stream, not all of them (TCP's head-of-line blocking).
- **built-in TLS 1.3:** everything is encrypted, including most of QUIC's own header.
- **fewer round trips:** connection and encryption are set up together; a returning client can send data immediately (**0-RTT**).
- **connection migration:** a connection survives the client changing IP address, such as Wi-Fi to mobile.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 146" role="img" aria-label="Round trips before the first request. TCP plus TLS 1.3 needs one round trip for TCP and one for TLS, so the request goes out after two. QUIC sets up transport and TLS together, so the request goes out after one. QUIC with 0-RTT sends the request right away.">
    <text class="edge-label" x="90" y="35">TCP + TLS 1.3</text>
    <text class="edge-label" x="90" y="81">QUIC</text>
    <text class="edge-label" x="90" y="127">QUIC 0-RTT</text>
    <g class="node node--call"><rect x="190" y="12" width="130" height="36" rx="8" /><text x="255" y="30">TCP</text></g>
    <g class="node node--call"><rect x="330" y="12" width="130" height="36" rx="8" /><text x="395" y="30">TLS</text></g>
    <g class="node node--ok"><rect x="470" y="12" width="130" height="36" rx="8" /><text x="535" y="30">request</text></g>
    <g class="node node--call"><rect x="190" y="58" width="130" height="36" rx="8" /><text x="255" y="76">QUIC + TLS</text></g>
    <g class="node node--ok"><rect x="330" y="58" width="130" height="36" rx="8" /><text x="395" y="76">request</text></g>
    <g class="node node--ok"><rect x="190" y="104" width="130" height="36" rx="8" /><text x="255" y="122">request</text></g>
    <text class="edge-label" x="665" y="35">wait 2 RTT</text>
    <text class="edge-label" x="665" y="81">wait 1 RTT</text>
    <text class="edge-label" x="665" y="127">wait 0 RTT</text>
  </svg>
  <figcaption>Each amber box costs one round trip before the request can leave</figcaption>
</figure>

> **Note:** QUIC usually runs in a user-space library inside the application, not in the kernel. Kernel TCP tools and counters don't see it: to the kernel it is just UDP. Use the application's or library's own metrics (many can write `qlog` traces).

> **Key idea:** TCP's speed depends on its window, its loss recovery and its congestion control. Timer-based retransmits, Nagle with delayed ACKs, and piles of `TIME_WAIT` are the classic traps. QUIC moves the transport into user space over UDP and saves round trips.

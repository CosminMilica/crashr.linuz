---
title: "Network methods"
order: 8
level: network
summary: "How to analyze network performance: the tools method, USE per interface, workload characterization, latency analysis, monitoring, packet sniffing, TCP analysis, static tuning, resource controls and micro-benchmarks."
topics: ["USE method", "latency", "retransmits", "TIME_WAIT"]
takeaways:
  - "Start with monitoring and the USE method per interface and per direction, against cloud limits too."
  - "Check errors first, since they are quick and clear: `ip -s link`, bad checksums, carrier errors."
  - "Characterize the load: throughput, packets per second and connection rate, in and out; dropping work beats tuning."
  - "Break latency into DNS, connect, first byte, retransmits and lifespan; packet capture is the last resort."
  - "Prove the network with `iperf3` before debugging the application, and use parallel streams for 25 or 100 Gbit/s links."
---

## Pick a method

| Method | Type |
|---|---|
| tools method | observation |
| USE method | observation |
| workload characterization | observation, capacity planning |
| latency analysis | observation |
| performance monitoring | observation, capacity planning |
| packet sniffing | observation |
| TCP analysis | observation |
| static performance tuning | observation, capacity planning |
| resource controls | tuning |
| micro-benchmarking | experiment |

A good default order to start with:

<figure class="flow" style="--w: 644px">
  <svg viewBox="0 0 644 60" role="img" aria-label="Suggested order: performance monitoring, then the USE method, then static performance tuning, then workload characterization.">
    <defs><marker id="nmeth-order-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M124 30H150" marker-end="url(#nmeth-order-head)" />
    <path class="edge" d="M244 30H270" marker-end="url(#nmeth-order-head)" />
    <path class="edge" d="M444 30H470" marker-end="url(#nmeth-order-head)" />
    <g class="node node--proc"><rect x="2" y="10" width="120" height="40" rx="8" /><text x="62" y="30">monitor</text></g>
    <g class="node node--proc"><rect x="152" y="10" width="90" height="40" rx="8" /><text x="197" y="30">USE</text></g>
    <g class="node node--call"><rect x="272" y="10" width="170" height="40" rx="8" /><text x="357" y="30">static tuning</text></g>
    <g class="node node--ok"><rect x="472" y="10" width="170" height="40" rx="8" /><text x="557" y="30">characterize</text></g>
  </svg>
  <figcaption>Watch the trends, check each interface, check the configuration, then describe the load</figcaption>
</figure>

The tools themselves come in the next modules.

## Tools method

Go through the usual tools and check one thing in each:

| Tool | Check |
|---|---|
| `nstat`, `netstat -s` | retransmit rate and out-of-order packets. "High" depends on the clients: Internet users on mobile networks retransmit far more than servers in the same data center |
| `ip -s link` | interface `errors`, `dropped`, `missed` and `overrun` counters |
| `ss -tiepm` | the `*_limited` flags on important sockets: what holds each one back |
| `nicstat`, `sar -n DEV 1` | bytes per second in and out: close to the link speed or a cloud limit? |
| `tcplife` | each TCP session with its process, duration and bytes |
| `tcptop` | the busiest TCP sessions, live |
| `tcpdump` | unusual traffic or headers; costly, so keep captures short |
| `perf`, bcc, `bpftrace` | selected events between the application and the wire, with kernel state |

When something looks odd, read every field of that tool's output, not just the one you came for.

## USE method

For each interface, and separately for **receive** (RX) and **transmit** (TX):

| Metric | What to check |
|---|---|
| **Utilization** | throughput divided by the negotiated speed, per direction. Count bytes on the wire, headers included. Few tools print it (`nicstat`, `sar -n DEV` `%ifutil`); usually you divide by hand |
| **Saturation** | extra queueing because the interface is full: `overrun` and `dropped` counters, socket buffers that fill (`sndbuf_limited` in `ss`), qdisc drops (`tc -s qdisc`), threads blocked in `send()`. TCP retransmits hint at it too, but they can come from any hop on the path |
| **Errors** | RX: bad checksums, frames too short or too long; TX: carrier errors, late collisions (bad cabling). Check these first: they are quick and clear |

The saturation signals sit at different points on the way out:

<figure class="flow" style="--w: 724px">
  <svg viewBox="0 0 724 110" role="img" aria-label="The transmit path: application, then socket buffer, then queueing discipline, then driver ring, then NIC, then the wire. Under each step is where saturation or utilization shows: a full socket buffer seen with ss, qdisc drops seen with tc, ring overruns seen with ethtool, interface utilization seen with sar, and retransmits seen with nstat.">
    <defs><marker id="nmeth-use-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M102 30H120" marker-end="url(#nmeth-use-head)" />
    <path class="edge" d="M226 30H244" marker-end="url(#nmeth-use-head)" />
    <path class="edge" d="M350 30H368" marker-end="url(#nmeth-use-head)" />
    <path class="edge" d="M474 30H492" marker-end="url(#nmeth-use-head)" />
    <path class="edge" d="M598 30H616" marker-end="url(#nmeth-use-head)" />
    <g class="node node--proc"><rect x="2" y="10" width="98" height="40" rx="8" /><text x="51" y="30">app</text></g>
    <g class="node node--call"><rect x="122" y="10" width="102" height="40" rx="8" /><text x="173" y="30">socket</text></g>
    <g class="node node--call"><rect x="246" y="10" width="102" height="40" rx="8" /><text x="297" y="30">qdisc</text></g>
    <g class="node node--call"><rect x="370" y="10" width="102" height="40" rx="8" /><text x="421" y="30">ring</text></g>
    <g class="node node--muted"><rect x="494" y="10" width="102" height="40" rx="8" /><text x="545" y="30">NIC</text></g>
    <g class="node node--muted"><rect x="618" y="10" width="104" height="40" rx="8" /><text x="670" y="30">wire</text></g>
    <text class="edge-label" x="173" y="74">buffer full</text>
    <text class="edge-label" x="297" y="74">drops</text>
    <text class="edge-label" x="421" y="74">overruns</text>
    <text class="edge-label" x="545" y="74">utilization</text>
    <text class="edge-label" x="670" y="74">retransmits</text>
    <text class="edge-label" x="173" y="98">ss -tm</text>
    <text class="edge-label" x="297" y="98">tc -s qdisc</text>
    <text class="edge-label" x="421" y="98">ethtool -S</text>
    <text class="edge-label" x="545" y="98">sar -n DEV</text>
    <text class="edge-label" x="670" y="98">nstat</text>
  </svg>
  <figcaption>Transmit path, with the metric and tool for each step; receive runs the other way</figcaption>
</figure>

> **Note:** in the cloud, the instance type sets a bandwidth (and often a packets-per-second) limit well below the NIC speed. Measure utilization against that limit too. Byte Queue Limits keep the driver queue short on purpose, so a full NIC often shows up as qdisc or socket queueing instead.

A network controller with several ports is a resource too: add up its ports' throughput and compare with what the controller can carry.

## Workload characterization

Describe the load, not how well it is served. The basics:

| Attribute | Where to get it |
|---|---|
| throughput, RX and TX, bytes/s | `sar -n DEV 1`, `nicstat` |
| packets per second, RX and TX | `sar -n DEV 1` |
| TCP connection rate: active (outbound `connect()`) and passive (inbound `accept()`) | `sar -n TCP 1`, `nstat` |

Together, for example: *"The cache server sends far more than it receives: at peak, 1.2 GB/s and 900,000 packets/s out, 60 MB/s and 450,000 packets/s in, with 2,500 new inbound TCP connections per second."* Do it per interface too: one interface at line rate is a bottleneck even if the total looks fine.

Deeper questions:

- What is the average packet size, RX and TX?
- Which protocols, at each layer? TCP or UDP (QUIC runs over UDP)?
- Which ports are busy, in bytes and connections per second?
- How much broadcast and multicast traffic is there?
- Which processes use the network?

The answers often reveal work you can drop entirely, which beats any tuning.

## Latency analysis

Network "latency" means many different times. Measure as many as you can to find where the time really goes. On the client, one connection looks like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>lookup</code><small>DNS</small></span>
    <span class="part part--1"><code>connect</code><small>connection</small></span>
    <span class="part part--2"><code>wait</code><small>first byte</small></span>
    <span class="part part--3"><code>transfer</code><small>data</small></span>
    <span class="part part--plain"><code>close</code><small>TIME_WAIT</small></span>
  </div>
  <figcaption>The latencies of one connection; from lookup to close is its lifespan</figcaption>
</figure>

| Latency | Meaning | How to see it |
|---|---|---|
| name resolution | turning a host name into an address; a frequent culprit | `gethostlatency`, `dig` |
| ping | ICMP echo round trip: network plus both kernels, no application | `ping` |
| connection | SYN sent to SYN-ACK received; like ping, plus TCP setup | `tcpconnlat`, `curl -w '%{time_connect}'` |
| first byte (TTFB) | connection up to first data byte back; includes the server's scheduling and "think" time | `curl -w '%{time_starttransfer}'` |
| retransmits | a lost segment adds from about 200 ms (minimum timeout) to seconds | `tcpretrans` |
| TIME_WAIT | how long a closed connection lingers for late packets | `ss -tan state time-wait` |
| lifespan | open to close; keep-alive reuses connections to skip setup | `tcplife` |
| system calls | time in `send()`, `recv()`, `connect()` and friends | `bpftrace` on syscalls |
| round-trip time | the kernel's own estimate per connection, used by congestion control | `ss -ti` (`rtt`, `minrtt`) |
| interrupt and inter-stack | from the NIC interrupt to the socket, or the reverse; kernel-side delay | BPF tracing, `SO_TIMESTAMPING` |

Show latency as per-interval averages per client-server pair, as full distributions (histograms, heat maps), or per event. Retransmits produce **outliers**: find them with a distribution or by tracing only events above a threshold. Measure under load as well as idle: some delays appear only when queues build up.

## Performance monitoring

Record over time:

- **throughput**: bytes/s in and out, per interface;
- **connections**: new TCP connections per second;
- **errors**: including drops;
- **TCP retransmits** and **out-of-order packets**: to correlate with problems.

Add the cloud provider's limit counters where they exist (bandwidth or packet-rate "allowance exceeded" counters, for example). Patterns show up daily: user peaks, nightly backups.

## Packet sniffing

Capturing packets shows every header, and payload too, packet by packet. It is the **last resort**: the network stack handles millions of packets per second and copying each one out is expensive in CPU and storage. Ways to keep the cost down:

- **filter in the kernel**: the capture filter is compiled to BPF, so unwanted packets never reach user space;
- **ring buffers** shared between kernel and tool, instead of one copy per packet;
- **capture elsewhere**: a mirror port on the switch, or the cloud's traffic mirroring service, sends copies to another machine.

A capture records, per packet, the time, the headers, some or all of the payload, and the interface; plus how many packets the tool dropped when it couldn't keep up. `tcpdump` is covered later in this section, and its basics in [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %}).

## TCP analysis

Beyond latency, look at:

- how full the socket send and receive buffers get;
- how full the SYN and accept (listen) backlogs get, and drops when they overflow;
- the congestion window, and **zero windows** (the receiver says "stop");
- SYNs that arrive for a connection still in TIME_WAIT.

The last one limits connection rate. A client talking to one server address and port has only its **ephemeral ports** to tell connections apart: 32768 to 60999 by default, about 28,000. Each closed connection holds its port for 60 seconds in TIME_WAIT, so one client IP can open only about 470 new connections per second to the same destination before ports run out. Fixes, best first: reuse connections (keep-alive, pools), widen `net.ipv4.ip_local_port_range`, enable `net.ipv4.tcp_tw_reuse`, add source addresses.

## Static performance tuning

Check the configuration, not the load:

| Question | How to check |
|---|---|
| How many interfaces? Which are in use? | `ip -br link`, `ip -br addr` |
| Maximum and negotiated speed? Full duplex? | `ethtool eth0` (`Speed`, `Duplex`) |
| MTU? Jumbo frames along the whole path? | `ip link` (`mtu`), `tracepath host` |
| Bonded or teamed interfaces? | `ip -d link`, `/proc/net/bonding/*` |
| Driver and firmware version; known bugs? | `ethtool -i eth0`, the vendor's release notes |
| Tunables changed from the defaults? | `sysctl net`, `ethtool -k`, `-c`, `-g` |
| Routes and default gateway? | `ip route` |
| Is the host forwarding packets (acting as a router)? | `sysctl net.ipv4.ip_forward` |
| DNS servers, and how far away? | `resolvectl status`, `/etc/resolv.conf` |
| Firewall rules, and how many? | `nft list ruleset` |
| Wireless links on the path, with interference? | `iw dev wlan0 link` |
| Bandwidth limits imposed by software or the cloud? | `tc qdisc show`, the instance type |

The last question matters most in the cloud, where every instance has a network limit.

## Resource controls

The kernel and the network can favor some traffic over other:

| Control | What it does |
|---|---|
| bandwidth limits | the kernel caps throughput for a protocol, application or group (`tc` qdiscs such as `tbf`, `htb`, `fq maxrate`) |
| IP quality of service | routers prioritize packets by the DSCP bits in the IP header |
| added latency | `tc netem` delays or drops packets on purpose, to simulate other networks |

Use them to keep low-priority traffic (backups, monitoring) from hurting production traffic. cgroups can tag a group's packets so `tc` treats them differently (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})); details come in the tuning module.

## Micro-benchmarking

When a distributed application is slow, first prove the network can reach the speed you expect with a simple benchmark such as `iperf3`. It is much quicker to debug than the application. Once the network is fine, go back to the application. Vary:

| Factor | Examples |
|---|---|
| direction | send or receive |
| protocol and port | TCP or UDP |
| parallelism | number of streams and threads |
| buffer size | read and write sizes, socket buffers |
| MTU | 1500 or jumbo frames |

> **Note:** one stream on one CPU often can't fill a 25 or 100 Gbit/s link. Use several parallel streams before blaming the network.

> **Key idea:** start with monitoring and USE per interface and direction (against cloud limits too), check the configuration, then describe the load. Break latency into its parts, and capture packets only as a last resort.

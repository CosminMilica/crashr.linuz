---
title: "Cheat sheet"
order: 13
level: network
summary: "Section 10 on one page: network terms, latency, TCP, the Linux stack, methods, tools, experiments and tuning."
topics: ["cheat sheet"]
---

## Network on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-01-network-terms.md %}">Terms</a></h3>
    <dl>
      <dt>Interface</dt><dd>the kernel's name for a NIC port</dd>
      <dt>Bandwidth</dt><dd>what a link could carry, per direction</dd>
      <dt>Throughput</dt><dd>what it carries now</dd>
      <dt><code>ip -br link</code></dt><dd>interfaces and their state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-03-packets-and-latency.md %}">Packets & latency</a></h3>
    <dl>
      <dt>MTU / MSS</dt><dd>largest packet / largest TCP payload</dd>
      <dt>Jumbo frames</dt><dd>cheaper per byte, only if the whole path agrees</dd>
      <dt>Latency parts</dt><dd>DNS, connect, TLS, first byte, transfer</dd>
      <dt><code>curl -w</code></dt><dd>times each part of a request</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-04-buffers-and-limits.md %}">Buffers & limits</a></h3>
    <dl>
      <dt>Bandwidth-delay product</dt><dd>bytes in flight needed to fill the pipe</dd>
      <dt>Bufferbloat</dt><dd>big queues in the network turn into latency</dd>
      <dt><code>ss -lnt</code></dt><dd>Recv-Q / Send-Q of listen backlogs</dd>
      <dt><code>ethtool eth0</code></dt><dd>negotiated speed and duplex</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %}">TCP, UDP, QUIC</a></h3>
    <dl>
      <dt>Handshake</dt><dd>one round trip before data</dd>
      <dt><code>TIME_WAIT</code></dt><dd>60 s on Linux after an active close</dd>
      <dt>Congestion control</dt><dd><code>cubic</code> default, <code>bbr</code> for lossy or distant paths</dd>
      <dt>Nagle + delayed ACK</dt><dd>small-write stalls; <code>TCP_NODELAY</code></dd>
      <dt>QUIC</dt><dd>transport in user space over UDP, fewer round trips</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-06-network-hardware.md %}">Hardware</a></h3>
    <dl>
      <dt>Slowest part wins</dt><dd>port, controller, PCIe slot, switch, firewall</dd>
      <dt><code>lspci -vv</code></dt><dd><code>LnkSta</code> shows a downgraded link</dd>
      <dt>conntrack</dt><dd>"table full" drops new connections</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-07-linux-network-stack.md %}">The Linux stack</a></h3>
    <dl>
      <dt>Receive</dt><dd>NIC → ring → NAPI (XDP) → GRO → IP → TCP → socket</dd>
      <dt>Queues</dt><dd>SYN queue → accept queue, capped by <code>somaxconn</code></dd>
      <dt>Offloads</dt><dd>TSO, GSO, GRO cut the per-packet cost</dd>
      <dt>RSS / RPS / RFS</dt><dd>spread packets over CPUs</dd>
      <dt><code>tc qdisc show</code></dt><dd>queueing discipline, usually <code>fq_codel</code> or <code>fq</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-08-network-methods.md %}">Methods</a></h3>
    <dl>
      <dt>USE</dt><dd>per interface and direction, against cloud limits too</dd>
      <dt>Workload</dt><dd>throughput, packet rate, connections, protocols</dd>
      <dt>Latency analysis</dt><dd>split a slow request into its parts</dd>
      <dt>Packet sniffing</dt><dd>last resort</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-09-network-stats.md %}">Statistics</a></h3>
    <dl>
      <dt><code>ss -tiepm</code></dt><dd>per-connection rtt, cwnd, retransmits, limits</dd>
      <dt><code>nstat</code></dt><dd>protocol counters changed since last run</dd>
      <dt><code>sar -n DEV,TCP,ETCP 1</code></dt><dd>rates and history</dd>
      <dt><code>ip -s link</code></dt><dd>errors and drops per interface</dd>
      <dt><code>ethtool -S eth0</code></dt><dd>driver and NIC counters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-10-tracing-and-capture.md %}">Tracing & capture</a></h3>
    <dl>
      <dt><code>tcplife</code></dt><dd>one line per finished session</dd>
      <dt><code>tcptop</code></dt><dd>which connections move the data</dd>
      <dt><code>tcpretrans</code></dt><dd>retransmits with addresses and state</dd>
      <dt><code>tcpdump -w</code></dt><dd>filtered, short, small snapshot length</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-11-network-experiments.md %}">Experiments</a></h3>
    <dl>
      <dt><code>ping</code>, <code>mtr</code></dt><dd>round trip and per-hop path</dd>
      <dt><code>iperf3</code></dt><dd>throughput (port 5201)</dd>
      <dt><code>netperf</code></dt><dd>request/response round trips</dd>
      <dt><code>tc netem</code></dt><dd>inject delay and loss on purpose</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/10-12-network-tuning.md %}">Tuning</a></h3>
    <dl>
      <dt>Rule</dt><dd>measure, change one thing, measure again</dd>
      <dt><code>net.ipv4.tcp_rmem</code> / <code>tcp_wmem</code></dt><dd>buffer maximums for long fat paths</dd>
      <dt><code>net.core.somaxconn</code></dt><dd>accept queue cap</dd>
      <dt><code>net.ipv4.tcp_congestion_control</code></dt><dd><code>bbr</code> or <code>cubic</code></dd>
      <dt><code>ethtool -G / -C / -L</code></dt><dd>rings, coalescing, queues</dd>
    </dl>
  </section>
</div>

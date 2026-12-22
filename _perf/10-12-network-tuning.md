---
title: "Network tuning"
order: 12
level: network
summary: "Measure first, then tune: socket buffers, backlogs, congestion control and BBR, TCP options, qdiscs, socket options, MTU, ring buffers, interrupt coalescing and offloads."
topics: ["sysctl", "tcp_rmem", "BBR", "ethtool -C"]
takeaways:
  - "Linux defaults are good: tune only what a measurement shows, one change at a time, and never copy sysctl lists from blogs."
  - "To fill a long path the buffer maximum must reach the bandwidth-delay product; raise the third value of `tcp_rmem` and `tcp_wmem`."
  - "Check queues before raising them: `ss -ltn`, `nstat -az TcpExtListenOverflows` and `/proc/net/softnet_stat` drops."
  - "BBR (with `fq`) often wins on long or lossy paths but can take more than its share against CUBIC flows."
  - "Setting `SO_RCVBUF` or `SO_SNDBUF` turns off autotuning; NIC ring size, coalescing and queues trade drops and CPU against latency."
---

## Measure first

Linux network defaults are good, and the stack already sizes buffers and queues on the fly. The biggest wins usually come from removing work you found with workload characterization (fewer connections, fewer round trips), not from tunables.

> **Note:** copying a list of tunables from a blog, a vendor or another company, without measuring, is an anti-method. Those values fit someone else's hardware, kernel and workload, and some were outdated the year they were written. Change one setting at a time, against a measured problem, and keep it only if the numbers improve.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 60" role="img" aria-label="The tuning loop: find the limit with a measurement, change one setting, measure again, then keep the change and record why, or revert it.">
    <defs><marker id="ntune-loop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H178" marker-end="url(#ntune-loop-head)" />
    <path class="edge" d="M332 30H358" marker-end="url(#ntune-loop-head)" />
    <path class="edge" d="M502 30H528" marker-end="url(#ntune-loop-head)" />
    <g class="node node--proc"><rect x="2" y="10" width="150" height="40" rx="8" /><text x="77" y="30">find limit</text></g>
    <g class="node node--call"><rect x="180" y="10" width="150" height="40" rx="8" /><text x="255" y="30">change one</text></g>
    <g class="node node--proc"><rect x="360" y="10" width="140" height="40" rx="8" /><text x="430" y="30">measure</text></g>
    <g class="node node--ok"><rect x="530" y="10" width="168" height="40" rx="8" /><text x="614" y="30">keep / revert</text></g>
  </svg>
  <figcaption>Every kept change should have a measurement and a reason written next to it</figcaption>
</figure>

The knobs sit at every layer:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Application</span><span class="stack-mode">user space</span></div>
    <ul><li>socket options</li><li>listen backlog</li><li>connection reuse</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">TCP/IP stack</span><span class="stack-mode">kernel</span></div>
    <ul><li>socket buffers</li><li>SYN and accept queues</li><li>congestion control</li><li>TCP options</li><li>qdiscs</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Driver and NIC</span></div>
    <ul><li>MTU</li><li>ring buffers</li><li>interrupt coalescing</li><li>offloads</li><li>queues</li></ul>
  </div>
  <figcaption>Network tunables from the application down to the network card</figcaption>
</figure>

## sysctl

Kernel network tunables live under `/proc/sys/net/` and are read and set with `sysctl`:

```
$ sysctl net.ipv4.tcp_congestion_control
net.ipv4.tcp_congestion_control = cubic
# sysctl -w net.core.somaxconn=8192                       # now, until reboot
# echo 'net.core.somaxconn = 8192' > /etc/sysctl.d/90-network.conf
# sysctl --system                                          # load all sysctl.d files
```

`sysctl -a | grep tcp` lists dozens of TCP settings. Many `net.*` settings belong to a **network namespace**, so a container can see different values from its host.

## Socket buffers

A single TCP connection can only have as much data in flight as its buffers allow. To fill a path, the buffer must hold one **bandwidth-delay product** (BDP):

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>10 Gbit/s</code><small>bandwidth</small></span>
    <span class="part part--plain"><code> × </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>20 ms</code><small>round trip</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>25 MB</code><small>bytes in flight</small></span>
  </div>
  <figcaption>The buffer one connection needs to keep a 10 Gbit/s, 20 ms path full</figcaption>
</figure>

| sysctl | Default | Meaning |
|---|---|---|
| `net.ipv4.tcp_rmem` | `4096 131072 6291456` | TCP receive buffer: minimum, starting size, maximum for auto-tuning |
| `net.ipv4.tcp_wmem` | `4096 16384 4194304` | the same for the send buffer |
| `net.ipv4.tcp_moderate_rcvbuf` | `1` | receive buffer auto-tuning on |
| `net.core.rmem_max`, `wmem_max` | `212992` | the largest buffer an application may ask for with `SO_RCVBUF` / `SO_SNDBUF` |

With a 6 MB maximum, one connection over a 20 ms path tops out around 2.5 Gbit/s, less in practice. If `ss -ti` shows `rwnd_limited` or `sndbuf_limited` on such paths, raise the **maximum** (the third value), for example to 32 MB. Leave the minimum and starting values alone: raising them costs memory on every connection, even idle ones.

> **Note:** an application that sets `SO_RCVBUF` or `SO_SNDBUF` itself turns off auto-tuning for that socket, and is capped by `rmem_max` / `wmem_max`. A fixed buffer is often worse than the auto-tuned one. Total TCP memory is capped too, by `net.ipv4.tcp_mem` (in pages).

## Backlogs

New connections wait in two queues before the application sees them:

<figure class="flow" style="--w: 724px">
  <svg viewBox="0 0 724 90" role="img" aria-label="A SYN arrives and waits in the SYN queue, limited by tcp_max_syn_backlog. When the handshake completes, the connection moves to the accept queue, limited by the listen backlog and somaxconn. The application takes it with accept.">
    <defs><marker id="ntune-bl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M112 30H150" marker-end="url(#ntune-bl-head)" />
    <path class="edge" d="M332 30H370" marker-end="url(#ntune-bl-head)" />
    <path class="edge" d="M552 30H590" marker-end="url(#ntune-bl-head)" />
    <text class="edge-label" x="351" y="20">ACK</text>
    <g class="node node--muted"><rect x="2" y="10" width="110" height="40" rx="8" /><text x="57" y="30">SYN</text></g>
    <g class="node node--call"><rect x="152" y="10" width="180" height="40" rx="8" /><text x="242" y="30">SYN queue</text></g>
    <g class="node node--call"><rect x="372" y="10" width="180" height="40" rx="8" /><text x="462" y="30">accept queue</text></g>
    <g class="node node--proc"><rect x="592" y="10" width="130" height="40" rx="8" /><text x="657" y="30">accept()</text></g>
    <text class="edge-label" x="242" y="76">tcp_max_syn_backlog</text>
    <text class="edge-label" x="462" y="76">listen() backlog</text>
  </svg>
  <figcaption>Half-open connections wait in the SYN queue, finished ones in the accept queue</figcaption>
</figure>

| Setting | Default | Meaning |
|---|---|---|
| `listen(fd, backlog)` | set by the application | accept queue length; nginx uses 511 unless you set `backlog=` on `listen` |
| `net.core.somaxconn` | `4096` (128 before Linux 5.4) | caps the `listen()` backlog |
| `net.ipv4.tcp_max_syn_backlog` | scales with memory, from 128 to several thousand | SYN queue length |
| `net.ipv4.tcp_syncookies` | `1` | when the SYN queue is full, answer with cookies instead of dropping |
| `net.ipv4.tcp_abort_on_overflow` | `0` | `1` resets connections when the accept queue is full, so clients fail fast instead of retrying |

Check before raising anything: `ss -ltn` shows each listener's current queue (`Recv-Q`) and limit (`Send-Q`), and `nstat -az TcpExtListenOverflows` counts overflows. A queue that overflows because the application accepts too slowly needs a faster application; a longer queue only adds waiting time.

## Device backlog

Received packets also queue per CPU before the stack processes them:

| sysctl | Default | Meaning |
|---|---|---|
| `net.core.netdev_max_backlog` | `1000` | packets queued per CPU before drops |
| `net.core.netdev_budget`, `netdev_budget_usecs` | `300`, a few ms | how much one softirq run may process |

`/proc/net/softnet_stat` has one line per CPU in hex: the second column counts packets dropped because the backlog was full, the third counts runs cut short by the budget ("squeezed"). Raise these only when those counters grow. If one CPU shows high `%soft` in `mpstat -P ALL 1`, spread the work first (see queues below).

## Congestion control

The congestion control algorithm decides how fast each connection sends. It is pluggable:

```
$ sysctl net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_available_congestion_control = reno cubic
# modprobe tcp_bbr
# sysctl -w net.ipv4.tcp_congestion_control=bbr
# sysctl -w net.core.default_qdisc=fq
```

| Algorithm | Best for |
|---|---|
| `cubic` | the default; reacts to packet loss |
| `bbr` | models the path's bandwidth and minimum RTT instead of waiting for loss: often much better on long or lossy paths (Internet clients, between regions) |
| `dctcp` | data centers whose switches mark ECN |

BBR paces its packets. It no longer needs the `fq` qdisc to do so, but `fq` still paces more efficiently. The default applies to new connections; a program can pick its own with the `TCP_CONGESTION` socket option.

> **Note:** BBR can take more than its share of a bottleneck shared with `cubic` flows, and its gains depend on the path. Measure throughput, retransmits and latency for your own traffic before and after.

## TCP options

| sysctl | Default | Notes |
|---|---|---|
| `net.ipv4.tcp_sack` | `1` | selective ACKs: recover from several losses in one round trip; keep on |
| `net.ipv4.tcp_ecn` | `2` | `2` accepts ECN when the peer asks, `1` also requests it |
| `net.ipv4.tcp_fastopen` | `1` | TCP Fast Open: `1` client, `2` server, `3` both; saves a round trip on repeat connections |
| `net.ipv4.tcp_slow_start_after_idle` | `1` | `0` keeps the congestion window across idle gaps: helps long-lived connections with bursty traffic |
| `net.ipv4.tcp_tw_reuse` | `2` | reuse TIME_WAIT ports for new outbound connections: `2` on loopback only, `1` everywhere |
| `net.ipv4.ip_local_port_range` | `32768 60999` | ephemeral ports for outbound connections; widen it for many connections to one destination |
| `net.ipv4.tcp_notsent_lowat` | no limit | caps unsent data in the send buffer; lower values cut latency for HTTP/2-style multiplexing |
| `net.ipv4.tcp_mtu_probing` | `0` | `1` probes for a smaller MTU when a path drops large packets silently |

> **Note:** guides from before 2017 still recommend `tcp_tw_recycle`. It broke clients behind NAT and was **removed in Linux 4.12**. `tcp_fack` no longer has any effect: RACK loss detection replaced it.

## Queueing disciplines and limits

The **qdisc** schedules outgoing packets. The kernel's built-in default is `pfifo_fast`, but systemd sets `net.core.default_qdisc = fq_codel`, which keeps queues short (less bufferbloat). `fq` suits servers using BBR or pacing. `tc qdisc show dev eth0` shows what is in use; on multi-queue NICs that is `mq` with one child qdisc per queue.

Below the qdisc, **Byte Queue Limits** size the driver queue automatically (`/sys/class/net/eth0/queues/tx-0/byte_queue_limits/`). Leave them alone unless you are chasing a specific latency problem.

To cap low-priority traffic (backups, bulk copies), use a shaping qdisc: `tbf` or `htb` for a rate limit, or `fq` with `maxrate` to cap each flow. cgroup v1 had `net_cls` and `net_prio` controllers to tag a group's packets; cgroup v2 has no network controller, so container platforms use BPF programs instead (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})).

## tuned profiles

The **tuned** daemon (Fedora, RHEL, also packaged for Debian and Ubuntu) applies sets of tunables as profiles:

```
# tuned-adm list
# tuned-adm active
Current active profile: virtual-guest
# tuned-adm profile network-latency
```

`network-latency` trades power for lower latency (busy polling, TCP Fast Open, no deep CPU idle states); `network-throughput` raises buffer limits. Read a profile's `tuned.conf` under `/usr/lib/tuned/` before using it: it is still a list of someone else's tunables.

## Socket options

Applications can tune their own sockets with `setsockopt()`. You need to change the code, or find the matching setting in the program's configuration (nginx has `tcp_nodelay`, `reuseport`, `sndbuf=`):

| Option | Effect |
|---|---|
| `SO_SNDBUF`, `SO_RCVBUF` | fixed buffer sizes, up to `wmem_max` / `rmem_max`; turns off auto-tuning |
| `SO_REUSEPORT` | several threads or processes listen on one port; the kernel spreads new connections among them |
| `SO_MAX_PACING_RATE` | cap this socket's send rate (paced by `fq` or TCP itself) |
| `SO_BUSY_POLL` | spin on the CPU waiting for packets: lower receive latency, more CPU |
| `SO_LINGER` | how `close()` treats unsent data; a zero timeout resets the connection and skips TIME_WAIT |
| `SO_TXTIME` | give each packet a departure time (for UDP pacing) |
| `TCP_NODELAY` | turn off Nagle: send small writes at once, at the cost of more packets |
| `TCP_CORK` | hold data until full segments can go out; the kernel does a light version itself (`tcp_autocorking`) |
| `TCP_QUICKACK` | send ACKs at once instead of delaying them |
| `TCP_CONGESTION` | congestion control for this socket |
| `TCP_NOTSENT_LOWAT` | per-socket version of `tcp_notsent_lowat` |

The `MSG_ZEROCOPY` flag on `send()` avoids copying large buffers into the kernel, but the application must wait for a notification before reusing the buffer.

## Interface configuration

| Setting | Commands | Trade-off |
|---|---|---|
| **MTU, jumbo frames** | `ip link set dev eth0 mtu 9000` | fewer packets and less CPU per byte. Every device on the path must support it; inside an AWS VPC the limit is 9001, across the Internet or VPNs it is usually 1500 |
| **ring buffers** | `ethtool -g eth0`, `ethtool -G eth0 rx 4096` | larger rings absorb bursts (fewer `missed` drops), at the cost of memory and some queueing delay |
| **interrupt coalescing** | `ethtool -c eth0`, `ethtool -C eth0 adaptive-rx on` or `rx-usecs 50` | waiting to batch packets per interrupt saves CPU and raises throughput, but adds latency; low values for latency-sensitive services |
| **offloads** | `ethtool -k eth0`, `ethtool -K eth0 gro on` | TSO, GSO and GRO handle large chunks instead of single segments; keep them on. Turn them off only to debug, and keep LRO off on routers and bridges |
| **queues** | `ethtool -l eth0`, `ethtool -L eth0 combined 8` | more queues spread interrupts over more CPUs (RSS); `irqbalance` places the interrupts |
| **link aggregation** | bonding (`mode 802.3ad`) | combines links for more bandwidth; needs switch support |
| **firewall** | `nft list ruleset` | long rule lists cost CPU per packet. A full connection tracking table drops new connections ("nf_conntrack: table full" in `dmesg`); check `net.netfilter.nf_conntrack_max`. Rules can also set DSCP to prioritize traffic |

`ethtool` and `ip link` changes are lost on reboot. Make them permanent in NetworkManager (see [NetworkManager]({{ site.baseurl }}{% link _modules/09-14-networkmanager.md %})) or in a systemd-networkd `.link` file (`MTUBytes=`, `RxBufferSize=`).

> **Key idea:** tune only what a measurement points to, one change at a time: buffer maximums for long fat paths, backlogs when they overflow, BBR for lossy or distant clients, and NIC rings, coalescing and queues for drops and hot CPUs. Never paste someone else's list of tunables.

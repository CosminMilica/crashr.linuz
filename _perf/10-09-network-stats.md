---
title: "Network statistics"
order: 9
level: network
summary: "The counter-based tools: ss with TCP internals, ip, nstat, the legacy ifconfig and netstat, sar -n, nicstat and ethtool."
topics: ["ss -tiepm", "nstat", "sar -n DEV", "ethtool -S"]
takeaways:
  - "`ss -tiepm` shows per-connection `rtt`, `cwnd` and what limits the sender: `app_limited`, `sndbuf_limited` or `rwnd_limited`."
  - "`minrtt` far below `rtt` means queueing on the path."
  - "`nstat` shows counters changed since the last run; watch `TcpRetransSegs`, `TcpExtTCPTimeouts` and `TcpExtListenDrops`."
  - "`ip -s link` counts errors, drops and missed packets since the interface came up; use `sar -n DEV 1` for rates."
  - "`ethtool -S` shows driver counters, such as cloud `*_allowance_exceeded` ones that mean the instance hit its limit."
---

## Which tool sees which layer

These tools read counters the kernel keeps anyway, so they cost almost nothing to run. Each one sees a different layer:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 284" role="img" aria-label="Four layers and their tools. Sockets: ss. TCP and IP protocols: nstat and sar -n TCP. Interfaces: ip -s link, sar -n DEV and nicstat. Driver and NIC: ethtool -S.">
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="76" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="146" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="216" width="760" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Sockets</text>
    <text class="band-label" x="16" y="107">TCP / IP</text>
    <text class="band-label" x="16" y="177">Interfaces</text>
    <text class="band-label" x="16" y="247">Driver, NIC</text>
    <g class="node node--proc"><rect x="180" y="17" width="180" height="40" rx="8" /><text x="270" y="37">ss -tiepm</text></g>
    <g class="node node--call"><rect x="180" y="87" width="180" height="40" rx="8" /><text x="270" y="107">nstat</text></g>
    <g class="node node--call"><rect x="376" y="87" width="180" height="40" rx="8" /><text x="466" y="107">sar -n TCP</text></g>
    <g class="node node--ok"><rect x="180" y="157" width="180" height="40" rx="8" /><text x="270" y="177">ip -s link</text></g>
    <g class="node node--ok"><rect x="376" y="157" width="180" height="40" rx="8" /><text x="466" y="177">sar -n DEV</text></g>
    <g class="node node--ok"><rect x="572" y="157" width="170" height="40" rx="8" /><text x="657" y="177">nicstat</text></g>
    <g class="node node--muted"><rect x="180" y="227" width="180" height="40" rx="8" /><text x="270" y="247">ethtool -S</text></g>
  </svg>
  <figcaption>From the socket down to the network card</figcaption>
</figure>

`ss`, `ip`, `nstat` and `tc` come from **iproute2**, maintained by the kernel's network developers, so they keep up with new kernel features. `ifconfig` and `netstat` come from the old **net-tools** package: deprecated, and missing from many new installs.

## ss: sockets and TCP internals

The basics of `ss` (`-t`, `-l`, `-n`, `-p`) are in [TCP & UDP]({{ site.baseurl }}{% link _modules/09-17-tcp-and-udp.md %}) and [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %}). For performance, add the internals: `-i` TCP info, `-e` extended socket info, `-p` the process, `-m` socket memory:

```
# ss -tiepm dst 10.0.2.15
State  Recv-Q Send-Q  Local Address:Port   Peer Address:Port  Process
ESTAB  0      0           10.0.1.10:44218     10.0.2.15:5432  users:(("api",pid=2231,fd=41)) uid:1000 ino:918273 sk:3f2 <->
	 skmem:(r0,rb131072,t0,tb87040,f0,w0,o0,bl0,d0) ts sack cubic wscale:7,7 rto:201
	 rtt:0.412/0.087 ato:40 mss:1448 pmtu:1500 rcvmss:1448 advmss:1448 cwnd:10
	 bytes_sent:184233 bytes_acked:184233 bytes_received:2716540 segs_out:3105 segs_in:4012
	 data_segs_out:1552 data_segs_in:2240 send 281.2Mbps lastsnd:120 lastrcv:118 lastack:118
	 pacing_rate 562.4Mbps delivery_rate 117.3Mbps delivered:1553 app_limited busy:2104ms
	 rcv_space:57920 rcv_ssthresh:333232 minrtt:0.288 snd_wnd:65536
```

`ss` prints the details as one long line; it is wrapped here. The fields that matter most:

| Field | Meaning |
|---|---|
| `users:(("api",pid=2231,fd=41))` | process name, PID and file descriptor |
| `skmem:(r…,rb…,t…,tb…,…,d…)` | receive queue bytes (`r`) and buffer size (`rb`), send queue bytes (`t`) and buffer size (`tb`), drops (`d`) |
| `ts sack cubic wscale:7,7` | TCP options in use: timestamps, selective ACKs, the congestion control algorithm, window scaling |
| `rto:201` | retransmission timeout, ms |
| `rtt:0.412/0.087` | smoothed round-trip time and its mean deviation, ms |
| `minrtt:0.288` | lowest RTT seen; far below `rtt` means queueing on the path |
| `mss:1448` | maximum segment size, bytes |
| `cwnd:10` | congestion window, in segments of `mss` bytes |
| `bytes_sent`, `bytes_acked`, `bytes_received` | data moved so far |
| `retrans:0/5` | (when present) unacknowledged retransmits now / total retransmits |
| `send`, `pacing_rate`, `delivery_rate` | rate the window allows (`cwnd` × `mss` / `rtt`), the pacing rate, the rate recently delivered |
| `busy:2104ms` | time spent with data waiting to be sent |

The most useful part is what **limits** the sender. `ss` prints one or more of these flags:

<figure class="flow" style="--w: 684px">
  <svg viewBox="0 0 684 90" role="img" aria-label="Data flows from the application into the send buffer, is released by the congestion window, and must fit the peer's receive window. Each step has a flag: app_limited, sndbuf_limited, busy with no flag meaning the congestion window, and rwnd_limited.">
    <defs><marker id="nstats-lim-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M112 30H150" marker-end="url(#nstats-lim-head)" />
    <path class="edge" d="M312 30H350" marker-end="url(#nstats-lim-head)" />
    <path class="edge" d="M472 30H510" marker-end="url(#nstats-lim-head)" />
    <g class="node node--proc"><rect x="2" y="10" width="110" height="40" rx="8" /><text x="57" y="30">app</text></g>
    <g class="node node--call"><rect x="152" y="10" width="160" height="40" rx="8" /><text x="232" y="30">send buffer</text></g>
    <g class="node node--call"><rect x="352" y="10" width="120" height="40" rx="8" /><text x="412" y="30">cwnd</text></g>
    <g class="node node--muted"><rect x="512" y="10" width="170" height="40" rx="8" /><text x="597" y="30">peer window</text></g>
    <text class="edge-label" x="57" y="76">app_limited</text>
    <text class="edge-label" x="232" y="76">sndbuf_limited</text>
    <text class="edge-label" x="412" y="76">busy, no flag</text>
    <text class="edge-label" x="597" y="76">rwnd_limited</text>
  </svg>
  <figcaption>Where a TCP sender can be held back, and the ss flag for each</figcaption>
</figure>

| Flag | Meaning | Usual fix |
|---|---|---|
| `app_limited` | the application doesn't send enough to fill the window | look at the application, not the network |
| `sndbuf_limited:Xms(Y%)` | the send buffer was full for that long | larger send buffer (`tcp_wmem`) |
| `rwnd_limited:Xms(Y%)` | the receiver's window was full | the receiver reads too slowly, or its buffer is too small |
| `busy` with neither of the above | the congestion window is the limit: the network path | look for loss and retransmits |

Useful variations:

| Command | Shows |
|---|---|
| `ss -s` | a summary: sockets per type and TCP state |
| <code>ss -Htn state time-wait &#124; wc -l</code> | how many connections sit in TIME_WAIT |
| `ss -ltn` | listening sockets: `Recv-Q` is the current accept queue, `Send-Q` its limit |
| `ss -ti '( dport = :443 )'` | internals for one destination port only |

`ss` doesn't show a connection's age. A rough workaround: `stat` the socket's file descriptor, `/proc/PID/fd/FD`; or use `tcplife` (next module).

> **Note:** `ss` asks the kernel through **netlink** (`sock_diag`), in binary. `netstat` parses the text files `/proc/net/tcp` and `/proc/net/tcp6`, which gets slow with hundreds of thousands of sockets. Those files are still handy for a quick `awk` report; monitoring agents should use netlink.

## ip: interfaces and routes

`ip -s link` adds counters to each interface (the basics are in [Interfaces]({{ site.baseurl }}{% link _modules/09-10-interfaces.md %})):

```
$ ip -s link show eth0
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP mode DEFAULT group default qlen 1000
    link/ether 0a:1b:2c:3d:4e:5f brd ff:ff:ff:ff:ff:ff
    altname enp0s5
    RX:  bytes   packets errors dropped  missed   mcast
    9812736512  11204317      0      14       0       0
    TX:  bytes   packets errors dropped carrier collsns
    4419082211   8930411      0       0       0       0
```

| Counter | Meaning |
|---|---|
| `errors` | bad frames (RX) or failed sends (TX); often hardware or cabling |
| `dropped` | packets the kernel or driver discarded, often because a queue was full |
| `missed` | packets the NIC had no room for (older versions show `overrun` here) |
| `carrier`, `collsns` | link problems; collisions should never happen on switched full-duplex links |

They count since the interface came up. `ip -s -s link` splits errors into types (length, CRC, frame, FIFO). `ip` has no interval mode: use `sar -n DEV 1` for rates.

| Command | Shows |
|---|---|
| `ip route` | the routing table: a stale specific route can be slower than the default one |
| `ip route get 192.0.2.40` | which route, interface and source address one destination uses |
| `ip monitor` | link, address and route changes as they happen |

## ifconfig

The old net-tools tool, replaced by `ip`; it shows the same RX/TX counters.

## nstat: protocol counters

`nstat` prints the kernel's SNMP counters for IP, ICMP, TCP and UDP, plus the Linux extensions (`TcpExt…`). By default it prints how much each counter **changed since you last ran it** (it keeps a small history file); `-a` prints totals since boot, `-s` leaves the history alone, `-z` includes zeros. Names after the options filter the output:

```
$ nstat -as
#kernel
IpInReceives                    48213907           0.0
IpOutRequests                   51022381           0.0
TcpActiveOpens                  812345             0.0
TcpPassiveOpens                 2290412            0.0
TcpInSegs                       48011274           0.0
TcpOutSegs                      63120988           0.0
TcpRetransSegs                  41207              0.0
TcpExtTCPTimeouts               2210               0.0
TcpExtTCPSynRetrans             318                0.0
[...]
$ nstat -az TcpExtListenOverflows TcpExtListenDrops
```

| Counter | Meaning |
|---|---|
| `IpInReceives`, `IpOutRequests` | IP packets in and out |
| `TcpActiveOpens` | outbound connections (`connect()`) |
| `TcpPassiveOpens` | inbound connections (`accept()`) |
| `TcpInSegs`, `TcpOutSegs` | TCP segments in and out |
| `TcpRetransSegs` | retransmitted segments; divide by `TcpOutSegs` for the retransmit ratio (0.07% above) |
| `TcpExtTCPTimeouts` | retransmits after a full timeout: the slow kind |
| `TcpExtTCPSynRetrans` | SYNs sent again: the remote end may be dropping them under load |
| `TcpExtListenOverflows`, `TcpExtListenDrops` | connections dropped because an accept queue was full |
| `TcpExtPruneCalled`, `TcpExtTCPRcvQDrop` | receive queues trimmed or dropped for lack of buffer memory |

To see what a test does, run `nstat >/dev/null` (to record a starting point), run the test, then `nstat` again: only the counters that moved are printed.

## netstat

`netstat` is the net-tools multi-tool. You will still meet it in scripts and older guides:

| netstat | Shows | iproute2 equivalent |
|---|---|---|
| `netstat -an` | all sockets | `ss -an` |
| `netstat -s` | protocol statistics, with long descriptive names | `nstat -a` |
| `netstat -i` | interface counters (`RX-OK`, `RX-ERR`, `RX-DRP`, `RX-OVR`, ...) | `ip -s link` |
| `netstat -r` | routing table | `ip route` |

`netstat -s` lines such as "segments retransmitted", "packets pruned from receive queue because of socket buffer overrun" and "SYNs to LISTEN sockets dropped" are the same counters `nstat` prints with SNMP names. Both read `/proc/net/snmp` and `/proc/net/netstat`; scripts should use `nstat` names or those files, because `netstat`'s wording is not stable.

## sar -n: rates and history

`sar` prints rates per interval and can record them all day (the Observability tools section covers how to set up recording). The network groups:

| Option | Covers | Key fields |
|---|---|---|
| `-n DEV` | interface throughput | `rxpck/s`, `txpck/s`, `rxkB/s`, `txkB/s`, `%ifutil` |
| `-n EDEV` | interface errors | `rxerr/s`, `txerr/s`, `rxdrop/s`, `txdrop/s`, `rxfifo/s` |
| `-n IP`, `-n EIP` | IP datagrams and IP errors | `irec/s`, `fwddgm/s`, `idisc/s`, `odisc/s` |
| `-n TCP` | TCP activity | `active/s`, `passive/s`, `iseg/s`, `oseg/s` |
| `-n ETCP` | TCP errors | `atmptf/s`, `estres/s`, `retrans/s`, `orsts/s` |
| `-n SOCK` | sockets in use | `totsck`, `tcpsck`, `tcp-tw` (TIME_WAIT) |
| `-n SOFT` | software packet processing per CPU | `dropd/s`, `squeezd/s` |

There are IPv6, UDP and ICMP variants too (`IP6`, `UDP`, `ICMP`, ...), and `-n ALL`. One interface, every second:

```
$ sar -n DEV 1 | grep -E 'IFACE|eth0'
10:42:01        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
10:42:02         eth0  41210.00  62875.00   3015.44  88112.37      0.00      0.00      0.00      7.22
10:42:03         eth0  39877.00  61002.00   2918.06  85496.10      0.00      0.00      0.00      7.00
```

`%ifutil` is the busier direction against the link speed: 7% of 10 Gbit/s here. Many VMs report no link speed, and then it stays at 0. TCP, every second:

```
$ sar -n TCP,ETCP 1
10:44:10     active/s passive/s    iseg/s    oseg/s
10:44:11        12.00    840.00  40122.00  61980.00

10:44:10     atmptf/s  estres/s retrans/s isegerr/s   orsts/s
10:44:11         0.00      3.00     41.00      0.00      5.00
```

About 840 new inbound connections per second, and 41 retransmitted segments out of about 62,000 sent.

## nicstat

`nicstat` prints per-interface throughput, average packet size, utilization and a saturation value, in the style of `iostat`:

```
$ nicstat -z 1
    Time      Int   rKB/s   wKB/s   rPk/s   wPk/s    rAvs    wAvs %Util    Sat
10:50:12     eth0  2941.3 86020.9 40122.0 61322.0   75.07  1436.5  7.05   0.00
```

`r` is receive and `w` transmit; `Avs` is the average packet size in bytes; `%Util` is the busier direction; `Sat` comes from error and drop counters. `-z` hides idle interfaces. Like `%ifutil`, utilization needs a link speed the driver reports.

## ethtool

`ethtool` talks to the driver: configuration, and the driver's own counters, which go deeper than the kernel's:

| Command | Shows |
|---|---|
| `ethtool eth0` | link speed, duplex, link detected |
| `ethtool -i eth0` | driver, version and firmware |
| `ethtool -S eth0` | driver statistics, often per queue |
| `ethtool -k eth0` | offloads (TSO, GSO, GRO, checksums) |
| `ethtool -g eth0` | ring buffer sizes |
| `ethtool -c eth0` | interrupt coalescing settings |
| `ethtool -l eth0` | number of queues (channels) |

Counter names differ by driver, so filter for the interesting ones and hide zeros:

```
# ethtool -S eth0 | grep -Ei 'drop|err|miss|fifo|allowance' | grep -v ': 0$'
     bw_out_allowance_exceeded: 18342
     pps_allowance_exceeded: 211
```

This AWS `ena` driver says the instance hit its outbound bandwidth and packet-rate limits: packets were queued or dropped by the cloud, not by Linux. The capital-letter options (`-K`, `-G`, `-C`, `-L`) change these settings; see the tuning module.

> **Key idea:** `ss -tiepm` tells you what limits each connection, `nstat` and `sar -n` count retransmits, drops and connection rates, `ip -s link` and `ethtool -S` show errors and drops at the interface and driver. They read existing counters, so run them first.

---
title: "Network experiments"
order: 11
level: network
summary: "Active tests: ping and traceroute for latency and paths, iperf3 and netperf for throughput and round trips, and tc netem to inject delay and loss."
topics: ["iperf3", "netperf", "tc netem", "mtr"]
takeaways:
  - "Compare `ping` min against avg and max: a big gap means queueing, and `mdev` shows jitter."
  - "Router ICMP replies may be rate-limited; loss counts only if it starts at one hop and continues to the end in `mtr`."
  - "`iperf3` measures throughput (`-P` for parallel streams, `-R` reverse); one stream often cannot fill a 25 or 100 Gbit/s link."
  - "`netperf` `TCP_RR` measures request/response round trips, `TCP_CRR` includes connection setup."
  - "`tc netem` adds delay and loss on purpose, on outgoing packets only; remove it with `tc qdisc del dev eth0 root`."
---

## What each test covers

Observation tools watch existing traffic; experiments send their own. Use them to answer one question quickly: *can the network between these two hosts do what the application needs?* Each test covers a different part of the path:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 220" role="img" aria-label="The path from a client application through the client kernel, the network and the server kernel to the server application. ping and TCP connect tests cover kernel to kernel. traceroute and mtr cover the network hop by hop. iperf3 and netperf cover application to application.">
    <g class="node node--proc"><rect x="2" y="10" width="128" height="40" rx="8" /><text x="66" y="30">client app</text></g>
    <g class="node node--muted"><rect x="149" y="10" width="128" height="40" rx="8" /><text x="213" y="30">kernel</text></g>
    <g class="node node--muted"><rect x="296" y="10" width="128" height="40" rx="8" /><text x="360" y="30">network</text></g>
    <g class="node node--muted"><rect x="443" y="10" width="128" height="40" rx="8" /><text x="507" y="30">kernel</text></g>
    <g class="node node--proc"><rect x="590" y="10" width="128" height="40" rx="8" /><text x="654" y="30">server app</text></g>
    <g class="node node--call"><rect x="149" y="72" width="422" height="36" rx="8" /><text x="360" y="90">ping, TCP connect</text></g>
    <g class="node node--muted"><rect x="296" y="122" width="128" height="36" rx="8" /><text x="360" y="140">mtr</text></g>
    <g class="node node--ok"><rect x="2" y="172" width="716" height="36" rx="8" /><text x="360" y="190">iperf3, netperf</text></g>
  </svg>
  <figcaption>Kernel-to-kernel tests leave the applications out; benchmarks include the whole socket path</figcaption>
</figure>

## ping

`ping` basics are in [ping & DNS]({{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %}). For performance, send more probes and read the summary:

```
$ ping -c 100 -i 0.2 -q 10.0.2.15
PING 10.0.2.15 (10.0.2.15) 56(84) bytes of data.

--- 10.0.2.15 ping statistics ---
100 packets transmitted, 100 received, 0% packet loss, time 19804ms
rtt min/avg/max/mdev = 0.281/0.402/2.913/0.264 ms
```

| Read | Meaning |
|---|---|
| `min` | the path with no queueing: close to the real network distance |
| `avg`, `max` well above `min` | queueing somewhere: a busy link, a busy host |
| `mdev` | how much it varies (jitter) |
| loss | above 0% on a LAN is a problem worth chasing |

Current `ping` uses kernel timestamps, so its times exclude most of its own scheduling delay. Two related checks:

```
$ ping -c 3 -M do -s 1472 10.0.2.15
[...]
$ curl -o /dev/null -s -w '%{time_connect} %{time_starttransfer}\n' https://api.example.com/health
0.000398 0.006114
```

The first sends full 1500-byte packets with "don't fragment" set: it fails if something on the path has a smaller MTU (use `-s 8972` to check 9000-byte jumbo frames). The second measures over TCP instead of ICMP: connection latency, then time to the first byte of the response (including TLS setup), in seconds.

> **Note:** routers may handle ICMP at a lower priority than real traffic, or rate-limit it, so ping times can be noisier than what applications see. Some networks do the opposite and favor ICMP. Confirm with a TCP-level measurement before drawing conclusions.

## traceroute and mtr

`traceroute` (see [ping & DNS]({{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %})) shows the path and three round trips per hop. For performance:

- Compare the path with what you expect: a route change can add a slow or distant hop.
- Use `traceroute -T -p 443 host` (root) to probe with TCP SYNs when ICMP or UDP is blocked.
- `tracepath host` also reports the path MTU.

`mtr` repeats the probes and keeps statistics per hop, which makes it the better tool for latency and loss:

```
$ mtr -rwc 100 203.0.113.9
Start: 2026-12-21T11:20:02+0200
HOST: app01                 Loss%   Snt   Last   Avg  Best  Wrst StDev
  1.|-- 192.168.1.1          0.0%   100    0.4   0.4   0.3   0.9   0.1
  2.|-- 198.51.100.1         0.0%   100    7.9   8.3   7.6  14.2   0.9
  3.|-- 198.51.100.66       38.0%   100    9.1   9.4   8.8  21.5   1.6
  4.|-- 203.0.113.9          0.0%   100   14.0  14.2  13.8  19.7   0.7
```

`-r` prints a report, `-w` keeps names whole, `-c 100` sends 100 probes. Hop 3 shows 38% loss, but the destination shows none: that router only limits how many ICMP replies it sends. Loss is real when it starts at one hop and **continues to every hop after it**, including the destination.

## pathchar

`pathchar` was a traceroute that also estimated the **bandwidth of each hop**, by sending many packets of different sizes and timing them. The original was never maintained past the 1990s; `pchar` reimplemented it. Both are very slow (tens of minutes for a path) and rarely used today. The idea is still useful: per-hop timing tells you where a path gets narrow.

## iperf3: throughput

`iperf3` measures the maximum TCP or UDP throughput between two hosts. Start a server on one, a client on the other:

```
server$ iperf3 -s
-----------------------------------------------------------
Server listening on 5201 (test #1)
-----------------------------------------------------------
```

```
client$ iperf3 -c 10.0.1.20 -t 10 -P 2
Connecting to host 10.0.1.20, port 5201
[  5] local 10.0.1.10 port 48122 connected to 10.0.1.20 port 5201
[  7] local 10.0.1.10 port 48130 connected to 10.0.1.20 port 5201
[ ID] Interval           Transfer     Bitrate         Retr  Cwnd
[  5]   0.00-1.00   sec   560 MBytes  4.70 Gbits/sec    0   1.52 MBytes
[  7]   0.00-1.00   sec   548 MBytes  4.60 Gbits/sec   12   1.11 MBytes
[SUM]   0.00-1.00   sec  1.08 GBytes  9.30 Gbits/sec   12
[...]
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[SUM]   0.00-10.00  sec  10.8 GBytes  9.29 Gbits/sec   87             sender
[SUM]   0.00-10.00  sec  10.8 GBytes  9.28 Gbits/sec                  receiver
```

Two streams together reach 9.3 Gbit/s, close to a 10 Gbit/s link once you subtract headers. `Retr` counts retransmits and `Cwnd` is each stream's congestion window.

| Option | Effect |
|---|---|
| `-c host` / `-s` | client / server |
| `-t 30` | test for 30 seconds (default 10) |
| `-P 4` | four parallel streams |
| `-R` | reverse: the server sends, the client receives |
| `--bidir` | both directions at once |
| `-u -b 2G` | UDP at 2 Gbit/s; reports loss and jitter |
| `-l 128K`, `-w 4M` | size of each write, and the socket buffer (window) size |
| `-C bbr` | the congestion control algorithm to use |
| `-J` | JSON output, for scripts and graphs |

> **Note:** before version 3.16, `iperf3` ran all streams in one thread, so `-P` couldn't use more than one CPU; for 25 Gbit/s and up, run several client and server pairs on different ports. The older `iperf` (version 2) is a different program with different options and port 5001. In the cloud, many instance types can **burst** above their baseline bandwidth for a while: test for minutes, not seconds, to see the rate you get to keep.

## netperf: round trips

`netperf` measures request/response performance, which is what most services do. Start `netserver` on one host (port 12865), then:

```
$ netperf -H 10.0.1.20 -t TCP_RR -l 30 -- -O MIN_LATENCY,MEAN_LATENCY,P99_LATENCY,MAX_LATENCY,THROUGHPUT
MIGRATED TCP REQUEST/RESPONSE TEST from 0.0.0.0 (0.0.0.0) port 0 AF_INET to 10.0.1.20 () port 0 AF_INET : first burst 0
Minimum      Mean         99th         Maximum      Throughput
Latency      Latency      Percentile   Latency
Microseconds Microseconds Latency      Microseconds
                          Microseconds
41           58.62        112          2210         17011.45
```

One connection did about 17,000 one-byte request/response round trips per second, 59 µs each on average, 112 µs at the 99th percentile.

| Test | Measures |
|---|---|
| `TCP_RR` | round trips on one open connection |
| `TCP_CRR` | connect, request, response, close: includes connection setup |
| `TCP_STREAM` | bulk throughput, like `iperf3` |
| `UDP_RR` | round trips over UDP |

## tc netem: inject delay and loss

To see how an application copes with a worse network, make your own: the **netem** queueing discipline delays, drops, duplicates or reorders packets as they leave an interface.

```
# tc qdisc add dev eth0 root netem delay 40ms 5ms loss 0.5%
# tc -s qdisc show dev eth0
qdisc netem 8001: root refcnt 2 limit 1000 delay 40ms  5ms loss 0.5%
 Sent 18237744 bytes 15022 pkt (dropped 71, overlimits 0 requeues 0)
 backlog 0b 0p requeues 0
# tc qdisc del dev eth0 root
```

| netem option | Effect |
|---|---|
| `delay 40ms 5ms` | add 40 ms, varying by ±5 ms |
| `loss 0.5%` | drop 0.5% of packets at random |
| `rate 100mbit` | limit the bandwidth |
| `duplicate 1%`, `reorder 25%`, `corrupt 0.1%` | duplicate, reorder, corrupt packets |

`tc qdisc change` adjusts the settings in place; `del` restores the default qdisc. To slow down only one destination, put netem on one band of a `prio` qdisc and send only that address there:

```
# tc qdisc add dev eth0 root handle 1: prio
# tc qdisc add dev eth0 parent 1:3 handle 30: netem delay 100ms
# tc filter add dev eth0 parent 1: protocol ip u32 match ip dst 10.0.2.15/32 flowid 1:3
```

> **Note:** netem acts on **outgoing** packets only (incoming needs an `ifb` device). Adding loss or delay on the interface you are logged in through slows your own SSH session, and a typo can cut you off: test on a lab machine or inside a network namespace, and always remove the qdisc when done.

## Other tools

| Tool | Use |
|---|---|
| `pktgen` | a packet generator inside the kernel, for very high packet rates |
| `flent` | runs several benchmarks together (for example throughput plus ping under load) and graphs them |
| `tcpreplay` | replays a `tcpdump` capture with its original timing, to reproduce a problem caused by a specific packet sequence |

> **Key idea:** `ping` and `mtr` measure the path, `iperf3` its throughput, `netperf` its round trips, and `tc netem` lets you make the network worse on purpose. Compare minimum with average and maximum, and test long enough to get past cloud burst limits.

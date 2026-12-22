---
title: "Tracing & capture"
order: 10
level: network
summary: "BPF tools for TCP sessions, throughput and retransmits, bpftrace one-liners for the network stack, and packet capture with tcpdump and Wireshark."
topics: ["tcplife", "tcpretrans", "bpftrace", "tcpdump"]
takeaways:
  - "Trace rare events (`tcplife`, `tcpretrans`) all day; capture packets last, since connections send millions of packets."
  - "`tcplife` prints one line per closed session; many short sessions to one database point to a missing connection pool."
  - "`tcpretrans` states tell the cause: `ESTABLISHED` suggests path loss, `SYN_SENT` an overloaded or filtered server."
  - "Prefer tracepoints to kprobes, and never attach to every `k:tcp_*` function on a hot path."
  - "`tcpdump -w` with `-s 128`, `-c` and a tight filter keeps captures short; they hold payload, so treat them as sensitive."
---

## Events or packets

Counters say *how many*. To learn *which* connection, process or code path, you trace events or capture packets. They cost very different amounts:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="With packet capture, every packet that matches the filter is copied from the kernel to the capture tool and written to a file. With BPF tracing, only rare events such as a state change or a retransmit run a small program, which keeps a summary in a kernel map and passes only that to the tool.">
    <defs><marker id="ntrace-cost-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H197" marker-end="url(#ntrace-cost-head)" />
    <path class="edge" d="M352 30H397" marker-end="url(#ntrace-cost-head)" />
    <path class="edge" d="M552 30H587" marker-end="url(#ntrace-cost-head)" />
    <path class="edge" d="M152 110H197" marker-end="url(#ntrace-cost-head)" />
    <path class="edge" d="M352 110H587" marker-end="url(#ntrace-cost-head)" />
    <text class="edge-label" x="470" y="100">summary only</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">each packet</text></g>
    <g class="node node--call"><rect x="199" y="10" width="152" height="40" rx="8" /><text x="275" y="30">filter, copy</text></g>
    <g class="node node--proc"><rect x="399" y="10" width="152" height="40" rx="8" /><text x="475" y="30">tcpdump</text></g>
    <g class="node node--muted"><rect x="589" y="10" width="130" height="40" rx="8" /><text x="654" y="30">.pcap</text></g>
    <g class="node node--call"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">rare event</text></g>
    <g class="node node--ok"><rect x="199" y="90" width="152" height="40" rx="8" /><text x="275" y="110">BPF map</text></g>
    <g class="node node--proc"><rect x="589" y="90" width="130" height="40" rx="8" /><text x="654" y="110">tcplife</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel: capture (top) copies every packet, tracing (bottom) only what it needs</figcaption>
</figure>

A connection changes state a handful of times, but may send millions of packets. Tools that hook the rare events can run all day in production; capture is for short, targeted looks.

The BPF tools below come from **bcc** (and most also from the **bpftrace** tool collection):

| Distribution | Package | Tool names |
|---|---|---|
| Debian, Ubuntu | `bpfcc-tools` | `tcplife-bpfcc`, `tcptop-bpfcc`, `tcpretrans-bpfcc`, ... |
| Fedora, RHEL | `bcc-tools` | `/usr/share/bcc/tools/tcplife`, ... |

This module uses the short names. All of them need root.

## tcplife: one line per session

`tcplife` prints a line each time a TCP session closes: who owned it, the endpoints, the data moved and how long it lived:

```
# tcplife
PID    COMM       LADDR         LPORT RADDR          RPORT TX_KB RX_KB MS
2231   api        10.0.1.10     44302 10.0.2.15      5432      3    41 12.48
2231   api        10.0.1.10     44310 10.0.2.15      5432      2    38 11.92
1874   nginx      10.0.1.10     443   198.51.100.23  51644    86     2 4120.37
2231   api        10.0.1.10     52210 10.0.3.7       6379      0     0 0.61
2231   api        10.0.1.10     52214 10.0.3.7       6379      0     0 0.58
[...]
```

`api` opens a new database connection (port 5432) for every request, each living about 12 ms: a connection pool would save a handshake each time. `MS` is the lifespan in milliseconds.

| Option | Effect |
|---|---|
| `-t` | add a time column |
| `-w` | wider columns, for IPv6 addresses |
| `-p PID` | one process only |
| `-L 443,8080` | only sessions on these local ports |
| `-D 5432` | only sessions to these remote ports |

It traces the socket state-change tracepoint (`sock:inet_sock_set_state`), not packets, so its overhead stays low even on busy servers.

## tcptop: who moves the data

`tcptop` is `top` for TCP sessions: it refreshes every second (or the interval you give) with the busiest connections:

```
# tcptop -C 5
10:58:20 loadavg: 3.12 2.87 2.40 4/612 33120

PID    COMM         LADDR                 RADDR                  RX_KB  TX_KB
1874   nginx        10.0.1.10:443         198.51.100.23:51644       18  41230
1874   nginx        10.0.1.10:443         203.0.113.77:40112        11  20871
2231   api          10.0.1.10:44218       10.0.2.15:5432          8120    312
```

`-C` keeps the screen from clearing, `-p PID` limits it to one process. It hooks the TCP send and receive functions, which run very often: on a host moving many gigabits per second, its overhead can be measurable.

## tcpretrans: which connections lose packets

`tcpretrans` prints each TCP retransmit with its endpoints and the connection's state:

```
# tcpretrans
Tracing retransmits ... Hit Ctrl-C to end
TIME     PID     IP LADDR:LPORT          T> RADDR:RPORT          STATE
11:02:41 0       4  10.0.1.10:443        R> 198.51.100.23:51644  ESTABLISHED
11:02:41 0       4  10.0.1.10:443        R> 198.51.100.23:51644  ESTABLISHED
11:02:43 2231    4  10.0.1.10:44530      R> 10.0.2.15:5432       SYN_SENT
```

| State | Usually means |
|---|---|
| `ESTABLISHED` | loss on the path; many of them point to a network problem |
| `SYN_SENT` | the other side doesn't answer SYNs: overloaded (full backlog) or filtered |

`-c` counts retransmits per connection instead of listing each one; `-l` adds tail loss probes. Retransmits are rare, so the overhead is negligible; finding them with a packet capture means saving everything first. The `PID` column shows whatever ran on the CPU at the time, often a timer (0); trust the addresses, not the PID.

## bpftrace: your own questions

When the tools above raise a question they can't answer, write a one-liner (bpftrace basics are in the BPF section):

```
# Who calls connect(), and how often?
bpftrace -e 't:syscalls:sys_enter_connect { @[pid, comm] = count(); }'

# Which code paths call connect()? (user stacks)
bpftrace -e 't:syscalls:sys_enter_connect { @[ustack, comm] = count(); }'

# Who calls accept()?
bpftrace -e 't:syscalls:sys_enter_accept* { @[pid, comm] = count(); }'

# TCP send sizes, as a histogram
bpftrace -e 'k:tcp_sendmsg { @send_bytes = hist(arg2); }'

# TCP receive sizes, as a histogram
bpftrace -e 'kr:tcp_recvmsg /retval >= 0/ { @recv_bytes = hist(retval); }'

# Retransmits by remote IPv4 address
bpftrace -e 't:tcp:tcp_retransmit_skb { @[ntop(args.daddr)] = count(); }'

# New connections: source and destination address
bpftrace -e 't:sock:inet_sock_set_state /args.newstate == 1/ { @[ntop(args.saddr), ntop(args.daddr)] = count(); }'

# Packets dropped by the kernel, by kernel stack
bpftrace -e 't:skb:kfree_skb { @[kstack(6)] = count(); }'

# Transmits per network device
bpftrace -e 't:net:net_dev_xmit { @[str(args.name)] = count(); }'
```

Older bpftrace versions write tracepoint fields as `args->daddr` instead of `args.daddr`. In the state-change filter, `1` is `TCP_ESTABLISHED`. Press `Ctrl-C` to stop and print the maps:

```
# bpftrace -e 't:syscalls:sys_enter_connect { @[comm] = count(); }'
Attaching 1 probe...
^C

@[curl]: 3
@[api]: 1288
```

1,288 connects from `api` in a few seconds: the missing connection pool again. Add `ustack` to see which code makes them. Probes on system calls run in the calling process, so `pid` and `comm` are reliable there; deeper in the stack (packets, retransmits) the current process is often unrelated.

Pick the event source by layer, and prefer tracepoints: they are a stable interface, kprobes change with kernel versions.

| Layer | Event source |
|---|---|
| application protocols | uprobes, USDT |
| sockets | `syscalls` tracepoints, `sock` tracepoints |
| TCP | `tcp` tracepoints, kprobes |
| UDP, IP, ICMP | kprobes |
| packets | `skb` tracepoints |
| qdiscs, driver queues | `qdisc` and `net` tracepoints |
| XDP | `xdp` tracepoints |
| drivers | kprobes, some driver tracepoints |

> **Note:** `k:tcp_*` (every TCP function) or a driver's whole function set attaches hundreds of probes on hot paths and can slow networking noticeably. Count a wide set briefly to find targets, then trace narrowly. The bpftrace tool `tcpsynbl.bt` is a ready example of a narrow one: it histograms SYN backlog length and prints a line for each SYN dropped because the backlog was full.

## tcpdump: capture to a file

The basics (filters, reading output) are in [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %}). For performance work, write to a file and analyze later: packet rates are too high to read live. Capture only what you need, for a bounded time:

```
# tcpdump -ni eth0 -s 128 -c 20000 -w /tmp/pg.pcap 'tcp port 5432'
tcpdump: listening on eth0, link-type EN10MB (Ethernet), snapshot length 128 bytes
20000 packets captured
20113 packets received by filter
0 packets dropped by kernel
# tcpdump -nr /tmp/pg.pcap -ttt | head -3
reading from file /tmp/pg.pcap, link-type EN10MB (Ethernet), snapshot length 128
 00:00:00.000000 IP 10.0.1.10.44530 > 10.0.2.15.5432: Flags [S], seq 1866310224, win 64240, options [mss 1460,sackOK,TS val 3012931 ecr 0,nop,wscale 7], length 0
 00:00:00.000412 IP 10.0.2.15.5432 > 10.0.1.10.44530: Flags [S.], seq 990127311, ack 1866310225, win 65160, options [mss 1460,sackOK,TS val 811202 ecr 3012931,nop,wscale 7], length 0
 00:00:00.000031 IP 10.0.1.10.44530 > 10.0.2.15.5432: Flags [.], ack 1, win 502, options [nop,nop,TS val 3012931 ecr 811202], length 0
```

The SYN-ACK came back 412 µs after the SYN: the connection latency to the database.

| Option | Effect |
|---|---|
| `-i eth0`, `-i any` | one interface, or all of them |
| `-n` | no name lookups |
| `-w file`, `-r file` | write raw packets to a file, read them back |
| `-c 20000` | stop after that many packets |
| `-s 128` | keep only the first 128 bytes of each packet: headers, little payload |
| `-C 100 -W 10` | rotate through 10 files of about 100 MB each |
| `-ttt`, `-ttttt` | time since the previous packet, or since the first |
| `-v`, `-e`, `-X` | more header detail, link-layer headers, hex and ASCII dump |

`packets dropped by kernel` counts packets the tool couldn't keep up with: your capture has gaps. A tighter filter or a smaller `-s` helps.

> **Note:** capture costs CPU on every matching packet and fills disks fast; on a busy server it can hurt the very latency you are measuring, so keep it short and filtered. Captures also hold **payload**: passwords, session cookies, API tokens and personal data in any unencrypted traffic. Capture only where you are allowed to, keep `-s` small, store files where only you can read them, and delete them when done.

You will often see "packets" far larger than the MTU (`length 28960`). Those are offloads at work: the capture point sits above the NIC, so on transmit it sees data before the NIC cuts it into segments (TSO), and on receive after the kernel merged segments (GRO). It is not a bug.

## Wireshark

**Wireshark** opens `.pcap` files in a GUI: it decodes hundreds of protocols, follows one connection at a time and graphs TCP sequence numbers and throughput. Capture on the server with `tcpdump`, then copy the file to your workstation. Its command-line version, `tshark`, does the same analysis on the server:

| Command | Shows |
|---|---|
| `tshark -r pg.pcap -Y tcp.analysis.retransmission` | only retransmitted segments |
| `tshark -r pg.pcap -q -z conv,tcp` | one line per TCP conversation, with bytes and duration |
| `tshark -r pg.pcap -q -z io,stat,1` | packets and bytes per second |

## Other tools

| Tool | What it answers |
|---|---|
| `tcpconnect`, `tcpaccept` | each new outbound or inbound connection, with its process |
| `tcpconnlat` | connection latency per outbound connect |
| `tcpstates` | every TCP state change, with time spent in the previous state |
| `tcprtt` | a histogram of TCP round-trip times |
| `tcpdrop` | packets TCP dropped, with the kernel stack that dropped them |
| `gethostlatency` | DNS lookup latency from the resolver library calls |
| `offcputime` | where threads block, including waits on network I/O |
| `strace -e trace=network` | the socket system calls and options a process uses (high overhead) |
| `lsof -i` | sockets per process (see [Open files]({{ site.baseurl }}{% link _modules/08-02-open-files.md %})) |
| `iftop`, `nethogs` | live throughput per remote host, or per process |
| `perf stat -e 'net:*' -a sleep 10` | count network tracepoints for 10 seconds, without BPF |
| `dropwatch`, `pwru` | where in the kernel packets are dropped; `pwru` follows one packet through kernel functions |

`/proc/net/` holds many more statistics files. Monitoring agents (SNMP or their own) collect the counters from the previous module over time.

> **Key idea:** trace rare events (`tcplife`, `tcpretrans`) all the time, use `bpftrace` for your own questions, and capture packets last: briefly, filtered, with a small snapshot length, and treated as sensitive data.

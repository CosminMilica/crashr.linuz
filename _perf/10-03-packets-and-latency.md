---
title: "Packets & latency"
order: 3
level: network
summary: "Routing between networks, what headers cost, MTU and jumbo frames, and the six kinds of network latency, from DNS to connection life span."
topics: ["MTU", "jumbo frames", "RTT", "TTFB"]
takeaways:
  - "Headers cost bytes, so a bigger MTU (1500 normal, about 9000 jumbo) means fewer packets, but only if the whole path agrees."
  - "If large transfers hang while ping works, suspect a PMTU black hole; test with `ping -M do -s 8972 host`."
  - "\"Network latency\" is six measures: name resolution, ping, connection, first byte, round-trip time and connection life span."
  - "A dropped SYN is resent after 1 second, so one lost packet turns 1 ms into 1 s."
  - "`curl -w` with `time_namelookup`, `time_connect` and `time_starttransfer` splits a slow request into its parts."
---

## Networks and routing

A **network** is a group of hosts that share an address range. The internet is many small networks, not one big one: broadcasts stay inside a small network, and ordinary traffic only crosses the networks between sender and receiver. **Routers** move packets between networks, using the addresses in the IP header.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 232" role="img" aria-label="Host A reaches host B through a switch on its local network. It reaches host C through router 1, and host D through routers 1, 2 and 3. Host E hangs off router 2, so traffic between C and E shares routers with A.">
    <path class="edge" d="M100 115H124M174 95V50M224 115H248M298 135V190M348 115H372M422 95V50M472 115H496M596 115H620" />
    <g class="node node--proc"><rect x="1" y="95" width="99" height="40" rx="8" /><text x="50" y="115">host A</text></g>
    <g class="node node--muted"><rect x="124" y="95" width="100" height="40" rx="8" /><text x="174" y="115">switch</text></g>
    <g class="node node--muted"><rect x="124" y="10" width="100" height="40" rx="8" /><text x="174" y="30">host B</text></g>
    <g class="node node--call"><rect x="248" y="95" width="100" height="40" rx="8" /><text x="298" y="115">router 1</text></g>
    <g class="node node--muted"><rect x="248" y="190" width="100" height="40" rx="8" /><text x="298" y="210">host C</text></g>
    <g class="node node--call"><rect x="372" y="95" width="100" height="40" rx="8" /><text x="422" y="115">router 2</text></g>
    <g class="node node--muted"><rect x="372" y="10" width="100" height="40" rx="8" /><text x="422" y="30">host E</text></g>
    <g class="node node--call"><rect x="496" y="95" width="100" height="40" rx="8" /><text x="546" y="115">router 3</text></g>
    <g class="node node--muted"><rect x="620" y="95" width="99" height="40" rx="8" /><text x="669" y="115">host D</text></g>
  </svg>
  <figcaption>Routers are shared: traffic between C and E competes with A's traffic to D</figcaption>
</figure>

From host A's point of view, A is the **localhost** and every other host is **remote**. A connection between two hosts is **unicast**. **Multicast** sends to many receivers at once, but routers must be set up for it, and public clouds often don't allow it. Firewalls along the way block unwanted traffic. Reading routing tables is covered in [The routing table]({{ site.baseurl }}{% link _modules/09-05-routes.md %}).

## Protocols perform differently

Each protocol has its own performance, from its design, its extensions, and how software and hardware handle it. IPv4 and IPv6 even take different kernel code paths. Some protocols exist for specific workloads:

| Protocol | Built for |
|---|---|
| **SCTP** | message streams with several paths, used in telecom |
| **MPTCP** | one TCP connection over several paths at once (Wi-Fi and mobile together, for example) |
| **QUIC** | fast, encrypted connections for HTTP/3, on top of UDP |

Most protocols also have kernel tunables: buffer sizes, algorithms, timers. They come later in this section.

## Encapsulation

Each layer wraps the data from the layer above with its own header (and sometimes a footer). The payload doesn't change, but every header costs bytes on the wire. A TCP/IPv4 packet on Ethernet:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>Ethernet</code><small>14 B</small></span>
    <span class="part part--2"><code>IP</code><small>20 B</small></span>
    <span class="part part--3"><code>TCP</code><small>20 B</small></span>
    <span class="part part--1"><code>payload</code><small>up to 1460 B</small></span>
    <span class="part part--4"><code>FCS</code><small>4 B</small></span>
  </div>
  <figcaption>Ethernet adds a header and a footer (FCS, a checksum); IP and TCP add headers. 54 bytes before options; IPv6 adds 20 more, TCP timestamps 12</figcaption>
</figure>

## Packet size and MTU

Bigger packets mean fewer headers and less per-packet work, so better throughput. The limit is the interface's **MTU** (maximum transmission unit): the largest IP packet it will send, usually **1500** bytes on Ethernet. The TCP payload that fits is the **MSS** (maximum segment size): 1500 − 20 − 20 = 1460 bytes, or 1448 with TCP timestamps.

```
$ ip link show eth0
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP mode DEFAULT group default qlen 1000
```

**Jumbo frames** raise the MTU to about 9000 bytes: six times fewer packets for the same data. They are common inside data centers and cloud networks (many clouds use 9001 inside a region and 1500 towards the internet), but rare across the internet, for two reasons:

1. Old hardware that can't take jumbo frames must **fragment** packets (costly to reassemble) or reply with an ICMP "fragmentation needed" message so the sender shrinks them.
2. Firewalls that block **all** ICMP throw that message away. Big packets then vanish without a trace: the connection opens, small requests work, large transfers hang. This is a **PMTU black hole**.

> **Note:** if large transfers hang but pings work, suspect an MTU mismatch. `ping -M do -s 8972 host` sends a 9000-byte packet that may not be fragmented; if it fails while `-s 1472` works, the path doesn't carry jumbo frames. Setting `net.ipv4.tcp_mtu_probing=1` lets TCP discover a working size by itself when ICMP is blocked.

Offloads narrow the gap between 1500 and 9000: the kernel hands the NIC one big buffer and the NIC cuts it into MTU-sized frames (see [The Linux stack]({{ site.baseurl }}{% link _perf/10-07-linux-network-stack.md %})).

## Six kinds of latency

"Network latency" can mean several different things. Measured from a client making an HTTPS request:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 156" role="img" aria-label="A request timeline. First the DNS lookup, which is name resolution latency. Then the TCP connect, which is connection latency and takes one round trip. Then the TLS handshake. Then the wait for the first byte, which is first-byte latency and includes server think time. Then the data transfer. The connection life span starts at the connect and lasts until the connection closes.">
    <text class="edge-label" x="415" y="14">connection life span (until close)</text>
    <path class="edge" d="M104 32V24H730V32" />
    <g class="node node--muted"><rect x="10" y="40" width="88" height="40" rx="8" /><text x="54" y="60">DNS</text></g>
    <g class="node node--call"><rect x="104" y="40" width="142" height="40" rx="8" /><text x="175" y="60">TCP connect</text></g>
    <g class="node node--call"><rect x="252" y="40" width="88" height="40" rx="8" /><text x="296" y="60">TLS</text></g>
    <g class="node node--proc"><rect x="346" y="40" width="208" height="40" rx="8" /><text x="450" y="60">wait for 1st byte</text></g>
    <g class="node node--ok"><rect x="560" y="40" width="170" height="40" rx="8" /><text x="645" y="60">transfer</text></g>
    <path class="edge" d="M14 88V96H94V88M108 88V96H242V88M256 88V96H336V88M350 88V96H550V88M564 88V96H726V88" />
    <text class="edge-label" x="54" y="114">name</text>
    <text class="edge-label" x="54" y="132">lookup</text>
    <text class="edge-label" x="175" y="114">connection</text>
    <text class="edge-label" x="175" y="132">1 RTT</text>
    <text class="edge-label" x="296" y="114">handshake</text>
    <text class="edge-label" x="296" y="132">1 RTT</text>
    <text class="edge-label" x="450" y="114">first-byte (TTFB)</text>
    <text class="edge-label" x="450" y="132">1 RTT + server time</text>
    <text class="edge-label" x="645" y="114">data transfer</text>
    <text class="edge-label" x="645" y="132">bandwidth, window</text>
  </svg>
  <figcaption>Each block is a different latency with a different cause</figcaption>
</figure>

| Latency | From → to | Watch out for |
|---|---|---|
| **name resolution** | asking for a hostname → getting its IP address | a DNS timeout can add seconds. Local caches (systemd-resolved, nscd) help; see [Name lookups]({{ site.baseurl }}{% link _modules/09-15-name-lookups.md %}) |
| **ping** | ICMP echo request → echo reply | simple and always there, but routers may treat ICMP with a different priority than your traffic |
| **connection** | sending SYN → receiving SYN-ACK (the TCP handshake) | a dropped SYN is resent after **1 second**, then 2, 4... so one lost packet turns 1 ms into 1 s |
| **first-byte** (TTFB) | connection established → first byte of the response | includes the server's work: accept, scheduling, the request itself. So it measures the server as much as the network |
| **round-trip time** (RTT) | a request → its reply, counting only time on the network | ICMP is used because the far end does almost no work |
| **connection life span** | connection opened → connection closed | **keep-alive** and connection pools reuse connections, so you pay the TCP and TLS setup only once |

`curl` measures most of these in one go. Its times are cumulative from the start:

```
$ curl -so /dev/null -w 'dns %{time_namelookup} connect %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' https://api.example.com/health
dns 0.004181 connect 0.023507 tls 0.049822 ttfb 0.133905 total 0.134370
```

Here the handshake took about 19 ms (one RTT), TLS 26 ms more, and the server needed about 65 ms beyond one round trip to answer.

### How far is far?

Typical round-trip times, and the same times scaled so that localhost takes one second:

| From → to | Typical RTT | Scaled |
|---|---|---|
| localhost → localhost | 0.04 ms | 1 s |
| same rack, 25 GbE | 0.1 ms | 2.5 s |
| same subnet, 1 GbE | 0.4 ms | 10 s |
| over Wi-Fi | 3 ms | 75 s |
| Frankfurt → London | 15 ms | 6 min |
| New York → London | 70 ms | 29 min |
| London → Sydney | 250 ms | 1 h 44 min |

Distance dominates: light in fiber covers about 200 km per millisecond, so no tuning makes London to Sydney fast. Ping basics are in [ping & DNS]({{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %}).

> **Key idea:** headers cost bytes, so bigger packets (higher MTU) move data more cheaply if the whole path agrees on the size. "Latency" is really six measures; split a slow request into DNS, connect, TLS, first byte and transfer before blaming the network.

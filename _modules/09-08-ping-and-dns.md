---
title: "ping & DNS"
order: 8
level: networking
summary: "Test reachability with ping, find the path with traceroute, and look up names with host and dig."
topics: ["ping", "traceroute", "host", "dig"]
takeaways:
  - "`ping` sends ICMP echo requests; a gap in `icmp_seq` is a lost packet, and no reply does not prove the host is down."
  - "`traceroute` raises the TTL one step at a time so each router on the path reveals itself; `* * *` is often not an error."
  - "`host` and `dig +short name TYPE` ask DNS for addresses, while `host address` is an unreliable reverse lookup."
  - "`host` and `dig` skip `/etc/hosts`; `getent hosts name` shows what your programs actually get."
---

## Two helper protocols

| Protocol | What it does | Tools |
|---|---|---|
| **ICMP** (Internet Control Message Protocol) | carries control and error messages, such as "host unreachable". It rides inside IP packets but carries no application data | `ping`, `traceroute` |
| **DNS** (Domain Name System) | an application protocol that turns names into IP addresses | `host`, `dig` |

## ping

`ping` sends ICMP **echo request** packets. A host that receives one, and is willing to answer, sends back an **echo reply**:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 100" role="img" aria-label="Your host sends an ICMP echo request to 192.168.1.1, which answers with an echo reply.">
    <defs><marker id="ping-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 40H478" marker-end="url(#ping-head)" />
    <path class="edge" d="M478 62H162" marker-end="url(#ping-head)" />
    <text class="edge-label" x="320" y="30">echo request</text>
    <text class="edge-label" x="320" y="82">echo reply</text>
    <g class="node node--proc"><rect x="10" y="30" width="150" height="40" rx="8" /><text x="85" y="50">your host</text></g>
    <g class="node node--ok"><rect x="480" y="30" width="150" height="40" rx="8" /><text x="555" y="50">192.168.1.1</text></g>
  </svg>
  <figcaption>The time between request and reply is the round-trip time</figcaption>
</figure>

```
$ ping 192.168.1.1
PING 192.168.1.1 (192.168.1.1) 56(84) bytes of data.
64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=2.14 ms
64 bytes from 192.168.1.1: icmp_seq=2 ttl=64 time=1.87 ms
64 bytes from 192.168.1.1: icmp_seq=4 ttl=64 time=1.92 ms
^C
--- 192.168.1.1 ping statistics ---
4 packets transmitted, 3 received, 25% packet loss, time 3005ms
rtt min/avg/max/mdev = 1.870/1.976/2.140/0.116 ms
```

| Part | Meaning |
|---|---|
| `56(84) bytes` | 56 bytes of data per packet, 84 with the IP and ICMP headers |
| `64 bytes from` | the reply: the data plus the 8-byte ICMP header |
| `icmp_seq` | sequence number. A gap (3 is missing) means a lost packet |
| `time` | round-trip time, from sending the request to getting the reply |

- `ping` sends one packet per second until you press `Ctrl-C`; `-c 4` stops after four. Replies should never come out of order.
- On a wired LAN expect no loss and times around a millisecond. Wi-Fi is slower and less steady. More than a second (1000 ms) is extremely slow.
- If no route leads to the target, the last router that saw the packet answers with "Destination Host Unreachable".
- `-4` and `-6` force IPv4 or IPv6.

> **Note:** many hosts ignore echo requests for security reasons. No reply doesn't mean the host is down: its website may still work.

## traceroute

Every IP packet has a **TTL** (time to live). Each router on the way lowers it by one; at zero, the router drops the packet and sends back an ICMP "time exceeded" message. `traceroute` sends probes with TTL 1, then 2, then 3, and so on, so each router on the path reveals itself:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Your host sends probes toward the target through router 1 and router 2. The probe with TTL 1 expires at router 1, which sends back time exceeded. The probe with TTL 2 expires at router 2, which does the same. The probe with TTL 3 reaches the target.">
    <defs><marker id="trace-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M142 40H208" marker-end="url(#trace-head)" />
    <path class="edge" d="M342 40H408" marker-end="url(#trace-head)" />
    <path class="edge" d="M542 40H608" marker-end="url(#trace-head)" />
    <path class="edge" d="M265 62V95H95V62" marker-end="url(#trace-head)" />
    <path class="edge" d="M465 62V130H55V62" marker-end="url(#trace-head)" />
    <text class="edge-label" x="180" y="88">TTL 1 expires</text>
    <text class="edge-label" x="320" y="123">TTL 2 expires</text>
    <text class="edge-label" x="680" y="84">TTL 3 arrives</text>
    <g class="node node--proc"><rect x="10" y="20" width="130" height="40" rx="8" /><text x="75" y="40">your host</text></g>
    <g class="node node--call"><rect x="210" y="20" width="130" height="40" rx="8" /><text x="275" y="40">router 1</text></g>
    <g class="node node--call"><rect x="410" y="20" width="130" height="40" rx="8" /><text x="475" y="40">router 2</text></g>
    <g class="node node--ok"><rect x="610" y="20" width="140" height="40" rx="8" /><text x="680" y="40">target</text></g>
  </svg>
  <figcaption>Each probe goes one hop further; the router where it expires answers with "time exceeded"</figcaption>
</figure>

```
$ traceroute -n 203.0.113.9
traceroute to 203.0.113.9 (203.0.113.9), 30 hops max, 60 byte packets
 1  192.168.1.1  1.204 ms  1.118 ms  1.093 ms
 2  198.51.100.1  8.512 ms  8.477 ms  8.390 ms
 3  * * *
 4  203.0.113.9  14.031 ms  13.988 ms  14.102 ms
```

Each line is one hop with three probe times. `* * *` means that router didn't answer, which is common and not an error by itself. `traceroute` is often not installed by default; `tracepath` (works without root) and `mtr` (a live, repeating view) do the same job.

## DNS lookups

Names like `www.example.com` are easier to remember than addresses, and addresses change. Programs normally look names up for you, but you can do it by hand:

```
$ host www.example.com
www.example.com has address 192.0.2.80
www.example.com has IPv6 address 2001:db8:10::80
```

A name can have several addresses, and `host` may also list extra records such as mail servers. `dig` gives more detail, or just the answer:

```
$ dig +short www.example.com
192.0.2.80
$ dig +short www.example.com AAAA
2001:db8:10::80
```

| Command | What it does |
|---|---|
| `host name` | addresses for a name |
| `host address` | **reverse lookup**: the name for an address |
| `dig name` | full DNS answer, with record types and timings |
| `dig +short name TYPE` | just the answer, for a record type (`A`, `AAAA`, `MX`...) |
| `getent hosts name` | the answer your programs get, through the system's normal lookup |

- Reverse lookups are unreliable: one address can serve many names, and administrators often don't set them up.
- `host -4` and `host -6` choose how the query is **sent**, not which addresses come back, so you may still get both kinds.

> **Note:** `host` and `dig` talk to DNS servers directly and skip local sources such as `/etc/hosts`. If they disagree with what a program sees, check with `getent hosts`. DNS client configuration is covered later in this section.

> **Key idea:** `ping` asks "are you there, and how fast?", `traceroute` asks "which routers are on the way?", and `host` or `dig` ask "which address has this name?".

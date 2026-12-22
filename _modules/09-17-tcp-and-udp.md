---
title: "TCP & UDP"
order: 17
level: networking
summary: "The transport layer: ports, connections, ss, /etc/services, and how TCP and UDP differ."
topics: ["ports", "ss", "/etc/services", "TCP vs UDP"]
takeaways:
  - "A port number picks the program on a host; a TCP connection is identified by the addresses and ports on both ends."
  - "Clients use random ephemeral ports (32768 to 60999 by default) while servers listen on well-known ones like 22 and 443."
  - "`ss -tln` shows what is listening; `0.0.0.0:80` is open to anyone, `127.0.0.53%lo:53` only to loopback."
  - "Only root or `CAP_NET_BIND_SERVICE` may listen on ports 1 to 1023."
  - "TCP is a reliable ordered stream (a phone call); UDP is single unguaranteed messages (a postcard) used by DNS, NTP and QUIC."
---

## Ports

IP gets packets to the right **host**. The transport layer gets them to the right **program** on that host, and gives programs something nicer than raw packets. The two main transport protocols are **TCP** and **UDP**.

Both use **ports**: numbers from 1 to 65535 that go with an IP address. If the address is a building, the port is a mailbox in it. A TCP **connection** joins one port on your machine to one port on another, and the four numbers together identify it:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>192.0.2.10</code><small>local address</small></span>
    <span class="part part--2"><code>:47626</code><small>ephemeral port</small></span>
    <span class="part part--plain"><code> ⇄ </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>198.51.100.7</code><small>remote address</small></span>
    <span class="part part--4"><code>:443</code><small>well-known port</small></span>
  </div>
  <figcaption>A browser on your machine talking to a web server's HTTPS port</figcaption>
</figure>

The **client** picks any free port on its side, an **ephemeral** port. The **server** listens on a fixed, **well-known** port such as 22 (SSH) or 443 (HTTPS). So a small number on the remote side means you started the connection; a well-known number on your side means someone connected to a server on your machine.

## Seeing connections with ss

```
$ ss -tn
State  Recv-Q Send-Q   Local Address:Port      Peer Address:Port
ESTAB  0      0           192.0.2.10:47626     198.51.100.7:443
ESTAB  0      0           192.0.2.10:57132     203.0.113.25:22
```

Add `-l` to see the ports that programs **listen** on, waiting for connections:

```
$ ss -tln
State   Recv-Q Send-Q   Local Address:Port    Peer Address:Port
LISTEN  0      511            0.0.0.0:80           0.0.0.0:*
LISTEN  0      4096     127.0.0.53%lo:53           0.0.0.0:*
LISTEN  0      128               [::]:22              [::]:*
```

`0.0.0.0:80` means port 80 on every IPv4 interface, open to anyone who can reach the machine. `127.0.0.53%lo:53` accepts connections only on loopback: that is systemd-resolved (see [Localhost]({{ site.baseurl }}{% link _modules/09-16-localhost.md %})).

| Option | Meaning |
|---|---|
| `-t` / `-u` | TCP / UDP |
| `-l` | listening sockets only |
| `-n` | numbers, not names (faster, clearer) |
| `-p` | show the process; run as root to see everyone's |
| `-4` / `-6` | IPv4 / IPv6 only |

The older `netstat` takes the same letters (`netstat -ntl`), but it is deprecated and often not installed.

## Port numbers

`/etc/services` maps well-known ports to names. `ss` uses it when you leave out `-n`:

```
ssh             22/tcp
smtp            25/tcp
domain          53/udp
https           443/tcp
```

The official list is kept by IANA. Two ranges matter on Linux:

| Range | Rule |
|---|---|
| 1 to 1023 | **privileged** ports: only root (or a program with the `CAP_NET_BIND_SERVICE` capability) may listen on them |
| 32768 to 60999 | the default range for ephemeral ports (`/proc/sys/net/ipv4/ip_local_port_range`) |

## TCP

To a program, TCP looks like a file: open a connection, read, write, close. Behind that, the kernel does the hard work:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="The sender's kernel splits a stream into numbered segments 1 to 4. They may arrive out of order, for example 2, 1, 4, 3, and lost ones are sent again. The receiver's kernel puts them back in order and the program reads one ordered stream.">
    <defs><marker id="tcp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="700" height="56" rx="10" />
    <rect class="band" x="0" y="72" width="700" height="56" rx="10" />
    <rect class="band" x="0" y="144" width="700" height="56" rx="10" />
    <text class="band-label" x="16" y="28">Sent</text>
    <text class="band-label" x="16" y="100">Arrive</text>
    <text class="band-label" x="16" y="172">Program reads</text>
    <path class="edge" d="M345 46V80" marker-end="url(#tcp-head)" />
    <path class="edge" d="M345 118V152" marker-end="url(#tcp-head)" />
    <g class="node node--proc"><rect x="220" y="11" width="50" height="34" rx="8" /><text x="245" y="28">1</text></g>
    <g class="node node--proc"><rect x="280" y="11" width="50" height="34" rx="8" /><text x="305" y="28">2</text></g>
    <g class="node node--proc"><rect x="360" y="11" width="50" height="34" rx="8" /><text x="385" y="28">3</text></g>
    <g class="node node--proc"><rect x="420" y="11" width="50" height="34" rx="8" /><text x="445" y="28">4</text></g>
    <g class="node node--muted"><rect x="220" y="83" width="50" height="34" rx="8" /><text x="245" y="100">2</text></g>
    <g class="node node--muted"><rect x="280" y="83" width="50" height="34" rx="8" /><text x="305" y="100">1</text></g>
    <g class="node node--muted"><rect x="360" y="83" width="50" height="34" rx="8" /><text x="385" y="100">4</text></g>
    <g class="node node--call"><rect x="420" y="83" width="50" height="34" rx="8" /><text x="445" y="100">3</text></g>
    <g class="node node--ok"><rect x="220" y="155" width="250" height="34" rx="8" /><text x="345" y="172">1 2 3 4</text></g>
    <text class="edge-label" x="590" y="33">numbered</text>
    <text class="edge-label" x="590" y="105">any order, resent</text>
    <text class="edge-label" x="590" y="177">in order, no gaps</text>
  </svg>
  <figcaption>The kernel turns a stream into packets and back again</figcaption>
</figure>

- **Splitting:** the outgoing stream is cut into numbered segments.
- **Reordering:** segments may arrive in any order; the receiver sorts them.
- **Reliability:** damaged or lost segments are detected and sent again.

All of this lives in the kernel. Tools that work at this layer, like the firewall in [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}), change kernel data structures.

## UDP

UDP is much simpler: it sends **single messages** to a port, with no connection, no ordering and no resending. It detects a damaged packet but does nothing about it. TCP is a phone call; UDP is a postcard.

| | TCP | UDP |
|---|---|---|
| connection | yes, set up first | none |
| data | a stream of bytes | separate messages |
| order and delivery | guaranteed | not guaranteed |
| speed | extra round trips and overhead | fast, minimal |
| used by | web (HTTP/1, HTTP/2), SSH, mail | DNS, NTP time sync, video calls, QUIC (HTTP/3) |

Programs pick UDP when speed matters more than every packet: an NTP client just asks again if the answer is lost, and a video call skips a lost frame. QUIC builds its own reliability on top of UDP.

> **Key idea:** a port picks the program on a host. TCP gives programs a reliable, ordered stream over a connection; UDP sends quick single messages with no guarantees. `ss -tln` shows what is listening.

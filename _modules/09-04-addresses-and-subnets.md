---
title: "Addresses & subnets"
order: 4
level: networking
summary: "IPv4 addresses, subnets, masks and CIDR notation, and how to see your own addresses with ip."
topics: ["IPv4", "subnet mask", "CIDR", "ip address"]
takeaways:
  - "An IPv4 address is 32 bits written as four numbers from 0 to 255, such as `192.168.1.10`."
  - "The mask's 1 bits mark what all addresses in a subnet share; `255.255.255.0` is `/24`."
  - "In a subnet, host bits all 0 name the subnet and all 1 are the broadcast, so a `/24` has 254 usable hosts."
  - "A `/n` subnet has 2^(32-n) addresses minus 2, and `/24` is the usual home or office size."
  - "`ip -br address` lists addresses briefly; `ip` replaces `ifconfig`, `route` and `arp`."
---

## IP addresses

The internet layer is a **software network**: it places no demands on the hardware or the operating system, so IP packets travel over almost anything. Today it comes in two versions, IPv4 and IPv6. This module covers IPv4, whose addresses are easier to read; IPv6 has its own module.

The internet is made of smaller networks called **subnets**, all connected to each other somehow. A home LAN is usually one subnet:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 162" role="img" aria-label="Subnet 192.168.1.0/24 holds Host A at 192.168.1.10, Host B at 192.168.1.37, Host C at 192.168.1.132 and the router at 192.168.1.1. The router's uplink to the internet has the address 203.0.113.7.">
    <rect class="band" x="0" y="6" width="544" height="150" rx="10" />
    <text class="band-label" x="16" y="138">subnet 192.168.1.0/24</text>
    <text class="edge-label" x="72" y="24">192.168.1.10</text>
    <text class="edge-label" x="204" y="24">192.168.1.37</text>
    <text class="edge-label" x="336" y="24">192.168.1.132</text>
    <text class="edge-label" x="470" y="24">192.168.1.1</text>
    <path class="edge" d="M72 74V112M204 74V112M336 74V112M470 74V112M72 112H470" />
    <path class="edge" d="M530 54H650" />
    <text class="edge-label" x="591" y="44">203.0.113.7</text>
    <text class="edge-label" x="591" y="74">uplink</text>
    <g class="node node--proc"><rect x="14" y="34" width="116" height="40" rx="8" /><text x="72" y="54">Host A</text></g>
    <g class="node node--muted"><rect x="146" y="34" width="116" height="40" rx="8" /><text x="204" y="54">Host B</text></g>
    <g class="node node--muted"><rect x="278" y="34" width="116" height="40" rx="8" /><text x="336" y="54">Host C</text></g>
    <g class="node node--call"><rect x="410" y="34" width="120" height="40" rx="8" /><text x="470" y="54">router</text></g>
    <g class="node node--muted"><rect x="652" y="34" width="100" height="40" rx="8" /><text x="702" y="54">internet</text></g>
  </svg>
  <figcaption>The router has two addresses: one on the LAN subnet and one on its uplink</figcaption>
</figure>

- Every host has at least one **IP address**, and one per subnet it is attached to.
- A host on several subnets that passes data between them is a **router** (also called a **gateway**).
- An IPv4 address is 32 bits (4 bytes), written as four numbers from 0 to 255 separated by dots: `192.168.1.10`. This is the **dotted-quad** form; the computer just sees the bytes (`0xC0A8010A`).
- Addresses should be unique across the internet. Private networks and NAT bend that rule, as you will see later in this section.

## Subnets and masks

A subnet is a group of hosts whose addresses share the same beginning. You define it with two things:

| Piece | Also called | Example |
|---|---|---|
| **network prefix** | routing prefix | `192.168.1.0` |
| **subnet mask** | netmask, routing mask | `255.255.255.0` |

The mask is easiest to read in binary. Its 1 bits mark the part every address in the subnet has in common:

```
192.168.1.0     11000000 10101000 00000001 00000000
255.255.255.0   11111111 11111111 11111111 00000000
                <---- network prefix ----> <-host->
```

Any address that starts with those 24 fixed bits is in the subnet. The remaining 8 **host bits** can be anything, except:

| Host bits | Address | Why it's not a host |
|---|---|---|
| all 0 | `192.168.1.0` | names the subnet itself |
| all 1 | `192.168.1.255` | broadcast: every host on the subnet |

So `192.168.1.1` to `192.168.1.254` are usable, and you can write the subnet as `192.168.1.0/255.255.255.0`.

## CIDR notation

In binary a mask is all 1s on the left and all 0s on the right, so counting its 1s describes it fully. That is **CIDR** notation (Classless Inter-Domain Routing): `192.168.1.0/255.255.255.0` becomes `192.168.1.0/24`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>192.168.1</code><small>network prefix</small></span>
    <span class="part part--plain"><code>.</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>10</code><small>host</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>/24</code><small>prefix length</small></span>
  </div>
  <figcaption>192.168.1.10/24: the first 24 bits name the network, the last 8 the host</figcaption>
</figure>

| Mask | CIDR | Usable host addresses |
|---|---|---|
| `255.0.0.0` | `/8` | 16,777,214 |
| `255.240.0.0` | `/12` | 1,048,574 |
| `255.255.0.0` | `/16` | 65,534 |
| `255.255.255.0` | `/24` | 254 |
| `255.255.255.192` | `/26` | 62 |

A `/n` subnet has 2<sup>32−n</sup> addresses, minus 2 for the network and broadcast addresses. `/24` is the usual size for home and office LANs, mostly with private address ranges (covered later in this section).

As in the anatomy above, an address and its prefix length fit in one string: `192.168.1.10/24` gives both the host's address and its subnet.

> **Note:** to check binary by hand, `bc` converts for you: `echo 'obase=2; 240' | bc` prints `11110000`.

## Viewing your addresses

```
$ ip address show
--snip--
2: enp3s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 3c:52:82:4a:1e:07 brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.10/24 brd 192.168.1.255 scope global dynamic noprefixroute enp3s0
       valid_lft 85919sec preferred_lft 85919sec
```

The output is grouped by **network interface** (`enp3s0` here, explained in [Interfaces]({{ site.baseurl }}{% link _modules/09-10-interfaces.md %})). For now, look at the `inet` line: this host has the IPv4 address `192.168.1.10` on subnet `/24`. A machine can have many addresses, and some interfaces have none at all.

| Command | Shows |
|---|---|
| `ip address show` (or `ip a`) | every interface with all its addresses |
| `ip -4 address` | IPv4 addresses only |
| `ip -br address` | one short line per interface |

> **Note:** older guides use `ifconfig`, `route` and `arp` from the net-tools package. Many distributions no longer install them. `ip` replaces all three, and this course uses it everywhere.

> **Key idea:** an IPv4 address is 32 bits. The `/n` after it says how many leading bits name the subnet; the rest name the host.

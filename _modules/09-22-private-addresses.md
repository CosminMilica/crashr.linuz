---
title: "Private addresses"
order: 22
level: networking
summary: "The IPv4 ranges anyone may use inside their own network, why the internet ignores them, and how to pick one."
topics: ["RFC 1918", "10.0.0.0/8", "192.168.0.0/16"]
takeaways:
  - "Three private ranges are free for any LAN: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`."
  - "A `/24` such as `10.23.2.0/24` is plenty unless one network has more than 254 hosts."
  - "Avoid `192.168.0.0/24` and `192.168.1.0/24` for networks you reach over a VPN, since home routers use them and clash."
  - "Private packets can leave but replies have nowhere to go, because internet routers carry no routes for private ranges."
  - "`169.254.0.0/16` is link-local, picked when no DHCP server answers, and `100.64.0.0/10` is for ISP carrier-grade NAT."
---

## Which subnet should a LAN use?

Public IPv4 addresses are scarce and cost money; you only need them for machines the whole internet must reach. Everything else can use a **private** range, set aside by RFC 1918 for exactly this:

| Network | Netmask | Covers | Addresses |
|---|---|---|---|
| `10.0.0.0/8` | `255.0.0.0` | `10.0.0.0` to `10.255.255.255` | about 16.7 million |
| `172.16.0.0/12` | `255.240.0.0` | `172.16.0.0` to `172.31.255.255` | about 1 million |
| `192.168.0.0/16` | `255.255.0.0` | `192.168.0.0` to `192.168.255.255` | 65,536 |

Carve them up however you like. Unless one network has more than 254 hosts, a `/24` such as `10.23.2.0/24` is plenty. (People still call a `/24` a "class C" network, an old but handy name.)

> **Note:** avoid `192.168.0.0/24` and `192.168.1.0/24` for anything you will reach over a VPN. Most home routers use them, so a remote user's home network would clash with yours.

## The catch

Every network may use the same private ranges, so routers on the internet don't carry routes for them. Packets *from* a private host can leave, but replies addressed *to* it have nowhere to go.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="On the private side, hosts 10.23.2.4 and 10.23.2.37 connect to a router at 10.23.2.1. On the public side, the router has the address 203.0.113.5 and reaches a server at 198.51.100.7. Private addresses only make sense on the private side.">
    <rect class="band" x="0" y="0" width="375" height="170" rx="10" />
    <rect class="band" x="385" y="0" width="375" height="170" rx="10" />
    <text class="band-label" x="16" y="20">Private: 10.23.2.0/24</text>
    <text class="band-label" x="401" y="20">Public: the internet</text>
    <path class="edge" d="M172 70L298 86M172 125L298 96" />
    <path class="edge" d="M462 90H588" />
    <text class="edge-label" x="330" y="140">10.23.2.1</text>
    <text class="edge-label" x="440" y="140">203.0.113.5</text>
    <g class="node node--proc"><rect x="20" y="50" width="150" height="40" rx="8" /><text x="95" y="70">10.23.2.4</text></g>
    <g class="node node--proc"><rect x="20" y="105" width="150" height="40" rx="8" /><text x="95" y="125">10.23.2.37</text></g>
    <g class="node node--call"><rect x="300" y="68" width="160" height="44" rx="8" /><text x="380" y="90">router</text></g>
    <g class="node node--muted"><rect x="590" y="70" width="150" height="40" rx="8" /><text x="665" y="90">198.51.100.7</text></g>
  </svg>
  <figcaption>Private addresses only mean something on your side of the router</figcaption>
</figure>

The router has one foot on each side: a private address for the LAN and a real public address on the uplink. Its job is to bridge the gap, which is what [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}) does.

## Other ranges that never reach the internet

| Range | Used for |
|---|---|
| `127.0.0.0/8` | loopback, see [Localhost]({{ site.baseurl }}{% link _modules/09-16-localhost.md %}) |
| `169.254.0.0/16` | link-local: a host picks one itself when no DHCP server answers |
| `100.64.0.0/10` | shared address space that ISPs use for carrier-grade NAT |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | documentation and examples, like the ones in this course |

> **Key idea:** `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16` are free for any private network, but the internet won't route them, so private hosts need a router that translates their addresses.

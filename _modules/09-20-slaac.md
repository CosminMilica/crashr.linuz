---
title: "SLAAC"
order: 20
level: networking
summary: "How an IPv6 host configures itself with no DHCP server: link-local address, router advertisements, and a global address built from a prefix."
topics: ["SLAAC", "router advertisement", "fe80::", "DHCPv6"]
takeaways:
  - "SLAAC lets an IPv6 host build its own address with no server tracking leases."
  - "The host makes a link-local `fe80::` address, checks that nobody uses it, then asks for routers."
  - "A router advertisement carries the prefix, the default gateway and often DNS servers, and a route from it shows `proto ra`."
  - "The interface ID is no longer built from the MAC address; hosts use stable random-looking IDs plus temporary addresses."
  - "RA flags can tell hosts to also ask a DHCPv6 server for addresses or extra settings."
---

## No server needed

DHCP needs a working server that tracks every lease. IPv6 has a DHCP version (DHCPv6), but most networks use something simpler: **stateless address autoconfiguration** (SLAAC). "Stateless" because nobody keeps a list of who has which address. The huge IPv6 address space lets each host pick its own.

## How a host configures itself

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 236" role="img" aria-label="The host first checks that its fe80 link-local address is not taken by sending a neighbor solicitation. It then sends a router solicitation, and the router answers with a router advertisement carrying the prefix 2001:db8:1:2::/64. The host builds its global address from that prefix and its own interface ID.">
    <defs><marker id="slaac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M100 50V182M530 50V182" />
    <path class="edge" d="M102 85H526" marker-end="url(#slaac-head)" />
    <path class="edge" d="M102 125H526" marker-end="url(#slaac-head)" />
    <path class="edge" d="M528 165H104" marker-end="url(#slaac-head)" />
    <text class="edge-label" x="315" y="77">1. NS to all: is my fe80:: address taken?</text>
    <text class="edge-label" x="315" y="117">2. RS: any routers here?</text>
    <text class="edge-label" x="315" y="157">3. RA: prefix 2001:db8:1:2::/64</text>
    <g class="node node--proc"><rect x="20" y="10" width="160" height="40" rx="8" /><text x="100" y="30">host</text></g>
    <g class="node node--call"><rect x="440" y="10" width="180" height="40" rx="8" /><text x="530" y="30">router</text></g>
    <g class="node node--ok"><rect x="20" y="190" width="600" height="40" rx="8" /><text x="320" y="210">4. 2001:db8:1:2:5c3e:9a71:24d0:8f1b</text></g>
  </svg>
  <figcaption>Link-local first, then a global address from the router's prefix</figcaption>
</figure>

1. **Link-local address.** The host makes an address in `fe80::/64`. It asks the link whether anyone already uses it (**duplicate address detection**); silence means it is free.
2. **Router solicitation.** The host asks for routers. It doesn't have to: routers also send advertisements every few minutes.
3. **Router advertisement (RA).** The router announces the network **prefix**, itself as the default gateway, and often the DNS servers.
4. **Global address.** The host joins the prefix with an interface ID of its own:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>2001:db8:1:2</code><small>prefix, from the RA (64 bits)</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>5c3e:9a71:24d0:8f1b</code><small>interface ID, made by the host (64 bits)</small></span>
  </div>
  <figcaption>SLAAC needs a /64 prefix so the host has 64 bits left to fill</figcaption>
</figure>

The interface ID used to be built from the MAC address, which let websites follow a laptop from network to network. Current systems use a stable but random-looking ID per network instead, and add short-lived **temporary** addresses for outgoing connections:

```
$ ip -6 address show enp0s31f6
2: enp0s31f6: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    inet6 2001:db8:1:2:9d3a:51c0:7e2b:4a10/64 scope global temporary dynamic
       valid_lft 86251sec preferred_lft 14251sec
    inet6 2001:db8:1:2:5c3e:9a71:24d0:8f1b/64 scope global dynamic mngtmpaddr noprefixroute
       valid_lft 86251sec preferred_lft 14251sec
    inet6 fe80::7a1c:4ef2:9b30:61d5/64 scope link noprefixroute
       valid_lft forever preferred_lft forever
$ ip -6 route show default
default via fe80::1 dev enp0s31f6 proto ra metric 100 expires 1650sec
```

`proto ra` means the route came from a router advertisement. The gateway is the router's link-local address.

## SLAAC and DHCPv6

| | SLAAC | DHCPv6 |
|---|---|---|
| who picks the address | the host | the server |
| server keeps state | no | yes, leases |
| DNS servers | in the RA, if the router sends them | yes |

Flags in the RA tell hosts whether to also ask a DHCPv6 server, for addresses or just for extra settings. The RS and RA messages are ICMPv6, part of the neighbor discovery protocol in [ARP & NDP]({{ site.baseurl }}{% link _modules/09-26-arp-and-ndp.md %}).

> **Key idea:** with SLAAC an IPv6 host builds its own addresses: a link-local one right away, then a global one from the /64 prefix that the router advertises. No server tracks leases.

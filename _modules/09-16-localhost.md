---
title: "Localhost"
order: 16
level: networking
summary: "The loopback interface lo: how a machine talks to itself, and why all of 127.0.0.0/8 is yours."
topics: ["lo", "127.0.0.1", "::1"]
takeaways:
  - "`lo` is a virtual interface: traffic to `127.0.0.1` or `::1` turns straight around and never reaches the network card."
  - "A service listening only on `127.0.0.1` cannot be reached over the network."
  - "With a `/8` mask every address from `127.0.0.1` to `127.255.255.254` loops back, and IPv6 has only `::1`."
  - "`127.0.0.53` is the systemd-resolved stub and `127.0.1.1` is your hostname on Debian and Ubuntu."
---

## The loopback interface

Every machine has an interface called `lo`:

```
$ ip address show lo
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
    inet6 ::1/128 scope host noprefixroute
       valid_lft forever preferred_lft forever
```

It is **virtual**: no hardware behind it. When you send data to `127.0.0.1` (or `::1` in IPv6), the kernel hands it to `lo`, which turns it straight around as incoming data for whatever program listens on that port. Nothing goes near the network card.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="Inside one host, a client sends data to 127.0.0.1 port 8080. The kernel's loopback interface lo turns it around and delivers it to a server on the same host. The network card is not used.">
    <defs><marker id="lo-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="700" height="170" rx="10" />
    <text class="band-label" x="16" y="20">One host</text>
    <path class="edge" d="M162 70H288" marker-end="url(#lo-head)" />
    <path class="edge" d="M412 70H538" marker-end="url(#lo-head)" />
    <text class="edge-label" x="225" y="60">to 127.0.0.1</text>
    <text class="edge-label" x="475" y="60">back in</text>
    <text class="edge-label" x="350" y="122">not used</text>
    <g class="node node--proc"><rect x="20" y="50" width="140" height="40" rx="8" /><text x="90" y="70">client</text></g>
    <g class="node node--call"><rect x="290" y="50" width="120" height="40" rx="8" /><text x="350" y="70">lo</text></g>
    <g class="node node--proc"><rect x="540" y="50" width="140" height="40" rx="8" /><text x="610" y="70">server :8080</text></g>
    <g class="node node--muted"><rect x="280" y="130" width="140" height="30" rx="8" /><text x="350" y="145">network card</text></g>
  </svg>
  <figcaption>Loopback traffic never leaves the machine</figcaption>
</figure>

That makes it perfect for testing a server on your own machine, and for services that should never be reachable from outside: a database that listens only on `127.0.0.1` can't be reached over the network at all.

## A whole block of addresses

`lo` has a `/8` netmask, so **every** address from `127.0.0.1` to `127.255.255.254` loops back. Different services can each take their own address without any extra interface:

| Address | Typical user |
|---|---|
| `127.0.0.1` | `localhost`, the usual one |
| `127.0.0.53` | systemd-resolved's DNS stub (see [Name lookups]({{ site.baseurl }}{% link _modules/09-15-name-lookups.md %})), so it doesn't clash with a DNS server on `127.0.0.1` |
| `127.0.1.1` | the machine's own hostname in `/etc/hosts` on Debian and Ubuntu |
| `::1` | IPv6 localhost: there is only this one |

You never configure `lo` yourself: systemd brings it up early in boot, because many services depend on it. NetworkManager shows it as "connected (externally)", meaning it doesn't manage it.

> **Key idea:** `lo` is a virtual interface that loops traffic back into the same machine. All of `127.0.0.0/8`, plus `::1`, means "this host".

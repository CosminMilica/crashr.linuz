---
title: "Name lookups"
order: 15
level: networking
summary: "How a hostname becomes an IP address. nsswitch.conf, /etc/hosts, resolv.conf and systemd-resolved."
topics: ["/etc/hosts", "resolv.conf", "resolvectl", "nsswitch.conf"]
takeaways:
  - "A program calls `getaddrinfo()`; the C library follows the source order in `/etc/nsswitch.conf`, such as `hosts: files dns`."
  - "`/etc/hosts` holds a few manual overrides and is checked before DNS; keep it short."
  - "`/etc/resolv.conf` names the DNS server; `127.0.0.53` means the local systemd-resolved cache answers."
  - "`resolvectl status` and `resolvectl query NAME` inspect systemd-resolved, which keeps DNS settings per interface."
  - "`host`, `dig` and `nslookup` skip `nsswitch.conf`; use `getent hosts NAME` for what programs see."
---

## The path of a lookup

The kernel only knows addresses. Turning a name like `www.example.com` into an address is a user-space job, done by the C library inside every program that asks:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="An application calls getaddrinfo. The C library reads nsswitch.conf, which says to check /etc/hosts first and then DNS. DNS questions go to the name server in resolv.conf, usually systemd-resolved on 127.0.0.53, which answers from its cache or asks a real DNS server.">
    <defs><marker id="dns-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H298" marker-end="url(#dns-head)" />
    <path class="edge" d="M472 30H598" marker-end="url(#dns-head)" />
    <path class="edge" d="M385 50V113" marker-end="url(#dns-head)" />
    <path class="edge" d="M482 140H598" marker-end="url(#dns-head)" />
    <text class="edge-label" x="230" y="22">getaddrinfo()</text>
    <text class="edge-label" x="535" y="22">1. files</text>
    <text class="edge-label" x="488" y="86">2. dns, via resolv.conf</text>
    <text class="edge-label" x="540" y="132">cache miss</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">application</text></g>
    <g class="node node--call"><rect x="300" y="10" width="170" height="40" rx="8" /><text x="385" y="30">nsswitch.conf</text></g>
    <g class="node node--ok"><rect x="600" y="10" width="159" height="40" rx="8" /><text x="679" y="30">/etc/hosts</text></g>
    <g class="node node--proc"><rect x="290" y="115" width="190" height="52" rx="8" /><text x="385" y="132">systemd-resolved</text><text x="385" y="152">127.0.0.53</text></g>
    <g class="node node--muted"><rect x="600" y="120" width="159" height="40" rx="8" /><text x="679" y="140">DNS server</text></g>
  </svg>
  <figcaption>Local overrides first, then DNS through a local cache</figcaption>
</figure>

1. The program calls a library function (`getaddrinfo()`) and doesn't care how the answer is found.
2. The library reads `/etc/nsswitch.conf` to decide which sources to try, in order.
3. For DNS, it sends the question to the name server listed in `/etc/resolv.conf`.
4. The answer comes back as an IP address.

## /etc/hosts

A small table of manual overrides, checked before DNS:

```
127.0.0.1   localhost
127.0.1.1   myhost
10.23.2.3   atlantic.example.net   atlantic
::1         localhost ip6-localhost ip6-loopback
```

Each line is an address, then its names. Keep the file short: `localhost`, your own hostname, maybe a few machines on a small LAN. If a host has a DNS entry, it doesn't belong here, or the two will drift apart. It also works early in boot, before the network is up.

## resolv.conf

The classic DNS client configuration:

```
nameserver 127.0.0.53
options edns0 trust-ad
search example.net
```

| Line | Meaning |
|---|---|
| `nameserver` | the DNS server to ask (an IP address, up to three lines) |
| `search` | domains to try for short names: `ping myserver` also tries `myserver.example.net` |

`127.0.0.53` means a local caching service answers, not a server out on the network. On most distributions `/etc/resolv.conf` isn't even a real file:

```
$ ls -l /etc/resolv.conf
lrwxrwxrwx 1 root root 39 Mar  4 09:12 /etc/resolv.conf -> ../run/systemd/resolve/stub-resolv.conf
```

## systemd-resolved

Plain DNS has two weak spots, and **systemd-resolved** fixes both:

| Problem | Fix |
|---|---|
| no cache: every lookup goes over the network | it caches answers locally |
| names on the local network need setup | it also speaks **mDNS** and **LLMNR**: a host asks the LAN directly and the owner answers (that is how `printer.local` works) |

It also keeps DNS settings **per interface**, so a VPN can have its own servers. Inspect it with `resolvectl`:

```
$ resolvectl status enp0s31f6
Link 2 (enp0s31f6)
    Current Scopes: DNS LLMNR/IPv4 LLMNR/IPv6
         Protocols: +DefaultRoute +LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported
Current DNS Server: 10.23.2.1
       DNS Servers: 10.23.2.1
        DNS Domain: example.net
```

| Command | What it does |
|---|---|
| `resolvectl status` | global and per-interface DNS settings |
| `resolvectl query NAME` | look a name up through systemd-resolved |
| `resolvectl flush-caches` | forget cached answers |

Its settings live in `/etc/systemd/resolved.conf` (see `resolved.conf(5)`). You may also meet other local caches, such as `dnsmasq` or `nscd`.

## nsswitch.conf

`/etc/nsswitch.conf` sets the order of sources for many kinds of names (users, groups, hosts). The `hosts` line is the one for hostnames:

```
hosts:          files dns
```

`files` means `/etc/hosts`, so it wins over DNS. Real systems often list more sources:

| Source | Answers from |
|---|---|
| `files` | `/etc/hosts` |
| `dns` | the servers in `resolv.conf` |
| `resolve` | systemd-resolved, directly |
| `myhostname` | the machine's own hostname, always |
| `mdns4_minimal` | `.local` names over mDNS |

> **Note:** `host`, `dig` and `nslookup` talk to a DNS server directly and skip `nsswitch.conf` and `/etc/hosts`. To see the answer a normal program gets, use `getent hosts NAME`.

When a name resolves strangely, start at `nsswitch.conf` and follow the sources in order.

> **Key idea:** name lookups happen in user space. `nsswitch.conf` sets the order, `/etc/hosts` holds local overrides, and DNS questions go to the server in `resolv.conf`, usually a local cache on `127.0.0.53`.

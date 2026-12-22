---
title: "Floods & reflection"
order: 2
level: network-attack
summary: "How service-denial attacks abuse TCP and UDP: SYN floods and SYN cookies, reflection and amplification through DNS, NTP, memcached and friends, botnet floods, and who launches them."
topics: ["SYN flood", "amplification", "BCP 38", "booters"]
takeaways:
  - "A SYN flood fills the half-open table; SYN cookies encode state in the sequence number so nothing is stored until the final ACK."
  - "Never let a stranger make you hold state or do work before they have done as much themselves."
  - "Reflection with a forged source amplifies traffic: memcached over UDP reaches 10,000 to 51,000 times, NTP monlist about 550."
  - "Fix spoofing and amplifiers collectively with BCP 38 and closing open services; no single victim can."
  - "Botnets of default-password IoT devices (Mirai) and application floods like HTTP/2 Rapid Reset cost attackers little."
---

## SYN floods

Most wide-area traffic uses **UDP**, which just sends datagrams, or **TCP**, which sets up a connection with a **three-way handshake** (see [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %})):

| Step | Packet | What Bob must remember |
|---|---|---|
| 1 | Alice → Bob: **SYN**, "my sequence number is X" | a half-open connection: X, addresses, ports |
| 2 | Bob → Alice: **SYN-ACK**, "got X; mine is Y" | the same, until Alice answers or a timer expires |
| 3 | Alice → Bob: **ACK**, "got Y" | a full connection |

The classic attack is the **SYN flood**: send lots of SYNs, usually from forged addresses, and never complete step 3. Bob's table of half-open connections fills up and real clients are refused. A SYN flood kept Panix, a New York ISP, offline for days in 1996.

The fix is the **SYN cookie**. Instead of storing state after step 1, Bob encodes it in Y itself: Y is a keyed hash of the addresses, ports and a time counter. When an ACK arrives carrying Y+1, Bob recomputes the hash and only then creates the connection. Linux does this automatically when its SYN queue overflows (`net.ipv4.tcp_syncookies = 1`, see [Network tuning]({{ site.baseurl }}{% link _perf/10-12-network-tuning.md %})).

> **Note:** the general rule: in a protocol that anyone can invoke, don't let a stranger make you do work or hold state before they have done as much themselves. Proof-of-work puzzles, cookies and "retry" tokens in QUIC all follow it.

## Reflection and amplification

The more common trick now is **reflection**. Alice sends a request to Charlie with Bob's address forged as the source; Charlie answers Bob. Bob can't tell who started it, and if Charlie's answer is bigger than the question, Alice's bandwidth is **amplified**:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="A DDoS-for-hire customer orders an attack from a booter. The booter's attack server sends small queries with the victim's address forged as the source. If the hosting provider's network checks source addresses (BCP 38), the packets are dropped. If not, they reach a reflector such as an open DNS resolver, which sends much bigger replies to the victim.">
    <defs><marker id="ampf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M81 44V88" marker-end="url(#ampf-head)" />
    <path class="edge" d="M162 112H248" marker-end="url(#ampf-head)" />
    <path class="edge" d="M381 112H468" marker-end="url(#ampf-head)" />
    <path class="edge" d="M611 112H678" marker-end="url(#ampf-head)" />
    <path class="edge" d="M315 135V176" stroke-dasharray="6 5" marker-end="url(#ampf-head)" />
    <text class="edge-label" x="110" y="64">order</text>
    <text class="edge-label" x="205" y="80">src = victim</text>
    <text class="edge-label" x="425" y="80">small query</text>
    <text class="edge-label" x="645" y="80">big reply</text>
    <text class="edge-label" x="370" y="162">spoofed?</text>
    <g class="node node--muted"><rect x="1" y="4" width="160" height="40" rx="8" /><text x="81" y="24">booter site</text></g>
    <g class="node node--call"><rect x="1" y="90" width="160" height="44" rx="8" /><text x="81" y="112">attack server</text></g>
    <g class="node node--muted"><rect x="250" y="90" width="130" height="44" rx="8" /><text x="315" y="112">ISP edge</text></g>
    <g class="node node--muted"><rect x="470" y="90" width="140" height="44" rx="8" /><text x="540" y="112">reflector</text></g>
    <g class="node node--proc"><rect x="680" y="90" width="79" height="44" rx="8" /><text x="719" y="112">victim</text></g>
    <g class="node node--ok"><rect x="230" y="178" width="170" height="44" rx="8" /><text x="315" y="200">BCP 38 drop</text></g>
  </svg>
  <figcaption>Thousands of reflectors each multiply the attacker's bandwidth; source-address checks at the first network stop it at the root</figcaption>
</figure>

Each protocol that answers a short UDP question with a long reply is a potential amplifier. The factors below are bandwidth ratios (reply bytes over request bytes) as measured by US CERT and others; real attacks vary.

| Vector | Amplification (about) | Defence |
|---|---|---|
| **SYN reflection** | a few times: servers resend the SYN-ACK up to about five times | not UDP, so it survives spoofing filters on UDP; scrubbing upstream |
| **smurfing** (ICMP echo to a broadcast address) | one reply per host on the subnet | routers stopped forwarding directed broadcasts (fixed in the 1990s) |
| **DNS**, especially big signed or `ANY` answers | 28 to 54× | close open resolvers, response rate limiting, minimal `ANY` answers |
| **NTP** `monlist` | about 550× | disable `monlist`, upgrade |
| **CharGEN**, QOTD (old test services) | 140 to 360× | turn them off |
| **SSDP** (UPnP discovery) | about 30× | never expose UPnP to the Internet |
| **CLDAP** (connectionless LDAP) | 46 to 55× | block it at the network edge |
| **memcached** over UDP | 10,000 to 51,000× | UDP off by default since 2018; never expose caches |
| **SLP** (service location, found 2023) | up to about 2,200× | disable SLP on Internet-facing hosts |
| **TCP middleboxes** (found 2021) | very large; some censorship firewalls and filters answer one packet with a big block page, or loop | fix the middlebox to reply only to complete connections |

The deeper fixes are collective:

1. **Source address validation** (**BCP 38**): ISPs drop packets whose source address isn't one of theirs. Broadband ISPs began filtering forged UDP in the mid-2000s.
2. **Harder spoofing at the host**: Microsoft changed Windows so that an infected program can't easily send packets with a forged source; you need to subvert the operating system.
3. **Close the amplifiers**: projects scan the Internet for open resolvers, NTP and memcached servers and nag their owners.

So reflection attacks now come mostly from rented servers in hosting centres that don't filter, run by **DDoS-for-hire** ("booter" or "stresser") services. The book notes that the most effective countermeasure against them was to raid them and arrest the operators.

## Brute force from botnets

As the clever attacks were closed one by one, attackers turned to brute force: floods from many infected machines. The first DDoS may have been the accidental one by the Morris worm in 1988 (see [Malware history]({{ site.baseurl }}{% link _sec/21-04-malware-history.md %})); Panix in 1996 was among the first deliberate ones. Botnets are now built from all sorts of vulnerabilities, and underground markets let some crooks specialise in hacking machines and others in renting them out (see [The crime economy]({{ site.baseurl }}{% link _sec/02-05-crime-economy.md %})).

Since 2016 the main source has been **IoT devices** such as cameras and routers: plenty of bandwidth, known default passwords, and often no way to patch them. **Mirai** (2016) scanned for them, and after its source code was posted on a hacking forum, over a thousand variants followed.

A newer kind of flood is cheap for the attacker and expensive for the server at the **application layer**. *Update:* in 2023 attackers used **HTTP/2 Rapid Reset**: open a request stream and cancel it at once, thousands of times per connection, so the server starts work it never gets to finish. Google saw a peak of about 398 million requests per second from a fairly small botnet. It was a protocol flaw (CVE-2023-44487), fixed by limiting resets in every major web server; the SYN cookie lesson again.

| Who attacks | Why |
|---|---|
| schoolkids and gamers (most attacks) | to knock a rival team's game server offline |
| DDoS-for-hire services | a few dollars per attack, sold to the above |
| extortionists | pay or stay offline, as online bookmakers found in the 2000s |
| governments and their proxies | to silence opponents (an opposition party in Kyrgyzstan was flooded even after moving its servers to North America), or as part of conflict (see [China & Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})) |
| activists | protest, which raises a hard question: if 100,000 people email the White House about a policy, is that a DDoS? Protest shades into abuse, and the law struggles to draw the line |

How to stand up to floods (anycast, scrubbing providers, CDNs, rate limits) is covered in [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %}).

## Since 2020

- **Records keep falling.** Microsoft reported mitigating about 3.5 Tbit/s in late 2021; by 2025 Cloudflare reported floods above 20 Tbit/s from IoT botnets such as Aisuru, most lasting under a minute. Mirai's descendants still dominate: cheap routers, cameras and TV boxes remain unpatched.
- **Policing booters.** The international **Operation PowerOFF** (from December 2022) has repeatedly seized booter domains and arrested operators and customers; the UK National Crime Agency even ran fake booter sites to collect the details of would-be customers. Takedowns cut attack volumes for a while; ads warning young users had a lasting effect (see [Cybercrime economics]({{ site.baseurl }}{% link _sec/08-09-cybercrime-economics.md %})).
- **New amplifiers keep appearing** (SLP and TCP middleboxes above), and old ones such as DNS and NTP are still used, because the long tail of misconfigured servers never quite goes away.
- **States and "hacktivists".** Pro-Russian groups such as NoName057(16) have run DDoS campaigns against European governments and firms since 2022, mostly a nuisance rather than a lasting outage.

> **Key idea:** service denial exploits asymmetry: a stranger who makes you hold state (SYN flood), makes others send you more than they received (amplification) or makes you start costly work (Rapid Reset). Design protocols so the requester pays first, and fix spoofing and open amplifiers collectively, because no single victim can.

---
title: "Routes & names"
order: 1
level: network-attack
summary: "Perimeters versus zero trust, the ways to deny service, and the two protocols the whole Internet trusts blindly: BGP for routes and DNS for names, with RPKI, DNSSEC and encrypted DNS."
topics: ["zero trust", "BGP hijack", "RPKI", "DNSSEC"]
takeaways:
  - "Choose where protection lives: a perimeter, one guarded link to the outside, or zero trust that authenticates every request."
  - "BGP routers believe neighbours and prefer the most specific route, so a false announcement can hijack traffic, DNS or a script."
  - "RPKI origin validation checks only the origin: it stops fat-finger mistakes but not forged paths, and BGPsec is barely deployed."
  - "DNS is hijacked at every level; DNSSEC signs answers but one broken key makes a domain vanish, and encrypted DNS hides lookups."
---

## Perimeter or zero trust

Much of network security is practical engineering, one fix piled on another. If you write apps that talk to a big cloud, you can leave a lot of it to the provider. Everyone else has to choose where to put the protection:

| Approach | Idea | Where it fits |
|---|---|---|
| **perimeter** | a trusted internal network behind firewalls | the default for twenty years; taken furthest by military classified networks |
| **re-perimeterisation** | protect the one link to the outside because the inside can't be fixed | industrial control (DNP3 and Modbus have no authentication or encryption; a substation may hold 200 devices from many vendors), cars (the CAN bus is open, so guard the radio interfaces) |
| **zero trust** (deperimeterisation) | the internal network gets no privilege; every request is authenticated per user and device, through an access proxy in front of each service | large firms with mobile staff and cloud services, starting with Google's **BeyondCorp** |
| **hybrid** | some controls at the edge, the rest left to departments | universities and federated organisations |

Zero trust is more than a per-service firewall: it needs tiers of sensitivity, a device inventory, an access control engine and good HR data that ties each person to their devices and services. Google's argument is that a large firm will always have some machine compromised inside, so the perimeter is the wrong place for the main defence.

*Update:* NIST published its zero trust architecture as SP 800-207 in August 2020, and a 2022 US government memo (OMB M-22-09) told federal agencies to move to it. Mass exploitation of VPN and remote-access appliances since then (Citrix, Ivanti, Fortinet and others) pushed many firms towards zero trust access too. Firewalls and the other defences are covered later in this section; the general argument is in [Fixes & drift]({{ site.baseurl }}{% link _sec/06-09-fixes-and-drift.md %}).

## The network in one table

| Piece | Job | Security catch |
|---|---|---|
| **IP** | moves packets between machines; IPv4 has 32-bit addresses, IPv6 128-bit | stateless, and the source address is whatever the sender writes |
| **ARP** | maps IPv4 addresses to Ethernet (MAC) addresses on a LAN | anyone on the LAN can answer (see [ARP & NDP]({{ site.baseurl }}{% link _modules/09-26-arp-and-ndp.md %})) |
| **DHCP** | hands out addresses on demand | addresses change over time |
| **NAT** | many devices share one public address, told apart by port | one address hides many users |

To trace a machine that did something wicked, you need the logs that map public address and port to an internal address, and that address to a MAC address. There may be several logs, and wrong clocks or time zones break the chain. (On Linux, see [Addresses & subnets]({{ site.baseurl }}{% link _modules/09-04-addresses-and-subnets.md %}), [DHCP]({{ site.baseurl }}{% link _modules/09-19-dhcp.md %}) and [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}).)

*Update:* the book put IPv6 at 10 to 15% of traffic. It has kept growing: by 2025 close to half of Google's users reached it over IPv6.

**Denial of service** (DoS) comes in several flavours, worked through in this module and the next:

- steal some of your address space or domains to send spam from; you get them back blocklisted;
- abuse services such as DNS to reflect floods of traffic at you;
- flood you from a **botnet** of hijacked machines: **distributed** denial of service (DDoS).

## BGP: routes on trust

The Internet is a network of about 75,000 networks called **autonomous systems** (ASes): ISPs, telcos, clouds and large firms, each with its own blocks of addresses. Their routers use the **Border Gateway Protocol** (BGP) to tell each other which address blocks (prefixes) they can reach. ASes buy transit from big providers, and save money by **peering** directly at Internet exchange points (IXPs).

BGP has no built-in way to check that an announcement is true. A router believes its neighbours, and prefers the **most specific** route:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="A BGP hijack. The victim AS announces one /24 prefix to a transit router. The attacker AS announces two more specific /25 prefixes covering the same addresses. Users send packets to the transit router, which follows the longest match and forwards them to the attacker.">
    <defs><marker id="bgph-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 42L298 98" stroke-dasharray="6 5" marker-end="url(#bgph-head)" />
    <path class="edge" d="M172 172L298 116" stroke-dasharray="6 5" marker-end="url(#bgph-head)" />
    <path class="edge" d="M608 107H473" marker-end="url(#bgph-head)" />
    <path class="edge" d="M385 130V214H86V197" marker-end="url(#bgph-head)" />
    <text class="edge-label" x="232" y="44">one /24</text>
    <text class="edge-label" x="282" y="166">two /25s</text>
    <text class="edge-label" x="540" y="97">packets</text>
    <text class="edge-label" x="236" y="234">longest match wins</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="44" rx="8" /><text x="86" y="42">victim AS</text></g>
    <g class="node node--call"><rect x="1" y="150" width="170" height="44" rx="8" /><text x="86" y="172">attacker AS</text></g>
    <g class="node node--muted"><rect x="300" y="85" width="170" height="44" rx="8" /><text x="385" y="107">transit router</text></g>
    <g class="node node--proc"><rect x="610" y="85" width="149" height="44" rx="8" /><text x="684" y="107">users</text></g>
  </svg>
  <figcaption>Dashed: route announcements. Solid: traffic, pulled to whoever announces the most specific prefix</figcaption>
</figure>

Mistakes and attacks look the same from outside:

| Year | Incident | What it shows |
|---|---|---|
| 2008 | Pakistan tried to block YouTube at home with a false route; it leaked worldwide and YouTube vanished for a few hours | a local censorship hack becomes global |
| 2010 | China Telecom announced over 100,000 invalid routes, briefly attracting about 15% of Internet addresses | accident or test, the effect is the same |
| 2016 | traffic from Canada to Korean government sites went via China for about six months | hijacks can be quiet and used for intelligence |
| 2018 | an ad-fraud ring announced and used US Air Force address blocks it had no right to; spammers steal idle space too | criminals rent or steal routes |
| 2018 | a hijack of Amazon's DNS addresses sent MyEtherWallet users to a fake site that stole cryptocurrency | hijack routes to hijack names |
| 2021 | Facebook withdrew its own routes in a maintenance error; its DNS vanished and services were down about six hours (see [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %})) | your own automation can cut you off |
| 2022 | attackers hijacked the prefix of a Korean CDN serving the KlaySwap exchange's JavaScript, served a malicious script and stole about $1.9 million in crypto | a route is part of your software supply chain |

The book's worst case is malware on thousands of routers announcing false routes and tearing up the routing fabric. Most routers now accept only a limited number of routes from each peer, so that would take many subverted routers. China and Russia have worked on making their national networks separable, which would let them attack others with less damage at home.

**Resilience** is hard to define or measure. Decentralisation let the Internet ride out hurricanes and 9/11, but traffic now concentrates on a few transit providers and the big CDNs and clouds (Google, Akamai, Cloudflare, AWS), which creates common-mode failures. Efficiency and resilience pull against each other, and mistrust between ISPs and governments makes regulation hard.

### Defences

| Defence | What it does | Limit |
|---|---|---|
| **prefix limits and filters** | accept only a set number of routes, and only expected prefixes (from routing registries), from each peer | registry data is often stale |
| **RPKI** with **route origin validation** (ROV) | the address holder signs a ROA, "AS X may originate prefix Y up to length Z"; routers drop announcements that contradict it | checks only the **origin**: an attacker who puts the right AS at the end of a forged path still gets through. Stops fat-finger mistakes, which cause most outages |
| **ASPA** | each AS publishes its legitimate upstream providers in the RPKI, so routers can spot impossible paths | being standardised at the IETF; early deployment |
| **BGPsec** | signs every hop of the path | standardised in 2017 but barely deployed: it needs every router to sign |
| **Peerlock** | big networks at an exchange agree which routes each will never announce | needs cooperation between peers |
| **MANRS** | an industry programme of routing hygiene: filtering, anti-spoofing, coordination, published contacts | voluntary |

> **Note:** RPKI adds a new dependency. When RIPE's certificate expired in February 2020 there was a short outage. Like any PKI, it makes routing more secure and a little more fragile.

## DNS: names on trust

The **Domain Name System** maps names to addresses through a hierarchy of root, top-level and authoritative servers, with caching resolvers at ISPs and on local networks (see [Naming rules]({{ site.baseurl }}{% link _sec/07-05-naming-rules.md %}) for the lookup chain, and [Name lookups]({{ site.baseurl }}{% link _modules/09-15-name-lookups.md %}) on Linux). It is now so distributed and fast that floods rarely bring it down, though the Mirai botnet's attack on the provider Dyn in 2016 took Twitter and others offline for hours.

**Hijacking** is more common, at every level:

| Who | How | Why |
|---|---|---|
| states | resolvers intercept and redirect queries | censorship |
| some ISPs | rewrite answers or web pages | to swap in their own ads |
| crooks | hack an ISP's resolver (**pharming**) or a registrar account | send customers of a bank to a phishing copy |
| crooks | a web page's script logs in to your home router with its default password and changes its DNS server (**drive-by pharming**) | every later lookup goes through them, so change the router password even if it's only reachable from inside |

### DNSSEC

**DNSSEC** adds signatures to DNS records, chained from the root down, so a resolver can check that an answer came from the domain's authoritative server unaltered. Uptake is patchy:

- US `.gov` domains must be signed, and most Swedish domains are, because the registry made signed domains cheaper.
- Some large firms don't sign because crypto makes the system more fragile: a broken key or expired signature makes the whole domain disappear.
- Others fear **zone walking**: signed "this name doesn't exist" answers let a competitor list every subdomain. **NSEC3** hashes the names to make this harder, but many providers never deployed it.
- Signed answers are big, so DDoS services use DNSSEC-signed domains as **amplifiers** (next module).

*Update:* by the mid-2020s about a third of users sat behind resolvers that validate DNSSEC, while only a few percent of `.com` domains were signed; a few country domains such as `.se`, `.nl` and `.cz` have most of theirs signed. In 2024 researchers found **KeyTrap**, a design flaw where one crafted signed answer could keep a validating resolver busy for hours; all major resolvers were patched. The 2008 Kaminsky cache-poisoning attack, which DNSSEC was meant to stop, was revived by a side channel in 2020 (SAD DNS), showing why random ports alone are not enough.

### Encrypted DNS

In 2020 the hot argument was **DNS over HTTPS** (DoH): the browser sends DNS queries encrypted inside HTTPS to a resolver it chooses, instead of in clear to the local one.

| For | Against |
|---|---|
| your ISP and local network can no longer read or rewrite your lookups | enterprise security watches DNS to catch malware calling its command-and-control servers and to block bad domains; DoH blinds it |
| harder for censors to tamper with | it moves a core network service into the application and to a few big resolvers, which may entrench the biggest firms |
| | the ISP still sees which addresses you connect to (unless you use Tor) |

Experts preferred **DNS over TLS** (DoT) on its own port, which networks can see and manage.

*Update:* both won. Firefox turned DoH on by default for US users in 2020 (it backs off if the network signals it should, or enterprise policy disables it); Chrome upgrades to DoH when your configured resolver supports it, and Windows 11 supports it natively; Android's "Private DNS" uses DoT, and DNS over QUIC was standardised in 2022. Enterprises mostly cope by managing endpoints and running their own encrypted resolvers. **Encrypted Client Hello**, now rolling out in browsers and CDNs, hides the site name in the TLS handshake too, which removes another thing networks used to watch.

> **Key idea:** BGP and DNS work on trust: routers believe their neighbours and resolvers believe their answers. RPKI and DNSSEC add signatures that catch most mistakes and some attacks, at the price of new ways to fail, and encrypted DNS trades network visibility for user privacy.

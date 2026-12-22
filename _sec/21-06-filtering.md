---
title: "Filtering"
order: 6
level: network-attack
summary: "How organisations defend networks today, the three kinds of filter, ingress versus egress, censorware and wiretaps as firewall cousins, and network architecture from the DMZ to zero trust."
topics: ["firewalls", "DMZ", "egress filtering", "zero trust"]
takeaways:
  - "A packet filter sees addresses and ports, a circuit gateway a whole TCP session, an application proxy the protocol itself."
  - "HTTPS blinds proxies, so filtering moves to endpoints; a TLS-intercepting firewall acts as a CA and often weakens connections."
  - "Egress filtering catches outbound spam, spoofed sources and data leaks, not only inbound attacks."
  - "Keep networks small and boxes simple, and offer something that works or users build back doors."
  - "Zero trust gives the internal network no privilege; it concentrates trust in the identity provider and the access proxy."
---

## From three tools to dozens

In 2008 the standard advice for defending a network had three parts: keep machines **patched and configured**, put up **firewalls** against known attacks, and run **intrusion detection** to catch what got through. The principles still hold, but the scale now forces automation. A large firm's defensive kit typically looks like this:

| Tool | Job |
|---|---|
| **endpoint agent** | reports what runs on each machine to a cloud console and pushes updates (today: **EDR**) |
| **vulnerability scanner** | keeps probing your own network for known holes |
| **boundary devices** | firewalls, a web proxy that filters URLs, proxies for critical applications |
| **remote access gateway** | lets staff in from home (a VPN or TLS gateway) |
| **device manager** (BYOD, MDM) | controls laptops and phones the firm doesn't own |
| **data leakage prevention** (DLP) | spots staff taking documents or code out |
| **threat intelligence** | feeds of bad domains, IP addresses and other **indicators of compromise** |
| **log analysis** (SIEM) | lets you go back and find when a compromise started and how far it spread |
| **orchestration** (SOAR) | automates the response, e.g. isolate a machine talking to a known command server |

Without integration you end up with a room of analysts copying lists of bad addresses from one tool into another.

**Patching everything** sounds simple but isn't. You need an accurate **inventory**, and a rigid registration process just makes people hide devices, so you also have to scan to see what is really there. Patches break applications, and the most critical systems often run on the oldest machines, because nobody dares to touch them.

The main way in is still **phishing**: a convincing link or attachment sent to the right person. The Snowden files showed the NSA picked out system administrators from traffic, researched them and sent tailored lures. Training helps a little, but good lures don't look suspicious and staff must click links to do their jobs, so blaming users is pointless (see [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %})). Firms reduce the risk technically: they open attachments in a cloud sandbox, give staff Chromebooks, iPads or Macs, and strip risky content at the mail filter.

## Firewalls, censorware and wiretaps

A **firewall** sits between a private network and the Internet and drops or rewrites traffic that might be harmful. The name comes from the bulkhead between a car's engine and its passengers.

The same machinery, a box that inspects a packet stream and filters or logs it, also does **censorship** and **lawful interception**. Products overlap: corporate filters block porn and even swearing, ISP filters for child abuse material or dissent may report users to the authorities, and banks must log all staff messages so regulators can investigate insider trading. Progress in one field carries over to the others.

> **Note:** an interception system is an attack surface. *Update:* in 2024 a Chinese state-linked group, named Salt Typhoon by Microsoft, was found to have broken into several major US telecom carriers and reached the systems they use for court-ordered wiretaps.

## Three kinds of filter

Filters differ by how far up the stack they look:

| Filter | Looks at | Good for | Weak against |
|---|---|---|---|
| **packet filter** | addresses and port numbers of each packet | anti-spoofing (only local source addresses leave, only foreign ones enter), blocklists of bad IPs, allowing only chosen ports; fast enough to run in router hardware | overlapping **fragments** that rewrite a header after the check; names that change address, such as **fast flux** phishing sites that move several times an hour |
| **circuit gateway** | a whole TCP session, reassembled | VPNs from firewall to firewall, DNS filtering, passing traffic on to the right proxy | anything bad *inside* the content |
| **application proxy** | the application protocol itself | mail filters against spam, web proxies that strip executables, active content and macros | it is a bottleneck, and **HTTPS** hides the content unless the proxy breaks TLS |

Packet filters are standard in routers and in Linux (see [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %})). With **software-defined networking** and cloud platforms they turn into access rules in a controller, such as a cloud **security group** attached to each virtual machine.

Application proxies lost much of their work as mail moved to webmail and the web moved to HTTPS. Certificate Transparency and browser checks make it hard to proxy TLS invisibly, so filtering moves to the **endpoint**.

> **Note:** a "next-generation firewall" that intercepts TLS must act as a CA for your staff. A 2017 study of interception products found that most of them weakened the connections they inspected, with old protocol versions, weak ciphers or poor certificate checks. If you inspect, check what the box does to TLS.

## Ingress and egress

Most firewalls filter **ingress** traffic: they face outwards and keep bad things out. **Egress** filtering watches what leaves:

- **Military mail guards** came first: they stop classified text going out in the clear (see [Guards & diodes]({{ site.baseurl }}{% link _sec/09-05-guards-and-diodes.md %})).
- **ISPs** began checking outgoing mail for spam around 2005, and many now drop packets with **spoofed source addresses** (source address validation, BCP 38). That pushed DDoS operators who use UDP reflection from botnets to rented servers in data centres.
- **Data leakage prevention** was the fastest-growing use by 2020: stopping documents, or software that phones home, from leaking sensitive material. Because nearly everything is HTTPS, DLP now mostly runs as software on endpoints, or in a cloud proxy that staff traffic is routed through.

## Network architecture

At one extreme, a firm that only wants to satisfy its auditors buys a simple filtering router. At the other, a defence contractor layers its defences:

<figure class="flow flow--layers" style="--w: 760px">
  <svg viewBox="0 0 760 376" role="img" aria-label="A layered network. Traffic from the Internet passes an edge packet filter into a demilitarized zone that holds a mail proxy, a web proxy and a VPN gateway. Those pass traffic through an inner application filter to separate intranet segments for finance, engineering and labs. A data diode lets data flow from engineering up into a classified network but never back down.">
    <defs><marker id="filt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="54" rx="10" />
    <rect class="band" x="0" y="68" width="760" height="54" rx="10" />
    <rect class="band" x="0" y="130" width="760" height="54" rx="10" />
    <rect class="band" x="0" y="192" width="760" height="54" rx="10" />
    <rect class="band" x="0" y="254" width="760" height="54" rx="10" />
    <rect class="band" x="0" y="316" width="760" height="54" rx="10" />
    <text class="band-label" x="16" y="33">Internet</text>
    <text class="band-label" x="16" y="95">Edge</text>
    <text class="band-label" x="16" y="157">DMZ</text>
    <text class="band-label" x="16" y="219">Inner filter</text>
    <text class="band-label" x="16" y="281">Intranet</text>
    <text class="band-label" x="16" y="343">High side</text>
    <path class="edge" d="M450 51V75" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 113L262 137" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 113V137" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 113L638 137" marker-end="url(#filt-head)" />
    <path class="edge" d="M260 175L400 199" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 175V199" marker-end="url(#filt-head)" />
    <path class="edge" d="M640 175L500 199" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 237L262 261" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 237V261" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 237L638 261" marker-end="url(#filt-head)" />
    <path class="edge" d="M450 299V323" marker-end="url(#filt-head)" />
    <path class="edge" d="M542 343H588" marker-end="url(#filt-head)" />
    <g class="node node--muted"><rect x="350" y="15" width="200" height="36" rx="8" /><text x="450" y="33">the Internet</text></g>
    <g class="node node--call"><rect x="330" y="77" width="240" height="36" rx="8" /><text x="450" y="95">packet filter</text></g>
    <g class="node node--proc"><rect x="170" y="139" width="180" height="36" rx="8" /><text x="260" y="157">mail proxy</text></g>
    <g class="node node--proc"><rect x="360" y="139" width="180" height="36" rx="8" /><text x="450" y="157">web proxy</text></g>
    <g class="node node--proc"><rect x="550" y="139" width="180" height="36" rx="8" /><text x="640" y="157">VPN gateway</text></g>
    <g class="node node--call"><rect x="330" y="201" width="240" height="36" rx="8" /><text x="450" y="219">application filter</text></g>
    <g class="node node--ok"><rect x="170" y="263" width="180" height="36" rx="8" /><text x="260" y="281">finance</text></g>
    <g class="node node--ok"><rect x="360" y="263" width="180" height="36" rx="8" /><text x="450" y="281">engineering</text></g>
    <g class="node node--ok"><rect x="550" y="263" width="180" height="36" rx="8" /><text x="640" y="281">labs</text></g>
    <g class="node node--call"><rect x="360" y="325" width="180" height="36" rx="8" /><text x="450" y="343">data diode</text></g>
    <g class="node node--muted"><rect x="590" y="325" width="140" height="36" rx="8" /><text x="660" y="343">classified</text></g>
  </svg>
  <figcaption>Each layer filters for the next; small segments keep a compromise local, and the diode lets data go up but never down</figcaption>
</figure>

The **screened subnet** or **DMZ** holds the servers and proxies that must talk to the outside. **Data diodes** separate networks at different clearance levels. Another approach is **more, smaller networks**: a university can firewall each department, since students, the finance office and the computer lab have different needs. A small network limits the damage from any break-in and gives its administrator a reason to defend it.

| Design issue | What to remember |
|---|---|
| **simplicity** | a firewall does few things, so it can be simple. With a mixed fleet, put the security on a few simple boxes; with a thousand identical PCs, lock down the configuration instead |
| **usability** | a filter that gets in the way breeds back doors, such as a cable modem under someone's desk. Offer a guest network so there is always something that works, and monitor the real network, not the policy |
| **arms race** | once only web traffic got through, everything from games to anonymity tools learned to look like web traffic. Today almost everything runs over HTTPS on port 443 |
| **deperimeterisation** | phones, cloud services and outsourcing make the perimeter hard to define. Parts of a firm you can't control (sales, the R&amp;D lab) may need a different architecture from those you must control (finance). And you can't secure the IoT gadgets staff plug in |
| **overblocking vs underblocking** | no filter is precise, so you pick a point on the ROC curve. A library porn filter either lets pictures through or blocks lawful speech, and vendors' filters tend to block sites that criticise them |
| **incentives** | an admin who looks after a hundred people they know, and who will clean up any mess personally, defends harder than one member of a large team |

## Zero trust

Google's **BeyondCorp** took deperimeterisation to its end: the internal network gets no privilege at all. Every application sits behind an Internet-facing **access proxy** that checks the user, the device and the policy on each request:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Zero trust access. A user on a managed device sends a request to an access proxy. The proxy asks the identity provider who the user is and the device inventory what state the device is in, applies the policy, and only then passes the request to the application. This happens on every request, wherever the user is.">
    <defs><marker id="zt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 122H283" marker-end="url(#zt-head)" />
    <path class="edge" d="M477 122H558" marker-end="url(#zt-head)" />
    <path class="edge" d="M275 52L345 100" marker-end="url(#zt-head)" />
    <path class="edge" d="M485 52L415 100" marker-end="url(#zt-head)" />
    <text class="edge-label" x="241" y="112">request</text>
    <text class="edge-label" x="517" y="112">allowed</text>
    <g class="node node--muted"><rect x="180" y="12" width="190" height="40" rx="8" /><text x="275" y="32">identity</text></g>
    <g class="node node--muted"><rect x="390" y="12" width="190" height="40" rx="8" /><text x="485" y="32">device state</text></g>
    <g class="node node--proc"><rect x="10" y="102" width="190" height="40" rx="8" /><text x="105" y="122">user + device</text></g>
    <g class="node node--call"><rect x="285" y="102" width="190" height="40" rx="8" /><text x="380" y="122">access proxy</text></g>
    <g class="node node--ok"><rect x="560" y="102" width="190" height="40" rx="8" /><text x="655" y="122">application</text></g>
  </svg>
  <figcaption>A per-application firewall that checks who and what is asking, on every request, from any network</figcaption>
</figure>

It needs a device inventory, an access control engine, tiers of sensitivity and good HR data to tie each person to their devices. Some perimeter defences stay, mainly against DDoS.

*Updates since 2020:*

- **NIST SP 800-207** (August 2020) defined zero trust architecture, and the US government ordered its agencies to move to it (OMB memo M-22-09, 2022). The pandemic's home working pushed many firms the same way (see [Vocabulary]({{ site.baseurl }}{% link _sec/01-04-vocabulary.md %}) on where the trust goes).
- Vendors sell it as **ZTNA** (zero trust network access, replacing the remote-access VPN) inside **SASE** (secure access service edge), where the firewall, web proxy and DLP run as a cloud service that all staff traffic passes through.
- **Microsegmentation** applies the "more, smaller networks" idea down to each workload: rules (or mutual TLS identities) say which service may talk to which, so an intruder on one machine can't simply scan the rest.

> **Note:** zero trust doesn't remove trust, it concentrates it. The identity provider and the access proxy become the crown jewels, and a stolen session token or a phished administrator still gets in.

## Censorware

National filters use all three layers. China's Great Firewall started with IP blocklists in router hardware and keyword filtering of mail and web pages. HTTPS defeated keyword filtering, so it now blocks services such as Gmail and Facebook outright. *Update:* it has since blocked the encrypted form of TLS's server name field (2020) and learned to detect and block fully encrypted proxy protocols (documented in 2023), which is why circumvention tools now try to look like ordinary TLS instead of random noise.

> **Key idea:** firewalls filter at the packet, session or application layer, and each layer trades speed against insight; HTTPS and mobile work have pushed filtering to endpoints and per-application proxies. Keep networks small, keep the boxes simple, and remember that the same box that protects you can censor or wiretap.

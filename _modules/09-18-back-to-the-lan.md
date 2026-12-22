---
title: "Back to the LAN"
order: 18
level: networking
summary: "The simple network again: one subnet, one router. A map of what the rest of this section adds to it."
topics: ["LAN", "router", "subnet"]
takeaways:
  - "A small network is one LAN, one subnet, and a router that is the hosts' default gateway."
  - "The router also hands out addresses (DHCP, SLAAC), translates private ones (NAT) and filters traffic (firewall)."
  - "ARP and NDP turn IP addresses into hardware addresses on the LAN."
---

## The picture so far

Earlier in this section you met the simplest useful network: one LAN, which is one subnet, and a router that joins it to the internet. The hosts use the router as their default gateway.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Three hosts on the subnet 10.23.2.0/24 connect to a router at 10.23.2.1. The router connects to the internet and also hands out addresses, translates addresses and filters traffic.">
    <path class="edge" d="M172 40L318 92M172 100H318M172 160L318 108" />
    <path class="edge" d="M462 100H588" />
    <text class="edge-label" x="525" y="90">uplink</text>
    <text class="edge-label" x="390" y="150">DHCP · NAT · firewall</text>
    <text class="edge-label" x="86" y="202">LAN 10.23.2.0/24</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">10.23.2.4</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="170" height="40" rx="8" /><text x="86" y="100">10.23.2.37</text></g>
    <g class="node node--proc"><rect x="1" y="140" width="170" height="40" rx="8" /><text x="86" y="160">10.23.2.132</text></g>
    <g class="node node--call"><rect x="320" y="78" width="140" height="44" rx="8" /><text x="390" y="100">10.23.2.1</text></g>
    <g class="node node--muted"><rect x="590" y="80" width="169" height="40" rx="8" /><text x="674" y="100">internet</text></g>
  </svg>
  <figcaption>The router does much more than pass packets along</figcaption>
</figure>

## What comes next

The rest of this section fills in the details of that picture, mostly for IPv4 (its addresses are easier to read), with IPv6 where it differs:

| Question | Module |
|---|---|
| How does a host get its address on its own? | [DHCP]({{ site.baseurl }}{% link _modules/09-19-dhcp.md %}), and [SLAAC]({{ site.baseurl }}{% link _modules/09-20-slaac.md %}) for IPv6 |
| How does a machine pass packets between networks? | [A Linux router]({{ site.baseurl }}{% link _modules/09-21-linux-router.md %}) |
| Which addresses should the LAN use? | [Private addresses]({{ site.baseurl }}{% link _modules/09-22-private-addresses.md %}) |
| How do private hosts reach the internet? | [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}) |
| What runs inside a home router? | [Router firmware]({{ site.baseurl }}{% link _modules/09-24-router-firmware.md %}) |
| How do you keep unwanted traffic out? | [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}) |
| How does an IP address become a hardware address? | [ARP & NDP]({{ site.baseurl }}{% link _modules/09-26-arp-and-ndp.md %}) |

> **Key idea:** a small network is one subnet behind one router, and that router also hands out addresses, translates them and filters traffic.

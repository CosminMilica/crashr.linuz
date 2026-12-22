---
title: "Why automate"
order: 13
level: networking
summary: "Why fixed settings applied once at boot no longer fit laptops, Wi-Fi and dynamic addresses."
topics: ["static IP", "DHCP", "network manager"]
takeaways:
  - "Most machines no longer have a static IP: IPv4 asks via DHCP and IPv6 hosts can configure themselves from router announcements."
  - "A boot script cannot pick an interface, join Wi-Fi, ask DHCP or react when the link drops."
  - "A network configuration manager is a service that watches events, configures interfaces by rules and takes user requests."
---

## Addresses that move

Setting the network once at boot works for machines whose settings never change, and many servers still do it. But most machines today don't have a **static** (fixed) IP address:

- With IPv4, the machine stores no address. It asks the local network for one, plus the other settings, each time it connects. That is **DHCP**, covered later in this section.
- With IPv6, hosts can largely configure themselves from what routers announce, also covered later in this section.

Most client programs don't care which address the machine has, as long as it works.

## Questions a boot script can't answer

Add Wi-Fi, with its network names, passwords and encryption, and the system has a lot to decide:

| Question | Example |
|---|---|
| Which interface should be used? | a laptop with both Ethernet and Wi-Fi |
| How should the physical link be set up? | scan for Wi-Fi networks, pick one, log in to it |
| Once linked, how is the internet layer set up? | ask DHCP for an address, accept router announcements |
| How does a user choose? | pick a Wi-Fi network without becoming root |
| What if the link is lost? | cable unplugged, walked out of range |

A script that runs once at boot can't keep answering these, and doing it all by hand is a chore.

## The answer: a service

The solution is a system service that watches the networks, configures the kernel's interfaces by rules that make sense to the user, and takes requests from ordinary users:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Events such as a cable being plugged in, a known Wi-Fi network coming into range, a link being lost and a user picking a Wi-Fi network all go to a network manager service, which sets up the kernel's interfaces.">
    <defs><marker id="auto-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 28L298 86" marker-end="url(#auto-head)" />
    <path class="edge" d="M202 76L298 95" marker-end="url(#auto-head)" />
    <path class="edge" d="M202 124L298 105" marker-end="url(#auto-head)" />
    <path class="edge" d="M202 172L298 114" marker-end="url(#auto-head)" />
    <path class="edge" d="M492 100H578" marker-end="url(#auto-head)" />
    <text class="edge-label" x="535" y="90">sets up</text>
    <g class="node node--muted"><rect x="10" y="10" width="190" height="36" rx="8" /><text x="105" y="28">cable plugged in</text></g>
    <g class="node node--muted"><rect x="10" y="58" width="190" height="36" rx="8" /><text x="105" y="76">Wi-Fi in range</text></g>
    <g class="node node--muted"><rect x="10" y="106" width="190" height="36" rx="8" /><text x="105" y="124">link lost</text></g>
    <g class="node node--muted"><rect x="10" y="154" width="190" height="36" rx="8" /><text x="105" y="172">user picks Wi-Fi</text></g>
    <g class="node node--proc"><rect x="300" y="72" width="190" height="56" rx="8" /><text x="395" y="100">network manager</text></g>
    <g class="node node--call"><rect x="580" y="80" width="170" height="40" rx="8" /><text x="665" y="100">kernel interfaces</text></g>
  </svg>
  <figcaption>A boot script runs once; a manager keeps listening and reconfigures whenever something changes</figcaption>
</figure>

These services are called network configuration managers. NetworkManager and systemd-networkd are covered later in this section.

> **Key idea:** modern networks change all the time, so a one-shot boot script isn't enough. A service that reacts to events and to users keeps the network configured.

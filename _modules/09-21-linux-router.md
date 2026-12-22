---
title: "A Linux router"
order: 21
level: networking
summary: "Join two subnets with a Linux machine: interfaces on each network, the routing table, and IP forwarding."
topics: ["ip_forward", "sysctl", "ip route"]
takeaways:
  - "A router is any computer with interfaces on several networks that passes packets between them."
  - "The kernel adds a route for each directly attached subnet once the interface addresses are set."
  - "By default the kernel drops packets not meant for itself; turn on routing with `sysctl -w net.ipv4.ip_forward=1`."
  - "Persist it in a file under `/etc/sysctl.d/` and load it with `sysctl --system`; IPv6 uses `net.ipv6.conf.all.forwarding`."
  - "Private addresses cannot get replies from the internet, so the router must also translate addresses."
---

## A router is just a computer

A **router** is a computer with an interface on more than one network that passes packets between them. Any Linux machine can do it. Take two LANs and one machine with three interfaces: one per LAN, plus an uplink to the internet.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Hosts A, B and C on subnet 10.23.2.0/24 and hosts D, E and F on subnet 192.168.45.0/24 all connect to one Linux router. The router has 10.23.2.1 on the first subnet, 192.168.45.1 on the second, and an uplink to the internet.">
    <path class="edge" d="M380 103V48" />
    <path class="edge" d="M172 80L288 120M172 130H288M172 180L288 140" />
    <path class="edge" d="M472 120L588 80M472 130H588M472 140L588 180" />
    <text class="edge-label" x="440" y="80">uplink</text>
    <text class="edge-label" x="326" y="176">10.23.2.1</text>
    <text class="edge-label" x="438" y="176">192.168.45.1</text>
    <text class="edge-label" x="86" y="222">10.23.2.0/24</text>
    <text class="edge-label" x="674" y="222">192.168.45.0/24</text>
    <g class="node node--muted"><rect x="305" y="6" width="150" height="40" rx="8" /><text x="380" y="26">internet</text></g>
    <g class="node node--call"><rect x="290" y="105" width="180" height="50" rx="8" /><text x="380" y="130">Linux router</text></g>
    <g class="node node--ok"><rect x="1" y="60" width="170" height="40" rx="8" /><text x="86" y="80">A 10.23.2.4</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="170" height="40" rx="8" /><text x="86" y="130">B 10.23.2.37</text></g>
    <g class="node node--proc"><rect x="1" y="160" width="170" height="40" rx="8" /><text x="86" y="180">C 10.23.2.132</text></g>
    <g class="node node--proc"><rect x="589" y="60" width="170" height="40" rx="8" /><text x="674" y="80">D 192.168.45.2</text></g>
    <g class="node node--ok"><rect x="589" y="110" width="170" height="40" rx="8" /><text x="674" y="130">E 192.168.45.61</text></g>
    <g class="node node--proc"><rect x="589" y="160" width="170" height="40" rx="8" /><text x="674" y="180">F 192.168.45.163</text></g>
  </svg>
  <figcaption>Each LAN uses the router's address on its side as the default gateway</figcaption>
</figure>

## The routing table

Once the router's two LAN addresses are set, the kernel adds a route for each subnet on its own:

```
# ip route show
10.23.2.0/24 dev enp1s0 proto kernel scope link src 10.23.2.1
192.168.45.0/24 dev enp2s0 proto kernel scope link src 192.168.45.1
```

Host A sends a packet for host E. E is not on A's subnet, so A gives it to its default gateway, `10.23.2.1`. The packet enters the router on `enp1s0`, the router finds `192.168.45.0/24` in its table, and sends it out on `enp2s0` to E.

## Turn on forwarding

By default the kernel drops packets that aren't addressed to the machine itself. Routing between interfaces is a kernel setting, **IP forwarding**:

```
# sysctl -w net.ipv4.ip_forward=1
# sysctl net.ipv4.ip_forward
net.ipv4.ip_forward = 1
```

It works at once, as long as the hosts use the router as their gateway. To keep it after a reboot, put the setting in a file under `/etc/sysctl.d/` and load it with `sysctl --system`:

```
# echo 'net.ipv4.ip_forward = 1' > /etc/sysctl.d/90-router.conf
```

IPv6 has its own switch: `net.ipv6.conf.all.forwarding = 1`.

## The catch

With the uplink connected, both LANs can now send packets toward the internet through the router. But addresses like `10.23.2.4` are **private**: the internet doesn't know how to send the replies back. The router must also translate addresses, which is what the next two modules cover: [Private addresses]({{ site.baseurl }}{% link _modules/09-22-private-addresses.md %}) and [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}).

> **Key idea:** a router is a machine with interfaces on several networks and IP forwarding turned on (`net.ipv4.ip_forward=1`). Its routing table says which interface leads to which subnet.

---
title: "Network hardware"
order: 6
level: network
summary: "Interfaces, controllers and the PCIe bus, switches and routers, and firewalls: where each can become the bottleneck."
topics: ["NIC", "PCIe", "switches", "conntrack"]
takeaways:
  - "A link is only as fast as its slowest part: port, controller, PCIe slot, switch, router or firewall."
  - "A dual-port 100 GbE card needs PCIe 4.0 x16 to run both ports flat out; `lspci -vv` `LnkSta` shows the real link."
  - "Switches and routers share CPU and buffers across all ports; rate transitions like 25 to 1 Gbit/s need buffering but not too much."
  - "A stateful firewall tracks every connection, and a full conntrack table drops new packets (`nf_conntrack: table full`)."
  - "You cannot see inside the network, so bring the network team data such as RTTs and retransmit counts, not suspicions."
---

You may not manage the network hardware yourself, but you need to know where it can limit you.

## Interfaces

Physical interfaces send and receive frames and handle the signaling (electrical, optical or radio) and transmission errors. Each type has a maximum bandwidth, and faster costs more.

| Ethernet | Typical use |
|---|---|
| 1 GbE | desktops, management ports |
| 10 GbE, 25 GbE | servers and cloud instances |
| 100 GbE | busy servers, storage, links between switches |
| 200, 400, 800 GbE | data center backbones (800 GbE was standardized in 2024) |

Utilization is throughput over the **negotiated** speed, per direction (see [Buffers & limits]({{ site.baseurl }}{% link _perf/10-04-buffers-and-limits.md %})). Wireless links also suffer from weak signal and interference, so their real bandwidth changes from minute to minute. The basics of Ethernet frames are in [Ethernet & MAC]({{ site.baseurl }}{% link _modules/09-09-ethernet.md %}).

## Controllers and the bus

The controller on the NIC is a processor, and the NIC talks to the system over an I/O bus, usually PCIe. Either one can cap throughput or packet rate below what the ports promise:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="Two 100 gigabit ports feed one controller, which can carry up to 200 gigabits per second. The controller sits in a PCIe 3.0 x16 slot that moves about 126 gigabits per second to the CPUs and memory, so the slot is the bottleneck.">
    <defs><marker id="nhw-pcie-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30L228 60" marker-end="url(#nhw-pcie-head)" />
    <path class="edge" d="M151 110L228 80" marker-end="url(#nhw-pcie-head)" />
    <path class="edge" d="M360 70H408" marker-end="url(#nhw-pcie-head)" />
    <path class="edge" d="M560 70H598" marker-end="url(#nhw-pcie-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">port 0: 100G</text></g>
    <g class="node node--ok"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">port 1: 100G</text></g>
    <g class="node node--proc"><rect x="230" y="50" width="130" height="40" rx="8" /><text x="295" y="70">controller</text></g>
    <g class="node node--call"><rect x="410" y="50" width="150" height="40" rx="8" /><text x="485" y="70">PCIe 3.0 x16</text></g>
    <g class="node node--muted"><rect x="600" y="50" width="119" height="40" rx="8" /><text x="659" y="70">CPU, RAM</text></g>
    <text class="edge-label" x="295" y="114">up to 200 Gbit/s</text>
    <text class="edge-label" x="485" y="114">~126 Gbit/s</text>
  </svg>
  <figcaption>Both ports can't run at line rate together: the slot is the limit</figcaption>
</figure>

A PCIe 3.0 lane moves about 7.9 Gbit/s, so a x16 slot carries about 126 Gbit/s each way. A dual-port 100 GbE card needs PCIe 4.0 x16 (about 252 Gbit/s) to drive both ports at full speed. `lspci -vv` shows a card's link under `LnkSta`; a card running at a lower speed or width than it supports (`downgraded`) is a common surprise.

## Switches and routers

| Device | Job | How it can hurt |
|---|---|---|
| **switch** | gives each pair of hosts on a network its own path, so they don't interfere | its CPU, buffers and backplane are shared by all ports, and can saturate under load |
| **router** | moves packets between networks, using routing tables that update by themselves | the path can change at any time, and packets on different paths can arrive out of order, which TCP handles poorly |

Old shared Ethernet (hubs, coax) had **collisions**: hosts talking at once, backing off and retrying. Switches ended that. Collision counters still exist in tools; on a switched network a non-zero count means a duplex mismatch or bad wiring.

Switches and routers are also where **rate transitions** happen: a 25 Gbit/s link feeding a 1 Gbit/s link. Some buffering is needed there to avoid drops, but too much brings bufferbloat. Better queue management in the device helps, and so does **pacing** at the sending host, which spreads packets out instead of sending bursts.

Since you can't see inside the network, it is easy to blame "heavy traffic on some router". Network teams answer with their own monitoring of every device on the path, so bring them data, such as RTTs and retransmit counts, not suspicions.

## Firewalls

Firewalls let through only the traffic their rules allow. They exist as appliances and as kernel software (netfilter: nftables and iptables, see [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %})).

A **stateful** firewall tracks every connection, which costs memory and CPU per connection. A flood of new connections, from an attack or just a burst of outgoing calls, can fill the table. In Linux, connection tracking (**conntrack**) then drops new packets:

```
# dmesg | grep conntrack
[812344.106221] nf_conntrack: nf_conntrack: table full, dropping packet
# sysctl net.netfilter.nf_conntrack_count net.netfilter.nf_conntrack_max
net.netfilter.nf_conntrack_count = 262144
net.netfilter.nf_conntrack_max = 262144
```

| Point | Detail |
|---|---|
| tools | every firewall product has its own; check its documentation |
| BPF and XDP | firewalls and DDoS filters built on BPF run on ordinary servers at very high packet rates |
| testing | a benchmark between two hosts may need firewall rules opened first, so plan that with your security team |

## Others

Hubs, bridges, repeaters and modems can still turn up, and each can drop or delay packets. In the cloud, the virtual NIC and the hypervisor's network path take their place, with their own limits.

> **Key idea:** a link is only as fast as the slowest part on its path: port, controller, PCIe slot, switch, router or firewall. Check the negotiated speeds and bus widths you can see, and bring numbers when you suspect the parts you can't.

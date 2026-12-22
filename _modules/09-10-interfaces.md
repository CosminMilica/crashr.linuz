---
title: "Interfaces"
order: 10
level: networking
summary: "Kernel network interfaces link IP settings to hardware: their names, and how to read them in ip address show."
topics: ["enp3s0", "ip link", "UP", "ethtool"]
takeaways:
  - "A network interface joins internet-layer settings (addresses) to a physical device (driver and MAC)."
  - "Predictable names tell you the hardware: `en...` Ethernet, `wl...` wireless, `eno1` onboard, `enp3s0` PCI location, `lo` loopback."
  - "In `ip address show`, `UP` means switched on while `LOWER_UP` means the physical link works."
  - "`ip` shows the software side of an interface, `ethtool` the hardware side such as speed, duplex and link detected."
---

## The link between layers

The internet layer must stay independent of the hardware, yet it has to send data through some device. The kernel joins the two with a **network interface**. Configuring an interface means attaching internet-layer settings (addresses) to a physical device (driver and MAC address):

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Internet layer</span><span class="stack-mode">software side</span></div>
    <ul><li>192.168.1.10/24</li><li>2001:db8:5:1:...:5d16/64</li><li>routes</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Network interface enp3s0</span><span class="stack-mode">kernel</span></div>
    <ul><li>name and index</li><li>UP or DOWN</li><li>MTU</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Physical layer</span><span class="stack-mode">hardware side</span></div>
    <ul><li>driver</li><li>MAC 3c:52:82:4a:1e:07</li><li>cable or radio</li></ul>
  </div>
  <figcaption>The interface is where IP settings meet a device</figcaption>
</figure>

## Interface names

Names hint at the hardware underneath. The kernel first calls devices `eth0`, `wlan0` and so on, in the order it finds them. On most systems with systemd, udev (see [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %})) renames them early in boot to **predictable names**, which stay the same across reboots and hardware changes:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>en</code><small>Ethernet</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>p3</code><small>PCI bus 3</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>s0</code><small>slot 0</small></span>
  </div>
  <figcaption>enp3s0: an Ethernet card at PCI bus 3, slot 0</figcaption>
</figure>

| Name | Meaning |
|---|---|
| `en...` / `wl...` / `ww...` | Ethernet / wireless LAN / mobile broadband (WWAN) |
| `eno1` | onboard device number 1 |
| `ens33` | hot-plug slot 33 (common in virtual machines) |
| `enp3s0`, `wlp2s0` | by PCI location |
| `lo` | the loopback interface, never renamed |
| `docker0`, `veth...`, `br0`, `wg0` | virtual interfaces created by software |

## Reading the interface

`ip address show` groups its output by interface:

```
2: enp3s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 3c:52:82:4a:1e:07 brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.10/24 brd 192.168.1.255 scope global dynamic noprefixroute enp3s0
       valid_lft 85919sec preferred_lft 85919sec
    inet6 2001:db8:5:1:a4c1:7e3f:9b20:5d16/64 scope global dynamic noprefixroute
       valid_lft 86207sec preferred_lft 14207sec
    inet6 fe80::6f2a:31c8:e04b:9d71/64 scope link noprefixroute
       valid_lft forever preferred_lft forever
```

| Part | Meaning |
|---|---|
| `2:` | the interface number. Number 1 is almost always the loopback `lo` (covered later in this section) |
| `UP` | the interface is switched on |
| `LOWER_UP` | the physical link works: cable plugged in, or Wi-Fi connected |
| `mtu 1500` | the largest packet the link carries, in bytes |
| `link/ether` | the MAC address (physical layer) |
| `inet`, `inet6` | IPv4 and IPv6 addresses (internet layer) |

`ip link show` lists the same interfaces without the addresses, and `ip -s link` adds traffic and error counters.

`ip` is made for the software side. For the hardware behind an interface, such as link speed, duplex and whether a cable is detected, use `ethtool`:

```
# ethtool enp3s0
--snip--
	Speed: 1000Mb/s
	Duplex: Full
	Link detected: yes
```

Wireless interfaces have their own tools, covered later in this section.

> **Key idea:** a network interface is the kernel's meeting point between an IP configuration and a device. `ip` shows the software side, `ethtool` the hardware side.

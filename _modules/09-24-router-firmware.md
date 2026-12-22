---
title: "Router firmware"
order: 24
level: networking
summary: "Most home routers run Linux. What is inside one, and why people replace the vendor's firmware with OpenWrt."
topics: ["OpenWrt", "BusyBox", "firmware"]
takeaways:
  - "Most home routers are small boxes running Linux, which already had routing, NAT and firewalling."
  - "OpenWrt is a Linux distribution for routers that gives security fixes, stability and features after the vendor gives up."
  - "Check that your exact model and hardware revision are supported before flashing, or the device may not boot."
  - "On OpenWrt, BusyBox provides the commands, `procd` is init, `dropbear` is SSH and `uci` edits `/etc/config/`."
---

## Linux in a box

Early broadband users often turned a spare PC into a NAT router. Vendors soon sold small boxes that did the same job, and most of them run Linux: the kernel already had routing, NAT and firewalling, so they added drivers, stripped user space down to the essentials, and put a web page on top.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">User space</span><span class="stack-mode">small</span></div>
    <ul><li>web admin page</li><li>DHCP and DNS (dnsmasq)</li><li>BusyBox shell and tools</li><li>simple init</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Linux kernel</span><span class="stack-mode">the real work</span></div>
    <ul><li>routing and forwarding</li><li>NAT</li><li>firewall</li><li>Wi-Fi and switch drivers</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>small CPU (SoC)</li><li>flash storage</li><li>Ethernet ports</li><li>radios</li></ul>
  </div>
  <figcaption>A home router is a small Linux system built around the kernel's network features</figcaption>
</figure>

## OpenWrt

Because the Linux kernel is under the GPL, one vendor (Linksys) had to publish its router source code. That started **OpenWrt**, a Linux distribution for routers that you can install in place of the vendor's firmware.

| Reason | What you get |
|---|---|
| updates | security fixes for years after the vendor gives up on a model |
| stability | often better than the original firmware, especially on older devices |
| features | VPNs, VLANs, guest networks, wireless bridging with any brand of hardware |
| openness | a real Linux system you can log in to and inspect |

> **Note:** check that your exact model and hardware revision are supported before flashing. The wrong image can leave the device unable to boot.

## What feels different

Most of this course still applies, with a few changes made to fit in a few megabytes of flash:

| Thing | On a router |
|---|---|
| commands | **BusyBox**: one small program that acts as `sh`, `ls`, `grep`, `cat` and many more, through links to it |
| init | a minimal init (`procd` on OpenWrt), not systemd |
| logging in | SSH as root (with the small `dropbear` server), or the web page |
| configuration | OpenWrt keeps settings in `/etc/config/` and edits them with `uci` or the LuCI web page |

```
root@OpenWrt:~# ls -l /bin/ls
lrwxrwxrwx    1 root     root             7 Mar  4 09:12 /bin/ls -> busybox
root@OpenWrt:~# uci show network.lan
network.lan=interface
network.lan.device='br-lan'
network.lan.proto='static'
network.lan.ipaddr='192.168.1.1'
network.lan.netmask='255.255.255.0'
```

> **Key idea:** a home router is an embedded Linux system: the kernel routes, translates and filters, and a tiny user space (BusyBox, a DHCP and DNS server, a web page) manages it. OpenWrt lets you replace the vendor's version with an open one.

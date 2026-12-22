---
title: "NetworkManager"
order: 14
level: networking
summary: "The daemon that picks a network, configures it and keeps it up. nmcli, connection profiles, and where systemd-networkd and Netplan fit."
topics: ["NetworkManager", "nmcli", "systemd-networkd", "netplan"]
takeaways:
  - "A manager is a daemon that reconfigures the network as things change: NetworkManager on desktops, systemd-networkd on servers."
  - "NetworkManager keeps devices and connections, and a connection is a saved profile, not a TCP connection."
  - "It prefers a cable, then known Wi-Fi by priority and recency, and keeps it until it drops or a better one appears."
  - "`nmcli device status`, `connection show` and `connection up NAME` do the daily work; `connection modify` sets fixed IPs."
  - "Profiles live as keyfiles in `/etc/NetworkManager/system-connections/`; mark an interface unmanaged to configure it by hand."
---

## Why a manager

Cables get plugged in and out, Wi-Fi networks come and go, and addresses come from the network, not from a file. Boot scripts can't keep up with that. A **network configuration manager** is a daemon that watches the hardware and the user, and reconfigures the network by a set of rules.

| Manager | Where you find it |
|---|---|
| **NetworkManager** | desktops and laptops; also servers on Fedora, RHEL and their relatives |
| **systemd-networkd** | servers, VMs and containers with a fixed setup (Ubuntu Server uses it) |
| netifd, ConnMan, ... | routers and other small devices |

This module covers NetworkManager, the one you meet most often.

## How it works

NetworkManager starts at boot and does not need a desktop. It keeps two lists:

| List | What it holds |
|---|---|
| **devices** | the network interfaces the kernel reports, kept up to date through udev |
| **connections** | saved **profiles**: a device type plus settings (Wi-Fi name and password, DHCP or fixed addresses, DNS) |

A NetworkManager "connection" is a profile, not a TCP connection. To bring one up, NetworkManager does part of the work itself and hands the rest to helpers:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="NetworkManager gets device events from the kernel and udev, and requests from nmcli or the desktop applet over D-Bus. It reads its saved connection profiles, then sets addresses and routes in the kernel, runs a DHCP client and drives wpa_supplicant for Wi-Fi.">
    <defs><marker id="nm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 44L288 72" marker-end="url(#nm-head)" />
    <path class="edge" d="M172 116L288 88" marker-end="url(#nm-head)" />
    <path class="edge" d="M380 158V102" marker-end="url(#nm-head)" />
    <path class="edge" d="M472 72L588 34" marker-end="url(#nm-head)" />
    <path class="edge" d="M472 80L588 100" marker-end="url(#nm-head)" />
    <path class="edge" d="M472 88L588 166" marker-end="url(#nm-head)" />
    <text class="edge-label" x="224" y="44">devices</text>
    <text class="edge-label" x="216" y="134">D-Bus</text>
    <text class="edge-label" x="412" y="134">reads</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">kernel, udev</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="170" height="40" rx="8" /><text x="86" y="120">nmcli, applet</text></g>
    <g class="node node--proc"><rect x="290" y="60" width="180" height="40" rx="8" /><text x="380" y="80">NetworkManager</text></g>
    <g class="node node--muted"><rect x="280" y="160" width="200" height="40" rx="8" /><text x="380" y="180">connection profiles</text></g>
    <g class="node node--call"><rect x="590" y="10" width="169" height="40" rx="8" /><text x="674" y="30">address, routes</text></g>
    <g class="node node--ok"><rect x="590" y="80" width="169" height="40" rx="8" /><text x="674" y="100">DHCP client</text></g>
    <g class="node node--ok"><rect x="590" y="150" width="169" height="40" rx="8" /><text x="674" y="170">wpa_supplicant</text></g>
  </svg>
  <figcaption>Events and requests come in, kernel settings and helper programs go out</figcaption>
</figure>

When it has to choose a network on its own:

1. A cable is plugged in: use the wired connection.
2. No cable: scan for Wi-Fi and try networks you have joined before.
3. Several known networks in range: take the one with the highest priority, then the one used most recently.

It keeps that connection until it drops, a better one appears (you plug in a cable while on Wi-Fi), or you pick another one.

## nmcli

Most people use the applet in the corner of the desktop. From a shell, use `nmcli` (or `nmtui` for a text menu). With no arguments it prints a summary, a bit like `ip` with more detail:

```
$ nmcli
enp0s31f6: connected to Wired connection 1
        "Intel Ethernet I219-V"
        ethernet (e1000e), 3C:52:82:4D:10:7E, hw, mtu 1500
        ip4 default
        inet4 10.23.2.4/24
        route4 default via 10.23.2.1 metric 100

lo: connected (externally) to lo
        "lo"
        loopback (unknown), 00:00:00:00:00:00, sw, mtu 65536
```

| Command | What it does |
|---|---|
| `nmcli device status` | every device and its state |
| `nmcli connection show` | saved profiles; add `--active` for the ones in use |
| `nmcli device wifi list` | Wi-Fi networks in range |
| `nmcli device wifi connect NAME --ask` | join a network, asking for the password |
| `nmcli connection up NAME` / `down NAME` | turn a profile on / off |
| `nm-online` | exits with 0 when the network is up, handy in scripts |

To give a profile a fixed address instead of DHCP, change it and bring it up again:

```
# nmcli connection modify "Wired connection 1" ipv4.method manual \
    ipv4.addresses 10.23.2.4/24 ipv4.gateway 10.23.2.1 ipv4.dns 10.23.2.1
# nmcli connection up "Wired connection 1"
```

`man nmcli-examples` has many more recipes.

## Configuration files

| Path | What it holds |
|---|---|
| `/etc/NetworkManager/NetworkManager.conf` | general settings in `.ini` style (`[main]`, `[keyfile]` ...). Rarely changed |
| `/etc/NetworkManager/conf.d/` | drop-in files that add to it |
| `/etc/NetworkManager/system-connections/` | one **keyfile** per saved profile, Wi-Fi passwords included (root only) |
| `/etc/NetworkManager/dispatcher.d/` | scripts run with `up` or `down` when an interface changes state |

Older setups used plug-ins to read the distribution's own files (`ifupdown` on Debian, `ifcfg-rh` on Red Hat). Current releases store profiles as keyfiles. Recent Ubuntu releases save them as Netplan files instead (below).

To make NetworkManager leave an interface alone, for example one you configure by hand:

```
[keyfile]
unmanaged-devices=interface-name:enp2s0;mac:3c:52:82:4d:10:7f
```

For a quick test, `nmcli device set enp2s0 managed no` does the same until the next reboot.

## systemd-networkd and Netplan

**systemd-networkd** is simpler and has no applet. Each `.network` file in `/etc/systemd/network/` matches interfaces and says how to set them up; `networkctl` shows the result:

```
[Match]
Name=enp0s31f6

[Network]
DHCP=yes
```

**Netplan** (Ubuntu) doesn't manage anything itself. You describe the network once in YAML under `/etc/netplan/`, and Netplan writes the configuration for the manager that does the work:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 110" role="img" aria-label="Netplan reads YAML files in /etc/netplan and generates configuration for either NetworkManager or systemd-networkd.">
    <defs><marker id="netplan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M212 50L418 30" marker-end="url(#netplan-head)" />
    <path class="edge" d="M212 60L418 80" marker-end="url(#netplan-head)" />
    <text class="edge-label" x="315" y="62">netplan apply</text>
    <g class="node node--proc"><rect x="1" y="35" width="210" height="40" rx="8" /><text x="106" y="55">/etc/netplan/*.yaml</text></g>
    <g class="node node--muted"><rect x="420" y="10" width="219" height="40" rx="8" /><text x="529" y="30">NetworkManager</text></g>
    <g class="node node--muted"><rect x="420" y="60" width="219" height="40" rx="8" /><text x="529" y="80">systemd-networkd</text></g>
  </svg>
  <figcaption>The renderer line in the YAML picks which manager gets the config</figcaption>
</figure>

```
network:
  version: 2
  renderer: networkd
  ethernets:
    enp0s31f6:
      dhcp4: true
```

> **Note:** on a remote machine, use `netplan try` instead of `netplan apply`. It rolls the change back unless you confirm it within two minutes, so a typo can't lock you out.

> **Key idea:** a network manager turns "which network, with which settings" into kernel configuration, and keeps doing it as things change. On desktops that is NetworkManager, driven with `nmcli`.

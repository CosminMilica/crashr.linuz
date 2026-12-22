---
title: "Config at boot"
order: 12
level: networking
summary: "How network settings get applied at boot, why every distribution does it differently, and what Netplan unifies."
topics: ["ifup", "Netplan", "/etc/netplan"]
takeaways:
  - "Permanent network settings live in distribution-specific files, such as `/etc/netplan/*.yaml` or `/etc/systemd/network/*.network`."
  - "Many formats exist because each network manager solves the whole problem its own way."
  - "Netplan is only a YAML format translated into files for systemd-networkd or NetworkManager."
  - "On a remote machine use `netplan try`, which rolls back after 120 seconds unless you confirm; `netplan apply` is permanent."
  - "Set the gateway with a `routes:` entry using `to: default`, since `gateway4:` is deprecated."
---

## From scripts to config files

The classic way to make network settings permanent was to have init run a script at boot that ran the same `ip` commands you would type by hand.

Many tools have tried to standardize this with configuration files. `ifup` and `ifdown` are the best known: a boot script runs `ifup eth0` and the tool runs the right commands for that interface. The catch is that each distribution wrote its own `ifup`, with its own file format.

Where you will find the configuration today:

| System | Files | Read by |
|---|---|---|
| Debian, classic setup | `/etc/network/interfaces` | `ifup` / `ifdown` (ifupdown) |
| Ubuntu | `/etc/netplan/*.yaml` | Netplan, which hands it to systemd-networkd or NetworkManager |
| Fedora, RHEL | `/etc/NetworkManager/system-connections/` | NetworkManager (the older `ifcfg-*` files are being phased out) |
| any systemd system | `/etc/systemd/network/*.network` | systemd-networkd |

## Why so many?

- Network settings span several layers, so the work is spread over kernel parts and user-space tools written by different people.
- Linux tools generally don't share configuration files: a change made for one tool could break another.
- So several network managers each solve the whole problem their own way, and each tends to fit one kind of machine: a tool made for laptops may not suit a server.

## Netplan

**Netplan** doesn't manage the network itself. It is a common configuration format plus a tool that turns it into the files of an existing network manager. Its files are YAML, in `/etc/netplan`:

```yaml
network:
  version: 2
  renderer: networkd
  ethernets:
    enp3s0:
      addresses: [192.168.1.10/24]
      routes:
        - to: default
          via: 192.168.1.1
      nameservers:
        addresses: [192.168.1.1]
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="The YAML files in /etc/netplan go into netplan, which generates configuration for either systemd-networkd or NetworkManager. That manager then sets up the kernel's interfaces.">
    <defs><marker id="netplan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 70H218" marker-end="url(#netplan-head)" />
    <path class="edge" d="M342 62L398 34" marker-end="url(#netplan-head)" />
    <path class="edge" d="M342 78L398 106" marker-end="url(#netplan-head)" />
    <path class="edge" d="M582 34L628 62" marker-end="url(#netplan-head)" />
    <path class="edge" d="M582 106L628 78" marker-end="url(#netplan-head)" />
    <g class="node node--proc"><rect x="10" y="50" width="150" height="40" rx="8" /><text x="85" y="70">/etc/netplan</text></g>
    <g class="node node--proc"><rect x="220" y="50" width="120" height="40" rx="8" /><text x="280" y="70">netplan</text></g>
    <g class="node node--call"><rect x="400" y="10" width="180" height="40" rx="8" /><text x="490" y="30">systemd-networkd</text></g>
    <g class="node node--call"><rect x="400" y="90" width="180" height="40" rx="8" /><text x="490" y="110">NetworkManager</text></g>
    <g class="node node--ok"><rect x="630" y="50" width="120" height="40" rx="8" /><text x="690" y="70">enp3s0</text></g>
  </svg>
  <figcaption>Netplan only translates; the <code>renderer</code> line picks which manager does the work</figcaption>
</figure>

Run these as root:

| Command | What it does |
|---|---|
| `netplan try` | applies the files, and rolls back after 120 seconds unless you confirm. Safe on a remote machine |
| `netplan apply` | applies the files for good |
| `netplan generate` | only writes the files for the chosen manager |

> **Note:** older guides set the gateway with `gateway4:`. That key is deprecated; use a `routes:` entry with `to: default` as above.

Network configuration managers, the programs that do the real work, are covered later in this section.

> **Key idea:** boot-time network settings live in files whose format depends on the distribution and the manager. Netplan puts one YAML format on top and translates it for the manager that runs.

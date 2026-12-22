---
title: "Manual setup"
order: 11
level: networking
summary: "The four steps that connect a machine, and how to add addresses and routes by hand with ip."
topics: ["ip address add", "ip route add", "ip link set"]
takeaways:
  - "A working connection needs four steps: driver, link setup, addresses and routes."
  - "By hand: `ip link set DEV up`, `ip address add ADDR/PREFIX dev DEV`, then `ip route add default via GW dev DEV`."
  - "Adding an address also creates the route to its subnet, and the gateway must be on a subnet you are attached to."
  - "Manual changes live only in the kernel, vanish at reboot and a network manager may undo them."
  - "Delete a route by naming only its destination, for example `ip route del 192.168.50.0/24`."
---

## Four steps to a working network

To connect a Linux machine, you, or a program doing it for you, go through four steps:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 64" role="img" aria-label="Four steps in order: the driver, physical link setup, IP addresses, then routes.">
    <defs><marker id="manual-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 32H200" marker-end="url(#manual-head)" />
    <path class="edge" d="M366 32H394" marker-end="url(#manual-head)" />
    <path class="edge" d="M560 32H588" marker-end="url(#manual-head)" />
    <g class="node node--muted"><rect x="10" y="12" width="160" height="40" rx="8" /><text x="90" y="32">1 driver</text></g>
    <g class="node node--muted"><rect x="204" y="12" width="160" height="40" rx="8" /><text x="284" y="32">2 link setup</text></g>
    <g class="node node--call"><rect x="398" y="12" width="160" height="40" rx="8" /><text x="478" y="32">3 addresses</text></g>
    <g class="node node--ok"><rect x="592" y="12" width="160" height="40" rx="8" /><text x="672" y="32">4 routes</text></g>
  </svg>
  <figcaption>From hardware up to the internet layer</figcaption>
</figure>

| Step | What happens | Usually done by |
|---|---|---|
| 1. driver | the kernel has a driver for the network hardware. The interface then shows up in `ip address show`, even unconfigured | the kernel |
| 2. link setup | extra physical-layer setup, such as choosing a Wi-Fi network and its password | a Wi-Fi tool or network manager |
| 3. addresses | IP addresses and subnets are assigned to the interface, joining the driver to the internet layer | `ip address add` |
| 4. routes | extra routes are added, most importantly the default gateway | `ip route add` |

On old wired machines the kernel did step 1, step 2 didn't exist, and `ifconfig` and `route` did the rest.

## By hand with ip

Configuring by hand is rarely needed and easy to get wrong. Do it to experiment or debug; for a lasting setup, use configuration files (next module).

```
# ip link set enp3s0 up
# ip address add 192.168.1.10/24 dev enp3s0
# ip route add default via 192.168.1.1 dev enp3s0
```

| Command | What it does |
|---|---|
| `ip link set dev up` / `down` | switches the interface on or off |
| `ip address add addr/prefix dev dev` | adds an address and subnet; this also creates the route to that subnet |
| `ip address del addr/prefix dev dev` | removes it |
| `ip route add default via gw dev dev` | sets the default gateway. `gw` must be on a subnet you are directly attached to |
| `ip route del default` | removes the default gateway |

IPv6 works the same way, with a few extra options; see the `ip-address(8)` manual page.

> **Note:** these changes live only in the kernel. They vanish at reboot, and a running network manager may undo them at any moment.

## Extra routes

Other routes can take precedence over the default gateway. Say host `192.168.1.44` is also a router to `192.168.50.0/24`:

```
# ip route add 192.168.50.0/24 via 192.168.1.44
# ip route del 192.168.50.0/24
```

To delete a route you only name the destination, not the router.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 118" role="img" aria-label="Host 192.168.1.10 sends packets for 192.168.50.0/24 to the router 192.168.1.44, which delivers them. The hosts on 192.168.50.0/24 also need a route back to 192.168.1.0/24.">
    <defs><marker id="extra-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 40H298" marker-end="url(#extra-head)" />
    <path class="edge" d="M452 40H578" marker-end="url(#extra-head)" />
    <path class="edge" d="M665 62V105H85V62" marker-end="url(#extra-head)" />
    <text class="edge-label" x="378" y="96">replies need a route back</text>
    <g class="node node--proc"><rect x="10" y="20" width="150" height="40" rx="8" /><text x="85" y="40">192.168.1.10</text></g>
    <g class="node node--call"><rect x="300" y="20" width="150" height="40" rx="8" /><text x="375" y="40">192.168.1.44</text></g>
    <g class="node node--muted"><rect x="580" y="20" width="170" height="40" rx="8" /><text x="665" y="40">192.168.50.0/24</text></g>
  </svg>
  <figcaption>A route only covers one direction. Without a route back, the replies never arrive</figcaption>
</figure>

> **Note:** keep routing simple. Ideally every host needs only a default route, and the routers acting as default gateways handle the routing between local subnets (routers are covered later in this section).

> **Key idea:** a working connection needs a driver, a link, an address and routes. `ip address add` and `ip route add` do the last two by hand, but only until the next reboot.

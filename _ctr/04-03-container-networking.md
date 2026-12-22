---
title: "Container networking"
order: 3
level: running-containers
summary: "The default bridge lets every container talk to every other one: user-defined networks, published ports bound to one address, internal networks and egress control."
topics: ["bridge", "published ports", "egress", "--network"]
takeaways:
  - "The default bridge is flat: every container can reach every other on any port, and `EXPOSE` is documentation only."
  - "Use user-defined networks, `--internal` for no egress, and `--network none` for jobs that need no network."
  - "`-p 8080:80` binds all host addresses; use `-p 127.0.0.1:18090:8080` and skip `-p` for databases."
  - "Docker's own firewall chains run before `ufw`; put host rules in the `DOCKER-USER` chain."
  - "Egress is the forgotten half: block the metadata address `169.254.169.254` and filter outbound traffic."
---

## What the default gives you

On a Docker host the default network is the **bridge** `docker0`. Every container gets an address on it, and all of them can reach each other on any port, whether or not you published or exposed anything. `EXPOSE` and `--expose` are documentation only. Older guides showed this with `netcat`, and it is still true. Checked on current Docker:

```
$ docker run -d --name srv alpine:3 nc -l -p 5001
$ IP=$(docker inspect -f '{% raw %}{{.NetworkSettings.Networks.bridge.IPAddress}}{% endraw %}' srv)
$ docker run --rm alpine:3 sh -c "echo hi | nc -w 2 $IP 5001 && echo CONNECTED"
CONNECTED
```

(Older guides use `{% raw %}{{.NetworkSettings.IPAddress}}{% endraw %}`. On Docker 29 that field was empty here, so read the address from `.Networks`.)

So a compromised web container can scan and attack the database container next to it, which is NIST's "unbounded network access": by default the container may also talk to the host and to everything the host can reach. For the isolation of networks by sensitivity and for Kubernetes `NetworkPolicy`, see the Network & multitenancy section.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Two layouts. On the default bridge, web, database and a compromised container all share one network and can reach each other. With user-defined networks, a front network connects only the proxy and web, and an internal back network connects only web and database with no route to the Internet, so the proxy cannot reach the database and the database cannot call out.">
    <defs><marker id="cn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="16">default bridge: flat</text>
    <text class="edge-label" x="540" y="16">user-defined: split</text>
    <rect class="band" x="1" y="28" width="260" height="210" rx="10" />
    <g class="node node--call"><rect x="20" y="48" width="100" height="40" rx="8" /><text x="70" y="68">hacked</text></g>
    <g class="node node--proc"><rect x="142" y="48" width="100" height="40" rx="8" /><text x="192" y="68">web</text></g>
    <g class="node node--proc"><rect x="80" y="170" width="100" height="40" rx="8" /><text x="130" y="190">db</text></g>
    <path class="edge" d="M120 68H140" marker-end="url(#cn-head)" />
    <path class="edge" d="M60 90L100 168" marker-end="url(#cn-head)" />
    <path class="edge" d="M200 90L160 168" marker-end="url(#cn-head)" />
    <rect class="band" x="290" y="28" width="448" height="100" rx="10" />
    <rect class="band" x="290" y="138" width="448" height="100" rx="10" />
    <text class="band-label" x="305" y="44">front network</text>
    <text class="band-label" x="305" y="154">back network (internal)</text>
    <g class="node node--muted"><rect x="305" y="62" width="100" height="40" rx="8" /><text x="355" y="82">Internet</text></g>
    <g class="node node--muted"><rect x="445" y="62" width="100" height="40" rx="8" /><text x="495" y="82">proxy</text></g>
    <g class="node node--proc"><rect x="585" y="62" width="100" height="40" rx="8" /><text x="635" y="82">web</text></g>
    <g class="node node--ok"><rect x="585" y="178" width="100" height="40" rx="8" /><text x="635" y="198">db</text></g>
    <path class="edge" d="M405 82H443" marker-end="url(#cn-head)" />
    <path class="edge" d="M545 82H583" marker-end="url(#cn-head)" />
    <path class="edge" d="M635 104V176" marker-end="url(#cn-head)" />
    <text class="edge-label" x="470" y="198">no route out</text>
  </svg>
  <figcaption>Left: one flat bridge, anyone reaches anyone. Right: each network holds only the containers that must talk, and the database network has no way out</figcaption>
</figure>

## Use user-defined networks

| Setting | Effect |
|---|---|
| `docker network create front` and `--network front` | a separate bridge; containers on different networks cannot reach each other, and names resolve through built-in DNS |
| `docker network create --internal back` | no route to the outside world: no egress, nothing to exfiltrate to |
| `--network none` | only loopback; for batch jobs that need no network |
| `--icc=false` on the daemon, or the bridge option `com.docker.network.bridge.enable_icc=false` | blocks container-to-container traffic on that bridge unless you publish or link explicitly |
| `--network host` | not a restriction at all: the host's own stack (previous module) |

`--link` is legacy; use networks. A container on several networks is the bridge between them, so put only the services that must straddle networks (the web tier above) on both. Verified with alpine:

```
$ docker network create --internal s4-int
$ docker run --rm --network s4-int alpine:3 sh -c 'wget -q -T 3 -O- http://example.com >/dev/null && echo OK || echo blocked'
blocked
$ docker run --rm --network bridge alpine:3 sh -c 'wget -q -T 3 -O- http://example.com >/dev/null && echo OK || echo blocked'
OK
```

(The second command goes through a normal network and the host's NAT: see [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}).)

## Published ports

`-p 8080:80` publishes on **all** host addresses (`0.0.0.0`, and IPv6 too). Bind to the one address that should reach it:

```
$ docker run -d -p 127.0.0.1:18090:8080 alpine:3 nc -l -p 8080
$ docker port NAME
8080/tcp -> 127.0.0.1:18090
```

A port bound to `127.0.0.1` is reachable only from the host itself (use it for a service that a local reverse proxy fronts). Publish only what clients need; databases, caches and admin ports normally need no `-p` at all, because containers on the same user-defined network reach them directly.

> **Note:** Docker programs the host's firewall itself, with its own `nft` or `iptables` chains, and published ports are routed through them before the rules you wrote in `ufw` or `firewalld` apply. A "deny" in `ufw` historically did not block a published port. Put host-wide rules in the `DOCKER-USER` chain, which Docker evaluates first, and test from another machine. Concepts and tools: [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}).

## Egress is the forgotten half

Attackers use a foothold to **call out**: download tools, reach a command server, exfiltrate data, scan the neighbours or reach the cloud metadata address (`169.254.169.254`, which hands out instance credentials; on AWS require IMDSv2 with a hop limit of 1 so containers cannot reach it). Cheap controls, from easy to hard:

1. Put workloads that need no Internet on an `--internal` network or `--network none`.
2. Filter egress on the host with `DOCKER-USER` rules (for example, drop traffic from the bridge subnet to the metadata address and to private ranges the container has no business reaching).
3. Force outbound HTTP through a proxy with an allow-list of domains.
4. In Kubernetes, use egress `NetworkPolicy` and a CNI that enforces it (the Network & multitenancy section).

NIST adds that overlay traffic between hosts looks like opaque packets to traditional network tools, so inspection needs container-aware tooling that learns each app's expected flows and flags port scans or unexpected destinations. In practice that means eBPF-based flow logs and policy engines such as Cilium or Calico, not a perimeter firewall alone.

> **Key idea:** the default network is flat and open in both directions; give each group of containers its own network, make the sensitive ones `--internal`, publish ports on one address, and treat egress as a control you must build.

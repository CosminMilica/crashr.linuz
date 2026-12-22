---
title: "Container limits"
order: 5
level: cloud
summary: "Dividing a host between containers: CPU weights, quotas and throttling, cpusets, memory limits, disk and network controls, with cgroup v2 names."
topics: ["cpu.max", "cpu.weight", "memory.max", "io.max"]
takeaways:
  - "A weight decides who gets more when a resource is contended; a limit is a ceiling enforced even on an idle host."
  - "Container CPU is all CPUs times its weight over the sum of weights of busy containers; anything above that minimum is bursting."
  - "`cpu.max` quota is spent by all threads together: 4 busy threads on a 1 CPU limit burn 100 ms of quota in 25 ms, then wait 75 ms."
  - "`memory.max` triggers an OOM kill in that cgroup; `memory.high` only slows and reclaims; page cache counts against the limit."
  - "Kubernetes `limits.cpu` and `limits.memory` become `cpu.max` and `memory.max`, and it still has no disk I/O limit for Pods."
---

## Priorities and limits

Resource controls come in two kinds:

- a **priority** (weight) decides who gets more when a resource is contended; when it isn't, anyone can use the spare;
- a **limit** is a ceiling, enforced even if the rest of the host is idle.

Almost all of them are cgroup files (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})). In cgroup v2:

| Resource | Priority | Limit |
|---|---|---|
| CPU | `cpu.weight` | `cpu.max` (fractions of CPUs), `cpuset.cpus` (whole CPUs) |
| memory | `memory.min`, `memory.low` (protection) | `memory.high` (throttle), `memory.max` (OOM kill) |
| swap | | `memory.swap.max` |
| page cache | counted in the container's memory, no own setting | |
| disk I/O | `io.weight` | `io.max` (bytes/s and IOPS), `io.latency` (target) |
| network | | `tc` qdiscs, eBPF programs attached to the cgroup |
| processes | | `pids.max` |
| filesystem space | | filesystem quotas, Kubernetes `ephemeral-storage` |

You rarely write these files yourself. Docker and Kubernetes set them from their own options:

| You set | Becomes |
|---|---|
| `docker run --cpus 1.5` | `cpu.max` = `150000 100000` |
| `--cpu-shares`, `--cpuset-cpus 0-3` | `cpu.weight`, `cpuset.cpus` |
| `--memory 1g`, `--memory-reservation 512m` | `memory.max`, `memory.low` |
| `--device-read-bps`, `--device-write-iops` | `io.max` |
| Kubernetes `requests.cpu` | `cpu.weight`, and where the scheduler places the Pod |
| Kubernetes `limits.cpu`, `limits.memory` | `cpu.max`, `memory.max` |
| Kubernetes `requests.memory` | scheduling only, by default |

## CPU: three tools

| Control | Gives | Downside |
|---|---|---|
| **cpusets** | whole CPUs reserved for one container: no interference, steady performance | idle reserved CPUs are wasted |
| **weights** (shares) | a fair split when busy, and **bursting** into idle CPU | performance depends on what the neighbors are doing |
| **bandwidth** (quota) | a hard cap in CPUs, e.g. 2.5 | throttling, even on an idle host |

### Weights

When several containers want CPU, each gets:

```
container CPU = all CPUs × its weight / sum of the weights of the busy containers
```

Containers A (weight 100) and B (weight 300) are the only busy ones: A gets a quarter of the host. If every container on a host with total weight 1,000 is busy, A gets 10%. That 10% is its **guaranteed minimum**; anything above is bursting.

> **Note:** bursting misleads capacity planning. A container tested on an empty host may run at 100% of the CPUs, then drop to its 10% when neighbors move in. Nothing is broken: the system now works as configured, ten times slower. Monitor how much each container bursts, and tell its owners.

### Bandwidth

`cpu.max` holds a **quota** and a **period** in microseconds: the cgroup may use `quota` of CPU time every `period`.

```
# cat /sys/fs/cgroup/system.slice/docker-3f2a9c41e0b7.scope/cpu.max
150000 100000
```

That is 1.5 CPUs. Weight and bandwidth together give a range:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 140" role="img" aria-label="A bar from 0 to 100 percent of the host's CPUs. Container A's weight guarantees it 10 percent when everyone is busy, and its bandwidth limit caps it at 20 percent. Between the two it bursts into idle CPU, depending on its neighbors.">
    <rect class="band" x="20" y="40" width="680" height="40" rx="8" />
    <g class="node node--ok"><rect x="88" y="40" width="68" height="40" rx="6" /></g>
    <path class="edge" d="M20 32V88M88 32V92M156 32V112M700 32V88" />
    <text class="edge-label" x="20" y="24">0%</text>
    <text class="edge-label" x="88" y="24">10%</text>
    <text class="edge-label" x="156" y="24">20%</text>
    <text class="edge-label" x="700" y="24">100%</text>
    <text class="edge-label" x="78" y="106">weight: minimum</text>
    <text class="edge-label" x="156" y="130">limit: maximum</text>
    <text class="edge-label" x="430" y="65">unreachable, even when idle</text>
  </svg>
  <figcaption>Container A gets between 10% and 20% of the host, depending on the neighbors</figcaption>
</figure>

The catch is that the quota is spent by **all threads together**, and within one period. A container limited to 1 CPU that runs 4 busy threads burns its 100 ms quota in 25 ms, then waits 75 ms:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 120" role="img" aria-label="A timeline of one 100 millisecond period. Four threads run for the first 25 milliseconds and use up the whole 100 millisecond quota. The cgroup is then throttled for the remaining 75 milliseconds, and a request arriving then waits until the next period starts.">
    <g class="node node--ok"><rect x="20" y="30" width="165" height="44" rx="6" /><text x="102" y="52">4 threads run</text></g>
    <g class="node node--call"><rect x="185" y="30" width="495" height="44" rx="6" /><text x="432" y="52">throttled: quota used up</text></g>
    <path class="edge" d="M20 82V98M185 82V98M680 82V98" />
    <text class="edge-label" x="20" y="114">0 ms</text>
    <text class="edge-label" x="185" y="114">25 ms</text>
    <text class="edge-label" x="680" y="114">100 ms</text>
    <text class="edge-label" x="350" y="18">one period, quota = 100 ms of CPU time</text>
  </svg>
  <figcaption>Average use is 1 CPU, but every request that lands in the amber part waits up to 75 ms</figcaption>
</figure>

So a container can be throttled while its average CPU use is well under its limit, and tail latency suffers. Ways out:

- size thread pools and runtimes to the limit (recent JVMs and, since Go 1.25, the Go runtime read the cgroup limit themselves);
- raise the limit, or drop it and rely on weights (many teams set CPU requests but no CPU limits);
- `cpu.max.burst` (kernel 5.14+) lets a cgroup save unused quota for short bursts.

How to tell whether a container is throttled is in [Watching containers]({{ site.baseurl }}{% link _perf/11-06-watching-containers.md %}).

## Memory

| File | Effect |
|---|---|
| `memory.max` | hard limit: above it the kernel reclaims, and if that fails, the OOM killer kills a process **in this cgroup** |
| `memory.high` | soft ceiling: above it the cgroup is slowed down and reclaimed hard, but not killed |
| `memory.low`, `memory.min` | protection: memory below this is reclaimed only as a last resort, or never |
| `memory.swap.max` | swap limit (swap alone; v1's `memsw` was memory plus swap) |
| `memory.events` | counts of `high`, `max`, `oom` and `oom_kill` events |

- Page cache from the container's file reads **counts against its limit**. Near the limit, the kernel drops that cache first, so a container can be "full" and still fine. Look at `memory.stat`, not just `memory.current`.
- Kernel memory (socket buffers, dentries, slab) is always counted too; v1's separate `kmem` limits are gone.
- Memory a container doesn't use can still serve other containers as page cache: the memory form of bursting.
- To react before the OOM killer, watch `memory.events` or the pressure file `memory.pressure` (both can be polled), instead of v1's `memory.pressure_level` notifications.

## Disk I/O

| File | Effect |
|---|---|
| `io.weight` | share of disk time under contention; needs the BFQ scheduler (`io.bfq.weight`) or the `io.cost` controller |
| `io.max` | limits per device: `8:0 rbps=104857600 wiops=2000` |
| `io.latency` | latency target per device: when a cgroup misses it, the kernel throttles its siblings that have looser targets |

```
# echo "259:0 wbps=52428800 wiops=1000" > io.max
```

> **Note:** Kubernetes still has no disk I/O limits for Pods. Disk contention between Pods on a node is a common, invisible cause of latency.

## Network

v1 had `net_cls` and `net_prio` controllers to tag and prioritize a cgroup's packets; v2 has no network controller. Instead:

- **qdiscs** on the container's virtual interface shape traffic. The Kubernetes annotations `kubernetes.io/ingress-bandwidth` and `kubernetes.io/egress-bandwidth` create a token bucket filter (`tbf`) through the CNI bandwidth plugin.
- **eBPF programs** attached to a cgroup or at `tc` can filter, account and rate-limit per container. Cilium uses this for its bandwidth manager and firewalling.

CPU cache partitioning (Intel CAT, see [VM controls & tools]({{ site.baseurl }}{% link _perf/11-03-vm-controls-and-tools.md %})) works for containers too.

## v1 names in older docs

| cgroup v1 | cgroup v2 |
|---|---|
| `cpu.shares` (default 1024) | `cpu.weight` (default 100) |
| `cpu.cfs_quota_us`, `cpu.cfs_period_us` | `cpu.max` |
| `cpuacct.usage` | `cpu.stat`: `usage_usec` |
| `memory.limit_in_bytes` | `memory.max` |
| `memory.soft_limit_in_bytes` | `memory.high`, `memory.low` |
| `memory.memsw.limit_in_bytes` | `memory.swap.max` |
| `memory.kmem.*` | none: always counted |
| `memory.swappiness` | none per cgroup |
| `blkio.weight` | `io.weight` |
| `blkio.throttle.*_device` | `io.max` |
| `net_cls`, `net_prio` | none: use `tc` or eBPF |

> **Key idea:** weights share busy resources and allow bursting, limits cap them even on an idle host. For CPU, a quota is spent by all threads within each period, so a multi-threaded container can be throttled at a low average use; for memory, `memory.max` means OOM kills in that container and the page cache counts toward it.

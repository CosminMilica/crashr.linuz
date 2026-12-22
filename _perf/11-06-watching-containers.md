---
title: "Watching containers"
order: 6
level: cloud
summary: "What the host and the container each see, why classic tools lie inside a container, per-container stats, throttling and pressure, and how to map PIDs."
topics: ["docker stats", "systemd-cgtop", "cpu.stat", "nsenter"]
takeaways:
  - "Inside a container `free`, `top`, `mpstat`, `vmstat` and `iostat` mostly show the host, so an idle container can show a busy disk."
  - "Read the limits first from `/sys/fs/cgroup`: `cpu.max`, `memory.max`, `memory.current` and `io.stat`."
  - "In `cpu.stat`, `nr_throttled` against `nr_periods` and `throttled_usec` show CPU quota throttling."
  - "Each cgroup has `cpu.pressure`, `memory.pressure` and `io.pressure` that say how long its tasks waited, also from inside."
  - "From the host, `docker stats`, `systemd-cgtop` and `kubectl top` give per-container usage; `nsenter` enters its namespaces."
---

## Two vantage points

| From | Sees | Doesn't |
|---|---|---|
| **the host** | everything: hardware, every container's processes, files, sockets. No login to the container needed | which container a process belongs to, unless a tool knows how to ask |
| **the container** | its own processes, files, network interfaces and sockets | its own kernel internals: perf, Ftrace and BPF usually fail. And, unexpectedly, many system-wide numbers are the **host's** |

Noisy neighbors are easier to find than with VMs: all tenants run under one kernel, so from the host it's just several processes on one time-sharing system. The difference is that cgroup limits can stop a container long before the hardware is busy.

## Why tools lie in a container

Classic tools read system-wide files in `/proc`. Namespaces don't filter most of them, so inside a container they report the host:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Inside a container, top, free, vmstat, iostat and uptime read files in /proc such as stat, meminfo and diskstats, which describe the whole host. Reading the files under /sys/fs/cgroup, such as cpu.stat and memory.current, gives numbers for this container only.">
    <defs><marker id="watch-proc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M280 40H388" marker-end="url(#watch-proc-head)" />
    <path class="edge" d="M280 110H388" marker-end="url(#watch-proc-head)" />
    <g class="node node--proc"><rect x="10" y="20" width="270" height="40" rx="8" /><text x="145" y="40">top free vmstat iostat</text></g>
    <g class="node node--call"><rect x="390" y="20" width="340" height="40" rx="8" /><text x="560" y="40">/proc: the whole host</text></g>
    <g class="node node--proc"><rect x="10" y="90" width="270" height="40" rx="8" /><text x="145" y="110">cat cgroup files</text></g>
    <g class="node node--ok"><rect x="390" y="90" width="340" height="40" rx="8" /><text x="560" y="110">/sys/fs/cgroup: just you</text></g>
  </svg>
  <figcaption>Classic tools describe the host; the cgroup files describe the container</figcaption>
</figure>

| Tool in a container | Shows |
|---|---|
| `ps`, `pidstat`, `top` process list | the container's processes (PID namespace) |
| `top` header, `uptime` | host load averages; CPU and memory summary mostly from the host |
| `mpstat`, `vmstat` | host CPUs and host-wide usage |
| `free` | host memory, not your limit |
| `iostat` | host disks, with everyone's I/O |
| `sar -n DEV`, `ss`, `tcpdump` | the container's interfaces and sockets (network namespace) |
| `nproc` | CPUs in your cpuset, but it ignores a `cpu.max` quota |
| `perf`, `bpftrace`, `dmesg` | usually fail; if given the privileges, they see **all** tenants |

So an idle container can show a busy disk:

```
container$ iostat -x nvme0n1 1 1
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
          48.10    0.00    9.32   27.84    0.00   14.74

Device    r/s     w/s   rkB/s    wkB/s  r_await  w_await  aqu-sz  %util
nvme0n1  1820.0  610.0  9810.0  14210.0     0.41     0.88    1.29   99.20
```

That is the neighbors' load. The opposite trap is worse: `free` and `top` report plenty of headroom while your container sits at its `memory.max` or is throttled by `cpu.max`. Some fixes exist: LXCFS (used by Incus and LXC) presents `/proc` files that reflect the container's limits, and recent JVMs and Go runtimes read cgroup limits instead of `/proc`. But in general, read the cgroup files. With a cgroup namespace (the default for Docker and Kubernetes on cgroup v2), your container's cgroup appears as `/sys/fs/cgroup` itself:

```
container$ cat /sys/fs/cgroup/cpu.max /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory.current
200000 100000
1073741824
1003520000
```

Two CPUs, 1 GiB, 957 MiB used. The `io.stat` file counts the container's own disk I/O (`rbytes`, `wbytes`, `rios`, `wios`) per device, so you can tell whether that busy disk is you.

## Per-container stats from the host

The kernel has no container ID: names like `6a1f0c2e9b3d` belong to Docker or Kubernetes. Tools map them to cgroups for you:

{% raw %}
```
# docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.BlockIO}}"
NAME       CPU %     MEM USAGE / LIMIT     BLOCK I/O
api        212.40%   1.62GiB / 2GiB        12.3MB / 1.1GB
worker     96.15%    704.2MiB / 1GiB       0B / 0B
postgres   18.02%    3.41GiB / 8GiB        2.4GB / 9.8GB
```
{% endraw %}

```
# systemd-cgtop -d 2
CGroup                                                 Tasks    %CPU   Memory  Input/s Output/s
/                                                        812   402.1    18.9G        -        -
/kubepods.slice                                          431   371.5    14.2G        -        -
/kubepods.slice/kubepods-burstable.slice                 244   298.0     9.8G        -        -
/kubepods.slice/kubepods-burstable.slice/kubep...pod      61   210.7     2.1G        -        -
/system.slice                                            162    22.4     3.6G        -        -
```

```
$ kubectl top pod --containers
POD                     NAME     CPU(cores)   MEMORY(bytes)
api-7c9f5d8b6-x2kqp     api      1850m        1530Mi
api-7c9f5d8b6-x2kqp     envoy    120m         88Mi
```

| Tool | Notes |
|---|---|
| `docker stats`, `podman stats`, `crictl stats` | per container, from the runtime |
| `systemd-cgtop` | a `top` for cgroups; works for anything systemd placed in a cgroup |
| `kubectl top node`, `kubectl top pod` | needs metrics-server. `CPU(cores)` is the **current** usage in millicores (`1850m` = 1.85 CPUs), not cumulative time |
| cAdvisor, Prometheus exporters | the same cgroup data over time; cAdvisor is built into the kubelet |

## Is it throttled?

Limits are hit before the hardware is, so check them first. In the container's cgroup directory:

```
# cat cpu.stat
usage_usec 81240518
user_usec 70102231
system_usec 11138287
nr_periods 6120
nr_throttled 1834
throttled_usec 96512730
nr_bursts 0
burst_usec 0
```

| Field | Meaning |
|---|---|
| `nr_periods` | quota periods in which the cgroup had runnable work |
| `nr_throttled` | periods in which it used up its quota and was stopped |
| `throttled_usec` | total time stopped, in microseconds |

Here 30% of periods were throttled, for 96 seconds in total: the `cpu.max` quota is too small for this workload's bursts (see [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %})). Weight-based sharing leaves no such counter, so work through the possibilities in order:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 360" role="img" aria-label="Decision chart. If throttled_usec is rising, the container is capped by cpu.max. If not, check whether its threads are waiting for CPU, from involuntary context switches or cpu.pressure. If not waiting, CPU limits are not the problem. If waiting and the host has idle CPU, its cpuset CPUs are full. If the host has no idle CPU and neighbors are busy, it is losing out on weights. If neighbors are idle, the host's CPUs are simply saturated by this container.">
    <defs><marker id="watch-flow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M310 32H438" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M310 102H438" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M310 172H438" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M310 242H438" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M160 54V78" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M160 124V148" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M160 194V218" marker-end="url(#watch-flow-head)" />
    <path class="edge" d="M160 264V288" marker-end="url(#watch-flow-head)" />
    <text class="edge-label" x="374" y="24">yes</text>
    <text class="edge-label" x="374" y="94">no</text>
    <text class="edge-label" x="374" y="164">yes</text>
    <text class="edge-label" x="374" y="234">yes</text>
    <text class="edge-label" x="182" y="70">no</text>
    <text class="edge-label" x="184" y="140">yes</text>
    <text class="edge-label" x="182" y="210">no</text>
    <text class="edge-label" x="182" y="280">no</text>
    <g class="node node--proc"><rect x="10" y="10" width="300" height="44" rx="8" /><text x="160" y="32">throttled_usec rising?</text></g>
    <g class="node node--proc"><rect x="10" y="80" width="300" height="44" rx="8" /><text x="160" y="102">threads wait for CPU?</text></g>
    <g class="node node--proc"><rect x="10" y="150" width="300" height="44" rx="8" /><text x="160" y="172">host has idle CPU?</text></g>
    <g class="node node--proc"><rect x="10" y="220" width="300" height="44" rx="8" /><text x="160" y="242">neighbors busy?</text></g>
    <g class="node node--call"><rect x="10" y="290" width="300" height="44" rx="8" /><text x="160" y="312">host CPUs saturated</text></g>
    <g class="node node--call"><rect x="440" y="10" width="310" height="44" rx="8" /><text x="595" y="32">capped by cpu.max</text></g>
    <g class="node node--muted"><rect x="440" y="80" width="310" height="44" rx="8" /><text x="595" y="102">not a CPU limit</text></g>
    <g class="node node--call"><rect x="440" y="150" width="310" height="44" rx="8" /><text x="595" y="172">its cpuset CPUs full</text></g>
    <g class="node node--call"><rect x="440" y="220" width="310" height="44" rx="8" /><text x="595" y="242">sharing by weight</text></g>
  </svg>
  <figcaption>Five checks tell a quota, a cpuset, weight sharing and a saturated host apart</figcaption>
</figure>

| Check | Where |
|---|---|
| threads wait for CPU | `nonvoluntary_ctxt_switches` rising in `/proc/PID/status`, or `cpu.pressure` above zero |
| host has idle CPU | `mpstat` `%idle` on the host |
| cpuset CPUs full | `cat cpuset.cpus.effective`, then `mpstat -P` for those CPUs |
| neighbors busy | `docker stats`, `systemd-cgtop`, `top` on the host |

### Pressure (PSI) per cgroup

Every cgroup has `cpu.pressure`, `memory.pressure` and `io.pressure`. They answer "how much time did tasks in this container spend waiting" directly, and work from inside the container too:

```
$ cat /sys/fs/cgroup/cpu.pressure
some avg10=31.20 avg60=28.75 avg300=12.40 total=96880412
full avg10=29.85 avg60=27.10 avg300=11.92 total=91230554
```

`some` is the share of time at least one task waited; `full` is the share when all non-idle tasks waited at once. The averages cover 10, 60 and 300 seconds; `total` is in microseconds. For memory, also read `memory.events`: a growing `max` or `oom_kill` count means the container is hitting `memory.max`.

## Mapping PIDs and entering namespaces

A process has a different PID in the container than on the host. `/proc/PID/status` shows both:

```
host# grep NSpid /proc/24117/status
NSpid:	24117	1
```

Host PID 24117 is PID 1 in its container. For the reverse (container PID to host PID), search all of them and confirm with the namespace ID:

```
host# awk '$1 == "NSpid:" && $3 == 57 { print $2 }' /proc/*/status
24388
host# readlink /proc/24388/ns/pid
pid:[4026532719]
```

| Tool | Use |
|---|---|
| `/proc/PID/root/` | the container's root filesystem, seen from the host: read its `/tmp`, configs, logs |
| `nsenter -t PID -m -p top` | run a host tool inside the container's mount and PID namespaces |
| `nsenter -t PID -n ss -tin` | run network tools (`ss`, `tcpdump`, `ping`) in its network namespace |
| `lsns -p PID` | list a process's namespaces |

`perf` understands namespaces now, so it finds symbol files written inside a container (such as JIT `/tmp/perf-PID.map` files) when you profile from the host.

## Tracing from the host

BPF tools run on the host see every container. To split results by container, use the cgroup:

```
# bpftrace -e 't:syscalls:sys_enter_execve { @[cgroup_path(cgroup)] = count(); }'
```

`cgroup` is the cgroup v2 ID of the current task (the inode number of its directory under `/sys/fs/cgroup`), and `cgroup_path()` turns it into a path. Many BCC tools accept `--cgroupmap` to filter to one container. This works only for events in process context, like system calls: for disk completion interrupts, the task on CPU is not the one that asked for the I/O.

Inside a container, these tools need `CAP_BPF` and `CAP_PERFMON` (or a privileged container), and then they see the whole host, which is why providers rarely allow it.

## Strategy

1. **Limits first.** They are reached long before the hardware, and classic tools don't show them.
   - CPU: `cpu.stat` throttling, `cpu.pressure`, then the chart above.
   - Memory: `memory.current` against `memory.max`, `memory.events`, `memory.pressure`.
   - Disk: `io.stat` against `io.max`; `io.pressure`.
   - Network: throughput against any known bandwidth limit (often visible only on the host); hitting it shows as rising network latency.
   - Filesystem space: `df` as usual.
2. **Then the host**, with the USE method on physical resources, broken down per container.
3. From inside a container, assume system-wide numbers are the host's until you've checked.

> **Key idea:** inside a container, `/proc`-based tools show the host while the limits that actually stop you live in `/sys/fs/cgroup`, so read `cpu.stat`, `memory.events` and the pressure files first. From the host you see everything; per-container tools, cgroup paths and `nsenter` connect what you see to the container it belongs to.

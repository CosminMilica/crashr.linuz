---
title: "USE and RED"
order: 7
level: methods
summary: "Check every resource for utilization, saturation and errors, and every service for rate, errors and duration."
topics: ["USE method", "RED method", "PSI", "checklist"]
takeaways:
  - "USE iterates over resources, not tools: check errors, then saturation, then utilization."
  - "Any non-zero saturation can be a problem; utilization above about 60% can already hurt."
  - "In containers, cgroup limits are resources too, and can saturate while the host is idle (`nr_throttled`, `oom_kill`)."
  - "PSI files in `/proc/pressure/` show the share of time tasks stalled waiting for CPU, memory or I/O."
  - "RED covers services: request rate, errors and duration, with percentiles, not just the average."
---

## USE in one line

The **USE method** is the fastest way to find a system bottleneck. Use it early in an investigation:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>for every </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>resource</code><small>CPU, memory, disk...</small></span>
    <span class="part part--plain"><code> check </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>U</code><small>utilization</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>S</code><small>saturation</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>E</code><small>errors</small></span>
  </div>
  <figcaption>Three questions, asked of every resource in turn</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **resource** | every physical part of the server: CPUs, memory, disks, network interfaces, controllers, buses. Some software resources too |
| **utilization** | share of an interval the resource was busy. For capacity resources like memory, the share in use |
| **saturation** | extra work the resource can't serve yet, usually waiting in a queue. Also called **pressure** |
| **errors** | count of error events |

Unlike the tools method, you iterate over **resources**, not tools. You first write the full list of questions, then look for a tool to answer each. A question no tool answers is still useful: it is a **known-unknown**, a gap you are now aware of.

## The procedure

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 422" role="img" aria-label="Flowchart of the USE method. List the resources, then pick the next one. Check errors, then saturation, then high utilization. Any yes means investigate that finding, then continue. When all three are no, ask whether all resources are checked: if not, pick the next resource; if so, move on to other methods.">
    <defs><marker id="use-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 52V68" marker-end="url(#use-head)" />
    <path class="edge" d="M200 112V128" marker-end="url(#use-head)" />
    <path class="edge" d="M200 172V188" marker-end="url(#use-head)" />
    <path class="edge" d="M200 232V248" marker-end="url(#use-head)" />
    <path class="edge" d="M200 292V308" marker-end="url(#use-head)" />
    <path class="edge" d="M200 352V368" marker-end="url(#use-head)" />
    <path class="edge" d="M98 330H40V90H96" marker-end="url(#use-head)" />
    <path class="edge" d="M302 150L476 200" marker-end="url(#use-head)" />
    <path class="edge" d="M302 210H476" marker-end="url(#use-head)" />
    <path class="edge" d="M302 270L476 220" marker-end="url(#use-head)" />
    <path class="edge" d="M590 232V330H304" marker-end="url(#use-head)" />
    <text class="edge-label" x="218" y="184">no</text>
    <text class="edge-label" x="218" y="244">no</text>
    <text class="edge-label" x="218" y="304">no</text>
    <text class="edge-label" x="222" y="364">yes</text>
    <text class="edge-label" x="66" y="322">no</text>
    <text class="edge-label" x="350" y="152">yes</text>
    <text class="edge-label" x="350" y="202">yes</text>
    <text class="edge-label" x="350" y="282">yes</text>
    <text class="edge-label" x="450" y="322">then continue</text>
    <g class="node node--muted"><rect x="100" y="10" width="200" height="40" rx="8" /><text x="200" y="30">list resources</text></g>
    <g class="node node--proc"><rect x="100" y="70" width="200" height="40" rx="8" /><text x="200" y="90">next resource</text></g>
    <g class="node node--proc"><rect x="100" y="130" width="200" height="40" rx="8" /><text x="200" y="150">errors?</text></g>
    <g class="node node--proc"><rect x="100" y="190" width="200" height="40" rx="8" /><text x="200" y="210">saturation?</text></g>
    <g class="node node--proc"><rect x="100" y="250" width="200" height="40" rx="8" /><text x="200" y="270">high utilization?</text></g>
    <g class="node node--proc"><rect x="100" y="310" width="200" height="40" rx="8" /><text x="200" y="330">all checked?</text></g>
    <g class="node node--ok"><rect x="100" y="370" width="200" height="40" rx="8" /><text x="200" y="390">other methods</text></g>
    <g class="node node--call"><rect x="478" y="188" width="224" height="44" rx="8" /><text x="590" y="210">investigate it</text></g>
  </svg>
  <figcaption>Errors first (quick and objective), then saturation (any is bad), then utilization</figcaption>
</figure>

- **Errors first:** they are a plain count, quick to read, and easy to rule out.
- **Saturation second:** any non-zero value can be a problem, so it is quicker to judge than utilization.
- A system can have several problems. The first finding may be *a* problem, not *the* problem: investigate it, then come back and continue the list.

## Expressing the metrics

| Metric | Usually expressed as | Example |
|---|---|---|
| utilization | percent over an interval | "CPU 3 is at 90%" |
| saturation | queue length or time spent waiting | "the run queue averages 4" |
| errors | count | "this disk has logged 50 errors" |

> **Note:** short bursts hide in long averages. A CPU at 40% over five minutes may have been at 100%, with work queueing, for 30 seconds of it. Use short intervals (1 s) when you can.

## Which resources

Try to make the list complete:

| Resource | Examples | Type |
|---|---|---|
| CPUs | sockets, cores, hardware threads | I/O (time) |
| main memory | DRAM | capacity |
| network interfaces | Ethernet ports, InfiniBand | I/O |
| storage devices | disks, SSDs, storage adapters | I/O and capacity |
| accelerators | GPUs, TPUs, FPGAs | I/O |
| controllers | storage, network | I/O |
| interconnects | CPU, memory and I/O buses | I/O |

- Leave out hardware **caches**: they get faster when busy, not slower.
- A **functional block diagram** of the server (CPUs, memory, buses, controllers, devices) helps you find every resource and the paths between them.
- Interconnects rarely limit you, but when they do the fix is hard; you see them only through CPU performance counters.
- When unsure whether to include a resource, include it.

## A Linux USE checklist

Start with these; the most common problems show up here (CPU saturation, memory saturation, network and disk utilization):

| Resource | Utilization | Saturation | Errors |
|---|---|---|---|
| CPU | `mpstat -P ALL 1`: 100 − `%idle`, per CPU | `vmstat 1`: `r` above the CPU count; `/proc/pressure/cpu` | `dmesg`, `ras-mc-ctl --summary`: machine checks |
| memory | `free -m`: used vs total (`available` is what's left) | `vmstat 1`: `si`/`so` (swapping); `/proc/pressure/memory`; OOM kills in `dmesg` | `ras-mc-ctl --errors`: ECC errors |
| network interface | `sar -n DEV 1`: `%ifutil`, or rx/tx vs link speed | `ip -s link`: `dropped`, `overrun`; `nstat`: TCP retransmits | `ip -s link`: `errors`; `ethtool -S eth0` |
| storage device | `iostat -x 1`: `%util` | `iostat -x 1`: `aqu-sz`, `r_await`; `/proc/pressure/io` | `dmesg`; `smartctl -a /dev/nvme0` |
| file descriptors | `/proc/sys/fs/file-nr` vs `fs.file-max`; per process vs `ulimit -n` | | "Too many open files" (`EMFILE`) |
| tasks (processes, threads) | count vs `kernel.pid_max`, cgroup `pids.max` | | "fork: Resource temporarily unavailable" |

The `/proc/pressure/*` files are **PSI** (pressure stall information, kernel 4.20+): the share of time tasks were stalled waiting for that resource, averaged over 10 s, 60 s and 300 s:

```
$ cat /proc/pressure/memory
some avg10=3.21 avg60=1.05 avg300=0.40 total=8123456
full avg10=1.90 avg60=0.61 avg300=0.22 total=4871234
```

`some` = at least one task was stalled; `full` = all non-idle tasks were stalled at once. For `vmstat`, `iostat` and `free` basics, see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

## Software resources

The same three questions work for small software components:

| Resource | Utilization | Saturation | Errors |
|---|---|---|---|
| mutex lock | time the lock was held | threads queued for it | |
| thread pool | time threads were busy | requests waiting for a free thread | rejected requests |
| process/thread limit | how many exist vs the limit | waiting to create one | "cannot fork" |
| file descriptor limit | open vs limit | | open fails |

If the metrics don't fit a component, use another method, such as latency analysis.

## Limits in containers and clouds

Containers and cloud tenants run under **resource controls** (on Linux: cgroups). Each limit is a resource of its own, and can saturate while the host is idle:

| Limit | Utilization | Saturation / errors |
|---|---|---|
| CPU (`cpu.max`) | `cpu.stat`: `usage_usec` vs the quota | `cpu.stat`: `nr_throttled`, `throttled_usec`; `cpu.pressure` |
| memory (`memory.max`) | `memory.current` vs `memory.max` | `memory.pressure`; `memory.events`: `max`, `oom_kill` |
| disk I/O (`io.max`) | `io.stat` vs the limits | `io.pressure` |

These files live in the container's cgroup directory under `/sys/fs/cgroup/`. See [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}).

## Reading the results

| Metric | Rule of thumb |
|---|---|
| utilization | **100%** usually means a bottleneck (confirm with saturation). Above **~60%** can already hurt: short bursts to 100% hide inside the average, and queueing becomes frequent. Some devices (hard disks) can't be interrupted mid-operation even for urgent work |
| saturation | **any** non-zero value can be a problem: something is waiting |
| errors | **non-zero** counters are worth a look, especially if they grow while performance is bad |

The negatives are just as useful. Low utilization, no saturation and no errors on a resource rule it out, and narrow the search quickly.

## USE for microservices

A service fleet has too many metrics to check by hand. USE still gives you three per service:

| | Metric |
|---|---|
| utilization | average CPU across all the service's instances |
| saturation | roughly, p99 latency minus average latency (assumes the slow tail comes from queueing) |
| errors | failed requests |

## The RED method

**RED** applies the same idea to services instead of machines:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>for every </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>service</code><small>API, database...</small></span>
    <span class="part part--plain"><code> check </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>R</code><small>rate</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>E</code><small>errors</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>D</code><small>duration</small></span>
  </div>
  <figcaption>USE watches machine health, RED watches what users feel</figcaption>
</figure>

| Metric | Meaning |
|---|---|
| request **rate** | requests per second |
| **errors** | requests that failed |
| **duration** | time to complete a request. Look at percentiles (p50, p99), not only the average |

Draw a map of your services (distributed tracing tools can draw it for you) and make sure all three are monitored for each one. Prometheus and Grafana have ready-made USE and RED dashboards.

The request rate gives an early clue about [load or architecture]({{ site.baseurl }}{% link _perf/02-03-time-and-trade-offs.md %}):

| Request rate | Duration | Points to |
|---|---|---|
| steady | up | architecture: the service itself got slower |
| up | up | load: more work than it can handle. Characterize the workload next |

> **Key idea:** for every resource check errors, saturation and utilization; for every service check rate, errors and duration. Write down what you can't measure: those are your known-unknowns.

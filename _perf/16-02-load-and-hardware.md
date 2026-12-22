---
title: "Load & hardware"
order: 2
level: case-study
summary: "Statistics show the VM is CPU-saturated and the container host mostly idle; configuration shows different CPUs with different cache sizes."
topics: ["uptime", "mpstat", "PSI", "lscpu"]
takeaways:
  - "Load 86 on 48 CPUs is saturated; 18 on 64 is not, so read load against the CPU count and trend."
  - "`/proc/pressure/cpu` (PSI) shows direct CPU wait, unlike load averages, which also count disk-blocked threads."
  - "`mpstat`, `vmstat`, `iostat` and `sar` ruled out disk and network: the VM's CPUs were the saturated resource."
  - "Run-queue waiting explains only about 1.8x, short of the 3 to 4x gap, so keep looking."
  - "`lscpu` showed a 45 MiB L3 per socket on the host vs 33 MiB; `cpu.max` of `max` means no quota and no throttling."
---

## Load averages

Run the first checklist command on both boxes:

```
vm# uptime
 21:14:09 up 23 days,  4:12,  1 user,  load average: 86.41, 88.02, 89.67
host# uptime
 21:14:11 up 64 days, 19:40,  1 user,  load average: 18.37, 17.85, 17.20
```

| Reading | Meaning |
|---|---|
| 1, 5 and 15 minute values are close | the load is steady, so you are looking at the normal state, not a spike that is already over |
| 86 vs 18 | the VM has far more runnable work, but you don't know the CPU count yet |

> **Note:** check the trend first. In the cloud, an unhealthy instance is often taken out of the load balancer, and by the time you log in its 1-minute load is near zero.

On Linux, load averages also count threads blocked on disk I/O, so they can't tell CPU from I/O on their own. **Pressure stall information** (PSI, kernel 4.20+) is direct: the share of time some thread waited for a CPU.

```
vm# cat /proc/pressure/cpu
some avg10=87.52 avg60=88.10 avg300=88.43 total=1786523114410
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
host# cat /proc/pressure/cpu
some avg10=0.61 avg60=0.58 avg300=0.66 total=50318822701
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
```

On the VM, threads wait for a CPU almost all the time. On the host, almost never.

## CPU split: mpstat

```
vm# mpstat 10
Linux 6.8.0-1019-aws (vm-a)    12/21/2026    _x86_64_    (48 CPU)

09:15:02 PM  CPU   %usr  %nice  %sys %iowait  %irq  %soft %steal %guest %gnice  %idle
09:15:12 PM  all  89.84   0.00  7.95    0.00  0.00   0.06   0.03   0.00   0.00   2.12
09:15:22 PM  all  90.12   0.00  8.30    0.00  0.00   0.05   0.02   0.00   0.00   1.51
^C
Average:     all  89.98   0.00  8.12    0.00  0.00   0.05   0.03   0.00   0.00   1.82

host# mpstat 10
Linux 6.1.112 (host-b)    12/21/2026    _x86_64_    (64 CPU)
[...]
Average:     all  21.07   0.00  0.41    0.01  0.00   0.09   0.00   0.00   0.00  78.42
```

| Lead | What it suggests |
|---|---|
| 48 vs 64 CPUs (first line) | a load of 86 on 48 CPUs is almost twice the CPU count: **saturated**. 18 on 64 is not |
| idle 2% vs 78% | confirms it: the VM has no spare CPU |
| `%iowait` 0 on both | the load is not disk I/O |
| 98% busy with 2 hardware threads per core | above ~50%, sibling threads compete for the same core and each runs slower ([SMT]({{ site.baseurl }}{% link _perf/06-03-cycles-and-ipc.md %})). The host, at 22%, mostly has one busy thread per core |
| `%sys` 8% vs 0.4% | the VM spends far more time in the kernel: maybe context switching, to be checked later |

## The rest of the checklist

| Command | VM | Host | Rules out or in |
|---|---|---|---|
| `vmstat 1` | `r` ≈ 87 | `r` ≈ 18 | runnable threads match the load: the load is **CPU** |
| `iostat -xz 1` | little disk I/O | little disk I/O | disks ruled out |
| `sar -n DEV 1` | little traffic | little traffic | network ruled out |
| `top` | the app | **one container**, nothing else | the container has no neighbours |

That is also a [USE]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}) pass: the only resource with high utilization and saturation is the VM's CPUs.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="The VM has load 86 on 48 CPUs. Is it CPU or I/O? Disk and network are idle, so I/O is ruled out. The CPUs are 98 percent busy, which means threads wait about 1.8 times longer than they run alone. That is too small to explain 3 to 4 times, so the investigation continues.">
    <defs><marker id="loadhw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 30H195" marker-end="url(#loadhw-head)" />
    <path class="edge" d="M368 30H391" marker-end="url(#loadhw-head)" />
    <path class="edge" d="M564 30H587" marker-end="url(#loadhw-head)" />
    <path class="edge" d="M282 51V108" marker-end="url(#loadhw-head)" />
    <path class="edge" d="M674 51V108" marker-end="url(#loadhw-head)" />
    <text class="edge-label" x="228" y="84">iostat, sar</text>
    <text class="edge-label" x="625" y="84">too small</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">load 86 / 48</text></g>
    <g class="node node--proc"><rect x="197" y="10" width="170" height="40" rx="8" /><text x="282" y="30">CPU or I/O?</text></g>
    <g class="node node--ok"><rect x="393" y="10" width="170" height="40" rx="8" /><text x="478" y="30">CPU: 98% busy</text></g>
    <g class="node node--call"><rect x="589" y="10" width="170" height="40" rx="8" /><text x="674" y="30">wait ≈ 1.8x</text></g>
    <g class="node node--muted"><rect x="197" y="110" width="170" height="40" rx="8" /><text x="282" y="130">I/O: ruled out</text></g>
    <g class="node node--call"><rect x="589" y="110" width="170" height="40" rx="8" /><text x="674" y="130">dig deeper</text></g>
  </svg>
  <figcaption>mpstat and vmstat confirm CPU saturation; the queueing it causes explains only part of the gap</figcaption>
</figure>

## Is that the answer?

Not yet. Check whether the size of the effect matches. With 86 runnable threads on 48 CPUs, each thread gets a CPU about 48/86 ≈ 56% of the time it wants one, so its CPU work takes about **1.8 times** longer than on an idle box. That is a real cost, but it is not 3 to 4 times, and you still don't know why the VM needs so much more CPU for its share of the traffic.

> **Note:** the book estimates a 4x speedup from these numbers, but its arithmetic treats the ratio of waiting to running (0.77) as if it were the share of time spent waiting. Run queue waiting alone accounts for less than 2x. You can also measure the wait directly with `runqlat` (see the [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %})) instead of inferring it.

## Configuration

Knowing the problem is CPU, compare the CPUs and their limits ([static performance tuning]({{ site.baseurl }}{% link _perf/02-08-digging-deeper.md %})):

```
vm# lscpu | grep -E 'Model name|per core|per socket|Socket|L3'
  Model name:             Intel(R) Xeon(R) Platinum 8175M CPU @ 2.50GHz
    Thread(s) per core:   2
    Core(s) per socket:   24
    Socket(s):            1
  L3:                     33 MiB (1 instance)
host# lscpu | grep -E 'Model name|per core|per socket|Socket|L3'
  Model name:             Intel(R) Xeon(R) CPU E5-2686 v4 @ 2.30GHz
    Thread(s) per core:   2
    Core(s) per socket:   16
    Socket(s):            2
  L3:                     90 MiB (2 instances)
```

| | VM | Container host |
|---|---|---|
| CPU generation | newer | older |
| Base clock | 2.5 GHz | 2.3 GHz |
| Last-level cache (L3) | 33 MiB per socket | **45 MiB** per socket |
| Logical CPUs | 48 | 64 |

`lscpu` sums the cache over all sockets; a thread only uses the L3 of its own socket, so compare per instance. The VM has the faster clock, but the host has a much larger [last-level cache]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %}). For a workload with a large working set, that can matter more than clock speed.

Then check the container's CPU limits in its cgroup (the path depends on the runtime):

```
host# cat $CG/cpu.max
max 100000
host# grep throttled $CG/cpu.stat
nr_throttled 0
throttled_usec 0
```

`max` means no hard quota and it was never throttled: the container may use every idle CPU on the host. With no neighbours, it had the whole machine. That supports the "bursting" guess.

> **Key idea:** the statistics show the VM is CPU-saturated and the container host mostly idle, but saturation explains under 2x. The configuration adds a new suspect: a bigger CPU cache on the host.

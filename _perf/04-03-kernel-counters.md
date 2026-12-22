---
title: "Kernel counters"
order: 3
level: observability
summary: "Where counter tools get their numbers: /proc, /sys, delay accounting and netlink."
topics: ["/proc", "/sys", "delay accounting", "netlink"]
takeaways:
  - "Counter tools measure nothing themselves; they read `/proc`, `/sys`, netlink or delay accounting."
  - "Run `strace -e trace=openat` on a tool to see which files it reads."
  - "`/proc/PID/` holds per-process data; `/proc` and `/sys` hold system-wide data and device settings."
  - "`smaps` walks page tables, so reading it on a huge process is slow."
  - "Delay accounting shows how long a task waited for CPU, disk or swap; since 5.14 enable it with `kernel.task_delayacct=1`."
---

## Where the numbers come from

Counter tools don't measure anything themselves. They ask the kernel through a few interfaces:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 230" role="img" aria-label="ps, top and pidstat read files in /proc/PID. vmstat, mpstat and sar read /proc/stat and /proc/meminfo. lscpu and lsblk read /sys. ss, ip and iotop talk to the kernel over netlink sockets instead of reading files.">
    <defs><marker id="kc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="760" height="80" rx="10" />
    <rect class="band" x="0" y="110" width="760" height="120" rx="10" />
    <text class="band-label" x="12" y="14">User space</text>
    <text class="band-label" x="12" y="124">Kernel</text>
    <path class="edge" d="M88 68V144" marker-end="url(#kc-head)" />
    <path class="edge" d="M283 68V144" marker-end="url(#kc-head)" />
    <path class="edge" d="M478 68V144" marker-end="url(#kc-head)" />
    <path class="edge" d="M673 68V144" marker-end="url(#kc-head)" />
    <text class="edge-label" x="140" y="100">read text</text>
    <text class="edge-label" x="335" y="100">read text</text>
    <text class="edge-label" x="530" y="100">read text</text>
    <text class="edge-label" x="722" y="100">socket</text>
    <g class="node node--proc"><rect x="1" y="28" width="175" height="40" rx="8" /><text x="88" y="48">ps top pidstat</text></g>
    <g class="node node--proc"><rect x="196" y="28" width="175" height="40" rx="8" /><text x="283" y="48">vmstat mpstat</text></g>
    <g class="node node--proc"><rect x="391" y="28" width="175" height="40" rx="8" /><text x="478" y="48">lscpu lsblk</text></g>
    <g class="node node--proc"><rect x="586" y="28" width="173" height="40" rx="8" /><text x="672" y="48">ss ip iotop</text></g>
    <g class="node node--call"><rect x="1" y="146" width="175" height="60" rx="8" /><text x="88" y="166">/proc/PID/</text><text x="88" y="188">stat status</text></g>
    <g class="node node--call"><rect x="196" y="146" width="175" height="60" rx="8" /><text x="283" y="166">/proc/</text><text x="283" y="188">stat meminfo</text></g>
    <g class="node node--call"><rect x="391" y="146" width="175" height="60" rx="8" /><text x="478" y="166">/sys/</text><text x="478" y="188">devices block</text></g>
    <g class="node node--call"><rect x="586" y="146" width="173" height="60" rx="8" /><text x="672" y="166">netlink</text><text x="672" y="188">sock_diag</text></g>
  </svg>
  <figcaption>Files for most counters, binary sockets for the network and per-task delays</figcaption>
</figure>

| Data | Source |
|---|---|
| per-process counters | `/proc/PID/` |
| system-wide counters | `/proc`, `/sys` |
| device settings and counters | `/sys` |
| cgroup statistics | `/sys/fs/cgroup` (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})) |
| network statistics | netlink, `/proc/net/` |
| per-thread wait times | delay accounting |
| hardware counters | `perf_event_open()` (next module) |
| events | tracepoints, kprobes, uprobes (next module) |

To find out where any tool gets its data, trace the files it opens:

```
$ strace -e trace=openat vmstat 1 1 2>&1 | grep /proc
openat(AT_FDCWD, "/proc/meminfo", O_RDONLY) = 3
openat(AT_FDCWD, "/proc/stat", O_RDONLY) = 4
openat(AT_FDCWD, "/proc/vmstat", O_RDONLY) = 5
```

## /proc

`/proc` is a filesystem the kernel makes up on the fly, in memory, with no disk behind it. Each running process gets a directory named after its PID, and the files around them hold system-wide statistics. Most files are read-only text; a few are writable and change kernel behavior.

Because it is just files, `cat`, `grep` and `awk` work on it, file permissions protect it, and when `ps` itself won't run you can still read `/proc` from the shell. `/proc/self` is the process reading it.

### Per process

| File in `/proc/PID/` | What it holds |
|---|---|
| `stat` | status, CPU time, memory, page faults (one line, for tools) |
| `status` | the same and more, labeled, for humans |
| `statm` | memory sizes, in pages |
| `io` | bytes read and written, including what the page cache absorbed |
| `sched`, `schedstat` | scheduler details: time on CPU, time waiting to run, time slices |
| `maps`, `smaps` | memory mappings, with per-mapping usage in `smaps` |
| `limits` | resource limits in force |
| `fd/` | one symlink per open file descriptor (see [Open files]({{ site.baseurl }}{% link _modules/08-02-open-files.md %})) |
| `cgroup` | which cgroups it belongs to |
| `task/` | one subdirectory per thread, with the same files |

`top` reads `/proc/PID/stat` for every process on every refresh. With tens of thousands of processes that adds up, and `top` can end up near the top of its own list.

> **Note:** reading most `/proc` files is cheap, but `smaps` and other memory-map files walk page tables. On a process with a huge address space they are slow and briefly hold locks.

### System-wide

| File in `/proc` | What it holds |
|---|---|
| `stat` | CPU time by mode, context switches, interrupts, processes created |
| `meminfo` | memory breakdown |
| `vmstat` | virtual memory counters: paging, reclaim, faults |
| `loadavg` | load averages and running/total tasks |
| `pressure/` | pressure stall information (PSI) for CPU, memory and I/O |
| `diskstats` | I/O counters per disk |
| `interrupts`, `softirqs` | interrupt counts per CPU |
| `net/dev`, `net/snmp`, `net/netstat` | interface and TCP/IP counters |
| `schedstat` | scheduler statistics per CPU |
| `slabinfo` | kernel slab allocator caches (root only) |
| `cpuinfo`, `zoneinfo` | CPU details, memory zones |

```
$ cat /proc/loadavg
2.41 2.07 1.88 3/1214 873215
$ grep -E 'Mem|Swap' /proc/meminfo
MemTotal:       65578312 kB
MemFree:         4810220 kB
MemAvailable:   41236896 kB
SwapCached:            0 kB
SwapTotal:             0 kB
SwapFree:              0 kB
$ cat /proc/pressure/cpu
some avg10=3.12 avg60=2.80 avg300=2.15 total=918273645
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
```

Text is convenient but not free: the kernel formats it and every tool parses it back.

| Topic | Fact |
|---|---|
| CPU time accuracy | `/proc/stat` usually counts in clock ticks (1 to 4 ms with `CONFIG_HZ` of 1000 or 250). Fine for most uses; options like `CONFIG_IRQ_TIME_ACCOUNTING` and `CONFIG_VIRT_CPU_ACCOUNTING_GEN` make it finer |
| Optional files | `schedstat` needs `CONFIG_SCHEDSTATS`, `sched` needs `CONFIG_SCHED_DEBUG`, `pressure/` needs `CONFIG_PSI` |
| Documentation | `man 5 proc` and the kernel's `Documentation/filesystems/proc.rst` |

## /sys

`/sys` (sysfs) is younger and better organized: one directory tree, one value per file. It started with devices and grew to cover much more. [sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %}) in the Linux course explains the device tree; for performance work these corners matter most:

| Path | What is there |
|---|---|
| `/sys/devices/system/cpu/cpuN/` | topology, frequency (`cpufreq/`), cache sizes (`cache/`), `online` |
| `/sys/block/DEV/queue/` | I/O scheduler, queue depth, rotational or not |
| `/sys/block/DEV/stat` | the disk's I/O counters |
| `/sys/class/net/IF/statistics/` | interface counters, one per file |
| `/sys/fs/cgroup/` | cgroup v2 usage and pressure per group |

`grep . files` prints each file name next to its value:

```
$ grep . /sys/devices/system/cpu/cpu0/cache/index*/size
/sys/devices/system/cpu/cpu0/cache/index0/size:48K
/sys/devices/system/cpu/cpu0/cache/index1/size:32K
/sys/devices/system/cpu/cpu0/cache/index2/size:2048K
/sys/devices/system/cpu/cpu0/cache/index3/size:36864K
```

Many files are writable: `echo 0 > /sys/devices/system/cpu/cpu3/online` takes CPU 3 offline.

## Delay accounting

With **delay accounting**, the kernel counts how long each task waited, and why:

| Delay | Waiting for |
|---|---|
| CPU | a turn on a CPU (scheduler latency) |
| block I/O | a disk I/O to complete |
| swapping | pages to come back from swap |
| memory reclaim | the kernel to free memory |

Newer kernels also track waits for thrashing, compaction and IRQs. Tools fetch these over **taskstats**, a netlink interface: `iotop` uses it, `pidstat -d` shows the block I/O delay (`iodelay`), and the kernel ships a small example tool, `getdelays`:

```
# getdelays -d -p 4210
PID     4210
CPU      count   real total  virtual total  delay total  delay average
          1862   5120394112    5208551204   2410388120       1.294ms
IO       count  delay total  delay average
           413    905231870         2.192ms
...
```

Here the process spent about half as long waiting for a CPU as it spent running.

> **Note:** since Linux 5.14 delay accounting is compiled in but off by default. Turn it on with `sysctl kernel.task_delayacct=1`, or with `delayacct` on the kernel command line.

## netlink

**netlink** is a socket family (`AF_NETLINK`) for talking to the kernel. A tool opens a socket, sends a request and gets binary structures back. It's more work to program than reading a file, but faster, and the kernel can also push notifications. `ss`, `ip` and `iotop` use it; the old `netstat` and `ifconfig` read `/proc` instead.

```
$ strace -e trace=socket ss -t 2>&1 | head -1
socket(AF_NETLINK, SOCK_RAW|SOCK_CLOEXEC, NETLINK_SOCK_DIAG) = 3
```

| Netlink family | Gives |
|---|---|
| `NETLINK_ROUTE` | routes, addresses, links (`ip`) |
| `NETLINK_SOCK_DIAG` | socket details (`ss`), see `man 7 sock_diag` |
| `NETLINK_GENERIC` | carries taskstats and many newer interfaces |
| `NETLINK_AUDIT` | audit events |

> **Key idea:** counter tools are thin front ends: most read text from `/proc` and `/sys`, network and delay tools use netlink. Run `strace` on a tool to see exactly which source it reads.

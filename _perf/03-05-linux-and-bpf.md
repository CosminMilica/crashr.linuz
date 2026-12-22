---
title: "Linux & BPF"
order: 5
level: os-internals
summary: "The Linux features that changed performance, boot time with systemd-analyze, the cost of Meltdown fixes, and extended BPF."
topics: ["systemd-analyze", "KPTI", "eBPF", "io_uring"]
takeaways:
  - "Know your kernel version: it decides which tools and tunings exist, for example EEVDF in 6.6 and sched_ext in 6.12."
  - "`systemd-analyze critical-chain` shows only the units the boot actually waited on."
  - "Meltdown fix KPTI makes every syscall and interrupt switch page tables; PCID removes most of the cost."
  - "Check `/sys/devices/system/cpu/vulnerabilities/`; `mitigations=off` is only for machines that never run untrusted code."
  - "BPF summarizes in the kernel into maps, so tracing is cheap enough for production."
---

## Milestones

Linux started in 1991 and now runs most servers, clouds and phones. Many of its releases added a feature that changed how fast it can be. A few landmarks:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 142" role="img" aria-label="A timeline of Linux performance milestones: CFS in 2.6.23, perf in 2.6.31, multi-queue block I/O in 3.13, extended BPF in 3.18, BBR in 4.9, io_uring in 5.1, then after the book EEVDF in 6.6 and sched_ext in 6.12.">
    <defs><marker id="linux-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M149 30H189" marker-end="url(#linux-head)" />
    <path class="edge" d="M339 30H379" marker-end="url(#linux-head)" />
    <path class="edge" d="M529 30H569" marker-end="url(#linux-head)" />
    <path class="edge" d="M645 50V71H75V90" marker-end="url(#linux-head)" />
    <path class="edge" d="M149 112H189" marker-end="url(#linux-head)" />
    <path class="edge" d="M339 112H379" marker-end="url(#linux-head)" />
    <path class="edge" d="M529 112H569" marker-end="url(#linux-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="148" height="40" rx="8" /><text x="75" y="30">2.6.23 CFS</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="148" height="40" rx="8" /><text x="265" y="30">2.6.31 perf</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="148" height="40" rx="8" /><text x="455" y="30">3.13 blk-mq</text></g>
    <g class="node node--proc"><rect x="571" y="10" width="148" height="40" rx="8" /><text x="645" y="30">3.18 eBPF</text></g>
    <g class="node node--proc"><rect x="1" y="92" width="148" height="40" rx="8" /><text x="75" y="112">4.9 BBR</text></g>
    <g class="node node--proc"><rect x="191" y="92" width="148" height="40" rx="8" /><text x="265" y="112">5.1 io_uring</text></g>
    <g class="node node--ok"><rect x="381" y="92" width="148" height="40" rx="8" /><text x="455" y="112">6.6 EEVDF</text></g>
    <g class="node node--ok"><rect x="571" y="92" width="148" height="40" rx="8" /><text x="645" y="112">6.12 sched_ext</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>covered by the book (up to 5.8) · teal: added since</figcaption>
</figure>

The rest, grouped by area (kernel version in brackets):

| Area | Features |
|---|---|
| CPU scheduling | scheduling domains for NUMA (2.6.7), CFS (2.6.23), CFS bandwidth control, the CPU quota behind container limits (3.2), `NO_HZ_FULL` (3.10), `SCHED_DEADLINE` (3.14), thermal pressure (5.7) |
| memory | huge pages (2.5.36), SLUB allocator (2.6.22), transparent huge pages (2.6.38), automatic NUMA balancing (3.8), `MADV_COLD` / `MADV_PAGEOUT` hints (5.4), overcommit with the OOM killer |
| locking | futex (2.5.7), RCU for read-mostly data (2.5.43), removal of the big kernel lock (2.6.37), MCS locks and queued spinlocks (3.15, 4.2) |
| block I/O | pluggable I/O schedulers (2.6.10), multi-queue block layer (3.13), BFQ and Kyber (4.12), legacy single-queue schedulers removed (5.0), io_uring (5.1) |
| networking | epoll (2.5.46), `SO_REUSEPORT` (3.9), anti-bufferbloat work: BQL, CoDel, TCP small queues (3.3 to 3.6), TCP Fast Open (3.7, on by default in 3.13), BBR (4.9), XDP (4.8) and `AF_XDP` (4.18), kernel TLS (4.13), `MSG_ZEROCOPY` (4.14), Early Departure Time pacing (4.20), Multipath TCP (5.6) |
| observability | delay accounting (2.6.18), per-task I/O accounting (2.6.20), tracepoints (2.6.28), perf (2.6.31), uprobes (3.5), extended BPF (3.18 onward), `perf c2c` for false sharing (4.10), pressure stall information, PSI (4.20) |
| resource control | cpusets (2.6.12), cgroups (2.6.24), overlayfs (3.18), cgroup v2 (4.5; CPU controller 4.15) |

Since the book (5.8), the changes most likely to show up in your measurements:

| Kernel | Change |
|---|---|
| 6.1 | MGLRU: a new page reclaim algorithm that picks better pages to evict |
| 6.6 | EEVDF replaces CFS as the normal (`SCHED_OTHER`) scheduler |
| 6.12 | sched_ext: load a CPU scheduler written in BPF at runtime |
| 6.12 | `PREEMPT_RT` merged: real-time Linux without out-of-tree patches |

io_uring also kept growing, from disk I/O to networking and most other syscalls.

## Boot time with systemd

systemd starts services in parallel and records how long each took (see [systemd]({{ site.baseurl }}{% link _modules/06-03-systemd.md %})). Start with the total:

```
$ systemd-analyze
Startup finished in 2.104s (kernel) + 6.871s (userspace) = 8.975s
multi-user.target reached after 6.842s in userspace.
```

Then find the **critical chain**: the units that the boot actually waited on, one after the other.

```
$ systemd-analyze critical-chain
multi-user.target @6.842s
└─docker.service @4.913s +1.902s
  └─network-online.target @4.904s
    └─systemd-networkd-wait-online.service @1.201s +3.701s
      └─systemd-networkd.service @1.034s +160ms
        └─systemd-udevd.service @622ms +398ms
```

`@` is when the unit became active, `+` how long it took to start. Here waiting for the network costs 3.7 s, and docker waits for that. Only units on this chain make the boot longer.

| Command | Shows |
|---|---|
| `systemd-analyze blame` | units sorted by how long they took to start. Many ran in parallel and delayed nothing |
| `systemd-analyze critical-chain unit` | the chain to one unit |
| `systemd-analyze plot > boot.svg` | a timeline of the whole boot |

## Meltdown and KPTI

**Meltdown** (2018) let user programs read kernel memory on affected Intel CPUs through speculative execution. The Linux fix, **kernel page table isolation** (KPTI, Linux 4.15, backported to 4.14), gives user mode its own page tables with the kernel unmapped. Every syscall and interrupt now switches page tables, and without help that flushes the TLB.

- **PCID** (process-context IDs) lets TLB entries survive the switch, which removes most of the cost. Look for `pcid` in `/proc/cpuinfo`.
- The cost grows with the syscall rate. Measured slowdowns ranged from under 1% to several percent for syscall-heavy services.
- To reduce it: make fewer syscalls (find them with a tracer), and use huge pages so the TLB warms up faster.

```
$ cat /sys/devices/system/cpu/vulnerabilities/meltdown
Mitigation: PTI
```

AMD CPUs and newer Intel generations print `Not affected` and don't need KPTI. The same directory lists every other CPU flaw (Spectre variants, Retbleed and more) and its mitigation; several of those also cost performance.

> **Note:** the `mitigations=off` boot parameter removes these costs but reopens the holes. Only consider it on machines that never run untrusted code, and measure before and after.

## Extended BPF

**BPF** began as the Berkeley Packet Filter for `tcpdump`. Since 2014 Linux has **extended BPF**: a general way to run small programs inside the kernel, safely, when an event fires. It is used for observability, networking (XDP), security and now even scheduling.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 232" role="img" aria-label="A front end such as bpftrace or BCC sends BPF bytecode to the verifier, which checks it is safe. The JIT compiles it to native code. The BPF program runs when an event fires: kprobes, uprobes, tracepoints, USDT probes, perf events or sockets. It writes to maps and ring buffers, which the front end reads.">
    <defs><marker id="linux-bpf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H248" marker-end="url(#linux-bpf-head)" />
    <path class="edge" d="M381 30H458" marker-end="url(#linux-bpf-head)" />
    <path class="edge" d="M515 50V98" marker-end="url(#linux-bpf-head)" />
    <path class="edge" d="M398 120H223" marker-end="url(#linux-bpf-head)" />
    <path class="edge" d="M86 98V52" marker-end="url(#linux-bpf-head)" />
    <path class="edge" d="M515 188V142" marker-end="url(#linux-bpf-head)" />
    <text class="edge-label" x="210" y="16">bytecode</text>
    <text class="edge-label" x="420" y="16">safe</text>
    <text class="edge-label" x="552" y="80">native</text>
    <text class="edge-label" x="310" y="110">writes</text>
    <text class="edge-label" x="120" y="80">reads</text>
    <text class="edge-label" x="560" y="170">fires on</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">bpftrace, BCC</text></g>
    <g class="node node--call"><rect x="250" y="10" width="130" height="40" rx="8" /><text x="315" y="30">verifier</text></g>
    <g class="node node--call"><rect x="460" y="10" width="110" height="40" rx="8" /><text x="515" y="30">JIT</text></g>
    <g class="node node--ok"><rect x="400" y="100" width="230" height="40" rx="8" /><text x="515" y="120">BPF program</text></g>
    <g class="node node--call"><rect x="1" y="100" width="220" height="40" rx="8" /><text x="111" y="120">maps, ring buffer</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="113" height="36" rx="8" /><text x="57" y="208">kprobes</text></g>
    <g class="node node--muted"><rect x="122" y="190" width="113" height="36" rx="8" /><text x="178" y="208">uprobes</text></g>
    <g class="node node--muted"><rect x="243" y="190" width="113" height="36" rx="8" /><text x="299" y="208">tracepoint</text></g>
    <g class="node node--muted"><rect x="364" y="190" width="113" height="36" rx="8" /><text x="420" y="208">USDT</text></g>
    <g class="node node--muted"><rect x="485" y="190" width="113" height="36" rx="8" /><text x="541" y="208">perf event</text></g>
    <g class="node node--muted"><rect x="606" y="190" width="113" height="36" rx="8" /><text x="662" y="208">sockets</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel</figcaption>
</figure>

| Part | Role |
|---|---|
| instruction set | a small virtual CPU; programs are compiled to BPF bytecode |
| **verifier** | rejects any program that could crash the kernel, loop forever or read memory it shouldn't |
| JIT | compiles the checked bytecode to native instructions |
| helpers | the kernel functions a BPF program is allowed to call |
| **maps** | key-value storage shared with user space: counters, histograms, stacks |
| ring buffer | a fast queue for per-event output (5.8) |
| BTF | type information, so one compiled program runs on many kernel versions |
| event sources | kprobes and uprobes (any kernel or user function), tracepoints and USDT probes (stable, built-in points), perf events (sampling, counters), sockets and XDP |

Why it matters for performance: a BPF program can summarize in the kernel. It times each I/O, adds the result to a histogram in a map, and user space only reads the finished histogram. Tracing that would have been too expensive with per-event output becomes cheap enough for production. The bcc tools and bpftrace, covered later in the course, are built this way.

```
# bpftrace -e 'tracepoint:syscalls:sys_exit_read /args.ret > 0/ { @bytes = hist(args.ret); }'
Attaching 1 probe...
^C
@bytes:
[1]                   312 |@@@@@                                               |
[2, 4)                 41 |                                                    |
[4, 8)                  0 |                                                    |
[8, 16)               877 |@@@@@@@@@@@@@@                                      |
[16, 32)              120 |@@                                                  |
[32, 64)               64 |@                                                   |
[64, 128)             210 |@@@                                                 |
[128, 256)             98 |@                                                   |
[256, 512)            405 |@@@@@@                                              |
[512, 1K)            3105 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[1K, 2K)              702 |@@@@@@@@@@@                                         |
[2K, 4K)              233 |@@@                                                 |
[4K, 8K)             1260 |@@@@@@@@@@@@@@@@@@@@@                               |
```

`bpftool prog list` shows every BPF program loaded right now. On a current distribution systemd already loads several.

> **Key idea:** Linux keeps adding performance features, and the newest ones (io_uring, BPF, sched_ext) let you move work into or around the kernel on your own terms. Know your kernel version: it decides which tools and tunings exist.

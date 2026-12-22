---
title: "Resource usage"
order: 5
level: monitoring
summary: "Read CPU time, priorities, load average, memory, page faults and disk I/O, system-wide and per process."
topics: ["load average", "vmstat", "iostat", "page faults"]
takeaways:
  - "`time` splits a run into `real` (wall clock), `user` (own code) and `sys` (kernel work for it)."
  - "Nice runs from -20 to 19, default 0; `nice -n 10 cmd` starts a job politely and regular users can only raise the value."
  - "Load average counts runnable and `D`-state processes over 1, 5 and 15 minutes; compare it with `nproc`."
  - "In `free`, watch `available`, not `free`; steady `so` in `vmstat` means memory is short."
  - "`iostat`, `iotop` and `pidstat` find disk and per-process hogs; `iotop` needs root."
---

## Which tool for what

The kernel shares three hardware resources among processes: CPU, memory and I/O. Each has its tools:

| Question | System-wide | Per process |
|---|---|---|
| how busy is the CPU? | `uptime`, `top` | `top`, `time`, `pidstat` |
| is memory short? | `free`, `vmstat` | `top` (`RES`), `ps -o maj_flt` |
| who is using the disk? | `iostat`, `vmstat` | `iotop`, `pidstat -d` |

> **Note:** don't tune a system that works. Distribution defaults are good. Use these tools to see what the kernel is doing, and to find the culprit when something is slow.

## CPU time

`time` runs a command and reports how long it took:

```
$ time ls
real    0m0.442s
user    0m0.052s
sys     0m0.091s
```

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 96" role="img" aria-label="Real time covers the whole run from start to finish. It is made of user time, running the program's own code, system time, the kernel working for the program, and time spent waiting.">
    <path class="edge" d="M2 36V26H718V36" />
    <text class="edge-label" x="360" y="16">real: start to finish</text>
    <g class="node node--proc"><rect x="2" y="44" width="200" height="44" rx="8" /><text x="102" y="66">user</text></g>
    <g class="node node--call"><rect x="206" y="44" width="150" height="44" rx="8" /><text x="281" y="66">sys</text></g>
    <g class="node node--muted"><rect x="360" y="44" width="358" height="44" rx="8" /><text x="539" y="66">waiting: I/O, others</text></g>
  </svg>
  <figcaption>real minus (user + sys) is roughly the time the process spent waiting</figcaption>
</figure>

| Field | Meaning |
|---|---|
| `user` | CPU time running the program's own code |
| `sys` | CPU time the kernel spent working for it: reading files, allocating memory |
| `real` | wall-clock time, including waits for the disk, the network and other processes |

On several cores, a multithreaded program can show `user + sys` greater than `real`.

> **Note:** `time` in bash is a shell builtin. The separate program `/usr/bin/time` (package `time`) reports more, including page faults.

## Priorities and nice

The kernel picks which process runs next partly by **priority**. In `top`, two columns show it:

| Column | Meaning |
|---|---|
| `PR` | the priority the kernel uses now. For normal processes it is 20 + `NI`; lower runs first |
| `NI` | the **nice value**, your hint to the scheduler, from -20 to 19. Default 0 |

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 84" role="img" aria-label="Nice values go from minus 20, most CPU, through 0, the default, to 19, least CPU. Raising the value makes a process nicer to others; only root may set values below 0.">
    <defs><marker id="res-nice-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M182 30H268" marker-end="url(#res-nice-head)" />
    <path class="edge" d="M452 30H536" marker-end="url(#res-nice-head)" />
    <text class="edge-label" x="225" y="20">nicer</text>
    <text class="edge-label" x="494" y="20">nicer</text>
    <text class="edge-label" x="91" y="74">below 0: root only</text>
    <g class="node node--call"><rect x="1" y="10" width="180" height="40" rx="8" /><text x="91" y="30">-20 most CPU</text></g>
    <g class="node node--ok"><rect x="270" y="10" width="180" height="40" rx="8" /><text x="360" y="30">0 default</text></g>
    <g class="node node--muted"><rect x="538" y="10" width="180" height="40" rx="8" /><text x="628" y="30">19 least CPU</text></g>
  </svg>
  <figcaption>A higher nice value means you are nicer: the process yields CPU to others</figcaption>
</figure>

| Command | What it does |
|---|---|
| `nice -n 10 cmd` | start `cmd` with nice value 10 |
| `renice 19 pid` | make a running process as nice as possible |
| `ps -l` | shows `PRI` and `NI` too |

A big background job at nice 19 only gets the CPU when nothing else wants it. Regular users can only raise nice values; going below 0 needs root, and starving system processes that way is almost always a mistake.

## Load average

```
$ uptime
 14:02:11 up 3 days,  2:41,  1 user,  load average: 0.52, 0.41, 0.38
```

The three numbers are averages over the last **1, 5 and 15 minutes** of how many processes are runnable: running or waiting for a CPU. Most processes sleep, waiting for input, and don't count.

Compare the load with your number of cores (`nproc`):

| Load on a 4-core machine | Meaning |
|---|---|
| near 0 | idle |
| 1 | about one core busy all the time; `top` shows who |
| 4 | every core busy, no queue |
| well above 4 | processes wait in line for CPU (or for the disk, see below) |

A high load with a responsive system is fine: the processes just share the CPU and take longer. Busy servers that start many short processes can also show odd load numbers.

> **Note:** Linux also counts processes in state `D`, stuck waiting for disk or network storage. A high load with an idle CPU therefore points to I/O, not to computation. A high load with a system that crawls often means memory trouble: the kernel is **thrashing**, moving pages to and from swap all the time (see [Swap]({{ site.baseurl }}{% link _modules/04-03-swap.md %})).

## Memory

`free` gives the big picture (`/proc/meminfo` has every detail):

```
$ free -h
               total        used        free      shared  buff/cache   available
Mem:            15Gi       4.1Gi       6.0Gi       312Mi       5.4Gi        11Gi
Swap:          2.0Gi          0B       2.0Gi
```

`buff/cache` is RAM the kernel lends to the disk cache and gives back when programs need it. Watch **available**, not `free`: it estimates how much programs can still get without swapping.

### Pages and page faults

The kernel hands out memory in **pages**, usually 4 KiB (`getconf PAGE_SIZE` prints `4096`). A page table maps each process's virtual pages to real RAM, and the CPU's MMU translates every access through it (see [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %})).

The kernel loads and allocates pages only when a process first needs them: **demand paging**. When a process touches a page that isn't ready, it triggers a **page fault** and the kernel steps in:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="When a process touches a page, if the MMU already has it there is no fault. If not, but the page is in RAM, the kernel maps it: a minor fault. If the page is not in RAM, the kernel reads it from disk: a major fault.">
    <defs><marker id="res-pf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H218" marker-end="url(#res-pf-head)" />
    <path class="edge" d="M422 30H578" marker-end="url(#res-pf-head)" />
    <path class="edge" d="M320 50V93" marker-end="url(#res-pf-head)" />
    <path class="edge" d="M422 115H578" marker-end="url(#res-pf-head)" />
    <path class="edge" d="M320 135V200H578" marker-end="url(#res-pf-head)" />
    <text class="edge-label" x="500" y="20">yes</text>
    <text class="edge-label" x="338" y="76">no</text>
    <text class="edge-label" x="500" y="105">yes: map it</text>
    <text class="edge-label" x="460" y="190">no: read from disk</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">touch page</text></g>
    <g class="node node--muted"><rect x="220" y="10" width="200" height="40" rx="8" /><text x="320" y="30">MMU knows it?</text></g>
    <g class="node node--muted"><rect x="220" y="95" width="200" height="40" rx="8" /><text x="320" y="115">page in RAM?</text></g>
    <g class="node node--ok"><rect x="580" y="10" width="150" height="40" rx="8" /><text x="655" y="30">no fault</text></g>
    <g class="node node--proc"><rect x="580" y="95" width="150" height="40" rx="8" /><text x="655" y="115">minor fault</text></g>
    <g class="node node--call"><rect x="580" y="180" width="150" height="40" rx="8" /><text x="655" y="200">major fault</text></g>
  </svg>
  <figcaption>Minor faults are cheap and constant; many major faults slow everything down</figcaption>
</figure>

| Fault | What happened | Worry? |
|---|---|---|
| **minor** | the page is in RAM, the MMU just didn't know where (new memory, or its small cache was full) | no, thousands happen all the time |
| **major** | the page isn't in RAM: the kernel must read it from disk or swap | a few at program start are normal; a steady stream means memory is short |

See page faults per process:

```
$ /usr/bin/time cal > /dev/null
0.00user 0.00system 0:00.01elapsed 0%CPU (0avgtext+0avgdata 2816maxresident)k
256inputs+0outputs (2major+112minor)pagefaults 0swaps

$ ps -o pid,min_flt,maj_flt 20365
    PID  MINFL  MAJFL
  20365 834182     23
```

Run `cal` again and the major faults usually drop to 0: the kernel kept its pages in the cache. In `top`, press `f` and enable `nMaj` (total major faults) or `vMj` (since the last refresh).

## vmstat

`vmstat` gives a cheap, system-wide view of CPU, memory, swap and I/O. `vmstat 2` prints a line every 2 seconds:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>r b </code><small>procs</small></span>
    <span class="part part--2"><code>swpd free buff cache </code><small>memory</small></span>
    <span class="part part--4"><code>si so </code><small>swap</small></span>
    <span class="part part--3"><code>bi bo </code><small>io</small></span>
    <span class="part part--plain"><code>in cs </code><small>system</small></span>
    <span class="part part--1"><code>us sy id wa st</code><small>cpu</small></span>
  </div>
  <figcaption>vmstat's columns, grouped by its own header line</figcaption>
</figure>

```
$ vmstat 2
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd    free   buff   cache   si   so    bi    bo   in   cs us sy id wa st
 1  0      0 6120412 204312 5408120    0    0    12    30  210  380  6  2 92  0  0
 0  0      0 6119880 204312 5408136    0    0     0    48  402  611  1  0 99  0  0
 3  2      0 5980112 204680 5521904    0    0 19840   210 2446 4223 26  3 63  8  0
```

> **Note:** the first line is an average since boot. Read from the second line on.

| Column | Meaning |
|---|---|
| `r` / `b` | processes runnable / blocked waiting for I/O or memory |
| `swpd` | memory swapped out, in KiB. Not a problem by itself |
| `buff`, `cache` | RAM used for disk buffers and cache (see [Filesystems]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %})) |
| `si` / `so` | pages swapped in / out per second. **Steady `so` means memory is short** |
| `bi` / `bo` | blocks read from / written to disk per second |
| `in` / `cs` | interrupts / context switches per second |
| `us sy id wa st` | % CPU time: user, system (kernel), idle, waiting for I/O, stolen by the hypervisor |

The third line above shows a big program starting: user time jumps, `bi` climbs as it loads from disk, `wa` rises and a few processes are blocked (`b`). When memory runs out, `free`, `buff` and `cache` shrink, then `so` starts moving and `sy`, `bo` and `b` all grow. Newer versions add a `gu` column (time running virtual machines).

## Disk I/O

`iostat` and `pidstat` come with the `sysstat` package, `iotop` with its own. Install them if they are missing.

### iostat

```
$ iostat -d 2
Device             tps    kB_read/s    kB_wrtn/s    kB_dscd/s    kB_read    kB_wrtn    kB_dscd
nvme0n1          12.40       105.32       211.87         0.00    9493727   19011716          0
sda               0.02         0.11         0.00         0.00       1230          0          0
```

| Column | Meaning |
|---|---|
| `tps` | transfers (I/O requests) per second |
| `kB_read/s`, `kB_wrtn/s` | average read / write rate |
| `kB_read`, `kB_wrtn` | totals |
| `kB_dscd` | discarded blocks (TRIM on SSDs) |

| Option | What it does |
|---|---|
| `iostat 2` | repeat every 2 seconds; the first report covers the time since boot |
| `-d` | devices only, skip the CPU part |
| `-p ALL` | add partitions. They overlap with their disk, and don't have to add up to it |
| `-x` | extended stats, including `%util`: how busy the device is |

### iotop

`iotop` is `top` for disk I/O, and needs root:

```
# iotop
Total DISK READ:       4.76 K/s | Total DISK WRITE:     333.31 K/s
    TID  PRIO  USER     DISK READ  DISK WRITE  SWAPIN     IO>    COMMAND
    260 be/3 root        0.00 B/s   38.09 K/s  0.00 %  6.98 % [jbd2/nvme0n1p2-8]
   2611 be/4 alice       4.76 K/s   10.32 K/s  0.00 %  0.21 % tracker-miner-fs-3
```

It lists threads (`TID`), not processes. `PRIO` is the **I/O priority**: a class and a level, lower level first, so `be/3` beats `be/4`.

| Class | Meaning |
|---|---|
| `be` | best effort, fair sharing. Almost every process |
| `rt` | real time: served before everything else |
| `idle` | only when no one else needs the disk. No level |

`ionice` shows or changes it: `ionice -c 3 cmd` runs a command in the idle class. You will rarely need to.

> **Note:** on recent kernels the `SWAPIN` and `IO>` columns stay empty until you turn on delay accounting: `sysctl kernel.task_delayacct=1`.

## pidstat

`top` and `iotop` redraw the screen, so past values are lost. `pidstat` prints one line per interval, like `vmstat`, for a single process:

```
$ pidstat -p 1329 1
Linux 6.8.0-49-generic (box)    12/21/2026      _x86_64_        (8 CPU)

09:26:55 PM   UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
09:26:56 PM  1000      1329    8.00    0.00    0.00    0.00    8.00     1  myprocess
09:26:57 PM  1000      1329    3.00    1.00    0.00    0.00    4.00     3  myprocess
```

`CPU` is the core it ran on; `%guest` is time spent running a virtual machine. `-r` switches to memory, `-d` to disk, `-t` adds threads.

For history, `sar` (also in `sysstat`) records these statistics in the background, once its collection is enabled, so you can look back at what the system was doing at 3 a.m.

> **Deeper:** how the kernel does this, in Part II: [Syscalls & tools]({{ site.baseurl }}{% link _modules/21-08-scheduler-syscalls.md %}), [Address spaces]({{ site.baseurl }}{% link _modules/32-01-address-spaces.md %}).

> **Key idea:** load average, `free`'s available column and steady swap-out (`so`) tell you whether CPU or memory is the problem; `iostat` and `iotop` cover the disk. Then `top`, `pidstat` and `iotop` name the process.

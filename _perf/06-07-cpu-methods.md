---
title: "CPU methods"
order: 7
level: cpus
summary: "How to analyze and tune CPUs: the tools method, USE, workload characterization, profiling, cycle analysis, monitoring, static tuning, priorities, limits, binding and micro-benchmarks."
topics: ["USE method", "profiling", "IPC", "taskset"]
takeaways:
  - "Start with USE per CPU: errors first, then saturation (`vmstat` `r`, `/proc/pressure/cpu`), then utilization."
  - "Profile at 99 Hz and read the flame graph for wide plateaus, then look down to see why they are called."
  - "Use IPC from `perf stat` to decide whether cycles stall or do work."
  - "Lower the priority of backups and agents with `nice` or `chrt -i`; cap groups with `cpu.max`."
  - "Under CPU limits, measure against the limit too: a group can be throttled while the host is half idle."
---

## Pick a method

| Method | Type |
|---|---|
| tools method | observation |
| USE method | observation |
| workload characterization | observation, capacity planning |
| profiling | observation |
| cycle analysis | observation |
| performance monitoring | observation, capacity planning |
| static performance tuning | observation, capacity planning |
| priority tuning, resource controls, CPU binding | tuning |
| micro-benchmarking | experiment |

You don't need them all. A good default order:

<figure class="flow" style="--w: 724px">
  <svg viewBox="0 0 724 60" role="img" aria-label="Suggested order: performance monitoring, then the USE method, then profiling, then micro-benchmarking, then static performance tuning.">
    <defs><marker id="cmeth-order-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M114 30H140" marker-end="url(#cmeth-order-head)" />
    <path class="edge" d="M234 30H260" marker-end="url(#cmeth-order-head)" />
    <path class="edge" d="M374 30H400" marker-end="url(#cmeth-order-head)" />
    <path class="edge" d="M544 30H570" marker-end="url(#cmeth-order-head)" />
    <g class="node node--proc"><rect x="2" y="10" width="110" height="40" rx="8" /><text x="57" y="30">monitor</text></g>
    <g class="node node--proc"><rect x="142" y="10" width="90" height="40" rx="8" /><text x="187" y="30">USE</text></g>
    <g class="node node--call"><rect x="262" y="10" width="110" height="40" rx="8" /><text x="317" y="30">profile</text></g>
    <g class="node node--proc"><rect x="402" y="10" width="140" height="40" rx="8" /><text x="472" y="30">micro-bench</text></g>
    <g class="node node--ok"><rect x="572" y="10" width="150" height="40" rx="8" /><text x="647" y="30">static tuning</text></g>
  </svg>
  <figcaption>Watch first, find the busy resource, find why, measure, then check the configuration</figcaption>
</figure>

The tools themselves are described later in this section.

## Tools method

Run through the usual tools and check one thing in each. Simple, but slow, and blind to whatever the tools don't show.

| Tool | Check |
|---|---|
| `uptime`, `top` | load averages: going up or down? |
| `vmstat 1` | system-wide `us` + `sy`; near 100% means scheduler latency is likely |
| `mpstat -P ALL 1` | per CPU: one hot CPU points to a single-threaded limit |
| `top` | which processes and users use the most CPU |
| `pidstat 1` | split those top consumers into user and system time |
| `perf record`, `profile` | stack traces: **why** the CPUs are busy |
| `perf stat` | IPC: are the cycles doing work or stalling? |
| `turbostat` | the real clock rate. Unusually low? |
| `dmesg` | thermal throttling and machine check messages |

When something looks wrong, read every field of that tool's output, not just the one you came for. The basics of `top`, load averages and `pidstat` are in [top]({{ site.baseurl }}{% link _modules/08-01-top.md %}) and [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

## USE method

For each CPU, check utilization, saturation and errors. Errors are quickest, so start there.

| Metric | Linux sources |
|---|---|
| **Utilization**: time not idle | per CPU: `mpstat -P ALL 1` (100 − `%idle`); system: `vmstat 1`; per process: `top`, `pidstat 1` |
| **Saturation**: runnable threads waiting | `vmstat 1` `r` above the CPU count; `/proc/pressure/cpu`; run queue latency (`runqlat`); throttling in a cgroup's `cpu.stat` |
| **Errors** | CPUs taken offline (`lscpu`), machine check errors in `dmesg` or `rasdaemon` |

```
$ cat /proc/pressure/cpu
some avg10=12.41 avg60=9.87 avg300=6.02 total=81234567123
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
```

`some avg10=12.41` means that over the last 10 seconds, some runnable thread was waiting for a CPU 12.41% of the time. This **pressure stall information** (PSI) is a direct saturation metric.

> **Note:** under CPU limits (containers, cloud), measure utilization against the **limit** as well as the physical CPUs. A group can hit its quota and be throttled while the host is half idle. Some processors also take a CPU offline by themselves when its correctable errors increase, so "all CPUs online" is a quick error check.

## Workload characterization

Describe the load you are given, not how well it is served. The basic attributes:

| Attribute | Where to get it |
|---|---|
| load averages | `uptime` (on Linux they include tasks waiting for disk, too) |
| user/system time ratio | `vmstat 1`, `mpstat 1` |
| system call rate | `perf stat -e raw_syscalls:sys_enter -a` |
| voluntary context switch rate | `pidstat -w 1` (`cswch/s`) |
| interrupt rate | `vmstat 1` (`in`), `mpstat -I SUM 1` |

Put them together into a short description, for example: *"On a 32-CPU API server, load averages sit between 18 and 26 during business hours. User/system is about 80/20, with around 150,000 system calls and 40,000 voluntary context switches per second."* I/O-bound work shows more system time, more system calls and more voluntary switches (threads block for I/O) than CPU-bound work.

For a deeper look, answer these:

- What is the utilization system-wide, per CPU, per core?
- How parallel is the load? How many threads?
- Which applications, users and kernel threads use the CPUs, and how much?
- How much CPU do interrupts use?
- Why are the CPUs busy (user and kernel call paths)? That is profiling.
- What kinds of stall cycles happen? That is cycle analysis.

## Profiling

A CPU profile shows **where** CPU time goes, as functions and stack traces. Two ways to build one:

| Approach | How | Overhead |
|---|---|---|
| **timer-based sampling** | record the running function and stack trace at a fixed rate per CPU, typically **99 Hz** | low; fine in production |
| **function tracing** | instrument every function call and time it | high, often 10% or more |

99 Hz instead of 100 avoids sampling in lockstep with activity that runs on a 100 Hz timer. Sampling only sees what is on-CPU:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 166" role="img" aria-label="A timeline. Function A runs, then calls B, then the thread makes a system call and is off-CPU, then A runs again and briefly calls C. Six samples are taken at a fixed rate: A, A, A calling B, nothing, nothing, and A. The off-CPU time leaves no samples and C is too short to be sampled.">
    <text class="edge-label" x="360" y="14">timer samples</text>
    <g class="node node--proc"><rect x="20" y="94" width="340" height="30" rx="6" /><text x="130" y="109">A()</text></g>
    <g class="node node--ok"><rect x="240" y="60" width="120" height="30" rx="6" /><text x="265" y="75">B()</text></g>
    <g class="node node--muted"><rect x="364" y="60" width="174" height="64" rx="6" /><text x="465" y="80">syscall</text><text x="465" y="104">off-CPU</text></g>
    <g class="node node--proc"><rect x="542" y="94" width="158" height="30" rx="6" /><text x="575" y="109">A()</text></g>
    <g class="node node--call"><rect x="652" y="60" width="22" height="30" rx="4" /><text x="663" y="75">C</text></g>
    <path class="edge" d="M80 24V134M190 24V134M300 24V134M410 24V134M520 24V134M630 24V134" style="stroke-dasharray: 3 4" />
    <text class="edge-label" x="80" y="154">A</text>
    <text class="edge-label" x="190" y="154">A</text>
    <text class="edge-label" x="300" y="154">A;B</text>
    <text class="edge-label" x="410" y="154">-</text>
    <text class="edge-label" x="520" y="154">-</text>
    <text class="edge-label" x="630" y="154">A</text>
  </svg>
  <figcaption>The wait in the system call leaves no samples, and C runs too briefly to be caught</figcaption>
</figure>

A full profile records both the user-level and the kernel stack of each sample. Recording only the instruction pointer is cheaper and sometimes enough.

```
# perf record -F 99 -a -g -- sleep 30           # sample all CPUs for 30 s
# perf report --stdio
# perf script | stackcollapse-perf.pl | flamegraph.pl > cpu.svg
# profile-bpfcc -F 99 -adf 30 > cpu.folded      # bcc (Ubuntu name): counts in kernel
```

A 30-second profile of a busy server holds tens of thousands of stack traces. That causes two problems, and each tool solves one:

| Problem | Solution |
|---|---|
| writing every sample to disk perturbs the system | BPF-based `profile` summarizes stacks in kernel memory and writes only the counts |
| nobody can read 50,000 stacks | summarize them as a **flame graph**. `perf` keeps the raw, timestamped samples, so you can reprocess them later |

To find wins in a flame graph:

1. Look along the top for wide **plateaus**: one function on-CPU in many samples. Often a quick fix.
2. Look down from there to see **why** it is called. Avoiding the caller can be a bigger win than speeding up the function.
3. Look for many small frames with a common cause, such as lock handling. An inverted (icicle) graph makes these easier to spot.

## Cycle analysis

Use hardware counters (see [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %})) to see what the cycles are spent on:

1. Measure **IPC** with `perf stat`.
2. **Low IPC** (below about 0.2 to 0.5): find which stalls dominate: cache misses, TLB misses, memory, branch mispredictions. On recent Intel CPUs, `perf stat --topdown -a -- sleep 10` splits cycles into frontend bound, backend bound, bad speculation and retiring; on AMD the `PipelineL1` metric group (`perf stat -M PipelineL1`) does the same.
3. **High IPC** (above about 1): look for ways to run fewer instructions.

Counters can also **sample**: interrupt every N events and record the stack, so you see which code causes, say, LLC misses (`perf record -e LLC-load-misses -c 10000 -g`). The recorded instruction can be slightly off (**skid**); precise modes fix that: PEBS on Intel, IBS on AMD (`perf record -e cycles:pp`). Expect to read processor manuals, or use vendor analyzers such as Intel VTune and AMD uProf.

## Performance monitoring

Record over time:

- **utilization** per CPU, not just the average, and against any CPU limits;
- **saturation**: run queue length, PSI, or scheduler latency.

> **Note:** 1-minute or 5-minute averages hide bursts. Record per second where you can, and remember that bursts happen within a second too; saturation metrics catch them.

## Static performance tuning

Check the configuration, not the load:

| Question | How to check |
|---|---|
| How many CPUs? Cores or hardware threads? | `lscpu` |
| How big are the caches, and are they shared? | `lscpu --caches` |
| Clock rate, turbo, power-saving settings? | `cpupower frequency-info`, the BIOS setup |
| Microcode version? Security mitigations that cost performance? | `grep -m1 microcode /proc/cpuinfo`, `grep . /sys/devices/system/cpu/vulnerabilities/*` |
| Known bugs in this CPU model or firmware? | the vendor's errata and BIOS release notes |
| GPUs or other accelerators present and in use? | `lspci`, `nvidia-smi` |
| CPU limits imposed? | the cgroup's `cpu.max`, the cloud instance type |

The last one matters most in the cloud, where CPU is almost always limited.

## Priority tuning

Find low-priority work (monitoring agents, backups, batch reports) and lower its priority, so important work waits less:

| Command | Effect |
|---|---|
| `nice -n 19 cmd`, `renice 19 -p PID` | smallest share in the fair class |
| `chrt -b 0 cmd` | `SCHED_BATCH`: CPU-bound, doesn't preempt interactive work |
| `chrt -i 0 cmd` | `SCHED_IDLE`: only spare CPU |
| `chrt -f 50 cmd` | real-time FIFO: runs before every normal thread |

Then check that it worked: scheduler latency for the important work should drop. A user can be allowed negative nice values without root via `RLIMIT_NICE` (`prlimit --nice`).

> **Note:** real-time priority removes scheduler latency, but a real-time thread stuck in a loop can take a CPU from everything, including the shell you need to fix it. Limit it with `RLIMIT_RTTIME` (`prlimit --rttime`). By default the kernel keeps about 5% of each second for normal threads, which may be just enough to log in.

## Resource controls

cgroups cap or share CPU between groups of processes (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})):

| cgroup v2 file | Meaning |
|---|---|
| `cpu.max` | a hard limit: `200000 100000` means 200 ms of CPU every 100 ms, or 2 CPUs |
| `cpu.weight` | a share used only when CPUs are contended: default 100, range 1 to 10000 |
| `cpu.stat` | usage, and `nr_throttled` / `throttled_usec` when the limit bit |

systemd sets the same with `CPUQuota=` and `CPUWeight=`. Tuning examples come later in this section.

## CPU binding

Keeping threads on a fixed set of CPUs keeps their caches warm and, on NUMA systems, their memory local:

| Way | How |
|---|---|
| **binding** to one CPU or a set | `taskset -c 0-3 cmd`, or `taskset -cp 4-7 PID` for a running process |
| CPUs **and** memory of one NUMA node | `numactl --cpunodebind=0 --membind=0 cmd` |
| **exclusive** CPU sets: nobody else may use them | cgroup v2 `cpuset.cpus` plus `cpuset.cpus.partition` set to `root` or `isolated`; systemd `AllowedCPUs=` |

> **Note:** a bound thread waits for its own CPUs even when others are idle. Exclusive sets keep caches warmest, but their CPUs sit unused when the owner is idle.

## Micro-benchmarking

A CPU micro-benchmark times a simple operation repeated many times:

| What it tests | Examples |
|---|---|
| CPU instructions | integer and floating-point math, loads and stores, branches |
| memory access | the latency of each cache level, memory bandwidth |
| a language runtime | the same tests in a compiled or interpreted language |
| operating system calls | cheap system calls, process creation, context switches |

Know what you are really measuring:

- Results often compare **compilers** (versions and flags) rather than CPUs.
- Many benchmarks are **single-threaded**: a 4-CPU box can beat a 64-CPU box on them and lose badly on real parallel work.
- Turbo and thermal limits change the clock during the run; record it with `turbostat`.

> **Key idea:** start with utilization and saturation per CPU (USE, PSI), profile to learn why the CPUs are busy, and use IPC to learn whether the cycles do real work. Then tune priorities, limits and placement, and check the configuration.

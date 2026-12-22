---
title: "Classic tools"
order: 8
level: cpus
summary: "uptime, PSI, vmstat, mpstat, sar, ps, top, pidstat and time: what to read in each for CPU work."
topics: ["mpstat", "PSI", "pidstat", "vmstat"]
takeaways:
  - "PSI measures CPU saturation only; load averages mix utilization and saturation, and count `D` state tasks too."
  - "In `vmstat`, `r` above the CPU count means a queue; high `sy` points to syscalls, interrupts or kernel work."
  - "In `mpstat -P ALL`, one CPU at 100% `%usr` means a single-threaded limit, and one hot `%soft` CPU means interrupts land there."
  - "`ps` `%CPU` is a lifetime average, and `pidstat` `%wait` is time a task was runnable but waiting for a CPU."
  - "`time`: `real` far above `user + sys` means waiting; `(user + sys) / real` is the average CPUs busy."
---

## From the system down to a process

These tools ship with almost every distribution (`procps` and `sysstat`). Each answers one question, and together they take you from "is the CPU the problem?" to "which process?". Then [perf]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}) and the [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}) tell you which code.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 92" role="img" aria-label="Start with uptime to see demand, then vmstat to see if CPUs are busy or queued, mpstat to see which CPU, pidstat to see which process, and finally perf or BPF tools to see which code.">
    <defs><marker id="classic-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 30H158" marker-end="url(#classic-head)" />
    <path class="edge" d="M280 30H318" marker-end="url(#classic-head)" />
    <path class="edge" d="M440 30H478" marker-end="url(#classic-head)" />
    <path class="edge" d="M600 30H638" marker-end="url(#classic-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="118" height="40" rx="8" /><text x="60" y="30">uptime</text></g>
    <g class="node node--proc"><rect x="160" y="10" width="118" height="40" rx="8" /><text x="219" y="30">vmstat</text></g>
    <g class="node node--proc"><rect x="320" y="10" width="118" height="40" rx="8" /><text x="379" y="30">mpstat</text></g>
    <g class="node node--proc"><rect x="480" y="10" width="118" height="40" rx="8" /><text x="539" y="30">pidstat</text></g>
    <g class="node node--ok"><rect x="640" y="10" width="118" height="40" rx="8" /><text x="699" y="30">perf, BPF</text></g>
    <text class="edge-label" x="60" y="74">demand?</text>
    <text class="edge-label" x="219" y="74">busy, queued?</text>
    <text class="edge-label" x="379" y="74">which CPU?</text>
    <text class="edge-label" x="539" y="74">which process?</text>
    <text class="edge-label" x="699" y="74">which code?</text>
  </svg>
  <figcaption>Each tool narrows the question for the next one</figcaption>
</figure>

## uptime and PSI

The basics of load averages are in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}). For CPU work, remember three things:

- Compare the 1- and 15-minute values: rising means the problem is getting worse, falling means you may have missed it.
- The averages are exponentially damped. One new busy thread pushes the 1-minute value to only about 0.6 after a minute.
- On Linux the load counts tasks in state `D` too (disk and lock waits), so it measures demand on the whole system, not just the CPUs. Glance at it, then move on.

**Pressure stall information** (PSI, Linux 4.20+) is the better number for CPU saturation. It reports the share of time tasks were stalled waiting for a CPU:

```
$ cat /proc/pressure/cpu
some avg10=48.72 avg60=47.10 avg300=31.55 total=918273645
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
```

| | Load averages | PSI |
|---|---|---|
| resources | everything, mixed together | `cpu`, `memory`, `io` separately |
| unit | tasks running plus waiting | % of time some task was waiting |
| windows | 1, 5, 15 minutes | 10, 60, 300 seconds |
| shows | utilization and saturation | saturation only |

On a 4-CPU machine:

| Busy threads | Load average | `cpu` `some avg10` |
|---|---|---|
| 2 | 2.0 | 0 |
| 4 | 4.0 | 0 |
| 6 | 6.0 | about 50 |
| 8 | 8.0 | about 100 |

The CPU `full` line is always zero system-wide; it only means something in a cgroup's own `cpu.pressure` file (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})).

## vmstat

The column meanings are covered in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}). For CPUs, read `r` and the last block:

```
$ vmstat 1
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0      0 802144  91220 5120344    0    0     3    21  512  830  4  1 95  0  0  0
14  0      0 801960  91220 5120360    0    0     0   144 9310 21840 71 27  2  0  0  0
13  0      0 801712  91220 5120376    0    0     0    96 9122 20513 73 26  1  0  0  0
```

| Column | What to look for |
|---|---|
| `r` | runnable tasks: running **plus** waiting. Above the CPU count (8 here) means a queue |
| `us` + `sy` | how busy the CPUs are, averaged over all of them |
| `sy` | a large share (here 27%) points to syscalls, interrupts or kernel work |
| `wa` | idle time while I/O is outstanding: idle, not busy |
| `st` | stolen by the hypervisor for other guests: a busy neighbor or used-up CPU credits |
| `gu` | time running guest VMs (procps-ng 4.0 and later) |

## mpstat

`vmstat` averages all CPUs together; `mpstat -P ALL 1` shows each one:

```
$ mpstat -P ALL 1
Linux 6.8.0-51-generic (db1)   12/21/2026   _x86_64_   (4 CPU)

10:42:11  CPU    %usr  %nice   %sys %iowait   %irq  %soft %steal %guest %gnice  %idle
10:42:12  all   31.30   0.00   8.79    0.25   0.00   3.00   0.00   0.00   0.00  56.66
10:42:12    0   12.12   0.00   5.05    1.01   0.00   0.00   0.00   0.00   0.00  81.82
10:42:12    1   98.00   0.00   2.00    0.00   0.00   0.00   0.00   0.00   0.00   0.00
10:42:12    2    9.00   0.00  17.00    0.00   0.00  11.00   0.00   0.00   0.00  63.00
10:42:12    3    6.06   0.00  11.11    0.00   0.00   1.01   0.00   0.00   0.00  81.82
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>%usr %nice </code><small>user</small></span>
    <span class="part part--2"><code>%sys %irq %soft </code><small>kernel</small></span>
    <span class="part part--4"><code>%steal %guest %gnice </code><small>virtualization</small></span>
    <span class="part part--3"><code>%iowait %idle</code><small>not running</small></span>
  </div>
  <figcaption>mpstat splits each CPU's time into four groups</figcaption>
</figure>

| Pattern | Likely cause |
|---|---|
| one CPU near 100% `%usr`, others idle (CPU 1 above) | a single-threaded program has hit its limit; more CPUs won't help |
| one CPU high in `%soft` or `%irq` (CPU 2 above) | network or disk interrupts all land on that CPU |
| high `%sys` on every CPU | syscall-heavy workload or kernel lock contention |
| `%steal` above a few percent | the VM doesn't get the CPU it thinks it has |

`%usr` excludes niced time, which goes in `%nice`. `mpstat -I SUM 1` adds interrupt rates.

## sar

`sar` (also `sysstat`) shows the same numbers live, and keeps history once collection is on: on Debian and Ubuntu set `ENABLED="true"` in `/etc/default/sysstat`, then `systemctl enable --now sysstat`.

| Command | Shows |
|---|---|
| `sar -u 1` | all-CPU average, like `mpstat` |
| `sar -P ALL 1` | per CPU, like `mpstat -P ALL` |
| `sar -q 1` | `runq-sz` (same as `vmstat`'s `r`), `plist-sz`, load averages, `blocked` |
| `sar -q CPU 1` | CPU pressure from PSI: `%scpu-10`, `%scpu-60`, `%scpu-300` |
| `sar -w 1` | context switches per second |
| `sar -u -f /var/log/sysstat/sa21` | the 21st of the month, from the archive (`/var/log/sa/` on Fedora and RHEL) |

## ps

`ps` is covered in [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}). Two CPU columns matter, and both are easy to misread:

| Column | Meaning on Linux |
|---|---|
| `TIME` | total CPU time (user + system) since the process started |
| `%CPU` | that time divided by the process's age: a **lifetime average**, not what it is doing now. Not divided by the CPU count, so two busy threads show 200% |

```
$ ps -eo pid,psr,%cpu,time,comm --sort=-%cpu | head -4
    PID PSR %CPU     TIME COMMAND
   4817   1 98.6 01:12:40 pg_dump
   1290   2 12.3 14:02:31 postgres
    911   0  0.4 00:21:07 node_exporter
```

`psr` is the CPU it last ran on. Add `-L` to list threads.

## top

[top]({{ site.baseurl }}{% link _modules/08-01-top.md %}) shows current usage: `%CPU` covers the last refresh interval only.

| Key or fact | Why it matters |
|---|---|
| `1` | one line per CPU, to spot a hot CPU |
| `H` | show threads instead of processes |
| `I` | toggle "Irix mode": by default a process can show 200%; off, `%CPU` is divided by the CPU count |
| `%Cpu(s)` line | `us`, `sy`, `ni`, `id`, `wa`, `hi`, `si`, `st`: the same split as `mpstat` |
| short-lived processes | missed between refreshes. Builds and scripts can burn CPU that `top` never shows; use `execsnoop` (BPF) or `atop` |
| its own cost | `top` reads `/proc` for every process; on a box with thousands of them it can rank itself near the top |

## pidstat

[pidstat]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) prints a rolling, per-process breakdown, so values don't vanish on refresh:

```
$ pidstat 1
10:51:03      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
10:51:04     1000     22014   99.00    1.00    0.00    0.00  100.00     3  xz
10:51:04     1000     22013    1.00   14.00    0.00    2.00   15.00     0  tar
10:51:04        0       812    0.00    2.00    0.00    0.00    2.00     1  kworker/1:2
```

`xz` is CPU-bound in user mode (compressing); `tar` spends its time in the kernel reading files. `%wait` is time the task was runnable but **waiting for a CPU**: a per-process saturation metric.

| Option | Adds |
|---|---|
| `-p ALL` | idle processes too |
| `-t` | one line per thread |
| `-w` | voluntary and involuntary context switches |
| `-p PID` | one process only |

## time

`time` runs one command and splits its life into `real`, `user` and `sys` (see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})). Two quick readings:

```
$ time sha256sum backup.img
real    0m9.412s
user    0m3.020s
sys     0m0.611s
```

`real` is far above `user + sys`: about 5.8 s went to waiting, here for disk reads. Run it again with the file cached and `real` drops close to 3.6 s.

```
$ time make -j8
real    1m2.118s
user    6m51.402s
sys     0m48.270s
```

`user + sys` is about 7.4 times `real`: on average 7.4 CPUs were busy. The build scales well on 8 CPUs.

`/usr/bin/time -v` (package `time`) adds counters the shell builtin lacks:

```
$ /usr/bin/time -v ./report.sh
        ...
        Percent of CPU this job got: 34%
        Maximum resident set size (kbytes): 51288
        Voluntary context switches: 4120
        Involuntary context switches: 93
        ...
```

Many voluntary switches mean the command often blocked (I/O, locks); many involuntary ones mean it was preempted, a sign of CPU contention.

> **Key idea:** go from the whole system to one process: PSI or `vmstat`'s `r` for saturation, `mpstat -P ALL` for hot CPUs, `pidstat` for the culprit. Remember that `ps`'s `%CPU` is a lifetime average, and that `top` and `ps` show 200% for two busy threads.

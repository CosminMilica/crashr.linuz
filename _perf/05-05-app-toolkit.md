---
title: "The app toolkit"
order: 5
level: applications
summary: "perf, profile, offcputime, strace, execsnoop, syscount and bpftrace: which question each answers, with one example each."
topics: ["perf", "offcputime", "execsnoop", "bpftrace"]
takeaways:
  - "`perf` and BCC `profile` sample CPU stacks; `profile` sums them in the kernel, so it costs less."
  - "`offcputime` adds up blocked time per stack, and a blue flame graph marks it as off-CPU."
  - "`perf trace -s` and `syscount` summarize syscalls far more cheaply than `strace`."
  - "`strace` stops the process at every syscall, even filtered ones, and can run it ten times slower."
  - "`execsnoop` catches short-lived processes that `top` never shows."
---

## Which tool for which question

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 240" role="img" aria-label="Where is the CPU time going: perf record or profile. Why are threads blocked: offcputime. Which syscalls and how many: syscount or perf trace, then strace. What is being launched: execsnoop. A custom question: bpftrace.">
    <defs><marker id="toolkit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M412 28H468" marker-end="url(#toolkit-head)" />
    <path class="edge" d="M412 74H468" marker-end="url(#toolkit-head)" />
    <path class="edge" d="M412 120H468" marker-end="url(#toolkit-head)" />
    <path class="edge" d="M412 166H468" marker-end="url(#toolkit-head)" />
    <path class="edge" d="M412 212H468" marker-end="url(#toolkit-head)" />
    <g class="node node--muted"><rect x="10" y="10" width="400" height="36" rx="8" /><text x="210" y="28">Where does the CPU time go?</text></g>
    <g class="node node--muted"><rect x="10" y="56" width="400" height="36" rx="8" /><text x="210" y="74">Why are threads blocked?</text></g>
    <g class="node node--muted"><rect x="10" y="102" width="400" height="36" rx="8" /><text x="210" y="120">Which syscalls, how many, how long?</text></g>
    <g class="node node--muted"><rect x="10" y="148" width="400" height="36" rx="8" /><text x="210" y="166">What is being launched?</text></g>
    <g class="node node--muted"><rect x="10" y="194" width="400" height="36" rx="8" /><text x="210" y="212">Anything more specific?</text></g>
    <g class="node node--proc"><rect x="470" y="10" width="220" height="36" rx="8" /><text x="580" y="28">perf, profile</text></g>
    <g class="node node--proc"><rect x="470" y="56" width="220" height="36" rx="8" /><text x="580" y="74">offcputime</text></g>
    <g class="node node--proc"><rect x="470" y="102" width="220" height="36" rx="8" /><text x="580" y="120">syscount, strace</text></g>
    <g class="node node--proc"><rect x="470" y="148" width="220" height="36" rx="8" /><text x="580" y="166">execsnoop</text></g>
    <g class="node node--proc"><rect x="470" y="194" width="220" height="36" rx="8" /><text x="580" y="212">bpftrace</text></g>
  </svg>
  <figcaption>Profile first, then trace what the profile points at</figcaption>
</figure>

| Tool | From | Does |
|---|---|---|
| `perf` | linux-tools / perf package | CPU profiling, flame graph input, syscall tracing with `perf trace` |
| `profile` | BCC | CPU profiling, stacks summed inside the kernel |
| `offcputime` | BCC | off-CPU profiling: blocked time by stack |
| `strace` | strace | syscall tracing with readable arguments, high overhead |
| `execsnoop` | BCC | every new process, system-wide |
| `syscount` | BCC | syscall counts and time, by syscall or by process |
| `bpftrace` | bpftrace | your own one-liners and short scripts |

All of these need root. BCC tools come from the `bpfcc-tools` package on Debian and Ubuntu, where every name gets a `-bpfcc` suffix (`execsnoop-bpfcc`, `offcputime-bpfcc`), and from `bcc-tools` on Fedora and RHEL, where they live in `/usr/share/bcc/tools/`. The examples below use the plain names.

Most of these tools print stack traces. If yours show `[unknown]` frames or stop after one or two functions, read [Broken stacks]({{ site.baseurl }}{% link _perf/05-06-broken-stacks.md %}) first.

## perf: CPU profiling

`perf` is the standard Linux profiler. Sample stacks (`-g`) on all CPUs (`-a`) 49 times a second for 30 seconds, then summarize:

```
# perf record -F 49 -a -g -- sleep 30
[ perf record: Woken up 4 times to write data ]
[ perf record: Captured and wrote 2.104 MB perf.data (5880 samples) ]
# perf report --stdio --no-children -g none --sort comm,sym | head -8
# Samples: 5K of event 'cycles:P'
# Event count (approx.): 41926384410
#
# Overhead  Command  Symbol
    28.41%  nginx    [.] deflate_slow
    11.07%  nginx    [k] rep_movs_alternative
     5.93%  nginx    [.] longest_match
```

`[.]` is user code, `[k]` kernel code. Here nginx spends over a third of its CPU compressing responses. `perf script` prints every sample with its full stack; turn those into a flame graph with the FlameGraph scripts:

```
# git clone https://github.com/brendangregg/FlameGraph
# perf script | ./FlameGraph/stackcollapse-perf.pl | ./FlameGraph/flamegraph.pl > cpu.svg
```

Open `cpu.svg` in a browser: you can click to zoom and search. `flamegraph.pl --colors=java` colors Java frames, `-h` lists the options.

### perf trace

`perf trace` is a syscall tracer like `strace`, but it uses per-CPU buffers instead of stopping the process, so it is far cheaper and can trace the whole system. Its argument decoding is less complete than strace's. Start with the summary (`-s`), then filter one syscall with `-e`:

```
# perf trace -s -p $(pgrep -o nginx)
^C
 Summary of events:

 nginx (2210), 30412 events, 99.6%

   syscall            calls  errors  total       min       avg       max       stddev
                                     (msec)    (msec)    (msec)    (msec)        (%)
   --------------- --------  ------ -------- --------- --------- ---------     ------
   epoll_wait          5071      0  4802.117     0.001     0.947    51.902      3.12%
   writev              4990      0    58.630     0.004     0.012     0.208      1.07%
   recvfrom            5102    218    17.441     0.001     0.003     0.085      0.98%
```

Most of the time in `epoll_wait` is the worker idling between requests. `perf trace -e writev -p PID` then shows each call with its size, which tells you whether many small writes could be merged.

## profile

BCC's `profile` also samples stacks on a timer, but adds them up inside the kernel and copies only unique stacks and their counts to user space, so it costs less than writing every sample to a file. `-p` picks a process, `-f` prints one line per stack, ready for `flamegraph.pl`:

```
# profile -F 49 -p 2210 10
Sampling at 49 Hertz of PID [2210] by user + kernel stack for 10 secs.
[...]
    deflate_slow
    deflate
    ngx_http_gzip_body_filter
    ngx_output_chain
    ngx_http_static_handler
    [...]
    -                nginx (2210)
        187
```

That stack was caught on CPU 187 times. For a flame graph:

```
# profile -F 49 -f 30 > cpu.folded
# ./FlameGraph/flamegraph.pl cpu.folded > cpu.svg
```

## offcputime

`offcputime` is the off-CPU half of `profile`: it traces the scheduler and sums, per stack, how long threads were blocked. Between them, the two account for all of a thread's time. Output is in microseconds:

```
# offcputime -p $(pgrep -o postgres) 5
Tracing off-CPU time (us) of PID 4410 by user + kernel stack for 5 secs.
[...]
    finish_task_switch.isra.0
    __schedule
    schedule
    io_schedule
    folio_wait_bit_common
    filemap_read
    vfs_read
    __x64_sys_pread64
    do_syscall_64
    entry_SYSCALL_64_after_hwframe
    __pread64
    FileRead
    mdreadv
    [...]
    -                postgres (4410)
        212534
```

This backend spent 213 ms of the 5 seconds waiting for file reads to come back from disk.

| Option | Effect |
|---|---|
| `-p PID` | one process only |
| `-m US` | ignore blocks shorter than this (default 1 µs) |
| `-M US` | ignore blocks longer than this; `-M 900000` drops most idle loops |
| `-f` | folded output for flame graphs |

The output is huge even after summing, so draw it; a blue background marks it as off-CPU:

```
# offcputime -f -p $(pgrep -o postgres) 30 > off.folded
# ./FlameGraph/flamegraph.pl --colors=io --bgcolors=blue --countname=us \
    --title="Off-CPU time" off.folded > off.svg
```

## strace

`strace` prints every syscall of a process with decoded arguments. The basics are in [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}); for performance work these options matter:

| Option | Effect |
|---|---|
| `-c` | count calls, errors and time per syscall, print a table at the end |
| `-T` | time spent in each call |
| `-tt` / `-ttt` | wall-clock / epoch timestamp on each line |
| `-f` | follow threads and child processes |
| `-e trace=read,write` | only these syscalls |
| `-o file` | write the trace to a file |

```
$ strace -c gzip -k access.log
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 61.84    0.004912           1      3811           read
 37.09    0.002946           1      2604           write
  0.31    0.000025           3         8           openat
[...]
------ ----------- ----------- --------- --------- ----------------
100.00    0.007943           1      6472         3 total
```

> **Note:** strace uses `ptrace`, which stops the process on entry and exit of **every** syscall, even ones you filtered out with `-e`. A syscall-heavy app can run ten or more times slower while traced. Add `--seccomp-bpf` (with `-f`, for a command strace starts, not with `-p`) to stop only on the syscalls you asked for, and prefer `perf trace` or BPF tools on busy production systems.

## execsnoop

`execsnoop` traces `execve` system-wide and prints one line per new process. It catches short-lived processes that `top` never shows, and it is a quick way to debug start scripts:

```
# execsnoop -T
TIME     PCOMM            PID     PPID    RET ARGS
14:02:11 sh               91822   1311      0 /bin/sh -c /opt/app/healthcheck.sh
14:02:11 healthcheck.sh   91823   91822     0 /opt/app/healthcheck.sh
14:02:11 curl             91824   91823     0 /usr/bin/curl -sf http://127.0.0.1:8080/health
14:02:12 sh               91825   1311      0 /bin/sh -c /opt/app/healthcheck.sh
[...]
```

A health check launching three processes every second: invisible in CPU totals, but pure waste. `-T` adds a time column, `-x` includes failed execs.

## syscount

`syscount` counts syscalls system-wide, by syscall or, with `-P`, by process. `-L` adds the total time spent in each:

```
# syscount -L -p 2210
Tracing syscalls, printing top 10... Ctrl+C to quit.
^C[14:05:31]
SYSCALL                   COUNT        TIME (us)
epoll_wait                10231      4871233.120
writev                     9987        60511.008
recvfrom                  10102        41022.552
openat                     1210         6630.415
close                      1214          912.660
```

It is the cheap first look when kernel CPU time (`%sys`) is high. Then drill into one syscall with `perf trace -e` or bpftrace.

## bpftrace

`bpftrace` runs small programs on any tracepoint, kprobe, uprobe or USDT probe. Use it when the other tools have narrowed the question. Example: the sizes returned by `read` in a Node.js process, as a histogram:

```
# bpftrace -e 'tracepoint:syscalls:sys_exit_read /comm == "node"/ { @bytes = hist(args.ret); }'
Attaching 1 probe...
^C

@bytes:
[512, 1K)           8412 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[1K, 2K)            1290 |@@@@@@@@                                            |
[2K, 4K)              64 |                                                    |
[4K, 8K)            3021 |@@@@@@@@@@@@@@@@@@                                  |
```

Older bpftrace versions write `args->ret` instead of `args.ret`. Errors show up as negative values. Change the map key to break the histogram down further:

| Change | Shows |
|---|---|
| `@bytes[pid] = hist(...)` | one histogram per process |
| `@bytes[ustack] = hist(...)` | one per user code path |
| time `sys_enter_*` to `sys_exit_*` per `tid` | latency instead of size |
| `tracepoint:syscalls:sys_enter_kill` | who sends which signal to whom (BCC has `killsnoop`) |
| `uprobe:/lib/x86_64-linux-gnu/libc.so.6:pthread_mutex_lock` | lock calls and wait time |

> **Note:** since glibc 2.34 the pthread functions live in `libc.so.6`, not `libpthread.so`, so older lock-tracing scripts may need their paths changed. Uprobes on hot functions like mutex locks add noticeable overhead; a CPU profile is the cheaper first check for contention.

For the app's own internals, look for USDT probes first (`bpftrace -l 'usdt:/path/to/binary:*'`, often enabled by a build option), then fall back to uprobes on its functions. JIT-compiled code needs the runtime's help, as described in [Broken stacks]({{ site.baseurl }}{% link _perf/05-06-broken-stacks.md %}).

> **Key idea:** profile on CPU with `perf` or `profile` and off CPU with `offcputime`, count syscalls with `syscount`, watch new processes with `execsnoop`, and answer the leftover questions with `bpftrace`. Avoid `strace` on busy production apps.

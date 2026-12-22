---
title: "Where time goes"
order: 4
level: applications
summary: "Methods for analyzing an application: CPU and off-CPU profiling, syscalls, USE, thread states, locks, static tuning and distributed tracing."
topics: ["flame graphs", "off-CPU", "thread states", "USE"]
takeaways:
  - "A thread is on CPU or off CPU; CPU profiling sees one part and off-CPU analysis sees the rest."
  - "In a flame graph look for wide plateaus; names like `ext4`, `blk`, `tcp` or `utex` hint at off-CPU problems."
  - "Off-CPU profiles are mostly idle waits, so filter to request handling or drop long blocks with `offcputime -M`."
  - "Nine thread states give better starting points than two; Linux shows only `R`, `S` and `D`."
  - "Distributed tracing finds the slow service; tail-based sampling keeps errors that head-based sampling loses."
---

## The methods, in order

Try them roughly in this order. All are observational; static tuning also changes settings.

| Method | Answers |
|---|---|
| CPU profiling | which code paths burn CPU? |
| off-CPU analysis | where and why do threads block? |
| syscall analysis | which system calls, how often, how long, from where? |
| USE method | is a hardware or software resource saturated or failing? |
| thread state analysis | in which states do threads spend their time? |
| lock analysis | are locks limiting parallelism? |
| static tuning | is something misconfigured? |
| distributed tracing | which service in a chain is slow? |

Add the general methods too (workload characterization, drill-down) and anything specific to your app or language.

## On CPU and off CPU

At any moment a thread is either running on a CPU or not. CPU profiling sees only the first part; **off-CPU analysis** sees the rest. Together they account for all of a thread's time:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="One 16 millisecond request on one thread: 3 milliseconds on CPU, 5 blocked on disk I/O, 2 on CPU, 3 waiting for a lock, 2 runnable waiting for a CPU, 1 on CPU. On-CPU time totals 6 milliseconds and is seen by CPU profilers; off-CPU time totals 10 milliseconds and is seen by offcputime.">
    <path class="edge" d="M10 38V28H710V38" />
    <text class="edge-label" x="360" y="18">one request on one thread: 16 ms</text>
    <g class="node node--proc"><rect x="10" y="44" width="129" height="40" rx="6" /><text x="74" y="64">CPU</text></g>
    <g class="node node--call"><rect x="141" y="44" width="217" height="40" rx="6" /><text x="249" y="64">disk I/O</text></g>
    <g class="node node--proc"><rect x="360" y="44" width="86" height="40" rx="6" /><text x="403" y="64">CPU</text></g>
    <g class="node node--call"><rect x="448" y="44" width="129" height="40" rx="6" /><text x="512" y="64">lock wait</text></g>
    <g class="node node--call"><rect x="579" y="44" width="86" height="40" rx="6" /><text x="622" y="64">runnable</text></g>
    <g class="node node--proc"><rect x="667" y="44" width="43" height="40" rx="6" /><text x="688" y="64">CPU</text></g>
    <text class="edge-label" x="360" y="114">on-CPU 6 ms: perf, profile · off-CPU 10 ms: offcputime</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>on CPU, sampled by profilers <span class="flow-key flow-key--call"></span>off CPU, traced at the scheduler</figcaption>
</figure>

## CPU profiling

Profilers like `perf` and `profile` sample stack traces on a timer. They run in the kernel, so each sample holds both the user and the kernel stack: a **mixed-mode** profile that covers almost all CPU use. Profilers built into a language runtime run in user mode: they can't see kernel time and don't know when the kernel took the CPU away, so their numbers can be skewed. Start with the kernel-based ones.

A profile at 49 Hz on 32 CPUs for 30 s already holds about 47,000 stacks (49 rather than 50 avoids sampling in lockstep with periodic work). To read that many, draw a **flame graph**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="A small flame graph. main calls handle_request and log_flush. handle_request calls parse_json, compress and write. compress calls crc32, which is the widest box at the top of a stack, and memcpy. write and fsync lead into ext4 kernel code.">
    <text class="edge-label" x="307" y="46">widest top edge: the hot code</text>
    <g class="node node--proc"><rect x="10" y="58" width="70" height="32" rx="4" /><text x="45" y="74">malloc</text></g>
    <g class="node node--ok"><rect x="172" y="58" width="270" height="32" rx="4" /><text x="307" y="74">crc32</text></g>
    <g class="node node--proc"><rect x="444" y="58" width="68" height="32" rx="4" /><text x="478" y="74">memcpy</text></g>
    <g class="node node--call"><rect x="514" y="58" width="80" height="32" rx="4" /><text x="554" y="74">ext4</text></g>
    <g class="node node--call"><rect x="610" y="58" width="60" height="32" rx="4" /><text x="640" y="74">ext4</text></g>
    <g class="node node--proc"><rect x="10" y="92" width="160" height="32" rx="4" /><text x="90" y="108">parse_json</text></g>
    <g class="node node--proc"><rect x="172" y="92" width="340" height="32" rx="4" /><text x="342" y="108">compress</text></g>
    <g class="node node--call"><rect x="514" y="92" width="94" height="32" rx="4" /><text x="561" y="108">write</text></g>
    <g class="node node--call"><rect x="610" y="92" width="70" height="32" rx="4" /><text x="645" y="108">fsync</text></g>
    <g class="node node--proc"><rect x="10" y="126" width="598" height="32" rx="4" /><text x="309" y="142">handle_request</text></g>
    <g class="node node--proc"><rect x="610" y="126" width="100" height="32" rx="4" /><text x="660" y="142">log_flush</text></g>
    <g class="node node--proc"><rect x="10" y="160" width="700" height="32" rx="4" /><text x="360" y="176">main</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user code <span class="flow-key flow-key--call"></span>kernel code · width = share of samples</figcaption>
</figure>

| Part | Meaning |
|---|---|
| box | one function in a stack |
| box below | its caller (the ancestry) |
| width | how often it appeared in the samples, so how much CPU it used |
| left to right | alphabetical order, **not** time |
| top edge | the function actually running on CPU |

Look for wide plateaus and towers first. Here `crc32` is the hot spot, and following it down shows the whole cost comes from `compress` inside `handle_request`. You won't know what every function does, and you don't have to: look the names up, then apply the mantras. Can the work be skipped, done less often, or done by a faster library or a dedicated CPU instruction?

### Off-CPU footprints

A CPU profile also hints at off-CPU problems, the way footprints show a bear you can't see. Search the flame graph for these names:

| Search for | Finds |
|---|---|
| `ext4`, `xfs`, `btrfs`, `zfs` | file system work |
| `blk` | block (disk) I/O |
| `tcp` | network I/O |
| `utex` | mutex and futex: lock contention |
| `alloc`, `object` | memory allocation |

This tells you something exists, not how long it blocked. For that, use off-CPU analysis.

## Off-CPU analysis

**Off-CPU** time is time a thread spends not running: disk and network I/O, locks, sleeps, waiting for a turn on a CPU after preemption. One off-CPU profiler covers all of them.

| Approach | How | Catch |
|---|---|---|
| sampling | sample every thread on a timer, running or not (**wall-clock** profiling) | you sample threads, not CPUs: 10,000 mostly idle threads cost ~1,000 times more than CPU profiling |
| scheduler tracing | record the stack and blocked time each time a thread leaves the CPU | 100,000+ scheduler events/s on a busy host |
| app instrumentation | the app times its own blocking calls | blind to preemption, page faults and anything not instrumented |

The usual choice is scheduler tracing with BPF, which sums stacks inside the kernel and can skip very short blocks (`offcputime`, see [The app toolkit]({{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %})). Even so, measure its overhead in a test environment before running it in production.

The result can be drawn as an **off-CPU flame graph** (by convention with a blue background): width is now blocked time.

### Wait time drowns the rest

Most threads spend most of their time waiting for work (in `futex`, `pthread_cond_wait`, `epoll_wait`), so a full off-CPU profile is mostly idle time. To find the time that matters:

- zoom in or filter on the function that handles a request, since you care about blocking *during* requests;
- filter by thread state while collecting: only uninterruptible sleeps (`D`) catches most disk waits, but misses some other events;
- drop very long blocks (`offcputime -M`), which are usually idle loops.

If a request waits on a lock, the real question is why the holder kept it. Tracing the **waker** answers that (`wakeuptime`, `offwaketime` from BCC); it is an advanced step.

## Syscall analysis

System calls are well documented and called synchronously, so their stack trace points straight at the responsible app code. Basic syscall tracing is in [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}).

| Target | Trace | Tool |
|---|---|---|
| new processes | `execve` | `execsnoop` |
| I/O sizes and patterns | `read`, `write`, `send`, `recv` and variants | `bpftrace`, `perf trace` |
| high kernel CPU (`%sys`) | counts and time per syscall | `syscount`, `perf trace -s` |

Syscalls explain most kernel CPU time, but not page faults, kernel threads or interrupts.

## USE on software resources

The USE method (utilization, saturation, errors) from the methods section works for software too. Draw the app's components and define the three metrics where they make sense:

| Resource | Utilization | Saturation | Errors |
|---|---|---|---|
| worker thread pool | busy threads ÷ all threads | length of the request queue | rejected or failed requests |
| file descriptors | open fds ÷ limit (`ulimit -n`) | threads blocked waiting for one, if the OS blocks | `EMFILE` "Too many open files" |

Then find where each metric can be read: the app may expose it, or you measure it with tracing. Skip the ones that don't fit; what is left becomes a quick health checklist.

## Thread state analysis

Split each thread's time into states. Two states (on CPU, off CPU) already help; nine give much better starting points:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 320" role="img" aria-label="Nine thread states. On CPU: user and kernel. A running thread that blocks moves to one of six off-CPU states: swapping, disk I/O, net I/O, lock, sleeping or idle. When woken it becomes runnable, and the scheduler puts it back on CPU. A running thread that is preempted also becomes runnable.">
    <defs>
      <marker id="states-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker>
    </defs>
    <rect class="band" x="0" y="10" width="220" height="190" rx="10" />
    <rect class="band" x="500" y="10" width="240" height="300" rx="10" />
    <text class="band-label" x="16" y="30">On CPU</text>
    <text class="band-label" x="516" y="30">Off CPU: blocked</text>
    <path class="edge" d="M110 102V138" marker-start="url(#states-head)" marker-end="url(#states-head)" />
    <path class="edge" d="M222 80H498" marker-end="url(#states-head)" />
    <path class="edge" d="M498 270H442" marker-end="url(#states-head)" />
    <path class="edge" d="M290 248L192 204" marker-end="url(#states-head)" />
    <path class="edge" d="M222 170L328 246" marker-end="url(#states-head)" />
    <text class="edge-label" x="360" y="70">blocks</text>
    <text class="edge-label" x="470" y="260">woken</text>
    <text class="edge-label" x="190" y="246">scheduled</text>
    <text class="edge-label" x="315" y="198">preempted</text>
    <text class="edge-label" x="160" y="124">syscall</text>
    <g class="node node--ok"><rect x="30" y="60" width="160" height="40" rx="8" /><text x="110" y="80">user</text></g>
    <g class="node node--ok"><rect x="30" y="140" width="160" height="40" rx="8" /><text x="110" y="160">kernel</text></g>
    <g class="node node--call"><rect x="280" y="250" width="160" height="40" rx="8" /><text x="360" y="270">runnable</text></g>
    <g class="node node--call"><rect x="520" y="50" width="200" height="34" rx="8" /><text x="620" y="67">swapping</text></g>
    <g class="node node--call"><rect x="520" y="92" width="200" height="34" rx="8" /><text x="620" y="109">disk I/O</text></g>
    <g class="node node--call"><rect x="520" y="134" width="200" height="34" rx="8" /><text x="620" y="151">net I/O</text></g>
    <g class="node node--call"><rect x="520" y="176" width="200" height="34" rx="8" /><text x="620" y="193">lock</text></g>
    <g class="node node--call"><rect x="520" y="218" width="200" height="34" rx="8" /><text x="620" y="235">sleeping</text></g>
    <g class="node node--muted"><rect x="520" y="260" width="200" height="34" rx="8" /><text x="620" y="277">idle</text></g>
  </svg>
  <figcaption>A request gets faster by cutting time in any state except idle</figcaption>
</figure>

| State | Means | Next step |
|---|---|---|
| user | on CPU in user mode | CPU profiling |
| kernel | on CPU in kernel mode | CPU profiling, syscall analysis |
| runnable | ready, waiting for a CPU | system-wide CPU load, CPU limits (cgroups, cloud quotas) |
| swapping | waiting for anonymous memory to be paged back in | memory usage and memory limits |
| disk I/O | waiting for block I/O, including page faults on files | syscall analysis; file names, I/O sizes and types |
| net I/O | waiting on socket sends and receives | syscall analysis; hosts, protocols, throughput |
| sleeping | a voluntary sleep | which code path sleeps, and for how long |
| lock | waiting for a lock someone else holds | find the lock, the holder and why it held it so long |
| idle | waiting for work | nothing to fix |

> **Note:** net I/O and lock time are often idle in disguise: a worker waiting on a keep-alive connection for the next request, or on a condition variable for the next job.

### What Linux gives you

The kernel tracks fewer states, shown as one letter by `ps` and `top` (see [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %})):

| Letter | Kernel state | Covers |
|---|---|---|
| `R` | `TASK_RUNNING` | on CPU **or** runnable |
| `S` | `TASK_INTERRUPTIBLE` | sleeping, net I/O, most lock waits, idle |
| `D` | `TASK_UNINTERRUPTIBLE` | disk I/O, swapping, some kernel locks |

To get closer to nine states, combine three approaches: clues from standard tools, off-CPU analysis for everything that isn't `user` or `kernel`, and direct measurement:

| State | Quick clue | Precise measurement |
|---|---|---|
| user | `pidstat` `%usr` | `/proc/PID/stat`, `getrusage(2)` |
| kernel | `pidstat` `%system` | same |
| runnable | `vmstat` `r` (system-wide) | `/proc/PID/schedstat` (2nd field: ns waited on the run queue), `runqlat`, `perf sched` |
| swapping | `vmstat` `si`, `so` | delay accounting |
| disk I/O | `pidstat -d` `iodelay` | delay accounting, `biotop` |
| net I/O | `sar -n DEV` (system-wide) | `tcptop`, app metrics |
| sleeping | none | trace `clock_nanosleep`, `nanosleep` |
| lock | `perf top` (spinning shows up) | `klockstat`, `perf lock contention`, `pmlock.bt` |
| idle | none | trace the app's wait-for-work code |

`pidstat` and `vmstat` are covered in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

> **Note:** since Linux 5.14, **delay accounting** is off by default. Turn it on with `sysctl kernel.task_delayacct=1` (or boot with `delayacct`) before `iotop` or `getdelays` can show per-task swap and block I/O delays.

If an app seems frozen with no I/O at all, look at its stacks: `cat /proc/PID/task/*/stack` (root) for the kernel side, `gdb` or `pstack` for user stacks. Debuggers pause the process, so be careful in production.

## Lock analysis

Look for two things:

- **contention**: threads waiting for a lock now.
- **long hold times**: not a problem yet, but one when load grows.

For each, find the lock's name and the code path that took it. A CPU profile often suffices: spin locks and the spinning phase of adaptive mutexes show up as CPU time. It won't show the time threads then spent asleep. Dedicated tools are in [The app toolkit]({{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %}).

## Static tuning

Check the configuration instead of the running system:

- versions of the app and its libraries; do newer release notes mention performance fixes or known bugs?
- settings changed from the defaults: measured or guessed?
- cache sizes, thread pool sizes, concurrency settings;
- debug mode turned on, or a debug build running in production;
- memory allocator, large pages for the heap;
- compiler version and options, 64-bit, use of SIMD instructions;
- a degraded mode after an error, or a misconfiguration that keeps it there;
- resource limits on CPU, memory, disk or network, common in the cloud.

## Distributed tracing

When a request crosses many services, each service is a small app of its own, but you also need the whole picture. **Distributed tracing** records, for every request:

- a request ID shared by all services;
- where each call sits in the call tree (parent and child **spans**);
- start and end times;
- error status.

Combined, these show which service added the latency or the error. Today this usually means OpenTelemetry instrumentation sending spans to a backend such as Jaeger or Tempo.

| Sampling | Decision | Trade-off |
|---|---|---|
| head-based | at the start of the request, e.g. keep 1 in 10,000 | cheap, but rare errors and outliers are often lost |
| tail-based | after the request ends, based on latency or errors | keeps the interesting ones, but everything must be buffered first |

Once you know the guilty service, analyze it with the other methods.

> **Key idea:** split a thread's time into on-CPU (profile it, read flame graphs) and off-CPU (trace where it blocks, ignore idle waits). Thread states, USE, syscalls and locks tell you which kind of time to chase.

---
title: "perf-tools"
order: 13
level: ftrace
summary: "Brendan Gregg's shell-script tracers built on Ftrace: what each does, which still earn their place on 6.x, and where the Ftrace docs live."
topics: ["perf-tools", "funccount", "funcgraph", "kprobe"]
takeaways:
  - "perf-tools are shell scripts that drive tracefs and summarize in user space, so they run anywhere with a shell and `awk`."
  - "User-space summarizing is why they cannot keep up at very high event rates, where BPF tools win."
  - "Most have BPF successors (`execsnoop`, `opensnoop`, `biolatency`), but `funccount` and `funcgraph` remain useful."
  - "Run `funccount 'vfs_*'` first to learn which functions fire and how often before tracing each call."
  - "The repo is unchanged since 2020 and hard-codes `/sys/kernel/debug/tracing`, so some tools break on 6.x kernels."
---

## Shell scripts over tracefs

**perf-tools** is a collection of small tracing tools, mostly shell and `awk` scripts that write the tracefs files for you, read the output and format it. Each does one job with useful defaults, so you can just run it:

```
# execsnoop
Tracing exec()s. Ctrl-C to end.
   PID   PPID ARGS
 51203  51190 cat -v trace_pipe
 51204  51190 gawk -v o=1 -v opt_name=0 [...]
 51217  48811 /usr/bin/git status
 51218  51217 /usr/bin/git-credential-store get
[...]
```

The first two lines are the tool's own helpers starting up: the script is `cat` plus `awk` on `trace_pipe`.

> **Note:** perf-tools hasn't changed since January 2020. The scripts hard-code `/sys/kernel/debug/tracing`, so debugfs must be mounted, and tools that probe kernel functions by name or register can fail on 6.x kernels where those functions were renamed or removed (`execsnoop` and `cachestat`, for example). Get them from the `perf-tools-unstable` package (Debian, Ubuntu) or the [GitHub repo](https://github.com/brendangregg/perf-tools), and prefer the BCC or bpftrace versions when you have them.

## Why BPF took over

The design explains both the tools' strength and their limit:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="A perf-tools script sets up tracefs, every event is copied out through trace_pipe, and awk summarizes in user space. A BCC or bpftrace tool, or a hist trigger, summarizes in the kernel and only the result reaches user space.">
    <defs><marker id="pt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 30H194" marker-end="url(#pt-head)" />
    <path class="edge" d="M369 30H388" marker-end="url(#pt-head)" />
    <path class="edge" d="M563 30H582" marker-end="url(#pt-head)" />
    <path class="edge" d="M175 120H194" marker-end="url(#pt-head)" />
    <path class="edge" d="M563 120H582" marker-end="url(#pt-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="172" height="40" rx="8" /><text x="87" y="30">shell script</text></g>
    <g class="node node--call"><rect x="196" y="10" width="172" height="40" rx="8" /><text x="282" y="30">tracefs setup</text></g>
    <g class="node node--call"><rect x="390" y="10" width="172" height="40" rx="8" /><text x="476" y="30">trace_pipe</text></g>
    <g class="node node--proc"><rect x="585" y="10" width="174" height="40" rx="8" /><text x="672" y="30">awk summary</text></g>
    <text class="edge-label" x="476" y="74">every event copied out</text>
    <g class="node node--proc"><rect x="1" y="100" width="172" height="40" rx="8" /><text x="87" y="120">BPF tool</text></g>
    <g class="node node--call"><rect x="196" y="100" width="366" height="40" rx="8" /><text x="379" y="120">summarize in the kernel</text></g>
    <g class="node node--ok"><rect x="585" y="100" width="174" height="40" rx="8" /><text x="672" y="120">summary</text></g>
    <text class="edge-label" x="379" y="164">BPF map or hist trigger</text>
    <text class="edge-label" x="672" y="164">only the result</text>
  </svg>
  <figcaption>Copying every event to user space is fine for disk I/O, too costly for scheduler or network events</figcaption>
</figure>

`iolatency`, for example, reads every block I/O issue and completion in user space and builds the histogram in `awk`. That works at a few thousand I/Os per second, not at a million packets. BPF tools build the histogram in the kernel; Ftrace can now do the same with [hist triggers]({{ site.baseurl }}{% link _perf/14-10-hist-triggers.md %}).

## The tools

Single-purpose tools: run them with no options.

| Tool | Traces | Use today |
|---|---|---|
| `execsnoop` | new processes and their arguments | BCC `execsnoop` |
| `opensnoop` | file opens with their names | BCC `opensnoop` |
| `killsnoop` | signals sent with `kill()` | BCC `killsnoop` |
| `iosnoop` | each disk I/O with its latency | BCC `biosnoop` |
| `iolatency` | disk I/O latency histogram | BCC `biolatency` |
| `bitesize` | disk I/O size histogram (uses `perf`) | BCC `bitesize` |
| `cachestat` | page cache hits and misses | BCC `cachestat` |
| `tcpretrans` | TCP retransmits with addresses | BCC `tcpretrans` |

Multi-purpose tools: more options, more power.

| Tool | Does | Still worth it? |
|---|---|---|
| `funccount` | counts kernel function calls | **yes**: uses the Ftrace function profiler, cheap even on thousands of functions |
| `funcgraph` | call graph of a kernel function | **yes**: there is no BPF version; or use `trace-cmd` / `perf ftrace -G` |
| `functrace` | prints each call of kernel functions | `trace-cmd record -p function` |
| `funcslower` | calls slower than a threshold | BCC `funcslower`, `perf ftrace --graph-opts thresh=` |
| `kprobe` | dynamic kernel probes with arguments | bpftrace `kprobe:` |
| `uprobe` | dynamic user-level probes | bpftrace `uprobe:` |
| `tpoint` | prints tracepoint events | `trace-cmd record -e`, `perf record -e` |
| `syscount` | counts syscalls (uses `perf`) | BCC `syscount` |
| `perf-stat-hist` | power-of-two histogram of a tracepoint field | a hist trigger with `.log2` |

The BCC versions are covered in [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}) and later sections. perf-tools still makes sense on a small or embedded system with only a shell and `awk`, and as a second opinion when a BPF tool's numbers look wrong.

## One-liners

```
# funccount 'tcp_*'                                   # count kernel TCP functions
# funccount -t 10 -i 1 'vfs*'                         # top 10 vfs functions, every second
# funcgraph -m 3 do_nanosleep                         # call graph, 3 levels deep
# functrace -p 198 '*sleep'                           # functions ending in "sleep", PID 198
# funcslower vfs_read 10000                           # vfs_read calls over 10 ms

# kprobe 'p:do_sys_openat2 filename=+0($arg2):string' # file names being opened
# kprobe 'r:do_sys_openat2 $retval'                   # return value: fd or error
# kprobe -s p:tcp_retransmit_skb                      # retransmits with kernel stacks
# tpoint -l                                           # list tracepoints
# tpoint -s block:block_rq_issue                      # disk I/O with kernel stacks
# uprobe 'r:bash:readline +0($retval):string'         # lines typed into bash
# uprobe -p 1234 p:libc:gettimeofday                  # one libc function, one PID
```

`funccount` is a good first step before heavier tracing: it tells you which functions are called at all and how often, so you know whether tracing each call is affordable.

```
# funccount 'vfs_*'
Tracing "vfs_*"... Ctrl-C to end.
^C
FUNC                              COUNT
vfs_statx                           214
vfs_getattr                         231
vfs_write                          1863
vfs_open                           2045
vfs_read                           9952
```

### Arguments

`$arg1`, `$arg2`... name a kernel function's arguments on Linux 4.20+ (x86-64, arm64 and others). On older kernels you use registers instead; on x86-64 a kernel function receives its first six arguments in `%di`, `%si`, `%dx`, `%cx`, `%r8`, `%r9`.

> **Note:** since Linux 4.17, the x86-64 system call entry functions (`__x64_sys_openat` and friends) take one argument, a pointer to the saved registers, so `$arg2` on them is not the second syscall argument. Probe the inner function (`do_sys_openat2`) or use the `syscalls:` tracepoints.

Every tool prints its options with `-h`, and the repo has a man page and a `_example.txt` file with annotated output for each.

## Where the docs are

The kernel's own documentation is the reference for Ftrace, in the source under `Documentation/trace/` and online:

| Page | Covers |
|---|---|
| [ftrace](https://www.kernel.org/doc/html/latest/trace/ftrace.html) | tracefs files, tracers, options, `function_graph` |
| [events](https://www.kernel.org/doc/html/latest/trace/events.html) | tracepoints, filters, triggers |
| [histogram](https://www.kernel.org/doc/html/latest/trace/histogram.html) | hist triggers and synthetic events |
| [kprobetrace](https://www.kernel.org/doc/html/latest/trace/kprobetrace.html), [uprobetracer](https://www.kernel.org/doc/html/latest/trace/uprobetracer.html) | dynamic probes |
| [hwlat_detector](https://www.kernel.org/doc/html/latest/trace/hwlat_detector.html), [osnoise](https://www.kernel.org/doc/html/latest/trace/osnoise-tracer.html), [timerlat](https://www.kernel.org/doc/html/latest/trace/timerlat-tracer.html) | noise and latency tracers |

For the front ends: `man trace-cmd` and [trace-cmd.org](https://trace-cmd.org), `man perf-ftrace` (in the kernel source under `tools/perf/Documentation/`), and the perf-tools repo above.

> **Key idea:** perf-tools are shell scripts that drive tracefs and summarize in user space. Most have better BPF successors now, but `funccount` and `funcgraph` still do things BPF tools don't, and they run anywhere with a shell and `awk`.

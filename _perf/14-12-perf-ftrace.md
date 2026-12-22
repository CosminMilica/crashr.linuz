---
title: "perf ftrace"
order: 12
level: ftrace
summary: "perf's door into Ftrace: function and call-graph tracing, plus latency histograms and per-function profiles for one kernel function."
topics: ["perf ftrace", "latency", "profile"]
takeaways:
  - "`perf ftrace` gives you the `function` and `function_graph` tracers when `perf` is already installed."
  - "It writes to the terminal, not `perf.data`; redirect output to keep it."
  - "`trace` watches calls live: `-T func` for function, `-G func` for a call graph."
  - "`latency -T FUNC` prints a duration histogram of one function with avg, max and min times."
  - "`profile -G FUNC` totals time per child; the child whose total is near the parent's holds the time."
---

## Ftrace from perf

If `perf` is already installed (see [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %})), `perf ftrace` gives you the `function` and `function_graph` tracers without touching tracefs. It has three subcommands:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="perf ftrace has three subcommands. trace streams function or function_graph output. latency prints a histogram of one function's duration. profile prints a table of total, average and maximum time per function.">
    <defs><marker id="pf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 80L248 30" marker-end="url(#pf-head)" />
    <path class="edge" d="M171 80H248" marker-end="url(#pf-head)" />
    <path class="edge" d="M171 80L248 130" marker-end="url(#pf-head)" />
    <path class="edge" d="M421 30H498" marker-end="url(#pf-head)" />
    <path class="edge" d="M421 80H498" marker-end="url(#pf-head)" />
    <path class="edge" d="M421 130H498" marker-end="url(#pf-head)" />
    <g class="node node--proc"><rect x="1" y="60" width="170" height="40" rx="8" /><text x="86" y="80">perf ftrace</text></g>
    <g class="node node--call"><rect x="250" y="10" width="170" height="40" rx="8" /><text x="335" y="30">trace</text></g>
    <g class="node node--call"><rect x="250" y="60" width="170" height="40" rx="8" /><text x="335" y="80">latency</text></g>
    <g class="node node--call"><rect x="250" y="110" width="170" height="40" rx="8" /><text x="335" y="130">profile</text></g>
    <g class="node node--ok"><rect x="500" y="10" width="259" height="40" rx="8" /><text x="629" y="30">stream of calls</text></g>
    <g class="node node--ok"><rect x="500" y="60" width="259" height="40" rx="8" /><text x="629" y="80">duration histogram</text></g>
    <g class="node node--ok"><rect x="500" y="110" width="259" height="40" rx="8" /><text x="629" y="130">table per function</text></g>
  </svg>
  <figcaption>trace is the default; latency and profile summarize instead of printing every call</figcaption>
</figure>

| Subcommand | Since | Use it to |
|---|---|---|
| `trace` (default) | perf 4.11 | watch calls or a call graph live |
| `latency` | perf 5.14 | get a histogram of one function's duration |
| `profile` | perf 6.12 | rank the functions under one entry point by total, average or max time |

> **Note:** unlike the rest of `perf`, `perf ftrace` doesn't write `perf.data`. Output goes to the terminal; redirect it if you want to keep it.

## trace

```
# perf ftrace -G do_nanosleep -a sleep 5
 3)   sleep-41822  |               |  do_nanosleep() {
 3)   sleep-41822  |               |    hrtimer_start_range_ns() {
 3)   sleep-41822  |   0.236 us    |      _raw_spin_lock_irqsave();
 3)   sleep-41822  |   0.198 us    |      ktime_get();
[...]
 3)   sleep-41822  | $ 5000162 us  |  }
```

| Option | Meaning |
|---|---|
| `-T func` | `function` tracer on these functions (globs allowed, repeatable) |
| `-G func` | `function_graph` starting at this function |
| `-N func` / `-g func` | don't trace this function / don't graph below it |
| `-a`, `-p PID`, `-C cpus` | system-wide, one process, some CPUs (default: the command you give) |
| `--graph-opts depth=3` | limit graph depth |
| `--graph-opts nosleep-time,noirqs` | exclude time asleep and interrupt handlers |
| `--graph-opts thresh=100` | only show calls longer than 100 µs |
| `--graph-opts retval` | show return values (kernel 6.5+) |
| `--func-opts call-graph` | with `-T`: a stack trace for each call |

## latency

One function, one histogram. Each entry is timed with a `function_graph` hook, or with BPF if you add `-b` (lower overhead, needs perf built with BPF support):

```
# perf ftrace latency -T vfs_fsync_range -a -- sleep 10
#   DURATION     |      COUNT | GRAPH                                          |
     0 - 1    us |          0 |                                                |
[...]
    64 - 128  us |         85 | ######                                         |
   128 - 256  us |        402 | ##############################                 |
   256 - 512  us |        191 | ##############                                 |
   512 - 1024 us |         37 | ##                                             |
     1 - 2    ms |          6 |                                                |

# statistics  (in usec)
  total time:               204166
    avg time:                  282
    max time:                 1873
    min time:                   71
       count:                  721
```

Buckets are powers of two by default. `-n` switches to nanoseconds, and newer perf adds `--bucket-range`, `--min-latency` and `--max-latency` for linear buckets. It answers "how slow is this function, and is it bimodal?" in one command, much like the BPF latency tools in [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}).

## profile

Graph everything under one function and add up the time per child:

```
# perf ftrace profile -G vfs_read -s max -- dd if=/data/big of=/dev/null bs=1M count=200
#   Total (us)   Avg (us)   Max (us)      Count   Function
      91234.12     456.17    9811.40        200   vfs_read
      90790.44     453.95    9806.03        200   ext4_file_read_iter
      61027.85     2.39      9781.56      25540   filemap_get_pages
      27510.38     1.07        74.21      25600   copy_page_to_iter
[...]
```

`-s` sorts by `total` (default), `avg`, `max`, `count` or `name`. A child whose total is close to its parent's is where the time goes; here, waiting for pages.

> **Key idea:** `perf ftrace` is the quick way to Ftrace's function tracers when you already have `perf`. Use `trace` to see the calls, `latency` for one function's duration histogram, and `profile` to find the slow child under it.

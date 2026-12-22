---
title: "Counting functions"
order: 3
level: ftrace
summary: "The Ftrace function profiler: call counts and average times for kernel functions, at low cost, as the first step before tracing."
topics: ["function_profile_enabled", "set_ftrace_filter", "trace_stat", "__fentry__"]
takeaways:
  - "Every kernel function starts with a `nop` that Ftrace patches into a call, so unused hooks cost nothing."
  - "The profiler counts calls and time per function; set `set_ftrace_filter` first, as an empty filter hooks everything."
  - "Run it with `echo 1 > function_profile_enabled` and read `trace_stat/function*`, one file per CPU."
  - "Time is wall time including children and sleeping, so a function like `tcp_recvmsg` can look slow while it just waits."
  - "Filters take globs (`tcp*`), `:mod:ext4`, `>>` to add and `!name` to remove."
---

## How every function can be hooked

The kernel is compiled so that **every** function starts with a call to `__fentry__` (gcc's `-pg -mfentry`, the same trick `gprof` uses). Thousands of extra calls would be slow, so at boot the kernel overwrites each one with a `nop` of the same size. When you switch on a function tool, Ftrace patches just the functions you asked for back into a call to its own handler, and patches them to `nop` again when you stop.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="The compiler puts a call to __fentry__ at the start of every kernel function. At boot the kernel turns each call into a nop. Enabling a function tool patches the chosen functions into a call to ftrace, and disabling patches them back to nop. The ftrace handler feeds the function profiler, the function and function_graph tracers, and kprobes placed on function entry.">
    <defs><marker id="fprof-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M163 70H213" marker-end="url(#fprof-head)" />
    <path class="edge" d="M316 60H393" marker-end="url(#fprof-head)" />
    <path class="edge" d="M395 80H318" marker-end="url(#fprof-head)" />
    <path class="edge" d="M566 70H598" marker-end="url(#fprof-head)" />
    <text class="edge-label" x="188" y="60">boot</text>
    <text class="edge-label" x="356" y="50">enable</text>
    <text class="edge-label" x="356" y="102">disable</text>
    <g class="node node--muted"><rect x="1" y="50" width="162" height="40" rx="8" /><text x="82" y="70">call __fentry__</text></g>
    <g class="node node--ok"><rect x="215" y="50" width="100" height="40" rx="8" /><text x="265" y="70">nop</text></g>
    <g class="node node--call"><rect x="395" y="50" width="170" height="40" rx="8" /><text x="480" y="70">call ftrace</text></g>
    <g class="node node--proc"><rect x="600" y="10" width="159" height="120" rx="8" /><text x="679" y="31">profiler</text><text x="679" y="57">function</text><text x="679" y="83">function_graph</text><text x="679" y="109">kprobes</text></g>
  </svg>
  <figcaption>Off, a function pays for one nop; on, only the functions you picked pay for the call</figcaption>
</figure>

That is why function tools cost nothing when unused. The list of hookable functions is in `available_filter_functions` (tens of thousands on a distribution kernel).

## The function profiler

The **function profiler** counts calls and time per kernel function, in the kernel, and shows only the totals. It is cheap enough to run on a busy system, which makes it the natural first step: find which functions are in use and how often, then pick a few to trace.

It needs `CONFIG_FUNCTION_PROFILER=y`. If `function_profile_enabled` doesn't exist in tracefs, your kernel lacks it; use `funccount` from perf-tools (later in this section) or BCC instead.

Count every kernel function starting with `tcp` for ten seconds:

```
# cd /sys/kernel/tracing
# cat set_ftrace_filter
#### all functions enabled ####
# echo 'tcp*' > set_ftrace_filter
# echo 1 > function_profile_enabled
# sleep 10
# echo 0 > function_profile_enabled
# echo > set_ftrace_filter
```

The first `cat` shows the default: an empty filter means **all** functions. The last two lines stop the profiler and clear the filter again.

> **Note:** keep the space in `echo 0 > file`. Without it, `0>` and `1>` are shell redirections of file descriptors 0 and 1, and the value never reaches the file.

## Reading the results

Results stay in `trace_stat/`, one file per CPU (`function0`, `function1`, ...), sorted by total time:

```
# head -8 trace_stat/function3
  Function                               Hit    Time            Avg             s^2
  --------                               ---    ----            ---             ---
  tcp_recvmsg                          41872    17274910 us     412.567 us      98213.60 us
  tcp_sendmsg                         182340    511318.2 us     2.804 us        3.912 us
  tcp_sendmsg_locked                  182340    402556.9 us     2.207 us        2.488 us
  tcp_write_xmit                      176112    271210.4 us     1.540 us        1.977 us
  tcp_push                            182340    170988.1 us     0.937 us        0.611 us
  tcp_poll                            213904    61392.65 us     0.287 us        0.052 us
```

| Column | Meaning |
|---|---|
| `Function` | kernel function name |
| `Hit` | number of calls on this CPU |
| `Time` | total time in the function |
| `Avg` | `Time / Hit` |
| `s^2` | the variance of the time (the square of the standard deviation) |

Here `tcp_sendmsg` ran 182,340 times in ten seconds on this CPU, 2.8 µs on average. `tcp_recvmsg` looks slow, but it isn't: it waits for data to arrive.

By default the profiler measures **wall time** from entry to return, including:

| Included | Switch it off with |
|---|---|
| time in child functions | `echo 0 > options/graph-time` (then `Time` is the function's own time) |
| time asleep, off-CPU | `echo 0 > options/sleep-time` |

Remember this before you call a function slow: `tcp_recvmsg` above is mostly sleep.

There is one file per CPU. To add them up:

```
# cat trace_stat/function* | awk '$1 ~ /^tcp/ { hit[$1] += $2 } END { for (f in hit) print hit[f], f }' | sort -rn | head -4
1453822 tcp_poll
1290415 tcp_sendmsg_locked
1290415 tcp_sendmsg
1247730 tcp_write_xmit
```

The front ends later in this section do this merge for you.

## Choosing functions

`set_ftrace_filter` takes names and simple globs. The same syntax works for the function tracer in the next module.

| Write | Selects |
|---|---|
| `vfs_read` | one function |
| `'tcp*'`, `'*sleep'`, `'*rcv*'` | names that start, end or contain a string |
| `':mod:ext4'` | every function of the `ext4` module |
| `>> set_ftrace_filter` | adds to the list instead of replacing it |
| `'!tcp_poll'` with `>>` | removes one function from the list |
| `set_ftrace_notrace` | functions to always skip |
| `echo > set_ftrace_filter` | back to all functions |

Check what a glob matched with `cat set_ftrace_filter`, and how many functions exist with `wc -l available_filter_functions`.

> **Note:** with an empty filter the profiler hooks every function in the kernel. That works, but adds overhead everywhere. Always narrow the filter first.

> **Key idea:** every kernel function starts with a patchable `nop`, so the function profiler can count calls and time for any of them at low cost. Use it to find the busy functions and their rates before you trace anything.

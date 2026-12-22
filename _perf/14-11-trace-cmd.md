---
title: "trace-cmd"
order: 11
level: ftrace
summary: "The main Ftrace front end: record to trace.dat, report later, one-liners for functions and events, and KernelShark to see it on a timeline."
topics: ["trace-cmd", "trace.dat", "KernelShark"]
takeaways:
  - "`trace-cmd record` sets up tracefs, saves `trace.dat` and cleans up; `trace-cmd report` prints it."
  - "In `trace-cmd record -p function -l do_nanosleep sleep 10`, `sleep 10` only sets the duration."
  - "`-e` enables events, `-T` adds kernel stacks, `-F` limits to a command, `-P` to a PID, and `stream` goes live."
  - "Use perf for PMCs and sampling; use `trace-cmd` for function tracing, hist triggers and remote tracing."
  - "KernelShark shows `trace.dat` as a per-CPU timeline, good for seeing who ran while your thread waited."
---

## Ftrace without the echo

`trace-cmd` is the official Ftrace front end, from the Ftrace maintainers. It sets up the tracefs files for you, copies the per-CPU buffers to a binary file, `trace.dat`, and cleans up when it ends. Commands get shorter and you can't forget to turn a tracer off. Install the `trace-cmd` package; current releases are 3.x.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="trace-cmd record configures the tracefs files, the kernel fills per-CPU ring buffers, and trace-cmd copies them into trace.dat. trace-cmd report prints trace.dat as text and KernelShark shows it on a timeline.">
    <defs><marker id="tc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 30H194" marker-end="url(#tc-head)" />
    <path class="edge" d="M369 30H388" marker-end="url(#tc-head)" />
    <path class="edge" d="M563 30H582" marker-end="url(#tc-head)" />
    <path class="edge" d="M640 50L520 98" marker-end="url(#tc-head)" />
    <path class="edge" d="M690 50V98" marker-end="url(#tc-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="172" height="40" rx="8" /><text x="87" y="30">trace-cmd record</text></g>
    <g class="node node--call"><rect x="196" y="10" width="172" height="40" rx="8" /><text x="282" y="30">tracefs files</text></g>
    <g class="node node--call"><rect x="390" y="10" width="172" height="40" rx="8" /><text x="476" y="30">per-CPU buffers</text></g>
    <g class="node node--ok"><rect x="585" y="10" width="174" height="40" rx="8" /><text x="672" y="30">trace.dat</text></g>
    <g class="node node--proc"><rect x="390" y="100" width="172" height="40" rx="8" /><text x="476" y="120">trace-cmd report</text></g>
    <g class="node node--proc"><rect x="585" y="100" width="174" height="40" rx="8" /><text x="672" y="120">KernelShark</text></g>
    <text class="edge-label" x="87" y="74">your options</text>
    <text class="edge-label" x="282" y="74">set up for you</text>
    <text class="edge-label" x="476" y="74">copied out raw</text>
  </svg>
  <figcaption>Record now, analyze later, as text or as a picture</figcaption>
</figure>

```
# trace-cmd record -p function -l do_nanosleep sleep 10
  plugin 'function'
CPU0 data recorded at offset=0x6a9000
    4096 bytes in size (8192 uncompressed)
[...]
# trace-cmd report
cpus=8
           sleep-30412 [002] 91720.118823: function:             do_nanosleep
      containerd-1092  [005] 91720.219404: function:             do_nanosleep
      containerd-1092  [005] 91720.319690: function:             do_nanosleep
[...]
```

`sleep 10` only sets the duration: tracing is system-wide until the command ends. Without a command, `record` runs until `Ctrl-C`.

## Subcommands

| Subcommand | What it does |
|---|---|
| `record` | trace and write `trace.dat` |
| `report` | print `trace.dat` as text |
| `stream` | trace and print live, no file |
| `start` / `stop` / `extract` | start tracing and leave it running, pause it, save the buffers to a file |
| `show` | print the kernel's current `trace` buffer |
| `reset` | turn every tracer and event off |
| `list` | list tracers, events and options |
| `stat` | show what is enabled right now |
| `profile` | trace and summarize where tasks spend kernel time and wait |
| `sqlhist` | build hist triggers and synthetic events from SQL (see [In-kernel histograms]({{ site.baseurl }}{% link _perf/14-10-hist-triggers.md %})) |
| `listen`, `agent` | collect traces from other machines or from VMs |

Run `trace-cmd` alone for the full list, and `trace-cmd record -h` for the options. In trace-cmd a **plugin** (`-p`) means an Ftrace tracer: `function`, `function_graph`, `hwlat` and so on.

| `record` option | Meaning |
|---|---|
| `-p tracer` | use this tracer |
| `-l func` / `-n func` | trace only / never these functions (globs allowed) |
| `-g func` | start the function graph at this function |
| `--max-graph-depth N` | limit graph depth |
| `-e event` | enable a tracepoint, a whole system (`-e block`) or an existing kprobe |
| `-f filter` | filter the previous `-e` event |
| `-T` | add a kernel stack trace to every event |
| `-F` / `-P pid` / `-c` | only the command / only this PID / also their children |
| `-o file` | output file instead of `trace.dat` |

## One-liners

```
# trace-cmd list -t                                     # tracers
# trace-cmd list -e syscalls:                           # syscall tracepoints
# trace-cmd list -e sched:sched_switch -F               # one event's fields

# trace-cmd record -p function -l 'tcp_*'               # all tcp_ functions, until Ctrl-C
# trace-cmd record -p function -l 'vfs_*' -F ls         # vfs_ functions called by ls only
# trace-cmd record -p function -l 'vfs_*' -P 2240 -c    # one PID and its children
# trace-cmd record -p function_graph -g do_nanosleep sleep 10

# trace-cmd record -e sched_process_exec                # new programs
# trace-cmd record -e block_rq_issue -T                 # disk I/O with kernel stacks
# trace-cmd record -e syscalls -F ls                    # every syscall of one command
# trace-cmd record -e probe:my_kprobe sleep 10          # a kprobe you created earlier

# trace-cmd report --cpu 0                              # one CPU only
# trace-cmd stream -e sched_wakeup                      # live, no file
```

Function graphs come out like the ones in [Call graphs]({{ site.baseurl }}{% link _perf/14-08-call-graphs.md %}), behind the usual process, CPU and timestamp columns:

```
# trace-cmd report | cut -c 60-
               |  do_nanosleep() {
               |    hrtimer_start_range_ns() {
    0.221 us   |      _raw_spin_lock_irqsave();
    0.187 us   |      ktime_get();
[...]
```

## trace-cmd or perf

Both record to a file and read it back with a second subcommand: `perf record` / `perf script`, `trace-cmd record` / `trace-cmd report`.

| | `perf` | `trace-cmd` |
|---|---|---|
| output file | `perf.data` | `trace.dat` |
| tracepoints | yes | yes |
| kprobes, uprobes | creates them (`perf probe`) | uses ones that already exist in tracefs |
| PMCs, timed sampling | yes | no |
| `function`, `function_graph` | `perf ftrace`, output to the terminal only | yes, recorded to the file |
| hist triggers, synthetic events | no | yes (`-R`, `sqlhist`) |
| remote and VM tracing | no | yes (`listen`, `agent`) |
| viewer | `perf report`, many others | KernelShark |

Use `perf` for profiling and counters ([perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %})) and `trace-cmd` when the job is kernel function tracing.

## KernelShark

**KernelShark** is a graphical viewer for `trace.dat`. Current versions (2.x) use Qt; install the `kernelshark` package.

```
# trace-cmd record -e 'sched:*' sleep 5
$ kernelshark trace.dat
```

| Part of the window | Shows |
|---|---|
| top: timeline | one row per CPU (and per task if you add it), colored by task |
| bottom: event list | every event, synced with the timeline |
| drag right / drag left | zoom in to a range / zoom out |
| right-click an event | filter by task, CPU or event |

It shines on problems between threads: who ran on a CPU while your thread waited, or a wakeup that arrived late. It can also load a host trace and a guest trace together to follow work across a VM boundary. Timelines like this are covered in [Seeing the data]({{ site.baseurl }}{% link _perf/02-13-seeing-the-data.md %}).

## Documentation

Each subcommand has a man page: `man trace-cmd-record`, `man trace-cmd-report`, `man trace-cmd-sqlhist`. The project lives at [trace-cmd.org](https://trace-cmd.org), and KernelShark at [kernelshark.org](https://kernelshark.org).

> **Key idea:** `trace-cmd record` does all the tracefs setup and cleanup for you and saves a `trace.dat` you can read with `trace-cmd report` or explore on a timeline in KernelShark. Reach for it whenever you would otherwise `echo` into tracefs by hand.

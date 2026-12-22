---
title: "tracefs files"
order: 2
level: ftrace
summary: "Where Ftrace lives: mounting tracefs, the control and output files that matter, instances, and how to leave the system clean."
topics: ["tracefs", "/sys/kernel/tracing", "current_tracer", "instances"]
takeaways:
  - "Ftrace lives in tracefs at `/sys/kernel/tracing`; prefer it over the legacy `/sys/kernel/debug/tracing`."
  - "Write to control files to configure (`echo function > current_tracer`) and read `trace` or `trace_pipe` for results."
  - "When a write fails, `cat error_log` tells you why; the shell only says `Invalid argument`."
  - "The files are global, so use `mkdir instances/NAME` for a private setup and `rmdir` to remove it."
  - "Reset when done: `nop` tracer, empty `set_ftrace_filter`, `echo 0 > events/enable`."
---

## Where it is mounted

Ftrace has no system call and no tool of its own. You drive it through **tracefs**, a pseudo filesystem like `/proc` and `/sys` (see [sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %})). Its home is `/sys/kernel/tracing`, and systemd mounts it there at boot:

```
# mount -t tracefs
tracefs on /sys/kernel/tracing type tracefs (rw,nosuid,nodev,noexec,relatime)
```

If it is missing, mount it yourself:

```
# mount -t tracefs tracefs /sys/kernel/tracing
```

| Path | Status |
|---|---|
| `/sys/kernel/tracing` | the real mount point; use this one |
| `/sys/kernel/debug/tracing` | legacy: Ftrace used to live inside debugfs, and the kernel still mounts tracefs there for old scripts and docs |

> **Note:** the book (2020) uses `/sys/kernel/debug/tracing` in its examples. Both paths show the same files, but debugfs may be absent or restricted on hardened systems, so write `/sys/kernel/tracing` in new scripts. If tracefs won't mount at all, the kernel was built without `CONFIG_FTRACE`.

Everything here needs root. Under kernel lockdown in **confidentiality** mode, tracefs is blocked entirely; the default **integrity** mode that comes with Secure Boot still allows it.

## What is inside

```
# ls -F /sys/kernel/tracing
available_events            free_buffer               set_event_pid
available_filter_functions  function_profile_enabled  set_ftrace_filter
available_tracers           hwlat_detector/           set_ftrace_notrace
buffer_percent              instances/                set_ftrace_pid
buffer_size_kb              kprobe_events             set_graph_function
buffer_total_size_kb        kprobe_profile            snapshot
current_tracer              max_graph_depth           synthetic_events
dynamic_events              options/                  trace
dyn_ftrace_total_info       osnoise/                  trace_clock
enabled_functions           per_cpu/                  trace_marker
error_log                   README                    trace_options
events/                     saved_cmdlines            trace_pipe
...
```

There are about 60 entries. They fall into a few groups:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 272" role="img" aria-label="The tracefs root /sys/kernel/tracing holds four groups of files. Control files: current_tracer, set_ftrace_filter, tracing_on and trace_options. Output files: trace, trace_pipe, trace_stat and error_log. Dynamic probe files: kprobe_events, uprobe_events, dynamic_events and kprobe_profile. Static event files: the events directory with subdirectories such as sched, block and kprobes, plus set_event.">
    <path class="edge" d="M380 42V64M92 64H668M92 64V96M284 64V96M476 64V96M668 64V96" />
    <g class="node node--muted"><rect x="280" y="6" width="200" height="36" rx="8" /><text x="380" y="24">/sys/kernel/tracing</text></g>
    <g class="node node--call"><rect x="1" y="96" width="182" height="144" rx="8" /><text x="92" y="122">current_tracer</text><text x="92" y="152">set_ftrace_filter</text><text x="92" y="182">tracing_on</text><text x="92" y="212">trace_options</text></g>
    <g class="node node--ok"><rect x="193" y="96" width="182" height="144" rx="8" /><text x="284" y="122">trace</text><text x="284" y="152">trace_pipe</text><text x="284" y="182">trace_stat/</text><text x="284" y="212">error_log</text></g>
    <g class="node node--proc"><rect x="385" y="96" width="182" height="144" rx="8" /><text x="476" y="122">kprobe_events</text><text x="476" y="152">uprobe_events</text><text x="476" y="182">dynamic_events</text><text x="476" y="212">kprobe_profile</text></g>
    <g class="node node--proc"><rect x="577" y="96" width="182" height="144" rx="8" /><text x="668" y="122">events/sched/</text><text x="668" y="152">events/block/</text><text x="668" y="182">events/kprobes/</text><text x="668" y="212">set_event</text></g>
    <text class="edge-label" x="92" y="262">control</text>
    <text class="edge-label" x="284" y="262">output</text>
    <text class="edge-label" x="476" y="262">dynamic probes</text>
    <text class="edge-label" x="668" y="262">events</text>
  </svg>
  <figcaption>Write to the control files, read the output files</figcaption>
</figure>

The files you will use most:

| File | Access | What it does |
|---|---|---|
| `available_tracers` | read | tracers built into this kernel |
| `current_tracer` | read/write | the active tracer; `nop` means none |
| `available_filter_functions` | read | kernel functions the function tracers can hook |
| `set_ftrace_filter` | read/write | limit function tracing and profiling to these functions |
| `set_ftrace_pid` | read/write | limit function tracing to these PIDs |
| `function_profile_enabled` | read/write | `1` starts the function profiler |
| `trace_stat/` | read | function profiler results, one file per CPU |
| `tracing_on` | read/write | `0` pauses writing into the ring buffer, `1` resumes |
| `trace` | read/write | the ring buffer as text; writing to it clears it |
| `trace_pipe` | read | the same events as a live stream that consumes what it reads |
| `buffer_size_kb` | read/write | ring buffer size **per CPU** |
| `trace_options`, `options/` | read/write | switches for the output format |
| `available_events`, `events/` | read, read/write | tracepoints and their control files |
| `kprobe_events`, `uprobe_events` | read/write | create and delete dynamic probes |
| `dynamic_events` | read/write | one file for every kind of dynamic event |
| `error_log` | read | why your last write was rejected |
| `instances/` | read/write | separate tracing setups for several users |
| `README` | read | a built-in cheat sheet of the syntax |

## Driving it with echo and cat

Read a file to see the state, write to it to change the state:

```
# cd /sys/kernel/tracing
# cat current_tracer
nop
# echo function > current_tracer
# cat current_tracer
function
# echo nop > current_tracer
```

`nop` means no tracer is running. Because the whole interface is `echo` and `cat`, Ftrace works from a rescue shell, a container with only busybox, or a script.

When a write fails, the shell only says `Invalid argument`. Ask the kernel why:

```
# echo 'p:bad no_such_function' >> kprobe_events
-bash: echo: write error: No such file or directory
# cat error_log
[ 8123.402119] trace_kprobe: error: Invalid probed address or symbol
  Command: p:bad no_such_function
                 ^
```

> **Note:** these files are global. If two people (or a monitoring agent and you) use `current_tracer` at the same time, they overwrite each other's settings.

## Instances

The fix for sharing is **instances**: separate tracing setups with their own buffer and control files. Create one with `mkdir`, remove it with `rmdir`:

```
# mkdir /sys/kernel/tracing/instances/mine
# ls /sys/kernel/tracing/instances/mine
available_tracers  current_tracer  events  options  set_event  set_ftrace_filter  trace  trace_pipe  tracing_on ...
# echo 1 > /sys/kernel/tracing/instances/mine/events/sched/sched_process_exec/enable
# cat /sys/kernel/tracing/instances/mine/trace_pipe
...
# rmdir /sys/kernel/tracing/instances/mine
```

Events, the function tracer and `function_graph` work in instances. Some tracers, such as the latency tracers, only run in the top level.

## Leave it clean

Ftrace settings stay until you change them or reboot. When you finish by hand, put back the defaults:

| Reset | Command |
|---|---|
| no tracer | `echo nop > current_tracer` |
| no function filter | `echo > set_ftrace_filter` |
| no events | `echo 0 > events/enable` |
| no dynamic probes | `echo > kprobe_events`, `echo > uprobe_events` (disable them first) |
| writing on | `echo 1 > tracing_on` |
| empty buffer | `echo > trace` |

The `trace-cmd` front end (later in this section) does all of this with `trace-cmd reset`.

> **Key idea:** Ftrace is a directory, `/sys/kernel/tracing`: write to the control files to set it up, read `trace`, `trace_pipe` or `trace_stat` for results, and reset what you changed when you are done.

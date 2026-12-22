---
title: "One-liners"
order: 2
level: perf
summary: "The perf commands worth keeping at hand: list, count, profile, trace and report, grouped by task."
topics: ["perf list", "perf stat", "perf record", "perf probe"]
takeaways:
  - "Work in order: find the event with `perf list`, count it with `perf stat`, then record it."
  - "`-a` is not implied by `sleep`: `perf record -a -- sleep 10` needs `-a` or it records only `sleep`."
  - "`-F 99 -a -g` gives stack traces on all CPUs; `--call-graph dwarf` unwinds one process with debuginfo."
  - "`perf trace` prints system calls or tracepoints live with no `perf.data`."
  - "`perf probe --add tcp_sendmsg` makes a kprobe; `--del` removes it."
---

## A safe order of work

These one-liners show what perf can do in one line each. Most follow the same path: find the event, check how often it fires, then record it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="First find the event with perf list, then check its rate with perf stat, then record it with perf record, then read the result with perf report or perf script.">
    <defs><marker id="oneliners-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 50H197" marker-end="url(#oneliners-head)" />
    <path class="edge" d="M349 50H395" marker-end="url(#oneliners-head)" />
    <path class="edge" d="M547 50H593" marker-end="url(#oneliners-head)" />
    <text class="edge-label" x="174" y="20">find</text>
    <text class="edge-label" x="372" y="20">rate?</text>
    <text class="edge-label" x="570" y="20">keep</text>
    <g class="node node--muted"><rect x="1" y="30" width="150" height="40" rx="8" /><text x="76" y="50">perf list</text></g>
    <g class="node node--proc"><rect x="199" y="30" width="150" height="40" rx="8" /><text x="274" y="50">perf stat</text></g>
    <g class="node node--call"><rect x="397" y="30" width="150" height="40" rx="8" /><text x="472" y="50">perf record</text></g>
    <g class="node node--ok"><rect x="595" y="30" width="164" height="40" rx="8" /><text x="677" y="50">report, script</text></g>
  </svg>
  <figcaption>perf stat is cheap; perf record costs more as the event rate climbs, so check the rate first</figcaption>
</figure>

In the tables, `cmd` is any command to run and measure, and `PID` a process ID.

> **Note:** `-a` (all CPUs) is the default only when you give perf no command and no `-p`. In `perf record -a -- sleep 10`, `sleep` is just a timer, and you still need `-a`: without it perf records only the `sleep` process.

## Listing events

| Command | Lists |
|---|---|
| `perf list` | every event perf knows on this system |
| `perf list hw` / `sw` / `cache` / `tracepoint` | one type only |
| `perf list 'sched:*'` | scheduler tracepoints |
| `perf list block` | events whose name contains "block" |
| `perf probe -l` | dynamic probes you have created |

## Counting

| Command | Counts |
|---|---|
| `perf stat cmd` | default hardware and software counters for `cmd` |
| `perf stat -p PID` | the same for a running process, until Ctrl-C |
| `perf stat -a -- sleep 5` | the whole system for 5 seconds |
| `perf stat -e LLC-loads,LLC-load-misses cmd` | last-level cache loads and misses |
| `perf stat -e r003c -a -- sleep 5` | unhalted core cycles by raw code (Intel) |
| `perf stat -e raw_syscalls:sys_enter -a -I 1000` | system calls per second, system-wide |
| `perf stat -e 'syscalls:sys_enter_*' -p PID` | system calls by type for one process |
| `perf stat -e 'block:*' -a -- sleep 10` | every block I/O event type |

## Profiling

| Command | Samples |
|---|---|
| `perf record -F 99 cmd` | on-CPU functions of `cmd` at 99 Hz |
| `perf record -F 99 -a -g -- sleep 10` | stack traces on all CPUs (frame pointers) |
| `perf record -F 99 -p PID --call-graph dwarf -- sleep 10` | stack traces of one process, unwound with debuginfo |
| `perf record -F 99 -a --call-graph lbr -- sleep 10` | stack traces from Intel's last branch record (user stacks, limited depth) |
| `perf record -F 99 -a -g -G system.slice/docker-ID.scope -- sleep 10` | one container, by its cgroup path under `/sys/fs/cgroup` |
| `perf record -e LLC-load-misses -c 100 -a -g -- sleep 5` | a stack every 100 last-level cache misses |
| `perf record -e cycles:pp -a -- sleep 5` | instructions with precise sampling (Intel PEBS, AMD IBS) |
| `perf top -F 49 -ns comm,dso` | live: top process names and binaries |

## Static tracing

| Command | Traces |
|---|---|
| `perf record -e sched:sched_process_exec -a` | every new program, until Ctrl-C |
| `perf record -e sched:sched_switch -a -g -- sleep 1` | every context switch, with stacks |
| `perf record -e sched:sched_switch/max-stack=5/ -a -- sleep 1` | the same, stacks cut to 5 frames |
| `perf record -e syscalls:sys_enter_connect -a -g` | outbound connections, with stacks |
| `perf record -e block:block_rq_issue,block:block_rq_complete -a` | disk I/O requests and completions |
| `perf record -e block:block_rq_issue --filter 'bytes >= 65536' -a` | only disk I/O of 64 KB or more |
| `perf record -e 'ext4:*' -o /tmp/perf.data -a` | all ext4 events, written outside ext4 so perf doesn't trace itself |
| `perf trace -e block:block_rq_issue` | disk I/O printed live, no `perf.data` |
| `perf trace` | all system calls, live |

## Dynamic tracing

| Command | Does |
|---|---|
| `perf probe --add tcp_sendmsg` | creates a kprobe on `tcp_sendmsg()` (`--add` is optional) |
| `perf probe --del tcp_sendmsg` | removes it |
| `perf probe -V tcp_sendmsg` | lists variables you can record there (needs kernel debuginfo) |
| `perf probe -L tcp_sendmsg` | lists source lines you can probe (needs debuginfo) |
| `perf probe 'tcp_sendmsg size'` | records the `size` argument (needs debuginfo) |
| `perf probe 'tcp_sendmsg size=%dx:u64'` | the same without debuginfo: third argument is in `%dx` on x86-64 |
| `perf record -e probe:tcp_sendmsg --filter 'size > 100' -a` | traces only sends over 100 bytes |
| `perf probe 'tcp_sendmsg%return $retval'` | probes the return and records the return value |
| `perf probe -x /lib/x86_64-linux-gnu/libc.so.6 --add fopen` | creates a uprobe on libc's `fopen()` |

## Reporting

| Command | Shows |
|---|---|
| `perf report` | `perf.data` in an interactive browser |
| `perf report -n --stdio` | a text report with sample counts |
| `perf script --header` | every event, with the system details at the top |
| `perf script -F comm,pid,tid,cpu,time,event,ip,sym,dso` | every event, with chosen fields |
| `perf script report flamegraph` | an HTML flame graph |
| `perf annotate --stdio` | hot instructions with percentages |

> **Key idea:** list the event, count it with `perf stat`, then record it with `perf record` and read it with `perf report` or `perf script`. Keep `-a` and a `sleep` timer for system-wide work.

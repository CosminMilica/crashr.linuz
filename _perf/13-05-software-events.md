---
title: "Software events"
order: 5
level: perf
summary: "Kernel-counted events such as context switches and page faults, and why they sample while tracepoints record every event."
topics: ["cpu-clock", "context-switches", "-c 1"]
takeaways:
  - "Software events are kernel counters that exist everywhere, including VMs with no PMCs."
  - "`cpu-clock` is the profiling fallback; `task-clock` is the first line of `perf stat`."
  - "`perf stat -e cs,migrations,faults -a -I 1000` counts them per second cheaply."
  - "In `perf record`, a software event is sampled at 4000 Hz, so you get a subset."
  - "A tracepoint has period 1 and carries arguments; use `-c 1` for every software event."
---

## Counters kept by the kernel

**Software events** work like hardware events, but the kernel counts them in software. They exist on every system, including VMs with no PMCs.

| Event (alias) | Counts |
|---|---|
| `cpu-clock` | a timer, per CPU. The fallback profiling event when there are no PMCs |
| `task-clock` | CPU time of the measured task: the first line of `perf stat` |
| `context-switches` (`cs`) | context switches |
| `cpu-migrations` (`migrations`) | threads moved to another CPU |
| `page-faults` (`faults`) | all page faults; also `minor-faults` and `major-faults` |
| `cgroup-switches` | switches between tasks in different cgroups (Linux 5.13+) |
| `alignment-faults`, `emulation-faults` | rare, mostly on non-x86 CPUs |
| `dummy` | records nothing; used as a placeholder for side data |
| `bpf-output` | data that BPF programs push into perf's buffer |

Counting them is cheap:

```
# perf stat -e cs,migrations,faults -a -I 1000
#           time             counts unit events
     1.001063287             48,215      cs
     1.001063287              3,904      migrations
     1.001063287             11,762      faults
     2.002218450             47,630      cs
[...]
```

## Sampled, not traced

In `perf record`, a software event behaves like a hardware one: frequency mode at **4000 Hz** by default, so you get a subset. A tracepoint for the same activity uses a period of 1, so you get every event:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="The context-switches software event is sampled at a default frequency of 4000 per second, so perf.data holds a subset of switches. The sched:sched_switch tracepoint has a default period of 1, so perf.data holds every switch.">
    <defs><marker id="swev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 30H418" marker-end="url(#swev-head)" />
    <path class="edge" d="M211 100H418" marker-end="url(#swev-head)" />
    <text class="edge-label" x="315" y="20">freq 4000 Hz</text>
    <text class="edge-label" x="315" y="90">period 1</text>
    <g class="node node--proc"><rect x="1" y="10" width="210" height="40" rx="8" /><text x="106" y="30">context-switches</text></g>
    <g class="node node--call"><rect x="1" y="80" width="210" height="40" rx="8" /><text x="106" y="100">sched:sched_switch</text></g>
    <g class="node node--muted"><rect x="420" y="10" width="200" height="40" rx="8" /><text x="520" y="30">some switches</text></g>
    <g class="node node--ok"><rect x="420" y="80" width="200" height="40" rx="8" /><text x="520" y="100">every switch</text></g>
  </svg>
  <figcaption>Same activity, different defaults: the software event samples, the tracepoint records all</figcaption>
</figure>

`-vv` shows the difference:

```
# perf record -vv -e context-switches -a -- sleep 1
[...]
  { sample_period, sample_freq }   4000
  freq                             1
[...]
# perf record -vv -e sched:sched_switch -a -- sleep 1
[...]
  { sample_period, sample_freq }   1
  sample_type                      IP|TID|TIME|CPU|PERIOD|RAW
[...]
```

No `freq 1` on the tracepoint means period mode, and a period of 1 means every event. The tracepoint also carries `RAW` data: its arguments, such as the previous and next task. The software event only tells you where the switch happened.

To catch every context switch with the software event, set the period yourself:

```
# perf record -e context-switches -c 1 -a -g -- sleep 1
```

> **Note:** recording every event can be expensive. Context switches can run at hundreds of thousands per second on a busy server. Check the rate with `perf stat` first, and keep the recording short.

> **Key idea:** software events are kernel counters that work everywhere. `perf record` samples them at 4000 Hz unless you pass `-c 1`; tracepoints record every event and include its arguments.

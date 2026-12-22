---
title: "Recording samples"
order: 9
level: perf
summary: "perf record: save events and stack traces to perf.data, profile CPUs, and choose how stacks are walked."
topics: ["perf record", "perf.data", "-g", "--call-graph"]
takeaways:
  - "`perf record` writes events to `perf.data` through per-CPU ring buffers that perf drains in batches."
  - "Hardware and software events are sampled; tracepoints and probes record every event."
  - "The standard profile is `perf record -F 99 -a -g -- sleep 30`."
  - "Skid is the gap between the event and the reported instruction; `:P` asks for the most precise level."
  - "Stacks that stop early mean no frame pointers; switch `--call-graph` from `fp` to `dwarf` or `lbr`."
---

## Events to a file

`perf record` saves events to a file, `perf.data` by default, so you can study them afterwards with [perf report]({{ site.baseurl }}{% link _perf/13-10-reading-reports.md %}) or [perf script]({{ site.baseurl }}{% link _perf/13-11-samples-and-scripts.md %}). Choose events with `-e`, as with `perf stat`: repeat `-e` or separate them with commas.

```
# perf record -e sched:sched_switch -a
^C[ perf record: Woken up 14 times to write data ]
[ perf record: Captured and wrote 7.214 MB perf.data (31840 samples) ]
```

It records until you press Ctrl-C. To set a duration, give it a dummy command: `perf record -e sched:sched_switch -a -- sleep 1`.

The summary gives the file size, the sample count and how often perf woke up. The kernel writes events into a **ring buffer per CPU**, and perf wakes only now and then to drain them in batches, which keeps its overhead low.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="The kernel writes events into one ring buffer per CPU. perf record wakes up from time to time, reads all buffers and writes perf.data. perf report and perf script read perf.data later.">
    <defs><marker id="recsamp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30L218 92" marker-end="url(#recsamp-head)" />
    <path class="edge" d="M152 100H218" marker-end="url(#recsamp-head)" />
    <path class="edge" d="M152 170L218 108" marker-end="url(#recsamp-head)" />
    <path class="edge" d="M372 100H428" marker-end="url(#recsamp-head)" />
    <path class="edge" d="M562 92L608 62" marker-end="url(#recsamp-head)" />
    <path class="edge" d="M562 108L608 138" marker-end="url(#recsamp-head)" />
    <text class="edge-label" x="400" y="90">write</text>
    <text class="edge-label" x="295" y="70">wake, drain</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">CPU 0 buffer</text></g>
    <g class="node node--call"><rect x="1" y="80" width="150" height="40" rx="8" /><text x="76" y="100">CPU 1 buffer</text></g>
    <g class="node node--call"><rect x="1" y="150" width="150" height="40" rx="8" /><text x="76" y="170">CPU 2 buffer</text></g>
    <g class="node node--proc"><rect x="220" y="80" width="150" height="40" rx="8" /><text x="295" y="100">perf record</text></g>
    <g class="node node--muted"><rect x="430" y="80" width="130" height="40" rx="8" /><text x="495" y="100">perf.data</text></g>
    <g class="node node--ok"><rect x="610" y="40" width="148" height="40" rx="8" /><text x="684" y="60">perf report</text></g>
    <g class="node node--ok"><rect x="610" y="120" width="148" height="40" rx="8" /><text x="684" y="140">perf script</text></g>
    <text class="edge-label" x="76" y="208">kernel</text>
    <text class="edge-label" x="295" y="208">user space</text>
  </svg>
  <figcaption>Recording and analysis are separate steps: you can copy perf.data and read it later</figcaption>
</figure>

> **Note:** if the buffers fill faster than perf drains them, perf reports lost events or chunks at the end. Record for less time, sample less often, or give it bigger buffers with `-m` (in pages, a power of two).

## Options

| Option | What it does |
|---|---|
| `-e EVENT` | record this event (several allowed) |
| `-a` | all CPUs (the default when you give no command, PID or CPU) |
| `-p PID` / `-t TID` | only this process / thread |
| `-G CGROUP` | only this cgroup (with `-a`) |
| `--filter EXPR` | keep only events that match, as with `perf stat` |
| `-F HZ` / `-c N` | sample this many times a second / once every `N` events |
| `-g` | record stack traces too |
| `--call-graph MODE` | record stacks with a given method: `fp`, `dwarf` or `lbr` |
| `-o FILE` | write to `FILE` instead of `perf.data` |
| `-z` | compress the file with zstd |

Hardware and software events are **sampled** (one in many, set by `-F` or `-c`). Tracepoints and probes record **every** event, so their rate decides the file size: check it with `perf stat` first.

## CPU profiling

The most common use: sample stack traces on all CPUs at 99 Hz for 30 seconds.

```
# perf record -F 99 -a -g -- sleep 30
```

Without `-e`, perf samples CPU cycles in the most precise mode available, shown as `cycles:P` (`cpu_core/cycles/P` and `cpu_atom/cycles/P` on hybrid Intel CPUs). Without hardware counters, as in most VMs, it falls back to the `cpu-clock` software timer.

Precise modifiers reduce **skid**, the distance between the instruction that caused the event and the one the sample reports:

| Modifier | Meaning |
|---|---|
| `:p` | constant skid |
| `:pp` | asks for zero skid (may not get it) |
| `:ppp` | must have zero skid |
| `:P` | the highest level this CPU supports (perf's default for `cycles`) |

Intel implements precise events with **PEBS**, AMD with **IBS**.

> **Note:** the book lists a fallback chain from `cycles:ppp` down to `cpu-clock`. Current perf asks for `cycles:P` directly, which picks the best precise level by itself.

## Stack walking

`-g` records a stack trace with each sample. To limit the depth, or use different depths per event, put `max-stack` on the event itself:

```
# perf record -e sched:sched_switch/max-stack=5/,sched:sched_wakeup/max-stack=1/ -a -- sleep 1
```

Stacks that stop after a frame or two usually mean code built without frame pointers (see [Broken stacks]({{ site.baseurl }}{% link _perf/05-06-broken-stacks.md %})). The quickest fix is another walking method:

| Mode | How it works | Trade-off |
|---|---|---|
| `fp` | follows the frame pointer register (what `-g` uses) | cheap, but needs code built with frame pointers |
| `dwarf` | copies 8 KB of user stack per sample and unwinds it later with debuginfo | works without frame pointers; big files, slow reports. Change the size with `dwarf,16384` |
| `lbr` | reads the Intel last branch record registers | Intel only, user space only, 16 to 32 frames deep |

These modes only affect *user* stacks; kernel stacks always use the kernel's own unwinder (ORC on most x86 kernels).

## Off-CPU time

Sampling only sees running threads. Since perf 5.19, `perf record --off-cpu` uses BPF to record the stack and duration each time a thread blocks, as an `offcpu-time` event next to the CPU samples (needs a perf built with BPF support; frame-pointer stacks only). The Applications section covers off-CPU analysis.

```
# perf record --off-cpu -g -p 2210 -- sleep 10
```

> **Key idea:** `perf record` copies events, by sample or every one, into per-CPU buffers and then into `perf.data`. Add `-g` for stacks, and switch `--call-graph` to `dwarf` or `lbr` when frame pointers are missing.

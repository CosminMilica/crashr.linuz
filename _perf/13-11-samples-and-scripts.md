---
title: "Samples & scripts"
order: 11
level: perf
summary: "perf script: print every recorded event, feed flame graphs and FlameScope, and run ready-made trace scripts."
topics: ["perf script", "flame graphs", "-F", "perf script -l"]
takeaways:
  - "`perf report` sums samples up; `perf script` prints every event in time order, with stacks under `-g`."
  - "For output other tools read, pick fields yourself: `perf script --header -F comm,pid,tid,cpu,time,event,ip,sym,dso`."
  - "`perf script report flamegraph` makes an HTML flame graph; the FlameGraph scripts make an SVG."
  - "Any event with stacks makes a flame graph: `sched:sched_switch` shows why threads leave the CPU."
  - "`perf script -l` lists ready-made trace scripts such as `syscall-counts-by-pid`."
---

## One line per event

`perf report` sums samples up; `perf script` prints every one, in time order. That shows what a summary hides (a burst, a sequence, one odd thread), and feeds flame graphs and other tools.

<figure class="flow" style="--w: 680px">
  <svg viewBox="0 0 680 210" role="img" aria-label="perf script reads perf.data and produces one text line per event, input for flame graphs, input for FlameScope, or runs trace scripts that summarize the events.">
    <defs><marker id="sampscr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 105H188" marker-end="url(#sampscr-head)" />
    <path class="edge" d="M342 98L448 32" marker-end="url(#sampscr-head)" />
    <path class="edge" d="M342 102L448 84" marker-end="url(#sampscr-head)" />
    <path class="edge" d="M342 108L448 136" marker-end="url(#sampscr-head)" />
    <path class="edge" d="M342 112L448 186" marker-end="url(#sampscr-head)" />
    <g class="node node--muted"><rect x="1" y="85" width="130" height="40" rx="8" /><text x="66" y="105">perf.data</text></g>
    <g class="node node--proc"><rect x="190" y="85" width="150" height="40" rx="8" /><text x="265" y="105">perf script</text></g>
    <g class="node node--muted"><rect x="450" y="10" width="228" height="40" rx="8" /><text x="564" y="30">one line per event</text></g>
    <g class="node node--ok"><rect x="450" y="63" width="228" height="40" rx="8" /><text x="564" y="83">flame graph</text></g>
    <g class="node node--ok"><rect x="450" y="116" width="228" height="40" rx="8" /><text x="564" y="136">FlameScope</text></g>
    <g class="node node--call"><rect x="450" y="169" width="228" height="40" rx="8" /><text x="564" y="189">trace scripts</text></g>
  </svg>
  <figcaption>perf script turns perf.data into text for people, visualizations and scripts</figcaption>
</figure>

From a CPU profile recorded without `-g`:

```
# perf script
    redis-server  2211 [003] 81234.567890:   42133377 cycles:P:      55d1c08a3f10 dictFind+0x30 (/usr/bin/redis-server)
    redis-server  2214 [001] 81234.567902:   41870914 cycles:P:  ffffffff8b2c41e5 _copy_to_iter+0x55 ([kernel.kallsyms])
         kswapd0    97 [006] 81234.567915:   40115022 cycles:P:  ffffffff8b0e7a31 shrink_folio_list+0x281 ([kernel.kallsyms])
[...]
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>redis-server</code><small>process</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>2211</code><small>thread ID</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>[003]</code><small>CPU</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>81234.567890:</code><small>time (s)</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--plain"><code>42133377</code><small>period</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>cycles:P:</code><small>event</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>dictFind+0x30</code><small>function + offset</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>(/usr/bin/redis-server)</code><small>binary</small></span>
  </div>
  <figcaption>The default fields of a sample (the instruction address before the function is left out here)</figcaption>
</figure>

The **period** is the number of events (here cycles) each sample stands for; tracepoints don't print it. For a tracepoint, everything after the event name is that tracepoint's arguments, formatted as in its `format` file. With `-g`, each sample is followed by its stack, one frame per line.

The default fields change between versions and leave out the PID. For output other tools will read, pick the fields yourself and add `--header` for the metadata (host, CPU, kernel, perf version, the `perf record` command):

```
# perf script --header -F comm,pid,tid,cpu,time,event,ip,sym,dso,trace > out.stacks
```

| Option | What it does |
|---|---|
| `-F LIST` | fields to print; `-F +pid` or `-F -cpu` adds or removes one from the defaults |
| `--header` | prefix the output with the `perf.data` metadata, as `#` lines |
| `-i FILE` | read another file |
| `--time START,STOP` | only events in this time window |

## Flame graphs

A flame graph draws a whole set of stacks in one picture; reading one is covered in [CPU visualizations]({{ site.baseurl }}{% link _perf/06-11-cpu-visualizations.md %}). perf can make one itself:

```
# perf record -F 99 -a -g -- sleep 30
# perf script report flamegraph        # writes flamegraph.html
```

This built-in report (perf 5.8 and later) needs the d3-flame-graph template, packaged separately by some distributions; recent perf offers to download it. The original FlameGraph scripts work with any perf and give an SVG:

```
$ git clone https://github.com/brendangregg/FlameGraph
# perf script > out.stacks
$ ./FlameGraph/stackcollapse-perf.pl < out.stacks | ./FlameGraph/flamegraph.pl > cpu.svg
```

> **Note:** perf is moving its scripts to standalone Python programs (a patch series posted in 2026). Once your perf has that change, the `perf script record` and `perf script report` forms go away: run `perf script flamegraph` on the recorded file instead. Older guides and current releases use `perf script report flamegraph`.

Any event with stacks makes a flame graph, not only CPU samples:

| Record | The flame graph shows |
|---|---|
| `perf record -F 99 -a -g` | where the CPUs spend their time |
| `perf record -e sched:sched_switch -a -g` | the code paths that make threads leave the CPU (block, sleep, wait on locks) |
| `perf record -e block:block_rq_issue -a -g` | the code paths that issue disk I/O |
| `perf record -e page-faults -a -g` | the code paths that touch new memory |

For profiles where *when* matters, load the `perf script` output into **FlameScope**, which adds a subsecond heat map so you can pick a time range (also in [CPU visualizations]({{ site.baseurl }}{% link _perf/06-11-cpu-visualizations.md %})). Recent perf also has a `gecko` script that exports a profile for the Firefox Profiler web UI.

## Trace scripts

perf ships ready-made analysis scripts, written in Python. List them:

```
# perf script -l
List of available trace scripts:
  failed-syscalls-by-pid [comm]        system-wide failed syscalls, by pid
  flamegraph                           create flame graphs
  net_dropmonitor                      display a table of dropped frames
  sched-migration                      sched migration overview
  stackcollapse                        produce callgraphs in short form for scripting use
  syscall-counts [comm]                system-wide syscall counts
  syscall-counts-by-pid [comm]         system-wide syscall counts, by pid
  task-analyzer                        analyze timings of tasks
[...]
```

Most scripts come in two halves: one records the events the script needs, the other summarizes them. With current perf:

```
# perf script record syscall-counts-by-pid -a -- sleep 10
# perf script report syscall-counts-by-pid
```

With the standalone-scripts change, record the events with `perf record` yourself (the script's description says which) and run `perf script syscall-counts-by-pid` on the file.

To write your own, current perf generates a Python skeleton (`perf script -g python`, run with `perf script -s perf-script.py`). The standalone-scripts change removes that embedded engine and Perl support: scripts become plain Python programs using the `perf` module (`import perf`, see `man perf-script-python`).

> **Key idea:** `perf script` prints each event with its stack. Save it with `--header` and explicit `-F` fields: the same file feeds flame graphs, FlameScope and trace scripts.

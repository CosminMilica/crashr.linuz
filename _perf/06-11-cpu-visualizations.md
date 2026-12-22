---
title: "CPU visualizations"
order: 11
level: cpus
summary: "Utilization and subsecond-offset heat maps, flame graphs and FlameScope: seeing CPU usage instead of reading it."
topics: ["flame graphs", "heat maps", "FlameScope"]
takeaways:
  - "Line graphs turn to paint at hundreds of CPUs, while heat maps scale to a whole fleet."
  - "In a subsecond-offset heat map, a horizontal stripe is something periodic, and a vertical gap is a stall."
  - "In a flame graph find the widest towers first, then the top-edge plateaus, and ignore slivers."
  - "Width is share of samples, not speed, and left to right is alphabetical, not time."
  - "FlameScope lets you select a short burst in a heat map and get a flame graph of just that time."
---

## Why not line graphs

A line per CPU works for 4 CPUs, not for 400 or for a fleet of thousands: the graph turns into paint. Summary lines (average, maximum, percentiles) scale, but hide the shape of the data. CPU utilization is often **bimodal**: most CPUs nearly idle, a few at 100%. An average of 30% describes neither group. The visualizations below show the whole distribution, or the whole profile, at once.

| Visualization | x-axis | y-axis | Color | Answers |
|---|---|---|---|---|
| utilization heat map | time | utilization, 0 to 100% | how many CPUs | are some CPUs pegged while others idle? |
| subsecond-offset heat map | time, one column per second | offset within the second | how many CPUs were busy | what happens **inside** each second? |
| flame graph | share of samples, sorted | stack depth | code type | which code paths use the CPU? |
| FlameScope | time, one column per second | offset within the second | how many CPUs were busy | which code caused a short spike? Select it to get its flame graph |

## Utilization heat map

Each column is a time interval and each cell a utilization range (say, 0 to 10%). The darker the cell, the more CPUs fell in that range. On a busy cloud host you typically see a dark band near the bottom (most CPUs lightly used) and a thin dark line at 100%: several CPUs saturated the whole time, often single-threaded work or interrupt handling that an average would have hidden.

## Subsecond-offset heat map

CPU events last microseconds to milliseconds; a per-second average smooths them away. This heat map keeps the detail: each column is one second, painted from bottom (0 ms) to top (1000 ms) with how many CPUs were busy at that moment.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 244" role="img" aria-label="A subsecond-offset heat map with sixteen columns, one per second. Most cells are busy. A horizontal stripe at the same offset in every second marks a periodic job. Two grey vertical gaps, in seconds six and twelve, show hundreds of milliseconds where no CPU work happened at all.">
    <text class="edge-label" x="36" y="20">1 s</text>
    <text class="edge-label" x="36" y="114">0.5 s</text>
    <text class="edge-label" x="36" y="206">0</text>
    <g class="node node--proc"><rect x="70" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="70" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="70" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="112" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="112" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="112" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="154" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="154" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="154" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="196" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="196" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="196" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="238" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="238" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="238" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="280" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="280" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="280" y="50" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="280" y="70" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="280" y="90" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="280" y="110" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="280" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="280" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="280" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="280" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="322" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="322" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="322" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="364" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="364" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="364" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="406" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="406" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="406" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="448" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="448" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="448" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="490" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="490" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="490" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="532" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="532" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="532" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="532" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="532" y="90" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="532" y="110" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="532" y="130" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="532" y="150" width="40" height="18" rx="3" /></g><g class="node node--muted"><rect x="532" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="532" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="574" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="574" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="574" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="616" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="616" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="616" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="658" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="658" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="658" y="190" width="40" height="18" rx="3" /></g>
    <g class="node node--proc"><rect x="700" y="10" width="40" height="18" rx="3" /></g><g class="node node--call"><rect x="700" y="30" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="50" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="70" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="90" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="110" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="130" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="150" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="170" width="40" height="18" rx="3" /></g><g class="node node--proc"><rect x="700" y="190" width="40" height="18" rx="3" /></g>
    <text class="edge-label" x="405" y="236">time: one column per second</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>CPUs busy <span class="flow-key flow-key--call"></span>periodic job; grey gaps: nothing ran</figcaption>
</figure>

Two patterns jump out that a line graph would show as small dips or not at all:

- **A horizontal stripe**: something runs at the same offset every second, like a timer, a heartbeat or a poll loop.
- **A vertical gap**: for a few hundred milliseconds, nothing ran. On a busy database that is not "less load", it is a stall: every thread was blocked, for example on one lock. That is exactly the kind of problem worth chasing.

## Flame graphs

A CPU profile with stack traces can run to thousands of pages. A **flame graph** draws all of it in one picture. Make one from `perf`, `profile` or bpftrace output (see [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}) and [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %})).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 274" role="img" aria-label="A small flame graph. main spans the full width at the bottom. Above it, gc_sweep takes 25 percent and serve_request 75 percent. Above serve_request, parse_json takes 20 percent and render_page 55 percent. Above render_page, escape_html takes 39 percent and write 15 percent, which calls the kernel functions ksys_write and tcp_sendmsg. The top edges show what was on CPU: gc_sweep 25 percent, parse_json 20 percent, escape_html 39 percent and tcp_sendmsg 15 percent.">
    <defs><marker id="flame-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M24 230V24" marker-end="url(#flame-head)" />
    <text class="edge-label" x="24" y="14">depth</text>
    <path class="edge" d="M40 244H754" marker-end="url(#flame-head)" />
    <text class="edge-label" x="400" y="266">share of samples, sorted by name (not time)</text>
    <g class="node node--proc"><rect x="40" y="200" width="718" height="30" rx="4" /><text x="399" y="215">main</text></g>
    <g class="node node--proc"><rect x="40" y="168" width="178" height="30" rx="4" /><text x="129" y="183">gc_sweep</text></g>
    <g class="node node--proc"><rect x="220" y="168" width="538" height="30" rx="4" /><text x="489" y="183">serve_request</text></g>
    <g class="node node--proc"><rect x="220" y="136" width="144" height="30" rx="4" /><text x="292" y="151">parse_json</text></g>
    <g class="node node--proc"><rect x="366" y="136" width="392" height="30" rx="4" /><text x="562" y="151">render_page</text></g>
    <g class="node node--proc"><rect x="366" y="104" width="280" height="30" rx="4" /><text x="506" y="119">escape_html</text></g>
    <g class="node node--proc"><rect x="648" y="104" width="110" height="30" rx="4" /><text x="703" y="119">write</text></g>
    <g class="node node--call"><rect x="648" y="72" width="110" height="30" rx="4" /><text x="703" y="87">ksys_write</text></g>
    <g class="node node--call"><rect x="648" y="40" width="110" height="30" rx="4" /><text x="703" y="55">tcp_sendmsg</text></g>
    <text class="edge-label" x="129" y="160">25%</text>
    <text class="edge-label" x="292" y="128">20%</text>
    <text class="edge-label" x="506" y="96">39%</text>
    <text class="edge-label" x="703" y="32">15%</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user code <span class="flow-key flow-key--call"></span>kernel code; % = share of samples where that frame was on CPU</figcaption>
</figure>

| Element | Meaning |
|---|---|
| box | one function in a stack (a **frame**) |
| vertical position | stack depth: each box was called by the box under it |
| top edge of a tower | the function that was running on the CPU when sampled |
| width | share of samples the function was in: running itself or calling what's above it |
| left to right | alphabetical order, so identical stacks merge. **Not** time |
| colors | random warm colors by default, to separate neighbors; palettes can mark code type |

How to read it:

1. **Find the widest towers first.** Here `serve_request` holds 75% of samples, and its widest branch, `render_page` then `escape_html`, takes 39% on its own. That is where tuning pays off.
2. **Look at the top edge.** A wide flat top ("plateau") is a single hot function. `gc_sweep` (25%) is a plateau: garbage collection, worth a look at the allocation rate.
3. **Ignore the slivers.** Paths sampled a few times are too narrow to label, which keeps your eyes on what matters.
4. **Width is not speed.** A wide box can be slow, or just called very often: sampling does not count calls.

More details:

- With many threads running in parallel, the total samples can exceed the elapsed time.
- A recursive function shows one box per level.
- Hover over a box to see its name and percentage; click to zoom into its tower; press Ctrl-F to search. A search shows the total % of all matching frames, for example `tcp_` for the kernel TCP code.
- Hue can encode the code type (user native, kernel, JIT, inlined). Some implementations color by **IPC** instead, from blue (stalled) to red (busy), merging the profile with `perf stat`'s view.
- A consistent background color helps tell graph types apart: for example yellow for CPU, blue for off-CPU or I/O, green for memory.

Many tools now draw flame graphs: `flamegraph.pl`, d3-flame-graph (used by `perf script report flamegraph`), speedscope, Grafana Pyroscope and most continuous profilers.

## FlameScope

A 100 ms burst during a 30-second profile takes up 0.3% of a flame graph's width: you will never see it. **FlameScope** (open source, from Netflix) combines the two views above:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 60" role="img" aria-label="perf script output is loaded into FlameScope, which draws a subsecond-offset heat map; you select a time range in it and FlameScope draws a flame graph for that range only.">
    <defs><marker id="scope-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H185" marker-end="url(#scope-head)" />
    <path class="edge" d="M348 30H371" marker-end="url(#scope-head)" />
    <path class="edge" d="M534 30H557" marker-end="url(#scope-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">perf script</text></g>
    <g class="node node--proc"><rect x="187" y="10" width="160" height="40" rx="8" /><text x="267" y="30">heat map</text></g>
    <g class="node node--call"><rect x="373" y="10" width="160" height="40" rx="8" /><text x="453" y="30">select range</text></g>
    <g class="node node--ok"><rect x="559" y="10" width="160" height="40" rx="8" /><text x="639" y="30">flame graph</text></g>
  </svg>
  <figcaption>FlameScope: find the moment in the heat map, then see its code</figcaption>
</figure>

In the heat map a 100 ms burst is a vertical stripe a tenth of the column high, easy to spot. Click its start and end and FlameScope shows a flame graph of just those milliseconds. Feed it a saved `perf script` output (the `out.stacks` file from the perf module).

> **Key idea:** heat maps show *when* and *how many CPUs*, flame graphs show *which code*. Read a flame graph by its widest towers and its top edge, never left to right as time; use FlameScope when the problem is a short burst hidden in a long profile.

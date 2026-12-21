---
title: "Cheat sheet"
order: 14
level: perf
summary: "Section 13 on one page: perf events, probes, stat, record, report, script, trace and the specialist subcommands."
topics: ["cheat sheet"]
---

## perf on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-01-perf-at-a-glance.md %}">perf at a glance</a></h3>
    <dl>
      <dt>perf_events</dt><dd>the kernel side; perf is its front end</dd>
      <dt><code>stat</code></dt><dd>count events</dd>
      <dt><code>record</code></dt><dd>save samples or events to <code>perf.data</code></dd>
      <dt><code>top</code>, <code>trace</code></dt><dd>watch live</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-02-one-liners.md %}">One-liners</a></h3>
    <dl>
      <dt>Order</dt><dd>list → stat → record → report / script</dd>
      <dt><code>perf record -F 99 -a -g -- sleep 30</code></dt><dd>CPU profile with stacks</dd>
      <dt><code>perf stat -e 'sched:*' -a -- sleep 5</code></dt><dd>rate of each tracepoint</dd>
      <dt><code>-a</code> + <code>sleep N</code></dt><dd>system-wide for N seconds</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-03-event-types.md %}">Event types</a></h3>
    <dl>
      <dt>PMC</dt><dd>hardware, cache, PMU, raw</dd>
      <dt>Software</dt><dd>kernel counters: <code>cs</code>, <code>faults</code>, <code>cpu-clock</code></dd>
      <dt>Tracepoint</dt><dd>static kernel events, <code>group:name</code></dd>
      <dt>SDT</dt><dd>user-level static markers</dd>
      <dt><code>perf list KEYWORD</code></dt><dd>find an event</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-04-hardware-events.md %}">Hardware events</a></h3>
    <dl>
      <dt><code>-e cycles,instructions</code></dt><dd>named PMCs</dd>
      <dt><code>-e r00c4</code></dt><dd>raw event code</dd>
      <dt><code>:u</code>, <code>:k</code>, <code>:P</code></dt><dd>user, kernel, precise</dd>
      <dt><code>-F 4000</code> / <code>-c N</code></dt><dd>sample by frequency / every N events</dd>
      <dt>Multiplexing</dt><dd>more events than counters: scaled counts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-05-software-events.md %}">Software events</a></h3>
    <dl>
      <dt>Where</dt><dd>work everywhere, VMs included</dd>
      <dt>Sampled</dt><dd>4000 Hz by default</dd>
      <dt><code>-c 1</code></dt><dd>record every event</dd>
      <dt>Tracepoints</dt><dd>every event, with arguments</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-06-tracepoints.md %}">Tracepoints</a></h3>
    <dl>
      <dt><code>perf list 'block:*'</code></dt><dd>find one</dd>
      <dt><code>format</code> file</dt><dd>its fields</dd>
      <dt><code>--filter 'prev_pid == 4120'</code></dt><dd>filter in the kernel</dd>
      <dt><code>-g</code></dt><dd>stack with each event</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-07-probes.md %}">Probes</a></h3>
    <dl>
      <dt><code>perf probe --add FUNC</code></dt><dd>kprobe</dd>
      <dt><code>-x LIB --add FUNC</code></dt><dd>uprobe</dd>
      <dt><code>FUNC%return</code></dt><dd>return probe</dd>
      <dt><code>perf probe sdt_PROVIDER:NAME</code></dt><dd>USDT marker</dd>
      <dt><code>perf probe --del</code></dt><dd>clean up</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-08-counting-events.md %}">perf stat</a></h3>
    <dl>
      <dt>Cost</dt><dd>counts only: safe to run first</dd>
      <dt><code>-I 1000</code></dt><dd>print every second</dd>
      <dt><code>-A</code></dt><dd>per CPU, no aggregation</dd>
      <dt><code>-M METRIC</code></dt><dd>derived metrics, e.g. IPC</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-09-recording-samples.md %}">perf record</a></h3>
    <dl>
      <dt><code>-F 99 -a -g</code></dt><dd>system-wide profile with stacks</dd>
      <dt><code>--call-graph dwarf</code> / <code>lbr</code></dt><dd>when frame pointers are missing</dd>
      <dt><code>-p PID</code></dt><dd>one process</dd>
      <dt><code>--off-cpu</code></dt><dd>blocked time too (BPF)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-10-reading-reports.md %}">perf report</a></h3>
    <dl>
      <dt>TUI</dt><dd>explore interactively</dd>
      <dt><code>--stdio</code></dt><dd>text to share</dd>
      <dt>Self / Children</dt><dd>hot function / expensive path</dd>
      <dt><code>--no-children -g callee</code></dt><dd>start from the hot functions</dd>
      <dt><code>--sort comm,dso,sym</code></dt><dd>group the samples</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-11-samples-and-scripts.md %}">perf script</a></h3>
    <dl>
      <dt><code>perf script</code></dt><dd>one line per event, with stack</dd>
      <dt><code>--header -F ...</code></dt><dd>pick the fields to save</dd>
      <dt><code>perf script report flamegraph</code></dt><dd>flame graph HTML</dd>
      <dt><code>perf script -l</code></dt><dd>list the trace scripts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-12-live-tracing.md %}">perf trace</a></h3>
    <dl>
      <dt><code>perf trace -- CMD</code></dt><dd>strace without stopping the process</dd>
      <dt><code>--duration 10 -p PID</code></dt><dd>slow syscalls of one process</dd>
      <dt><code>-s</code></dt><dd>summary only, for busy systems</dd>
      <dt><code>-e TRACEPOINT</code></dt><dd>any event, live</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/13-13-more-subcommands.md %}">More subcommands</a></h3>
    <dl>
      <dt><code>perf sched</code></dt><dd>run queue latency</dd>
      <dt><code>perf c2c</code></dt><dd>cache-line false sharing</dd>
      <dt><code>perf lock contention -a -b</code></dt><dd>lock waits, via BPF</dd>
      <dt><code>intel_pt</code></dt><dd>trace every instruction</dd>
      <dt><code>man perf-NAME</code></dt><dd>reference for your version</dd>
    </dl>
  </section>
</div>

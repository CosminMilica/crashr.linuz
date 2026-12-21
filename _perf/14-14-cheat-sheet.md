---
title: "Cheat sheet"
order: 14
level: ftrace
summary: "Section 14 on one page: tracefs, function profiling and tracing, probes, call graphs, hist triggers and the front ends."
topics: ["cheat sheet"]
---

## Ftrace on one page

All paths are relative to `/sys/kernel/tracing`.

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-01-meet-ftrace.md %}">Meet Ftrace</a></h3>
    <dl>
      <dt>Profilers</dt><dd>cheap summaries: counts, times, histograms</dd>
      <dt>Tracers</dt><dd>one line per event</dd>
      <dt>Rule</dt><dd>profile first to learn the rate, then trace</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-02-tracefs.md %}">tracefs</a></h3>
    <dl>
      <dt><code>/sys/kernel/tracing</code></dt><dd>the interface; <code>debug/tracing</code> is legacy</dd>
      <dt><code>current_tracer</code></dt><dd><code>nop</code>, <code>function</code>, <code>function_graph</code>, ...</dd>
      <dt><code>trace</code>, <code>trace_pipe</code></dt><dd>snapshot / live stream</dd>
      <dt><code>instances/</code></dt><dd>private buffers that don't collide</dd>
      <dt>Leave it clean</dt><dd>tracer back to <code>nop</code>, events off, probes removed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-03-function-profiler.md %}">Counting functions</a></h3>
    <dl>
      <dt><code>set_ftrace_filter</code></dt><dd>which functions, wildcards allowed</dd>
      <dt><code>function_profile_enabled</code></dt><dd><code>1</code> to start, <code>0</code> to stop</dd>
      <dt><code>trace_stat/function*</code></dt><dd>hits, time, average, variance per CPU</dd>
      <dt><code>options/graph-time</code>, <code>sleep-time</code></dt><dd>include children and sleep</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-04-function-tracer.md %}">Tracing functions</a></h3>
    <dl>
      <dt><code>echo function &gt; current_tracer</code></dt><dd>one line per call</dd>
      <dt><code>options/func_stack_trace</code></dt><dd>stack per call: why it ran</dd>
      <dt>Flags</dt><dd>irqs, need-resched, context, preempt depth</dd>
      <dt>Cost</dt><dd>keep the filter narrow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %}">Tracepoints</a></h3>
    <dl>
      <dt><code>events/GROUP/EVENT/enable</code></dt><dd>switch one on</dd>
      <dt><code>filter</code></dt><dd>keep matching events, in the kernel</dd>
      <dt><code>trigger</code></dt><dd>act on a hit: <code>traceoff</code>, <code>stacktrace</code>, <code>hist</code></dd>
      <dt><code>format</code></dt><dd>the fields you can filter on</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}">kprobes</a></h3>
    <dl>
      <dt><code>p:NAME FUNC ARGS</code></dt><dd>entry probe, into <code>kprobe_events</code></dd>
      <dt><code>r:NAME FUNC $retval</code></dt><dd>return probe</dd>
      <dt><code>$arg1</code>, <code>+16($arg1)</code></dt><dd>arguments and struct fields</dd>
      <dt><code>-:NAME</code></dt><dd>delete; disable it first</dd>
      <dt><code>kprobe_profile</code></dt><dd>hits and misses per probe</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-07-uprobe-events.md %}">uprobes</a></h3>
    <dl>
      <dt><code>p:NAME /path:OFFSET</code></dt><dd>into <code>uprobe_events</code></dd>
      <dt>Offset</dt><dd>file offset, not virtual address: <code>readelf -l</code></dd>
      <dt>Scope</dt><dd>every process running that file</dd>
      <dt>Cost</dt><dd>a trap per hit; avoid hot functions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-08-call-graphs.md %}">Call graphs</a></h3>
    <dl>
      <dt><code>function_graph</code></dt><dd>call tree with durations</dd>
      <dt><code>set_graph_function</code></dt><dd>start the graph at one function</dd>
      <dt><code>max_graph_depth</code></dt><dd>limit how deep it goes</dd>
      <dt>Markers</dt><dd><code>+ ! # * @ $</code> flag the slow calls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-09-hardware-noise.md %}">Hardware noise</a></h3>
    <dl>
      <dt><code>hwlat</code></dt><dd>spins with interrupts off, reports clock gaps</dd>
      <dt>Finds</dt><dd>SMIs, hypervisor steal</dd>
      <dt><code>osnoise</code>, <code>timerlat</code>, <code>rtla</code></dt><dd>newer noise and latency tracers</dd>
      <dt>Cost</dt><dd>burns a CPU: a test, not a monitor</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-10-hist-triggers.md %}">Hist triggers</a></h3>
    <dl>
      <dt><code>hist:keys=common_pid.execname</code></dt><dd>count events by process</dd>
      <dt><code>.log2</code>, <code>.syscall</code>, <code>common_stacktrace</code></dt><dd>bucket, name, stack keys</dd>
      <dt><code>hist</code> file</dt><dd>read the table</dd>
      <dt>Synthetic events</dt><dd>latency between two events</dd>
      <dt><code>!hist:...</code></dt><dd>remove the trigger</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-11-trace-cmd.md %}">trace-cmd</a></h3>
    <dl>
      <dt><code>trace-cmd record -e 'sched:*' sleep 5</code></dt><dd>record to <code>trace.dat</code></dd>
      <dt><code>trace-cmd report</code></dt><dd>print it</dd>
      <dt><code>-p function_graph -g FUNC</code></dt><dd>call graph of one function</dd>
      <dt>KernelShark</dt><dd>timeline view of <code>trace.dat</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-12-perf-ftrace.md %}">perf ftrace</a></h3>
    <dl>
      <dt><code>perf ftrace -G FUNC -a sleep 5</code></dt><dd>call graph of one function</dd>
      <dt><code>perf ftrace latency -T FUNC</code></dt><dd>duration histogram of one function</dd>
      <dt><code>perf ftrace profile -G FUNC</code></dt><dd>slowest children under a function</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/14-13-perf-tools.md %}">perf-tools</a></h3>
    <dl>
      <dt><code>funccount 'vfs_*'</code></dt><dd>count kernel function calls</dd>
      <dt><code>funcgraph</code></dt><dd>call graph from the shell</dd>
      <dt>Status</dt><dd>unmaintained; most tools have BPF successors</dd>
      <dt>Needs</dt><dd>debugfs mounted, a shell and <code>awk</code></dd>
    </dl>
  </section>
</div>

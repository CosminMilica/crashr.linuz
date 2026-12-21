---
title: "Cheat sheet"
order: 7
level: applications
summary: "Section 5 on one page: goals, techniques, runtimes, methods, tools and stack fixes."
topics: ["cheat sheet"]
---

## Applications on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-01-know-the-app.md %}">Know the app</a></h3>
    <dl>
      <dt>first</dt><dd>function, operations, SLO, config, host, version, bugs</dd>
      <dt>goals</dt><dd>latency, throughput, utilization, price: put a number on it</dd>
      <dt>Apdex</dt><dd>(satisfied + 0.5 × tolerating) / total</dd>
      <dt>common case</dt><dd>tune the code paths production runs most</dd>
      <dt>observability</dt><dd>beats a small benchmark win</dd>
      <dt>Big O</dt><dd>O(n²) turns pathological at scale</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-02-speed-up-techniques.md %}">Speed-up techniques</a></h3>
    <dl>
      <dt>I/O size</dt><dd>bigger = fewer fixed costs, but don't read what you don't need</dd>
      <dt>cache / buffer</dt><dd>reuse reads / merge writes</dd>
      <dt><code>epoll</code></dt><dd>events, O(1); <code>poll</code> scans O(n)</dd>
      <dt>mutex / spin</dt><dd>wait off CPU / burn CPU waiting</dd>
      <dt>false sharing</dt><dd>locks on one cache line; pad them</dd>
      <dt><code>io_uring</code></dt><dd>async I/O through shared rings</dd>
      <dt><code>taskset</code></dt><dd>CPU binding: locality, but collision risk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-03-how-code-runs.md %}">How code runs</a></h3>
    <dl>
      <dt>compiled</dt><dd>fast, easy to profile if symbols are kept</dd>
      <dt>interpreted</dt><dd>profiles show the interpreter, not your code</dd>
      <dt>VM + JIT</dt><dd>fast, hardest to observe; use its own tools</dd>
      <dt><code>-O2</code></dt><dd>the usual optimization level</dd>
      <dt><code>-fno-omit-frame-pointer</code></dt><dd>keep stack traces working</dd>
      <dt>GC</dt><dd>memory growth, CPU cost, pause outliers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-04-where-time-goes.md %}">Where time goes</a></h3>
    <dl>
      <dt>flame graph</dt><dd>width = samples, look for wide tops</dd>
      <dt>off-CPU</dt><dd>blocked time by stack; ignore idle waits</dd>
      <dt>thread states</dt><dd>user, kernel, runnable, swap, disk, net, sleep, lock, idle</dd>
      <dt><code>R S D</code></dt><dd>Linux: running or runnable, sleeping, uninterruptible</dd>
      <dt><code>/proc/PID/schedstat</code></dt><dd>run-queue wait in ns</dd>
      <dt>USE</dt><dd>also for thread pools and file descriptors</dd>
      <dt>tracing</dt><dd>spans across services; head or tail sampling</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %}">The app toolkit</a></h3>
    <dl>
      <dt><code>perf record -F 49 -a -g</code></dt><dd>CPU profile with stacks</dd>
      <dt><code>perf trace -s</code></dt><dd>syscall summary, low overhead</dd>
      <dt><code>profile -f</code></dt><dd>folded CPU stacks for flame graphs</dd>
      <dt><code>offcputime -f</code></dt><dd>folded off-CPU stacks</dd>
      <dt><code>execsnoop</code></dt><dd>every new process</dd>
      <dt><code>syscount -L</code></dt><dd>syscall counts and time</dd>
      <dt><code>bpftrace -e</code></dt><dd>custom histograms, stacks, latency</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/05-06-broken-stacks.md %}">Broken stacks</a></h3>
    <dl>
      <dt><code>[unknown]</code></dt><dd>missing symbols: install debuginfo</dd>
      <dt>debuginfod</dt><dd>fetch debug symbols on demand</dd>
      <dt><code>/tmp/perf-PID.map</code></dt><dd>JIT symbols for perf and BCC</dd>
      <dt>short stacks</dt><dd>no frame pointers: rebuild or use <code>--call-graph dwarf</code></dd>
      <dt>Java stacks</dt><dd><code>-XX:+PreserveFramePointer</code></dd>
      <dt>Fedora 38+, Ubuntu 24.04+</dt><dd>packages built with frame pointers</dd>
    </dl>
  </section>
</div>

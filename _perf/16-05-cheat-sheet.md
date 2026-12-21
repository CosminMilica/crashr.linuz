---
title: "Cheat sheet"
order: 5
level: case-study
summary: "Section 16 on one page: each step of the investigation, the commands it used, what it found, and the lessons."
topics: ["cheat sheet"]
---

## The case study on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-01-the-puzzle.md %}">1. Set up</a></h3>
    <dl>
      <dt>Problem</dt><dd>one component: 3–4 s on VMs, ~1 s in a container</dd>
      <dt>Guesses</dt><dd>isolation (caches to itself), bursting (idle CPUs)</dd>
      <dt>Side by side</dt><dd>load balancer feeds both; same command, same time</dd>
      <dt>Host access</dt><dd>PMCs, BPF and true numbers need the host, not the container</dd>
      <dt>Plan</dt><dd>60-second checklist and USE, then drill down</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-02-load-and-hardware.md %}">2. Statistics</a></h3>
    <dl>
      <dt><code>uptime</code></dt><dd>86 vs 18, steady; check the trend first</dd>
      <dt><code>/proc/pressure/cpu</code></dt><dd>PSI: on the VM, some thread waits for a CPU ~88% of the time</dd>
      <dt><code>mpstat 10</code></dt><dd>48 vs 64 CPUs; 2% vs 78% idle; <code>%sys</code> 8 vs 0.4</dd>
      <dt><code>vmstat 1</code></dt><dd><code>r</code> ≈ load: the load is CPU</dd>
      <dt><code>iostat -xz 1</code>, <code>sar -n DEV 1</code></dt><dd>disk and network quiet: ruled out</dd>
      <dt><code>top</code></dt><dd>the host runs one container, no neighbours</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-02-load-and-hardware.md %}">3. Configuration</a></h3>
    <dl>
      <dt><code>lscpu</code></dt><dd>model, threads per core, sockets, L3</dd>
      <dt>L3 per socket</dt><dd>33 MiB on the VM vs 45 MiB on the host</dd>
      <dt>Clock</dt><dd>2.5 vs 2.3 GHz: the VM is faster here</dd>
      <dt><code>cpu.max</code></dt><dd><code>max</code>: no quota, can use every idle CPU</dd>
      <dt><code>cpu.stat</code></dt><dd><code>nr_throttled 0</code>: never throttled</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-03-cycles-and-switches.md %}">4. PMCs</a></h3>
    <dl>
      <dt><code>pmcarch -p PID 10</code></dt><dd>IPC, branch mispredicts, LLC hit %</dd>
      <dt><code>perf stat -p PID</code></dt><dd>the same with <code>-e cycles,instructions,cache-references,cache-misses</code></dd>
      <dt>IPC</dt><dd>0.58 vs 1.52: 2.6x less work per cycle</dd>
      <dt>LLC hit</dt><dd>30% vs 90%: stalls on main memory</dd>
      <dt><code>BMR%</code></dt><dd>1.9 vs 1.4: branches ruled out</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-03-cycles-and-switches.md %}">5. Software events</a></h3>
    <dl>
      <dt><code>perf stat -e cs -p PID -I 1000</code></dt><dd>context switches per second</dd>
      <dt><code>-a</code></dt><dd>whole system instead of one process</dd>
      <dt>Result</dt><dd>~2 million/s on the VM vs ~1 thousand/s</dd>
      <dt><code>vmstat 1</code> <code>cs</code></dt><dd>the same signal, system-wide</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-04-the-verdict.md %}">6. Tracing</a></h3>
    <dl>
      <dt><code>cpudist -p PID 10 1</code></dt><dd>on-CPU slices: &lt; 8 µs vs 2–4 ms</dd>
      <dt><code>pidstat -wt -p PID 1</code></dt><dd><code>nvcswch/s</code> high: threads are preempted</dd>
      <dt><code>/proc/PID/task/TID/status</code></dt><dd>per-thread switch totals; <code>/proc/PID/status</code> is the main thread only</dd>
      <dt><code>runqlat -p PID</code></dt><dd>measure the run queue wait directly</dd>
      <dt>Overhead</dt><dd>at 2M switches/s keep tracing short</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-04-the-verdict.md %}">7. Verdict</a></h3>
    <dl>
      <dt>No neighbours</dt><dd>a test-only advantage; may vanish in production</dd>
      <dt>Saturation</dt><dd>86 runnable on 48 CPUs: ~1.8x wait</dd>
      <dt>Lower IPC</dt><dd>2.6x: smaller L3, whole app, 2M switches/s</dd>
      <dt>Answer</dt><dd>not "containers are 3–4x faster"</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/16-04-the-verdict.md %}">Lessons</a></h3>
    <dl>
      <dt>Wins too</dt><dd>explain a surprise win like a regression</dd>
      <dt>Compare live</dt><dd>slow and fast system, same command, same time</dd>
      <dt>Rule things out</dt><dd>each tool removes suspects, not only finds them</dd>
      <dt>Busy ≠ productive</dt><dd>check IPC behind a high utilization</dd>
      <dt>Do the math</dt><dd>stop when the causes add up to the effect's size</dd>
      <dt>Test ≠ production</dt><dd>an empty test host flatters any platform</dd>
      <dt>Several causes</dt><dd>they often overlap and feed each other</dd>
    </dl>
  </section>
</div>

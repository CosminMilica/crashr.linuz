---
title: "Cheat sheet"
order: 14
level: cpus
summary: "Section 6 on one page: CPU terms, the scheduler, methods, tools and tuning."
topics: ["cheat sheet"]
---

## CPUs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-01-cpu-vocabulary.md %}">Vocabulary</a></h3>
    <dl>
      <dt>Logical CPU</dt><dd>sockets × cores × hardware threads</dd>
      <dt><code>lscpu</code></dt><dd>topology, caches, NUMA nodes</dd>
      <dt>Run queue</dt><dd>runnable threads waiting for a CPU</dd>
      <dt>Scheduler latency</dt><dd>time spent waiting in the run queue</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-03-cycles-and-ipc.md %}">Cycles & IPC</a></h3>
    <dl>
      <dt>Clock rate</dt><dd>cycles per second; varies with turbo and power states</dd>
      <dt>Pipeline</dt><dd>several instructions in flight at once</dd>
      <dt>SMT</dt><dd>two hardware threads share one core</dd>
      <dt>IPC</dt><dd>high: computing; low: stalled, usually on memory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-04-busy-and-waiting.md %}">Busy & waiting</a></h3>
    <dl>
      <dt>Utilization</dt><dd>busy time; a busy CPU may still be mostly stalled</dd>
      <dt>User / kernel time</dt><dd>high kernel time points to syscalls or I/O</dd>
      <dt>Saturation</dt><dd>more runnable threads than CPUs</dd>
      <dt>Priority inversion</dt><dd>a low-priority holder blocks a high-priority waiter</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %}">Hardware</a></h3>
    <dl>
      <dt>L1 → L2 → L3 → DRAM</dt><dd>~1 ns up to ~100 ns: each level bigger and slower</dd>
      <dt>TLB</dt><dd>caches address translations; a miss walks page tables</dd>
      <dt>NUMA</dt><dd>memory on the other socket is slower</dd>
      <dt>PMCs</dt><dd>hardware counters for cycles, instructions, misses</dd>
      <dt>C-states</dt><dd>idle power states; deeper saves more, wakes slower</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-06-cpu-scheduler.md %}">Scheduler</a></h3>
    <dl>
      <dt>Classes</dt><dd>stop, deadline, rt, fair, ext, idle, in priority order</dd>
      <dt>EEVDF</dt><dd>the fair class since Linux 6.6, replacing CFS</dd>
      <dt>sched_ext</dt><dd>schedulers written in BPF, since 6.12</dd>
      <dt>Load balancing</dt><dd>moves threads between run queues, NUMA-aware</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-07-cpu-methods.md %}">Methods</a></h3>
    <dl>
      <dt>USE</dt><dd>utilization per CPU, run-queue saturation, errors</dd>
      <dt>Profiling</dt><dd>sample stacks at 99 Hz, read a flame graph</dd>
      <dt>Cycle analysis</dt><dd>PMCs: IPC, cache and TLB misses</dd>
      <dt>Priority & binding</dt><dd><code>nice</code>, <code>chrt</code>, <code>taskset</code>, cgroups</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-08-classic-tools.md %}">Classic tools</a></h3>
    <dl>
      <dt><code>uptime</code></dt><dd>load averages; <code>/proc/pressure/cpu</code> for PSI</dd>
      <dt><code>vmstat 1</code></dt><dd><code>r</code> above the CPU count means saturation</dd>
      <dt><code>mpstat -P ALL 1</code></dt><dd>per-CPU balance: one hot CPU?</dd>
      <dt><code>pidstat 1</code></dt><dd>CPU per process; <code>-w</code> for context switches</dd>
      <dt><code>time cmd</code></dt><dd>real vs user vs sys for one command</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}">perf</a></h3>
    <dl>
      <dt><code>perf record -F 99 -a -g</code></dt><dd>sample every CPU's stacks</dd>
      <dt><code>perf report</code></dt><dd>summarize <code>perf.data</code></dd>
      <dt><code>perf script report flamegraph</code></dt><dd>write a flame graph</dd>
      <dt><code>perf stat -a</code></dt><dd>count cycles, instructions, IPC</dd>
      <dt><code>turbostat</code></dt><dd>real clock rate and idle states</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}">BPF tools</a></h3>
    <dl>
      <dt><code>profile</code></dt><dd>on-CPU stacks, counted in the kernel</dd>
      <dt><code>runqlat</code></dt><dd>histogram of run-queue wait time</dd>
      <dt><code>cpudist</code></dt><dd>time on CPU per run; <code>-O</code> for off CPU</dd>
      <dt><code>softirqs</code> / <code>hardirqs</code></dt><dd>time spent in interrupts</dd>
      <dt><code>-bpfcc</code></dt><dd>the suffix on Debian and Ubuntu</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-11-cpu-visualizations.md %}">Flame graphs</a></h3>
    <dl>
      <dt>Width</dt><dd>share of samples: wide means expensive</dd>
      <dt>Top edge</dt><dd>the function actually on CPU</dd>
      <dt>Order</dt><dd>alphabetical, not time</dd>
      <dt>Heat maps</dt><dd>per-CPU busy over time; FlameScope picks a slice</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-12-cpu-experiments.md %}">Experiments</a></h3>
    <dl>
      <dt>Known load</dt><dd>check your tools show what you created</dd>
      <dt><code>stress-ng --cpu 4 --timeout 60s</code></dt><dd>four busy CPUs</dd>
      <dt><code>sysbench cpu --threads=N</code></dt><dd>a simple CPU benchmark</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/06-13-cpu-tuning.md %}">Tuning</a></h3>
    <dl>
      <dt><code>chrt -f 50 cmd</code></dt><dd>real-time FIFO priority; use with care</dd>
      <dt><code>taskset -c 0-3 cmd</code></dt><dd>bind to CPUs 0–3</dd>
      <dt><code>cpupower frequency-set -g performance</code></dt><dd>governor</dd>
      <dt><code>cpu.max</code> / <code>CPUQuota=</code></dt><dd>cgroup CPU limit; watch throttling</dd>
      <dt><code>mitigations=off</code></dt><dd>faster, but unsafe: only on trusted machines</dd>
    </dl>
  </section>
</div>

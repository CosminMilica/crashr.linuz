---
title: "Cheat sheet"
order: 12
level: introduction
summary: "Section 1 on one page: the terms, the activities, latency, observability tools and the 60-second checklist."
topics: ["cheat sheet"]
---

## Introduction on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-01-full-stack.md %}">The full stack</a></h3>
    <dl>
      <dt>systems performance</dt><dd>the whole system, everything on the request path</dd>
      <dt>data path</dt><dd>draw it first: client to disk</dd>
      <dt>full stack</dt><dd>application down to the hardware</dd>
      <dt>goals</dt><dd>lower latency, lower cost</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-02-who-does-it.md %}">Who does it</a></h3>
    <dl>
      <dt>most roles</dt><dd>performance of their own area</dd>
      <dt>performance engineer</dt><dd>whole system, across teams</dd>
      <dt>central role</dt><dd>shared tools, capacity planning</dd>
      <dt>specialists</dt><dd>kernel, client, language, runtime, tooling</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-03-life-cycle.md %}">Life cycle</a></h3>
    <dl>
      <dt>steps 1 to 5</dt><dd>objectives, prototypes, test, non-regression, benchmarks</dd>
      <dt>step 6</dt><dd>proof of concept in the target environment</dd>
      <dt>steps 7 to 11</dt><dd>tune, monitor, analyze, review incidents, build tools</dd>
      <dt>canary</dt><dd>new version on one instance, small share of traffic</dd>
      <dt>blue-green</dt><dd>shift traffic to a new pool, keep the old one</dd>
      <dt>capacity planning</dt><dd>size the design, predict when you run out</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-04-viewpoints.md %}">Viewpoints</a></h3>
    <dl>
      <dt>workload analysis</dt><dd>top-down: requests, latency, errors</dd>
      <dt>resource analysis</dt><dd>bottom-up: utilization, saturation, errors</dd>
      <dt>hard problem</dt><dd>try both</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-05-why-its-hard.md %}">Why it's hard</a></h3>
    <dl>
      <dt>subjective</dt><dd>set targets, like p99 &lt; 200 ms</dd>
      <dt>complex</dt><dd>interactions, cascading failures</dd>
      <dt>bottlenecks</dt><dd>fix one, the next appears</dd>
      <dt>multiple causes</dt><dd>normal events that line up</dd>
      <dt>multiple issues</dt><dd>quantify, fix the biggest first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-06-latency.md %}">Latency</a></h3>
    <dl>
      <dt>latency</dt><dd>time spent waiting</dd>
      <dt>max speedup</dt><dd>total / (total − removable wait)</dd>
      <dt>IOPS</dt><dd>not comparable across I/O sizes</dd>
      <dt>name it</dt><dd>connection, request, disk I/O, query latency</dd>
      <dt><code>biolatency</code></dt><dd>disk latency histogram, shows outliers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-07-looking-inside.md %}">Counters and profiles</a></h3>
    <dl>
      <dt>counter</dt><dd>running total in the code</dd>
      <dt>statistic</dt><dd>rate, average, percentile</dd>
      <dt>metric</dt><dd>statistic recorded over time</dd>
      <dt><code>vmstat 1</code></dt><dd>system-wide stats; skip the first line</dd>
      <dt><code>perf record -F 99 -a -g</code></dt><dd>sample all CPUs with stacks</dd>
      <dt>flame graph</dt><dd>width = CPU time, height = stack depth</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-07-looking-inside.md %}">Tracing</a></h3>
    <dl>
      <dt>tracepoints</dt><dd>static kernel probes, stable</dd>
      <dt>USDT</dt><dd>static probes in applications</dd>
      <dt>kprobes / uprobes</dt><dd>dynamic: any kernel / user function</dd>
      <dt>BPF</dt><dd>safe programs run in the kernel on events</dd>
      <dt><code>bpftrace -l</code></dt><dd>list probes</dd>
      <dt><code>execsnoop</code></dt><dd>every new process, even short-lived</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-08-benchmarks.md %}">Benchmarks</a></h3>
    <dl>
      <dt>micro</dt><dd>one component: CPU, disk, network</dd>
      <dt>macro</dt><dd>whole system, realistic load</dd>
      <dt><code>iperf3 -s</code></dt><dd>start a throughput server</dd>
      <dt><code>iperf3 -c h -t 10</code></dt><dd>10-second TCP test to <code>h</code></dd>
      <dt>throughput</dt><dd>achieved rate; bandwidth is the maximum</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-09-the-cloud.md %}">In the cloud</a></h3>
    <dl>
      <dt>instance</dt><dd>rented virtual machine</dd>
      <dt>win</dt><dd>fewer instances, lower bill at once</dd>
      <dt>noisy neighbor</dt><dd>another tenant's load on shared hardware</dd>
      <dt><code>st</code></dt><dd>steal time in <code>vmstat</code> and <code>top</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-10-first-60-seconds.md %}">First 60 seconds</a></h3>
    <dl>
      <dt><code>uptime</code></dt><dd>load trend</dd>
      <dt><code>dmesg -T | tail</code></dt><dd>kernel errors, OOM kills</dd>
      <dt><code>vmstat -SM 1</code></dt><dd>run queue, swap, CPU</dd>
      <dt><code>mpstat -P ALL 1</code></dt><dd>per CPU; <code>pidstat 1</code> per process</dd>
      <dt><code>iostat -sxz 1</code></dt><dd>disks; <code>free -m</code> memory</dd>
      <dt><code>sar -n DEV 1</code></dt><dd>network; <code>TCP,ETCP</code> for TCP</dd>
      <dt><code>top</code></dt><dd>overview</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/01-11-two-cases.md %}">Two cases</a></h3>
    <dl>
      <dt>problem statement</dt><dd>what, since when, what changed, why suspect X</dd>
      <dt>baseline</dt><dd>compare with a healthy twin</dd>
      <dt>short peaks</dt><dd>use 1-second intervals</dd>
      <dt>idle at the ceiling</dt><dd>the limit is elsewhere, maybe the client</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 14
level: methods
summary: "Section 2 on one page: terms, metrics, methods, models and statistics."
topics: ["cheat sheet"]
---

## Methods on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-01-key-terms.md %}">Key terms</a></h3>
    <dl>
      <dt>IOPS</dt><dd>operations per second</dd>
      <dt>Throughput</dt><dd>work per second: bytes, requests, transactions</dd>
      <dt>Response time</dt><dd>waiting plus service time, end to end</dd>
      <dt>Latency</dt><dd>time spent waiting; say which part you mean</dd>
      <dt>Utilization</dt><dd>how busy a resource was over an interval</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-02-models.md %}">Models</a></h3>
    <dl>
      <dt>System under test</dt><dd>workload in, results out, perturbations from outside</dd>
      <dt>Queueing system</dt><dd>requests wait in a queue, then get served</dd>
      <dt>Perturbations</dt><dd>other tenants, cron jobs, GC: noise you didn't send</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-03-time-and-trade-offs.md %}">Time & trade-offs</a></h3>
    <dl>
      <dt>Time scales</dt><dd>ns for CPU and cache, µs for NVMe, ms for HDDs and WANs</dd>
      <dt>Trade-offs</dt><dd>fast, cheap, good: pick two</dd>
      <dt>Tune near the app</dt><dd>the biggest wins are usually at the top of the stack</dd>
      <dt>Knee point</dt><dd>where more load stops adding throughput</dd>
      <dt>Advice expires</dt><dd>re-check tunables after every upgrade</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-04-reading-metrics.md %}">Reading metrics</a></h3>
    <dl>
      <dt>Utilization</dt><dd>100% busy can still accept work on parallel devices</dd>
      <dt>Saturation</dt><dd>work that has to wait: queue length, wait time</dd>
      <dt>Profiling</dt><dd>sample where time goes, e.g. CPU stacks</dd>
      <dt>Hit ratio</dt><dd>a small change near 100% matters a lot</dd>
      <dt>Unknown unknowns</dt><dd>what you don't know to look for yet</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-05-two-directions.md %}">Two directions</a></h3>
    <dl>
      <dt>Resource analysis</dt><dd>bottom-up: utilization of CPUs, disks, NICs</dd>
      <dt>Workload analysis</dt><dd>top-down: requests, latency, completion</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-06-where-to-start.md %}">Where to start</a></h3>
    <dl>
      <dt>Anti-methods</dt><dd>streetlight, random change, blame someone else</dd>
      <dt>Problem statement</dt><dd>what changed, who's affected, since when</dd>
      <dt>Scientific method</dt><dd>question, hypothesis, prediction, test, analysis</dd>
      <dt>Tools method</dt><dd>run every tool you know: easy, but blind spots</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}">USE & RED</a></h3>
    <dl>
      <dt>USE</dt><dd>for every resource: utilization, saturation, errors</dd>
      <dt>Order</dt><dd>errors first, then saturation, then utilization</dd>
      <dt><code>/proc/pressure/*</code></dt><dd>PSI: share of time tasks stalled on CPU, memory, I/O</dd>
      <dt>RED</dt><dd>for every service: request rate, errors, duration</dd>
      <dt>cgroup limits</dt><dd>a container can saturate below the host's capacity</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-08-digging-deeper.md %}">Digging deeper</a></h3>
    <dl>
      <dt>Workload characterization</dt><dd>who, why, what, how over time</dd>
      <dt>Drill-down</dt><dd>start broad, narrow to the component, then the cause</dd>
      <dt>Latency analysis</dt><dd>split the time, follow the bigger part down</dd>
      <dt>Baseline</dt><dd>know normal before you need it</dd>
      <dt>Mantra 1</dt><dd>don't do it; then: don't do it again, do it less…</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-09-modeling-scale.md %}">Modeling scale</a></h3>
    <dl>
      <dt>Amdahl</dt><dd><code>C(N) = N / (1 + α(N − 1))</code>: the serial part caps you</dd>
      <dt>USL</dt><dd>adds <code>βN(N − 1)</code>: coherence makes throughput fall</dd>
      <dt>Queueing</dt><dd>response time climbs steeply as utilization nears 100%</dd>
      <dt>M/D/1</dt><dd>response time doubles at about 67% busy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-10-planning-for-load.md %}">Planning for load</a></h3>
    <dl>
      <dt>Resource limits</dt><dd>find the first resource that will run out</dd>
      <dt>Factor analysis</dt><dd>change one setting at a time, measure</dd>
      <dt>Scale up / out</dt><dd>bigger machine, or more machines and sharding</dd>
      <dt>Autoscaling</dt><dd>add instances on a metric, with headroom</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}">Statistics</a></h3>
    <dl>
      <dt>Mean</dt><dd>hides the tail and multiple modes</dd>
      <dt>Median, p99, max</dt><dd>the typical case, the slow tail, the worst</dd>
      <dt>Histogram</dt><dd>shows the shape: one mode, two, outliers</dd>
      <dt>Quantify the gain</dt><dd>estimate the win before you start</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-12-time-series.md %}">Monitoring</a></h3>
    <dl>
      <dt>History</dt><dd>daily and weekly cycles, slow growth, spikes</dd>
      <dt>Agents</dt><dd>node_exporter, Telegraf, OpenTelemetry Collector</dd>
      <dt><code>sar</code></dt><dd>built-in history from sysstat</dd>
      <dt>No history?</dt><dd>counters in <code>/proc</code> run since boot</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/02-13-seeing-the-data.md %}">Charts</a></h3>
    <dl>
      <dt>Line chart</dt><dd>trends over time; plot p99 next to the mean</dd>
      <dt>Scatter plot</dt><dd>every event, outliers stand out</dd>
      <dt>Heat map</dt><dd>latency distribution over time, at any volume</dd>
      <dt>Waterfall</dt><dd>where a single request's time went</dd>
    </dl>
  </section>
</div>

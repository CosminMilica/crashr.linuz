---
title: "Cheat sheet"
order: 7
level: benchmarking
summary: "Section 12 on one page: benchmark types, failures, active benchmarking, load ramps, sanity checks and questions."
topics: ["cheat sheet"]
---

## Benchmarking on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-01-why-benchmark.md %}">Why benchmark</a></h3>
    <dl>
      <dt>reasons</dt><dd>design, proof of concept, tuning, regressions, capacity, troubleshooting</dd>
      <dt>good benchmark</dt><dd>repeatable, observable, portable, presentable, realistic, runnable</dd>
      <dt>perf/price</dt><dd>score per unit of cost; bigger is better</dd>
      <dt>analysis</dt><dd>what was tested, what limited it, what perturbed it, what it means</dd>
      <dt>when</dt><dd>while the benchmark runs, not afterwards</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-02-how-benchmarks-fail.md %}">How benchmarks fail</a></h3>
    <dl>
      <dt>casual</dt><dd>benchmark A, measure B, conclude C</dd>
      <dt>errors</dt><dd>timeouts reported as latency</dd>
      <dt>variance</dt><dd>steady averages hide bursts</dd>
      <dt>perturbations</dt><dd>run minutes, repeat, check the spread</dd>
      <dt>many factors</dt><dd>change one thing per comparison</dd>
      <dt>paradox</dt><dd>must win 3 at 50/50: 12.5%</dd>
      <dt>vendor results</dt><dd>an upper bound, read the fine print</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-03-benchmark-types.md %}">Benchmark types</a></h3>
    <dl>
      <dt>micro</dt><dd>one operation: clear, narrow, repeatable</dd>
      <dt>simulation</dt><dd>imitates clients; stateless or Markov</dd>
      <dt>replay</dt><dd>real trace, but it can't react; level matters</dd>
      <dt>industry</dt><dd>TPC (databases), SPEC (CPU, storage, virt, cloud)</dd>
      <dt>working set</dt><dd>&lt; RAM tests cache, &gt; RAM tests disks</dd>
      <dt>rainy day</dt><dd>also test contention and bursts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-03-benchmark-types.md %}">Tools</a></h3>
    <dl>
      <dt><code>fio --direct=1</code></dt><dd>disks, bypassing the page cache</dd>
      <dt><code>sysbench cpu</code></dt><dd>CPU; <code>sysbench memory</code> for bandwidth</dd>
      <dt><code>iperf3 -c host</code></dt><dd>network throughput; <code>-P</code> streams</dd>
      <dt><code>netperf -t TCP_RR</code></dt><dd>network round-trip latency</dd>
      <dt><code>hyperfine</code></dt><dd>commands, with mean ± σ</dd>
      <dt><code>wrk2 -R</code> / <code>k6</code></dt><dd>HTTP at a fixed request rate</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-04-active-benchmarking.md %}">Active benchmarking</a></h3>
    <dl>
      <dt>passive</dt><dd>run, walk away, slides: avoid</dd>
      <dt>active</dt><dd>observe during a steady-state run</dd>
      <dt><code>iostat -dxz 1</code></dt><dd>did the disks do any I/O?</dd>
      <dt><code>block_rq_issue</code></dt><dd>bpftrace: block I/O by process</dd>
      <dt><code>cachestat 1</code></dt><dd>page cache hits and misses</dd>
      <dt><code>perf record -F 99 -a -g</code></dt><dd>profile target and client, flame graph</dd>
      <dt>USE</dt><dd>some resource at its limit, or you aren't pushing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-05-load-and-checks.md %}">Load and checks</a></h3>
    <dl>
      <dt>custom</dt><dd>short; use the result so the compiler keeps the work</dd>
      <dt>ramp</dt><dd>add load in steps, plot throughput and latency</dd>
      <dt>report</dt><dd>throughput at acceptable latency</dd>
      <dt>coordinated omission</dt><dd>closed-loop tools under-report latency</dd>
      <dt>sanity</dt><dd>IOPS × size vs link speed</dd>
      <dt><code>/proc</code> snapshot</dt><dd><code>cat</code> before and after, never <code>tar</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-05-load-and-checks.md %}">Checklist</a></h3>
    <dl>
      <dt>Why not double?</dt><dd>find the limiter</dd>
      <dt>Broke limits?</dt><dd>sanity check</dd>
      <dt>Did it error?</dt><dd>success/error ratio</dd>
      <dt>Reproduces?</dt><dd>spread between runs</dd>
      <dt>Does it matter?</dt><dd>does your workload do this?</dd>
      <dt>Did it happen?</dt><dd>did load reach the target?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/12-06-questions-to-ask.md %}">Questions to ask</a></h3>
    <dl>
      <dt>general</dt><dd>workload, system, cost, duration, distribution, limiter</dd>
      <dt>CPU</dt><dd>model, SMT, turbo, governor, BIOS, mitigations</dd>
      <dt>memory</dt><dd>size, type, DIMMs per channel</dd>
      <dt>storage</dt><dd>devices, RAID, caches, file system, working set</dd>
      <dt>network</dt><dd>interfaces, topology, protocols, tunables</dd>
      <dt>cloud</dt><dd>instance type, credits, quotas, how many instances</dd>
    </dl>
  </section>
</div>

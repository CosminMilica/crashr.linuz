---
title: "Load and checks"
order: 5
level: benchmarking
summary: "Write small load generators, ramp load to find the limit, sanity-check results against hardware limits, and treat results statistically."
topics: ["ramping load", "sanity check", "hyperfine", "checklist"]
takeaways:
  - "Ramp load in small steps and plot throughput and latency; report the top load with acceptable latency."
  - "Closed-loop tools like `wrk` under-report latency (coordinated omission); use a fixed rate such as `wrk2 -R`."
  - "Sanity-check results against physical limits, e.g. 1 GbE carries about 118 MB/s of TCP payload."
  - "Use `hyperfine` for mean and spread; a difference smaller than the spread is not a difference."
  - "Ask: why not double, did it break limits, did it error, does it reproduce, does it matter, did it happen."
---

## Your own benchmark

A small custom benchmark can be clearer than any suite. Keep it short enough to read in a minute.

| Choice | Why |
|---|---|
| C, Rust or Go for micro-benchmarks | close to what the CPU really executes |
| the client's language for simulations | so the load looks like real clients, GC and JIT included |
| a load generator only | let `iostat`, `perf` or the server's own metrics do the measuring |

> **Note:** compilers delete work whose result is never used, so a tight benchmark loop can compile to nothing. Use the result (print a checksum), check with other tools that the work really happens, and when in doubt read the disassembly (`objdump -d`).

Writing your own also teaches you the target: you may find API options that would speed up production too.

## Ramp the load

To find the most a system can deliver, add load in small steps (one more client, thread or request rate) and measure throughput **and** latency at each step. Plot both against load: that is the system's **scalability profile**. You can read it by eye or fit a scalability model to it.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 378" role="img" aria-label="Two charts sharing the load axis. Top: throughput rises in a straight line, bends near saturation and flattens at the maximum. Bottom: latency stays almost flat, then climbs steeply as load nears the maximum. A dashed latency limit crosses the bottom chart; a dashed vertical line marks the highest load still under that limit, which is the result to report.">
    <defs><marker id="ramp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="60" y="12" width="610" height="152" rx="10" />
    <rect class="band" x="60" y="178" width="610" height="162" rx="10" />
    <path class="edge" d="M80 150L87.1 147.8L94.2 145.6L101.4 143.4L108.5 141.2L115.6 139L122.8 136.8L129.9 134.6L137 132.4L144.1 130.2L151.2 128L158.4 125.8L165.5 123.6L172.6 121.4L179.8 119.2L186.9 117L194 114.8L201.1 112.6L208.2 110.4L215.4 108.2L222.5 106L229.6 103.8L236.8 101.6L243.9 99.4L251 97.2L258.1 95L265.2 92.8L272.4 90.6L279.5 88.4L286.6 86.2L293.8 84L300.9 81.9L308 79.7L315.1 77.5L322.2 75.4L329.4 73.2L336.5 71.1L343.6 69L350.8 66.9L357.9 64.9L365 62.9L372.1 61L379.2 59.1L386.4 57.3L393.5 55.5L400.6 53.9L407.7 52.4L414.9 51L422 49.6L429.1 48.4L436.2 47.4L443.4 46.4L450.5 45.5L457.6 44.8L464.8 44.1L471.9 43.5L479 43L486.1 42.6L493.2 42.2L500.4 41.9L507.5 41.6L514.6 41.4L521.8 41.2L528.9 41L536 40.9L543.1 40.8L550.2 40.7L557.4 40.6L564.5 40.5L571.6 40.4L578.8 40.4L585.9 40.3L593 40.3L600.1 40.2L607.2 40.2L614.4 40.2L621.5 40.2L628.6 40.1L635.8 40.1L642.9 40.1L650 40.1" />
    <path class="edge" d="M80 321L83.6 320.9L87.1 320.8L90.7 320.7L94.2 320.6L97.8 320.5L101.4 320.4L104.9 320.3L108.5 320.2L112.1 320.1L115.6 320L119.2 319.9L122.8 319.8L126.3 319.7L129.9 319.5L133.4 319.4L137 319.3L140.6 319.2L144.1 319L147.7 318.9L151.2 318.8L154.8 318.6L158.4 318.5L161.9 318.3L165.5 318.2L169.1 318L172.6 317.8L176.2 317.7L179.8 317.5L183.3 317.3L186.9 317.1L190.4 317L194 316.8L197.6 316.6L201.1 316.4L204.7 316.2L208.2 315.9L211.8 315.7L215.4 315.5L218.9 315.2L222.5 315L226.1 314.7L229.6 314.5L233.2 314.2L236.8 313.9L240.3 313.6L243.9 313.3L247.4 313L251 312.7L254.6 312.4L258.1 312L261.7 311.6L265.2 311.2L268.8 310.9L272.4 310.4L275.9 310L279.5 309.5L283.1 309.1L286.6 308.6L290.2 308L293.8 307.5L297.3 306.9L300.9 306.3L304.4 305.7L308 305L311.6 304.3L315.1 303.5L318.7 302.7L322.2 301.9L325.8 301L329.4 300L332.9 299L336.5 297.9L340.1 296.7L343.6 295.4L347.2 294L350.8 292.5L354.3 290.9L357.9 289.1L361.4 287.1L365 285L368.6 282.6L372.1 280L375.7 277.1L379.2 273.8L382.8 270L386.4 265.7L389.9 260.8L393.5 255L397.1 248.2L400.6 240L404.2 230L407.7 217.5L411.3 201.4" marker-end="url(#ramp-head)" />
    <path class="edge" d="M80 285H650" stroke-dasharray="3 6" />
    <path class="edge" d="M365 18V334" stroke-dasharray="8 6" />
    <g class="node node--call"><rect x="360" y="57.9" width="10" height="10" rx="5" /></g>
    <g class="node node--call"><rect x="360" y="280" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="600" y="30">max throughput</text>
    <text class="edge-label" x="440" y="90">report this load</text>
    <text class="edge-label" x="590" y="278">latency limit</text>
    <text class="edge-label" x="470" y="220">queueing</text>
    <text class="edge-label" x="365" y="368">load: clients, threads or request rate →</text>
    <text class="edge-label" x="36" y="88" transform="rotate(-90 36 88)">throughput →</text>
    <text class="edge-label" x="36" y="259" transform="rotate(-90 36 259)">latency →</text>
  </svg>
  <figcaption>Past the knee, extra load buys a little throughput and a lot of waiting</figcaption>
</figure>

Near the limit, requests start to queue and latency shoots up. Pushing further can squeeze out a slightly higher throughput number at a latency no user would accept. Report the highest load whose latency is still acceptable: 950,000 requests/s at 4 ms beats 1,000,000 at 60 ms. Record latency as a distribution, not an average.

> **Note:** tools that wait for each reply before sending the next request (closed loop, like `wrk`) slow down when the server stalls, so they miss the requests that would have queued and report latency that is too low. This is **coordinated omission**. For latency, use a fixed request rate: `wrk2 -R`, `vegeta attack -rate`, or k6's constant-arrival-rate executor.

When throughput stops growing, use the USE method on the target to confirm which resource ran out. That turns a ceiling into an explanation.

## Sanity check

Check whether the result would need some component to go faster than it physically can. Simple arithmetic catches many bogus results:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>500k IOPS</code><small>claimed</small></span>
    <span class="part part--plain"><code> × </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>4 KiB</code><small>I/O size</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>16.4 Gbit/s</code><small>needed</small></span>
    <span class="part part--plain"><code> &gt; </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>10 Gbit/s</code><small>the server's link</small></span>
  </div>
  <figcaption>A storage server on one 10 GbE port cannot serve that, so the clients' cache did</figcaption>
</figure>

Before adding protocol headers, the claim already needs more than the link can carry. Most likely the benchmark measured client-side caching, not the server.

| Limit | Roughly, per direction |
|---|---|
| 1 GbE | 118 MB/s of TCP payload |
| 10 GbE | 1.18 GB/s |
| 25 GbE | 2.9 GB/s |
| 100 GbE | 11.5 GB/s |
| PCIe 4.0 x4 NVMe drive | about 7 GB/s sequential |

If you can access the system, treat "is this result valid?" as a hypothesis and design an observation or experiment to test it.

## Statistical analysis

When time on a big system is short and many teams share it (sales, engineering, QA, support), run fast and analyze later:

1. **Select** the benchmark, its configuration, and the system metrics to capture.
2. **Execute**: collect many runs plus all the metrics you can afford.
3. **Interpret**: analyze the results statistically and write the report.

Collect enough to analyze afterwards without the system: run `sar -o bench.sar 1` alongside, and snapshot the kernel counters before and after each run:

```
$ for f in /proc/{stat,vmstat,meminfo,diskstats,interrupts} /proc/net/{dev,snmp}; do
>   echo "== $f"; cat $f
> done > before.txt
```

> **Note:** don't archive `/proc` with `tar`: its files report a size of zero, so `tar` stores them empty. Read them with `cat`.

To compare two versions, you need the spread, not just two means. `hyperfine` runs a command many times and reports the mean, standard deviation and range:

```
$ hyperfine --warmup 3 'gzip -kf access.log' 'zstd -kf access.log'
Benchmark 1: gzip -kf access.log
  Time (mean ± σ):      2.418 s ±  0.027 s    [User: 2.356 s, System: 0.059 s]
  Range (min … max):    2.381 s …  2.466 s    10 runs

Benchmark 2: zstd -kf access.log
  Time (mean ± σ):     318.4 ms ±   5.9 ms    [User: 284.1 ms, System: 63.0 ms]
  Range (min … max):   309.7 ms … 328.2 ms    10 runs

Summary
  zstd -kf access.log ran
    7.59 ± 0.17 times faster than gzip -kf access.log
```

If two results differ by less than their spread, you have not shown a difference. Scalability models and queueing theory can take the analysis further.

## The checklist

Six questions to ask of any benchmark result:

| Question | What it checks |
|---|---|
| **Why not double?** | what the limiter is; often not the target you meant to test |
| **Did it break limits?** | the sanity check above |
| **Did it error?** | errors are faster or slower than real work and skew the result |
| **Does it reproduce?** | how much results vary between runs |
| **Does it matter?** | whether your workload does this at all, e.g. a syscall your app never makes |
| **Did it even happen?** | whether the load reached the target; timeouts against a firewall are not latency |

> **Key idea:** ramp load until something saturates, report the throughput at acceptable latency, and check every result against physical limits and its own spread.

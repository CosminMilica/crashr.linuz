---
title: "Time and trade-offs"
order: 3
level: methods
summary: "Latency as the common unit, the time scales of a computer, where to tune, when to stop, and how systems stop scaling."
topics: ["latency", "time scales", "knee point", "scalability"]
takeaways:
  - "Express problems in time: you can rank them, predict speedups and compare unlike things."
  - "Remember the jumps: cache to DRAM about 10x, DRAM to SSD about 1000x, SSD to spinning disk about 100x."
  - "Every tunable is a trade-off, such as CPU vs memory or small vs large record size."
  - "Stop digging when you have explained the bulk of the problem or the win is worth less than your time."
  - "Past the knee point throughput drops, and tuning advice expires when hardware, software or load changes."
---

## Latency is a time

Latency can be measured at many points, so always say which one. Loading a web page, for example:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 96" role="img" aria-label="Page load time covers a DNS lookup, then a TCP handshake, then sending the request and transferring the data. DNS latency and TCP connect latency are parts of the whole.">
    <path class="edge" d="M2 36V26H718V36" />
    <text class="edge-label" x="360" y="16">page load time</text>
    <g class="node node--muted"><rect x="2" y="44" width="170" height="44" rx="8" /><text x="87" y="66">DNS lookup</text></g>
    <g class="node node--call"><rect x="176" y="44" width="190" height="44" rx="8" /><text x="271" y="66">TCP handshake</text></g>
    <g class="node node--proc"><rect x="370" y="44" width="348" height="44" rx="8" /><text x="544" y="66">request + data transfer</text></g>
  </svg>
  <figcaption>DNS latency, TCP connect latency and page load time are all "latency"</figcaption>
</figure>

Time is the best unit for performance because you can add it up and compare it:

- **Rank issues:** a 300 ms problem matters more than a 20 ms one, whatever caused them.
- **Predict speedups:** remove 300 ms from a 400 ms request and it gets 4x faster.
- **Compare unlike things:** "100 network I/O or 50 disk I/O?" has no answer; "100 ms of network I/O or 50 ms of disk I/O?" does.

| Unit | Symbol | Seconds |
|---|---|---|
| millisecond | ms | 10<sup>-3</sup> |
| microsecond | µs | 10<sup>-6</sup> |
| nanosecond | ns | 10<sup>-9</sup> |

## Time scales

Components work at wildly different speeds. To feel the gap, stretch time so that one CPU cycle lasts one second:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 424" role="img" aria-label="Typical latencies on a log scale. A CPU cycle is 0.3 nanoseconds, or 1 second if a cycle lasted a second. L1, L2 and L3 cache hits take 1, 4 and 12 nanoseconds. A DRAM access is 100 nanoseconds, or 6 minutes scaled. An NVMe SSD read is 20 to 100 microseconds, 18 to 90 hours scaled. A ping inside a data center is 0.1 to 0.5 milliseconds, 4 to 19 days. A rotational disk I/O is 2 to 10 milliseconds, 2 to 12 months. Internet round trips take 20 to 80 milliseconds on the same continent and 150 to 250 milliseconds across oceans, years when scaled. A TCP retransmit timeout is 0.2 to 1 second, decades to a century. A VM boot takes 10 to 40 seconds and a server reboot 2 to 5 minutes: millennia when scaled.">
    <text class="edge-label" x="117" y="14">event</text>
    <text class="edge-label" x="377" y="14">log scale</text>
    <text class="edge-label" x="580" y="14">real</text>
    <text class="edge-label" x="690" y="14">if 1 cycle = 1 s</text>
    <g class="node node--proc"><rect x="2" y="30" width="230" height="24" rx="6" /><text x="117" y="42">1 CPU cycle</text></g>
    <g class="node node--proc"><rect x="242" y="33" width="10" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="47">0.3 ns</text><text class="edge-label" x="690" y="47">1 s</text>
    <g class="node node--proc"><rect x="2" y="60" width="230" height="24" rx="6" /><text x="117" y="72">L1 cache hit</text></g>
    <g class="node node--proc"><rect x="242" y="63" width="22" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="77">1 ns</text><text class="edge-label" x="690" y="77">3 s</text>
    <g class="node node--proc"><rect x="2" y="90" width="230" height="24" rx="6" /><text x="117" y="102">L2 cache hit</text></g>
    <g class="node node--proc"><rect x="242" y="93" width="35" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="107">4 ns</text><text class="edge-label" x="690" y="107">13 s</text>
    <g class="node node--proc"><rect x="2" y="120" width="230" height="24" rx="6" /><text x="117" y="132">L3 cache hit</text></g>
    <g class="node node--proc"><rect x="242" y="123" width="46" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="137">12 ns</text><text class="edge-label" x="690" y="137">40 s</text>
    <g class="node node--proc"><rect x="2" y="150" width="230" height="24" rx="6" /><text x="117" y="162">DRAM access</text></g>
    <g class="node node--proc"><rect x="242" y="153" width="66" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="167">100 ns</text><text class="edge-label" x="690" y="167">6 min</text>
    <g class="node node--call"><rect x="2" y="180" width="230" height="24" rx="6" /><text x="117" y="192">NVMe SSD read</text></g>
    <g class="node node--call"><rect x="242" y="183" width="125" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="197">20–100 µs</text><text class="edge-label" x="690" y="197">18–90 hours</text>
    <g class="node node--call"><rect x="2" y="210" width="230" height="24" rx="6" /><text x="117" y="222">Ping in a data center</text></g>
    <g class="node node--call"><rect x="242" y="213" width="141" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="227">0.1–0.5 ms</text><text class="edge-label" x="690" y="227">4–19 days</text>
    <g class="node node--call"><rect x="2" y="240" width="230" height="24" rx="6" /><text x="117" y="252">Rotational disk I/O</text></g>
    <g class="node node--call"><rect x="242" y="243" width="169" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="257">2–10 ms</text><text class="edge-label" x="690" y="257">2–12 months</text>
    <g class="node node--call"><rect x="2" y="270" width="230" height="24" rx="6" /><text x="117" y="282">Internet, same continent</text></g>
    <g class="node node--call"><rect x="242" y="273" width="191" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="287">20–80 ms</text><text class="edge-label" x="690" y="287">2–8 years</text>
    <g class="node node--call"><rect x="2" y="300" width="230" height="24" rx="6" /><text x="117" y="312">Internet, across oceans</text></g>
    <g class="node node--call"><rect x="242" y="303" width="205" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="317">150–250 ms</text><text class="edge-label" x="690" y="317">16–26 years</text>
    <g class="node node--muted"><rect x="2" y="330" width="230" height="24" rx="6" /><text x="117" y="342">TCP retransmit timeout</text></g>
    <g class="node node--muted"><rect x="242" y="333" width="213" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="347">0.2–1 s</text><text class="edge-label" x="690" y="347">21–105 years</text>
    <g class="node node--muted"><rect x="2" y="360" width="230" height="24" rx="6" /><text x="117" y="372">VM boot</text></g>
    <g class="node node--muted"><rect x="242" y="363" width="249" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="377">10–40 s</text><text class="edge-label" x="690" y="377">1–4 millennia</text>
    <g class="node node--muted"><rect x="2" y="390" width="230" height="24" rx="6" /><text x="117" y="402">Server reboot</text></g>
    <g class="node node--muted"><rect x="242" y="393" width="270" height="18" rx="3" /></g>
    <text class="edge-label" x="580" y="407">2–5 min</text><text class="edge-label" x="690" y="407">13–32 millennia</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>CPU and memory <span class="flow-key flow-key--call"></span>storage and network; grey: timeouts and boots</figcaption>
</figure>

Each step of the bar is a factor of 10. Typical values; your hardware will differ, but rarely by an order of magnitude. Remember the jumps: cache to DRAM (~10x), DRAM to SSD (~1000x), SSD to spinning disk (~100x).

## Trade-offs

You rarely get everything. The classic rule is "good, fast, cheap: pick two". IT projects usually pick *on time* and *cheap*, and fix performance later, which gets hard if an early choice (storage design, language, a component with no observability) blocks it.

| Trade-off | One side | Other side |
|---|---|---|
| CPU vs memory | cache results in memory to save CPU | spend CPU to compress data and save memory |
| file system record size | small: better for random I/O and cache use | large: better for streaming and backups |
| network buffer size | small: less memory per connection, more connections | large: more throughput per connection |

Look for the trade-off every time you change a tunable.

## Where to tune

Tuning works best closest to where the work is done: the application.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Application</span><span class="stack-mode">wins like 20x</span></div>
    <ul><li>logic</li><li>request queue sizes</li><li>which queries it sends</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Database</span></div>
    <ul><li>table layout</li><li>indexes</li><li>buffering</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">System calls and file system</span></div>
    <ul><li>mmap or read/write</li><li>sync or async I/O</li><li>record size</li><li>cache size</li><li>journaling</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Storage</span><span class="stack-mode">wins like 20%</span></div>
    <ul><li>RAID level</li><li>number and type of disks</li><li>device tunables</li></ul>
  </div>
  <figcaption>A query the application never sends costs nothing below it</figcaption>
</figure>

Tuning at the bottom only helps by percentages, because the layers above already paid their cost. But **observing** from the operating system is often the fastest way to understand the application: where its time goes on CPU, in the file system, on disk. OS analysis finds application problems too.

## How deep to go

How much analysis is "right" depends on the return on investment (ROI). A company spending millions on compute can pay a performance team to study kernel internals and CPU counters; a small startup may only check its monitoring alerts. ROI is not only cost: faster pages can mean customers who stay.

Real problems have an unknown number of causes, so decide when to stop. Stop when:

1. **You've explained the bulk of the problem.** If CPU use tripled and your finding accounts for only 12% of it, keep looking.
2. **The likely win is worth less than your time.** Hours of engineering for a few dollars a month is a loss, unless it may be an early sign of something bigger.
3. **There is a bigger win elsewhere.** Work on that first.

## Advice expires

Recommendations, especially tunable values, are true for one system at one point in time. New hardware, new software or more users change them: speed up a 10 Gbit/s network to 100 Gbit/s and the bottleneck may move to disk or CPU.

- Tunables copied from the Internet may not fit your workload, may be outdated, or may have been a workaround for a bug fixed long ago.
- Reading such lists is still useful, to learn which tunables **exist**. Then check whether each fits your system.
- Keep tunable changes in version control (or your configuration management) with the reason, so you can tell later when and why they changed.

## Load or architecture?

A system can be slow because of **how** the work is done (architecture: software, configuration, hardware) or because there is simply **too much** work (load).

| What you see | Problem of | Direction |
|---|---|---|
| one thread busy on one CPU, other CPUs idle, requests queue | architecture: single-threaded | change the software |
| many threads, but only one moves at a time: all wait for one lock | architecture: lock contention | change the software |
| all CPUs busy, work done well, requests still queue | load | add capacity (more instances) or reduce load |

## Scalability

**Scalability** is how performance behaves as load grows:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 222" role="img" aria-label="Left: throughput against load. Throughput first rises linearly, then bends at the knee point where contention begins, reaches a peak and falls as overhead grows. Right: response time against load. The fast curve stays flat then shoots up; the slow curve rises gradually.">
    <path class="edge" d="M50 22V190H350" />
    <path class="edge" d="M50 190L330 30" style="stroke-dasharray: 5 5" />
    <path class="edge" d="M50 190L170 121C200 104 225 95 250 96C280 97 310 115 340 140" />
    <path class="edge" d="M170 121V190" style="stroke-dasharray: 3 4" />
    <text class="edge-label" x="50" y="14">throughput</text>
    <text class="edge-label" x="235" y="55">linear</text>
    <text class="edge-label" x="300" y="152">contention</text>
    <text class="edge-label" x="170" y="208">knee</text>
    <text class="edge-label" x="330" y="208">load</text>
    <path class="edge" d="M430 22V190H740" />
    <path class="edge" d="M430 170C540 168 590 140 630 30" />
    <path class="edge" d="M430 170C560 168 650 150 730 90" />
    <text class="edge-label" x="482" y="14">response time</text>
    <text class="edge-label" x="656" y="34">fast</text>
    <text class="edge-label" x="730" y="78">slow</text>
    <text class="edge-label" x="720" y="208">load</text>
  </svg>
  <figcaption>Throughput bends at the knee; response time degrades fast or slowly</figcaption>
</figure>

- At first, throughput grows in step with load (**linear scalability**).
- At the **knee point**, contention for some resource starts. This happens at, or near, 100% utilization of that resource, when queueing becomes frequent.
- Past the peak, throughput **drops**: the overhead of contention eats real work. Example: add threads to a CPU-bound program, and beyond 100% CPU the extra context switches leave less CPU for the program itself.

Response time degrades in two typical shapes:

| Shape | Example |
|---|---|
| fast: flat, then a cliff | memory pressure, when the system starts paging to disk; disk I/O queueing, where a 1 ms disk read can grow toward 10 ms |
| slow: gradual rise | CPU load, as scheduler wait time grows |

A service that returns an error (such as HTTP 503) instead of queueing keeps the response time of accepted requests steady, at the cost of failed ones.

> **Key idea:** express problems in time, so you can rank them and predict gains. Know the time scales, tune at the top of the stack, decide when to stop, and ask whether the problem is the load or the design.

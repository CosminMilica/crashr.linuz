---
title: "Modeling scale"
order: 9
level: methods
summary: "Predict how throughput grows with load: scalability profiles, Amdahl's law, the USL and queueing theory."
topics: ["scalability", "Amdahl", "USL", "queueing"]
takeaways:
  - "Combine at least two of measurement, simulation and analytical modeling to understand a system."
  - "The curve shape tells the story: linear, contention, coherence, knee point or ceiling."
  - "Amdahl: capacity never exceeds `1/α`, so with `α = 0.05` you cannot beat 20x."
  - "USL adds coherence `β`: with any `β > 0` adding resources eventually makes throughput worse."
  - "A disk is already at double its response time at two thirds busy and triple at 80%."
---

## Three ways to evaluate

| Activity | What you do | Also called |
|---|---|---|
| **Measurement** | observe a production system under its real load | observability |
| **Simulation** | drive a test system with a synthetic workload | experiments, load tests |
| **Analytical modeling** | describe the system with math and predict | modeling |

You understand a system best when you combine at least two of them. For a running system, start by measuring: characterize the load and the performance you get. Use simulation when there is no production load yet, or to push beyond it. Feed both into a model to predict what happens next.

The usual question is **scalability**: how does performance change as load or resources (CPUs, threads, instances) grow? Often it grows in a straight line up to a **knee point**, where a resource starts to limit it and the curve bends. Finding the knee in a test is much cheaper than finding it in production.

## Enterprise or cloud

Modeling grew up when you could not afford a second large system just to test it. In the cloud you can rent an environment of any size for the length of a load test. So you can often skip the math: characterize the workload, replay it at several scales and measure. The knee points you find are then real data, and you may hit limits that no model included.

## Spotting the profile

Run the test at several sizes and plot throughput against the scaling parameter. The shape of the curve tells you a lot before any formula:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="Five small charts of throughput against load. Linear rises in a straight line. Contention rises but flattens. Coherence rises, peaks, then falls. Knee point rises steeply, then bends to a lower slope. Ceiling rises, then goes flat.">
    <rect class="band" x="10" y="8" width="140" height="132" rx="8" />
    <path class="edge" d="M24 128L26.8 125.7L29.6 123.3L32.4 121L35.2 118.6L38 116.3L40.8 114L43.6 111.6L46.4 109.3L49.2 106.9L52 104.6L54.8 102.3L57.6 99.9L60.4 97.6L63.2 95.2L66 92.9L68.8 90.6L71.6 88.2L74.4 85.9L77.2 83.5L80 81.2L82.8 78.9L85.6 76.5L88.4 74.2L91.2 71.8L94 69.5L96.8 67.2L99.6 64.8L102.4 62.5L105.2 60.1L108 57.8L110.8 55.5L113.6 53.1L116.4 50.8L119.2 48.4L122 46.1L124.8 43.8L127.6 41.4L130.4 39.1L133.2 36.7L136 34.4" />
    <text class="edge-label" x="80" y="166">linear</text>
    <rect class="band" x="160" y="8" width="140" height="132" rx="8" />
    <path class="edge" d="M174 119L176.8 112.9L179.6 107.5L182.4 102.6L185.2 98.3L188 94.3L190.8 90.7L193.6 87.5L196.4 84.5L199.2 81.7L202 79.1L204.8 76.8L207.6 74.6L210.4 72.5L213.2 70.6L216 68.8L218.8 67.1L221.6 65.6L224.4 64.1L227.2 62.7L230 61.4L232.8 60.1L235.6 58.9L238.4 57.8L241.2 56.7L244 55.7L246.8 54.7L249.6 53.8L252.4 52.9L255.2 52.1L258 51.3L260.8 50.5L263.6 49.8L266.4 49.1L269.2 48.4L272 47.7L274.8 47.1L277.6 46.5L280.4 45.9L283.2 45.3L286 44.8" />
    <text class="edge-label" x="230" y="166">contention</text>
    <rect class="band" x="310" y="8" width="140" height="132" rx="8" />
    <path class="edge" d="M324 116.8L326.8 106.6L329.6 97.2L332.4 88.7L335.2 81.2L338 74.5L340.8 68.7L343.6 63.7L346.4 59.4L349.2 55.9L352 52.9L354.8 50.6L357.6 48.7L360.4 47.2L363.2 46.2L366 45.5L368.8 45L371.6 44.8L374.4 44.8L377.2 45L380 45.4L382.8 45.8L385.6 46.4L388.4 47.1L391.2 47.8L394 48.6L396.8 49.4L399.6 50.3L402.4 51.2L405.2 52.1L408 53.1L410.8 54L413.6 55L416.4 56L419.2 56.9L422 57.9L424.8 58.8L427.6 59.7L430.4 60.7L433.2 61.6L436 62.5" />
    <g class="node node--call"><rect x="367.8" y="39.8" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="380" y="166">coherence</text>
    <rect class="band" x="460" y="8" width="140" height="132" rx="8" />
    <path class="edge" d="M474 128L476.8 125.7L479.6 123.3L482.4 121L485.2 118.6L488 116.3L490.8 114L493.6 111.6L496.4 109.3L499.2 106.9L502 104.6L504.8 102.3L507.6 99.9L510.4 97.6L513.2 95.2L516 92.9L518.8 90.6L521.6 88.2L524.4 85.9L527.2 83.5L530 81.2L532.8 80.4L535.6 79.6L538.4 78.9L541.2 78.1L544 77.3L546.8 76.5L549.6 75.7L552.4 75L555.2 74.2L558 73.4L560.8 72.6L563.6 71.8L566.4 71.1L569.2 70.3L572 69.5L574.8 68.7L577.6 67.9L580.4 67.2L583.2 66.4L586 65.6" />
    <g class="node node--call"><rect x="525" y="76.2" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="530" y="166">knee point</text>
    <rect class="band" x="610" y="8" width="140" height="132" rx="8" />
    <path class="edge" d="M624 128L692.4 70.8L736 70.8" />
    <g class="node node--call"><rect x="687.4" y="65.8" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="680" y="166">ceiling</text>
  </svg>
  <figcaption>Throughput (up) as load or resources grow (right). Amber dots mark where the profile changes</figcaption>
</figure>

| Profile | What is happening |
|---|---|
| **Linear** | each added resource adds the same throughput. Often just the early part of another profile |
| **Contention** | some part is shared and can be used by one at a time, so each addition helps less |
| **Coherence** | keeping shared data consistent (locks, cache lines, messages) costs more than the extra resources give. Throughput falls |
| **Knee point** | a new limit kicks in at one point and changes the slope |
| **Ceiling** | a hard limit: a saturated bus or link, or a software limit such as a cgroup quota |

When you see a knee, look for something with that size. A knee at 8 threads on a machine with 8 physical cores points at the cores. Confirm it by repeating the test on a machine with a different core count: the knee should move.

A model adds something the eye can't: when the data departs from it, either your understanding of the system is wrong or the system has a real problem. Both are worth knowing.

## Amdahl's law

Amdahl's law of scalability models **contention**: a part of the work runs serially and does not speed up when you add resources.

```
C(N) = N / (1 + α(N − 1))
```

| Term | Meaning |
|---|---|
| `N` | the scaling dimension: CPUs, threads, users |
| `C(N)` | relative capacity: throughput compared to `N = 1` |
| `α` | how serial the work is, from 0 (perfectly parallel, linear) to 1 (no gain at all) |

The curve rises and flattens, and never goes above `1/α`. With `α = 0.05` you will never get more than 20 times the throughput of one unit, however many you add.

## The universal scalability law

The **USL** adds a second term for **coherence**: the cost of keeping every unit in sync, which grows with the number of pairs of units.

```
C(N) = N / (1 + α(N − 1) + βN(N − 1))
```

`α` is the same as above, and `β` is the coherence cost. With `β = 0` you get Amdahl's law back. With any `β > 0` the curve has a peak, after which adding resources makes throughput *worse*.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 290" role="img" aria-label="Throughput against N. The linear line keeps rising. Amdahl's curve rises and flattens toward a ceiling of one over alpha. The USL curve rises, peaks, then falls as N keeps growing.">
    <rect class="band" x="40" y="10" width="640" height="240" rx="10" />
    <path class="edge" d="M60 73.5L600 73.5" stroke-dasharray="3 6" />
    <path class="edge" d="M60 235L262.5 41.2" stroke-dasharray="8 6" />
    <path class="edge" d="M68.4 226.9L72.7 223.2L76.9 219.6L81.1 216.2L85.3 213L89.5 209.9L93.8 206.9L98 204.1L102.2 201.3L106.4 198.7L110.6 196.2L114.8 193.8L119.1 191.5L123.3 189.3L127.5 187.1L131.7 185.1L135.9 183.1L140.2 181.2L144.4 179.3L148.6 177.5L152.8 175.8L157 174.1L161.2 172.5L165.5 170.9L169.7 169.4L173.9 167.9L178.1 166.5L182.3 165.1L186.6 163.7L190.8 162.4L195 161.2L199.2 159.9L203.4 158.7L207.7 157.6L211.9 156.4L216.1 155.3L220.3 154.2L224.5 153.2L228.8 152.2L233 151.2L237.2 150.2L241.4 149.2L245.6 148.3L249.8 147.4L254.1 146.5L258.3 145.7L262.5 144.8L266.7 144L270.9 143.2L275.2 142.4L279.4 141.7L283.6 140.9L287.8 140.2L292 139.5L296.2 138.8L300.5 138.1L304.7 137.4L308.9 136.7L313.1 136.1L317.3 135.5L321.6 134.8L325.8 134.2L330 133.6L334.2 133.1L338.4 132.5L342.7 131.9L346.9 131.4L351.1 130.8L355.3 130.3L359.5 129.8L363.8 129.3L368 128.8L372.2 128.3L376.4 127.8L380.6 127.3L384.8 126.8L389.1 126.4L393.3 125.9L397.5 125.5L401.7 125L405.9 124.6L410.2 124.2L414.4 123.8L418.6 123.4L422.8 123L427 122.6L431.2 122.2L435.5 121.8L439.7 121.4L443.9 121L448.1 120.7L452.3 120.3L456.6 120L460.8 119.6L465 119.3L469.2 118.9L473.4 118.6L477.7 118.3L481.9 117.9L486.1 117.6L490.3 117.3L494.5 117L498.8 116.7L503 116.4L507.2 116.1L511.4 115.8L515.6 115.5L519.8 115.2L524.1 114.9L528.3 114.7L532.5 114.4L536.7 114.1L540.9 113.8L545.2 113.6L549.4 113.3L553.6 113.1L557.8 112.8L562 112.6L566.2 112.3L570.5 112.1L574.7 111.8L578.9 111.6L583.1 111.4L587.3 111.1L591.6 110.9L595.8 110.7L600 110.4" />
    <path class="edge" d="M68.4 226.9L72.7 223.2L76.9 219.6L81.1 216.3L85.3 213.1L89.5 210.1L93.8 207.2L98 204.5L102.2 201.9L106.4 199.5L110.6 197.1L114.8 194.9L119.1 192.9L123.3 190.9L127.5 189L131.7 187.3L135.9 185.6L140.2 184L144.4 182.6L148.6 181.1L152.8 179.8L157 178.6L161.2 177.4L165.5 176.3L169.7 175.2L173.9 174.2L178.1 173.3L182.3 172.4L186.6 171.6L190.8 170.8L195 170.1L199.2 169.4L203.4 168.7L207.7 168.1L211.9 167.6L216.1 167L220.3 166.6L224.5 166.1L228.8 165.7L233 165.3L237.2 164.9L241.4 164.6L245.6 164.3L249.8 164L254.1 163.7L258.3 163.5L262.5 163.3L266.7 163.1L270.9 162.9L275.2 162.7L279.4 162.6L283.6 162.5L287.8 162.4L292 162.3L296.2 162.2L300.5 162.1L304.7 162.1L308.9 162L313.1 162L317.3 162L321.6 162L325.8 162L330 162L334.2 162.1L338.4 162.1L342.7 162.1L346.9 162.2L351.1 162.3L355.3 162.3L359.5 162.4L363.8 162.5L368 162.6L372.2 162.7L376.4 162.8L380.6 162.9L384.8 163L389.1 163.1L393.3 163.2L397.5 163.4L401.7 163.5L405.9 163.6L410.2 163.8L414.4 163.9L418.6 164.1L422.8 164.2L427 164.4L431.2 164.5L435.5 164.7L439.7 164.8L443.9 165L448.1 165.2L452.3 165.3L456.6 165.5L460.8 165.7L465 165.8L469.2 166L473.4 166.2L477.7 166.4L481.9 166.6L486.1 166.7L490.3 166.9L494.5 167.1L498.8 167.3L503 167.5L507.2 167.6L511.4 167.8L515.6 168L519.8 168.2L524.1 168.4L528.3 168.6L532.5 168.8L536.7 169L540.9 169.2L545.2 169.3L549.4 169.5L553.6 169.7L557.8 169.9L562 170.1L566.2 170.3L570.5 170.5L574.7 170.7L578.9 170.9L583.1 171.1L587.3 171.3L591.6 171.4L595.8 171.6L600 171.8" />
    <g class="node node--call"><rect x="315.1" y="157" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="298.5" y="45.2">linear</text>
    <text class="edge-label" x="640" y="114.4">Amdahl</text>
    <text class="edge-label" x="640" y="175.8">USL</text>
    <text class="edge-label" x="640" y="77.5">1/α</text>
    <text class="edge-label" x="320.1" y="186">USL peak</text>
    <text class="edge-label" x="330" y="274">N: CPUs, threads or users →</text>
    <text class="edge-label" x="22" y="130" transform="rotate(-90 22 130)">throughput →</text>
  </svg>
  <figcaption>Same α for both curves: the β term alone makes USL turn down</figcaption>
</figure>

To use either model:

1. Collect throughput for a range of `N`, from production or from load tests.
2. Fit `α` (and `β`) with non-linear regression, for example `fit` in gnuplot, `nls()` in R or `scipy.optimize.curve_fit` in Python.
3. Plot the model over the data. Fit on the first points only and check how well it predicts the rest.

## Queueing theory

Many parts of a computer are queues: requests wait their turn for a disk, a CPU, a lock or a thread pool. **Queueing theory** predicts their queue length, wait time and utilization.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 115" role="img" aria-label="Requests arrive at rate lambda, wait in a queue, are handled by a server, and leave. W is the time from joining the queue to leaving the server.">
    <defs><marker id="mod-q-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 45H198" marker-end="url(#mod-q-head)" />
    <path class="edge" d="M380 45H448" marker-end="url(#mod-q-head)" />
    <path class="edge" d="M570 45H618" marker-end="url(#mod-q-head)" />
    <text class="edge-label" x="164" y="35">λ</text>
    <text class="edge-label" x="414" y="35">next</text>
    <g class="node node--muted"><rect x="1" y="25" width="128" height="40" rx="8" /><text x="65" y="45">arrivals</text></g>
    <g class="node node--call"><rect x="200" y="25" width="178" height="40" rx="8" /><text x="289" y="45">queue: wait</text></g>
    <g class="node node--proc"><rect x="450" y="25" width="118" height="40" rx="8" /><text x="509" y="45">server</text></g>
    <g class="node node--ok"><rect x="620" y="25" width="78" height="40" rx="8" /><text x="659" y="45">done</text></g>
    <path class="edge" d="M200 85H568" />
    <path class="edge" d="M200 79V91M568 79V91" />
    <text class="edge-label" x="384" y="107">W: time in the system (wait + service)</text>
  </svg>
  <figcaption>A single-server queueing system. In queueing theory the thing doing the work is the server</figcaption>
</figure>

**Little's law** links the averages of any such system:

```
L = λW
```

| Term | Meaning |
|---|---|
| `L` | average number of requests in the system |
| `λ` | average arrival rate |
| `W` | average time a request spends in the system |

At 2,000 requests/s and 5 ms each, there are on average 10 requests in flight. Applied to the queue alone, `L` is the queue length and `W` the wait.

Queueing models answer questions such as: what happens to mean response time if load doubles, or if you add a CPU? Can the 90th percentile stay under 100 ms?

### Kendall's notation

A queueing system is named by three properties:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>M</code><small>arrivals</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>D</code><small>service time</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>1</code><small>servers</small></span>
  </div>
  <figcaption>Random arrivals, a fixed service time, one server</figcaption>
</figure>

| Letter | Means |
|---|---|
| `M` | Markovian: random, exponentially distributed times (arrivals form a Poisson process) |
| `D` | deterministic: always the same time |
| `G` | general: any distribution |
| last number | how many servers work in parallel (`1`, or `c` for many) |

Common models are `M/M/1`, `M/M/c`, `M/G/1` (often used for rotating disks) and `M/D/1`.

### Why 60% busy is already a lot

Treat a disk as `M/D/1`, with service time `s` and utilization `ρ`. Its mean response time is:

```
r = s(2 − ρ) / 2(1 − ρ)
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 296" role="img" aria-label="Mean response time, in multiples of the service time, against utilization. The curve stays near 1x at low utilization, reaches 2x at 67 percent, 3x at 80 percent and 5.5x at 90 percent, then climbs steeply toward 100 percent.">
    <rect class="band" x="50" y="8" width="610" height="246" rx="10" />
    <path class="edge" d="M70 218L640 218" stroke-dasharray="3 6" />
    <path class="edge" d="M640 240L640 20" stroke-dasharray="3 6" />
    <path class="edge" d="M70 218L72.8 217.9L75.7 217.9L78.5 217.8L81.4 217.8L84.2 217.7L87.1 217.7L90 217.6L92.8 217.5L95.7 217.5L98.5 217.4L101.3 217.4L104.2 217.3L107.1 217.2L109.9 217.2L112.8 217.1L115.6 217L118.5 217L121.3 216.9L124.2 216.8L127 216.8L129.8 216.7L132.7 216.6L135.6 216.6L138.4 216.5L141.2 216.4L144.1 216.4L146.9 216.3L149.8 216.2L152.6 216.1L155.5 216.1L158.3 216L161.2 215.9L164.1 215.8L166.9 215.7L169.8 215.7L172.6 215.6L175.4 215.5L178.3 215.4L181.2 215.3L184 215.2L186.8 215.2L189.7 215.1L192.6 215L195.4 214.9L198.2 214.8L201.1 214.7L203.9 214.6L206.8 214.5L209.7 214.4L212.5 214.3L215.3 214.2L218.2 214.1L221.1 214L223.9 213.9L226.8 213.8L229.6 213.7L232.4 213.6L235.3 213.5L238.1 213.4L241 213.3L243.8 213.2L246.7 213.1L249.6 212.9L252.4 212.8L255.2 212.7L258.1 212.6L261 212.5L263.8 212.3L266.6 212.2L269.5 212.1L272.4 211.9L275.2 211.8L278 211.7L280.9 211.5L283.8 211.4L286.6 211.3L289.5 211.1L292.3 211L295.1 210.8L298 210.7L300.9 210.5L303.7 210.4L306.5 210.2L309.4 210L312.2 209.9L315.1 209.7L317.9 209.5L320.8 209.4L323.6 209.2L326.5 209L329.4 208.8L332.2 208.6L335.1 208.4L337.9 208.2L340.8 208L343.6 207.8L346.4 207.6L349.3 207.4L352.1 207.2L355 207L357.9 206.8L360.7 206.6L363.6 206.3L366.4 206.1L369.2 205.8L372.1 205.6L375 205.3L377.8 205.1L380.7 204.8L383.5 204.6L386.4 204.3L389.2 204L392 203.7L394.9 203.4L397.8 203.1L400.6 202.8L403.4 202.5L406.3 202.2L409.1 201.8L412 201.5L414.8 201.2L417.7 200.8L420.6 200.4L423.4 200.1L426.2 199.7L429.1 199.3L431.9 198.9L434.8 198.4L437.7 198L440.5 197.6L443.4 197.1L446.2 196.6L449.1 196.2L451.9 195.7L454.8 195.2L457.6 194.6L460.5 194.1L463.3 193.5L466.1 192.9L469 192.3L471.8 191.7L474.7 191.1L477.5 190.4L480.4 189.7L483.2 189L486.1 188.3L488.9 187.5L491.8 186.7L494.6 185.9L497.5 185L500.4 184.1L503.2 183.2L506.1 182.2L508.9 181.2L511.8 180.1L514.6 179L517.5 177.8L520.3 176.6L523.2 175.3L526 174L528.9 172.6L531.7 171.1L534.5 169.5L537.4 167.9L540.2 166.1L543.1 164.3L546 162.3L548.8 160.2L551.6 158L554.5 155.7L557.3 153.1L560.2 150.4L563 147.5L565.9 144.4L568.8 141L571.6 137.3L574.5 133.3L577.3 129L580.2 124.2L583 119L585.9 113.2L588.7 106.8L591.6 99.6L594.4 91.5L597.2 82.3L600.1 71.9L603 59.8L605.8 45.7L608.6 29L609.8 21.5" />
    <g class="node node--call"><rect x="445" y="191" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="396" y="188">2x at 67%</text>
    <g class="node node--call"><rect x="521" y="169" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="472" y="166">3x at 80%</text>
    <g class="node node--call"><rect x="578" y="114" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="523" y="111">5.5x at 90%</text>
    <text class="edge-label" x="70" y="268">0%</text>
    <text class="edge-label" x="212.5" y="268">25%</text>
    <text class="edge-label" x="355" y="268">50%</text>
    <text class="edge-label" x="497.5" y="268">75%</text>
    <text class="edge-label" x="640" y="268">100%</text>
    <text class="edge-label" x="34" y="222">1x</text>
    <text class="edge-label" x="34" y="134">5x</text>
    <text class="edge-label" x="34" y="24">10x</text>
    <text class="edge-label" x="355" y="290">utilization →</text>
  </svg>
  <figcaption>M/D/1: mean response time as a multiple of the service time</figcaption>
</figure>

Mean response time has doubled by two thirds busy and tripled at 80%. A disk can't interrupt an I/O to serve a more urgent one, so everything waits its turn. That is why disk latency can hurt an application long before the disk reaches 100%. CPUs suffer less because the scheduler can preempt.

> **Note:** `M/D/1` is close to a best case. More variable service times (`M/M/1`, `M/G/1`) push the mean higher, and the 90th and 99th percentiles grow much faster than the mean past 60%.

> **Key idea:** plot throughput against scale and read the shape: linear, contention, coherence, knee or ceiling. Amdahl's law and the USL put numbers on contention and coherence, and queueing theory shows why latency climbs well before a resource is 100% busy.

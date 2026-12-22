---
title: "Averages & percentiles"
order: 11
level: methods
summary: "Quantify a gain, pick the right average, and see why the mean hides tails, modes and outliers."
topics: ["mean", "p99", "histogram", "outliers"]
takeaways:
  - "Estimate a fix in time: 20 ms with a 15 ms remote lookup becomes 5.05 ms with a local copy."
  - "Averaging rates with the arithmetic mean misleads: 200 MB at 100 MB/s plus 400 MB at 20 MB/s is 27 MB/s, not 60."
  - "A 5-minute average can hide seconds at 100% where threads queue."
  - "Latency has a long tail, so the mean sits above the median; write SLOs as percentiles like p99."
  - "Two modes (cache hit and miss) make the mean meaningless, so look at a histogram such as `biolatency`."
---

## Quantify the gain first

Put a number on each issue and on what fixing it would bring. Then you can compare issues and fix the biggest first. Latency works best for this: times from different components add up and compare directly.

**By observation**: pick a reliable metric, then estimate the gain.

| Step | Example |
|---|---|
| Observed | a request takes 20 ms |
| Observed | 15 ms of that is a lookup in a remote cache |
| Fix | keep a local in-memory copy, about 50 µs per lookup |
| Estimated gain | 20 ms → 20 − 15 + 0.05 = 5.05 ms, about 4x |

> **Note:** only count time the request actually waits for. Asynchronous work, such as a background flush of dirty pages to disk, does not slow the request even though it shows up as disk latency.

**By experiment**: apply the fix, then compare before and after with the same metric. For example, raising a database connection pool from 10 to 40 takes p99 latency from 120 ms to 30 ms: 4x. Only do this where trying the fix is cheap and safe; otherwise estimate by observation.

## Which average

An **average** sums up a dataset with one value.

| Average | How | Use it for |
|---|---|---|
| **Arithmetic mean** | sum of values ÷ count | most metrics. "Average" usually means this |
| **Geometric mean** | `n`th root of the product of the values | gains that multiply, such as speedups at each layer of a network stack |
| **Harmonic mean** | count ÷ sum of reciprocals | averaging rates over the same amount of work |

Rates are the classic trap. You copy 600 MB: the first 200 MB at 100 MB/s (2 s), the other 400 MB throttled to 20 MB/s (20 s). The arithmetic mean of the two rates says 60 MB/s. The real rate is 600 MB ÷ 22 s = 27 MB/s, which is what the weighted harmonic mean gives.

### Averages over time

Most metrics are averages over an interval. A CPU is never "60% busy": it was busy for 60% of some second, minute or hour. Always check the interval. A graph of 5-minute averages that never goes above 70% can hide seconds at 100%, during which threads queue for the CPU.

A **decayed average** weights recent time more than older time, which smooths out short bursts. The load averages from `uptime` and `top` are decayed averages (see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})).

## Spread: deviation and percentiles

An average hides the spread. These statistics describe it:

| Statistic | Meaning |
|---|---|
| **Standard deviation** (σ) | how far values typically are from the mean. Bigger = more variance |
| **Percentile** (p90, p99, p99.9) | the value below which that percentage of values falls. p99 = 1 in 100 is slower |
| **Median** (p50) | the middle value: half are below, half above. Shows where the bulk is |
| **Max** | the single worst value |
| **Coefficient of variation** (CV) | σ ÷ mean, as one number. σ = 50 alone says little; with a mean of 200 it is a CV of 25% |
| **z value** | how many standard deviations one value is from the mean |

Latency is rarely symmetric: most requests are fast and a long tail is slow. The tail pulls the mean above the median:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 232" role="img" aria-label="A latency histogram with one peak near 4 milliseconds and a long tail to the right. The median sits at the peak, the mean a little to its right, the 99th percentile far out in the tail, and the maximum at a lone slow request near 19 milliseconds.">
    <path class="edge" d="M40 202H680" />
    <g class="node node--proc"><rect x="58" y="187.3" width="12" height="12.7" rx="2" /></g>
    <g class="node node--proc"><rect x="74" y="142.8" width="12" height="57.2" rx="2" /></g>
    <g class="node node--proc"><rect x="90" y="96.5" width="12" height="103.5" rx="2" /></g>
    <g class="node node--proc"><rect x="106" y="68.7" width="12" height="131.3" rx="2" /></g>
    <g class="node node--proc"><rect x="122" y="60" width="12" height="140" rx="2" /></g>
    <g class="node node--proc"><rect x="138" y="64.4" width="12" height="135.6" rx="2" /></g>
    <g class="node node--proc"><rect x="154" y="75.9" width="12" height="124.1" rx="2" /></g>
    <g class="node node--proc"><rect x="170" y="90.5" width="12" height="109.5" rx="2" /></g>
    <g class="node node--proc"><rect x="186" y="105.5" width="12" height="94.5" rx="2" /></g>
    <g class="node node--proc"><rect x="202" y="119.6" width="12" height="80.4" rx="2" /></g>
    <g class="node node--proc"><rect x="218" y="132.2" width="12" height="67.8" rx="2" /></g>
    <g class="node node--proc"><rect x="234" y="143.2" width="12" height="56.8" rx="2" /></g>
    <g class="node node--proc"><rect x="250" y="152.6" width="12" height="47.4" rx="2" /></g>
    <g class="node node--proc"><rect x="266" y="160.5" width="12" height="39.5" rx="2" /></g>
    <g class="node node--proc"><rect x="282" y="167.1" width="12" height="32.9" rx="2" /></g>
    <g class="node node--proc"><rect x="298" y="172.6" width="12" height="27.4" rx="2" /></g>
    <g class="node node--proc"><rect x="314" y="177.2" width="12" height="22.8" rx="2" /></g>
    <g class="node node--proc"><rect x="330" y="180.9" width="12" height="19.1" rx="2" /></g>
    <g class="node node--proc"><rect x="346" y="184.1" width="12" height="15.9" rx="2" /></g>
    <g class="node node--proc"><rect x="362" y="186.7" width="12" height="13.3" rx="2" /></g>
    <g class="node node--proc"><rect x="378" y="188.8" width="12" height="11.2" rx="2" /></g>
    <g class="node node--proc"><rect x="394" y="190.6" width="12" height="9.4" rx="2" /></g>
    <g class="node node--proc"><rect x="410" y="192.1" width="12" height="7.9" rx="2" /></g>
    <g class="node node--proc"><rect x="426" y="193.3" width="12" height="6.7" rx="2" /></g>
    <g class="node node--proc"><rect x="442" y="194.3" width="12" height="5.7" rx="2" /></g>
    <g class="node node--proc"><rect x="458" y="195.2" width="12" height="4.8" rx="2" /></g>
    <g class="node node--proc"><rect x="474" y="195.9" width="12" height="4.1" rx="2" /></g>
    <g class="node node--proc"><rect x="490" y="196.5" width="12" height="3.5" rx="2" /></g>
    <g class="node node--proc"><rect x="506" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--proc"><rect x="522" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--proc"><rect x="538" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--proc"><rect x="554" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--proc"><rect x="570" y="195.8" width="12" height="4.2" rx="2" /></g>
    <g class="node node--proc"><rect x="650" y="195.8" width="12" height="4.2" rx="2" /></g>
    <g class="node node--call"><rect x="159" y="52" width="2" height="148" /></g>
    <text class="edge-label" x="160" y="46">median</text>
    <g class="node node--call"><rect x="190.2" y="32" width="2" height="168" /></g>
    <text class="edge-label" x="191.2" y="26">mean</text>
    <g class="node node--call"><rect x="527" y="52" width="2" height="148" /></g>
    <text class="edge-label" x="528" y="46">p99</text>
    <g class="node node--call"><rect x="655" y="32" width="2" height="168" /></g>
    <text class="edge-label" x="656" y="26">max</text>
    <text class="edge-label" x="40" y="224">0 ms</text>
    <text class="edge-label" x="200" y="224">5 ms</text>
    <text class="edge-label" x="360" y="224">10 ms</text>
    <text class="edge-label" x="520" y="224">15 ms</text>
    <text class="edge-label" x="680" y="224">20 ms</text>
  </svg>
  <figcaption>A long tail pulls the mean above the median. p99 and max show the tail</figcaption>
</figure>

Here the median is 3.8 ms, the mean 4.7 ms and p99 15.2 ms. Service level objectives are usually written as percentiles ("p99 under 50 ms") because they say what the slowest users get.

## More than one mode

Means, standard deviations and percentiles assume roughly one peak. Systems often have two or more: a fast code path and a slow one, cache hits and cache misses.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 232" role="img" aria-label="A disk latency histogram with two peaks: cache hits below 1 millisecond and cache misses around 6 milliseconds. The mean, 3.9 milliseconds, falls in the empty gap between them.">
    <path class="edge" d="M40 202H680" />
    <g class="node node--proc"><rect x="42" y="101.1" width="12" height="98.9" rx="2" /></g>
    <g class="node node--proc"><rect x="58" y="50" width="12" height="150" rx="2" /></g>
    <g class="node node--proc"><rect x="74" y="86.4" width="12" height="113.6" rx="2" /></g>
    <g class="node node--proc"><rect x="90" y="157" width="12" height="43" rx="2" /></g>
    <g class="node node--proc"><rect x="106" y="191.9" width="12" height="8.1" rx="2" /></g>
    <g class="node node--proc"><rect x="314" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--proc"><rect x="330" y="195.6" width="12" height="4.4" rx="2" /></g>
    <g class="node node--proc"><rect x="346" y="191.2" width="12" height="8.8" rx="2" /></g>
    <g class="node node--proc"><rect x="362" y="184.2" width="12" height="15.8" rx="2" /></g>
    <g class="node node--proc"><rect x="378" y="174.3" width="12" height="25.7" rx="2" /></g>
    <g class="node node--proc"><rect x="394" y="162.1" width="12" height="37.9" rx="2" /></g>
    <g class="node node--proc"><rect x="410" y="149.2" width="12" height="50.8" rx="2" /></g>
    <g class="node node--proc"><rect x="426" y="138.2" width="12" height="61.8" rx="2" /></g>
    <g class="node node--proc"><rect x="442" y="131.8" width="12" height="68.2" rx="2" /></g>
    <g class="node node--proc"><rect x="458" y="131.8" width="12" height="68.2" rx="2" /></g>
    <g class="node node--proc"><rect x="474" y="138.2" width="12" height="61.8" rx="2" /></g>
    <g class="node node--proc"><rect x="490" y="149.2" width="12" height="50.8" rx="2" /></g>
    <g class="node node--proc"><rect x="506" y="162.1" width="12" height="37.9" rx="2" /></g>
    <g class="node node--proc"><rect x="522" y="174.3" width="12" height="25.7" rx="2" /></g>
    <g class="node node--proc"><rect x="538" y="184.2" width="12" height="15.8" rx="2" /></g>
    <g class="node node--proc"><rect x="554" y="191.2" width="12" height="8.8" rx="2" /></g>
    <g class="node node--proc"><rect x="570" y="195.6" width="12" height="4.4" rx="2" /></g>
    <g class="node node--proc"><rect x="586" y="197" width="12" height="3" rx="2" /></g>
    <g class="node node--call"><rect x="289" y="52" width="2" height="148" /></g>
    <text class="edge-label" x="290" y="24">mean 3.9 ms</text>
    <text class="edge-label" x="290" y="42">almost no I/O here</text>
    <text class="edge-label" x="135.6" y="70">cache hits</text>
    <text class="edge-label" x="456" y="125">cache misses</text>
    <text class="edge-label" x="40" y="224">0 ms</text>
    <text class="edge-label" x="168" y="224">2 ms</text>
    <text class="edge-label" x="296" y="224">4 ms</text>
    <text class="edge-label" x="424" y="224">6 ms</text>
    <text class="edge-label" x="552" y="224">8 ms</text>
    <text class="edge-label" x="680" y="224">10 ms</text>
  </svg>
  <figcaption>Two modes: the mean describes almost none of the I/O</figcaption>
</figure>

The mean is not "typical" here at all: almost no I/O takes that long. Whenever you see an average, especially an average latency, ask what the distribution looks like. Look at a histogram, for example with `biolatency` from bcc (`biolatency-bpfcc` on Ubuntu and Debian), which prints disk I/O latency as a power-of-two histogram:

```
$ sudo biolatency-bpfcc 10 1
Tracing block device I/O... Hit Ctrl-C to end.

     usecs               : count     distribution
         0 -> 1          : 0        |                                        |
         2 -> 3          : 0        |                                        |
         4 -> 7          : 0        |                                        |
         8 -> 15         : 0        |                                        |
        16 -> 31         : 0        |                                        |
        32 -> 63         : 12       |                                        |
        64 -> 127        : 402      |*******************                     |
       128 -> 255        : 836      |****************************************|
       256 -> 511        : 511      |************************                |
       512 -> 1023       : 87       |****                                    |
      1024 -> 2047       : 23       |*                                       |
      2048 -> 4095       : 198      |*********                               |
      4096 -> 8191       : 621      |*****************************           |
      8192 -> 16383      : 140      |******                                  |
     16384 -> 32767      : 9        |                                        |
```

Two modes: a fast one around 128–255 µs and a slow one around 4–8 ms.

## Outliers

**Outliers** are a handful of extreme values that fit no mode: a disk I/O that takes 1 s when nearly all take under 10 ms, or a network request delayed by a TCP retransmit timeout. A few of them can cause real trouble, yet they barely move most statistics:

| Statistic | Reacts to rare outliers? |
|---|---|
| median | no |
| mean | a little |
| standard deviation, p99 | maybe, depending on how many there are |
| p99.9, max | yes |

To see modes, tails and outliers together, look at the full distribution: a histogram, or the scatter plots and heat maps in [Seeing the data]({{ site.baseurl }}{% link _perf/02-13-seeing-the-data.md %}).

> **Key idea:** an average is one number standing in for many, and it can describe almost none of them. Check the interval, look at percentiles and the max, and when in doubt, look at the whole distribution.

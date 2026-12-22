---
title: "Benchmarks"
order: 8
level: introduction
summary: "Experiments: put a known load on a system and measure what it does. Micro and macro benchmarks, iperf3."
topics: ["benchmark", "iperf3", "throughput"]
takeaways:
  - "A benchmark is an experiment that changes what it measures, so avoid it on a busy production server."
  - "A macro-benchmark tests the whole system; a micro-benchmark tests one component and is easier to repeat."
  - "A fixed, synthetic load removes client noise and exposed the two modes, 9.4 and 5.9 Gbit/s, in the `iperf3` run."
  - "Observability and experiments are your two hands; one experiment can answer in minutes what watching cannot."
---

## Experiments

**Experimental tools**, mostly **benchmarks**, apply a synthetic workload and measure how the system performs. Unlike observability tools, they change what they measure: the load they add competes with everything else on the system. Run them with care, and not on a busy production server.

| Kind | Tests | Car analogy |
|---|---|---|
| **Macro-benchmark** | a whole system under a realistic workload, like many clients sending requests | lap time on a race track |
| **Micro-benchmark** | one component: CPU, disk, network | top speed, 0 to 100 km/h |

Both are useful. Micro-benchmarks are simpler: easier to repeat, explain and debug, and more stable from run to run.

## A network micro-benchmark

`iperf3` measures TCP throughput between two hosts. Start a server on one, a client on the other, both otherwise idle:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 70" role="img" aria-label="The iperf3 client sends a fixed TCP load for ten seconds to the iperf3 server.">
    <defs><marker id="bench-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 45H438" marker-end="url(#bench-head)" />
    <text class="edge-label" x="320" y="35">fixed TCP load, 10 s</text>
    <g class="node node--proc"><rect x="1" y="25" width="200" height="40" rx="8" /><text x="101" y="45">iperf3 -c host</text></g>
    <g class="node node--proc"><rect x="440" y="25" width="198" height="40" rx="8" /><text x="539" y="45">iperf3 -s</text></g>
  </svg>
  <figcaption>The client generates the load, the server receives it</figcaption>
</figure>

```
$ iperf3 -c 10.0.1.20 -t 10 -i 1
Connecting to host 10.0.1.20, port 5201
[  5] local 10.0.1.15 port 41822 connected to 10.0.1.20 port 5201
[ ID] Interval           Transfer     Bitrate         Retr  Cwnd
[  5]   0.00-1.00   sec  1.09 GBytes  9.38 Gbits/sec    0   3.02 MBytes
[  5]   1.00-2.00   sec  1.09 GBytes  9.37 Gbits/sec    0   3.02 MBytes
[  5]   2.00-3.00   sec  1.09 GBytes  9.37 Gbits/sec    0   3.02 MBytes
[  5]   3.00-4.00   sec  1.09 GBytes  9.36 Gbits/sec    0   3.02 MBytes
[  5]   4.00-5.00   sec  1.09 GBytes  9.37 Gbits/sec    0   3.02 MBytes
[  5]   5.00-6.00   sec   706 MBytes  5.92 Gbits/sec  138   1.41 MBytes
[  5]   6.00-7.00   sec   702 MBytes  5.89 Gbits/sec   92   1.38 MBytes
[  5]   7.00-8.00   sec   705 MBytes  5.91 Gbits/sec   97   1.40 MBytes
[  5]   8.00-9.00   sec   701 MBytes  5.88 Gbits/sec   85   1.37 MBytes
[  5]   9.00-10.00  sec   703 MBytes  5.90 Gbits/sec   94   1.39 MBytes
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[  5]   0.00-10.00  sec  8.88 GBytes  7.63 Gbits/sec  506             sender
[  5]   0.00-10.00  sec  8.87 GBytes  7.62 Gbits/sec                  receiver
```

| Option | Meaning |
|---|---|
| `-s` | run as server (port 5201) |
| `-c host` | run as client against `host` |
| `-t 10` | test for 10 seconds |
| `-i 1` | report every second |
| `-R` | reverse: the server sends |
| `-P 4` | four parallel streams |

The result is **bimodal**: about 9.4 Gbit/s for five seconds, then 5.9 Gbit/s with retransmits. The interesting question is the lower mode: what throttles it? Look for metrics that explain it (network limits, buffers, the other end).

On a production server with real clients, throughput changes every second anyway, and you would probably never spot the two modes. A fixed, synthetic load removes the client variation so the other causes stand out.

> **Note:** **throughput** is the rate you actually achieved; **bandwidth** is the most the link can carry. `iperf3` measures throughput, whatever its column header says.

## Use both hands

Observability first in production, but don't overdo it: with so many tools, you can spend hours watching when one experiment would answer the question in minutes. Think of observability and experimentation as your two hands. Working with only one makes every job harder.

> **Key idea:** a benchmark is an experiment: a known load, measured. It changes the system it tests, but it removes the noise of real traffic and often answers a question faster than watching.

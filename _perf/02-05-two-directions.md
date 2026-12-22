---
title: "Two directions"
order: 5
level: methods
summary: "Analyze from the resources up or from the workload down: who does each, and which metrics each one uses."
topics: ["resource analysis", "workload analysis", "top-down", "bottom-up"]
takeaways:
  - "Resource analysis goes bottom-up: utilization and saturation of CPUs, memory, disks and network."
  - "Workload analysis goes top-down: request rate, latency and errors."
  - "Network utilization is throughput divided by link speed; `%ifutil` in `sar -n DEV` does the math."
  - "A request can finish fast with an error and be retried, so look at completion, not only latency."
  - "Even when latency is fine, study the requests: work you do not do is the fastest work."
---

## Top-down or bottom-up

There are two common starting points for performance analysis. Each has its own audience, metrics and tools:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="A software stack: application, system libraries, system calls and kernel, and hardware resources. Workload analysis starts at the application and goes down. Resource analysis starts at the hardware resources and goes up.">
    <defs><marker id="dirs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 22V218" marker-end="url(#dirs-head)" />
    <path class="edge" d="M590 218V22" marker-end="url(#dirs-head)" />
    <text class="edge-label" x="85" y="106">workload</text>
    <text class="edge-label" x="85" y="124">analysis</text>
    <text class="edge-label" x="85" y="148">top-down</text>
    <text class="edge-label" x="675" y="106">resource</text>
    <text class="edge-label" x="675" y="124">analysis</text>
    <text class="edge-label" x="675" y="148">bottom-up</text>
    <g class="node node--proc"><rect x="210" y="20" width="340" height="40" rx="8" /><text x="380" y="40">application</text></g>
    <g class="node node--proc"><rect x="210" y="76" width="340" height="40" rx="8" /><text x="380" y="96">system libraries</text></g>
    <g class="node node--call"><rect x="210" y="132" width="340" height="40" rx="8" /><text x="380" y="152">system calls and kernel</text></g>
    <g class="node node--muted"><rect x="210" y="188" width="340" height="40" rx="8" /><text x="380" y="208">CPUs, memory, disks, NICs</text></g>
  </svg>
  <figcaption>Both directions cross the same stack; they just start at opposite ends</figcaption>
</figure>

| | Resource analysis | Workload analysis |
|---|---|---|
| starts at | CPUs, memory, disks, network interfaces, buses | the application: requests and responses |
| usually done by | system administrators, SREs | developers, application support |
| key metrics | IOPS, throughput, utilization, saturation | request rate, latency, errors |
| used for | finding a struggling resource; capacity planning | finding slow requests and why they are slow |
| typical tools | `vmstat`, `iostat`, `mpstat`, `sar` | application metrics and logs, tracers, profilers |

## Resource analysis

You go through the resources and ask how busy each one is. Two uses:

- **Investigating a problem:** is a particular resource to blame?
- **Capacity planning:** how big should a new system be, and when will the current one run out?

The focus is **utilization**: which resources are at or near their limit. Some resources report it directly (CPU). For others you work it out, for example a network interface's throughput divided by its link speed:

```
$ ethtool eth0 | grep Speed
        Speed: 10000Mb/s
$ sar -n DEV 1 1
12:01:06  IFACE   rxpck/s   txpck/s    rxkB/s   txkB/s  rxcmp/s  txcmp/s  rxmcst/s  %ifutil
12:01:07   eth0  81210.00  79420.00 948211.33  9102.40     0.00     0.00      0.00    77.68
[...]
```

`rxkB/s` is about 950,000 KB/s, roughly 7.8 Gbit/s of a 10 Gbit/s link: about 78% utilized on receive. The last column, `%ifutil`, does this math for you when the link speed is known.

Most articles teach this view through the "stat" tools (`vmstat`, `iostat`, `mpstat`; see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})). It is one perspective, not the only one.

## Workload analysis

You start from the application and look at what is asked of it and how it answers:

| Target | What to look at |
|---|---|
| **requests** | the workload itself: who sends it and what it asks for (client, database, table, query text). Often reveals work that is unnecessary or badly spread |
| **latency** | the application's response time: query latency for a database, request latency for a web server. The most important metric here |
| **completion** | errors. A request can finish fast with an error, get retried, and pile up latency |

The steps: confirm the problem (latency above an acceptable threshold), find where the latency comes from by drilling down through the application, libraries and kernel, then confirm the fix brings it back down.

> **Note:** even when latency is fine, study the requests. Work you don't do is the fastest work there is.

> **Key idea:** resource analysis goes bottom-up with utilization and saturation; workload analysis goes top-down with request rate and latency. Good analysts use both.

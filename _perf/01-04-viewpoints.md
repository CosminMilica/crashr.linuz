---
title: "Viewpoints"
order: 4
level: introduction
summary: "Workload analysis starts from the requests, resource analysis starts from the hardware."
topics: ["workload analysis", "resource analysis", "top-down", "bottom-up"]
takeaways:
  - "Workload analysis starts from the requests: rate, latency and errors."
  - "Resource analysis starts from CPUs, memory, disks and network: utilization, saturation, errors."
  - "Each direction finds what the other misses, so for hard problems work from both ends."
---

## Top-down or bottom-up

You can approach the same stack from two ends:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 300" role="img" aria-label="The stack from top to bottom: workload, application, libraries and runtime, system calls, kernel, devices. Workload analysis starts at the workload and goes down. Resource analysis starts at the devices and goes up.">
    <defs><marker id="dir-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 20V278" marker-end="url(#dir-head)" />
    <path class="edge" d="M520 280V22" marker-end="url(#dir-head)" />
    <text class="edge-label" x="130" y="136">workload</text>
    <text class="edge-label" x="130" y="154">analysis</text>
    <text class="edge-label" x="130" y="172">(top-down)</text>
    <text class="edge-label" x="590" y="136">resource</text>
    <text class="edge-label" x="590" y="154">analysis</text>
    <text class="edge-label" x="590" y="172">(bottom-up)</text>
    <g class="node node--ok"><rect x="230" y="10" width="260" height="36" rx="8" /><text x="360" y="28">workload</text></g>
    <g class="node node--proc"><rect x="230" y="58" width="260" height="36" rx="8" /><text x="360" y="76">application</text></g>
    <g class="node node--proc"><rect x="230" y="106" width="260" height="36" rx="8" /><text x="360" y="124">libraries &amp; runtime</text></g>
    <g class="node node--call"><rect x="230" y="154" width="260" height="36" rx="8" /><text x="360" y="172">system calls</text></g>
    <g class="node node--call"><rect x="230" y="202" width="260" height="36" rx="8" /><text x="360" y="220">kernel</text></g>
    <g class="node node--muted"><rect x="230" y="250" width="260" height="36" rx="8" /><text x="360" y="268">devices</text></g>
  </svg>
  <figcaption>Same stack, two starting points</figcaption>
</figure>

| | Workload analysis | Resource analysis |
|---|---|---|
| Starts from | the requests the system serves | CPUs, memory, disks, network |
| Asks | what is being asked, and how long does it take? | how busy is each resource, is anything queued or failing? |
| Typical metrics | request rate, latency, errors | utilization, saturation, errors |
| Usually done by | application developers | system administrators |

## Use both

Each direction finds things the other misses. Workload analysis shows that users are waiting; resource analysis shows which part of the machine is struggling. When a problem is hard, try both. The Methods section covers each in detail.

> **Key idea:** start from the requests (workload) or from the hardware (resources). For hard problems, work from both ends until they meet.

---
title: "The full stack"
order: 1
level: introduction
summary: "What systems performance covers: every layer a request touches, and the two goals of the work."
topics: ["full stack", "data path", "latency", "cost"]
takeaways:
  - "Systems performance covers every piece of hardware and software a request passes through."
  - "If something sits on the path of a request, it can slow it down, so it is in scope."
  - "Draw the path first; the diagram stops you forgetting an area like the load balancer nobody owns."
  - "There are two goals: lower latency for users, and lower cost by removing waste."
---

## The whole system

**Systems performance** looks at the performance of a whole computer system: every piece of hardware and software that a request passes through. If something sits on the path, it can slow the request down, so it is in scope. For a distributed system, the path crosses many servers and services.

Start every investigation with a picture of that path. If nobody has drawn one, draw it yourself:

<figure class="flow" style="--w: 762px">
  <svg viewBox="0 0 762 60" role="img" aria-label="A request goes from the client to a load balancer, then to an app server, then to a database, which reads from disks.">
    <defs><marker id="stack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 30H155" marker-end="url(#stack-head)" />
    <path class="edge" d="M293 30H311" marker-end="url(#stack-head)" />
    <path class="edge" d="M449 30H467" marker-end="url(#stack-head)" />
    <path class="edge" d="M605 30H623" marker-end="url(#stack-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="136" height="40" rx="8" /><text x="69" y="30">client</text></g>
    <g class="node node--proc"><rect x="157" y="10" width="136" height="40" rx="8" /><text x="225" y="30">load balancer</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="136" height="40" rx="8" /><text x="381" y="30">app server</text></g>
    <g class="node node--proc"><rect x="469" y="10" width="136" height="40" rx="8" /><text x="537" y="30">database</text></g>
    <g class="node node--call"><rect x="625" y="10" width="136" height="40" rx="8" /><text x="693" y="30">disks</text></g>
  </svg>
  <figcaption>A data path diagram: every box is a place where time can be lost</figcaption>
</figure>

The diagram shows how the parts depend on each other and stops you from forgetting a whole area, like the load balancer nobody owns.

## Two goals

| Goal | How you get there |
|---|---|
| **Lower latency** | users wait less for each request |
| **Lower cost** | remove waste, get more throughput from the same hardware, tune settings |

## The full stack

Web developers say "full stack" for the application, the web server and the database. In systems performance the term means more: everything from the application down to the **metal**, including libraries, the compiler's choices, the kernel and the hardware.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Applications</span><span class="stack-mode">user mode</span></div>
    <ul><li>Application code</li><li>Databases</li><li>Web servers</li><li>Runtimes (JVM, Python)</li><li>System libraries (libc)</li><li>Compiled code</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Operating system kernel</span><span class="stack-mode">kernel mode</span></div>
    <ul><li>System calls</li><li>Scheduler</li><li>Virtual memory</li><li>File systems</li><li>Network stack</li><li>Device drivers</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>CPUs</li><li>Memory</li><li>Disks</li><li>Network interfaces</li></ul>
  </div>
  <figcaption>Systems performance studies every layer, top to bottom</figcaption>
</figure>

Compilers are on the list because the same source code can run much faster or slower depending on how it was built. If the user and kernel split is new to you, read [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %}) first.

> **Key idea:** systems performance covers everything on the path of a request, from application code down to the hardware. Draw that path first, then aim for lower latency and lower cost.

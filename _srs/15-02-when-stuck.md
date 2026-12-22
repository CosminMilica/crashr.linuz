---
title: "When stuck"
order: 2
level: investigating
summary: "What to do when a bug resists: make the system easier to see, clean up, delete, fail closed, tighten access, take a break, and practise debugging together."
topics: ["observability", "tracing", "fail closed", "collaborative debugging"]
takeaways:
  - "When stuck, change the process instead of repeating the same steps."
  - "Improve observability, clean up code, or delete the unmaintained system that is both a bug source and an attack surface."
  - "Fail closed when cause and effect are far apart, and tighten access so you can trace who wrote a corrupt row."
  - "Use OpenTelemetry, and put the trace ID into every log line to jump between traces and logs."
  - "Debug in groups with one driver, one note taker, and everyone else proposing actions aloud."
---

## Change the problem

After days without an answer, repeating the same steps rarely helps. Improve the *process* instead. Each fix below answers one kind of "stuck":

<figure class="flow" style="--w: 604px">
  <svg viewBox="-2 -2 604 234" role="img" aria-label="Four kinds of being stuck and the matching remedy: you cannot see inside, so improve observability; you cannot reason about the code, so clean it up and add tests; too many people could have caused it, so tighten access and require a justification; nobody understands a legacy system, so delete it.">
    <defs><marker id="ws-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 21H311" marker-end="url(#ws-head)" />
    <path class="edge" d="M251 78H311" marker-end="url(#ws-head)" />
    <path class="edge" d="M251 135H311" marker-end="url(#ws-head)" />
    <path class="edge" d="M251 192H311" marker-end="url(#ws-head)" />
    <g class="node node--call"><rect x="1" y="1" width="250" height="40" rx="8" /><text x="126" y="21">I cannot see inside</text></g>
    <g class="node node--call"><rect x="1" y="58" width="250" height="40" rx="8" /><text x="126" y="78">I cannot reason about it</text></g>
    <g class="node node--call"><rect x="1" y="115" width="250" height="40" rx="8" /><text x="126" y="135">too many hands touched it</text></g>
    <g class="node node--call"><rect x="1" y="172" width="250" height="40" rx="8" /><text x="126" y="192">nobody knows this system</text></g>
    <g class="node node--ok"><rect x="311" y="1" width="288" height="40" rx="8" /><text x="455" y="21">add logs, traces, probes</text></g>
    <g class="node node--ok"><rect x="311" y="58" width="288" height="40" rx="8" /><text x="455" y="78">clean up, warn, test</text></g>
    <g class="node node--ok"><rect x="311" y="115" width="288" height="40" rx="8" /><text x="455" y="135">fewer roles, justify access</text></g>
    <g class="node node--ok"><rect x="311" y="172" width="288" height="40" rx="8" /><text x="455" y="192">delete it</text></g>
  </svg>
  <figcaption>Match the remedy to the reason you are stuck</figcaption>
</figure>

| Remedy | What it means in practice |
|---|---|
| **Improve observability** | log the branch you cannot see (a missing 404 log once revealed malware probing for files); add counters, a stack dump endpoint and distributed traces so one request can be followed across services |
| **Clean up the code** | turn on stricter compiler warnings (an `int64` cut to 32 bits failed only after 2^32 requests), run sanitizers for races, add tests around the buggy parts, add context to error messages |
| **Delete it** | an unmaintained system is both a bug source and an attack surface; one team removed a forgotten legacy service after a researcher found a hole in it. Rewrite only for a real reason, not because new code is more fun |
| **Fail closed** | when cause and effect are far apart (a network device corrupted DNS answers), a client that checks "am I talking to who I meant?" and refuses is better than one that carries on and triggers repairs on the wrong machine |
| **Tighten access** | to find who wrote a corrupt row, cut the roles that may write and require a reason for human access. Do this even for non-sensitive data: it makes the next bug traceable |
| **Take a break** | rest, then hand over: note where you are and why you are stuck so someone fresh can continue |

> **Note:** more logging is not understanding. The cause often appears only after you step back and think. Add instrumentation to answer a specific question, not to feel busy.

## Observability in 2026

The book names Dapper and Zipkin for tracing. Today the open standard is **OpenTelemetry**: one set of APIs and a collector for traces, metrics and logs, with the W3C `traceparent` header carrying the request ID across services. Backends such as Jaeger or Grafana Tempo store the traces. Two newer tools help with "stuck" cases: **continuous profiling** (always-on, low-overhead CPU and memory profiles, so you can look at a past slowdown) and **eBPF-based tracing** that sees kernel and network behaviour without changing the app. Small teams can use open-source stacks or a hosted service rather than build one. For the tools, see [The app toolkit]({{ site.baseurl }}{% link _perf/05-05-app-toolkit.md %}) and [Tracing tools]({{ site.baseurl }}{% link _perf/08-09-tracing-tools.md %}).

A minimal habit that pays off: put the trace ID into every log line, so you can jump from a slow trace to its logs and back.

```json
{"ts":"2026-12-22T09:14:07Z","level":"warn","svc":"checkout",
 "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","msg":"upstream timeout","ms":3000}
```

## Debug together

Teams also teach debugging on real, live problems. A simple format:

| Role | Rule |
|---|---|
| **Driver** | the only one with a keyboard; does what the group asks |
| **Note taker** | records each step and result |
| **Everyone else** | proposes actions aloud; nobody solves it alone and then announces the answer |

No one should know the answer in advance. People learn tools from each other, and juniors see that even the best debuggers get stuck and backtrack, which makes it safe to be wrong. A staged version, the "wheel of misfortune", has a test-giver inject a fault (or describe one) while a test-taker works it out; it needs more setup than a live issue, so use it when no real problem is available.

> **Key idea:** when stuck, change what you can see or what you must understand: add observability, clean up, delete, fail closed, restrict who can touch it, and debug as a group.

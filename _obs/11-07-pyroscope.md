---
title: "Profiles"
order: 7
level: lgtm
summary: "Continuous profiling with Pyroscope: flame graphs, profile types, collecting with Alloy, and span profiles."
topics: ["Pyroscope", "flame graph", "profiles", "span profiles"]
takeaways:
  - "A profile shows which function burns the time; continuous profiling keeps that history so you can look back."
  - "In a flame graph, width is the share of samples; start at the widest leaf and compare two time ranges to see what changed."
  - "Profile types answer different questions: CPU, allocations, in-use heap, goroutines, mutex and block."
  - "Alloy collects by eBPF (`pyroscope.ebpf`, no code change), pull (`pyroscope.scrape`) or SDK push."
  - "Span profiles link one span to its flame graph, but a very short span may have no samples."
---

Metrics tell you a service is slow. Traces tell you which call is slow. A **profile** tells you which **function** burns the time. Profiling samples the running program many times per second and records the call stack each time.

Looking at a profile only when you chase a bug is too late: the spike has passed. **Continuous profiling** keeps sampling in production at low overhead and stores the result, so you can look back, like metrics and logs. Grafana's open-source backend for it is **Pyroscope** (v2.x in late 2026), built like Loki, Tempo and Mimir: multi-tenant, horizontally scalable, object storage.

## Reading a flame graph

<figure class="flow" style="--w: 605px">
  <svg viewBox="-2 -2 605 177" role="img" aria-label="A flame graph with main at the top. Below it handleCheckout takes 70 percent of the width and renderPage 30 percent. Under handleCheckout, chargeCard takes 45 percent and loadCart 25 percent. Under chargeCard, json.Marshal takes 25 percent and tls.Write 20 percent. json.Marshal is highlighted as the widest leaf.">
    <defs><marker id="o1107-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="600" height="40" rx="8" />
      <text x="300" y="20">main</text>
    </g>
    <g class="node node--proc"><rect x="0" y="44" width="420" height="40" rx="8" />
      <text x="210" y="64">handleCheckout</text>
    </g>
    <g class="node node--muted"><rect x="424" y="44" width="176" height="40" rx="8" />
      <text x="512" y="64">renderPage</text>
    </g>
    <g class="node node--proc"><rect x="0" y="88" width="270" height="40" rx="8" />
      <text x="135" y="108">chargeCard</text>
    </g>
    <g class="node node--proc"><rect x="274" y="88" width="146" height="40" rx="8" />
      <text x="347" y="108">loadCart</text>
    </g>
    <g class="node node--call"><rect x="0" y="132" width="150" height="40" rx="8" />
      <text x="75" y="152">json.Marshal</text>
    </g>
    <g class="node node--proc"><rect x="154" y="132" width="116" height="40" rx="8" />
      <text x="212" y="152">tls.Write</text>
    </g>
  </svg>
  <figcaption>Width is the share of samples: the widest leaf is where the time goes</figcaption>
</figure>

Each box is a function. Its **width** is the share of samples where that function was on the stack, itself or through its callees. A box sits on its caller. Read it like this:

- Start at the widest leaf: it is where the time goes.
- A wide box with narrow children spends time in its own code.
- Compare two time ranges or two tag values (version, region) to find what changed.

## Profile types

| Type | Answers | Typical fix |
|---|---|---|
| CPU | which code uses CPU | cheaper algorithm, cache |
| Allocations (objects, space) | who allocates the most | reuse buffers |
| In-use memory (heap) | what stays in memory | find the leak |
| Goroutines, threads | what is stuck or leaking | fix blocking |
| Mutex and block | where code waits on locks or I/O | shrink critical sections |

Which types you get depends on the language and on how you collect. Check the profile-type tables in the Pyroscope docs.

## Collecting with Alloy

| Method | How | Good for |
|---|---|---|
| **eBPF** (`pyroscope.ebpf`) | one Alloy per node samples every process | CPU profiles, no code change; native code (C, C++, Go, Rust) and several runtimes (Java, .NET, Python, Ruby, PHP, Node.js, Perl) |
| **Pull** (`pyroscope.scrape`) | Alloy fetches `pprof` endpoints | Go services |
| **SDK push** | the app sends to Alloy's `pyroscope.receive_http` or straight to Pyroscope | richer types, span profiles |

```alloy
pyroscope.scrape "checkout" {
  targets    = [{"__address__" = "checkout.shop.svc:6060", "service_name" = "checkout"}]
  forward_to = [pyroscope.write.default.receiver]

  profiling_config {
    profile.process_cpu {
      enabled = true
    }

    profile.memory {
      enabled = true
    }
  }
}

pyroscope.write "default" {
  endpoint {
    url = "http://pyroscope.monitoring.svc:4040"
  }
}
```

Use Alloy as the middleman for SDK data too: apps then need no credentials or infrastructure labels. Grafana Agent was the old collector, and it is gone. The eBPF route matches [OBI and zero-code]({{ site.baseurl }}{% link _obs/05-02-ebpf-instrumentation.md %}) in spirit: see everything without touching the code.

Label profiles like metrics: `service_name`, `namespace`, `version`. Keep values bounded.

## Profiles as a signal

Profiles are the fourth signal. In OpenTelemetry the profiles data model and protocol are still in **development**, so production use today means the Pyroscope path above. See [OTLP]({{ site.baseurl }}{% link _obs/04-07-otlp.md %}) for the stable signals.

## Span profiles

A **span profile** ties one trace span to the samples taken while it ran. The integration tags each sample with `span_id` and `trace_id`. It marks the span with the attribute `pyroscope.profile.id` (its value is the span ID), and Grafana shows a link from the span to its flame graph.

- By default only the local root span of the process is labelled, and its flame graph includes the child spans.
- Go and Java can label every span.
- A short span may have no samples at all. Do not expect a profile for a 5 ms span.
- Do not put request-specific text (URLs, SQL) in span names: it hurts performance.

Configure the link in the Tempo data source, see [correlation]({{ site.baseurl }}{% link _obs/11-08-correlation.md %}).

> **Key idea:** A profile shows which function uses the resources, continuous profiling keeps that history, and span profiles let you jump from one slow span to the code behind it.

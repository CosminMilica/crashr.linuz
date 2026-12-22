---
title: "Sampling"
order: 8
level: otel-concepts
summary: "Keep a representative share of traces: head sampling in the SDK, tail sampling in the Collector, and what sampling does to metrics and exemplars."
topics: ["sampling", "head sampling", "tail sampling", "ParentBased"]
takeaways:
  - "Head sampling decides at the root from the trace ID: cheap but blind to errors; use a ParentBased sampler so traces stay whole."
  - "Tail sampling sees the whole trace and can keep all errors and slow traces, but needs memory and a stateful Collector tier."
  - "A tail sampler keeps a trace if any policy matches, for example errors, over 1000 ms, or a 5% baseline."
  - "SDK metrics are not affected by sampling, but `spanmetrics` computed after the sampler undercounts."
  - "Read rates and error counts from metrics, never from a sampled trace store."
---

## Why sample

Tracing every request of a busy service costs network, CPU and storage, and most of those traces look the same: fast and successful. **Sampling** keeps a representative part and drops the rest. Words matter: a trace that is **sampled** is kept and exported; **not sampled** means dropped.

Sample when you produce about a thousand traces per second or more, or the cost is a problem. Do not sample when volume is small or when rules forbid dropping data.

## Head sampling: decide at the start

The decision is made when the root span starts, from the trace ID alone, before anything is known about the outcome. The result travels in the `sampled` flag of `traceparent`, so every service in the trace agrees.

| Sampler | Behaviour |
|---|---|
| `always_on` / `always_off` | keep everything / nothing |
| `traceidratio` | keep a fixed fraction, chosen from the trace ID |
| `parentbased_*` | follow the caller's flag when there is a parent; use the inner sampler for roots |

Use a **ParentBased** sampler, or every service would roll its own dice and you would get traces with holes. The SDK default is `parentbased_always_on`. To keep 10 % of new traces:

```bash
export OTEL_TRACES_SAMPLER=parentbased_traceidratio
export OTEL_TRACES_SAMPLER_ARG=0.1
```

> **Note:** the spec now deprecates the plain `TraceIdRatioBased` sampler in favour of a new probability sampler built on 56 bits of randomness (see [context propagation]({{ site.baseurl }}{% link _obs/04-05-context-propagation.md %})). SDKs will not change its behaviour before 2027-01-01. The environment variables above remain the way to configure it today; check your SDK's release notes for the new name.

Head sampling is cheap and simple, but it is blind: it cannot say "keep every trace that has an error".

## Tail sampling: decide at the end

A tail sampler waits until a trace is (nearly) complete and then looks at all of it: errors, total latency, attributes. It lives in the Collector, not the SDK.

<figure class="flow" style="--w: 754px">
  <svg viewBox="-2 -2 754 84" role="img" aria-label="SDKs apply head sampling and export to a first tier of Collectors. The first tier routes by trace ID to a second tier running the tail sampling processor. The second tier exports only the kept traces to the backend.">
    <defs><marker id="o0408-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 45H211" marker-end="url(#o0408-arrow)" />
    <path class="edge" d="M351 45H421" marker-end="url(#o0408-arrow)" />
    <path class="edge" d="M571 45H641" marker-end="url(#o0408-arrow)" />
    <text class="edge-label" x="176" y="33">OTLP</text>
    <text class="edge-label" x="386" y="33">by ID</text>
    <text class="edge-label" x="606" y="33">kept</text>
    <g class="node node--proc"><rect x="1" y="15" width="140" height="60" rx="8" /><text x="71" y="35">SDK</text><text x="71" y="57">head sampling</text></g>
    <g class="node node--muted"><rect x="211" y="15" width="140" height="60" rx="8" /><text x="281" y="35">tier 1</text><text x="281" y="57">load balance</text></g>
    <g class="node node--call"><rect x="421" y="15" width="150" height="60" rx="8" /><text x="496" y="35">tier 2</text><text x="496" y="57">tail_sampling</text></g>
    <g class="node node--ok"><rect x="641" y="15" width="110" height="60" rx="8" /><text x="696" y="45">backend</text></g>
  </svg>
  <figcaption>Tail sampling needs every span of a trace on the same Collector, so the first tier routes by trace ID</figcaption>
</figure>

A tail sampling policy set that keeps all errors, all slow traces and 5 % of the rest (validated with `otelcol-contrib validate`):

```yaml
processors:
  tail_sampling:
    decision_wait: 10s          # how long to wait for late spans
    policies:
      - name: keep-errors
        type: status_code
        status_code:
          status_codes: [ERROR]
      - name: keep-slow
        type: latency
        latency:
          threshold_ms: 1000
      - name: baseline
        type: probabilistic
        probabilistic:
          sampling_percentage: 5
```

A trace is kept if **any** policy matches. For plain, stateless head-style sampling in the Collector, use the `probabilistic_sampler` processor instead:

```yaml
processors:
  probabilistic_sampler:
    sampling_percentage: 10
```

| | Head | Tail |
|---|---|---|
| Decides on | trace ID | the whole trace |
| Keeps all errors | no | yes |
| Cost | almost none | memory for every in-flight trace, a stateful tier to run |
| Fails by | blind spots | late spans arriving after `decision_wait`, an overloaded tier |

Large systems often combine them: a coarse head sample protects the pipeline, then tail sampling keeps the interesting traces. Load-balancing the first tier is covered in [deployment patterns]({{ site.baseurl }}{% link _obs/06-03-deployment-patterns.md %}); the processor itself in [tail sampling]({{ site.baseurl }}{% link _obs/06-06-tail-sampling.md %}), and `spanmetrics` in [connectors]({{ site.baseurl }}{% link _obs/06-07-connectors.md %}).

## What sampling does to your numbers

| Data | Effect |
|---|---|
| Metrics recorded by the SDK (counters, histograms) | **not affected**: every request is counted, sampled or not |
| Metrics computed from spans (`spanmetrics` connector) | wrong if computed **after** sampling: rates and counts are too low |
| Exemplars | only point to sampled traces, so some buckets have none |
| Trace counts and error rates read from a trace store | biased by tail policies that keep every error |

So compute RED metrics in the SDK, or put `spanmetrics` in a pipeline **before** the sampler. Never read "how many errors" from a sampled trace store; read it from metrics. Use traces to explain a number, not to produce it. For the cost side of this choice, see [use and RED]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}).

> **Key idea:** head sampling is cheap but blind, tail sampling sees the outcome but needs a stateful Collector tier; use ParentBased so traces stay whole, and keep your rates and error counts in metrics that are never sampled.

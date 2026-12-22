---
title: "Tail sampling"
order: 6
level: collector
summary: "Keep the traces that matter after they finish: the tail_sampling processor, policies, decision wait, memory cost and the routing it requires."
topics: ["tail sampling", "traces", "memory"]
takeaways:
  - "Tail sampling holds every span of a trace in memory until it decides, so it can keep errors, slow requests and a small baseline."
  - "A `drop` policy match always wins; otherwise a trace is kept if any policy says sample."
  - "`decision_wait` should exceed your slowest normal request, and at the `num_traces` cap the oldest trace is evicted undecided."
  - "Spans of one trace must reach one Collector, so put `load_balancing` on `traceID` in front and run it after enrichment."
  - "Watch `sampling_trace_dropped_too_early`, and make span-derived metrics before sampling."
---

## Why decide late

Head sampling picks a trace at its first span, before anyone knows if it fails or is slow. **Tail sampling** waits until the trace is (mostly) complete and then keeps what is interesting: errors, slow requests, rare routes, plus a small random baseline. See [Sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %}) for the trade-offs. The cost is that the Collector must **hold every span of a trace in memory** until it decides.

<figure class="flow" style="--w: 715px">
  <svg viewBox="-2 -2 715 179" role="img" aria-label="The tail sampling processor buffers all spans of a trace by trace ID and waits for the decision time. It then runs its policies. If any policy says sample and no drop policy matches, the trace is kept and sent on; otherwise it is dropped.">
    <defs><marker id="o0606-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 34L200 34" marker-end="url(#o0606-arrow)" />
    <path class="edge" d="M330 34L380 34" marker-end="url(#o0606-arrow)" />
    <path class="edge" d="M530 34L580 34" marker-end="url(#o0606-arrow)" />
    <path class="edge" d="M645 68V100H505V130" marker-end="url(#o0606-arrow)" />
    <path class="edge" d="M645 68V100H665V130" marker-end="url(#o0606-arrow)" />
    <text class="edge-label" x="560" y="92">sample</text>
    <text class="edge-label" x="628" y="122">else</text>
    <g class="node node--muted"><rect x="0" y="0" width="150" height="68" rx="8" />
      <text x="75" y="23">spans of one</text>
      <text x="75" y="45">trace arrive</text>
    </g>
    <g class="node node--proc"><rect x="200" y="0" width="130" height="68" rx="8" />
      <text x="265" y="23">buffer by</text>
      <text x="265" y="45">trace ID</text>
    </g>
    <g class="node node--call"><rect x="380" y="0" width="150" height="68" rx="8" />
      <text x="455" y="23">wait</text>
      <text x="455" y="45">decision_wait</text>
    </g>
    <g class="node node--proc"><rect x="580" y="0" width="130" height="68" rx="8" />
      <text x="645" y="23">run</text>
      <text x="645" y="45">policies</text>
    </g>
    <g class="node node--ok"><rect x="420" y="130" width="170" height="44" rx="8" />
      <text x="505" y="152">keep: send on</text>
    </g>
    <g class="node node--muted"><rect x="620" y="130" width="90" height="44" rx="8" />
      <text x="665" y="152">drop</text>
    </g>
  </svg>
  <figcaption>The whole trace is held in memory until the decision is made</figcaption>
</figure>

The `tail_sampling` processor is **beta**, in the contrib and k8s distributions.

## A policy set

```yaml
processors:
  tail_sampling:
    decision_wait: 30s
    num_traces: 200000
    expected_new_traces_per_sec: 2000
    decision_cache:
      sampled_cache_size: 500000
      non_sampled_cache_size: 500000
    policies:
      - name: keep-errors
        type: status_code
        status_code:
          status_codes: [ERROR]
      - name: keep-slow
        type: latency
        latency:
          threshold_ms: 2000
      - name: drop-health
        type: drop
        drop:
          drop_sub_policy:
            - name: health-path
              type: string_attribute
              string_attribute:
                key: url.path
                values: ["/healthz", "/readyz"]
      - name: baseline
        type: probabilistic
        probabilistic:
          sampling_percentage: 5
```

How the verdict is formed: a `drop` policy match always wins; otherwise the trace is kept if **any** policy says sample. So this set keeps all errors and slow traces, 5% of the rest and none of the health checks.

| Policy `type` | Keeps a trace when |
|---|---|
| `status_code` | any span has the status |
| `latency` | trace duration is over `threshold_ms` |
| `string_attribute`, `numeric_attribute`, `boolean_attribute` | an attribute matches |
| `span_count` | the trace has enough (or few enough) spans |
| `probabilistic` | its ID falls in the percentage |
| `rate_limiting`, `bytes_limiting` | the budget per second allows it |
| `ottl_condition` | an OTTL condition is true |
| `and`, `not`, `drop`, `composite` | combinations |

## Settings that cost money

- `decision_wait` is how long a trace waits. Longer means fewer split decisions and more memory. Set it above your slowest normal request.
- `num_traces` caps traces in memory. At the cap the **oldest trace is evicted before it is decided**.
- `decision_cache` remembers the verdict, so spans that arrive late follow it instead of starting a new trace.

Memory is roughly traces held x spans per trace x bytes per span, so measure it with real traffic and set the container limit from that, not from a guess.

## It must see the whole trace

If spans of one trace reach different Collectors, each decides on a fragment. So the processor only works behind trace-aware routing: tier 1 with `load_balancing` on `traceID`, tier 2 running `tail_sampling` (see [Deployment]({{ site.baseurl }}{% link _obs/06-03-deployment-patterns.md %})). Scaling tier 2 changes which Collector owns which trace, so scale in small steps.

Run it after enrichment processors, because it regroups spans into new batches and loses request context.

> **Note:** Sampling removes the spans that span-derived metrics are computed from. Make request counts and latency with the `span_metrics` connector **before** sampling, in a separate pipeline, or rates will undercount ([Connectors]({{ site.baseurl }}{% link _obs/06-07-connectors.md %})).

## Watch it

| Metric (`otelcol_processor_tail_sampling_...`) | Meaning |
|---|---|
| `sampling_trace_dropped_too_early` | evicted before a decision: raise `num_traces` or lower `decision_wait` |
| `sampling_decision_timer_latency` | over 1 s risks late decisions |
| `sampling_late_span_age` | spans arriving after the decision |
| `count_traces_sampled` by `policy` and `decision` | which policy keeps what |

> **Key idea:** Tail sampling decides with the full trace in hand, so it needs trace-aware routing in front of it and memory sized for every trace in flight.

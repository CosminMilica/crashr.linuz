---
title: "Metrics model"
order: 3
level: otel-concepts
summary: "Meters and instruments, how measurements become aggregated points, cumulative versus delta temporality, views, cardinality limits and exemplars."
topics: ["metrics", "instruments", "temporality", "exemplars"]
takeaways:
  - "Code records measurements on an instrument, the SDK aggregates them in memory, and a reader exports them each interval."
  - "Counter for things that only grow, UpDownCounter for both ways, Histogram for distributions, async for values you read."
  - "Send cumulative temporality to Prometheus-style backends; use delta only when the backend asks for it."
  - "The SDK keeps 2000 attribute combinations per metric; extras fold into `otel.metric.overflow=true` and group-by undercounts."
  - "Use `http.route`, not `url.path`, and never user or session IDs as metric attributes."
---

## From measurement to data point

Your code does not export raw events. It records **measurements** on an **instrument**; the SDK **aggregates** them in memory; a **reader** collects the result every export interval and hands it to the exporter.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Your code records measurements on an instrument. The SDK aggregates them, shaped by optional views. A metric reader collects the aggregated state on each interval and the OTLP exporter sends it.">
    <defs><marker id="o0403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 95H221" marker-end="url(#o0403-arrow)" />
    <path class="edge" d="M371 95H461" marker-end="url(#o0403-arrow)" />
    <path class="edge" d="M591 95H681" marker-end="url(#o0403-arrow)" />
    <path class="edge" d="M296 41V70" marker-end="url(#o0403-arrow)" />
    <text class="edge-label" x="176" y="83">record</text>
    <text class="edge-label" x="416" y="83">state</text>
    <text class="edge-label" x="636" y="83">send</text>
    <g class="node node--proc"><rect x="1" y="70" width="130" height="50" rx="8" /><text x="66" y="95">Instrument</text></g>
    <g class="node node--proc"><rect x="221" y="70" width="150" height="50" rx="8" /><text x="296" y="95">Aggregation</text></g>
    <g class="node node--muted"><rect x="221" y="1" width="150" height="40" rx="8" /><text x="296" y="21">Views</text></g>
    <g class="node node--call"><rect x="461" y="70" width="130" height="50" rx="8" /><text x="526" y="95">MetricReader</text></g>
    <g class="node node--ok"><rect x="681" y="70" width="80" height="50" rx="8" /><text x="721" y="95">OTLP</text></g>
  </svg>
  <figcaption>Memory use depends on how many distinct attribute sets you record, not on how many requests you serve</figcaption>
</figure>

A **MeterProvider** is created once at start-up (with the resource and exporter). It hands out **Meters**, and a meter creates instruments. Each instrument has a name, a kind, and optionally a unit and a description.

## Instrument kinds

| Instrument | Use for | Default aggregation |
|---|---|---|
| Counter | things that only grow: requests, bytes | sum, monotonic |
| UpDownCounter | things that go up and down: items in a queue | sum, not monotonic |
| Histogram | distributions: latency, payload size | explicit-bucket histogram |
| Gauge | a current value you set (sync): room temperature | last value |
| Async Counter / UpDownCounter / Gauge | you already have the total or current value: you give a **callback**, called once per collection | sum or last value |

Rule of thumb: if you can call the code at the moment of the event, use a sync instrument. If you only have a number you can read (open file descriptors, a pool size), use an async one.

## Temporality: cumulative or delta

Each data point covers a time range. **Cumulative** points always start at the same moment and keep growing. **Delta** points cover only the last interval.

| | Cumulative | Delta |
|---|---|---|
| SDK memory | keeps state for every attribute set it ever saw | resets each interval, only the active sets |
| Lost export | next point repairs the gap | the interval is lost |
| Prometheus | what it expects | needs conversion first |

The default is cumulative. Change it with `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE`: `cumulative`, `delta`, or `lowmemory` (delta for counters and histograms, cumulative for the rest). Send **cumulative** to Prometheus-style backends; use delta only when the backend asks for it.

## Views and cardinality

A **view** changes what the SDK does with an instrument: rename it, keep only some attributes, switch to a base-2 exponential histogram, or drop it. Configure views in the SDK, not in the backend, to save work early.

Every distinct attribute combination is one stream kept in memory. The SDK caps this: the default limit is **2000** combinations per metric. Past it, new combinations fold into one point with `otel.metric.overflow=true`. The total stays right, but a query that groups by an overflowed attribute undercounts.

> **Note:** never put user IDs, session IDs or raw URL paths in metric attributes. Use `http.route` (a template), not `url.path`. Resource attributes such as `service.name` are not counted against the limit.

## Exemplars

An **exemplar** is one real measurement saved with its `trace_id` and `span_id`. It lets you click from a slow histogram bucket to a trace that landed in it. The SDK keeps a few per point. A filter decides which measurements are eligible: the default `trace_based` accepts only those made inside a sampled span, `always_on` accepts all, `always_off` disables exemplars (`OTEL_METRICS_EXEMPLAR_FILTER`).

## A real histogram point

OTLP/JSON for the HTTP server latency histogram. Unit is seconds, `aggregationTemporality` 2 is cumulative, and 10 requests are spread across the buckets:

```json
{
  "name": "http.server.request.duration",
  "unit": "s",
  "histogram": {
    "aggregationTemporality": 2,
    "dataPoints": [{
      "attributes": [
        {"key": "http.request.method",       "value": {"stringValue": "GET"}},
        {"key": "http.route",                "value": {"stringValue": "/checkout"}},
        {"key": "http.response.status_code", "value": {"intValue": "200"}}
      ],
      "startTimeUnixNano": "1767225600000000000",
      "timeUnixNano":      "1767225660000000000",
      "count": "10",
      "sum": 1.37,
      "bucketCounts": ["2", "5", "2", "1", "0"],
      "explicitBounds": [0.05, 0.1, 0.25, 0.5],
      "exemplars": [{
        "timeUnixNano": "1767225655000000000",
        "asDouble": 0.42,
        "traceId": "5b8aa5a2d2c872e8321cf37308d69df2",
        "spanId": "051581bf3cb55c13"
      }]
    }]
  }
}
```

There is one more bucket count than bounds: the last bucket is everything above 0.5 s. To reason about percentiles from these buckets, see [averages and percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}); for native histograms in Prometheus see [native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %}).

> **Key idea:** the SDK aggregates measurements in memory per attribute set, so choose the right instrument, keep attributes low-cardinality and send cumulative temporality unless your backend needs delta.

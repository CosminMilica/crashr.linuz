---
title: "Cardinality and events"
order: 9
level: monitoring
summary: "What a label costs, why high-cardinality detail belongs in traces and logs, and how exemplars connect them to metrics."
topics: ["cardinality", "labels", "wide events", "exemplars"]
takeaways:
  - "Series count multiplies per label: 300 series becomes 15,000 with `pod`, and `user_id` is unaffordable."
  - "Use route templates, never identifiers or free text, and start with no label until a real question needs one."
  - "Cap damage per job with `sample_limit`, `label_limit` and `label_value_length_limit`; an over-limit scrape fails and `up` is 0."
  - "Put per-request detail in one wide event per request or in traces, not in metric labels."
  - "An exemplar attaches a trace id to a metric point, one click from a latency spike to a real trace."
---

## Series count is a product

Every unique set of label values is its own time series. The count multiplies:

| Metric | Labels | Series |
|---|---|---|
| `http_requests_total` | 20 routes x 5 status classes x 3 methods | 300 |
| the same, plus `pod` (50) | x 50 | 15,000 |
| the same, plus `user_id` (1 million) | x 1,000,000 | far beyond what you can afford |

Each series costs memory, disk, scrape time and query time, and with histograms the cost multiplies again by the number of buckets. The Prometheus guidance is blunt: most metrics should have no labels or just a handful of values; a label that can reach into the hundreds needs a second look.

## Good and bad labels

| Label | Verdict | Why |
|---|---|---|
| `http_route="/orders/:id"` | good | a fixed set of templates |
| `http_request_method` | good | handful of values |
| `url_path="/orders/8123"` | bad | one value per order |
| `status_class` or status code | good | small, bounded |
| `user_id`, `session_id`, `trace_id`, `email` | bad | unbounded, and may be personal data |
| `error_message` | bad | free text |
| `pod` | acceptable | bounded, but it churns on every deploy |

Rules: use the route **template**; never put identifiers or free text in a label; and when unsure, start with no label and add one when a real question needs it.

> **Note:** an exploding label is a bill, a slow dashboard, and sometimes an outage of the monitoring itself. Cap it at the source.

## Find and cap it

Ask Prometheus where the series are, then set limits per scrape job so one bad deploy cannot flood the server:

```promql
topk(10, count by (__name__, job) ({__name__=~".+"}))
```

(Run it once, by hand: it touches every series.) Also useful: `prometheus_tsdb_head_series` for the total, `scrape_series_added` per target, and the TSDB status page in the UI. See [query cost]({{ site.baseurl }}{% link _obs/08-09-query-cost.md %}).

```yaml
scrape_configs:
  - job_name: checkout
    sample_limit: 20000
    label_limit: 30
    label_value_length_limit: 200
    static_configs:
      - targets: ["checkout:8080"]
```

When a scrape exceeds `sample_limit` it fails as a whole, and `up` goes to 0. That is loud on purpose: the alternative is silent growth.

## Wide events: put the detail somewhere else

You still need to ask "which customer, which cart, which release?". Do not put those in metrics. Emit **one wide, structured event per request** with every field you may want to filter on:

```json
{"ts":"2026-12-22T09:14:03Z","route":"/pay","status":502,"duration_ms":2140,
 "user_id":"u_81234","cart_id":"c_5521","region":"eu-1","build":"2026.12.3",
 "payment_provider":"acme-pay","retries":2,"trace_id":"4bf92f3577b34da6a3ce929d0e0e4736"}
```

A store built for this kind of data (logs, or trace attributes) handles millions of distinct values because it does not index every combination. Good habits are in [useful logs]({{ site.baseurl }}{% link _srs/15-04-useful-logs.md %}), [privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}) and [Loki]({{ site.baseurl }}{% link _obs/11-02-loki.md %}).

| Question | Best signal |
|---|---|
| "is it broken, how badly, since when?" | metrics (low cardinality) |
| "which requests, which customers?" | wide events or traces |
| "what did this one request do?" | trace |

## Exemplars: a bridge

<figure class="flow" style="--w: 714px">
  <svg viewBox="-2 -2 714 53" role="img" aria-label="A metric bucket points to a trace through an exemplar, and the trace id finds the wide log event that holds the high cardinality fields.">
    <defs><marker id="o0309-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="159" height="48" rx="8" /><text x="80.5" y="15.5">metric</text><text x="80.5" y="34.5">low cardinality</text></g>
    <g class="node node--proc"><rect x="271" y="1" width="159" height="48" rx="8" /><text x="350.5" y="15.5">trace</text><text x="350.5" y="34.5">one per request</text></g>
    <g class="node node--ok"><rect x="541" y="1" width="168" height="48" rx="8" /><text x="625" y="15.5">wide event</text><text x="625" y="34.5">high cardinality</text></g>
    <path class="edge" d="M160 25H271" marker-end="url(#o0309-arrow)" />
    <text class="edge-label" x="215.5" y="17">exemplar</text>
    <path class="edge" d="M430 25H541" marker-end="url(#o0309-arrow)" />
    <text class="edge-label" x="485.5" y="17">trace_id</text>
  </svg>
  <figcaption>Keep metrics cheap and let exemplars and trace ids lead to the detail</figcaption>
</figure>

An **exemplar** is a sample trace id attached to a metric point. On a histogram it says: "here is one real request that landed in this bucket".

```
http_server_request_duration_seconds_bucket{http_route="/pay",le="2.5"} 1271 # {trace_id="4bf92f3577b34da6a3ce929d0e0e4736"} 2.14 1766394843.0
```

Setup in short: instrument with a library that records exemplars, scrape with OpenMetrics or the protobuf format, start Prometheus with `--enable-feature=exemplar-storage`, and turn on exemplars in the Grafana data source. Then a latency spike on a graph is one click from an example trace, and the trace id finds the wide log line. The flow is used in [examining a system]({{ site.baseurl }}{% link _obs/13-03-examine.md %}).

> **Key idea:** keep metric labels few and bounded, put per-request detail in wide events and traces, and use exemplars and trace ids to jump between them.

---
title: "Manual metrics"
order: 4
level: instrumentation
summary: "Create instruments with the Python SDK, record with low-cardinality attributes, and reshape the output with views: buckets, dropped attributes, dropped metrics."
topics: ["meter", "instruments", "views", "cardinality"]
takeaways:
  - "Create each instrument once, at module level, then record from anywhere."
  - "Use observable instruments with a callback for values you cannot hook, like queue depth or pool usage."
  - "Put units in the `unit` field, not the name; Prometheus-style backends add `_seconds` and `_total` for you."
  - "Attributes should come from a short known list: `payment.method` is fine, `customer.id` never belongs on a metric."
  - "The default histogram bounds suit milliseconds, so if you record seconds set bounds in a view."
---

## Setup and instruments

Metrics follow the same split as traces: an SDK set up once, an API used everywhere. The **reader** decides when data leaves; the **exporter** decides where.

```python
from opentelemetry import metrics
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter

reader = PeriodicExportingMetricReader(OTLPMetricExporter(), export_interval_millis=60000)
metrics.set_meter_provider(MeterProvider(metric_readers=[reader]))
meter = metrics.get_meter("checkout.orders")
```

Create each instrument **once** (module level), record from anywhere.

| Instrument | Records | Create / use |
|---|---|---|
| Counter | something that only goes up | `meter.create_counter("checkout.orders", unit="{order}")` then `.add(1, attrs)` |
| UpDownCounter | a count that rises and falls | `create_up_down_counter("checkout.orders.inflight")`, `.add(1)` / `.add(-1)` |
| Histogram | a distribution of values | `create_histogram("checkout.order.duration", unit="s")`, `.record(0.31, attrs)` |
| Observable gauge | a value you read on demand | `create_observable_gauge("checkout.queue.depth", callbacks=[cb])` |

Observable instruments call your callback at each collection, which is right for things you cannot hook: queue depth, cache size, pool usage.

```python
def observe_queue(options):
    yield metrics.Observation(queue_length(), {"queue": "payments"})

meter.create_observable_gauge("checkout.queue.depth", callbacks=[observe_queue], unit="{job}")
```

Name with dots and units in the `unit` field, not in the name. Prometheus-style backends translate for you: `checkout.order.duration` in seconds becomes `checkout_order_duration_seconds`, and a counter gains `_total` ([OTLP ingestion]({{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %})).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 94" role="img" aria-label="A measurement passes through five stages. The instrument receives a call to add or record. A view can rename, drop attributes or change buckets. Aggregation combines values in memory. A reader collects on an interval. An exporter sends the result out.">
    <defs><marker id="o0504-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H159" marker-end="url(#o0504-arrow)" />
    <path class="edge" d="M280 40H318" marker-end="url(#o0504-arrow)" />
    <path class="edge" d="M439 40H477" marker-end="url(#o0504-arrow)" />
    <path class="edge" d="M598 40H636" marker-end="url(#o0504-arrow)" />
    <g class="node node--proc"><rect x="1" y="10" width="120" height="60" rx="8" /><text x="61" y="30">Instrument</text><text x="61" y="52">counter.add</text></g>
    <g class="node node--call"><rect x="160" y="10" width="120" height="60" rx="8" /><text x="220" y="30">View</text><text x="220" y="52">drop labels</text></g>
    <g class="node node--proc"><rect x="319" y="10" width="120" height="60" rx="8" /><text x="379" y="30">Aggregation</text><text x="379" y="52">in memory</text></g>
    <g class="node node--proc"><rect x="478" y="10" width="120" height="60" rx="8" /><text x="538" y="30">Reader</text><text x="538" y="52">every 60 s</text></g>
    <g class="node node--ok"><rect x="637" y="10" width="120" height="60" rx="8" /><text x="697" y="30">Exporter</text><text x="697" y="52">OTLP</text></g>
  </svg>
  <figcaption>Aggregation happens in your process: ten thousand calls leave as a few numbers per attribute set</figcaption>
</figure>

## Attributes and cardinality

Each distinct set of attribute values is a separate time series that the SDK keeps in memory and the backend stores. Cost grows with the **product** of the value counts.

| Attribute | Values | Verdict |
|---|---|---|
| `payment.method` | 4 | good |
| `outcome` (`ok` / `error`) | 2 | good |
| `http.route` (template) | 50 | fine |
| `customer.id` | 2 million | never on a metric; put it on a span or log |
| raw URL path | unbounded | never |

Rule of thumb: attributes should come from a short, known list. Background in [Cardinality and events]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}).

## Views: reshape without touching call sites

A view matches instruments by name and changes how they are aggregated. Use it when a library you cannot edit records too much.

```python
from opentelemetry.sdk.metrics.view import (
    View, DropAggregation, ExplicitBucketHistogramAggregation)

views = [
    View(instrument_name="checkout.order.duration",
         aggregation=ExplicitBucketHistogramAggregation([0.05, 0.1, 0.25, 0.5, 1, 2.5])),
    View(instrument_name="checkout.order.items", attribute_keys={"payment.method"}),
    View(instrument_name="debug.*", aggregation=DropAggregation()),
]
provider = MeterProvider(metric_readers=[reader], views=views)
```

We ran these in SDK 1.46.2. The first view replaced the bounds; the second kept only `payment.method` (a `customer.id` passed by the caller disappeared from the output); the third removed matching metrics entirely.

> **Note:** The default histogram bounds run from 0 to 10000, tuned for milliseconds. If you record seconds, every request lands in the first bucket and percentiles become useless. Set bounds in a view, or follow the unit convention of your backend. Native and exponential histograms avoid choosing bounds: see [Metrics model]({{ site.baseurl }}{% link _obs/04-03-metrics-model.md %}).

Cumulative temporality is the default and what Prometheus expects. Switch to delta only if your backend asks for it.

## Go and Java

Go: `meter.Int64Counter("checkout.orders")`, then `counter.Add(ctx, 1, metric.WithAttributes(attribute.String("outcome", "ok")))`. Views are options on the provider. Java: `meter.counterBuilder("checkout.orders").build()` and `counter.add(1, attributes)`. The model is identical.

> **Key idea:** Create instruments once, record with a few bounded attributes, and use views to fix bucket bounds, drop attributes or silence metrics you do not want to pay for.

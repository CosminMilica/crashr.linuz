---
title: "Data model"
order: 2
level: prometheus
summary: "Every Prometheus series is a metric name plus labels, holding timestamped samples."
topics: ["series", "labels", "samples", "UTF-8"]
takeaways:
  - "A series is a metric name plus a label set; the name is really the label `__name__`."
  - "Change, add or remove one label and you get a different series with its own storage cost."
  - "Prometheus adds `job` and `instance` itself; labels starting with `__` are internal and removed before storage."
  - "Since Prometheus 3, names can be any UTF-8 text, but non-classic names must be quoted in PromQL."
  - "Colons belong only in recording rule names like `job:http_requests:rate5m`, never in instrumentation."
---

Prometheus stores one thing: **time series**. Learn its shape once and every query in [section 8]({{ site.baseurl }}{% link _obs/08-01-selectors.md %}) makes sense.

## 1. Anatomy of a series

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>http_requests_total</code><small>metric name</small></span>
    <span class="part part--2"><code>{method="POST", route="/pay", code="200"}</code><small>labels</small></span>
    <span class="part part--3"><code> 1027</code><small>sample value</small></span>
  </div>
  <figcaption>One series: a name, a set of labels, and a stream of (timestamp, value) pairs</figcaption>
</figure>

| Part | Rule of thumb |
|---|---|
| Metric name | says *what* is measured: `http_requests_total`, `node_memory_MemFree_bytes` |
| Labels | say *which one*: key-value pairs that slice the metric by method, route, pod, region |
| Sample | one float64 (or a native histogram) with a millisecond timestamp |

Written in text, a series looks like this. The name is really just the label `__name__`:

```
http_requests_total{method="POST", route="/pay", code="200"}
{__name__="http_requests_total", method="POST", route="/pay", code="200"}
```

Both lines are the same series. A series that has a label with an empty value is treated as if the label was missing.

## 2. Every label set is a new series

Prometheus identifies a series by the full set of name and labels. Change a value, add a label or remove one, and you get a **different** series with its own storage cost.

| Series | Same as the first? |
|---|---|
| `checkout_requests_total{code="200"}` | (reference) |
| `checkout_requests_total{code="500"}` | no, other value |
| `checkout_requests_total{code="200", pod="a"}` | no, extra label |

This is why labels must have a small, bounded set of values. A label such as `user_id` creates one series per user. That cost is **cardinality**, covered in [cardinality and events]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}) and again in [instrumenting apps]({{ site.baseurl }}{% link _obs/07-09-instrumenting-apps.md %}).

## 3. Labels you did not write

When the server scrapes a target, it adds labels of its own:

| Label | Value |
|---|---|
| `job` | the `job_name` of the scrape config |
| `instance` | the target's `host:port` |
| external labels | from `global.external_labels`, added only when data leaves the server |

Labels that start with `__` are reserved for Prometheus internals. They exist while targets are processed and are removed before storage, see [relabeling]({{ site.baseurl }}{% link _obs/07-07-relabeling.md %}).

## 4. Names in Prometheus 3

Since version 3.0, metric and label names may hold **any UTF-8 text**. The classic pattern `[a-zA-Z_:][a-zA-Z0-9_:]*` is still the recommended one, because tools around Prometheus lag behind.

Names outside that pattern must be quoted in PromQL:

```
{"http.server.request.duration", "service.name"="checkout"}
```

Two details to remember:

- Colons are reserved for **recording rule** names (`job:http_requests:rate5m`). Do not use them in instrumentation.
- To keep the old strict validation, set `metric_name_validation_scheme: legacy` under `global:` or in one scrape config.

This UTF-8 support is what lets OpenTelemetry names such as `http.server.request.duration` arrive unchanged, see [OTLP ingestion]({{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %}).

> **Note:** Samples carry only a timestamp and a value. There is no unit and no type inside the stored series; those live in naming conventions and in metadata.

> **Key idea:** A series is a metric name plus a label set. Any change to the labels is a new series, so every label value you add multiplies storage and query cost.

---
title: "Instrumenting apps"
order: 9
level: prometheus
summary: "Add metrics to your code: client libraries, naming rules, label cardinality and what to measure per service type."
topics: ["client libraries", "naming", "base units", "cardinality"]
takeaways:
  - "Name metrics with a prefix, base units last (`_seconds`, `_bytes`) and `_total` on counters."
  - "A dimension belongs in a label, not in the name: use a `route` label, not `requests_by_route_total`."
  - "Never use user ids, emails, session ids or raw URLs as label values; multiply all dimensions before adding one."
  - "Create known label values at startup with value 0, so `rate()` sees the first event."
  - "Services: requests by result, latency, in-flight; batch jobs: last success timestamp and duration."
---

Exporters cover other people's software. For your own code you **instrument** it with a client library (official ones exist for Go, Java, Python, Ruby, Rust and more).

## 1. Naming

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>checkout</code><small>app prefix</small></span>
    <span class="part part--2"><code>_payment_attempts</code><small>what is counted</small></span>
    <span class="part part--3"><code>_total</code><small>counter suffix</small></span>
    <span class="part part--4"><code>{result="declined"}</code><small>label</small></span>
  </div>
  <figcaption>A counter name: prefix, thing, suffix, then labels that slice it</figcaption>
</figure>

| Rule | Example |
|---|---|
| start with a short app or domain prefix | `checkout_...` |
| use base units, never milli or mega | `_seconds`, `_bytes`, not `_ms` or `_mb` |
| put the unit last, before `_total` | `process_cpu_seconds_total` |
| counters end in `_total` | `http_requests_total` |
| one metric, one unit, one thing | no metric that mixes seconds and bytes |
| timestamps are `_timestamp_seconds` | `backup_last_success_timestamp_seconds` |

A dimension belongs in a label, not in the name: `requests_by_route_total` is wrong, use a `route` label. Do not use `:` in names: it belongs to recording rules.

## 2. A small example

Real output of this Python program (library `prometheus_client`, which adds `_total` to counters for you):

```python
from prometheus_client import Counter, Histogram, Gauge, start_http_server
PAY = Counter("checkout_payment_attempts", "Payment attempts.", ["result"])
LAT = Histogram("checkout_payment_duration_seconds", "Time to process a payment.", buckets=(0.05, 0.1, 0.25, 0.5, 1, 2.5))
INFLIGHT = Gauge("checkout_payments_in_progress", "Payments being processed now.")
LAST = Gauge("checkout_last_success_timestamp_seconds", "Unix time of the last successful payment.")

start_http_server(8000)   # serves /metrics on port 8000

def handle_payment():
    with INFLIGHT.track_inprogress(), LAT.time():
        PAY.labels(result="approved").inc()
        LAST.set_to_current_time()
```

```
checkout_payment_attempts_total{result="approved"} 1.0
checkout_payment_duration_seconds_bucket{le="0.05"} 1.0
checkout_payment_duration_seconds_count 1.0
checkout_payment_duration_seconds_sum 1.58e-05
checkout_payments_in_progress 0.0
checkout_last_success_timestamp_seconds 1.7979e+09
```

(Some libraries also expose `_created` series for start times. Prometheus can use or ignore them; a newer start timestamp feature is still experimental.)

## 3. Labels and cardinality

Every label value combination is one series ([data model]({{ site.baseurl }}{% link _obs/07-02-data-model.md %})). Rules:

- A label has a small, bounded set of values: method, status class, route **template** (`/users/:id`), result.
- Never use user ids, emails, session ids, raw URLs or error messages as label values. Put those in logs and traces.
- The Prometheus docs suggest keeping most metrics at a cardinality below 10, and treating anything over 100 as a reason to think again.
- Multiply all label dimensions before you add one: 5 methods x 40 routes x 6 codes x 10 buckets x 200 pods is already 2.4 million series.
- Create known label values at startup with value 0, so `rate()` sees the first event and alerts on absent series work.

## 4. What to measure by service type

| Service type | Measure |
|---|---|
| Online serving (API) | requests by result, latency histogram, requests in progress; the [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}) |
| Offline processing (queue worker) | items in and out, queue length, time of last item processed |
| Batch job | start time, duration, last success timestamp, records handled |
| Library or client | calls to dependencies, their errors and latency |

Count at the moment the event ends, and prefer one `result` label to separate counters for success and failure, so the sum is the total. More guidance in the official "Instrumentation" best practices.

> **Note:** Instrument with OpenTelemetry instead if your organization standardizes on it ([manual metrics]({{ site.baseurl }}{% link _obs/05-04-manual-metrics.md %})). The naming rules above still help: they are what Prometheus will end up storing.

> **Key idea:** Name metrics with a prefix, base units and `_total` for counters; keep labels bounded; and measure requests, errors, latency and in-flight work for services, last-success time for jobs.

---
title: "Golden signals"
order: 5
level: monitoring
summary: "Latency, traffic, errors and saturation: the four signals to measure on every user-facing service, with PromQL for each."
topics: ["latency", "traffic", "errors", "saturation"]
takeaways:
  - "The four golden signals are latency, traffic, errors and saturation; show all four at the top of every service dashboard."
  - "Errors are explicit (HTTP 500), implicit (200 with a wrong body) or by policy (answered too slowly)."
  - "Measure latency of successes and failures separately; a fast failure makes the service look quick."
  - "Saturation is closeness to your tightest limit: pick a target like 70% as \"full\" and forecast disk with `predict_linear`."
  - "Break traffic down by `http_route`, never by raw URL."
---

If you can measure only four things about a service that users call, measure these. They were named in the SRE book and are still the best starting set.

<figure class="flow" style="--w: 726px">
  <svg viewBox="-2 -2 726 145" role="img" aria-label="Requests flow into the service and responses flow out. Traffic measures the requests in, latency and saturation measure the service, errors measure the responses.">
    <defs><marker id="o0305-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="150" height="40" rx="8" /><text x="76" y="22">requests in</text></g>
    <g class="node node--proc"><rect x="191" y="1" width="340" height="40" rx="8" /><text x="361" y="22">checkout service</text></g>
    <g class="node node--muted"><rect x="571" y="1" width="150" height="40" rx="8" /><text x="646" y="22">responses</text></g>
    <g class="node node--ok"><rect x="1" y="101" width="150" height="40" rx="8" /><text x="76" y="122">traffic</text></g>
    <g class="node node--ok"><rect x="191" y="101" width="150" height="40" rx="8" /><text x="266" y="122">latency</text></g>
    <g class="node node--ok"><rect x="381" y="101" width="150" height="40" rx="8" /><text x="456" y="122">saturation</text></g>
    <g class="node node--ok"><rect x="571" y="101" width="150" height="40" rx="8" /><text x="646" y="122">errors</text></g>
    <path class="edge" d="M151 21H191" marker-end="url(#o0305-arrow)" />
    <path class="edge" d="M531 21H571" marker-end="url(#o0305-arrow)" />
    <path class="edge" d="M76 101V41" marker-end="url(#o0305-arrow)" />
    <path class="edge" d="M266 101V41" marker-end="url(#o0305-arrow)" />
    <path class="edge" d="M456 101V41" marker-end="url(#o0305-arrow)" />
    <path class="edge" d="M646 101V41" marker-end="url(#o0305-arrow)" />
  </svg>
  <figcaption>Each golden signal watches one spot on the request path</figcaption>
</figure>

| Signal | Question | One-line meaning |
|---|---|---|
| **Latency** | how long does a request take? | time to serve, successes and failures apart |
| **Traffic** | how much demand is there? | requests per second, or the nearest equivalent |
| **Errors** | how many requests fail? | explicit, implicit and by policy |
| **Saturation** | how full is the service? | the most constrained resource, and how close to the limit |

The queries below assume the OpenTelemetry HTTP metric `http.server.request.duration`, which Prometheus stores as `http_server_request_duration_seconds` with `_bucket`, `_sum` and `_count` series. If you use a Prometheus client library the names differ (often `http_request_duration_seconds`): keep the shape, change the name.

## Traffic

Count requests per second. Pick the unit users would recognise: requests for an API, messages for a queue consumer, concurrent sessions for streaming.

```promql
sum by (job) (rate(http_server_request_duration_seconds_count[5m]))
```

Break it down by `http_route`, never by raw URL (see [cardinality]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %})).

## Errors

An error is any request that did not do what the caller needed. Three kinds:

| Kind | Example | How to see it |
|---|---|---|
| Explicit | HTTP 500, gRPC `UNAVAILABLE` | status code label |
| Implicit | 200 with an empty or wrong body | an end-to-end probe or a business counter |
| By policy | answered after the promised 500 ms | compare against a latency bucket |

```promql
sum by (job) (rate(http_server_request_duration_seconds_count{http_response_status_code=~"5.."}[5m]))
/
sum by (job) (rate(http_server_request_duration_seconds_count[5m]))
```

Count 4xx errors with care: they are usually the caller's fault, so they belong on a dashboard, not in the pager rule. The "by policy" case, with a 0.5 s promise, needs a bucket boundary at `0.5`:

```promql
1 - (
  sum by (job) (rate(http_server_request_duration_seconds_bucket{le="0.5"}[5m]))
  /
  sum by (job) (rate(http_server_request_duration_seconds_count[5m]))
)
```

## Latency: split success from failure

A failure that returns in 2 ms drags the median down and makes the service look fast. Do not mix them. Measure the p99 of successful requests, and track failed ones separately. A slow error is worse than a fast one, so you want both lines.

```promql
histogram_quantile(0.99,
  sum by (job, le) (rate(http_server_request_duration_seconds_bucket{http_response_status_code!~"5.."}[5m])))
```

Why percentiles and not the mean is covered in [tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}) and in [Averages & percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}).

## Saturation

Saturation is "how close to the limit", for whichever resource limits you first. Most services need a mix:

| Resource | Query idea |
|---|---|
| in-flight work | `sum by (job) (http_server_active_requests)` against a known limit |
| CPU limit (containers) | `rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])` per pod |
| memory | `container_memory_working_set_bytes / on (namespace, pod, container) kube_pod_container_resource_limits{resource="memory"}` |
| disk | a forecast, see below |

Many systems slow down well before 100%, so choose a target (say 70% busy) and treat that as "full". A rising p99 is often the first sign of saturation. Resource-by-resource checks are in [USE and RED]({{ site.baseurl }}{% link _obs/03-06-red-and-use.md %}).

Disk is best as a forecast: "full in six hours" is early enough to act and quiet enough for a ticket.

```promql
predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[1h], 6 * 3600) < 0
```

## What to do with them

Show all four at the top of every service dashboard. Page on the symptom signals, errors and latency, and use traffic and saturation to explain. Turn them into targets with [SLIs and SLOs]({{ site.baseurl }}{% link _obs/02-01-sli-slo-sla.md %}).

> **Key idea:** measure latency (separately for successes and failures), traffic, errors and saturation on every user-facing service, and page mainly on the first three.

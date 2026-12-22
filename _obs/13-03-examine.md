---
title: "Examine"
order: 3
level: troubleshooting
summary: "The examine step with today's tools: from an SLO alert to a RED dashboard, an exemplar, a trace and the logs of one request."
topics: ["examine", "exemplars", "traceql", "logql"]
takeaways:
  - "Walk one path: RED board for where, exemplar for which request, trace for which span, logs for why."
  - "Split the SLI by route and by version to find where the errors are and whether a release started it."
  - "Exemplars need exemplar storage in Prometheus and a data source link to Tempo, and they only point to traces that were kept."
  - "Read a trace by total duration, then the span taking most of it; long spans off the critical path are not your problem."
  - "Logs help only if they carry the trace id; configure every link between data sources before the incident."
---

## One path, four hops

The book's *examine* step names three tools: metrics, logs and exposed state. Distributed tracing was a research topic then. Today you can walk one path from the page to the line of code, and each hop is a click in Grafana Explore or a dashboard.

<figure class="flow" style="--w: 685px">
  <svg viewBox="-2 -2 685 79" role="img" aria-label="The examine path: an SLO alert links to the RED dashboard, which shows the failing route. An exemplar on the latency graph opens one trace. The trace shows the slow span, and trace-to-logs shows the log lines of that request.">
    <defs><marker id="o1303-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M106 49H139" marker-end="url(#o1303-arrow)" />
    <text class="edge-label" x="123" y="16" >link</text>
    <path class="edge" d="M263 49H296" marker-end="url(#o1303-arrow)" />
    <text class="edge-label" x="280" y="16" >click star</text>
    <path class="edge" d="M438 49H471" marker-end="url(#o1303-arrow)" />
    <text class="edge-label" x="455" y="16" >open</text>
    <path class="edge" d="M586 49H619" marker-end="url(#o1303-arrow)" />
    <text class="edge-label" x="603" y="16" >span logs</text>
    <g class="node node--call"><rect x="1" y="24" width="105" height="50" rx="8" /><text x="53.5" y="43">SLO alert</text><text x="53.5" y="63">burn rate</text></g>
    <g class="node node--proc"><rect x="140" y="24" width="123" height="50" rx="8" /><text x="201.5" y="43">RED board</text><text x="201.5" y="63">which route</text></g>
    <g class="node node--proc"><rect x="297" y="24" width="141" height="50" rx="8" /><text x="367.5" y="43">exemplar</text><text x="367.5" y="63">one slow call</text></g>
    <g class="node node--proc"><rect x="472" y="24" width="114" height="50" rx="8" /><text x="529" y="43">trace</text><text x="529" y="63">which span</text></g>
    <g class="node node--ok"><rect x="620" y="24" width="60" height="50" rx="8" /><text x="650" y="43">logs</text><text x="650" y="63">why</text></g>
  </svg>
  <figcaption>Each hop narrows the question: is it bad, where, which request, which span, what did the code say</figcaption>
</figure>

The example is a `checkout` service with a 99.5% success SLO. The alert on the previous page just fired. Everything below uses the OpenTelemetry names from the [metrics model]({{ site.baseurl }}{% link _obs/04-03-metrics-model.md %}), so the histogram is `http_server_request_duration_seconds`.

## Hop 1: the RED board

An alert says *that* the budget burns. The [RED board]({{ site.baseurl }}{% link _obs/03-06-red-and-use.md %}) says *where*. Split the same SLI by the labels that point to a cause:

```promql
# errors per route
sum by (http_route) (rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))
/ sum by (http_route) (rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))

# p99 latency per route
histogram_quantile(0.99, sum by (http_route, le) (rate(http_server_request_duration_seconds_bucket{job="checkout"}[5m])))

# errors per version: did a release start it?
sum by (service_version)
  (rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))
/ sum by (service_version)
  (rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))
```

Say the first query shows one route, `POST /orders/{id}/pay`, at 9% errors, and the p99 of the same route jumped from 300 ms to 5 s. Now you have a symptom you can phrase: *the pay route is slow and failing*. Compare with the same hour a week ago using `offset 1w` before you decide it is abnormal. The `service_version` label comes from the resource attribute of the same name; see [semantic conventions]({{ site.baseurl }}{% link _obs/04-06-resources-and-semconv.md %}).

## Hop 2: an exemplar

An [exemplar]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}) is a trace id stored next to a histogram sample. It turns "p99 is 5 s" into "this request took 5 s". You need three things:

1. The app records exemplars, and the scrape or OTLP path keeps them (see [traces and spans]({{ site.baseurl }}{% link _obs/04-02-traces-and-spans.md %})).
2. Prometheus runs with `--enable-feature=exemplar-storage`.
3. The Prometheus data source in Grafana knows which data source holds the traces:

```yaml
apiVersion: 1
datasources:
  - name: Prometheus
    uid: prom
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    jsonData:
      exemplarTraceIdDestinations:
        - name: trace_id
          datasourceUid: tempo
```

In Explore, run the p99 query, switch **Exemplars** on in the query options, and hover over a star above the line. The popup shows the `trace_id` and a button that opens it in Tempo. Choose a star inside the bad window and above the line, not one on the baseline.

> **Note:** exemplars only point to traces that were kept. With tail sampling that keeps errors and slow traces, the bad window is covered; with a low head-sampling rate some buckets have none. See [sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %}).

## Hop 3: the trace

Tempo shows the trace as a waterfall. Read it in this order: the total duration, the span that takes most of it, then that span's attributes and events. Grafana darkens the spans on the *critical path*, the chain that sets the end-to-end time. A long span off that path is not your problem.

In our example the `POST /pay` client span of `checkout` lasts 5 s and ends in an error, while the `payments-gateway` span below it is short. The time is lost *between* the two services: a connection wait or a retry. That is a fact you can test.

No exemplar for your window? Search in Tempo with TraceQL. These are filters you can adapt:

```text
{ resource.service.name = "checkout" && status = error }
{ resource.service.name = "checkout" && span:name = "POST /orders/{id}/pay" && span:duration > 2s }
{ resource.service.name = "checkout" } >> { resource.service.name = "payments-gateway" && status = error }
```

The third query is structural: `>>` means "a descendant", so it finds checkout traces that contain a failing payments span. Tempo can also turn such queries into rates (TraceQL metrics); see the [TraceQL docs](https://grafana.com/docs/tempo/latest/traceql/).

## Hop 4: the logs of that request

Logs say *why* the span failed. A log line is useful here only if it carries the trace id (see [correlation]({{ site.baseurl }}{% link _obs/04-04-logs-model.md %}) in the logs model). The span view has a logs button that opens Loki with the right filter. It needs a link from Tempo to Loki:

```yaml
- name: Tempo
  uid: tempo
  type: tempo
  access: proxy
  url: http://tempo:3200
  jsonData:
    tracesToLogsV2:
      datasourceUid: loki
      spanStartTimeShift: "-5m"
      spanEndTimeShift: "5m"
      tags:
        - key: service.name
          value: service_name
      filterByTraceID: true
      filterBySpanID: false
```

By hand, the query is a label selector plus a filter on the trace id. OTLP log records keep the trace id as structured metadata, so no parser is needed. Check the exact field name in the log details of your Loki:

```logql
{service_name="checkout"} | trace_id="4bf92f3577b34da6a3ce929d0e0e4736"

sum by (level) (count_over_time({service_name="checkout"} | json | level="error" [5m]))
```

The first query shows the lines of one request. The second shows whether errors are a few lines or a flood. Going the other way, a Loki *derived field* with type **Label** and the regex `trace_id` adds a link from a log line to its trace.

## What else to look at

| Source | Use it for |
|---|---|
| Metrics | rates, ratios and trends over time; the first screen |
| Traces | the path and timing of one request across services |
| Logs | the reason, with the request's own words |
| Profiles | which function burns CPU or memory, see [Linux and BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}) |
| Exposed state | debug endpoints, a runtime log-level switch, a config dump; add them before you need them |

A runtime log-level switch is worth the effort: raise the level on one pod for ten minutes, collect the detail, drop it back. A debug level left on can itself slow the service, so treat it as a test (next modules).

> **Key idea:** walk one path from the alert to the evidence, RED board for where, exemplar for which request, trace for which span, logs for why, and make sure each link is configured before the incident.

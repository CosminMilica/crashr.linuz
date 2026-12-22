---
title: "Black-box, white-box"
order: 4
level: monitoring
summary: "Probe from outside to see what users see, instrument from inside to see why; use both, and know what each misses."
topics: ["blackbox", "synthetic probes", "instrumentation", "blackbox_exporter"]
takeaways:
  - "Black box says users are hurt now; white box says trouble is coming or hidden by retries."
  - "`blackbox_exporter` probes a target and returns `probe_success`, `probe_duration_seconds` and certificate expiry as metrics."
  - "Make probes honest: probe from outside your network and from several places, and hit a real path, not just `/health`."
  - "White-box data sees queues growing, pools filling and failures masked by retries."
  - "Measure on both server and client; the gap between them is the network, a proxy or a client library."
---

## Two viewpoints

| | Black box | White box |
|---|---|---|
| Looks at | behaviour from outside: "does the request work?" | the inside: counters, queues, logs, spans |
| Tells you | a problem is happening **now** | a problem is **coming**, or hidden by retries |
| Typical tools | synthetic probes, uptime checks, real-user monitoring | metrics from instrumentation, logs, traces |
| Blind spot | cannot see anything not yet failing; says nothing about why | can be healthy inside while users are cut off |

Use black box for a small, strict set of "is it up for users" checks. Use white box for everything else.

<figure class="flow" style="--w: 736px">
  <svg viewBox="-2 -2 736 145" role="img" aria-label="A blackbox_exporter probes the service from outside through the load balancer, while Prometheus scrapes the probe results and the service's own /metrics endpoint.">
    <defs><marker id="o0304-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="177" height="40" rx="8" /><text x="89.5" y="22">blackbox_exporter</text></g>
    <g class="node node--muted"><rect x="278" y="1" width="141" height="40" rx="8" /><text x="348.5" y="22">load balancer</text></g>
    <g class="node node--proc"><rect x="479" y="1" width="96" height="40" rx="8" /><text x="527" y="22">checkout</text></g>
    <g class="node node--muted"><rect x="635" y="1" width="96" height="40" rx="8" /><text x="683" y="22">database</text></g>
    <g class="node node--ok"><rect x="60" y="101" width="515" height="40" rx="8" /><text x="317.5" y="122">Prometheus</text></g>
    <path class="edge" d="M178 21H278" marker-end="url(#o0304-arrow)" />
    <text class="edge-label" x="228" y="13">HTTPS probe</text>
    <path class="edge" d="M419 21H479" marker-end="url(#o0304-arrow)" />
    <path class="edge" d="M575 21H635" marker-end="url(#o0304-arrow)" />
    <path class="edge" d="M119 101V41" marker-end="url(#o0304-arrow)" />
    <text class="edge-label" x="127" y="76" style="text-anchor:start">scrape probe_success</text>
    <path class="edge" d="M527 101V41" marker-end="url(#o0304-arrow)" />
    <text class="edge-label" x="535" y="76" style="text-anchor:start">scrape /metrics</text>
  </svg>
  <figcaption>Black box tests from outside, white box reads the service from inside</figcaption>
</figure>

## Black box: synthetic probes

A **synthetic probe** is a script or service that makes a request on a schedule and records success, status and time. With Prometheus the usual tool is `blackbox_exporter` (v0.30.0 at the time of writing): Prometheus asks the exporter to probe a target, and the exporter returns the result as metrics.

Define how to probe in the exporter's `modules`:

```yaml
modules:
  http_2xx:
    prober: http
    timeout: 5s
    http:
      method: GET
      fail_if_not_ssl: true
```

Then scrape it. The relabeling passes the target as a URL parameter and points the scrape at the exporter:

```yaml
scrape_configs:
  - job_name: blackbox-http
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets: ["https://shop.example.com/health"]
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox-exporter:9115
```

The useful series are `probe_success` (1 or 0), `probe_duration_seconds`, `probe_http_status_code` and `probe_ssl_earliest_cert_expiry`. Two alerts that need no tuning:

```yaml
groups:
  - name: probes
    rules:
      - alert: CheckoutProbeFailing
        expr: probe_success{job="blackbox-http"} == 0
        for: 3m
        labels: {severity: page}
      - alert: CertExpiresSoon
        expr: probe_ssl_earliest_cert_expiry{job="blackbox-http"} - time() < 14 * 86400
        for: 1h
        labels: {severity: ticket}
```

Relabeling is explained in [relabeling]({{ site.baseurl }}{% link _obs/07-07-relabeling.md %}) and the exporter in [exporters]({{ site.baseurl }}{% link _obs/07-08-exporters.md %}).

### Make probes honest

- **Probe from outside your network** at least once, or you test everything except the part that breaks (DNS, the CDN, the certificate chain).
- **Probe a real path**, not only `/health`. A health page that returns 200 while the database is down is a known trap. Prefer a read-only check that touches the dependencies.
- **Probe from more than one location** so one bad network path does not page you.
- Do not probe more often than you need. Every minute is usually enough for a 99.9% target.

## White box: instrumentation

White-box data comes from the service. It sees what a probe cannot:

- **imminent problems**: a queue growing, a pool nearly exhausted, a certificate that expires next week;
- **failures masked by retries**: users saw success, but the first attempt failed 30% of the time;
- **the inside of a slow request**: which dependency, which step.

The signals to expose are in the [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}); how to emit them is in [instrumenting apps]({{ site.baseurl }}{% link _obs/07-09-instrumenting-apps.md %}).

## Both sides of a call

For any service that is called by others, measure on the server **and** on the client. If the two disagree, the gap is the network, a proxy or a client library, and that is exactly the information you want. The server cannot count requests that never arrived.

> **Note:** real-user monitoring (browser and mobile SDKs) is a third black-box source and the only one that sees what a user's own network does to them. It needs its own privacy review: see [privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}).

> **Key idea:** use a few black-box probes to learn that users are hurt right now, and rich white-box metrics to learn why and to catch trouble before it reaches them.

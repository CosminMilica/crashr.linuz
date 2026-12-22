---
title: "Cheat sheet"
order: 9
level: otel-concepts
summary: "Section 4 on one page: signals, span fields, instruments, propagation headers, semantic conventions, OTLP and sampling."
topics: ["cheat sheet"]
---

## OpenTelemetry concepts on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-01-what-is-otel.md %}">What is OTel</a></h3>
    <dl>
      <dt>API / SDK</dt><dd>API in code and libraries; SDK configured by the app owner</dd>
      <dt>Collector</dt><dd>receive, process, export</dd>
      <dt>OTLP</dt><dd>one protocol for all signals</dd>
      <dt>semconv</dt><dd>shared attribute names, v1.46</dd>
      <dt>stable</dt><dd>traces, logs, baggage; metrics API; profiles in development</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-02-traces-and-spans.md %}">Traces and spans</a></h3>
    <dl>
      <dt>trace</dt><dd>spans sharing one <code>trace_id</code>, tree by parent id</dd>
      <dt>span kinds</dt><dd>SERVER, CLIENT, PRODUCER, CONSUMER, INTERNAL</dd>
      <dt>status</dt><dd>Unset (default), Error, Ok (rare)</dd>
      <dt>HTTP rule</dt><dd>4xx on SERVER stays Unset, 5xx is Error</dd>
      <dt>event</dt><dd>timestamped note, e.g. <code>exception</code></dd>
      <dt>link</dt><dd>relates spans across traces (batch, async)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-03-metrics-model.md %}">Metrics model</a></h3>
    <dl>
      <dt>Counter</dt><dd>only grows</dd>
      <dt>UpDownCounter</dt><dd>grows and shrinks</dd>
      <dt>Histogram</dt><dd>distribution, latency</dd>
      <dt>Gauge</dt><dd>current value; async kinds use callbacks</dd>
      <dt>temporality</dt><dd>cumulative (default) or delta</dd>
      <dt>cardinality</dt><dd>default limit 2000, overflow in <code>otel.metric.overflow</code></dd>
      <dt>exemplar</dt><dd>one measurement plus its trace id</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-04-logs-model.md %}">Logs model</a></h3>
    <dl>
      <dt>bridge</dt><dd>appender behind your existing logger</dd>
      <dt>severity</dt><dd>1-4 TRACE, 5-8 DEBUG, 9-12 INFO, 13-16 WARN, 17-20 ERROR, 21-24 FATAL</dd>
      <dt>correlation</dt><dd><code>trace_id</code> + <code>span_id</code> on the record</dd>
      <dt>event</dt><dd>log record with an <code>EventName</code></dd>
      <dt>old files</dt><dd>Collector <code>filelog</code> receiver</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-05-context-propagation.md %}">Context propagation</a></h3>
    <dl>
      <dt><code>traceparent</code></dt><dd><code>00-&lt;trace-id&gt;-&lt;parent-id&gt;-&lt;flags&gt;</code></dd>
      <dt>flags</dt><dd><code>01</code> = sampled</dd>
      <dt><code>tracestate</code></dt><dd>vendor <code>key=value</code> list</dd>
      <dt><code>baggage</code></dt><dd><code>baggage: k=v,k2=v2</code>, never secrets</dd>
      <dt>env</dt><dd><code>OTEL_PROPAGATORS=tracecontext,baggage</code></dd>
      <dt>edge</dt><dd>do not trust incoming context from outside</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-06-resources-and-semconv.md %}">Resources & semconv</a></h3>
    <dl>
      <dt>identity</dt><dd><code>service.name</code>, <code>service.version</code>, <code>service.instance.id</code></dd>
      <dt>env vars</dt><dd><code>OTEL_SERVICE_NAME</code>, <code>OTEL_RESOURCE_ATTRIBUTES</code></dd>
      <dt>HTTP</dt><dd><code>http.request.method</code>, <code>http.response.status_code</code>, <code>http.route</code>, <code>url.path</code></dd>
      <dt>DB</dt><dd><code>db.system.name</code>, <code>db.query.text</code>, <code>db.namespace</code></dd>
      <dt>opt in</dt><dd><code>OTEL_SEMCONV_STABILITY_OPT_IN=http/dup</code></dd>
      <dt>own names</dt><dd>your own namespace, lower-case dotted</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-07-otlp.md %}">OTLP</a></h3>
    <dl>
      <dt>ports</dt><dd>gRPC 4317, HTTP 4318</dd>
      <dt>HTTP paths</dt><dd><code>/v1/traces</code>, <code>/v1/metrics</code>, <code>/v1/logs</code></dd>
      <dt>protocol</dt><dd><code>OTEL_EXPORTER_OTLP_PROTOCOL=grpc &#124; http/protobuf &#124; http/json</code></dd>
      <dt>endpoint</dt><dd>base URL appends paths; per-signal URL is used as is</dd>
      <dt>compression</dt><dd><code>OTEL_EXPORTER_OTLP_COMPRESSION=gzip</code></dd>
      <dt>retry</dt><dd>UNAVAILABLE, 429, 502, 503, 504; never 400</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/04-08-sampling.md %}">Sampling</a></h3>
    <dl>
      <dt>default</dt><dd><code>parentbased_always_on</code></dd>
      <dt>10 % head</dt><dd><code>parentbased_traceidratio</code> + arg <code>0.1</code></dd>
      <dt>tail</dt><dd><code>tail_sampling</code> processor: errors, latency, baseline</dd>
      <dt>routing</dt><dd>same trace to same Collector (by trace id)</dd>
      <dt>metrics</dt><dd>compute RED before sampling, never from sampled traces</dd>
    </dl>
  </section>
</div>

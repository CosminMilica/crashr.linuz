---
title: "Cheat sheet"
order: 8
level: instrumentation
summary: "Section 5 on one page: agent commands, OBI settings, Python spans, metrics and logs calls, OTEL_* variables and Operator annotations."
topics: ["cheat sheet"]
---

## Instrumentation on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-01-zero-code.md %}">Zero-code agents</a></h3>
    <dl>
      <dt><code>opentelemetry-instrument python app.py</code></dt><dd>Python agent; first run <code>opentelemetry-bootstrap -a install</code></dd>
      <dt><code>-javaagent:/opt/opentelemetry-javaagent.jar</code></dt><dd>Java agent (Java 8+)</dd>
      <dt><code>node --require @opentelemetry/auto-instrumentations-node/register</code></dt><dd>Node.js</dd>
      <dt><code>OTEL_PYTHON_EXCLUDED_URLS</code></dt><dd>no spans for health checks</dd>
      <dt><code>OTEL_SEMCONV_STABILITY_OPT_IN=http</code></dt><dd>stable HTTP attribute names</dd>
      <dt><code>OTEL_TRACES_EXPORTER=console</code></dt><dd>local test, no network</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-02-ebpf-instrumentation.md %}">eBPF (OBI)</a></h3>
    <dl>
      <dt><code>otel/ebpf-instrument:v1.0.1</code></dt><dd>pin the tag; needs <code>pid: host</code> and privileges</dd>
      <dt><code>OTEL_EBPF_OPEN_PORT=8080</code></dt><dd>pick the process by listening port</dd>
      <dt><code>OTEL_EBPF_TRACE_PRINTER=text</code></dt><dd>print requests to stdout</dd>
      <dt><code>OTEL_EBPF_BPF_CONTEXT_PROPAGATION</code></dt><dd>off by default; <code>all</code>, <code>headers</code>, <code>tcp</code></dd>
      <dt>Needs</dt><dd>Linux 5.8+, BTF, amd64 or arm64</dd>
      <dt>Cannot</dt><dd>add business attributes or custom spans</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-03-manual-traces.md %}">Manual traces</a></h3>
    <dl>
      <dt><code>trace.get_tracer("name")</code></dt><dd>tracer from the global provider</dd>
      <dt><code>with tracer.start_as_current_span("x")</code></dt><dd>child of the current span</dd>
      <dt><code>span.set_attribute(k, v)</code></dt><dd>searchable detail</dd>
      <dt><code>span.record_exception(e)</code></dt><dd>exception event with stack trace</dd>
      <dt><code>span.set_status(Status(StatusCode.ERROR))</code></dt><dd>mark failure; leave success unset</dd>
      <dt><code>provider.shutdown()</code></dt><dd>flush the last batch</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-04-manual-metrics.md %}">Manual metrics</a></h3>
    <dl>
      <dt><code>create_counter</code></dt><dd>only goes up; <code>.add(1, attrs)</code></dd>
      <dt><code>create_up_down_counter</code></dt><dd>in-flight, queue length</dd>
      <dt><code>create_histogram</code></dt><dd>durations and sizes; <code>.record(v, attrs)</code></dd>
      <dt><code>create_observable_gauge</code></dt><dd>read on demand via callback</dd>
      <dt><code>View(...)</code></dt><dd>buckets, <code>attribute_keys</code>, <code>DropAggregation()</code></dd>
      <dt>Attributes</dt><dd>short bounded lists, never user IDs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-05-logs-bridge.md %}">Logs bridge</a></h3>
    <dl>
      <dt><code>opentelemetry.sdk.logs</code></dt><dd>SDK 1.46 module (<code>_logs</code> deprecated)</dd>
      <dt><code>instrumentation.logging.handler.LoggingHandler</code></dt><dd>Python handler, exports over OTLP</dd>
      <dt><code>LoggingInstrumentor().instrument(inject_trace_context=True)</code></dt><dd>IDs on every record</dd>
      <dt><code>OTEL_PYTHON_LOG_CORRELATION=true</code></dt><dd>agent: IDs in the log format</dd>
      <dt>Java</dt><dd><code>opentelemetry-logback-appender-1.0</code> and <code>-mdc-1.0</code></dd>
      <dt>Rule</dt><dd>every line carries trace and span ID</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-06-sdk-configuration.md %}">SDK configuration</a></h3>
    <dl>
      <dt><code>OTEL_SERVICE_NAME</code></dt><dd>always set</dd>
      <dt><code>OTEL_RESOURCE_ATTRIBUTES</code></dt><dd><code>service.version=…,deployment.environment.name=…</code></dd>
      <dt><code>OTEL_EXPORTER_OTLP_ENDPOINT</code></dt><dd>base URL; HTTP adds <code>/v1/traces</code></dd>
      <dt><code>OTEL_EXPORTER_OTLP_PROTOCOL</code></dt><dd><code>grpc</code> (4317) or <code>http/protobuf</code> (4318)</dd>
      <dt><code>OTEL_TRACES_SAMPLER=parentbased_traceidratio</code></dt><dd>with <code>OTEL_TRACES_SAMPLER_ARG=0.1</code></dd>
      <dt><code>OTEL_CONFIG_FILE</code></dt><dd>declarative YAML; env ignored except <code>${VAR}</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/05-07-kubernetes-operator.md %}">Operator injection</a></h3>
    <dl>
      <dt><code>kind: Instrumentation</code></dt><dd>exporter, propagators, sampler, per-language env</dd>
      <dt><code>inject-python: "true"</code></dt><dd>on the pod template; also java, nodejs, dotnet, go, sdk</dd>
      <dt><code>container-names</code></dt><dd>choose containers in multi-container pods</dd>
      <dt>Ports</dt><dd>Python and Java 4318 HTTP; Node.js 4317 gRPC</dd>
      <dt><code>kind: OpenTelemetryCollector</code></dt><dd><code>mode:</code> deployment, daemonset, statefulset, sidecar</dd>
      <dt>After changes</dt><dd>restart the workload</dd>
    </dl>
  </section>
</div>

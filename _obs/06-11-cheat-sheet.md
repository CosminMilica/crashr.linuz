---
title: "Cheat sheet"
order: 11
level: collector
summary: "Section 6 on one page: components, config, deployment, processors, OTTL, sampling, connectors, Kubernetes and self-monitoring."
topics: ["cheat sheet"]
---

## The Collector on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-01-collector-architecture.md %}">Architecture</a></h3>
    <dl>
      <dt>receiver</dt><dd>data in: <code>otlp</code>, <code>prometheus</code>, <code>filelog</code></dd>
      <dt>processor</dt><dd>change or drop, in list order</dd>
      <dt>exporter</dt><dd>data out: <code>otlp_grpc</code>, <code>otlp_http</code></dd>
      <dt>connector</dt><dd>exporter of one pipeline, receiver of the next</dd>
      <dt>extension</dt><dd>helpers: <code>health_check</code>, <code>zpages</code></dd>
      <dt><code>otelcol-contrib components</code></dt><dd>list components and stability</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-02-pipelines.md %}">Pipelines</a></h3>
    <dl>
      <dt><code>type/name</code></dt><dd>second instance, e.g. <code>otlp_grpc/archive</code></dd>
      <dt><code>service.pipelines</code></dt><dd>the only place that enables components</dd>
      <dt><code>${env:X:-default}</code></dt><dd>env var with default</dd>
      <dt><code>$$</code></dt><dd>literal dollar</dd>
      <dt><code>--config</code> twice</dt><dd>files are merged in order</dd>
      <dt><code>validate --config=f</code></dt><dd>check before deploy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-03-deployment-patterns.md %}">Deployment</a></h3>
    <dl>
      <dt>agent</dt><dd>DaemonSet or sidecar; enrich near the source</dd>
      <dt>gateway</dt><dd>shared Deployment; central policy</dd>
      <dt>gRPC</dt><dd>needs an L7 balancer, or use HTTP 4318</dd>
      <dt>tier 1</dt><dd><code>load_balancing</code>, <code>routing_key: traceID</code></dd>
      <dt>tier 2</dt><dd>stateful: <code>tail_sampling</code>, span metrics</dd>
      <dt>resolver</dt><dd><code>dns</code> on a headless Service</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-04-core-processors.md %}">Processors</a></h3>
    <dl>
      <dt>order</dt><dd>limit, enrich, drop, rewrite, sample</dd>
      <dt><code>memory_limiter</code></dt><dd>first; <code>check_interval: 1s</code>, <code>limit_percentage</code></dd>
      <dt><code>GOMEMLIMIT</code></dt><dd>about 80% of the container limit</dd>
      <dt><code>filter</code></dt><dd>true condition means drop</dd>
      <dt><code>batch</code></dt><dd>deprecated; use <code>sending_queue.batch</code></dd>
      <dt>queue size</dt><dd>count in <code>items</code> after batching moves</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-05-ottl-transform.md %}">OTTL</a></h3>
    <dl>
      <dt>statement</dt><dd><code>func(path, value) where cond</code></dd>
      <dt>paths</dt><dd><code>span.</code>, <code>log.</code>, <code>datapoint.</code>, <code>resource.</code></dd>
      <dt><code>delete_key</code></dt><dd>remove an attribute</dd>
      <dt><code>replace_pattern</code></dt><dd>mask part of a value</dd>
      <dt><code>SHA256(v)</code></dt><dd>pseudonymise</dd>
      <dt><code>error_mode</code></dt><dd><code>ignore</code> default; <code>propagate</code> drops the payload</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-06-tail-sampling.md %}">Tail sampling</a></h3>
    <dl>
      <dt><code>decision_wait</code></dt><dd>how long a trace waits (30s default)</dd>
      <dt><code>num_traces</code></dt><dd>traces held; oldest evicted first</dd>
      <dt>verdict</dt><dd><code>drop</code> wins, else any sample keeps</dd>
      <dt>policies</dt><dd><code>status_code</code>, <code>latency</code>, <code>probabilistic</code>, <code>ottl_condition</code></dd>
      <dt>needs</dt><dd>whole trace on one instance</dd>
      <dt>watch</dt><dd><code>sampling_trace_dropped_too_early</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-07-connectors.md %}">Connectors</a></h3>
    <dl>
      <dt><code>span_metrics</code></dt><dd>traces to RED metrics; run before sampling</dd>
      <dt><code>count</code></dt><dd>count matching items; conditions are ORed</dd>
      <dt><code>routing</code></dt><dd><code>table</code> + <code>default_pipelines</code></dd>
      <dt><code>forward</code></dt><dd>merge pipelines</dd>
      <dt>cardinality</dt><dd>cap with <code>aggregation_cardinality_limit</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-08-collector-on-kubernetes.md %}">Kubernetes</a></h3>
    <dl>
      <dt>Helm <code>mode</code></dt><dd><code>daemonset</code>, <code>deployment</code>, <code>statefulset</code></dd>
      <dt>presets</dt><dd><code>kubernetesAttributes</code>, <code>logsCollection</code>, <code>hostMetrics</code></dd>
      <dt>cluster receivers</dt><dd>one replica only</dd>
      <dt>Operator CR</dt><dd><code>opentelemetry.io/v1beta1</code> <code>OpenTelemetryCollector</code></dd>
      <dt>RBAC</dt><dd>get, list, watch on pods, namespaces, nodes, replicasets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-09-collector-self-monitoring.md %}">Self-monitoring</a></h3>
    <dl>
      <dt>port</dt><dd><code>8888</code> metrics, <code>13133</code> health</dd>
      <dt><code>refused_spans</code></dt><dd>pipeline said no</dd>
      <dt><code>enqueue_failed_spans</code></dt><dd>queue full, data lost</dd>
      <dt><code>send_failed_spans</code></dt><dd>backend problem</dd>
      <dt><code>queue_size / queue_capacity</code></dt><dd>alert near 70%</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/06-10-custom-distributions.md %}">Custom builds</a></h3>
    <dl>
      <dt><code>ocb --config f</code></dt><dd>build a distribution</dd>
      <dt><code>--skip-compilation</code></dt><dd>generate sources only</dd>
      <dt><code>gomod</code></dt><dd>module and version per component</dd>
      <dt>versions</dt><dd>stable parts are <code>v1.x</code>, the rest <code>v0.N</code></dd>
      <dt>upgrade</dt><dd>move all modules together</dd>
    </dl>
  </section>
</div>

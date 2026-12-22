---
title: "Cheat sheet"
order: 10
level: lgtm
summary: "Section 11 on one page: Alloy, Loki, LogQL, Tempo, TraceQL, Mimir, profiles, correlation and Kubernetes charts."
topics: ["cheat sheet"]
---

## Logs, traces and profiles on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-01-alloy.md %}">Alloy</a></h3>
    <dl>
      <dt><code>alloy run f.alloy</code></dt><dd>start; UI on 127.0.0.1:12345</dd>
      <dt><code>alloy fmt / validate f</code></dt><dd>format / load without running</dd>
      <dt><code>alloy convert --source-format=promtail</code></dt><dd>also static, prometheus, otelcol</dd>
      <dt><code>forward_to = [x.y.receiver]</code></dt><dd>send data to the next component</dd>
      <dt><code>x.y.output / .targets</code></dt><dd>read what a component exports</dd>
      <dt><code>loki.source.* / prometheus.scrape</code></dt><dd>logs in / metrics in</dd>
      <dt><code>Agent EOL 2025-11-01, Promtail EOL 2026-03-02</code></dt><dd>migrate to Alloy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-02-loki.md %}">Loki</a></h3>
    <dl>
      <dt><code>{a="b"}</code></dt><dd>stream = unique label set</dd>
      <dt><code>labels</code></dt><dd>few, stable, bounded (10-15 at most)</dd>
      <dt><code>structured metadata</code></dt><dd>trace_id, pod: not indexed</dd>
      <dt><code>limits_config.allow_structured_metadata</code></dt><dd>needs tsdb + schema v13</dd>
      <dt><code>compactor.retention_enabled: true</code></dt><dd>off by default: logs kept forever</dd>
      <dt><code>limits_config.retention_stream</code></dt><dd>label matchers only, at least 24h</dd>
      <dt><code>tenant</code></dt><dd>X-Scope-OrgID header</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-03-logql.md %}">LogQL</a></h3>
    <dl>
      <dt><code>{a="b"}</code></dt><dd>stream selector (uses the index)</dd>
      <dt><code>&#124;= != &#124;~ !~</code></dt><dd>line filters, put them first</dd>
      <dt><code>&#124; logfmt &#124; json &#124; pattern</code></dt><dd>parsers</dd>
      <dt><code>&#124; status &gt;= 500</code></dt><dd>label filter, typed values</dd>
      <dt><code>&#124; __error__=""</code></dt><dd>drop unparsable lines</dd>
      <dt><code>rate(q [5m]), count_over_time</code></dt><dd>lines to numbers</dd>
      <dt><code>&#124; unwrap duration(d)</code></dt><dd>value for quantile_over_time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-04-tempo.md %}">Tempo</a></h3>
    <dl>
      <dt><code>distributor, live-store, block-builder</code></dt><dd>write path pieces (Tempo 3)</dd>
      <dt><code>Kafka-compatible queue</code></dt><dd>WAL, RF1; not needed in monolithic mode</dd>
      <dt><code>-target=all</code></dt><dd>monolithic mode</dd>
      <dt><code>metrics_generator</code></dt><dd>span-metrics, service-graphs, host-info</dd>
      <dt><code>traces_spanmetrics_calls_total</code></dt><dd>span-metrics RED series</dd>
      <dt><code>serviceMap.datasourceUid</code></dt><dd>points Grafana to the metrics</dd>
      <dt><code>local-blocks</code></dt><dd>removed in 3.0</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-05-traceql.md %}">TraceQL</a></h3>
    <dl>
      <dt><code>{ span.http.route = "/x" }</code></dt><dd>span attribute</dd>
      <dt><code>{ resource.service.name = "a" }</code></dt><dd>resource attribute</dd>
      <dt><code>span:status, span:duration, trace:duration</code></dt><dd>intrinsics</dd>
      <dt><code>{A} &gt; {B}  /  {A} &gt;&gt; {B}</code></dt><dd>child / descendant</dd>
      <dt><code>{A} ~ {B}</code></dt><dd>sibling</dd>
      <dt><code>&#124; count() &gt; 2</code></dt><dd>one aggregate per pipe stage</dd>
      <dt><code>&#124; rate() by (x)</code></dt><dd>TraceQL metrics (GA in Tempo 3)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-06-mimir.md %}">Mimir</a></h3>
    <dl>
      <dt><code>/api/v1/push</code></dt><dd>remote write endpoint</dd>
      <dt><code>/prometheus</code></dt><dd>query API prefix</dd>
      <dt><code>X-Scope-OrgID: team-a</code></dt><dd>tenant; a proxy must set it</dd>
      <dt><code>-auth.multitenancy-enabled=false</code></dt><dd>single tenant "anonymous"</dd>
      <dt><code>compactor_blocks_retention_period</code></dt><dd>retention, off by default</dd>
      <dt><code>ingest storage vs classic</code></dt><dd>Kafka-based (preferred) vs ingesters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-07-pyroscope.md %}">Profiles</a></h3>
    <dl>
      <dt><code>pyroscope.scrape</code></dt><dd>pull pprof (Go)</dd>
      <dt><code>pyroscope.ebpf</code></dt><dd>per-node CPU profiles, no code change</dd>
      <dt><code>pyroscope.receive_http</code></dt><dd>SDKs push to Alloy</dd>
      <dt><code>pyroscope.write</code></dt><dd>send to Pyroscope</dd>
      <dt><code>span_id, trace_id</code></dt><dd>labels that make a span profile</dd>
      <dt><code>pyroscope.profile.id</code></dt><dd>span attribute that links to the profile</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-08-correlation.md %}">Correlation</a></h3>
    <dl>
      <dt><code>exemplarTraceIdDestinations</code></dt><dd>metric to trace</dd>
      <dt><code>--enable-feature=exemplar-storage</code></dt><dd>Prometheus exemplars</dd>
      <dt><code>derivedFields.matcherRegex</code></dt><dd>logs to trace</dd>
      <dt><code>tracesToLogsV2</code></dt><dd>trace to logs; tags map service.name to service_name</dd>
      <dt><code>tracesToMetrics, tracesToProfiles</code></dt><dd>trace to metrics, profiles</dd>
      <dt><code>Administration, Correlations</code></dt><dd>custom query or URL links</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/11-09-kubernetes-monitoring.md %}">Kubernetes</a></h3>
    <dl>
      <dt><code>kube-prometheus-stack</code></dt><dd>Operator, Prometheus, Alertmanager, Grafana</dd>
      <dt><code>ServiceMonitor, PodMonitor, PrometheusRule</code></dt><dd>CRDs for targets and rules</dd>
      <dt><code>k8s-monitoring</code></dt><dd>destinations + features + collectors</dd>
      <dt><code>clusterMetrics, podLogsViaLoki</code></dt><dd>common features</dd>
      <dt><code>kube-state-metrics, node_exporter, cAdvisor</code></dt><dd>objects, nodes, containers</dd>
      <dt><code>CRDs</code></dt><dd>not removed on uninstall, not updated on upgrade</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 12
level: prometheus
summary: "Section 7 on one page: Prometheus configuration, types, discovery, relabeling and scaling."
topics: ["cheat sheet"]
---

## Prometheus on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-01-prometheus-architecture.md %}">Architecture</a></h3>
    <dl>
      <dt><code>scrape</code></dt><dd>pull /metrics on a timer</dd>
      <dt><code>TSDB</code></dt><dd>local, 2h blocks + WAL, 15d default</dd>
      <dt><code>9090 / 9093</code></dt><dd>Prometheus / Alertmanager</dd>
      <dt><code>promtool check config</code></dt><dd>validate config and rules</dd>
      <dt><code>POST /-/reload</code></dt><dd>needs --web.enable-lifecycle</dd>
      <dt><code>up</code></dt><dd>1 if the last scrape worked</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-02-data-model.md %}">Data model</a></h3>
    <dl>
      <dt><code>name{l="v"}</code></dt><dd>one series per label set</dd>
      <dt><code>__name__</code></dt><dd>the metric name label</dd>
      <dt><code>"a.b"</code></dt><dd>quote non-classic names in PromQL</dd>
      <dt><code>__x</code></dt><dd>internal labels, dropped</dd>
      <dt><code>a:b:c</code></dt><dd>colons only in recording rules</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-03-metric-types.md %}">Metric types</a></h3>
    <dl>
      <dt><code>counter</code></dt><dd>only up; use rate()</dd>
      <dt><code>gauge</code></dt><dd>up and down; read as is</dd>
      <dt><code>histogram</code></dt><dd>_bucket{le}, _sum, _count</dd>
      <dt><code>summary</code></dt><dd>quantiles; do not average</dd>
      <dt><code>scrape_protocols</code></dt><dd>text, OpenMetrics, protobuf</dd>
      <dt><code>fallback_scrape_protocol</code></dt><dd>for targets without Content-Type</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-04-native-histograms.md %}">Native histograms</a></h3>
    <dl>
      <dt><code>scrape_native_histograms</code></dt><dd>true to enable, off by default</dd>
      <dt><code>NHCB</code></dt><dd>classic buckets converted to one series</dd>
      <dt><code>always_scrape_classic_histograms</code></dt><dd>keep _bucket during migration</dd>
      <dt><code>histogram_quantile(q, rate(m[5m]))</code></dt><dd>no le, no _bucket</dd>
      <dt><code>send_native_histograms</code></dt><dd>for remote write</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-05-scraping.md %}">Scraping</a></h3>
    <dl>
      <dt><code>scrape_interval</code></dt><dd>default 1m</dd>
      <dt><code>scrape_timeout</code></dt><dd>default 10s, at most interval</dd>
      <dt><code>honor_labels</code></dt><dd>true for Pushgateway and federation</dd>
      <dt><code>sample_limit</code></dt><dd>fail scrapes above N samples</dd>
      <dt><code>scrape_samples_scraped</code></dt><dd>size of each scrape</dd>
      <dt><code>absent(up{job="x"})</code></dt><dd>job vanished</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-06-service-discovery.md %}">Discovery</a></h3>
    <dl>
      <dt><code>kubernetes_sd_configs</code></dt><dd>roles: node, pod, service, endpoints</dd>
      <dt><code>file_sd_configs</code></dt><dd>YAML or JSON files</dd>
      <dt><code>http_sd_configs</code></dt><dd>JSON from a URL</dd>
      <dt><code>ServiceMonitor</code></dt><dd>pods behind a Service</dd>
      <dt><code>PodMonitor</code></dt><dd>pods directly</dd>
      <dt><code>serviceMonitorSelector</code></dt><dd>which monitors a Prometheus loads</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-07-relabeling.md %}">Relabeling</a></h3>
    <dl>
      <dt><code>relabel_configs</code></dt><dd>before scrape: targets</dd>
      <dt><code>metric_relabel_configs</code></dt><dd>after scrape: series</dd>
      <dt><code>keep / drop</code></dt><dd>by regex on source_labels</dd>
      <dt><code>labelmap</code></dt><dd>copy labels by name pattern</dd>
      <dt><code>hashmod</code></dt><dd>shard targets</dd>
      <dt><code>regex</code></dt><dd>anchored at both ends</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-08-exporters.md %}">Exporters</a></h3>
    <dl>
      <dt><code>node_exporter</code></dt><dd>host metrics, :9100</dd>
      <dt><code>blackbox_exporter</code></dt><dd>probes via /probe, :9115</dd>
      <dt><code>pushgateway</code></dt><dd>batch jobs only, :9091</dd>
      <dt><code>kube-state-metrics</code></dt><dd>object state, :8080</dd>
      <dt><code>probe_success</code></dt><dd>1 if the probe passed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-09-instrumenting-apps.md %}">Instrumenting</a></h3>
    <dl>
      <dt><code>prefix_thing_unit_total</code></dt><dd>naming shape</dd>
      <dt><code>_seconds, _bytes</code></dt><dd>base units only</dd>
      <dt><code>labels</code></dt><dd>bounded values, no ids</dd>
      <dt><code>cardinality</code></dt><dd>under 10 per metric is typical</dd>
      <dt><code>last_success_timestamp_seconds</code></dt><dd>for batch jobs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %}">OTLP ingestion</a></h3>
    <dl>
      <dt><code>--web.enable-otlp-receiver</code></dt><dd>enable the receiver</dd>
      <dt><code>/api/v1/otlp/v1/metrics</code></dt><dd>HTTP protobuf only</dd>
      <dt><code>promote_resource_attributes</code></dt><dd>resource attr to label</dd>
      <dt><code>target_info</code></dt><dd>other resource attributes</dd>
      <dt><code>translation_strategy</code></dt><dd>how names are mapped</dd>
      <dt><code>otlp-native-delta-ingestion</code></dt><dd>experimental delta flag</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %}">Scale and storage</a></h3>
    <dl>
      <dt><code>--agent</code></dt><dd>scrape and forward only</dd>
      <dt><code>remote_write</code></dt><dd>stream to Mimir, Thanos receive</dd>
      <dt><code>external_labels</code></dt><dd>identify the server and replica</dd>
      <dt><code>/federate</code></dt><dd>aggregates only</dd>
      <dt><code>retention.time</code></dt><dd>15d default</dd>
      <dt><code>retention.size</code></dt><dd>at most 80-85% of disk</dd>
    </dl>
  </section>
</div>

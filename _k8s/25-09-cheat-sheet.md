---
title: "Cheat sheet"
order: 9
level: observability
summary: "Container logs, log pipelines, system logs, metrics endpoints, metric stability, kube-state-metrics, PSI and traces on one page."
topics: ["kubectl logs", "/metrics", "kube-state-metrics", "OTLP"]
---

## Logs, metrics & traces on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-01-three-signals.md %}">Three signals</a></h3>
    <dl>
      <dt>log</dt><dd>what happened, one event per line</dd>
      <dt>metric</dt><dd>a number over time: how much, how fast, trend</dd>
      <dt>trace</dt><dd>timed spans of one request: where the time went</dd>
      <dt>storage</dt><dd>Kubernetes emits all three and stores none</dd>
      <dt>collection</dt><dd>logs tailed, metrics pulled, spans pushed</dd>
      <dt>audit log</dt><dd>API request record: see the container security course</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-02-container-logs.md %}">Container logs</a></h3>
    <dl>
      <dt>contract</dt><dd>write to stdout and stderr only</dd>
      <dt>file</dt><dd><code>/var/log/pods</code> on the node, rotated by the kubelet</dd>
      <dt>read</dt><dd><code>kubectl logs POD -c NAME</code>, <code>-f</code>, <code>--tail</code>, <code>--since</code></dd>
      <dt>crash loop</dt><dd><code>kubectl logs --previous</code></dd>
      <dt>rotation</dt><dd><code>containerLogMaxSize</code> 10Mi, <code>containerLogMaxFiles</code> 5</dd>
      <dt>lost when</dt><dd>the Pod is evicted or deleted, or the node dies</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-03-log-pipelines.md %}">Log pipelines</a></h3>
    <dl>
      <dt>node agent</dt><dd>a DaemonSet that tails files and ships them: the default</dd>
      <dt>streaming sidecar</dt><dd>tails a file and prints to its own stdout</dd>
      <dt>sidecar agent</dt><dd>full agent per Pod: costly, hidden from <code>kubectl logs</code></dd>
      <dt>direct push</dt><dd>the app talks to the backend: outside Kubernetes</dd>
      <dt>single file</dt><dd>point it at <code>/dev/stdout</code> instead of a sidecar</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-04-system-logs.md %}">System logs</a></h3>
    <dl>
      <dt>kubelet, runtime</dt><dd>journald, or <code>/var/log</code></dd>
      <dt>control plane</dt><dd><code>.log</code> files in <code>/var/log</code></dd>
      <dt>output</dt><dd>always stderr; redirect with the shell, systemd or <code>kube-log-runner</code></dd>
      <dt>formats</dt><dd>klog text, structured (beta), JSON (alpha)</dd>
      <dt>verbosity</dt><dd>raise only to debug</dd>
      <dt>node log query</dt><dd>via the node <code>proxy</code> path; needs <code>enableSystemLogHandler</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-05-scraping-metrics.md %}">Scraping metrics</a></h3>
    <dl>
      <dt>endpoint</dt><dd><code>/metrics</code> on apiserver, scheduler, controller manager, proxy, kubelet</dd>
      <dt>kubelet extras</dt><dd><code>/metrics/cadvisor</code>, <code>/metrics/resource</code>, <code>/metrics/probes</code></dd>
      <dt>RBAC</dt><dd>ClusterRole with <code>nonResourceURLs: ["/metrics"]</code>, verb <code>get</code></dd>
      <dt>scheduler</dt><dd><code>/metrics/resources</code>: Pod requests and limits</dd>
      <dt>Metrics API</dt><dd>needs Metrics Server; feeds <code>kubectl top</code> and autoscalers</dd>
      <dt>types</dt><dd>counter (rate it), gauge, histogram</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-06-metric-lifecycle.md %}">Metric lifecycle</a></h3>
    <dl>
      <dt>stages</dt><dd>alpha, beta, stable, deprecated, hidden, deleted</dd>
      <dt>stable</dt><dd>name and type frozen: build alerts on these</dd>
      <dt>deprecated</dt><dd><code>HELP</code> text says "Deprecated since"</dd>
      <dt>hidden after</dt><dd>stable: 3 releases or 9 months at least; beta: 1 release or 4 months at least</dd>
      <dt>bring back</dt><dd><code>--show-hidden-metrics-for-version=</code> previous minor</dd>
      <dt>cut cost</dt><dd><code>--disabled-metrics</code>, <code>--allow-metric-labels</code> (alpha)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-07-state-and-pressure.md %}">State &amp; pressure</a></h3>
    <dl>
      <dt>kube-state-metrics</dt><dd>add-on: object state as series, e.g. <code>kube_pod_status_ready</code></dd>
      <dt>alert shape</dt><dd>query + <code>for:</code> so one bad scrape does not page</dd>
      <dt>PSI</dt><dd>stable since v1.36; kernel 4.20+, cgroup v2</dd>
      <dt>some / full</dt><dd>one task stalled / all non-idle tasks stalled</dd>
      <dt>avg10 vs avg300</dt><dd>spike versus sustained contention</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/25-08-traces.md %}">Traces</a></h3>
    <dl>
      <dt>protocol</dt><dd>OTLP over gRPC, default <code>localhost:4317</code></dd>
      <dt>apiserver</dt><dd><code>--tracing-config-file</code> with a <code>TracingConfiguration</code></dd>
      <dt>kubelet</dt><dd><code>tracing:</code> in <code>KubeletConfiguration</code></dd>
      <dt>sampling</dt><dd><code>samplingRatePerMillion</code>: 100 is 1 in 10 000</dd>
      <dt>collector</dt><dd>optional: sample, redact, route to the backend</dd>
      <dt>stability</dt><dd>feature stable since v1.34; span names can change</dd>
    </dl>
  </section>
</div>

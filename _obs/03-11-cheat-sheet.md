---
title: "Cheat sheet"
order: 11
level: monitoring
summary: "Section 3 on one page: vocabulary, signals, queries and rules of thumb for deciding what to monitor."
topics: ["cheat sheet"]
---

## What to monitor on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-01-monitoring-vocabulary.md %}">Vocabulary</a></h3>
    <dl>
      <dt>monitoring</dt><dd>planned questions, numbers over time</dd>
      <dt>observability</dt><dd>answer new questions without new code</dd>
      <dt>signals</dt><dd>metrics, logs, traces, profiles</dd>
      <dt>page / ticket</dt><dd>wake a human now / look in work hours</dd>
      <dt>white / black box</dt><dd>from inside / from outside</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-02-why-monitor.md %}">Why monitor</a></h3>
    <dl>
      <dt>five jobs</dt><dd>alert, dashboard, ad hoc, trend, compare</dd>
      <dt>page rule</dt><dd>only if a human must act now</dd>
      <dt>staleness</dt><dd>old data means a late page</dd>
      <dt>no staring</dt><dd>if you watch a graph, alert on it</dd>
      <dt>keep simple</dt><dd>paging rules you can explain in a sentence</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %}">Symptoms and causes</a></h3>
    <dl>
      <dt>symptom</dt><dd>what users feel: page on it</dd>
      <dt>cause</dt><dd>why: dashboard, or ticket if soon</dd>
      <dt>exception</dt><dd>forecasts, such as "disk full in 6 h"</dd>
      <dt>layers</dt><dd>my symptom is your cause</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %}">Black and white box</a></h3>
    <dl>
      <dt><code>probe_success</code></dt><dd>1 if the probe worked</dd>
      <dt><code>probe_ssl_earliest_cert_expiry</code></dt><dd>alert at 14 days</dd>
      <dt><code>/probe</code></dt><dd>blackbox_exporter path, with <code>module</code> and <code>target</code></dd>
      <dt>probe from outside</dt><dd>and from more than one place</dd>
      <dt>white box</dt><dd>sees imminent problems and retries</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}">Golden signals</a></h3>
    <dl>
      <dt>traffic</dt><dd><code>sum(rate(..._count[5m]))</code></dd>
      <dt>errors</dt><dd>5xx rate divided by total rate</dd>
      <dt>latency</dt><dd><code>histogram_quantile</code>, successes apart from errors</dd>
      <dt>saturation</dt><dd>CPU throttling, memory vs limit, queue, forecast</dd>
      <dt>error by policy</dt><dd>slower than the promise counts as bad</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-06-red-and-use.md %}">RED and USE</a></h3>
    <dl>
      <dt>RED</dt><dd>rate, errors, duration per service</dd>
      <dt>USE</dt><dd>utilization, saturation, errors per resource</dd>
      <dt>alert on</dt><dd>RED; diagnose with USE</dd>
      <dt>layout</dt><dd>one row per service, in call order</dd>
      <dt>PSI</dt><dd><code>node_pressure_*_waiting_seconds_total</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}">Tail latency</a></h3>
    <dl>
      <dt>never</dt><dd>average percentiles, or alert on the mean</dd>
      <dt>classic</dt><dd><code>histogram_quantile(0.99, sum by (le) (rate(x_bucket[5m])))</code></dd>
      <dt>native</dt><dd><code>histogram_quantile(0.99, sum(rate(x[5m])))</code></dd>
      <dt>buckets</dt><dd>exponential, with a bound at each SLO value</dd>
      <dt>fan-out</dt><dd>100 calls: 63% see a p99 request</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-08-resolution.md %}">Resolution</a></h3>
    <dl>
      <dt>default</dt><dd>scrape and evaluate every 1 minute</dd>
      <dt>typical</dt><dd>15 to 30 s for service metrics</dd>
      <dt><code>rate()</code> window</dt><dd>at least 4 scrape intervals</dd>
      <dt>cost</dt><dd>series / interval = samples per second</dd>
      <dt>spikes</dt><dd>counters and histograms keep them, gauges do not</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}">Cardinality</a></h3>
    <dl>
      <dt>series</dt><dd>product of label value counts</dd>
      <dt>never a label</dt><dd>user id, session id, trace id, free text</dd>
      <dt>limits</dt><dd><code>sample_limit</code>, <code>label_limit</code>, <code>label_value_length_limit</code></dd>
      <dt>detail</dt><dd>wide events and traces</dd>
      <dt>exemplar</dt><dd>metric point to trace id; flag <code>exemplar-storage</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/03-10-simple-rules.md %}">Simple rules</a></h3>
    <dl>
      <dt>Q1</dt><dd>users hurt, or soon?</dd>
      <dt>Q2</dt><dd>does a human need to act?</dd>
      <dt>Q3</dt><dd>now, or in work hours?</dd>
      <dt>Q4</dt><dd>new information, or a duplicate?</dd>
      <dt>prune</dt><dd>unused series, silent alerts, stale dashboards</dd>
    </dl>
  </section>
</div>

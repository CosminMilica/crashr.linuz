---
title: "Cheat sheet"
order: 10
level: promql
summary: "Section 8 on one page: selectors, rate, aggregation, matching, histograms, functions, subqueries, rules and cost."
topics: ["cheat sheet"]
---

## PromQL on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-01-selectors.md %}">Selectors</a></h3>
    <dl>
      <dt><code>m{a="x", b!~"y.*"}</code></dt><dd>matchers; regex is fully anchored</dd>
      <dt><code>{job=~".*"}</code></dt><dd>rejected: needs one non-empty matcher</dd>
      <dt><code>m{l=""}</code></dt><dd>series without label <code>l</code></dd>
      <dt><code>m[5m]</code></dt><dd>range vector, left-open</dd>
      <dt><code>m offset 1h</code> / <code>m @ end()</code></dt><dd>shift or pin time, on the selector</dd>
      <dt>lookback</dt><dd>5m window, stale markers end a series early</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %}">Rate and increase</a></h3>
    <dl>
      <dt><code>rate(c[5m])</code></dt><dd>per-second average, handles resets</dd>
      <dt><code>increase(c[1h])</code></dt><dd>total over the window</dd>
      <dt><code>irate(c[1m])</code></dt><dd>last two samples: graphs only</dd>
      <dt>window</dt><dd>at least 4 x scrape interval</dd>
      <dt><code>[5m] anchored</code></dt><dd>exact edges, no extrapolation</dd>
      <dt><code>[5m] smoothed</code></dt><dd>interpolated edges; needs <code>query_offset</code> in rules</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-03-aggregation.md %}">Aggregation</a></h3>
    <dl>
      <dt><code>sum by (l) (...)</code></dt><dd>keep only <code>l</code></dd>
      <dt><code>sum without (l) (...)</code></dt><dd>drop <code>l</code>, keep the rest</dd>
      <dt><code>topk(3, ...)</code></dt><dd>3 series with the highest value</dd>
      <dt><code>count(count by (l) (m))</code></dt><dd>distinct values of <code>l</code></dd>
      <dt><code>... or vector(0)</code></dt><dd>0 instead of an empty result</dd>
      <dt>order</dt><dd>rate first, sum second, divide last</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-04-vector-matching.md %}">Vector matching</a></h3>
    <dl>
      <dt><code>a / on (j) b</code></dt><dd>match on label <code>j</code> only</dd>
      <dt><code>a / ignoring (l) b</code></dt><dd>match on all labels but <code>l</code></dd>
      <dt><code>group_left (v)</code></dt><dd>left has many; copy <code>v</code> from the right</dd>
      <dt><code>&gt; bool 1</code></dt><dd>0/1 values instead of filtering</dd>
      <dt><code>and</code> / <code>unless</code></dt><dd>keep / remove series present in the other side</dd>
      <dt><code>info(v)</code></dt><dd>experimental, adds <code>target_info</code> labels</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-05-histogram-quantiles.md %}">Histograms</a></h3>
    <dl>
      <dt><code>histogram_quantile(0.99, sum by (le) (rate(m_bucket[5m])))</code></dt><dd>classic: keep <code>le</code></dd>
      <dt><code>histogram_quantile(0.99, sum(rate(m[5m])))</code></dt><dd>native: no <code>le</code></dd>
      <dt><code>histogram_fraction(0, 0.3, h)</code></dt><dd>share of requests under 0.3 s</dd>
      <dt><code>m_bucket{le="0.3"} / m_count</code></dt><dd>classic SLI at a bucket edge</dd>
      <dt><code>rate(m_sum) / rate(m_count)</code></dt><dd>the mean, never an average of averages</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-06-functions.md %}">Functions</a></h3>
    <dl>
      <dt><code>absent(m)</code></dt><dd>1 when nothing matches: alert on silence</dd>
      <dt><code>predict_linear(g[1h], 4*3600)</code></dt><dd>gauge value 4 hours ahead</dd>
      <dt><code>max_over_time(g[5m])</code></dt><dd>peak of a gauge in the window</dd>
      <dt><code>delta</code> / <code>deriv</code></dt><dd>change / slope of a gauge</dd>
      <dt><code>changes</code> / <code>resets</code></dt><dd>value flips / counter restarts</dd>
      <dt><code>label_replace</code> / <code>clamp_min</code></dt><dd>reshape labels / avoid divide by zero</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-07-subqueries.md %}">Subqueries</a></h3>
    <dl>
      <dt><code>expr[1h:1m]</code></dt><dd>run <code>expr</code> every 1m over 1h</dd>
      <dt><code>expr[1h:]</code></dt><dd>step = evaluation interval</dd>
      <dt>cost</dt><dd>inner evaluations = range / step</dd>
      <dt>alternative</dt><dd>record the inner expression, then <code>[1h]</code></dd>
      <dt><code>[step()]</code></dt><dd>range queries only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-08-recording-rules.md %}">Recording rules</a></h3>
    <dl>
      <dt><code>record: level:metric:ops</code></dt><dd>for example <code>job:http_requests:rate5m</code></dd>
      <dt><code>sum without (instance)</code></dt><dd>aggregate with <code>without</code>, not <code>by</code></dd>
      <dt><code>_per_</code>, <code>ratio</code></dt><dd>naming for ratios</dd>
      <dt><code>query_offset</code></dt><dd>evaluate in the past, for late data</dd>
      <dt><code>promtool check rules f</code></dt><dd>validate syntax</dd>
      <dt><code>promtool test rules t</code></dt><dd>unit-test rules and alerts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/08-09-query-cost.md %}">Query cost</a></h3>
    <dl>
      <dt><code>/tsdb-status</code></dt><dd>biggest metrics and labels</dd>
      <dt><code>stats=all</code></dt><dd>series touched, samples read, peak</dd>
      <dt><code>query_log_file</code></dt><dd>log every query with timings</dd>
      <dt><code>--query.timeout</code></dt><dd>default 2m</dd>
      <dt><code>--query.max-samples</code></dt><dd>default 50,000,000</dd>
      <dt><code>query-cost</code> flag</dt><dd>cost estimate and limits (experimental)</dd>
    </dl>
  </section>
</div>

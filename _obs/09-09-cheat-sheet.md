---
title: "Cheat sheet"
order: 9
level: alerting
summary: "Section 9 on one page: rule fields, the Alertmanager pipeline, route and timer defaults, amtool and promtool commands, burn-rate tiers."
topics: ["cheat sheet"]
---

## Alerting on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}">Alerting rules</a></h3>
    <dl>
      <dt><code>expr</code></dt><dd>PromQL; every returned series is an alert</dd>
      <dt><code>for: 5m</code></dt><dd>pending until true this long; nothing sent while pending</dd>
      <dt><code>keep_firing_for</code></dt><dd>stay firing after the expression stops</dd>
      <dt><code>labels</code> / <code>annotations</code></dt><dd>routing and identity / text for humans</dd>
      <dt><code>{% raw %}{{ $labels.x }} {{ $value }}{% endraw %}</code></dt><dd>rule templates; <code>$externalLabels</code> too</dd>
      <dt><code>ALERTS{alertstate="firing"}</code></dt><dd>alerts as a time series</dd>
      <dt><code>--rules.alert.resend-delay</code></dt><dd>re-send firing alerts, default 1m</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-02-alertmanager-architecture.md %}">Alertmanager</a></h3>
    <dl>
      <dt>pipeline</dt><dd>route, group, inhibit, silence, dedup, notify</dd>
      <dt><code>:9093</code> / <code>:9094</code></dt><dd>UI and API / cluster gossip</dd>
      <dt><code>/api/v2/alerts</code></dt><dd>where Prometheus posts alerts</dd>
      <dt><code>amtool alert</code></dt><dd>active alerts; <code>--silenced</code> to see muted ones</dd>
      <dt><code>amtool alert add k=v</code></dt><dd>send a test alert</dd>
      <dt><code>--alerts.per-alertname-limit</code></dt><dd>cap runaway alert counts</dd>
      <dt>states</dt><dd><code>active</code>, <code>suppressed</code> (silenced or inhibited)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-03-routing-tree.md %}">Routing</a></h3>
    <dl>
      <dt>first match wins</dt><dd>top to bottom; <code>continue: true</code> to go on</dd>
      <dt>root route</dt><dd>no matchers; safe catch-all receiver</dd>
      <dt><code>matchers: [ k = v, k2 =~ "a|b" ]</code></dt><dd>AND; regex anchored</dd>
      <dt><code>group_wait</code></dt><dd>30s, wait for the first batch</dd>
      <dt><code>group_interval</code></dt><dd>5m, notify changes of a group</dd>
      <dt><code>repeat_interval</code></dt><dd>4h, re-send unchanged alerts</dd>
      <dt><code>mute_time_intervals</code></dt><dd>mute a route in a window; not inherited</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %}">Inhibit and silence</a></h3>
    <dl>
      <dt><code>source_matchers</code></dt><dd>the cause that must be firing</dd>
      <dt><code>target_matchers</code></dt><dd>the alerts to mute</dd>
      <dt><code>equal: [cluster]</code></dt><dd>labels that must match; empty means global</dd>
      <dt><code>amtool silence add k=v -d 2h -c why</code></dt><dd>silence with expiry and comment</dd>
      <dt><code>amtool silence query</code></dt><dd>list active silences</dd>
      <dt><code>amtool silence expire ID</code></dt><dd>end one now</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-05-notification-templates.md %}">Notification text</a></h3>
    <dl>
      <dt><code>.Status .Alerts .GroupLabels</code></dt><dd>top-level fields of the data</dd>
      <dt><code>.CommonLabels .CommonAnnotations</code></dt><dd>what all alerts share</dd>
      <dt><code>.Alerts.Firing</code> / <code>.Resolved</code></dt><dd>filter by status</dd>
      <dt><code>{% raw %}{{ define "x" }}{% endraw %}</code></dt><dd>named template in a <code>templates:</code> file</dd>
      <dt><code>amtool template render</code></dt><dd>render with sample data</dd>
      <dt><code>runbook_url</code></dt><dd>one link to act on, in every page</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-06-alertmanager-ha.md %}">High availability</a></h3>
    <dl>
      <dt><code>--cluster.peer</code></dt><dd>peer address, repeat per peer</dd>
      <dt>port 9094</dt><dd>open for TCP and UDP</dd>
      <dt>Prometheus</dt><dd>list all Alertmanagers, no load balancer</dd>
      <dt>replicated</dt><dd>silences and the sent-notification log; not alerts, not config</dd>
      <dt><code>alertmanager_cluster_members</code></dt><dd>alert if below the expected count</dd>
      <dt><code>Watchdog</code></dt><dd>always-firing alert to an external heartbeat check</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}">Burn-rate alerts</a></h3>
    <dl>
      <dt>burn rate</dt><dd>error ratio divided by <code>1 - SLO</code></dd>
      <dt>page 1h and 5m</dt><dd>burn 14.4, 2% of a 30-day budget</dd>
      <dt>page 6h and 30m</dt><dd>burn 6, 5% of budget</dd>
      <dt>ticket 3d and 6h</dt><dd>burn 1, 10% of budget</dd>
      <dt>short window</dt><dd>about 1/12 of the long one; gives a fast reset</dd>
      <dt>threshold</dt><dd><code>ratio_rate1h &gt; (14.4 * (1 - 0.999))</code></dd>
      <dt>low traffic</dt><dd>add probes, merge services, or loosen the SLO</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %}">Testing</a></h3>
    <dl>
      <dt><code>promtool check rules f.yml</code></dt><dd>syntax, templates, duplicates</dd>
      <dt><code>promtool check config p.yml</code></dt><dd>config and rule files exist</dd>
      <dt><code>promtool test rules t.yml</code></dt><dd>unit tests on fake series</dd>
      <dt><code>0+90x20</code></dt><dd>counter: start 0, add 90, 20 more samples</dd>
      <dt><code>exp_alerts: []</code></dt><dd>assert the alert is not firing</dd>
      <dt><code>amtool check-config f.yml</code></dt><dd>validate Alertmanager config</dd>
      <dt><code>amtool config routes test k=v</code></dt><dd>receivers for a label set; <code>--verify.receivers</code> for CI</dd>
    </dl>
  </section>
</div>

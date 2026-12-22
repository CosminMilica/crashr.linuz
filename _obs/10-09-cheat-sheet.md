---
title: "Cheat sheet"
order: 9
level: grafana
summary: "Section 10 on one page: Grafana architecture, panels, variables, transformations, design, as code, alerting and access."
topics: ["cheat sheet"]
---

## Grafana on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-01-grafana-architecture.md %}">Architecture</a></h3>
    <dl>
      <dt><code>proxy access</code></dt><dd>server queries the data source; keeps credentials</dd>
      <dt><code>default data source</code></dt><dd>preselected in panels, Explore, alerts</dd>
      <dt><code>Grafana, Mixed, Dashboard</code></dt><dd>the three built-in special sources</dd>
      <dt><code>org > folder > dashboard</code></dt><dd>permissions attach to the folder</dd>
      <dt><code>SQLite or PostgreSQL</code></dt><dd>its database; use SQL for replicas</dd>
      <dt><code>Grafana 13</code></dt><dd>dynamic dashboards, Git Sync GA, schema v2</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-02-panels.md %}">Panels</a></h3>
    <dl>
      <dt><code>Time series, Stat, Gauge</code></dt><dd>change, now, distance to a limit</dd>
      <dt><code>Table, Heatmap, State timeline</code></dt><dd>ranking, distribution, states</dd>
      <dt><code>Logs, Traces</code></dt><dd>lines and spans from Loki and Tempo</dd>
      <dt><code>$__rate_interval</code></dt><dd>range for <code>rate()</code></dd>
      <dt><code>Instant vs Range</code></dt><dd>stat/table vs graph</dd>
      <dt><code>unit, thresholds, mappings</code></dt><dd>set them on every panel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-03-variables.md %}">Variables</a></h3>
    <dl>
      <dt><code>Query, Custom, Data source</code></dt><dd>main types; also Interval, Text box, Constant, Switch</dd>
      <dt><code>Label values + metric</code></dt><dd>cheap Prometheus variable query</dd>
      <dt><code>{job=~"$job"}</code></dt><dd>use <code>=~</code> for multi-value and All</dd>
      <dt><code>${var:csv}</code></dt><dd>format options: csv, pipe, regex, json</dd>
      <dt><code>refresh 1 / 2</code></dt><dd>on load / on time range change</dd>
      <dt><code>Repeat by variable</code></dt><dd>one panel copy per value; keep it small</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-04-transformations.md %}">Transformations</a></h3>
    <dl>
      <dt><code>Join by field</code></dt><dd>combine queries by a shared field</dd>
      <dt><code>Organize fields</code></dt><dd>rename, hide, reorder</dd>
      <dt><code>Add field from calculation</code></dt><dd>row maths and reduce</dd>
      <dt><code>Group by, Sort by, Limit</code></dt><dd>summary tables and top N</dd>
      <dt><code>Expressions</code></dt><dd>Math, Reduce, Resample, Threshold, SQL (server side)</dd>
      <dt><code>do it in PromQL if you can</code></dt><dd>less data, one computation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-05-dashboard-design.md %}">Dashboard design</a></h3>
    <dl>
      <dt><code>Overview, Service, Resource</code></dt><dd>three levels</dd>
      <dt><code>RED left, duration right</code></dt><dd>one row per service, call order</dd>
      <dt><code>USE under it</code></dt><dd>for the resources of that service</dd>
      <dt><code>colour by thresholds only</code></dt><dd>same numbers as the alert</dd>
      <dt><code>dashboard + data links</code></dt><dd>carry variables and time range</dd>
      <dt><code>delete or generate</code></dt><dd>no copies per environment</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-06-dashboards-as-code.md %}">As code</a></h3>
    <dl>
      <dt><code>provisioning/datasources</code></dt><dd>YAML, <code>uid</code>, <code>prune</code>, <code>secureJsonData</code></dd>
      <dt><code>provisioning/dashboards</code></dt><dd>provider, <code>path</code>, <code>foldersFromFilesStructure</code></dd>
      <dt><code>schema v2</code></dt><dd><code>dashboard.grafana.app/v2</code>: elements + layout</dd>
      <dt><code>Git Sync</code></dt><dd>UI to pull request, Git to Grafana, poll 60 s</dd>
      <dt><code>Foundation SDK</code></dt><dd>typed builders in Go, TypeScript, Python, Java, PHP</dd>
      <dt><code>gcx resources push</code></dt><dd>CLI, replaces <code>grafanactl</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %}">Grafana alerting</a></h3>
    <dl>
      <dt><code>rule = query + reduce + threshold</code></dt><dd>one instance per series</dd>
      <dt><code>pending period</code></dt><dd>Prometheus <code>for</code></dd>
      <dt><code>keep firing for</code></dt><dd>Prometheus <code>keep_firing_for</code></dd>
      <dt><code>No Data and Error</code></dt><dd>choose a state per rule</dd>
      <dt><code>policy tree</code></dt><dd>label matchers, deepest match wins</dd>
      <dt><code>contact point</code></dt><dd>email, Slack, webhook, PagerDuty</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/10-08-access-control.md %}">Access control</a></h3>
    <dl>
      <dt><code>Admin, Editor, Viewer, None</code></dt><dd>basic roles of an organization</dd>
      <dt><code>folder permission</code></dt><dd>View, Edit, Admin to teams</dd>
      <dt><code>team</code></dt><dd>map from your identity provider</dd>
      <dt><code>service account + token</code></dt><dd>for CI; narrow role, expiry</dd>
      <dt><code>RBAC, data source permissions</code></dt><dd>Enterprise and Cloud only</dd>
      <dt><code>Authorization: Bearer</code></dt><dd>how a token calls the API</dd>
    </dl>
  </section>
</div>

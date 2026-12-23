---
title: "Cheat sheet"
order: 10
level: cloudwatch
summary: "Section 18 on one page: metrics, agent, alarms, alarm types, log groups, Logs Insights, dashboards, cross-account observability, and Grafana."
topics: ["cheat sheet"]
---

## CloudWatch on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-01-metrics.md %}">Metrics</a></h3>
    <dl>
      <dt><code>namespace / name / dimensions</code></dt><dd>a metric is identified by all three; up to 30 dimensions</dd>
      <dt>retention</dt><dd>1 min points 15 days, 5 min 63 days, 1 hour 455 days</dd>
      <dt><code>get-metric-data</code></dt><dd>up to 500 queries, metric math in the same call</dd>
      <dt>Metrics Insights</dt><dd>SQL: <code>SELECT MAX(x) FROM SCHEMA(...) GROUP BY ...</code></dd>
      <dt>EC2 basic monitoring</dt><dd>5 minute points; detailed monitoring gives 1 minute</dd>
      <dt>percentiles</dt><dd>need the raw data points, not statistic sets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-02-getting-data-in.md %}">Getting data in</a></h3>
    <dl>
      <dt>AWS services</dt><dd>publish their own metrics; nothing to install</dd>
      <dt>EC2 memory, disk</dt><dd>need the CloudWatch agent, namespace <code>CWAgent</code></dd>
      <dt>agent policy</dt><dd>the managed agent server policy, on the instance role</dd>
      <dt>agent config</dt><dd>Parameter Store name starts with <code>AmazonCloudWatch-</code></dd>
      <dt><code>amazon-cloudwatch-agent-ctl</code></dt><dd><code>fetch-config</code> from <code>ssm:NAME</code></dd>
      <dt><code>put-metric-data</code></dt><dd>custom metrics; <code>--storage-resolution 1</code> for 1 second</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-03-alarms.md %}">Alarms</a></h3>
    <dl>
      <dt>states</dt><dd><code>OK</code>, <code>ALARM</code>, <code>INSUFFICIENT_DATA</code>; actions run on change</dd>
      <dt>M of N</dt><dd><code>--datapoints-to-alarm</code> out of <code>--evaluation-periods</code></dd>
      <dt><code>--treat-missing-data</code></dt><dd><code>notBreaching</code> errors, <code>breaching</code> heartbeats, <code>missing</code> default</dd>
      <dt>period</dt><dd>not below the metric resolution; checked each minute</dd>
      <dt><code>set-alarm-state</code></dt><dd>test the notification path before you need it</dd>
      <dt>SNS topic policy</dt><dd>allow <code>cloudwatch.amazonaws.com</code> with <code>aws:SourceArn</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-04-alarm-design.md %}">Alarm design</a></h3>
    <dl>
      <dt>metric math</dt><dd>up to 10 metrics; alarm on a ratio such as <code>100 * errors / requests</code></dd>
      <dt>composite</dt><dd><code>AND</code>, <code>OR</code>, <code>NOT</code>, <code>AT_LEAST</code> over up to 100 alarms</dd>
      <dt>suppressor</dt><dd><code>--actions-suppressor</code> with wait and extension periods</dd>
      <dt>anomaly detection</dt><dd>learned band, trained on two weeks</dd>
      <dt>Metrics Insights alarm</dt><dd>one series, or up to 100 contributors in ALARM</dd>
      <dt>mute rule</dt><dd>schedule that silences actions for planned work</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-05-log-groups.md %}">Log groups</a></h3>
    <dl>
      <dt>retention</dt><dd>never expires by default; set it on every group</dd>
      <dt><code>put-account-policy</code></dt><dd><code>RETENTION_POLICY</code> by name prefix, minimum 30 days</dd>
      <dt>class</dt><dd>fixed at creation; Standard has every feature</dd>
      <dt>metric filter</dt><dd>counts new events only; <code>defaultValue=0</code> keeps quiet minutes</dd>
      <dt>subscription filter</dt><dd>real time to Kinesis, Firehose, Lambda; up to 5 per group</dd>
      <dt>export task</dt><dd>batch to S3, up to 12 hours for data to be available</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-06-logs-insights.md %}">Logs Insights</a></h3>
    <dl>
      <dt>pipeline</dt><dd><code>fields</code>, <code>filter</code>, <code>parse</code>, <code>stats</code>, <code>sort</code>, <code>limit</code></dd>
      <dt>time series</dt><dd><code>stats count(*) by bin(5m)</code></dd>
      <dt>tail latency</dt><dd><code>pct(duration_ms, 95)</code></dd>
      <dt>cost</dt><dd>billed by data scanned; narrow range, groups and filters</dd>
      <dt><code>start-query</code></dt><dd>asynchronous; poll <code>get-query-results</code> for <code>Complete</code></dd>
      <dt><code>aws logs tail --follow</code></dt><dd>stream new events; Live Tail sessions last up to 3 hours</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-07-dashboards-accounts.md %}">Dashboards &amp; accounts</a></h3>
    <dl>
      <dt>dashboard body</dt><dd>JSON widgets on a 24 column grid, up to 500 widgets</dd>
      <dt><code>put-dashboard</code></dt><dd>deploy the JSON; keep it in Git</dd>
      <dt>variable</dt><dd>property variable on a dimension changes every widget</dd>
      <dt><code>oam create-sink</code></dt><dd>monitoring account, one sink per Region</dd>
      <dt><code>oam create-link</code></dt><dd>source account, with <code>--resource-types</code></dd>
      <dt>sink policy</dt><dd><code>oam:CreateLink</code> with <code>oam:ResourceTypes</code> condition</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-08-grafana.md %}">Grafana</a></h3>
    <dl>
      <dt>sign-in</dt><dd>IAM Identity Center or SAML only</dd>
      <dt>roles</dt><dd>Admin, Editor, Viewer; priced per active user</dd>
      <dt><code>aws grafana create-workspace</code></dt><dd><code>--permission-type SERVICE_MANAGED</code> or <code>CUSTOMER_MANAGED</code></dd>
      <dt>workspace role</dt><dd>trusts <code>grafana.amazonaws.com</code>; read-only policy</dd>
      <dt>other account</dt><dd>Assume Role ARN and External ID, or a monitoring account</dd>
      <dt><code>update-permissions</code></dt><dd>adds users or groups to a role</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/18-09-grafana-queries.md %}">Grafana queries</a></h3>
    <dl>
      <dt>Metric Search</dt><dd>namespace, metric, dimensions, statistic, period <code>auto</code></dd>
      <dt>Metric Query</dt><dd>Metrics Insights SQL for fleets and top N</dd>
      <dt>PromQL</dt><dd>OpenTelemetry metrics; workspace 13, or the Prometheus data source with SigV4</dd>
      <dt>Logs editor</dt><dd>Region and up to 20 log groups; <code>stats</code> gives a time series</dd>
      <dt>variable query</dt><dd><code>dimension_values()</code>; each pick is a billed call</dd>
      <dt>alerts</dt><dd>CloudWatch alarms for AWS actions, Grafana rules across sources</dd>
    </dl>
  </section>
</div>

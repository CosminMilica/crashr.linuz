---
title: "Cheat sheet"
order: 10
level: audit-and-cost
summary: "Section 19 on one page: CloudTrail, trails, the audit archive, Config, cost tags, Cost Explorer, Budgets and the usual cost traps."
topics: ["cheat sheet"]
---

## Audit & cost on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-01-event-history.md %}">Event history</a></h3>
    <dl>
      <dt>kinds</dt><dd>management, data, network activity, Insights</dd>
      <dt>history</dt><dd>90 days, management events only, per Region, free</dd>
      <dt>search</dt><dd><code>aws cloudtrail lookup-events</code>, one attribute per call</dd>
      <dt>who</dt><dd><code>userIdentity</code>; assumed roles show the session name</dd>
      <dt>failed</dt><dd><code>errorCode</code> such as <code>AccessDenied</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-02-trails.md %}">Trails</a></h3>
    <dl>
      <dt>create</dt><dd><code>create-trail --is-multi-region-trail</code>, then <code>start-logging</code></dd>
      <dt>cost</dt><dd>first management copy free; data events always billed</dd>
      <dt>selectors</dt><dd>advanced event selectors; <code>put-event-selectors</code> replaces the whole list</dd>
      <dt>layout</dt><dd>S3 keys by account, Region and date</dd>
      <dt>status</dt><dd><code>get-trail-status</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-03-audit-archive.md %}">Audit archive</a></h3>
    <dl>
      <dt>org trail</dt><dd><code>--is-organization-trail</code> from the management account</dd>
      <dt>bucket</dt><dd>in the log archive account; policy allows CloudTrail with <code>aws:SourceArn</code></dd>
      <dt>integrity</dt><dd>log file validation writes hourly digest files</dd>
      <dt>check</dt><dd><code>aws cloudtrail validate-logs</code></dd>
      <dt>Lake</dt><dd>closed to new customers since 31 May 2026</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-04-config-recorder.md %}">Config recorder</a></h3>
    <dl>
      <dt>parts</dt><dd>recorder, delivery channel, configuration items</dd>
      <dt>frequency</dt><dd>CONTINUOUS or DAILY, with overrides per type</dd>
      <dt>start</dt><dd><code>start-configuration-recorder</code></dd>
      <dt>history</dt><dd><code>get-resource-config-history</code></dd>
      <dt>query</dt><dd><code>select-resource-config</code>; aggregators for many accounts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-05-config-rules.md %}">Config rules</a></h3>
    <dl>
      <dt>types</dt><dd>managed, custom policy (Guard), custom Lambda</dd>
      <dt>result</dt><dd>COMPLIANT, NON_COMPLIANT, NOT_APPLICABLE</dd>
      <dt>first rules</dt><dd><code>REQUIRED_TAGS</code>, <code>EC2_VOLUME_INUSE_CHECK</code>, <code>EIP_ATTACHED</code></dd>
      <dt>fix</dt><dd><code>put-remediation-configurations</code> runs an SSM Automation document</dd>
      <dt>bundle</dt><dd>conformance packs, also for an organization</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-06-cost-tags.md %}">Cost tags</a></h3>
    <dl>
      <dt>levels</dt><dd>accounts, tags, Cost Categories</dd>
      <dt>schema</dt><dd>Environment, Service, Owner, CostCenter, ManagedBy</dd>
      <dt>activate</dt><dd><code>update-cost-allocation-tags-status</code> in the management account</dd>
      <dt>backfill</dt><dd><code>start-cost-allocation-tag-backfill</code>, up to 12 months</dd>
      <dt>delay</dt><dd>about 24 hours before a tag shows</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-07-cost-analysis.md %}">Cost analysis</a></h3>
    <dl>
      <dt>metrics</dt><dd>unblended, amortized, net</dd>
      <dt>query</dt><dd><code>ce get-cost-and-usage</code> in us-east-1; each API request bills</dd>
      <dt>forecast</dt><dd><code>ce get-cost-forecast</code></dd>
      <dt>detail</dt><dd>Data Exports (CUR 2.0, FOCUS) queried with SQL</dd>
      <dt>advice</dt><dd>Cost Optimization Hub</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-08-budgets-and-alerts.md %}">Budgets &amp; alerts</a></h3>
    <dl>
      <dt>types</dt><dd>cost, usage, Reservation, Savings Plans</dd>
      <dt>alerts</dt><dd>actual or forecasted, by percent or amount</dd>
      <dt>actions</dt><dd><code>create-budget-action</code> applies IAM, SCP or SSM</dd>
      <dt>anomalies</dt><dd><code>create-anomaly-monitor</code> and <code>create-anomaly-subscription</code></dd>
      <dt>frequency</dt><dd>IMMEDIATE, DAILY or WEEKLY</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/19-09-cost-traps.md %}">Cost traps</a></h3>
    <dl>
      <dt>traffic</dt><dd>NAT per GB, cross-AZ, internet egress</dd>
      <dt>idle</dt><dd>volumes, Elastic IPs, old snapshots, stopped instances</dd>
      <dt>logs</dt><dd>a log group never expires: <code>put-retention-policy</code></dd>
      <dt>find</dt><dd>Cost Explorer by <code>USAGE_TYPE</code> and by <code>REGION</code></dd>
      <dt>sweep</dt><dd>weekly read-only CLI script</dd>
    </dl>
  </section>
</div>

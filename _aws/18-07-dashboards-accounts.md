---
title: "Dashboards & accounts"
order: 7
level: cloudwatch
summary: "CloudWatch dashboards as JSON, dashboard variables, the Insights product family, and cross-account observability with a monitoring account, a sink and links."
topics: ["dashboards", "dashboard body", "cross-account observability", "OAM"]
takeaways:
  - "A dashboard is a JSON body of widgets on a 24-column grid, so it can be stored in Git and deployed with `put-dashboard`."
  - "A property variable such as a load balancer name changes every widget that uses that dimension."
  - "Container, Lambda and Database Insights add curated views for a service; Application Signals adds SLOs for a service."
  - "Cross-account observability links source accounts to one monitoring account through a sink; the source side chooses what to share."
  - "Linking logs and metrics is free of charge; the monitoring account sees source data with its account id and label."
---

## Dashboards

A CloudWatch dashboard is a page of widgets, global to the account (it can show any Region), with a JSON definition behind it. Build the first version in the console, then export the JSON and keep it in Git: a dashboard edited by hand in a console is lost the day someone saves over it. The principles of what a good board shows (golden signals first, one question per row) are in the Observability course ([dashboard design]({{ site.baseurl }}{% link _obs/10-05-dashboard-design.md %}) and [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %})). Grafana has the same ideas with more freedom; the choice between them is at the end of the Grafana modules.

The body is an object with a `widgets` array, optional `variables`, and optional `start`, `end` and `periodOverride`. A dashboard has up to 500 widgets on a grid 24 columns wide; each widget has `x`, `y`, `width` and `height` in grid units.

| Widget `type` | Shows |
|---|---|
| `metric` | a line, stacked area, bar, number, gauge or pie chart of metrics and metric math |
| `log` | the result of a Logs Insights query (`SOURCE 'group'` followed by the query) as table, line, bar or pie |
| `alarm` | a list or the status of alarms (1 to 100 ARNs) |
| `text` | Markdown for runbook links and legends |
| `explorer` | metrics of many resources picked by tag |

The body below has a variable, a metric widget with an error rate expression, a log widget and an alarm status widget. A property variable named after the dimension `LoadBalancer` lets the viewer pick which load balancer all the widgets show:

```json
{
  "start": "-PT3H",
  "variables": [{
    "type": "property",
    "property": "LoadBalancer",
    "inputType": "select",
    "id": "lb",
    "label": "Load balancer",
    "search": "{AWS/ApplicationELB,LoadBalancer} MetricName=\"RequestCount\"",
    "populateFrom": "LoadBalancer"
  }],
  "widgets": [
    {"type": "text", "x": 0, "y": 0, "width": 24, "height": 2,
     "properties": {"markdown": "# shop API\nRunbook: wiki, section shop-api"}},
    {"type": "metric", "x": 0, "y": 2, "width": 12, "height": 6,
     "properties": {
       "title": "5xx percent",
       "region": "eu-central-1", "view": "timeSeries", "period": 60,
       "metrics": [
         ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", "app/shop-alb/50dc6c495c0c9188", {"id": "e", "stat": "Sum", "visible": false}],
         ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", "app/shop-alb/50dc6c495c0c9188", {"id": "r", "stat": "Sum", "visible": false}],
         [{"expression": "100 * e / r", "label": "5xx percent", "id": "rate"}]
       ]}},
    {"type": "log", "x": 12, "y": 2, "width": 12, "height": 6,
     "properties": {
       "title": "Errors by route",
       "region": "eu-central-1", "view": "table",
       "query": "SOURCE '/shop/api' | filter level = \"ERROR\" | stats count(*) as errors by route | sort errors desc | limit 10"}},
    {"type": "alarm", "x": 0, "y": 8, "width": 24, "height": 3,
     "properties": {
       "title": "Shop alarms",
       "alarms": ["arn:aws:cloudwatch:eu-central-1:123456789012:alarm:shop-api-5xx",
                  "arn:aws:cloudwatch:eu-central-1:123456789012:alarm:shop-api-degraded"]}}
  ]
}
```

```
aws cloudwatch put-dashboard --dashboard-name shop-overview --dashboard-body file://dashboard.json
aws cloudwatch get-dashboard --dashboard-name shop-overview
aws cloudwatch list-dashboards --dashboard-name-prefix shop-
```

`put-dashboard` replaces the dashboard of that name and returns validation messages if the body is wrong, so it is safe to run from a pipeline. Terraform and CloudFormation have a dashboard resource that takes the same JSON (see [Terraform]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %})). Each widget runs its own queries when it loads and refreshes, which is also where cost comes from: a log widget with a long range on a wall display scans data every refresh.

Sharing: a dashboard can be shared with named people by email, with people who sign in through single sign-on, or publicly with a link. Do the last one only for data that is truly public. **Automatic dashboards** (a ready board for a service such as EC2, RDS or a load balancer) exist in the console and are the quickest start before you write your own.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 166" role="img" aria-label="Four levels of CloudWatch views, from general to specific. Automatic dashboards cover one AWS service. The Insights products such as Container Insights, Lambda Insights and Database Insights give a curated view with drill-down. Application Signals shows services and SLOs. Your own dashboard JSON combines widgets from any of them.">
    <defs><marker id="a1807-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="150" height="70" rx="8" /><text x="75" y="44">automatic</text><text x="75" y="64">dashboards</text></g>
    <path class="edge" d="M152 55H188" marker-end="url(#a1807-arrow)" />
    <g class="node node--proc"><rect x="190" y="20" width="160" height="70" rx="8" /><text x="270" y="44">Insights products</text><text x="270" y="64">per workload</text></g>
    <path class="edge" d="M352 55H388" marker-end="url(#a1807-arrow)" />
    <g class="node node--proc"><rect x="390" y="20" width="150" height="70" rx="8" /><text x="465" y="44">Application</text><text x="465" y="64">Signals, SLOs</text></g>
    <path class="edge" d="M542 55H568" marker-end="url(#a1807-arrow)" />
    <g class="node node--ok"><rect x="570" y="20" width="130" height="70" rx="8" /><text x="635" y="44">your JSON</text><text x="635" y="64">dashboard</text></g>
    <text class="edge-label" x="350" y="130">start left with nothing to build, move right as you need your own questions</text>
  </svg>
  <figcaption>Views range from nothing to build to fully custom; most teams use the first three and one custom board for the service</figcaption>
</figure>

### The Insights family

Several products sit on top of the metrics and logs and give a curated view: **Container Insights** (EKS and ECS: CPU, memory, restarts per cluster, service and task, from a collector or the agent), **Lambda Insights** (memory, cold starts, init duration), **Database Insights** (load by wait event and SQL statement for RDS and Aurora), **Contributor Insights** (top talkers: the top N values in logs by count, for example the ten clients sending most errors) and **Application Signals** (services discovered from traces and metrics, with latency, error and availability SLOs). They are turned on per workload and bill for the extra metrics, logs and traces they create, so enable them where you use them, not account-wide by habit.

## Several accounts, one place to look

Teams run many accounts ([organization basics]({{ site.baseurl }}{% link _aws/05-03-organization-basics.md %})), and nobody wants to log in to eleven of them to read a graph. **Cross-account observability** (the service name is Observability Access Manager, `oam`) designates one **monitoring account** and connects the others, the **source accounts**, to it.

- The monitoring account creates a **sink**, one per Region, and a **sink policy** saying who may link and which data types they may share.
- Each source account creates a **link** to the sink and names the data types it shares.
- After that, the monitoring account sees the source accounts' metrics and log groups, can use them in alarms, dashboards and Logs Insights queries, and can open traces, as if they were its own. The data stays in the source account; a link shares access, not a copy.

| Resource type | Shares |
|---|---|
| `AWS::CloudWatch::Metric` | metrics |
| `AWS::Logs::LogGroup` | log groups |
| `AWS::XRay::Trace` | traces |
| `AWS::ApplicationInsights::Application` | Application Insights applications |
| `AWS::InternetMonitor::Monitor` | Internet Monitor monitors |
| `AWS::ApplicationSignals::Service`, `AWS::ApplicationSignals::ServiceLevelObjective` | Application Signals services and SLOs |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 218" role="img" aria-label="Two source accounts, shop-prod 123456789012 and shop-staging 444455556666, each create a link to the sink in the monitoring account 111122223333. The monitoring account holds the sink and the dashboards, alarms and Logs Insights queries that read the shared metrics, log groups and traces.">
    <defs><marker id="a1807b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="250" height="56" rx="8" /><text x="125" y="30">shop-prod 123456789012</text><text x="125" y="50">link: metrics, logs, traces</text></g>
    <g class="node node--muted"><rect x="0" y="130" width="250" height="56" rx="8" /><text x="125" y="150">shop-staging 444455556666</text><text x="125" y="170">link: metrics, logs</text></g>
    <path class="edge" d="M252 38L338 80" marker-end="url(#a1807b-arrow)" />
    <path class="edge" d="M252 158L338 124" marker-end="url(#a1807b-arrow)" />
    <text class="edge-label" x="300" y="24">create-link</text>
    <g class="node node--proc"><rect x="340" y="60" width="160" height="86" rx="8" /><text x="420" y="84">monitoring</text><text x="420" y="104">111122223333</text><text x="420" y="124">sink</text></g>
    <path class="edge" d="M502 103H538" marker-end="url(#a1807b-arrow)" />
    <g class="node node--ok"><rect x="540" y="48" width="160" height="110" rx="8" /><text x="620" y="74">dashboards</text><text x="620" y="96">alarms</text><text x="620" y="118">Logs Insights</text><text x="620" y="140">X-Ray traces</text></g>
  </svg>
  <figcaption>Source accounts link to the sink in the monitoring account, which then uses their data in one set of dashboards, alarms and queries</figcaption>
</figure>

### Setting it up

In the monitoring account, create the sink and note its ARN:

```
aws oam create-sink --name shop-monitoring
```

The sink policy decides who can link. This one lets the shop-prod account link and share metrics and log groups only (the condition limits the types that account may choose):

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::123456789012:root"},
    "Action": ["oam:CreateLink", "oam:UpdateLink"],
    "Resource": "*",
    "Condition": {
      "ForAllValues:StringEquals": {
        "oam:ResourceTypes": ["AWS::CloudWatch::Metric", "AWS::Logs::LogGroup"]
      }
    }
  }]
}
```

```
aws oam put-sink-policy --sink-identifier arn:aws:oam:eu-central-1:111122223333:sink/a1b2c3d4-5678-90ab-cdef-example11111 --policy file://sink-policy.json
```

In the source account (shop-prod), create the link. The label is how the monitoring account names this account in graphs; `$AccountName` is a template variable (`$AccountEmail` is another):

```
aws oam create-link --label-template '$AccountName' --resource-types AWS::CloudWatch::Metric AWS::Logs::LogGroup --sink-identifier arn:aws:oam:eu-central-1:111122223333:sink/a1b2c3d4-5678-90ab-cdef-example11111
aws oam list-attached-links --sink-identifier arn:aws:oam:eu-central-1:111122223333:sink/a1b2c3d4-5678-90ab-cdef-example11111
```

The second command, run in the monitoring account, lists the links that arrived. Points to know:

- **A source can only link types its sink policy allows**, and a link fails if its types are not a subset of what the monitoring account selected for itself.
- **One sink per Region** in the monitoring account; a source can link to up to five monitoring accounts. Up to 100,000 source accounts can link to one monitoring account.
- **The source account ends a link.** A link is removed from the source account, not from the monitoring account.
- **Scale with the Organization.** Write the sink policy with an organization or an OU as principal (a condition on `aws:PrincipalOrgID`) instead of listing account ids, and roll out the `create-link` call to every account with a CloudFormation StackSet. That is what the [delegated administrators]({{ site.baseurl }}{% link _aws/05-07-delegated-admins.md %}) are for. A dedicated monitoring account that runs nothing else is the recommended layout.
- **New metrics appear late.** Metric names of a newly linked account show only after new datapoints arrive.
- **Cost.** Sharing logs and metrics with a monitoring account is free; the monitoring account pays for what it creates (alarms, dashboards, queries). The first copy of traces is free as well; more copies are billed.

Using the data in the monitoring account is the same as for local data, with an extra dimension: Metrics Insights supports `WHERE AWS.AccountId = '123456789012'` and `GROUP BY AWS.AccountId`, Logs Insights can select log groups of source accounts together with local ones, and a dashboard widget can name an account with `accountId`. Grafana can use the same sink ([Grafana module]({{ site.baseurl }}{% link _aws/18-08-grafana.md %})), and so can an alarm in the monitoring account, which is the place where one composite alarm can watch several accounts.

> **Key idea:** Dashboards are JSON, so keep them in Git and deploy with `put-dashboard`; for many accounts, link them to one monitoring account with a sink and links instead of copying data or switching accounts.

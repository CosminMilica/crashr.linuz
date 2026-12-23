---
title: "Logs Insights"
order: 6
level: cloudwatch
summary: "The CloudWatch Logs Insights query language with shop examples, field indexes, cost control, running queries from the CLI, and tailing logs live."
topics: ["Logs Insights", "stats", "field indexes", "Live Tail"]
takeaways:
  - "A Logs Insights query is a pipeline of commands: fields, filter, parse, stats, sort and limit, separated by a pipe."
  - "JSON log fields are available by name, so structured logs need no parse command."
  - "Insights is billed by data scanned: narrow the time range, the log groups and the filter, and use field indexes."
  - "`start-query` is asynchronous: poll `get-query-results` until the status is `Complete`."
  - "Live Tail and `aws logs tail` stream new events as they arrive; Live Tail sessions last at most three hours."
---

## The query language

Logs Insights runs a query over one or more log groups and a time range. A query is a list of commands joined by `|`; each command takes the table the previous one produced. Every event has built-in fields: `@timestamp`, `@message`, `@logStream`, `@log` (the group, useful when you query several) and `@ingestionTime`. When the event is JSON, its fields are fields of the query, with dot notation for nesting (`request.route`).

| Command | What it does |
|---|---|
| `fields` | chooses columns and computes new ones |
| `filter` | keeps events that match a condition (`=`, `!=`, `>`, `like`, `in`, `and`, `or`) |
| `parse` | cuts a field out of free text with a pattern or a regular expression |
| `stats` | aggregates: `count()`, `sum()`, `avg()`, `min()`, `max()`, `pct()`, `stddev()`, `values()`, `topk()`; with `by` for groups |
| `sort`, `limit` | order and cut; `limit` defaults to 10,000 rows and allows at most 100,000 |
| `dedup` | one event per value of a field |
| `display` | the final columns |
| `pattern`, `diff` | group similar lines, or compare with the previous period |
| `join`, `lookup` | combine with a second query or a lookup table |
| `estimate` | how much data the query would scan, without running it |

Useful functions: `bin(5m)` buckets time for time series, `ispresent(field)` tests a field, `strlen`, `datefloor`, `dateceil`, `ceil`, `floor`.

## Queries for the shop

The API writes JSON lines such as `{"level":"ERROR","route":"/checkout","status":502,"duration_ms":1840,"msg":"payment timeout"}`. Select the group `/shop/api` and a range, then run:

Errors over time, as a line for the dashboard:

```
fields @timestamp, level, msg
| filter level = "ERROR"
| stats count(*) as errors by bin(5m)
```

The slowest routes, with the median and the tail ([percentiles]({{ site.baseurl }}{% link _obs/02-04-percentiles.md %}) explains why the tail is what users feel):

```
filter ispresent(duration_ms)
| stats count(*) as requests, avg(duration_ms) as avg_ms, pct(duration_ms, 50) as p50, pct(duration_ms, 95) as p95 by route
| sort p95 desc
| limit 10
```

The most frequent error messages:

```
filter level = "ERROR"
| stats count(*) as n by msg
| sort n desc
| limit 20
```

Plain text from a web server (an access line) needs `parse` to give the pieces names:

```
parse @message '* - - [*] "* * *" * *' as ip, ts, method, path, proto, status, bytes
| filter status >= 500
| stats count(*) as errors by path
| sort errors desc
```

One request across services (when each service logs a `trace_id`, query both groups at once):

```
fields @timestamp, @log, level, msg
| filter trace_id = "4bf92f3577b34da6a3ce929d0e0e4736"
| sort @timestamp asc
```

A query with `stats ... by bin()` is a time series and plots as a line; `stats` by a field is a bar or a table. The same queries work in a dashboard widget (see the [next module]({{ site.baseurl }}{% link _aws/18-07-dashboards-accounts.md %})) and in Grafana ([Grafana queries]({{ site.baseurl }}{% link _aws/18-09-grafana-queries.md %})). If you know LogQL, the structure is the same idea written differently ([LogQL]({{ site.baseurl }}{% link _obs/11-03-logql.md %})).

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 120" role="img" aria-label="A Logs Insights query is a pipeline. Events from the log group shop-api pass through filter level equals ERROR, then stats count by bin 5 minutes, then sort and limit, and the result is a table or a time series.">
    <defs><marker id="a1806-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="30" width="120" height="50" rx="8" /><text x="60" y="48">events</text><text x="60" y="66">/shop/api</text></g>
    <path class="edge" d="M122 55H158" marker-end="url(#a1806-arrow)" />
    <g class="node node--proc"><rect x="160" y="30" width="150" height="50" rx="8" /><text x="235" y="48">filter</text><text x="235" y="66">level = "ERROR"</text></g>
    <path class="edge" d="M312 55H348" marker-end="url(#a1806-arrow)" />
    <g class="node node--proc"><rect x="350" y="30" width="170" height="50" rx="8" /><text x="435" y="48">stats</text><text x="435" y="66">count(*) by bin(5m)</text></g>
    <path class="edge" d="M522 55H558" marker-end="url(#a1806-arrow)" />
    <g class="node node--ok"><rect x="560" y="30" width="140" height="50" rx="8" /><text x="630" y="48">sort, limit</text><text x="630" y="66">table or line</text></g>
  </svg>
  <figcaption>Each command reads the table the previous one produced; put the filter first so that later commands see fewer rows</figcaption>
</figure>

## Cost and speed

Insights is billed per GB of log data **scanned**, so a careless query on 30 days of a busy group costs real money, and each dashboard widget runs its query again on every refresh. Habits that keep it cheap and fast:

- **Narrow the time range first.** The range is the biggest multiplier. Start with 15 minutes and widen.
- **Query only the groups you need.** A prefix selection of ten groups scans ten groups.
- **Filter early.** A `filter` early in the pipe reduces the work for the rest.
- **Index the fields you filter on.** A **field index** stores the values of a field (such as `route` or `trace_id`) so that a query with an equality or `in` filter on it skips the events that cannot match. Indexes work for equality and `in` only (not `like`), apply to Standard groups, and some are present by default for service logs. Create one per group or by prefix in an index policy, and use the `filterIndex` command to require it in a query.
- **Estimate.** Run the `estimate` command first on a large range to see the scan size.
- **Do not refresh heavy widgets** every minute; put long-range queries on a dashboard only where people look at them.

Query calls are throttled too: `StartQuery` allows about 10 calls per second per Region, so a script that fans out many queries must pace itself.

## From the command line

`start-query` is asynchronous: it returns a query id, and the results arrive when the status is `Complete`. There is no waiter, so a script polls.

```
aws logs start-query --log-group-names /shop/api --start-time $(( $(date +%s) - 3600 )) --end-time $(date +%s) --query-string 'filter level = "ERROR" | stats count(*) as errors by route | sort errors desc | limit 10'
aws logs get-query-results --query-id 11112222-3333-4444-5555-666677778888 --query "[status, results]"
aws logs stop-query --query-id 11112222-3333-4444-5555-666677778888
```

The status is `Scheduled`, `Running`, `Complete`, `Failed`, `Cancelled`, `Timeout` or `Unknown`; poll every few seconds until it is not `Running` or `Scheduled`, and use `stop-query` if you started something too big. Results are a list of rows, each a list of `{field, value}` pairs.

To read the last minutes of a group without a query, use `tail`. It prints events and, with `--follow`, keeps waiting for new ones:

```
aws logs tail /shop/api --since 15m --filter-pattern ERROR
aws logs tail /shop/api --follow --format short
```

## Live Tail

**Live Tail** is a streaming view of one or more groups in the console or from the CLI (`aws logs start-live-tail --log-group-identifiers ARN`). It uses the same filter terms, can highlight words, and is the right tool for watching a deployment or a test as it happens. A session lasts at most three hours, shows a sample when more than 500 events per second match, is billed for the time the session is open, works only on Standard groups, and takes up to ten groups. Close the session when you are done.

## Saved and scheduled queries

Console users can save queries with a name and a folder, so the team shares them. A **scheduled query** runs a query at an interval and delivers the result to S3 or EventBridge; it is also the mechanism behind log alarms ([alarm design]({{ site.baseurl }}{% link _aws/18-04-alarm-design.md %})). For something to chart over months, write a metric filter ([log groups]({{ site.baseurl }}{% link _aws/18-05-log-groups.md %})) instead of rerunning an Insights query: a metric costs a few datapoints, the query costs a scan.

> **Key idea:** Logs Insights is a pipeline over log events, billed by data scanned: write JSON logs, put the filter first, keep the time range and group list small, and turn queries that you need all the time into metrics.

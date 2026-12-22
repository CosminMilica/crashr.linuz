---
title: "LogQL"
order: 3
level: lgtm
summary: "LogQL: stream selectors, line filters, parsers (json, logfmt, pattern), label filters and metric queries over logs."
topics: ["LogQL", "parsers", "metric queries"]
takeaways:
  - "A query starts with a stream selector, the only part that uses the index, so make it specific."
  - "Put line filters (`|=`, `!=`, `|~`) before any parser so later stages see few lines."
  - "Parsers (`logfmt`, `json`, `pattern`, `regexp`) create temporary labels; add `| __error__=\"\"` when aggregating."
  - "Wrap a log query in `rate` or `count_over_time` for a number; `unwrap` makes a label the sample value."
  - "For SLIs prefer a real counter or histogram and keep LogQL metrics for gaps and rare events."
---

LogQL looks like PromQL on purpose. It has two kinds of query: **log queries** return lines, **metric queries** turn lines into numbers.

<figure class="flow" style="--w: 737px">
  <svg viewBox="-2 -2 737 73" role="img" aria-label="A LogQL query reads left to right: a stream selector picks streams from the index, then optional line filters, a parser, label filters, and finally the result is either shown as log lines or wrapped in a metric function.">
    <defs><marker id="o1103-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M116 34H154" marker-end="url(#o1103-arrow)" />
    <path class="edge" d="M270 34H308" marker-end="url(#o1103-arrow)" />
    <path class="edge" d="M424 34H462" marker-end="url(#o1103-arrow)" />
    <path class="edge" d="M578 34H616" marker-end="url(#o1103-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="116" height="68" rx="8" />
      <text x="58" y="23">stream</text>
      <text x="58" y="45">selector</text>
    </g>
    <g class="node node--proc"><rect x="154" y="0" width="116" height="68" rx="8" />
      <text x="212" y="23">line</text>
      <text x="212" y="45">filter</text>
    </g>
    <g class="node node--proc"><rect x="308" y="0" width="116" height="68" rx="8" />
      <text x="366" y="23">parser</text>
      <text x="366" y="45">extract</text>
    </g>
    <g class="node node--proc"><rect x="462" y="0" width="116" height="68" rx="8" />
      <text x="520" y="23">label</text>
      <text x="520" y="45">filter</text>
    </g>
    <g class="node node--ok"><rect x="616" y="0" width="116" height="68" rx="8" />
      <text x="674" y="23">wrap in</text>
      <text x="674" y="45">a metric</text>
    </g>
  </svg>
  <figcaption>The LogQL pipeline: every stage sees what the stage before it kept</figcaption>
</figure>

## The stream selector

Every query starts with `{...}`: label matchers `=`, `!=`, `=~`, `!~`. Only this part uses the index, so make it as specific as you can. At least one matcher must not match the empty string.

```logql
{namespace="shop", service_name=~"checkout|payments"}
```

Regex matchers in the selector are fully anchored. Backticks avoid doubling backslashes: `` `\d+` ``.

## Line filters: cheap grep

| Operator | Keeps lines that |
|---|---|
| <code>&#124;=</code> | contain the text |
| `!=` | do not contain it |
| <code>&#124;~</code> | match the RE2 regex (not anchored) |
| `!~` | do not match it |

```logql
{service_name="checkout"} |= "status=500" != "healthcheck"
```

Put line filters **first**. They run before any parsing, so later stages only see the few lines that survive.

## Parsers: turn text into labels

A parser extracts fields as temporary labels, for this query only. Nothing is stored.

| Parser | For | Example |
|---|---|---|
| `logfmt` | `key=value` lines | <code>&#124; logfmt</code> |
| `json` | JSON lines (nested keys become `a_b`) | <code>&#124; json</code> |
| `pattern` | fixed layouts like access logs | see below |
| `regexp` | anything else (slowest) | RE2 named capture groups |

`pattern` writes the layout once, with `<name>` for a field and `<_>` for "skip":

```logql
{service_name="edge"} | pattern `<ip> - - [<_>] "<method> <path> <_>" <status> <size>` | status=~"4.."
```

After a parser, filter on the new labels. Numbers, durations and byte sizes are typed:

```logql
{service_name="checkout"} | logfmt | status >= 500 | duration > 500ms
```

Lines that fail to parse get an `__error__` label. Add `| __error__=""` when you aggregate, or one bad line will break the query.

Format the output with a Go template. Wrap it for Liquid in the page source, not in your query:

{% raw %}
```logql
{service_name="payments"} | json | level="error" | line_format "{{.msg}} #{{.order}}"
```
{% endraw %}

`keep` and `drop` shrink the label set: `| keep status, trace_id`.

## Metric queries

Wrap a log query in a range function to get a series. They mirror the [PromQL functions]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %}):

| Function | Returns |
|---|---|
| `rate(q [5m])`, `count_over_time` | lines per second, line count |
| `bytes_rate`, `bytes_over_time` | volume |
| `sum_over_time`, `avg_over_time`, `quantile_over_time` | need `unwrap` |
| `absent_over_time` | alert when a service goes silent |

```logql
sum by (status) (count_over_time({service_name="checkout"} | logfmt [5m]))
```

```logql
sum(rate({service_name="checkout"} | logfmt | status >= 500 [1m]))
  / sum(rate({service_name="checkout"}[1m]))
```

`unwrap` picks a label as the sample value. `duration()` converts `720ms` to seconds, and `bytes()` converts `1.5KiB`:

```logql
quantile_over_time(0.95, {service_name="checkout"} | logfmt | unwrap duration(duration) [5m]) by (path)
```

Aggregators (`sum`, `topk`, `by`, `without`) work as in Prometheus. Alert rules in Loki's ruler use the same expressions.

> **Note:** A metric over logs is only as good as the log format. For a request-rate or error-ratio SLI prefer a real counter or histogram ([SLIs]({{ site.baseurl }}{% link _obs/02-03-measuring-indicators.md %})) and keep LogQL metrics for gaps, rare events and ad hoc questions.

> **Key idea:** Select streams with labels, filter lines before you parse, and wrap in a range function only when you need a number.

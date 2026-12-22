---
title: "Logs model"
order: 4
level: otel-concepts
summary: "The OTel log record, the bridge API that wraps your existing logger, trace correlation through trace_id and span_id, and events."
topics: ["logs", "log record", "bridge", "correlation"]
takeaways:
  - "Keep your existing logger: an appender behind the Logs Bridge API turns each line into an OTel log record."
  - "`SeverityNumber` runs 1 to 24 across languages, so \"at least WARN\" is `>= 13` whatever the logger calls it."
  - "A log written inside an active span carries its `trace_id` and `span_id`, so you can jump from trace to logs and back."
  - "Background jobs often need their own root span, or their logs have empty IDs."
  - "An event is a log record with an `EventName`; use it when you want to count or alert on the occurrence."
---

## Keep your logger

OTel does not ask you to rewrite your logging calls. Traces and metrics have a new API you call directly; for logs the **Logs Bridge API** sits *behind* the logger you already use (Python `logging`, Java Logback or Log4j, Go `slog`...). A small **appender** converts each log line into an OTel log record.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Your code calls its normal logger. A bridge appender converts the line into a log record and copies the trace and span IDs from the active span. The log SDK processes the record and the OTLP exporter sends it.">
    <defs><marker id="o0404-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 95H241" marker-end="url(#o0404-arrow)" />
    <path class="edge" d="M411 95H491" marker-end="url(#o0404-arrow)" />
    <path class="edge" d="M621 95H681" marker-end="url(#o0404-arrow)" />
    <path class="edge" d="M326 41V70" marker-end="url(#o0404-arrow)" />
    <text class="edge-label" x="196" y="83">emit</text>
    <text class="edge-label" x="451" y="83">record</text>
    <text class="edge-label" x="651" y="83">send</text>
    <text class="edge-label" x="375" y="59">trace ids</text>
    <g class="node node--proc"><rect x="1" y="70" width="150" height="50" rx="8" /><text x="76" y="95">logger.info()</text></g>
    <g class="node node--call"><rect x="241" y="70" width="170" height="50" rx="8" /><text x="326" y="95">bridge appender</text></g>
    <g class="node node--muted"><rect x="241" y="1" width="170" height="40" rx="8" /><text x="326" y="21">active span</text></g>
    <g class="node node--proc"><rect x="491" y="70" width="130" height="50" rx="8" /><text x="556" y="95">Log SDK</text></g>
    <g class="node node--ok"><rect x="681" y="70" width="80" height="50" rx="8" /><text x="721" y="95">OTLP</text></g>
  </svg>
  <figcaption>The application keeps its logger; the appender adds resource, scope and trace context on the way out</figcaption>
</figure>

The bridge API is meant for appender authors, not for application code. Hands-on setup is in [Logs bridge]({{ site.baseurl }}{% link _obs/05-05-logs-bridge.md %}).

## The log record

| Field | Meaning |
|---|---|
| `Timestamp` | when the event happened (from the source) |
| `ObservedTimestamp` | when OTel saw it; used if there is no source time |
| `SeverityNumber` | 1-24: TRACE 1-4, DEBUG 5-8, INFO 9-12, WARN 13-16, ERROR 17-20, FATAL 21-24 |
| `SeverityText` | the original level name, as written |
| `Body` | the message; can be a string or structured data |
| `Attributes` | key-value context: `user_agent.original`, your own fields |
| `TraceId`, `SpanId`, `TraceFlags` | the span active when the line was written |
| `EventName` | set only when the record is an **event** |
| Resource, scope | who produced it (shared by many records) |

Severity numbers let you compare levels across languages: "at least `WARN`" is `>= 13`, whatever the logger calls it.

## Correlation: the whole point

When a log is written inside an active span, the SDK copies its `trace_id` and `span_id` into the record. That gives you both directions:

| From | To | How |
|---|---|---|
| a slow trace | its log lines | filter logs by `trace_id` |
| an error log | the whole request | open the trace with the same ID |

Logs written outside any span have empty IDs. Background jobs often need their own root span for this reason.

## Events

An **event** is a log record with an `EventName`: a named, structured happening such as `order.placed`, with attributes that follow a documented schema. Every event is a log record, but plenty of log records are plain messages. Use a name when you want to count or alert on the occurrence rather than read a sentence.

## A real record

OTLP/JSON, `severityNumber` 17 is `ERROR`. The resource and scope sit above the record, once per batch:

```json
{
  "resourceLogs": [{
    "resource": {"attributes": [
      {"key": "service.name", "value": {"stringValue": "checkout"}}
    ]},
    "scopeLogs": [{
      "scope": {"name": "checkout.payments", "version": "1.4.0"},
      "logRecords": [{
        "timeUnixNano": "1767225600410000000",
        "severityNumber": 17,
        "severityText": "ERROR",
        "body": {"stringValue": "payment gateway did not answer"},
        "attributes": [
          {"key": "payment.attempt", "value": {"intValue": "3"}}
        ],
        "traceId": "5b8aa5a2d2c872e8321cf37308d69df2",
        "spanId": "051581bf3cb55c13"
      }]
    }]
  }]
}
```

## Logs you cannot change

For files and third-party software, run the Collector's `filelog` receiver and parse the lines there; see [Collector architecture]({{ site.baseurl }}{% link _obs/06-01-collector-architecture.md %}). Write structured logs where you can ([useful logs]({{ site.baseurl }}{% link _srs/15-04-useful-logs.md %})), and keep secrets and personal data out of `Body` and attributes ([privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %})).

> **Note:** the logs signal is stable in the spec, but language SDKs differ. At the time of writing the docs list it as stable for Java, Go, .NET and Rust, and still in development for Python and JavaScript. Check your language's status page before you commit.

> **Key idea:** keep your existing logger and let a bridge turn lines into log records that carry `trace_id` and `span_id`, so every log can be joined to its trace.

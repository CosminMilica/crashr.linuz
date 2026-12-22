---
title: "Logs bridge"
order: 5
level: instrumentation
summary: "Keep your logging library and bridge it to OpenTelemetry: trace IDs on every record, OTLP or stdout, with Python logging and Java Logback."
topics: ["logs bridge", "correlation", "logging handler", "logback"]
takeaways:
  - "There is no OpenTelemetry logger for app code: keep your logging library and bridge it so records get the trace and span ID."
  - "In Python, export records over OTLP with the `LoggingHandler` from `opentelemetry-instrumentation-logging`."
  - "If a shipper collects stdout, the IDs must be in the line itself; `LoggingInstrumentor` adds `otelTraceID` and `otelSpanID`."
  - "The Java agent bridges Logback and Log4j automatically; without it, use the Logback appender and `OpenTelemetryAppender.install`."
  - "OTLP from the app is lost if the process dies; stdout plus a node agent survives most crashes."
---

## You do not write logs with OpenTelemetry

There is no "OpenTelemetry logger" for application code. You keep `logging` (Python), Logback or Log4j (Java), `slog` (Go). A **bridge** (a handler or appender) turns each record into an OpenTelemetry log record and adds the trace ID and span ID of the span that is current when you log. That pair is the correlation: from a log line you jump to its trace, from a span you list its logs.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Application code calls the logging library inside an active span. A bridge handler reads the current span and creates a log record carrying the trace ID and span ID. From there the record can go through the SDK to a Collector over OTLP, or the same IDs can be written into the stdout line for a log shipper to collect.">
    <defs><marker id="o0505-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 50H231" marker-end="url(#o0505-arrow)" />
    <path class="edge" d="M411 50H481" marker-end="url(#o0505-arrow)" />
    <path class="edge" d="M321 80V122H481" marker-end="url(#o0505-arrow)" />
    <text class="edge-label" x="196" y="38">record</text>
    <text class="edge-label" x="446" y="38">OTLP</text>
    <text class="edge-label" x="400" y="114">IDs in line</text>
    <g class="node node--proc"><rect x="1" y="25" width="160" height="50" rx="8" /><text x="81" y="50">log.warning()</text></g>
    <g class="node node--call"><rect x="231" y="20" width="180" height="60" rx="8" /><text x="321" y="40">Bridge handler</text><text x="321" y="62">adds trace_id</text></g>
    <g class="node node--ok"><rect x="481" y="20" width="180" height="60" rx="8" /><text x="571" y="40">SDK + exporter</text><text x="571" y="62">to Collector</text></g>
    <g class="node node--muted"><rect x="481" y="104" width="180" height="40" rx="8" /><text x="571" y="124">stdout line</text></g>
  </svg>
  <figcaption>The bridge reads the current span at the moment of the call; logging outside a span carries no IDs</figcaption>
</figure>

## Python: two separate jobs

The `LoggingHandler` and the SDK log modules moved in 2026. In SDK 1.46 use `opentelemetry.sdk.logs` (the `_logs` names are deprecated aliases) and take the handler from `opentelemetry-instrumentation-logging`; the SDK's own `LoggingHandler` was removed.

```
pip install opentelemetry-sdk opentelemetry-instrumentation-logging opentelemetry-exporter-otlp-proto-http
```

**Job 1: export records over OTLP.**

```python
import logging
from opentelemetry.sdk.logs import LoggerProvider
from opentelemetry.sdk.logs.export import BatchLogRecordProcessor
from opentelemetry.exporter.otlp.proto.http.log_exporter import OTLPLogExporter
from opentelemetry.instrumentation.logging.handler import LoggingHandler
from opentelemetry.logs import set_logger_provider

provider = LoggerProvider()
provider.add_log_record_processor(BatchLogRecordProcessor(OTLPLogExporter()))
set_logger_provider(provider)

log = logging.getLogger("checkout")
log.setLevel(logging.INFO)
log.addHandler(LoggingHandler(level=logging.INFO, logger_provider=provider))
```

We ran this shape with the console exporter in SDK 1.46.2: inside a span the record carried `trace_id` and `span_id`, and `log.error("...", exc_info=True)` put the traceback in the body. The old `_log_exporter` module name still imports but warns since 1.46.

**Job 2: put the IDs in your stdout lines.** If a shipper (Alloy, Fluent Bit) collects stdout, the IDs must be in the line itself.

```python
from opentelemetry.instrumentation.logging import LoggingInstrumentor
LoggingInstrumentor().instrument(inject_trace_context=True)   # adds otelTraceID, otelSpanID to every record
```

The record now has `otelTraceID` and `otelSpanID` fields for your formatter. A quick start is `set_logging_format=True`, which prints `trace_id=… span_id=…` in a default format (tested). With `opentelemetry-instrument`, set `OTEL_PYTHON_LOG_CORRELATION=true`; the OTLP log bridge is on by default since Python 1.40 (tell it to stop with `OTEL_PYTHON_LOG_AUTO_INSTRUMENTATION=false`).

## Java: Logback

With the Java agent nothing to do: Logback and Log4j are bridged automatically. Without it, add `opentelemetry-logback-appender-1.0`, declare the appender next to your console appender, and give it your SDK once at startup:

```xml
<appender name="OpenTelemetry"
          class="io.opentelemetry.instrumentation.logback.appender.v1_0.OpenTelemetryAppender"/>
<root level="INFO">
  <appender-ref ref="console"/>
  <appender-ref ref="OpenTelemetry"/>
</root>
```

```java
OpenTelemetryAppender.install(openTelemetrySdk);
```

To print IDs on the console line, the separate `opentelemetry-logback-mdc-1.0` module copies them into the MDC (`trace_id`, `span_id`) for your pattern. See also [Useful logs]({{ site.baseurl }}{% link _srs/15-04-useful-logs.md %}) and [Privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}).

## OTLP or stdout?

| | OTLP from the app | stdout, collected by an agent |
|---|---|---|
| Delivery | app retries and buffers; lost if the process dies | kernel and runtime buffer; survives most crashes |
| Coupling | needs the SDK and a reachable Collector | none; app only writes lines |
| Structure | attributes arrive typed | JSON lines, parsed later |
| Correlation | built in | needs IDs in the line |
| Default choice | when you already ship traces | containers on Kubernetes with a node agent |

Many teams do both in one place: write JSON to stdout with the IDs, and let the node agent ship it. Whichever you pick, redact before data leaves ([OTTL transform]({{ site.baseurl }}{% link _obs/06-05-ottl-transform.md %})).

> **Key idea:** Keep your logging library, bridge it, and make sure every line carries the trace ID and span ID: that pair is what turns three separate signals into one investigation.

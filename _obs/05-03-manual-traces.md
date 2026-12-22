---
title: "Manual traces"
order: 3
level: instrumentation
summary: "Create spans yourself with the Python SDK: tracer provider, nested spans, attributes, events, errors and status. Go and Java equivalents in one table."
topics: ["tracer provider", "spans", "attributes", "record_exception"]
takeaways:
  - "Configure the SDK once at startup; everywhere else code uses only the API, as in `trace.get_tracer(...)`."
  - "`start_as_current_span` makes a span current, so spans started inside it nest as children with no ID passing."
  - "Use attributes for searchable facts, events for moments in a span and links for causal relations that are not parent-child."
  - "A span notices a passing exception and sets `ERROR` with an `exception` event; call `record_exception` when you handle it."
  - "Leave success `UNSET`, and never put secrets or card numbers in attributes."
---

## Setup once, use everywhere

Manual instrumentation has two halves. The **SDK** is configured once at startup (where to send data, which resource). The **API** is what the rest of your code calls: `trace.get_tracer(...)`. Libraries use only the API, so they stay silent until an application installs an SDK.

```python
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider(resource=Resource.create({"service.name": "checkout"}))
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
trace.set_tracer_provider(provider)

tracer = trace.get_tracer("checkout.orders")   # name of your module or library
```

`OTLPSpanExporter()` with no arguments reads `OTEL_EXPORTER_OTLP_ENDPOINT` (default `http://localhost:4318`). For local tests swap in `ConsoleSpanExporter`. `BatchSpanProcessor` exports in the background; call `provider.shutdown()` at exit so the last batch is not lost. See [SDK configuration]({{ site.baseurl }}{% link _obs/05-06-sdk-configuration.md %}) for the environment variables.

## Spans nest by context

`start_as_current_span` makes the new span the current one. A span started inside it becomes its child, with no ID passing.

<figure class="flow" style="--w: 644px">
  <svg viewBox="-2 -2 644 214" role="img" aria-label="A span tree. The root span 'place order' has three children: 'validate cart', 'charge card' and 'save order'. The span 'charge card' has one child of its own, 'bank API call'.">
    <defs><marker id="o0503-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M320 40V60H100V80" marker-end="url(#o0503-arrow)" />
    <path class="edge" d="M320 40V80" marker-end="url(#o0503-arrow)" />
    <path class="edge" d="M320 40V60H540V80" marker-end="url(#o0503-arrow)" />
    <path class="edge" d="M320 120V160" marker-end="url(#o0503-arrow)" />
    <text class="edge-label" x="370" y="146">child of</text>
    <g class="node node--proc"><rect x="240" y="0" width="160" height="40" rx="8" /><text x="320" y="20">place order</text></g>
    <g class="node node--proc"><rect x="20" y="80" width="160" height="40" rx="8" /><text x="100" y="100">validate cart</text></g>
    <g class="node node--call"><rect x="240" y="80" width="160" height="40" rx="8" /><text x="320" y="100">charge card</text></g>
    <g class="node node--proc"><rect x="460" y="80" width="160" height="40" rx="8" /><text x="540" y="100">save order</text></g>
    <g class="node node--muted"><rect x="240" y="160" width="160" height="40" rx="8" /><text x="320" y="180">bank API call</text></g>
  </svg>
  <figcaption>The current span at the moment a new span starts becomes its parent</figcaption>
</figure>

```python
def place_order(card):
    with tracer.start_as_current_span("place order", attributes={"order.items": 2}) as span:
        span.add_event("cart validated")
        charge(card)

def charge(card):
    with tracer.start_as_current_span("charge card") as span:   # child of "place order"
        span.set_attribute("payment.method", "card")
        ...
```

A decorator does the same for a whole function: `@tracer.start_as_current_span("charge card")`. Use `trace.get_current_span()` to add data to a span that an agent or framework already started. `start_span` (no "current") is for work that outlives the block, such as a task you hand to another thread; pass its context explicitly.

## Attributes, events, links

| Piece | Use it for | Example |
|---|---|---|
| Attribute | facts about this operation, searchable | `order.items=2`, `payment.method=card` |
| Event | a moment inside the span | `span.add_event("cart validated")` |
| Link | a causal relation that is not parent-child | batch job span linking to the request spans it processes |

Prefer standard names from the semantic conventions (`http.request.method`, `db.system.name`) and your own dotted names with a namespace (`order.items`). Put high-cardinality IDs here, not in metric labels ([Cardinality and events]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %})). Never put secrets or card numbers in attributes.

## Errors

By default the span context manager does not swallow an exception, but it **notices** it passing through: it adds an `exception` event and sets status `ERROR`, then the exception continues upward. In a test run with SDK 1.46.2, a `ValueError` raised inside `charge card` produced `status_code: ERROR` plus an `exception` event with type, message and stack trace, with no extra code.

When you handle the exception yourself, record it explicitly:

```python
from opentelemetry.trace import Status, StatusCode

try:
    charge(card)
except PaymentDeclined as exc:
    span.record_exception(exc)
    span.set_status(Status(StatusCode.ERROR, "payment declined"))
```

Leave the status `UNSET` for success. `OK` is only for a span you want to force to "good" over a library's opinion. A 404 on the server side is usually not a span error; the HTTP conventions say when it is.

## Other languages

| | Go | Java |
|---|---|---|
| Tracer | `otel.Tracer("checkout.orders")` | `openTelemetry.getTracer("checkout.orders")` |
| Start | `ctx, span := tracer.Start(ctx, "charge card"); defer span.End()` | `Span span = tracer.spanBuilder("charge card").startSpan(); try (Scope s = span.makeCurrent()) { … } finally { span.end(); }` |
| Error | `span.RecordError(err); span.SetStatus(codes.Error, "declined")` | `span.recordException(e); span.setStatus(StatusCode.ERROR)` |

Go passes the parent through the `ctx` argument, so you must pass `ctx` on to every call. Java uses thread-local context unless you hand work to another thread. With the Java agent, `@WithSpan` on a method is the shortest way to add a span.

> **Key idea:** Install the SDK once at startup, then create spans with the API; nesting follows the current context, status `ERROR` plus a recorded exception marks failures, and attributes carry the detail you will search by.

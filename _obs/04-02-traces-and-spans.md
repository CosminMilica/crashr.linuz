---
title: "Traces and spans"
order: 2
level: otel-concepts
summary: "A trace is a tree of spans: span context, kinds, attributes, events, links and status, with a real OTLP/JSON span."
topics: ["traces", "spans", "span kind", "status"]
takeaways:
  - "A trace is all spans sharing one `trace_id`, linked by parent pointers into a tree; the span with no parent is the root."
  - "Keep span names low-cardinality (`GET /checkout`, not `GET /checkout/8431`) and set attributes at creation, for the sampler."
  - "Span kinds are `SERVER`, `CLIENT`, `PRODUCER`, `CONSUMER` and `INTERNAL`; backends use them to draw service maps."
  - "Leave successful spans `Unset`; a `SERVER` span is `Error` for 5xx but not 4xx."
  - "Events mark a moment inside a span, such as an exception; links connect related spans in other traces."
---

## A trace is a tree of spans

A **span** is one timed unit of work: an incoming request, a database call, a function. A **trace** is all the spans that share one `trace_id`, linked by parent pointers into a tree. The span with no parent is the **root**.

<figure class="flow" style="--w: 604px">
  <svg viewBox="-2 -2 604 234" role="img" aria-label="A trace tree. The root span is a server span called GET /checkout. It has two child client spans: SELECT orders and POST /pay. Under POST /pay there is one more server span, POST /pay, which belongs to the payment service.">
    <defs><marker id="o0402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M260 51V70H101V90" marker-end="url(#o0402-arrow)" />
    <path class="edge" d="M340 51V70H499V90" marker-end="url(#o0402-arrow)" />
    <path class="edge" d="M499 140V180" marker-end="url(#o0402-arrow)" />
    <text class="edge-label" x="545" y="164">child of</text>
    <g class="node node--proc"><rect x="185" y="1" width="230" height="50" rx="8" /><text x="300" y="19">GET /checkout</text><text x="300" y="39">SERVER, root</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="200" height="50" rx="8" /><text x="101" y="108">SELECT orders</text><text x="101" y="128">CLIENT</text></g>
    <g class="node node--muted"><rect x="399" y="90" width="200" height="50" rx="8" /><text x="499" y="108">POST /pay</text><text x="499" y="128">CLIENT</text></g>
    <g class="node node--call"><rect x="399" y="180" width="200" height="50" rx="8" /><text x="499" y="198">POST /pay</text><text x="499" y="218">SERVER (payment)</text></g>
  </svg>
  <figcaption>Each span points to its parent; the last span lives in another service but joins the same trace</figcaption>
</figure>

## What a span carries

| Field | Meaning |
|---|---|
| name | low-cardinality label, such as `GET /checkout` (never `GET /checkout/8431`) |
| span context | `trace_id` (16 bytes), `span_id` (8 bytes), trace flags, trace state: the part that crosses process boundaries |
| parent span id | empty for the root |
| start and end time | nanoseconds since epoch |
| kind | the role of the span (see below) |
| attributes | key-value metadata about this operation |
| events | timestamped notes inside the span |
| links | pointers to spans in other traces |
| status | `Unset`, `Ok` or `Error` |

Attribute keys are strings. Values are strings, booleans, integers, floats or arrays of those. Set attributes **when you create the span** when you can: the sampler only sees what exists at that moment.

## Span kinds

| Kind | Use for | Typical parent |
|---|---|---|
| `SERVER` | handling an incoming remote call | a remote `CLIENT` |
| `CLIENT` | making an outgoing remote call (HTTP, DB, RPC) | any local span |
| `PRODUCER` | putting a message on a queue | any local span |
| `CONSUMER` | processing a message from a queue | a `PRODUCER` (or a link) |
| `INTERNAL` | work inside the process (the default) | any local span |

Backends use kind to draw service maps and to compute RED metrics per service edge.

## Status: do not overuse Ok

| Status | Meaning |
|---|---|
| `Unset` | the default: finished with no error found |
| `Error` | the operation failed; add a short message only if the HTTP code or `error.type` does not already say it |
| `Ok` | a developer's explicit final word: nothing may override it |

Leave successful spans `Unset`. For HTTP, the semantic conventions say a `SERVER` span stays `Unset` for 4xx (the client was wrong, not you) and becomes `Error` for 5xx. A `CLIENT` span is `Error` for both.

## Events and links

An **event** marks a moment inside a span: a retry, a cache miss, an exception. Exceptions are events named `exception` with `exception.type`, `exception.message` and `exception.stacktrace`. If the time does not matter, use an attribute instead.

A **link** connects causally related spans that are not parent and child: a batch job that processes 50 queued messages links to the 50 producer spans, and a message consumer that starts a new trace links back to the one that enqueued it.

## A real span

The same server span as OTLP/JSON, with semantic-convention names. IDs are hex strings, times are nanoseconds, and `kind` 2 is `SERVER`:

```json
{
  "traceId": "5b8aa5a2d2c872e8321cf37308d69df2",
  "spanId": "051581bf3cb55c13",
  "name": "GET /checkout",
  "kind": 2,
  "startTimeUnixNano": "1767225600000000000",
  "endTimeUnixNano":   "1767225600412000000",
  "attributes": [
    {"key": "http.request.method",       "value": {"stringValue": "GET"}},
    {"key": "http.route",                "value": {"stringValue": "/checkout"}},
    {"key": "url.path",                  "value": {"stringValue": "/checkout"}},
    {"key": "url.scheme",                "value": {"stringValue": "https"}},
    {"key": "http.response.status_code", "value": {"intValue": "500"}},
    {"key": "error.type",                "value": {"stringValue": "500"}}
  ],
  "events": [{
    "name": "exception",
    "timeUnixNano": "1767225600410000000",
    "attributes": [
      {"key": "exception.type",    "value": {"stringValue": "PaymentTimeout"}},
      {"key": "exception.message", "value": {"stringValue": "payment gateway did not answer"}}
    ]
  }],
  "status": {"code": 2}
}
```

Note that `parentSpanId` is missing: that is how you recognize a root span. Section 5 shows how to create these spans in code.

> **Key idea:** a trace is a tree of spans tied together by trace and parent IDs; keep span names low-cardinality, pick the right kind, and mark `Error` only for real failures.

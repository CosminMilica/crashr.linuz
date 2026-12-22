---
title: "Context propagation"
order: 5
level: otel-concepts
summary: "How trace identity crosses service boundaries: W3C traceparent and tracestate, baggage, propagators, and what not to trust from outside."
topics: ["traceparent", "tracestate", "baggage", "propagators"]
takeaways:
  - "Propagation is inject on the way out, extract on the way in; HTTP and gRPC libraries do both for you."
  - "`traceparent` has four fields: version, trace-id, the caller's span id as parent-id, and flags where `01` means sampled."
  - "Baggage carries your own data to every downstream call and never enters telemetry unless you copy it; keep secrets out."
  - "Every service on the path must share a propagator (default `OTEL_PROPAGATORS=tracecontext,baggage`) or the trace breaks."
  - "At the public edge, consider ignoring incoming context: a forged `sampled=01` can force you to record everything."
---

## Why a trace needs propagation

A span only knows its parent if the parent's identity reaches it. Inside one process the SDK keeps the **context** (the current span and baggage) in a thread-local or async-local store. Between processes, a **propagator** writes it into the message, and the receiver reads it back:

<figure class="flow" style="--w: 664px">
  <svg viewBox="-2 -2 664 114" role="img" aria-label="The checkout service has a CLIENT span. Its propagator injects the context into the HTTP request headers as traceparent. The payment service extracts the header and starts a SERVER span whose parent is the checkout span.">
    <defs><marker id="o0405-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 55H421" marker-end="url(#o0405-arrow)" />
    <text class="edge-label" x="331" y="40">HTTP request</text>
    <text class="edge-label" x="331" y="78">traceparent</text>
    <g class="node node--proc"><rect x="1" y="25" width="240" height="60" rx="8" /><text x="121" y="45">checkout</text><text x="121" y="67">inject into headers</text></g>
    <g class="node node--ok"><rect x="421" y="25" width="240" height="60" rx="8" /><text x="541" y="45">payment</text><text x="541" y="67">extract from headers</text></g>
  </svg>
  <figcaption>The sender injects into a carrier (HTTP headers, message headers); the receiver extracts from the same carrier</figcaption>
</figure>

For HTTP and gRPC, instrumentation libraries do both steps. You only write inject and extract code for protocols nobody instrumented yet, and then only through the Propagators API.

## traceparent

W3C Trace Context is the default propagator. One header, four dash-separated fields:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>00</code><small>version</small></span>
    <span class="part part--plain"><code>-</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>4bf92f3577b34da6a3ce929d0e0e4736</code><small>trace-id (16 bytes)</small></span>
    <span class="part part--plain"><code>-</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>00f067aa0ba902b7</code><small>parent-id (8 bytes)</small></span>
    <span class="part part--plain"><code>-</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>01</code><small>trace-flags</small></span>
  </div>
  <figcaption>The value of <code>traceparent</code>, written in lower-case hex</figcaption>
</figure>

| Field | Rule |
|---|---|
| version | `00` today; `ff` is invalid |
| trace-id | 32 hex chars, never all zeros: stays the same for the whole trace |
| parent-id | 16 hex chars, never all zeros: the span ID of the **caller**, so the receiver makes it its parent |
| trace-flags | bit `01` = sampled: the caller recorded this trace |

A receiver with an invalid `traceparent` ignores it and starts a new trace. Level 2 of the spec, still a candidate recommendation, adds a `random` flag that says the trace-id bytes are random; OTel's newer probability sampler relies on it ([Sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %})).

## tracestate

`tracestate` is an optional list of `vendor=value` pairs that travels with `traceparent`. A vendor may add or update its own key; nobody may read meaning into another's. OTel uses its own `ot=` key to carry sampling information.

```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
tracestate: acme=checkout-eu
```

## Baggage

**Baggage** is a separate key-value list that rides along in the `baggage` header. Unlike the trace context it carries *your* data, for example a customer tier set at the edge so deep services can use it:

```
baggage: customer.tier=gold,region=eu-west
```

| | Trace context | Baggage |
|---|---|---|
| Content | IDs and flags | any keys you choose |
| Goes into telemetry | automatically (as span parent, log IDs) | **never**, until you copy it into attributes |
| Risk | low | any service on the path can read it |

> **Note:** baggage is sent to every downstream call, including third parties, and it has no integrity check. Never put credentials or personal data in it, never use it for authorization, and when you copy entries into attributes copy only keys you expect.

## Choosing propagators

The default list is `tracecontext,baggage`. Set it with an environment variable; order matters for extraction:

```bash
export OTEL_PROPAGATORS=tracecontext,baggage
# mixed estate: also read and write B3 from an older mesh
export OTEL_PROPAGATORS=tracecontext,baggage,b3multi
```

Every service on the request path must agree on at least one format, or the trace breaks into pieces at the first mismatch. Proxies and gateways must forward the headers too.

## Security at the edge

Anyone can send you a `traceparent`. At the public edge, consider ignoring incoming context (start a new trace, and link to the caller's one) and strip trace and baggage headers from calls to third parties. A forged `sampled=01` can force you to record every request.

> **Key idea:** propagation is inject on the way out and extract on the way in; `traceparent` carries the trace ID and the caller's span ID, baggage carries your own data, and neither should be trusted or leaked across the public edge.

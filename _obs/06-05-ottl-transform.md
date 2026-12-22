---
title: "OTTL & transform"
order: 5
level: collector
summary: "The OpenTelemetry Transformation Language and the transform processor: statements, contexts and the recipes you use most (redact, rename, drop)."
topics: ["OTTL", "transform", "redaction"]
takeaways:
  - "OTTL is one small language used by `transform`, `filter`, `routing`, `count` and `tail_sampling`: a function plus a `where`."
  - "Start paths with a context prefix: `span`, `spanevent`, `metric`, `datapoint`, `log`, `resource` or `scope`."
  - "`error_mode: ignore` logs a failing statement and carries on, while `propagate` drops the whole payload."
  - "`transform` rewrites (`delete_key`, `replace_pattern`, `SHA256`), and `filter` drops when its condition is true."
  - "Run cheap `filter` rules before `transform` and keep statements narrow with `where`; redaction here is a safety net, not the plan."
---

## One language, many components

**OTTL** is the small language the Collector uses to say "find this telemetry and change it". The same conditions power the `transform` and `filter` processors, the `routing` and `count` connectors and the `tail_sampling` policy `ottl_condition`. Learn it once.

A statement is a function call, optionally followed by a condition:

```
set(span.attributes["tier"], "critical") where resource.attributes["service.name"] == "checkout"
```

The transform processor is **stable** for traces, metrics and logs. Profiles support is in development.

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 118" role="img" aria-label="The transform processor takes each statement in order and applies it to every item. If the where clause is true, or there is none, the function runs. Either way the item moves on to the next statement.">
    <defs><marker id="o0605-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 54L170 54" marker-end="url(#o0605-arrow)" />
    <path class="edge" d="M310 54L360 54" marker-end="url(#o0605-arrow)" />
    <path class="edge" d="M510 54L560 54" marker-end="url(#o0605-arrow)" />
    <path class="edge" d="M240 88V108H650V76" marker-end="url(#o0605-arrow)" />
    <text class="edge-label" x="335" y="44">yes</text>
    <text class="edge-label" x="420" y="100">no: skip</text>
    <g class="node node--muted"><rect x="0" y="32" width="120" height="44" rx="8" />
      <text x="60" y="54">next item</text>
    </g>
    <g class="node node--call"><rect x="170" y="20" width="140" height="68" rx="8" />
      <text x="240" y="43">where clause</text>
      <text x="240" y="65">true?</text>
    </g>
    <g class="node node--proc"><rect x="360" y="32" width="150" height="44" rx="8" />
      <text x="435" y="54">run function</text>
    </g>
    <g class="node node--ok"><rect x="560" y="32" width="180" height="44" rx="8" />
      <text x="650" y="54">next statement</text>
    </g>
  </svg>
  <figcaption>Statements run top to bottom for every span, metric or log record</figcaption>
</figure>

## Paths and contexts

A path starts with a **context** that tells OTTL which object you mean.

| Signal | Context prefixes you can use |
|---|---|
| traces: `trace_statements` | `resource`, `scope`, `span`, `spanevent` |
| metrics: `metric_statements` | `resource`, `scope`, `metric`, `datapoint`, `exemplar` |
| logs: `log_statements` | `resource`, `scope`, `log` |

Write the prefix in the path (`span.attributes["x"]`, `log.body`, `datapoint.attributes["y"]`). The processor works out the context from your paths. The older form with a separate `context:` field and bare `attributes["x"]` still works, but new configs should use prefixed paths.

`error_mode` decides what a failing statement does. `ignore` (the default) logs it and carries on. `propagate` drops the whole payload: avoid it unless you want that.

## Recipes

```yaml
processors:
  transform/clean:
    error_mode: ignore
    trace_statements:
      - delete_key(span.attributes, "http.request.header.authorization")
      - replace_pattern(span.attributes["url.query"], "token=[^&]*", "token=REDACTED")
      - set(span.attributes["enduser.id"], SHA256(span.attributes["enduser.id"])) where span.attributes["enduser.id"] != nil
      - set(span.attributes["peer.service"], span.attributes["server.address"]) where span.attributes["peer.service"] == nil
    metric_statements:
      - set(metric.name, "checkout.requests") where metric.name == "checkout_requests_total"
      - delete_key(datapoint.attributes, "user_id")
    log_statements:
      - set(log.severity_number, SEVERITY_NUMBER_WARN) where IsString(log.body) and IsMatch(log.body, "(?i)deprecated")
      - replace_all_patterns(log.attributes, "value", "\\b\\d{16}\\b", "<card>")
```

| Goal | Function |
|---|---|
| remove an attribute | `delete_key`, `delete_matching_keys` |
| mask part of a value | `replace_pattern`, `replace_all_patterns` |
| pseudonymise | `SHA256(value)` |
| fill a default | `set(...) where x == nil` |
| rename a metric or attribute | `set` the new name, `delete_key` the old one |
| cap size | `truncate_all`, `limit` |

## Dropping is a different processor

`transform` rewrites; to **drop** data use `filter`. A condition that is true means the item is dropped:

```yaml
processors:
  filter/drop:
    error_mode: ignore
    trace_conditions:
      - 'span.attributes["url.path"] == "/healthz"'
    log_conditions:
      - 'log.severity_number < SEVERITY_NUMBER_INFO'
```

Dropped health checks and debug logs are the cheapest savings you will find. Redaction here is a safety net, not the plan: see [Privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}) for not emitting secrets in the first place.

> **Note:** Cost grows with the number of statements and the volume. Put cheap `filter` rules before `transform`, and match with `where` clauses so a statement skips most items. Run `validate`: it rejects unknown functions and mixed contexts.

> **Key idea:** OTTL lets one statement find and change telemetry; use `transform` to rewrite, `filter` to drop, and keep every statement narrow and cheap.

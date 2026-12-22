---
title: "Resources & semconv"
order: 6
level: otel-concepts
summary: "Resources say who produced telemetry, scopes say which library, semantic conventions say what to name things; schema URLs and stability levels keep names from drifting."
topics: ["resource", "service.name", "semantic conventions", "schema URL"]
takeaways:
  - "A resource describes the emitting process and is fixed at start-up; set `service.name`, or it becomes `unknown_service`."
  - "`OTEL_SERVICE_NAME` beats `service.name` in `OTEL_RESOURCE_ATTRIBUTES`; detectors fill in host, container and Kubernetes details."
  - "The scope names the library that produced the telemetry, so you can find a bad library version or switch it off."
  - "Semantic conventions fix names and units; HTTP and database client are stable, messaging is still in development."
  - "Know old and stable names (`http.method` vs `http.request.method`); name your own attributes in your namespace."
---

## Three layers of context

Every piece of telemetry answers three questions, and OTLP stores each answer once per batch, not once per item:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Resource</span><span class="stack-mode">who produced it</span></div>
    <ul><li>service.name</li><li>service.version</li><li>k8s.pod.name</li><li>deployment.environment.name</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Instrumentation scope</span><span class="stack-mode">which code</span></div>
    <ul><li>name</li><li>version</li><li>schema URL</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Signal data</span><span class="stack-mode">what happened</span></div>
    <ul><li>span, data point or log record</li><li>its own attributes</li></ul>
  </div>
  <figcaption>Resource wraps scopes, scopes wrap data: the same nesting you saw in the OTLP/JSON examples</figcaption>
</figure>

## Resource

A **resource** describes the entity that emits telemetry. It is attached to the SDK providers at start-up and cannot change afterwards, so every span, metric and log from that process carries it.

| Attribute | Notes |
|---|---|
| `service.name` | **required** in practice; same for all replicas. Default is `unknown_service`, which makes dashboards useless |
| `service.namespace` | optional group of related services |
| `service.version` | the release, so you can compare before and after a deploy |
| `service.instance.id` | unique per replica |
| `deployment.environment.name` | `production`, `staging`... |
| `k8s.namespace.name`, `k8s.pod.name`, `k8s.deployment.name`, `k8s.node.name` | where it runs |
| `telemetry.sdk.name`, `.language`, `.version` | set by the SDK itself |

Set them with environment variables, or let **resource detectors** (host, process, container, Kubernetes, cloud) fill in the rest:

```bash
export OTEL_SERVICE_NAME=checkout
export OTEL_RESOURCE_ATTRIBUTES=service.version=2.8.1,deployment.environment.name=production
```

`OTEL_SERVICE_NAME` wins over a `service.name` inside `OTEL_RESOURCE_ATTRIBUTES`. In Kubernetes, the Collector's `k8s_attributes` processor can add the `k8s.*` attributes for you ([Core processors]({{ site.baseurl }}{% link _obs/06-04-core-processors.md %})).

> **Note:** resource attributes are for things that are constant for the process. Do not put request data on them. The reverse also holds: do not copy resource attributes into metric attributes "to be safe".

## Instrumentation scope

The scope is the library or module that created the telemetry, identified by a name and optional version. You pick it when you ask the provider for a tracer, meter or logger. A scope name such as `com.acme.checkout.payments`, or an instrumentation library's own name, lets you see which library version produced a bad span, or switch one library's telemetry off.

## Semantic conventions

**Semantic conventions** (semconv) fix the names, types, units and meaning of attributes, span names and metrics for common cases. Current release: v1.46. The reason is practical: when every HTTP library says `http.request.method`, one dashboard and one alert work for all your services.

| Area | Status (late 2026) |
|---|---|
| HTTP | stable |
| Database client | stable (`db.system.name`...) |
| Messaging | development |
| Kubernetes and cloud resources | mixed: check the page of the attribute |

Stability is stated per page and per attribute. "Development" names may still change; "Stable" names will not be removed.

### Names that changed

Older instrumentation still emits the pre-stable names. Know both when you query:

| Old | Stable |
|---|---|
| `http.method` | `http.request.method` |
| `http.status_code` | `http.response.status_code` |
| `http.url` | `url.full` |
| `http.target` | `url.path`, `url.query` |
| `net.peer.name` | `server.address` |
| `db.system`, `db.statement`, `db.name` | `db.system.name`, `db.query.text`, `db.namespace` |
| `deployment.environment` | `deployment.environment.name` |
| metric `http.server.duration` (ms) | `http.server.request.duration` (s) |

Libraries migrate on their own schedule, controlled by `OTEL_SEMCONV_STABILITY_OPT_IN` (`http`, `database`, or `http/dup` to emit both during a transition). Check what your agent emits before you write queries.

### Use them in your own code

Reuse a convention when one exists (`http.route`, `error.type`). For your own attributes use a namespace you own, in lower-case dotted form: `checkout.cart.size`, never a bare `size`. Never invent names under a standard namespace such as `http.`.

## Schema URLs

A **schema URL** such as `https://opentelemetry.io/schemas/1.46.0` says which semconv version the data follows. A schema file lists the renames between versions, so a backend or the Collector can translate old names to new ones instead of breaking dashboards. SDKs attach it to the resource and scope.

> **Key idea:** a resource says who emitted the data, a scope says which library, and semantic conventions say what names to use; set `service.name` explicitly and follow the stable conventions so one query works across services.

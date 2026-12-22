---
title: "Weighted balancing"
order: 8
level: services
summary: "An alpha feature that lets kube-apiserver replicas report their load to a layer 7 load balancer, so that busy replicas get less traffic: gates, headers and security rules."
topics: ["RequestCostAggregation", "ORCA", "kube-apiserver", "load balancer"]
takeaways:
  - "Replicas of kube-apiserver can be unevenly loaded, so each can report CPU and request rate to a layer 7 load balancer."
  - "It is alpha in v1.38 and needs both the `RequestCostAggregation` gate and `--enable-endpoint-load-metrics`."
  - "The report is sent only when the request carries `endpoint-load-metrics-request: TEXT`, which the API server strips when proxying."
  - "The opt-in header does not authenticate the balancer, so use it only behind trusted ones that strip the response headers."
  - "This is the API server front door, not ordinary Service traffic."
---

## One busy API server

A highly available control plane runs several kube-apiserver replicas behind a load balancer. The load balancer treats them as equal, but the load is not equal. Controllers that must be leader, and clients with long-lived HTTP/2 connections or watches, can pile onto one replica until it is saturated while the others are idle.

**Weighted load balancing** lets each replica tell the load balancer how busy it is, and the load balancer then sends less traffic to the busy ones. It uses the Open Request Cost Aggregation (ORCA) standard for the reports. This lesson is about the API server's own front door, not about Services, but it belongs here as a load balancing feature of the cluster. Ordinary application traffic does not use it.

> **Note:** this is **alpha in v1.38**, behind the `RequestCostAggregation` feature gate, which is **off by default**. It only works on Linux API servers.

## Turning it on

Both of these must be set on **every** kube-apiserver replica:

| Setting | Value |
|---|---|
| feature gate `RequestCostAggregation` | `true` (`--feature-gates=RequestCostAggregation=true`) |
| flag `--enable-endpoint-load-metrics` | `true` |

One without the other does nothing: with only the gate, the capability exists but no report is ever attached to a response; with only the flag, the flag has no effect. To turn it off, remove the flag (or set it to `false`) or disable the gate, and restart the API server. The load balancer then falls back to unweighted routing.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="A client sends requests to a layer 7 load balancer. The load balancer adds the request header endpoint-load-metrics-request TEXT and forwards to three kube-apiserver replicas. Each replica answers with an endpoint-load-metrics header that carries its CPU utilization and requests per second. The load balancer removes that header before it returns the response to the client, and sends less traffic to the replica with the highest load.">
    <defs><marker id="svc8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="5" y="98" width="100" height="44" rx="8" /><text x="55" y="120">clients</text></g>
    <g class="node node--call"><rect x="190" y="88" width="170" height="64" rx="8" /><text x="275" y="110">layer 7</text><text x="275" y="132">load balancer</text></g>
    <g class="node node--ok"><rect x="520" y="15" width="230" height="44" rx="8" /><text x="635" y="37">apiserver  cpu 0.2</text></g>
    <g class="node node--ok"><rect x="520" y="98" width="230" height="44" rx="8" /><text x="635" y="120">apiserver  cpu 0.3</text></g>
    <g class="node node--proc"><rect x="520" y="181" width="230" height="44" rx="8" /><text x="635" y="203">apiserver  cpu 0.9</text></g>
    <path class="edge" d="M105 120H188" marker-end="url(#svc8-head)" />
    <path class="edge" d="M360 105L518 40" marker-end="url(#svc8-head)" />
    <path class="edge" d="M360 120H518" marker-end="url(#svc8-head)" />
    <path class="edge" d="M360 135L518 203" marker-end="url(#svc8-head)" />
    <text class="edge-label" x="440" y="62">more</text>
    <text class="edge-label" x="440" y="112">more</text>
    <text class="edge-label" x="440" y="190">less</text>
    <text class="edge-label" x="275" y="196">reads the load reports</text>
  </svg>
  <figcaption>Each replica reports its load in a response header; the balancer steers new traffic away from the busiest one</figcaption>
</figure>

## How the reports work

When enabled, the API server samples its own CPU time and request count every **250 milliseconds** over a sliding window of **5 seconds**. After the first full window (so not in the first five seconds after start) it keeps an up to date report with two numbers:

| Value | Meaning |
|---|---|
| `cpu_utilization` | average process CPU use over the window, divided by the process's CPU core limit (`GOMAXPROCS`, which takes host CPUs, CPU affinity and cgroup CPU quotas into account); it can exceed `1.0` |
| `rps_fractional` | average incoming requests per second over the window |

The report is computed in the background and read without locking, so attaching it costs almost nothing per request.

The report travels in HTTP headers, and only when the load balancer asks for it:

| Header | Direction | Value |
|---|---|---|
| `endpoint-load-metrics-request` | request | `TEXT`: asks for a report |
| `endpoint-load-metrics` | response | `TEXT cpu_utilization=0.3125, rps_fractional=42.8000` |
| `endpoint-load-metrics-bin` | response | binary form; never emitted by the API server, and removed from proxied responses |

## Security rules

A load report tells an attacker how busy each replica is. The handler runs before authentication and authorisation, so anyone who can send the request header straight to an API server (even to `/livez` or `/version`) would receive the numbers. So:

- the report is sent only if both settings are on **and** the request carries the opt-in header;
- the API server removes `endpoint-load-metrics-request` before it passes a request on, so aggregated API servers, admission webhooks and proxied Pods, nodes or Services never see it;
- it removes `endpoint-load-metrics-bin`, and replaces or removes `endpoint-load-metrics`, on responses that come from proxied backends, so a backend cannot forge a report.

> **Note:** the opt-in header does not authenticate the load balancer. Turn the feature on only when the API server can be reached **only** through trusted layer 7 load balancers that strip both load headers from responses before they reach clients.

## What the load balancer must do

Any layer 7 balancer that uses the reports must do two things: add `endpoint-load-metrics-request: TEXT` to every request it forwards to the API server, and delete `endpoint-load-metrics` and `endpoint-load-metrics-bin` from every response after reading them. Then it can run a weighted policy (weighted round robin or weighted least request). Envoy Proxy can be configured this way, and Envoy Gateway's `BackendUtilization` load balancing strips both headers by default.

## Limits in v1.38

- Only the in-band **text** format is supported. Requests for other ORCA formats (`JSON`, `BIN`) get no report, and out-of-band gRPC reporting does not exist.
- Reports carry only `cpu_utilization` and `rps_fractional`.
- Only Linux API servers can report; starting with the settings on elsewhere fails at startup.
- The 250 ms interval and 5 s window are fixed.

> **Key idea:** with the alpha `RequestCostAggregation` gate and `--enable-endpoint-load-metrics`, each kube-apiserver replica reports CPU and request rate in a response header so that a trusted layer 7 load balancer can send less traffic to the busy ones.

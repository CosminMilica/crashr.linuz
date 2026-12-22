---
title: "eBPF (OBI)"
order: 2
level: instrumentation
summary: "OpenTelemetry eBPF Instrumentation watches processes and the network from the kernel: RED metrics and spans for any language, no restart, with clear limits."
topics: ["OBI", "eBPF", "Beyla", "auto-instrumentation"]
takeaways:
  - "OBI is a separate program using eBPF probes: RED metrics and spans for any Linux process, with no code change or restart."
  - "Run it with the host PID namespace and privileges, select the target with `OTEL_EBPF_OPEN_PORT`, and pin a release tag."
  - "It sees HTTP, gRPC, Kafka and common databases, even TLS traffic, because it hooks the library before encryption."
  - "It has no business context, context propagation is off by default, and unmatched URLs like `/orders/8841` can explode cardinality."
  - "Never run OBI and a language agent on the same service; you get duplicate spans."
---

## Instrumentation from the kernel

**OBI** (OpenTelemetry eBPF Instrumentation) is a separate program. It does not live in your process. It loads eBPF probes that observe the executable, the TLS libraries and the sockets of the processes it finds, then decodes the protocols and emits OpenTelemetry telemetry. The project began as Grafana Beyla and was donated to OpenTelemetry; Grafana still ships its own distribution under the Beyla name. OBI reached its first stable release, v1.0.0, in late 2026.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="An application process that is not modified sends and receives requests. eBPF probes in the kernel observe those requests. The OBI program reads the probe events, decodes protocols and exports RED metrics and trace spans over OTLP or a Prometheus endpoint.">
    <defs><marker id="o0502-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50H261" marker-end="url(#o0502-arrow)" />
    <path class="edge" d="M441 50H521" marker-end="url(#o0502-arrow)" />
    <path class="edge" d="M351 120V82" marker-end="url(#o0502-arrow)" />
    <text class="edge-label" x="221" y="38">syscalls</text>
    <text class="edge-label" x="481" y="38">events</text>
    <text class="edge-label" x="391" y="104">traffic</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="60" rx="8" /><text x="91" y="40">App process</text><text x="91" y="62">not modified</text></g>
    <g class="node node--call"><rect x="261" y="20" width="180" height="60" rx="8" /><text x="351" y="40">Kernel eBPF</text><text x="351" y="62">probes</text></g>
    <g class="node node--proc"><rect x="521" y="20" width="150" height="60" rx="8" /><text x="596" y="40">OBI program</text><text x="596" y="62">decode, label</text></g>
    <g class="node node--muted"><rect x="261" y="122" width="180" height="40" rx="8" /><text x="351" y="142">Network and TLS</text></g>
    <g class="node node--ok"><rect x="701" y="20" width="58" height="60" rx="8" /><text x="730" y="40">OTLP</text><text x="730" y="62">/prom</text></g>
    <path class="edge" d="M671 50H699" marker-end="url(#o0502-arrow)" />
  </svg>
  <figcaption>Probes see requests as the kernel and the TLS library handle them; OBI turns those events into spans and RED metrics</figcaption>
</figure>

The kernel side is covered in [Linux and BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}) and [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}).

## Run it

OBI needs the host PID namespace to see other containers, and privileges (or the specific capabilities of the features you enable). Pin a release tag; `latest` and `main` move.

```yaml
services:
  checkout:
    image: registry.example.com/checkout:1.4.0
    ports: ["8080:8080"]
  obi:
    image: otel/ebpf-instrument:v1.0.1
    pid: host
    privileged: true
    environment:
      OTEL_EBPF_OPEN_PORT: "8080"
      OTEL_EXPORTER_OTLP_ENDPOINT: http://collector:4318
```

`OTEL_EBPF_OPEN_PORT` selects the process that listens on that port. You can also select by executable (`OTEL_EBPF_AUTO_TARGET_EXE`), by language or by PID. For a first look, `OTEL_EBPF_TRACE_PRINTER=text` prints each request to stdout. A Prometheus endpoint is available with `OTEL_EBPF_PROMETHEUS_PORT`. On Kubernetes, run it as a DaemonSet or use the Helm chart.

## What it sees

| Layer | Examples |
|---|---|
| Protocols, server and client | HTTP/1, HTTP/2, gRPC, Kafka, MQTT, NATS |
| Databases | PostgreSQL, MySQL, MSSQL, Redis, MongoDB |
| Telemetry | server and client spans, RED metrics, service graph, runtime metrics (JVM, Go, .NET, Node.js, Python) |
| Network | flows between services, bytes, TCP round-trip time, retransmits |

It sees encrypted traffic too, because it hooks the TLS library before encryption, without holding keys.

## Limits

- **Linux only**: kernel 5.8 or newer (RHEL-family 4.18 with backports), BTF enabled, amd64 or arm64.
- **Privileges**: loading probes needs capabilities such as `CAP_BPF` and `CAP_PERFMON`. Set `OTEL_EBPF_ENFORCE_SYS_CAPS=1` to fail at start instead of warning. A privileged DaemonSet is a security decision, not a detail.
- **No business context**: no custom attributes, no spans for internal steps, no user or tenant ID.
- **Context propagation is off by default**. Turn it on with `OTEL_EBPF_BPF_CONTEXT_PROPAGATION` (`all`, `headers`, `tcp`). Over TLS it only reaches other OBI-instrumented services, and L7 proxies or load balancers break the TCP-level form.
- **Route names**: with no framework route available, URLs like `/orders/8841` can explode label cardinality. Configure the `routes` decorator or rely on framework route harvesting.
- Known rough edges: metrics may be missing after a pod restarts until OBI restarts; check the current limitations list.

> **Note:** If a language agent and OBI both instrument the same service you get duplicate spans. Choose one per service, or exclude the service from one of them.

## When to choose it

| Situation | Pick |
|---|---|
| Go, Rust, C++ services with no agent, or third-party binaries | OBI |
| Hundreds of services, need baseline RED and a service map fast | OBI |
| Need custom spans, attributes, logs correlation by code | SDK or agent |
| Locked-down nodes, no privileged pods allowed | agent or SDK |

> **Key idea:** OBI gives every Linux process baseline RED metrics and spans with no code or restart, but it sees only what crosses the kernel: add SDK instrumentation for the business details.

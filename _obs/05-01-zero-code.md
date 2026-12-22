---
title: "Zero-code agents"
order: 1
level: instrumentation
summary: "Turn on traces and metrics with no source changes: the Python, Java, Node.js and .NET agents, what they capture and what they cannot know."
topics: ["auto-instrumentation", "agents", "opentelemetry-instrument"]
takeaways:
  - "Zero-code means an agent or launcher patches popular libraries in-process, and `OTEL_*` variables say where the data goes."
  - "In Python, `opentelemetry-bootstrap -a install` adds instrumentation for installed packages; rerun it after dependency changes."
  - "Set `OTEL_SEMCONV_STABILITY_OPT_IN=http` or Python still emits the old experimental HTTP attribute names."
  - "Java uses `-javaagent`, Node uses `--require`, and Go has no runtime to patch, so it needs eBPF."
  - "An agent cannot know business meaning; exclude noise such as health checks, then add manual spans for business steps."
---

## What "zero-code" means

You do not edit the application. A **launcher** or **agent** starts first, patches the popular libraries inside the process (web framework, HTTP client, database driver), and turns their calls into spans and metrics. An SDK configured from `OTEL_*` variables ships the data out.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 104" role="img" aria-label="A launcher starts the application and patches the libraries it uses. The patched libraries emit spans and metrics into an SDK that is configured by environment variables. The SDK sends them over OTLP to a Collector or backend.">
    <defs><marker id="o0501-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H201" marker-end="url(#o0501-arrow)" />
    <path class="edge" d="M361 50H441" marker-end="url(#o0501-arrow)" />
    <path class="edge" d="M561 50H639" marker-end="url(#o0501-arrow)" />
    <text class="edge-label" x="161" y="38">patches</text>
    <text class="edge-label" x="401" y="38">emit</text>
    <text class="edge-label" x="600" y="38">OTLP</text>
    <g class="node node--proc"><rect x="1" y="20" width="120" height="60" rx="8" /><text x="61" y="40">Launcher</text><text x="61" y="62">or agent</text></g>
    <g class="node node--proc"><rect x="201" y="20" width="160" height="60" rx="8" /><text x="281" y="40">Libraries in</text><text x="281" y="62">your process</text></g>
    <g class="node node--proc"><rect x="441" y="20" width="120" height="60" rx="8" /><text x="501" y="40">SDK</text><text x="501" y="62">from env</text></g>
    <g class="node node--ok"><rect x="639" y="20" width="120" height="60" rx="8" /><text x="699" y="40">Collector</text><text x="699" y="62">or backend</text></g>
  </svg>
  <figcaption>The agent lives inside your process: it hooks libraries, it does not read your business code</figcaption>
</figure>

## Python

```
pip install opentelemetry-distro opentelemetry-exporter-otlp
opentelemetry-bootstrap -a install        # installs instrumentation for packages already in the venv
OTEL_SERVICE_NAME=checkout \
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf \
opentelemetry-instrument python app.py
```

`opentelemetry-bootstrap` looks at what is installed (Flask, requests, psycopg...) and adds the matching `opentelemetry-instrumentation-*` packages. Run it again after every dependency change. For a quick local test, use `OTEL_TRACES_EXPORTER=console` and `OTEL_METRICS_EXPORTER=none`: spans print to stdout and nothing needs a network.

| Variable | Effect |
|---|---|
| `OTEL_PYTHON_EXCLUDED_URLS=health,metrics` | regexes of URLs that get no span (tested: the `/health` call vanished) |
| `OTEL_PYTHON_DISABLED_INSTRUMENTATIONS=redis,grpc_client` | skip libraries by entry-point name |
| `OTEL_PYTHON_LOG_CORRELATION=true` | add trace IDs to log records |
| `OTEL_SEMCONV_STABILITY_OPT_IN=http` | emit the stable HTTP names (`url.full`, `http.request.method`) instead of the old `http.url` |

> **Note:** Without that last variable, Python instrumentations still emit the **old experimental** HTTP and database attribute names. Set `http` or `database` (or `http/dup` to emit both while dashboards migrate), available since Python 1.44. See [Resources and semconv]({{ site.baseurl }}{% link _obs/04-06-resources-and-semconv.md %}).

Logs are bridged automatically since Python 1.40: the old `OTEL_PYTHON_LOGGING_AUTO_INSTRUMENTATION_ENABLED` switch is gone. More in [Logs bridge]({{ site.baseurl }}{% link _obs/05-05-logs-bridge.md %}).

## Java, Node.js, .NET

| Runtime | Attach with | Config |
|---|---|---|
| Java 8+ | `java -javaagent:/opt/opentelemetry-javaagent.jar -jar app.jar` (or `JAVA_TOOL_OPTIONS`) | `-Dotel.service.name=…` or `OTEL_*` |
| Node.js | `node --require @opentelemetry/auto-instrumentations-node/register app.js` (or `NODE_OPTIONS`) | `OTEL_*`; `OTEL_NODE_DISABLED_INSTRUMENTATIONS=fs` |
| .NET | installer script, then `. $HOME/.otel-dotnet-auto/instrument.sh` and start the app | `OTEL_*`, plus `OTEL_DOTNET_AUTO_*` switches |

The Java agent rewrites bytecode at load time. It covers inbound requests, outbound HTTP, JDBC, messaging and many frameworks. Spring Boot and Quarkus also offer a starter or extension if you prefer a dependency to a `-javaagent` flag. Pin the agent version, put the JAR in the image, and upgrade it like any dependency. The .NET installer verifies the release before it runs; keep that check on.

For Go there is no runtime to patch, so zero-code means eBPF: next module.

## Agents and libraries

| | Agent | Instrumentation library |
|---|---|---|
| Change to the code | none | an import and a setup call |
| Coverage | everything the agent knows | only what you wire |
| Control over names, filters | env vars | full, in code |
| Typical use | first pass, legacy apps | tuned, long-lived services |

Most services end up with both: the agent for the edges, a few manual spans for business steps ([next modules]({{ site.baseurl }}{% link _obs/05-03-manual-traces.md %})). The agent exposes the API, so your manual spans join the same traces.

## What an agent cannot know

- Business meaning: it sees `POST /orders`, not "the cart had a coupon".
- Work that never crosses an instrumented library: a CPU loop, a custom queue.
- Good span names for unusual protocols.
- Cost: every patched library adds spans. Disable noisy ones (file system, DNS, health checks) before volume surprises you.

> **Key idea:** A zero-code agent gives you the edges of every service in minutes; set the service name, exclude noise and opt in to stable attribute names, then add manual spans only where the business logic needs them.

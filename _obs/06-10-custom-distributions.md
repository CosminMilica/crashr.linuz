---
title: "Custom builds"
order: 10
level: collector
summary: "Build your own Collector distribution with ocb: a manifest of only the components you use, and when that is worth doing."
topics: ["ocb", "distribution", "supply chain"]
takeaways:
  - "A custom build gives a smaller binary and attack surface and a fixed list of components, but you own the build and upgrades."
  - "`ocb` reads a manifest with a `dist` section and one `gomod` list per component kind."
  - "Stable components use `v1.x` and the rest `v0.167.0`, so copy versions from `otelcol-contrib components`."
  - "`ocb --skip-compilation` generates the sources to check the manifest without compiling."
  - "Pin one Collector version for all entries, rebuild on a schedule, and run `validate` and `components` on the built binary in CI."
---

## Why build your own

The contrib image holds hundreds of components. You use maybe a dozen. A custom distribution gives you:

- a **smaller binary and image**, with less code to patch;
- a **smaller attack surface** and fewer CVE alerts for code you never run;
- the ability to add **your own** component or a third-party one;
- a fixed, reviewed list of what runs in production.

The cost: you now own the build and the upgrades. For a small team, contrib is fine until image size or security review says otherwise.

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 91" role="img" aria-label="A manifest lists the components you want. The OpenTelemetry Collector Builder, ocb, reads it, generates Go sources and compiles them into your own Collector binary.">
    <defs><marker id="o0610-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 52L170 52" marker-end="url(#o0610-arrow)" />
    <path class="edge" d="M240 52L330 52" marker-end="url(#o0610-arrow)" />
    <path class="edge" d="M455 52L565 52" marker-end="url(#o0610-arrow)" />
    <text class="edge-label" x="285" y="40">generate</text>
    <text class="edge-label" x="510" y="40">compile</text>
    <g class="node node--muted"><rect x="0" y="30" width="110" height="44" rx="8" />
      <text x="55" y="52">manifest</text>
    </g>
    <g class="node node--proc"><rect x="170" y="30" width="70" height="44" rx="8" />
      <text x="205" y="52">ocb</text>
    </g>
    <g class="node node--proc"><rect x="330" y="30" width="125" height="44" rx="8" />
      <text x="392.5" y="52">Go sources</text>
    </g>
    <g class="node node--ok"><rect x="565" y="18" width="175" height="68" rx="8" />
      <text x="652.5" y="41">otelcol-checkout</text>
      <text x="652.5" y="63">your binary</text>
    </g>
  </svg>
  <figcaption>Components in, a single purpose-built binary out</figcaption>
</figure>

## The manifest

`ocb` (OpenTelemetry Collector Builder) reads a YAML manifest. It has a `dist` section and one list per component kind, each entry a Go module and version:

```yaml
dist:
  name: otelcol-checkout
  description: Collector with only what the platform needs
  output_path: ./otelcol-checkout
  version: 0.1.0

receivers:
  - gomod: go.opentelemetry.io/collector/receiver/otlpreceiver v1.73.0
processors:
  - gomod: go.opentelemetry.io/collector/processor/memorylimiterprocessor v0.167.0
  - gomod: github.com/open-telemetry/opentelemetry-collector-contrib/processor/transformprocessor v1.6.0
exporters:
  - gomod: go.opentelemetry.io/collector/exporter/otlpexporter v0.167.0
  - gomod: go.opentelemetry.io/collector/exporter/debugexporter v0.167.0
extensions:
  - gomod: github.com/open-telemetry/opentelemetry-collector-contrib/extension/healthcheckextension v0.167.0
```

> **Note:** Module versions are **not** all the same number. Components that reached stable use a `v1.x` version (the OTLP receiver is `v1.73.0`, the transform processor `v1.6.0`) while the rest follow `v0.167.0`. Copy each version from the `module:` line of `otelcol-contrib components`, or from the registry, instead of guessing.

## Build it

You need Go. Install `ocb` from the Collector releases (the build tool has its own release tags) and run it with the manifest:

```
$ ocb --config builder-config.yaml
```

To check the manifest without compiling, generate only the sources:

```
$ ocb --config builder-config.yaml --skip-compilation
```

That writes `components.go`, `main.go` and a `go.mod` into `output_path`. We ran this with `ocb` 0.167.0: it accepted the manifest, generated the sources and resolved the Go modules. The full compile was **not** tested here.

Packaging, in the same style as the official guide: a multi-stage Dockerfile that installs `ocb` with `go install go.opentelemetry.io/collector/cmd/builder@v0.167.0`, runs it, and copies only the binary into a minimal base image running as a non-root user.

## Keep it healthy

- Pin one Collector version for **all** `gomod` entries (core and contrib) and upgrade them together, every release.
- Rebuild on a schedule so you pick up fixes, and scan the image ([Container security]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}) covers running it with few privileges).
- Run `validate` and `components` on the built binary in CI.
- Other vendors ship their own distributions. They are not endorsed by the project; read their support terms first.

> **Key idea:** `ocb` turns a short manifest into a Collector with only the components you use; keep every module on one release train and verify the versions from the real component list.

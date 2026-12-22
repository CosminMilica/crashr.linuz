---
title: "Metric lifecycle"
order: 6
level: observability
summary: "Metrics have stability levels. How a metric goes from alpha to deleted, how long a hidden metric stays available, and how to switch metrics off or cap label values."
topics: ["metric stability", "show-hidden-metrics-for-version", "disabled-metrics", "cardinality"]
takeaways:
  - "Check a metric's stability level first: alpha can vanish any release, beta keeps its labels, stable is not renamed unannounced."
  - "A deprecated metric says `Deprecated since` in its `# HELP` line, so read that before each upgrade."
  - "`--show-hidden-metrics-for-version` with the previous minor release brings hidden metrics back as a short bridge."
  - "A dashboard going blank right after an upgrade usually means a hidden metric."
  - "Unbounded label values explode series count; `--allow-metric-labels` caps them, and `--disabled-metrics` switches off costly ones."
---

## Metrics change between releases

The dashboards and alerts you build rest on metric names and labels. Kubernetes lets those change over time, but with rules, and every metric carries a **stability level**. Check it before you depend on a metric.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 78" role="img" aria-label="The life of a metric in six stages: alpha, beta, stable, deprecated, hidden, deleted. Alpha and beta metrics can be changed. A stable metric keeps its name and type. A deprecated metric still works, a hidden metric is not published unless you enable it, and a deleted metric is gone.">
    <defs><marker id="mlc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 30H131" marker-end="url(#mlc-head)" />
    <path class="edge" d="M241 30H261" marker-end="url(#mlc-head)" />
    <path class="edge" d="M371 30H391" marker-end="url(#mlc-head)" />
    <path class="edge" d="M501 30H521" marker-end="url(#mlc-head)" />
    <path class="edge" d="M631 30H651" marker-end="url(#mlc-head)" />
    <g class="node node--call"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">alpha</text></g>
    <g class="node node--call"><rect x="131" y="10" width="110" height="40" rx="8" /><text x="186" y="30">beta</text></g>
    <g class="node node--ok"><rect x="261" y="10" width="110" height="40" rx="8" /><text x="316" y="30">stable</text></g>
    <g class="node node--proc"><rect x="391" y="10" width="110" height="40" rx="8" /><text x="446" y="30">deprecated</text></g>
    <g class="node node--muted"><rect x="521" y="10" width="110" height="40" rx="8" /><text x="576" y="30">hidden</text></g>
    <g class="node node--muted"><rect x="651" y="10" width="108" height="40" rx="8" /><text x="705" y="30">deleted</text></g>
    <text class="edge-label" x="56" y="68">can change</text>
    <text class="edge-label" x="186" y="68">labels only added</text>
    <text class="edge-label" x="316" y="68">frozen</text>
    <text class="edge-label" x="446" y="68">still published</text>
    <text class="edge-label" x="576" y="68">opt-in only</text>
    <text class="edge-label" x="705" y="68">gone</text>
  </svg>
  <figcaption>A metric moves left to right, and only a stable metric is promised not to change on the way</figcaption>
</figure>

| Level | What you can rely on |
|---|---|
| **alpha** | nothing: it can change or disappear in any release |
| **beta** | a looser contract: labels are never removed during the beta stage, but new labels may appear |
| **stable** | the metric is not renamed or deleted (unless deprecated first) and its type does not change |
| **deprecated** | still published, slated for removal; its `# HELP` line says since which release |
| **hidden** | not published for scraping, but you can switch it back on |
| **deleted** | no longer exists |

A deprecated metric tells you in the scrape itself:

```
# HELP some_counter (Deprecated since 1.15.0) this counts things
# TYPE some_counter counter
some_counter 0
```

## How long a deprecated metric lasts

The time from deprecated to hidden depends on how stable it was.

| Level before deprecation | Becomes hidden after at least |
|---|---|
| stable | the longer of 3 releases and 9 months |
| beta | the longer of 1 release and 4 months |
| alpha | it can be hidden or removed in the same release that deprecates it |

Hidden is an escape hatch for operators who missed the warning. Start the component with `--show-hidden-metrics-for-version` and the previous minor release as the value: that republishes metrics that were deprecated in it. Only the previous minor release is accepted: asking for an older one is refused, because the deprecation policy forbids it.

For a beta metric deprecated in v1.35, v1.36 is the earliest release that hides it, so on v1.36 you start the component with `--show-hidden-metrics-for-version=1.35` until your dashboards are migrated. For a stable metric deprecated in v1.35, the earliest hiding is v1.38, and the flag value there is `1.37`.

> **Note:** a dashboard that goes blank right after an upgrade is the typical sign of a hidden metric. Look for `Deprecated since` in the `# HELP` text before the upgrade and move to the replacement while the old name still works.

## Switching metrics off

If one metric costs too much (it is slow to compute, or it creates a huge number of series), disable it on that component:

```
--disabled-metrics=metric_one,metric_two
```

## Capping label values

A metric label with unbounded values, such as a user ID or a URL with a random segment, creates a new series for every value and can exhaust the memory of the component that exposes it. Cardinality enforcement lets you give a label an **allow-list**. Values outside it are collected under a single placeholder instead. This option is in **alpha**.

```
--allow-metric-labels apiserver_request_total,verb='GET,LIST,WATCH'
```

Each mapping reads `<metric name>,<label name>='<allowed values>'`, separated by commas. For a longer list, put the mappings into a file and pass its path with `--allow-metric-labels-manifest`:

```yaml
"apiserver_request_total,verb": "GET,LIST,WATCH,POST,PUT,PATCH,DELETE"
"apiserver_request_total,code": "200,201,404,500"
```

The meta-metric `cardinality_enforcement_unexpected_categorizations_total` counts how often a label value was seen that the allow-list does not contain, so you know when the list needs updating.

## Habits

- Alert and chart on **stable** metrics first. For anything alpha or beta, expect to rewrite the query some day.
- Read the `HELP` text of the metrics your dashboards use as part of every upgrade review.
- Treat the Kubernetes lists of stable metrics as your contract and the rest as best effort.
- Put cardinality limits on your own application metrics too: a label per user is a bill that grows with your success.

> **Key idea:** every Kubernetes metric has a stability level that says how long its name and labels will hold. Build on stable metrics, watch for the deprecation text in `HELP`, and use the hidden-metrics flag only as a short bridge during an upgrade.

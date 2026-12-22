---
title: "Relabeling"
order: 7
level: prometheus
summary: "Rewrite, keep and drop targets and series with relabel_configs and metric_relabel_configs."
topics: ["relabel_configs", "metric_relabel_configs", "actions", "__meta_ labels"]
takeaways:
  - "`relabel_configs` runs before the scrape and chooses targets; `metric_relabel_configs` runs after and chooses series."
  - "The regex is anchored at both ends, and with no `action` the rule is `replace`."
  - "Use `drop`, `labeldrop` and path templating in `metric_relabel_configs` to cut cost and series churn."
  - "`hashmod` plus `keep` shards targets across servers."
  - "If a rule makes two series identical, Prometheus keeps one and silently loses data."
---

**Relabeling** is a small rule engine that edits label sets. It is how you turn discovery output into clean labels, and how you throw away data you do not want to pay for.

<figure class="flow" style="--w: 620px">
  <svg viewBox="-2 -2 620 135" role="img" aria-label="Discovery gives targets with meta labels. relabel_configs chooses and labels the targets before the scrape. After the scrape, metric_relabel_configs filters the series, and what is kept goes to the TSDB.">
    <defs><marker id="o0707-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="11" width="110" height="40" rx="8" /><text x="56" y="31">discovery</text></g>
    <g class="node node--proc"><rect x="201" y="11" width="165" height="40" rx="8" /><text x="283.5" y="31">relabel_configs</text></g>
    <g class="node node--muted"><rect x="451" y="11" width="100" height="40" rx="8" /><text x="501" y="31">scrape</text></g>
    <g class="node node--call"><rect x="388" y="91" width="228" height="40" rx="8" /><text x="502" y="111">metric_relabel_configs</text></g>
    <g class="node node--ok"><rect x="131" y="91" width="100" height="40" rx="8" /><text x="181" y="111">TSDB</text></g>
    <path class="edge" d="M111 31H201" marker-end="url(#o0707-arrow)" />
    <text class="edge-label" x="156" y="23">__meta_*</text>
    <path class="edge" d="M366 31H451" marker-end="url(#o0707-arrow)" />
    <text class="edge-label" x="408.5" y="23">targets</text>
    <path class="edge" d="M501 51V91" marker-end="url(#o0707-arrow)" />
    <text class="edge-label" x="509" y="75" style="text-anchor:start">series</text>
    <path class="edge" d="M388 111H231" marker-end="url(#o0707-arrow)" />
    <text class="edge-label" x="309.5" y="103">kept</text>
  </svg>
  <figcaption>Two filters: one for targets before the scrape, one for series after it</figcaption>
</figure>

| Where | Runs | Works on | Typical job |
|---|---|---|---|
| `relabel_configs` | before the scrape | one target's labels | keep or drop targets, set `job`, `__address__`, `__metrics_path__` |
| `metric_relabel_configs` | after the scrape | every series returned | drop metrics, drop or rewrite labels |
| `write_relabel_configs` | before remote write | series sent out | send a subset elsewhere, see [module 11]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %}) |

## 1. Rule anatomy

A rule reads the values of `source_labels`, joins them with `;`, matches `regex` and then performs `action`. The regex is **anchored at both ends**; add `.*` to match a part. With no `action`, it is `replace`.

| Action | Effect |
|---|---|
| `replace` | write `replacement` (with `${1}`, `${2}` groups) into `target_label` |
| `keep` / `drop` | keep or drop the target or series whose joined source matches |
| `keepequal` / `dropequal` | compare the joined source with `target_label` |
| `labelmap` | copy every label whose name matches `regex` to a new name |
| `labeldrop` / `labelkeep` | remove, or keep only, labels whose **name** matches |
| `hashmod` | store the hash of the source modulo `modulus`; used to shard targets |
| `lowercase` / `uppercase` | change the case of the joined source |

## 2. Targets: the pod example

Back in the Kubernetes job from the last module, three rules did the work: `keep` pods that carry an opt-in annotation, `replace` the port in `__address__`, and copy namespace and pod name into plain labels. Labels starting with `__meta_` exist only during relabeling. Labels starting with `__` are removed afterward, except that `__address__`, `__scheme__` and `__metrics_path__` steer the scrape.

To copy all pod labels as series labels, use `labelmap`:

```yaml
scrape_configs:
  - job_name: pods
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - action: labelmap
        regex: __meta_kubernetes_pod_label_(.+)
        replacement: pod_label_$1
```

Be careful: this makes every pod label a series label, so a label with changing values (a build id, say) creates series churn.

## 3. Series: save cost after the scrape

```yaml
scrape_configs:
  - job_name: app
    static_configs:
      - targets: ["app-1:8080", "app-2:8080", "app-3:8080"]
        labels:
          env: prod
    relabel_configs:
      - source_labels: [__address__]
        modulus: 2
        target_label: __tmp_shard
        action: hashmod
      - source_labels: [__tmp_shard]
        regex: "0"
        action: keep
    metric_relabel_configs:
      - source_labels: [__name__]
        regex: "go_gc_.*|go_memstats_.*"
        action: drop
      - regex: "session_id|request_id"
        action: labeldrop
      - source_labels: [path]
        regex: "/users/[0-9]+"
        replacement: "/users/:id"
        target_label: path
```

- The first two rules shard: this server only keeps targets whose hash is 0 of 2. A second server uses `"1"`.
- `drop` removes whole metric families you never query.
- `labeldrop` removes a label that has a different value on every request.
- `replace` collapses a path with ids into a template so it stops multiplying series.

`scrape_samples_scraped` against `scrape_samples_post_metric_relabeling` shows how much you drop ([scraping]({{ site.baseurl }}{% link _obs/07-05-scraping.md %})).

> **Note:** If a rule makes two series identical (same name and labels), Prometheus keeps only one and you lose data silently. Also, in Prometheus 3 the regex `.` matches a newline. Test rules on a copy of the server before production; the Targets page shows both the discovered labels and the final labels.

> **Key idea:** `relabel_configs` decides which targets you scrape and how they are labeled; `metric_relabel_configs` decides which series you keep. Use the second one to control cost.

---
title: "State & pressure"
order: 7
level: observability
summary: "Two metric sources beyond the components: kube-state-metrics turns object state into series you can alert on, and pressure stall information shows when a container is waiting for CPU, memory or I/O."
topics: ["kube-state-metrics", "PromQL", "PSI", "KubeletPSI"]
takeaways:
  - "kube-state-metrics turns object status, such as ready replicas, into series; component metrics cannot say that."
  - "`kube_pod_status_ready{condition=\"false\"}` with a `for:` clause gives a not-ready alert without paging on one failed check."
  - "State metrics say what the API declares, not what a container uses, so pair them with usage and latency metrics."
  - "Pressure stall information measures time spent waiting for CPU, memory or I/O, even when usage looks fine."
  - "`some` means one task stalled, `full` means all did; high `avg10`, `avg60` and `avg300` together means sustained contention."
---

## Three questions, three sources

The metrics so far describe the components themselves and the resources they use. Two more questions need other sources.

| Question | Source | Example series |
|---|---|---|
| Is the API server healthy? How long do requests take? | the component's own `/metrics` | request latency histograms |
| How much CPU and memory does this container use? | cAdvisor in the kubelet | `container_*` series |
| Is this Pod ready? How many replicas are missing? | **kube-state-metrics** | `kube_pod_status_ready` |
| Is this container stuck waiting for a resource? | **pressure stall information** | `container_pressure_cpu_waiting_seconds_total` |

## kube-state-metrics

Component metrics cannot tell you that a Deployment has 2 of 3 replicas available: no component "measures" that, it is a fact stored in an object's status. **kube-state-metrics** is an add-on agent that watches the API server and turns the state of objects into metrics: labels and annotations, start and end times, phase, conditions. It is not part of Kubernetes itself: you install it, and a scraper such as Prometheus reads its HTTP endpoint.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 94" role="img" aria-label="kube-state-metrics reads Pods, Deployments and other objects from the API server and serves them as metrics on its own endpoint. Prometheus scrapes that endpoint and evaluates alert rules over the series.">
    <defs><marker id="ksm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 45H141" marker-end="url(#ksm-head)" />
    <path class="edge" d="M401 45H471" marker-end="url(#ksm-head)" />
    <path class="edge" d="M611 45H681" marker-end="url(#ksm-head)" />
    <text class="edge-label" x="176" y="33">reads</text>
    <text class="edge-label" x="436" y="33">scrape</text>
    <text class="edge-label" x="646" y="33">rules</text>
    <g class="node node--call"><rect x="1" y="23" width="140" height="44" rx="8" /><text x="71" y="45">API server</text></g>
    <g class="node node--proc"><rect x="211" y="23" width="190" height="44" rx="8" /><text x="306" y="45">kube-state-metrics</text></g>
    <g class="node node--muted"><rect x="471" y="23" width="140" height="44" rx="8" /><text x="541" y="45">Prometheus</text></g>
    <g class="node node--ok"><rect x="681" y="23" width="78" height="44" rx="8" /><text x="720" y="45">alerts</text></g>
  </svg>
  <figcaption>It adds no data of its own: it republishes what the API already says, in a form a time series database can store and alert on</figcaption>
</figure>

For example, every container in a Pod produces a `kube_pod_container_info` series with labels for the container name, Pod, namespace, image name, image ID and container ID, so you can answer "which Pods run this image?" in one query.

A query that counts Pods whose `Ready` condition is false:

```
sum(kube_pod_status_ready{condition="false"})
```

And an alert rule for a Pod that stays not ready for ten minutes, in Prometheus rule syntax:

{% raw %}
```yaml
groups:
  - name: pod-state
    rules:
      - alert: PodNotReady
        expr: sum by (namespace, pod) (kube_pod_status_ready{condition="false"}) > 0
        for: 10m
        labels:
          severity: page
        annotations:
          summary: Pod {{ $labels.namespace }}/{{ $labels.pod }} has not been ready for 10 minutes
```
{% endraw %}

The `for` clause keeps one failed check from paging anyone. Another alert in the same spirit: a Pod that sits in `Terminating` for more than five minutes, built from `kube_pod_deletion_timestamp`.

The metrics here describe **what the API says**, not what a container uses. A Deployment can have all replicas Ready and still be too slow: pair state metrics with the usage and latency metrics from the previous modules.

## Pressure stall information

CPU and memory **use** can look fine while a container is still unhappy: it may spend its time waiting for a CPU slice, for reclaimed memory or for the disk. Linux measures that waiting as **pressure stall information** (PSI), and the kubelet can collect it for the node, every Pod and every container. This is **stable since v1.36** (gate `KubeletPSI`, on by default). It needs a Linux kernel 4.20 or later with PSI enabled, and cgroup v2.

It appears in three places:

| Where | Form |
|---|---|
| `/metrics/cadvisor` on the kubelet | six counters, named like `container_pressure_cpu_waiting_seconds_total`, one `stalled` and one `waiting` for each of `cpu`, `memory` and `io` |
| the kubelet Summary API, `/stats/summary` | JSON with cumulative totals and moving averages over 10 s, 60 s and 5 min |
| `/proc/pressure/cpu`, `memory`, `io` on the node | the kernel's own text files |

One line of the kernel format has five parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>some</code><small>who is stalled</small></span>
    <span class="part part--2"><code>avg10=2.10</code><small>% of last 10 s</small></span>
    <span class="part part--2"><code>avg60=0.80</code><small>% of last 60 s</small></span>
    <span class="part part--2"><code>avg300=0.15</code><small>% of last 5 min</small></span>
    <span class="part part--3"><code>total=48210</code><small>cumulative stall time</small></span>
  </div>
  <figcaption>One line of /proc/pressure/cpu: the averages say how it is now, the total lets a scraper compute exact rates</figcaption>
</figure>

**some** means at least one task was stalled on the resource. **full** means all non-idle tasks were stalled at once, so nothing made progress: that is the serious one. The Summary API reports `total` in microseconds, the Prometheus counters report seconds.

| What you see | Reading |
|---|---|
| `avg10` far above `avg300` | a recent spike, not a standing bottleneck |
| `avg10`, `avg60` and `avg300` all high | sustained contention: act |
| `some` above 0, `full` at 0 | tasks wait, but the container as a whole still makes progress |
| `full` above 0 | every runnable task was blocked at the same time |
| high `io`, low `memory` | the app waits on disk throughput, not on a lack of RAM |

Use the totals in Prometheus (a rate over the counter) to find short stalls that a 10-second average smooths away. The performance course explains how to read saturation like this in [USE and RED]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}).

> **Key idea:** kube-state-metrics republishes the state of API objects as series you can alert on, and pressure stall information shows time spent waiting for CPU, memory or I/O. Together with usage metrics they cover "is it declared healthy", "how much does it use" and "is it starved".

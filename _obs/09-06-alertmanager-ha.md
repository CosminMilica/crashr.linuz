---
title: "Alertmanager HA"
order: 6
level: alerting
summary: "Run three Alertmanagers in a gossip cluster, send every alert to all of them, and watch the pipeline itself with a Watchdog alert."
topics: ["high availability", "gossip", "dedup", "watchdog"]
takeaways:
  - "Every Alertmanager instance gets every alert from Prometheus; only silences and the notification log are shared by gossip."
  - "The design prefers a duplicate notification over a lost one, and open port 9094 for both TCP and UDP."
  - "Never put a load balancer between Prometheus and Alertmanager; list every instance in `alerting.alertmanagers`."
  - "The config is not replicated, so ship the same `alertmanager.yml` to every instance from Git."
  - "A Watchdog that always fires, sent to an external dead man's switch, proves the whole alert path works."
---

If Alertmanager dies, every alert dies with it. So you run several. Alertmanager's high availability is built in and on by default, but it works differently from most clustered software, and one wrong setting (a load balancer) breaks it.

## How the cluster works

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="A Prometheus server sends every alert to each of three Alertmanagers. The three Alertmanagers talk to each other by gossip to share silences and the notification log. Together they send one notification to the receiver.">
    <defs><marker id="o0906-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="97" width="190" height="56" rx="8" /><text x="96" y="119">Prometheus</text><text x="96" y="141">sends to all 3</text></g>
    <g class="node node--call"><rect x="300" y="1" width="200" height="56" rx="8" /><text x="400" y="23">alertmanager-0</text><text x="400" y="45">own copy of alerts</text></g>
    <g class="node node--call"><rect x="300" y="97" width="200" height="56" rx="8" /><text x="400" y="119">alertmanager-1</text><text x="400" y="141">own copy of alerts</text></g>
    <g class="node node--call"><rect x="300" y="193" width="200" height="56" rx="8" /><text x="400" y="215">alertmanager-2</text><text x="400" y="237">own copy of alerts</text></g>
    <g class="node node--ok"><rect x="590" y="97" width="170" height="56" rx="8" /><text x="675" y="119">receiver</text><text x="675" y="141">one notification</text></g>
    <path class="edge" d="M191 125H245V29H300" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M191 125H300" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M191 125H245V221H300" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M400 57V97" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M400 153V193" marker-end="url(#o0906-arrow)" />
    <text class="edge-label" x="404" y="81" style="text-anchor:start">gossip</text>
    <text class="edge-label" x="404" y="177" style="text-anchor:start">gossip</text>
    <path class="edge" d="M500 29H545V125H590" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M500 125H590" marker-end="url(#o0906-arrow)" />
    <path class="edge" d="M500 221H545V125H590" marker-end="url(#o0906-arrow)" />
  </svg>
  <figcaption>Alerts are not replicated: the sender fans out. What is replicated is silences and the log of sent notifications</figcaption>
</figure>

1. **Every instance gets every alert**, because Prometheus sends to all of them. Alertmanagers do not copy alerts to each other. (Tested: an alert posted to one instance was not visible on its peer.)
2. Each instance runs the full pipeline: routing, grouping, inhibition.
3. Before sending, an instance checks the **notification log** it shares with its peers over gossip. Each peer also waits a little, longer for peers later in the cluster order, so the first one normally sends and the others see "already sent".
4. **Silences** are replicated the same way: create one on any instance and all of them apply it. (Tested with two containers: a silence created on one showed up on the other.)

The design prefers a duplicate notification over a lost one. If the cluster is partitioned, both halves notify.

## Flags and setup

```bash
alertmanager --config.file=alertmanager.yml \
  --cluster.listen-address=0.0.0.0:9094 \
  --cluster.advertise-address=10.0.1.11:9094 \
  --cluster.peer=10.0.1.12:9094 --cluster.peer=10.0.1.13:9094
```

| Flag | Meaning |
|---|---|
| `--cluster.listen-address` | gossip port, default `0.0.0.0:9094`; an empty value turns HA off |
| `--cluster.peer` | an initial peer, repeated per peer; each instance may list all |
| `--cluster.advertise-address` | needed when the instance has no usual private address with a default route |
| `--cluster.label` | tag on every packet, to stop two clusters from talking to each other |
| `--cluster.peer-timeout` | base of the wait that orders the peers (default 15s) |

Rules that save a night of debugging:

- **Open port 9094 for both TCP and UDP.** Gossip needs both; a firewall that lets only TCP through gives a half-working cluster.
- **Never put a load balancer between Prometheus and Alertmanager.** List every instance in `alerting.alertmanagers` ([alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %})). A load balancer would send each alert to one instance only, and the dedup assumption breaks.
- **Use the same `alertmanager.yml` everywhere.** The config is not replicated; each instance reads its own file. Different files mean different routes and different notifications. Ship it from Git.
- **Odd number, three is plenty.** Gossip has no leader or quorum, but three tolerates one loss with a spare.
- **Kubernetes**: a StatefulSet with a headless Service gives stable names (`alertmanager-0.alertmanager-operated:9094`). The Prometheus Operator's `Alertmanager` resource with `replicas: 3` wires the peers for you.
- Give each instance a small persistent volume, so silences and the notification log survive a restart.

## Watch the pipeline

Prometheus can be healthy while nothing reaches a human. Alert on the plumbing, with rules that are tested like any other:

```yaml
groups:
  - name: alerting-pipeline
    rules:
      - alert: AlertmanagerClusterDegraded
        expr: min by (job) (alertmanager_cluster_members{job="alertmanager"}) < 3
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "Alertmanager cluster has fewer than 3 members"
      - alert: AlertmanagerNotificationsFailing
        expr: sum by (integration) (rate(alertmanager_notifications_failed_total[5m])) > 0
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "Alertmanager cannot deliver to the {% raw %}{{ $labels.integration }}{% endraw %} integration"
      - alert: PrometheusCannotReachAlertmanager
        expr: sum by (alertmanager) (rate(prometheus_notifications_errors_total[5m])) > 0
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "Prometheus fails to send alerts to {% raw %}{{ $labels.alertmanager }}{% endraw %}"
      - alert: PrometheusMissingAlertmanagers
        expr: prometheus_notifications_alertmanagers_discovered < 3
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "Prometheus sees fewer than 3 Alertmanagers"
```

The metric names were checked against a throwaway Prometheus and two Alertmanagers. Add `alertmanager_config_last_reload_successful == 0` for a bad config.

These alerts cannot warn you when the *whole* path is dead, because they would use the same path. That is what a **Watchdog** is for: an alert that always fires, routed to an external heartbeat service that pages you when the heartbeats *stop*.

```yaml
# rule
- alert: Watchdog
  expr: vector(1)
  labels:
    severity: none
# route, first in the list
- matchers: [ alertname = Watchdog ]
  receiver: watchdog
  group_wait: 0s
  repeat_interval: 1m
```

The `watchdog` receiver is a webhook to a dead man's switch service (a hosted one, or your own on another network). This is the black-box idea from the [black-box versus white-box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %}) module applied to monitoring itself: one end-to-end check beats a rule per component. Run the heartbeat checker *outside* the cluster it watches.

> **Note:** `rate(alertmanager_notifications_failed_total[5m]) > 0` needs the series to exist. Alertmanager exports it for each integration from the start, so it works, but check the result in the UI after you add a new receiver.

> **Key idea:** Alertmanager HA means sending every alert to every instance, sharing silences and the sent-log by gossip, running the same config everywhere, and proving the whole path works with an always-firing Watchdog.

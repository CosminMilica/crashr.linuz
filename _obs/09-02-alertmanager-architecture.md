---
title: "Alertmanager"
order: 2
level: alerting
summary: "Alertmanager receives alerts, groups them by the route tree, drops inhibited and silenced ones, removes duplicates and notifies."
topics: ["alertmanager", "pipeline", "grouping", "dedup"]
takeaways:
  - "Prometheus decides what is wrong; Alertmanager decides who hears about it, once, and only if nothing else explains it."
  - "Three noise cutters: grouping into one message, inhibition by a known cause, and silences with an expiry."
  - "Muted alerts are still stored and show as `suppressed` in the UI and API."
  - "Alertmanager has no PromQL, no long history, no escalation schedules and no login."
  - "If Alertmanager is down nothing is delivered, so alert on the pipeline itself."
---

Prometheus knows what is broken *right now*. It does not know who sleeps, which alerts are one outage seen from five sides, or whether the pager was already told. Alertmanager is the separate service for that. The 2016 book already split the job this way (a central Alertmanager that inhibits, deduplicates and fans in alerts), and Prometheus kept the design. What changed is the transport: the book's internal RPC is today a plain HTTP API, `/api/v2/alerts`.

## One alert's journey

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Eight steps. Row one: Prometheus evaluates rules, the API stores the alerts, the route tree picks a receiver, the group waits and batches. Row two, after the group flushes: inhibit checks for a firing cause, silence checks for a matching silence, dedup checks whether peers already sent it, notify delivers to the receiver.">
    <defs><marker id="o0902-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="160" height="60" rx="8" /><text x="81" y="23">1 Prometheus</text><text x="81" y="45">evaluates rules</text></g>
    <g class="node node--proc"><rect x="201" y="1" width="160" height="60" rx="8" /><text x="281" y="23">2 API</text><text x="281" y="45">stores alerts</text></g>
    <g class="node node--proc"><rect x="401" y="1" width="160" height="60" rx="8" /><text x="481" y="23">3 route tree</text><text x="481" y="45">picks receiver</text></g>
    <g class="node node--proc"><rect x="601" y="1" width="160" height="60" rx="8" /><text x="681" y="23">4 group</text><text x="681" y="45">waits, batches</text></g>
    <g class="node node--call"><rect x="1" y="121" width="160" height="60" rx="8" /><text x="81" y="143">5 inhibit</text><text x="81" y="165">a cause firing?</text></g>
    <g class="node node--call"><rect x="201" y="121" width="160" height="60" rx="8" /><text x="281" y="143">6 silence</text><text x="281" y="165">muted by hand?</text></g>
    <g class="node node--call"><rect x="401" y="121" width="160" height="60" rx="8" /><text x="481" y="143">7 dedup</text><text x="481" y="165">sent already?</text></g>
    <g class="node node--ok"><rect x="601" y="121" width="160" height="60" rx="8" /><text x="681" y="143">8 notify</text><text x="681" y="165">chat, mail, page</text></g>
    <path class="edge" d="M161 31H201" marker-end="url(#o0902-arrow)" />
    <path class="edge" d="M361 31H401" marker-end="url(#o0902-arrow)" />
    <path class="edge" d="M561 31H601" marker-end="url(#o0902-arrow)" />
    <path class="edge" d="M681 61V91H81V121" marker-end="url(#o0902-arrow)" />
    <text class="edge-label" x="381" y="85">at each flush of the group</text>
    <path class="edge" d="M161 151H201" marker-end="url(#o0902-arrow)" />
    <path class="edge" d="M361 151H401" marker-end="url(#o0902-arrow)" />
    <path class="edge" d="M561 151H601" marker-end="url(#o0902-arrow)" />
  </svg>
  <figcaption>Steps 5 to 7 can each stop the notification; step 4 decides how often the flow runs</figcaption>
</figure>

| Step | What happens | Configured in |
|---|---|---|
| 2 API | alerts are stored by their label set; Prometheus re-sends firing ones every minute or so | Prometheus `alerting:` |
| 3 route tree | the alert follows `matchers` down the tree to a receiver and a grouping | `route:` ([routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %})) |
| 4 group | alerts with the same `group_by` values go into one notification; timers decide when it is sent | `group_by`, `group_wait`, `group_interval`, `repeat_interval` |
| 5 inhibit | an alert is muted while a "source" alert is firing | `inhibit_rules:` ([inhibit and silence]({{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %})) |
| 6 silence | an alert is muted by a matching silence | created by hand, in the UI, API or `amtool` |
| 7 dedup | peers in a cluster share what they sent, so only one notifies | `--cluster.*` ([HA]({{ site.baseurl }}{% link _obs/09-06-alertmanager-ha.md %})) |
| 8 notify | the receiver integration renders a template and delivers | `receivers:` ([templates]({{ site.baseurl }}{% link _obs/09-05-notification-templates.md %})) |

The order of 5 to 7 inside the code is an implementation detail; what matters is that muted alerts are still *stored*. They show up in the UI and API with state `suppressed`, so you can see what a silence or inhibition is hiding.

## The three ideas that cut noise

- **Grouping**: during an outage, a hundred instances fail the same way. With `group_by: [alertname, cluster]` you get one message listing them, not a hundred.
- **Inhibition**: "the cluster is unreachable" makes every other alert about that cluster useless. Mute them while the cause is firing.
- **Silences**: you know a deploy will trip alerts for an hour. Mute them with an expiry, on purpose.

Add **time intervals** (mute a route at night or at weekends) and you have all the knobs. Everything except silences lives in one YAML file, `alertmanager.yml`, that you can review in Git. Silences are runtime state, kept in Alertmanager's own storage and replicated between peers.

## What Alertmanager does not do

- It does not evaluate PromQL; the rules stay in Prometheus (or Mimir, Thanos Ruler).
- It does not keep a long history of alerts; use the `ALERTS` series for that.
- It has no schedules or escalations. Rotations, acknowledgements and "page the secondary after 10 minutes" belong to your on-call tool, which is just another receiver (PagerDuty, Opsgenie and others have built-in integrations; anything else works through the generic `webhook_configs`). See [paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %}).
- It has no login. Put authentication and TLS in front of the UI and API (`--web.config.file`, or a reverse proxy).

Grafana's own alerting reuses the same model of notification policies and contact points ([Grafana alerting]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %})).

## Look at it running

```bash
alertmanager --config.file=alertmanager.yml     # UI and API on :9093
amtool alert                                    # active alerts (hides suppressed ones)
amtool alert query alertname=HighLatency --silenced -o extended
amtool config routes                            # print the route tree
```

- `amtool alert add alertname=Test severity=ticket` sends a fake alert so you can watch a route work end to end.
- `--alerts.per-alertname-limit=N` drops new alerts of one name past N, so a runaway rule cannot flood a receiver. The metric `alertmanager_alerts_limited_total` counts what was dropped.
- Two metrics worth a dashboard: `alertmanager_alerts` (by state) and `alertmanager_notifications_failed_total` (by integration).

> **Note:** If Alertmanager is down, nothing is delivered and Prometheus has no way to know unless you ask. Alert on the pipeline itself: a Watchdog alert plus the checks in [Alertmanager HA]({{ site.baseurl }}{% link _obs/09-06-alertmanager-ha.md %}).

> **Key idea:** Prometheus decides what is wrong; Alertmanager decides who hears about it, once, in one message, and only if nothing else already explains it.

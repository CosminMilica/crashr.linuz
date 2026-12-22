---
title: "Inhibit and silence"
order: 4
level: alerting
summary: "Inhibition mutes alerts that a firing cause already explains; silences mute alerts by hand for a limited time."
topics: ["inhibition", "silences", "amtool", "noise"]
takeaways:
  - "Inhibition is automatic and encodes a dependency; a silence is manual and encodes a temporary decision."
  - "An inhibit rule has `source_matchers` (the cause), `target_matchers` (the muted effects) and `equal` (labels that must match)."
  - "An empty `equal` makes the mute global, so make sure the label exists on every alert you match."
  - "Match silences narrowly, give them a short expiry and a comment with a reason."
  - "A silence older than a week means the rule needs fixing or deleting."
---

Both features keep an alert out of your notifications, but for opposite reasons. Inhibition is **automatic and permanent**: it encodes a dependency ("if the cluster is down, ignore what runs on it"). A silence is **manual and temporary**: it encodes a decision ("I am deploying, ignore this for an hour").

## Inhibition

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="ClusterUnreachable for cluster eu is the source alert. HighLatency for cluster eu shares the same cluster value, so it is inhibited and not notified. DiskFull for cluster us has a different cluster value, so it is still notified.">
    <defs><marker id="o0904-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="61" width="270" height="60" rx="8" /><text x="136" y="83">ClusterUnreachable</text><text x="136" y="105">cluster=eu (source)</text></g>
    <g class="node node--muted"><rect x="401" y="1" width="360" height="60" rx="8" /><text x="581" y="23">HighLatency cluster=eu</text><text x="581" y="45">inhibited: not notified</text></g>
    <g class="node node--ok"><rect x="401" y="121" width="360" height="60" rx="8" /><text x="581" y="143">DiskFull cluster=us</text><text x="581" y="165">equal differs: notified</text></g>
    <path class="edge" d="M271 76H336V31H401" marker-end="url(#o0904-arrow)" />
    <text class="edge-label" x="136" y="145">equal: [cluster]</text>
    <path class="edge" d="M271 106H336V151H401" marker-end="url(#o0904-arrow)" style="stroke-dasharray:5 4" />
  </svg>
  <figcaption>The solid arrow mutes; the dashed one does not apply because the <code>cluster</code> values differ</figcaption>
</figure>

An inhibit rule has three parts:

```yaml
inhibit_rules:
  - name: cluster-down-mutes-service-alerts
    source_matchers:
      - alertname = ClusterUnreachable
    target_matchers:
      - alertname != ClusterUnreachable
    equal: [cluster]
  - name: page-mutes-ticket-same-alert
    source_matchers:
      - severity = page
    target_matchers:
      - severity = ticket
    equal: [alertname, cluster, service]
```

| Part | Meaning |
|---|---|
| `source_matchers` | the **cause**: while an alert like this is firing, the rule is active |
| `target_matchers` | the **effects** that get muted |
| `equal` | label names whose values must be identical on source and target, so the mute stays local |

Tested on a throwaway Alertmanager: `ClusterUnreachable{cluster="eu"}`, `HighLatency{cluster="eu"}` and `DiskFull{cluster="us"}` gave states `active`, `suppressed` and `active`.

The second rule is the classic fix for tiered alerts: when the page alert for a service is firing, the ticket alert of the same name stays quiet. Workbook-style [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}) rely on this, because a bad enough outage trips several tiers at once.

Things that bite:

- **Empty `equal` is global.** Without `equal`, one source alert mutes the targets *everywhere*. If every label in `equal` is missing on both sides, the rule applies too (a missing label counts as empty). Make sure the label exists on all alerts you mean to match.
- **Both sides matching.** Choose matchers so an alert is never source and target at once. The docs say it is easier to reason about, and Alertmanager has a special case just for this.
- **Timing.** The source alert must reach Alertmanager *before* the first notification of the target's group. That is a job for `group_wait`, and for Prometheus rules that fire in the same cycle.
- **Muted is not gone.** An inhibited alert stays in the UI as `suppressed` with the id of the inhibiting alert, and notifies again if the source stops firing.
- **Do not inhibit the only signal.** Never mute the user-facing symptom alert because a cause alert fired; mute the other causes.

## Silences

A silence is a set of matchers, a start and end time, an author and a comment. Any alert matching *all* matchers is muted until the silence expires. Silences are not in `alertmanager.yml`; they live in Alertmanager and are copied to its cluster peers.

```bash
amtool --alertmanager.url=http://localhost:9093 silence add \
  alertname=Demo 'team=~"pay.*"' --duration=2h --comment="deploy window" --author=me

amtool silence query                    # active silences
amtool alert query --silenced -o extended
amtool silence expire <id>              # end it now
amtool silence expire $(amtool silence query -q 'team=~"pay.*"')
```

You can also use the UI (the **New Silence** button, and "Silence" on any alert, which pre-fills the labels) or `POST /api/v2/silences`. Put `alertmanager.url` and a default `author` in `~/.config/amtool/config.yml` so the command is short. amtool requires a comment by default (`require-comment: true`), and it should stay that way.

Good habits:

- **Match narrowly.** Use `alertname` plus the labels of the thing under maintenance, not just `severity=page`.
- **Short expiry.** Two hours that you extend are safer than "30 days". A forgotten silence is an alert that never fires.
- **Comment with a reason and a ticket**, so the next person knows whether it is still valid.
- **Silence before the change**, not after the page.
- **Review**: list active silences in the weekly review. A silence older than a week is a rule that needs fixing or deleting.

## Which one to use

| Situation | Use |
|---|---|
| A known dependency between alerts, always true | inhibition |
| One-off maintenance, deploy, test | silence |
| Alert is noise every night or weekend (tickets, chat) | route `mute_time_intervals` ([routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %})) |
| Alert is noise all the time | fix or delete the rule ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})) |

> **Key idea:** Inhibit what a known cause already explains, silence what you chose to ignore, always with narrow matchers and an end time, and fix any alert you keep muting.

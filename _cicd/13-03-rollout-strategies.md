---
title: "Rollout strategies"
order: 3
level: delivery
summary: "Rolling, blue/green and canary releases, progressive delivery with automatic analysis, and how to compare a new version with the old one."
topics: ["blue/green", "canary", "progressive delivery"]
takeaways:
  - "Strategies trade risk, cost and speed to undo: recreate, rolling, blue/green, canary, shadow."
  - "Blue/green gives an instant switch back for double capacity; the shared database is the hard part."
  - "Compare the canary with the stable version at the same time, and set abort thresholds before the rollout."
  - "A canary shows the version is stable, not that it is better; use an experiment for that."
  - "Progressive delivery automates canary steps and rollback with Argo Rollouts or Flagger reading metrics."
---

## Choose how traffic moves

A new version is built and tested. The next question is how real traffic reaches it. Each strategy trades **risk**, **cost** and **speed to undo**.

| Strategy | How it works | Good | Bad |
|---|---|---|---|
| **Recreate** | stop the old version, start the new | simplest; fine for batch jobs and non-critical tools | downtime between the two |
| **Rolling** | replace instances a few at a time | no extra capacity, the default in Kubernetes Deployments | old and new run together; undo means another rolling update |
| **Blue/green** | run the full new stack beside the old, then switch all traffic at once | instant switch back; the new stack is tested while idle | double the capacity; a bad version hits everyone at the switch |
| **Canary** | send a small share of traffic to the new version, widen if it is healthy | real traffic with a small blast radius | needs good metrics and traffic splitting |
| **Shadow** | copy live requests to the new version and discard its answers | tests under real load with no user impact | writes and side effects must be faked or blocked; costs capacity |

How a rolling update works in Kubernetes (`maxSurge`, `maxUnavailable`, readiness probes) is covered in the Containers in CI section. Everything here builds on it.

## Blue/green

Keep two copies of the production stack. **Blue** is live; **green** gets the new version and is checked while no user sees it. When it passes, you move the router (load balancer, DNS weight or Service selector) from blue to green. The old stack stays up for a while, and going back is the same switch in reverse.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 216" role="img" aria-label="Users send requests to a router. The router sends all traffic to the green stack running version 2, shown in teal. The blue stack running version 1 is shown in grey and kept as the way back. The router arrow to green is labelled after the switch.">
    <defs><marker id="rs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 105H178" marker-end="url(#rs-head)" />
    <path class="edge" d="M300 105H330V150H398" marker-end="url(#rs-head)" />
    <text class="edge-label" x="240" y="160">after the switch</text>
    <g class="node node--muted"><rect x="0" y="83" width="110" height="44" rx="8" /><text x="55" y="105">users</text></g>
    <g class="node node--proc"><rect x="180" y="83" width="120" height="44" rx="8" /><text x="240" y="105">router</text></g>
    <g class="node node--muted"><rect x="400" y="28" width="300" height="44" rx="8" /><text x="550" y="50">blue: v1, kept for undo</text></g>
    <g class="node node--ok"><rect x="400" y="128" width="300" height="44" rx="8" /><text x="550" y="150">green: v2, live traffic</text></g>
  </svg>
  <figcaption>Blue/green: both stacks exist, one router decides</figcaption>
</figure>

The hard part is not the router but the **shared state**. Both stacks usually use the same database, so every schema change must work with both versions (see the next module). Sessions, caches and queues need the same thought.

## Canary

Named after the canary in the coal mine. Send **a small share of traffic** (1% or 5%) to the new version, watch it, and widen the share in steps. The users on the canary are the sensors.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 236" role="img" aria-label="A router sends 95 percent of requests to the stable version 1 and 5 percent to the canary version 2. Both feed a box that compares error rate and latency. The comparison ends in two outcomes: promote, in teal, or abort and roll back, in amber.">
    <defs><marker id="rs2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 105H150V50H208" marker-end="url(#rs2-head)" />
    <path class="edge" d="M120 105H150V160H208" marker-end="url(#rs2-head)" />
    <path class="edge" d="M390 50H420V105H448" marker-end="url(#rs2-head)" />
    <path class="edge" d="M390 160H420V105H448" marker-end="url(#rs2-head)" />
    <path class="edge" d="M580 105H600V50H620" marker-end="url(#rs2-head)" />
    <path class="edge" d="M580 105H600V160H620" marker-end="url(#rs2-head)" />
    <text class="edge-label" x="170" y="30">95%</text>
    <text class="edge-label" x="170" y="190">5%</text>
    <g class="node node--proc"><rect x="0" y="83" width="120" height="44" rx="8" /><text x="60" y="105">router</text></g>
    <g class="node node--muted"><rect x="210" y="28" width="180" height="44" rx="8" /><text x="300" y="50">stable v1</text></g>
    <g class="node node--call"><rect x="210" y="138" width="180" height="44" rx="8" /><text x="300" y="160">canary v2</text></g>
    <g class="node node--proc"><rect x="450" y="75" width="130" height="60" rx="8" /><text x="515" y="97">compare</text><text x="515" y="117">metrics</text></g>
    <g class="node node--ok"><rect x="622" y="28" width="78" height="44" rx="8" /><text x="661" y="50">go</text></g>
    <g class="node node--call"><rect x="622" y="138" width="78" height="44" rx="8" /><text x="661" y="160">stop</text></g>
  </svg>
  <figcaption>A canary only helps if something compares it with a baseline</figcaption>
</figure>

What to compare, and how:

- **Compare the canary with the stable version running now**, at the same time, not with last week. Traffic and load change through the day.
- Use the **golden signals**: error rate, latency, saturation, plus one business metric (orders, logins) when you have it.
- Decide thresholds **before** the rollout ("abort if the 5xx rate is more than 1 point above stable for 5 minutes"). Arguing during an incident is slow.
- Make the canary big enough to show a difference. 5 requests tell you nothing; low-traffic services may need a longer pause instead of a bigger share.
- Route by something stable, for example per user or per session, so a user does not bounce between versions.

> **Note:** A canary tells you whether the new version is **stable**. It does not tell you whether it is **better**. When a change is meant to improve a metric, compare it as an experiment: ship the new version to one group and the old (or a re-deployed copy of the old) to another, and measure both over the same period. With a small user base, make the release change-neutral by hiding every behaviour change behind a flag, so the rollout tests only the deployment itself.

## Progressive delivery

**Progressive delivery** is the automated form of the canary: a controller moves the traffic share up in steps, queries your metrics at each step, and rolls back by itself when a check fails. Nobody watches a dashboard.

In Kubernetes, **Argo Rollouts** and **Flagger** do this. Both split traffic with an ingress controller, a service mesh or the Gateway API, and read metrics from Prometheus or similar. An Argo Rollouts canary looks like this (pod template shortened):

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: shop
spec:
  replicas: 10
  selector:
    matchLabels: { app: shop }
  strategy:
    canary:
      steps:
        - setWeight: 5
        - pause: { duration: 10m }
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 50
        - pause: { duration: 10m }   # then 100%
  template:
    metadata:
      labels: { app: shop }
    spec:
      containers:
        - name: shop
          image: registry.example.com/shop@sha256:<digest>
```

An analysis step (an `AnalysisTemplate`) adds the automatic check against Prometheus between the steps. Without traffic splitting at the network level, Argo Rollouts only approximates the weights by the number of pods, so 5% of 10 pods is not 5% of traffic.

| Level | Typical tool | What decides |
|---|---|---|
| Per instance | rolling update, readiness probe | the probe |
| Per share of traffic | Argo Rollouts, Flagger, a mesh or Gateway API weights | metrics analysis |
| Per user or cohort | feature flags | a flag rule |

Use all three together: flags for who sees the feature, a canary for whether the build is healthy.

## Pick one

Start with rolling updates and good readiness probes: they cover most services. Add **canary** where a bad release is costly and you have metrics. Use **blue/green** when you need an instant switch back, or a stateful switch that cannot be done a few instances at a time (a major framework upgrade, a database engine change with its own failover). Whatever you choose, deploy to a production-like staging environment first, and make staging as close to production as you can afford; containers help, but traffic, data and infrastructure still differ.

> **Key idea:** Choose how much traffic the new version gets and how fast you can take it away. A canary compared with a baseline, ideally automated, limits the damage of a bad release to a few users; blue/green gives you an instant switch back at the cost of double capacity.

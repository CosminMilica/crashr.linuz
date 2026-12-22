---
title: "Labels & strategies"
order: 6
level: containers-in-ci
summary: "How labels and selectors connect Services to pods, and how that one mechanism gives you blue/green and canary releases on plain Kubernetes."
topics: ["labels", "Service", "blue/green", "canary"]
takeaways:
  - "Services, ReplicaSets and Deployments find pods by label selector, not by pointer."
  - "Use specific labels like `app.kubernetes.io/name`; a broad selector can route to another team's pods."
  - "A Deployment's `selector` is immutable; put changing values like version or commit in other labels."
  - "Rolling update is the default; blue/green flips the Service selector at once and rolls back instantly."
  - "A plain Kubernetes canary is set by pod count (5% needs 20 pods); exact weights need ingress, mesh or Argo Rollouts."
---

## Labels connect things

Almost every link in Kubernetes is not a pointer but a **label query**. A pod carries labels (`app: api`, `version: v2`); a Deployment, a ReplicaSet and a **Service** each hold a **selector** that matches pods by those labels. Change the labels or the selector and you change who talks to whom, with no restart.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 182" role="img" aria-label="A Service with selector app equals api sends traffic to every pod that carries the label app api. Two pods labelled app api version v1 and one labelled app api version v2 receive traffic; a pod labelled app worker does not.">
    <defs><marker id="lab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 80H271V28H331" marker-end="url(#lab-head)" />
    <path class="edge" d="M241 80H331" marker-end="url(#lab-head)" />
    <path class="edge" d="M241 80H271V132H331" marker-end="url(#lab-head)" />
    <g class="node node--proc"><rect x="1" y="55" width="240" height="50" rx="8" /><text x="121" y="72">Service</text><text x="121" y="90">selector app=api</text></g>
    <g class="node node--ok"><rect x="333" y="8" width="366" height="40" rx="8" /><text x="516" y="28">pod app=api version=v1</text></g>
    <g class="node node--ok"><rect x="333" y="60" width="366" height="40" rx="8" /><text x="516" y="80">pod app=api version=v1</text></g>
    <g class="node node--ok"><rect x="333" y="112" width="366" height="40" rx="8" /><text x="516" y="132">pod app=api version=v2</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="240" height="40" rx="8" /><text x="121" y="150">pod app=worker (ignored)</text></g>
  </svg>
  <figcaption>The Service sends traffic to any ready pod whose labels match, whichever Deployment made it</figcaption>
</figure>

Three consequences matter to a pipeline:

- A Service only sends to **ready** pods, which is why the readiness probe from the previous module gates traffic as well as the rollout.
- Two Deployments can sit behind one Service if their pods share a label. That is how canaries work.
- A selector that is too broad (just `app: api`, in a namespace where another team's pods carry the same label) quietly sends traffic to the wrong pods. Use the standard `app.kubernetes.io/name` and `app.kubernetes.io/instance` labels and keep them specific.

> **Note:** a Deployment's own `selector` is immutable after creation. Choose it once, keep it stable, and put changing things (version, commit) in extra labels that the selector does not use.

## Strategy 1: rolling update

The default from the previous module. Pros: no extra tooling, no extra cost, no downtime with readiness probes. Cons: for a while both versions serve traffic mixed in unknown proportion, and "rollback" is another rolling update.

## Strategy 2: blue/green

Run two full copies. **Blue** is the live version; **green** is the new one, deployed next to it and tested while it receives no user traffic. Then you switch all traffic at once by changing the Service selector.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 172" role="img" aria-label="Blue green deployment. A Service points at the blue Deployment running version 1. A green Deployment with version 2 runs next to it and is tested directly. To release, the Service selector changes from version v1 to version v2 in one step; to roll back, change it back.">
    <defs><marker id="bg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 58H371" marker-end="url(#bg-head)" />
    <path class="edge" d="M221 82H281V128H371" marker-end="url(#bg-head)" stroke-dasharray="6 5" />
    <text class="edge-label" x="296" y="46">live now</text>
    <text class="edge-label" x="300" y="158">after the switch</text>
    <g class="node node--proc"><rect x="1" y="45" width="220" height="50" rx="8" /><text x="111" y="62">Service</text><text x="111" y="80">selector version</text></g>
    <g class="node node--muted"><rect x="373" y="38" width="326" height="40" rx="8" /><text x="536" y="58">blue: Deployment v1 (live)</text></g>
    <g class="node node--ok"><rect x="373" y="108" width="326" height="40" rx="8" /><text x="536" y="128">green: Deployment v2 (tested)</text></g>
  </svg>
  <figcaption>The switch is one edit to the Service; the old version stays running for an instant rollback</figcaption>
</figure>

```
$ kubectl patch service api -p '{"spec":{"selector":{"app":"api","version":"v2"}}}'
```

| Pros | Cons |
|---|---|
| test the new version in the real cluster before users see it | two full copies: double the capacity while both run |
| instant cut-over and instant rollback (switch back) | everyone gets the new version at once, so a bug hits 100% of users |
| no mixed versions serving the same users | the database must work with both versions anyway |

Keep the old version running for a short while after the switch, then delete it. Tools such as Argo Rollouts and Flagger automate this ([Progressive delivery]({{ site.baseurl }}{% link _gitops/08-06-progressive-delivery.md %}), [Flagger]({{ site.baseurl }}{% link _gitops/10-06-flagger.md %})).

## Strategy 3: canary

Send a **small share** of real traffic to the new version, watch it, and widen only if it looks good. The name comes from the miner's canary: it fails first and warns the others.

With plain Kubernetes, the share is set by the pod count, because the Service balances over all matching pods:

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 172" role="img" aria-label="Canary release on plain Kubernetes. One Service selects pods labelled app api. Nine pods belong to the stable Deployment and one pod to the canary Deployment, so about one request in ten reaches the canary. Metrics from the canary pod decide whether to scale it up or remove it.">
    <defs><marker id="can-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 60H251V38H301" marker-end="url(#can-head)" />
    <path class="edge" d="M201 60H251V112H301" marker-end="url(#can-head)" />
    <text class="edge-label" x="101" y="112">about 1 in 10</text>
    <g class="node node--proc"><rect x="1" y="35" width="200" height="50" rx="8" /><text x="101" y="52">Service</text><text x="101" y="70">app=api</text></g>
    <g class="node node--muted"><rect x="303" y="16" width="396" height="40" rx="8" /><text x="501" y="36">stable: 9 pods, version v1</text></g>
    <g class="node node--call"><rect x="303" y="92" width="396" height="40" rx="8" /><text x="501" y="112">canary: 1 pod, version v2</text></g>
  </svg>
  <figcaption>Both Deployments carry <code>app=api</code>; the replica ratio is the traffic ratio</figcaption>
</figure>

Pod-count canaries are coarse: 5% needs 20 pods, and you cannot pick *who* gets the canary. For exact percentages, header-based routing or sticky users you need an ingress controller, a Gateway API implementation or a service mesh that splits traffic by weight, and a controller that automates the steps (Argo Rollouts and Flagger are the common ones). The Continuous delivery section covers how to decide when a canary is good enough.

| Pros | Cons |
|---|---|
| a bad version hurts a few users, not all | needs metrics you trust (error rate, latency) to judge it |
| real traffic is the only test that finds some bugs | mixed versions for longer; sessions and caches must cope |
| cost is small: one or a few extra pods | more moving parts to build and watch |

## Choosing

| If | Use |
|---|---|
| a stateless service, good probes, small risk | rolling update (the default) |
| you must test the full release in place and want an instant switch back | blue/green |
| high traffic, a risky change, metrics you trust | canary |
| the change is a feature, not a code version | a feature flag, not a deploy strategy (see the Continuous delivery section) |

> **Key idea:** a Service routes to whatever pods match its label selector, so changing labels or replica counts is how you shift traffic: rolling updates replace pods in steps, blue/green flips the whole selector at once, and a canary mixes a few pods of the new version into the old ones.

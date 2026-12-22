---
title: "Overload"
order: 1
level: api-operations
summary: "Why the API server needs more than a request cap: API Priority and Fairness sorts requests into priority levels and flows, queues them fairly and counts seats."
topics: ["API Priority and Fairness", "seats", "flows", "429"]
takeaways:
  - "The old `--max-requests-inflight` cap cannot tell requests apart, so one buggy list loop can starve leader election."
  - "API Priority and Fairness is stable and on by default: a FlowSchema picks a priority level, and each level has its own budget."
  - "Inside a level, requests queue per flow and flows are served in turn, with shuffle sharding keeping quiet flows safe."
  - "Load is counted in seats: a big `list` takes more than a `get`, so `kubectl get pods -A` can hurt on a huge cluster."
  - "Give each controller instance its own username, or they all count as one flow; `exec` and log tailing are not governed."
---

## One noisy client, one dead control plane

The API server is the single door to the cluster. The kubelets, the controllers, the scheduler, your CI jobs and every operator pod all knock on it. When it is overloaded, nothing converges: nodes miss their heartbeats, controllers stop reacting and leader elections fail.

The old protection was two flags, `--max-requests-inflight` (reads) and `--max-mutating-requests-inflight` (writes). They cap the total number of requests being served and reject the rest. They have no idea which request matters. A buggy controller that lists every pod in a loop can fill the whole budget, and the scheduler's leader-election renewal is turned away like everything else.

**API Priority and Fairness** (APF) replaces that blunt cap. It is stable, and it is on by default: the switch is `--enable-priority-and-fairness` on `kube-apiserver`, and its objects live in the API group `flowcontrol.apiserver.k8s.io/v1`. It does three things:

| Idea | What it gives you |
|---|---|
| Classify | every request is matched to a **FlowSchema**, which picks a **priority level** |
| Isolate | each priority level has its own concurrency budget, so a flood in one cannot starve another |
| Share fairly | inside a level, requests are queued per **flow**, and the flows are served in turn |

The Access control section covers who a request is; here the question is how much of the server's time it may take.

## The path of one request

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 170" role="img" aria-label="A request is matched to a FlowSchema, which assigns it to a priority level. It then waits in one of the level's queues until a seat is free, and finally executes. If the queue is full or the wait times out, the request is rejected with HTTP 429.">
    <defs><marker id="k26a-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 40H141" marker-end="url(#k26a-head)" />
    <path class="edge" d="M271 40H301" marker-end="url(#k26a-head)" />
    <path class="edge" d="M431 40H461" marker-end="url(#k26a-head)" />
    <path class="edge" d="M591 40H621" marker-end="url(#k26a-head)" />
    <path class="edge" d="M516 65V110" marker-end="url(#k26a-head)" />
    <text class="edge-label" x="610" y="92">full or timed out</text>
    <g class="node node--muted"><rect x="1" y="15" width="110" height="50" rx="8" /><text x="56" y="35">incoming</text><text x="56" y="53">request</text></g>
    <g class="node node--call"><rect x="141" y="15" width="130" height="50" rx="8" /><text x="206" y="35">FlowSchema</text><text x="206" y="53">classify</text></g>
    <g class="node node--call"><rect x="301" y="15" width="130" height="50" rx="8" /><text x="366" y="35">priority</text><text x="366" y="53">level</text></g>
    <g class="node node--proc"><rect x="461" y="15" width="130" height="50" rx="8" /><text x="526" y="35">fair queue</text><text x="526" y="53">per flow</text></g>
    <g class="node node--ok"><rect x="621" y="15" width="78" height="50" rx="8" /><text x="660" y="35">seat:</text><text x="660" y="53">run</text></g>
    <g class="node node--muted"><rect x="441" y="110" width="150" height="40" rx="8" /><text x="516" y="135">429 rejected</text></g>
  </svg>
  <figcaption>APF decides in order: which level, which flow and queue, then a free seat</figcaption>
</figure>

A request that finds a free seat in its level runs at once and never queues. Queuing only starts when the level is full.

## Seats, not requests

APF counts load in **seats**, one seat being one unit of concurrency. Most requests take one seat, but a request that is heavier takes more.

| Request | Seats |
|---|---|
| a `get`, or a small write | 1 |
| a `list` that the server expects to return many objects | more, in proportion to the estimated object count |
| a `watch` | its seat is released once the first burst of "already existing" notifications is sent |
| a write | held a little longer after the write, to account for the notifications sent to watchers |

This is why a single `kubectl get pods -A` against a huge cluster can hurt more than a thousand small reads, and why moving from big lists to watches helps.

> **Note:** Long-running requests such as `exec` and log tailing are not governed by APF. The same is true of the older `--max-requests-inflight` limit when APF is off. Watches are governed by APF, but only for their start.

## Flows and fair queuing

Each queued request belongs to a **flow**. A flow is named by the matching FlowSchema plus a *distinguisher*, which is the requesting user, the namespace of the target, or nothing. Within a priority level the server tries to serve flows with roughly equal weight, so the flow that sends a hundred times more requests does not get a hundred times more service.

Giving every flow its own queue would waste memory, so APF uses **shuffle sharding**. A level has a fixed number of queues. The flow's identity is hashed to deal a small "hand" of queues, and the request joins the shortest queue in that hand. Two flows only hurt each other if all of their queues collide, which is rare. With 64 queues and a hand of 8, four heavy flows squash a given quiet flow about 0.05% of the time, and sixteen heavy flows about 36% of the time.

If you run many instances of the same controller, give each its own username. Otherwise they all count as one flow and share one fair share.

## Exempt traffic

Some traffic skips APF entirely so that a mistake in the configuration cannot lock you out of your own cluster. Requests from the `system:masters` group are dispatched at once through the mandatory `exempt` level. The next module shows how levels are defined.

> **Key idea:** APF sorts each request into a priority level through a FlowSchema, queues it by flow inside the level, and charges it a number of seats, so that a flood from one client delays only itself and leader election, kubelets and controllers keep working.

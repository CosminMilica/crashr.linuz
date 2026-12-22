---
title: "Filter and score"
order: 1
level: scheduling
summary: "How kube-scheduler picks a node for a new Pod: the queue, filtering, scoring and binding, what a Pending Pod means, and which Pod field acts at which step."
topics: ["kube-scheduler", "filter", "score", "binding"]
takeaways:
  - "The scheduler binds each Pod once, by writing `spec.nodeName`; it never moves a running Pod to a better node."
  - "Filter drops nodes that cannot run the Pod, then score ranks the feasible ones and the highest total wins."
  - "Required rules, `nodeSelector` and untolerated `NoSchedule` taints filter; preferred rules score; `requests` count, not usage."
  - "A Pod with no feasible node stays `Pending` with a `FailedScheduling` event; read it with `kubectl describe pod`."
  - "Setting `spec.nodeName` yourself skips the scheduler and all its rules, so keep it for tools, not applications."
---

## What the scheduler does

A new Pod has no node. Its `spec.nodeName` is empty, and no kubelet will run it until someone fills that field in. That someone is **kube-scheduler**, a control plane component that watches the API server for Pods without a node. For every such Pod it chooses a node and tells the API server. That message is called **binding**. After it, the kubelet on the chosen node sees a Pod assigned to it and starts the containers.

The scheduler places Pods once. It does not move a running Pod to a better node later. If the picture changes (a node is added, labels change), only Pods that are still unscheduled benefit.

You rarely have to help. With no extra fields, the scheduler already avoids nodes that are full and tends to spread the Pods of one workload. The rest of this section is about the cases where you want more control, for example "this Pod needs an SSD", "keep the database away from the web tier" or "one replica per zone".

## Two steps: filter, then score

For each Pod the scheduler works in two steps over the nodes of the cluster.

1. **Filter.** Remove every node that cannot run the Pod. A node that passes is **feasible**. A node fails when the Pod does not fit its free resources, when it has a taint the Pod does not tolerate, when a required label is missing, and so on.
2. **Score.** Rank the feasible nodes. Each active scoring rule gives every node a number, the numbers are added up (with weights), and the node with the highest total wins. When two nodes tie, the scheduler picks one of them at random.

Then it binds the Pod to the winner.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 165" role="img" aria-label="Five boxes in a row. A Pending Pod enters the scheduling queue, then the filter step keeps the feasible nodes, then the score step ranks them, then the bind step writes the chosen node name into the Pod. A looping arrow goes from the filter step back to the queue and is labeled: no feasible node, wait and retry.">
    <defs><marker id="fs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="20" width="120" height="50" rx="6" /><text x="70" y="38">Pending</text><text x="70" y="56">Pod</text></g>
    <g class="node node--muted"><rect x="155" y="20" width="120" height="50" rx="6" /><text x="215" y="38">scheduling</text><text x="215" y="56">queue</text></g>
    <g class="node node--call"><rect x="300" y="20" width="120" height="50" rx="6" /><text x="360" y="38">Filter</text><text x="360" y="56">feasible</text></g>
    <g class="node node--call"><rect x="445" y="20" width="120" height="50" rx="6" /><text x="505" y="38">Score</text><text x="505" y="56">rank nodes</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="120" height="50" rx="6" /><text x="650" y="38">Bind</text><text x="650" y="56">set nodeName</text></g>
    <path class="edge" d="M130 45H153" marker-end="url(#fs-head)" />
    <path class="edge" d="M275 45H298" marker-end="url(#fs-head)" />
    <path class="edge" d="M420 45H443" marker-end="url(#fs-head)" />
    <path class="edge" d="M565 45H588" marker-end="url(#fs-head)" />
    <path class="edge" d="M360 70V112H215V72" marker-end="url(#fs-head)" />
    <text class="edge-label" x="288" y="138">no feasible node: wait and retry</text>
  </svg>
  <figcaption>A Pod goes through filter and score; if no node is feasible it goes back to the queue</figcaption>
</figure>

> **Note:** a Pod that no node can take is not an error. It stays in phase `Pending`, and the scheduler tries it again when something changes in the cluster, such as a new node, a freed resource or a changed label. The reason is written as a `FailedScheduling` event on the Pod; read it with `kubectl describe pod` or `kubectl events --for pod/NAME`.

## Which field acts where

Every scheduling feature in this section is either a filter, which says "never here", or a score, which says "better here". That is the difference between required and preferred rules.

| You write | Step | Effect |
|---|---|---|
| resource `requests` | filter | the node needs enough unreserved CPU, memory and so on (requests count, not real usage) |
| `nodeSelector` | filter | the node must have every label |
| `requiredDuringScheduling...` affinity | filter | hard rule on node labels or on the Pods already on the node |
| taint without a matching toleration, effect `NoSchedule` or `NoExecute` | filter | the node is out |
| `topologySpreadConstraints` with `DoNotSchedule` | filter | placing the Pod there would make the spread too uneven |
| `preferredDuringScheduling...` affinity | score | each satisfied rule adds its `weight` |
| taint with effect `PreferNoSchedule` | score | node gets a lower rank |
| `topologySpreadConstraints` with `ScheduleAnyway` | score | nodes that reduce the skew rank higher |
| resource strategy of the scheduler (spread or pack) | score | decided by the cluster administrator, see the Tuning module |

Use a required rule when a wrong placement is a bug (a licensed host, a GPU) and a preferred rule when it is only a wish. Many hard rules shrink the feasible set. If the set becomes empty, the Pod waits forever.

## Choosing, in one table

| You want | Use | Module |
|---|---|---|
| a node with a label (`disktype=ssd`) | `nodeSelector` | Node affinity |
| the same, with `In`, `NotIn`, soft rules or several options | node affinity | Node affinity |
| be near, or away from, other Pods | pod affinity and anti-affinity | Pod affinity |
| keep ordinary Pods off a set of nodes | taints and tolerations | Taints |
| keep replicas evenly spread over nodes or zones | topology spread constraints | Spreading |
| pin a Pod to one named node, skipping the scheduler | `nodeName` | Node affinity |

## Bypassing the scheduler

If you set `spec.nodeName` yourself, the scheduler ignores the Pod: it is already "assigned" and the kubelet on that node tries to run it. All the rules of this section are skipped, including the free-resource check. The kubelet can still refuse it, for example when the node is out of memory or when a `NoExecute` taint is on the node. Use `nodeName` for tools and custom schedulers, not for applications.

You can also pick another scheduler per Pod with `spec.schedulerName`. If the field is empty, the default scheduler (profile name `default-scheduler`) takes the Pod. Profiles are in the Framework module.

> **Key idea:** kube-scheduler gives each Pod without a node two passes: filter removes the nodes that cannot run it, score ranks the rest, and the winner is bound by writing `spec.nodeName`; required rules filter, preferred rules score, and a Pod with no feasible node simply stays `Pending`.

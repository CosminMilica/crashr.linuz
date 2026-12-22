---
title: "Scaling basics"
order: 1
level: autoscaling
summary: "Horizontal, vertical and node scaling, manual versus automatic, and how the three layers work together when load changes."
topics: ["horizontal", "vertical", "kubectl scale", "Metrics Server"]
takeaways:
  - "Horizontal scaling changes Pod count (HPA), vertical changes Pod size (VPA), and node scaling changes the machines."
  - "An autoscaler never creates Pods; it changes the object that manages them, such as a Deployment."
  - "Node autoscalers look only at Pod requests, never at real usage."
  - "HPA and VPA need Metrics Server for `metrics.k8s.io`; check it with `kubectl top pods`."
  - "Utilization is measured against requests, so a Pod without a CPU request cannot be scaled on CPU utilization."
---

## Three things you can scale

When a workload needs more capacity, you have three different knobs. They act on different objects and are driven by different components.

| Knob | What changes | Built in? | Typical tool |
|---|---|---|---|
| **Horizontal** | the number of Pod replicas | yes | HorizontalPodAutoscaler (HPA) |
| **Vertical** | the CPU and memory given to each Pod | no, an add-on | VerticalPodAutoscaler (VPA) |
| **Nodes** | the number of machines under the Pods | no, an add-on | Cluster Autoscaler or Karpenter |

The first two scale a **workload**. The third scales the **cluster infrastructure** the workload runs on. Each can be done by hand or automatically.

## Scaling by hand

Manual scaling needs no extra software.

- **Horizontal:** change the replica count. `kubectl scale deployment web --replicas=5` does it for any workload that has a `scale` subresource (Deployments, StatefulSets, ReplicaSets). You can also edit `spec.replicas` in the manifest and apply it.
- **Vertical:** change the `resources` of the containers in the Pod template, or resize a running Pod in place. Editing the template of a Deployment starts a rollout; the VPA module shows how in-place resizing fits in.

Manual scaling is fine for a fixed event such as a launch day. It cannot react at 3 a.m., which is what autoscaling is for.

## Scaling automatically

An autoscaler is a control loop, like every other controller: it reads a metric, compares it with a target and changes the **object that manages Pods** (for example a Deployment). It never creates Pods itself. The workload controller does that.

| Autoscaler | Reads | Changes | Lives |
|---|---|---|---|
| HPA | Pod CPU, memory, custom or external metrics | `replicas` of the target | control plane, part of Kubernetes |
| VPA | past and present Pod usage, OOM events | resource requests (and limits) | add-on, runs in the cluster |
| Node autoscaler | Pods that cannot be scheduled, underused Nodes | the Nodes, through the cloud provider | add-on, runs in the cluster |

## How the layers fit together

The three layers are meant to be stacked. Pod autoscalers react to load. The node autoscaler reacts to Pods.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 130" role="img" aria-label="A chain of five steps. Load rises. The HPA adds Pods. There is no room, so some Pods are Pending. The node autoscaler adds a Node. The Pods are scheduled. When load falls the same chain runs backwards: the HPA removes Pods and the node autoscaler removes empty Nodes.">
    <defs><marker id="scb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 35H155" marker-end="url(#scb-head)" />
    <path class="edge" d="M285 35H308" marker-end="url(#scb-head)" />
    <path class="edge" d="M438 35H461" marker-end="url(#scb-head)" />
    <path class="edge" d="M591 35H614" marker-end="url(#scb-head)" />
    <g class="node node--muted"><rect x="2" y="10" width="130" height="50" rx="8" /><text x="67" y="29">load</text><text x="67" y="46">rises</text></g>
    <g class="node node--proc"><rect x="155" y="10" width="130" height="50" rx="8" /><text x="220" y="29">HPA adds</text><text x="220" y="46">Pods</text></g>
    <g class="node node--call"><rect x="308" y="10" width="130" height="50" rx="8" /><text x="373" y="29">no room:</text><text x="373" y="46">Pods Pending</text></g>
    <g class="node node--proc"><rect x="461" y="10" width="130" height="50" rx="8" /><text x="526" y="29">autoscaler</text><text x="526" y="46">adds a Node</text></g>
    <g class="node node--ok"><rect x="614" y="10" width="128" height="50" rx="8" /><text x="678" y="29">Pods</text><text x="678" y="46">scheduled</text></g>
    <text class="edge-label" x="372" y="100">When load falls the chain runs back: the HPA removes Pods, then empty Nodes are removed</text>
  </svg>
  <figcaption>Pod autoscaling creates demand for capacity, and node autoscaling supplies it</figcaption>
</figure>

Node autoscalers look only at Pod **requests**, never at real usage. That is why the layers depend on each other:

- An HPA that scales on real load gives the node autoscaler Pods to place.
- A VPA that keeps requests honest means Nodes are neither too crowded nor wasted.

The rest of this section takes the layers one at a time: the HPA, its tuning, the VPA, the small add-on scalers, and node autoscaling.

## What every metric-based scaler needs

HPA and VPA read resource usage from the **resource metrics API**, `metrics.k8s.io`. Most clusters do not ship it: an add-on called **Metrics Server** provides it, and you install it yourself. Without it an HPA on CPU shows no data and does nothing. You can check that the pipeline works with `kubectl top pods`, which reads the same API.

Custom and external metrics come from other APIs and need an adapter from your metrics vendor. The HPA module explains them.

> **Note:** Utilization is measured against **requests**. A Pod with no CPU request has no CPU utilization, so a CPU-utilization HPA cannot work on it. Set requests first (see the Requests, limits & quotas section).

> **Key idea:** Kubernetes can scale the number of Pods (HPA, built in), the size of Pods (VPA, an add-on) and the number of Nodes (a node autoscaler). They stack: Pod scaling creates demand, node scaling supplies the machines.

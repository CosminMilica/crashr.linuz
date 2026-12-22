---
title: "Node autoscaling"
order: 6
level: autoscaling
summary: "Adding and removing Nodes automatically: provisioning for Pending Pods, consolidation of underused Nodes, Cluster Autoscaler versus Karpenter, and combining it with the Pod scalers."
topics: ["provisioning", "consolidation", "Cluster Autoscaler", "Karpenter"]
takeaways:
  - "A node autoscaler provisions Nodes for unschedulable Pods and consolidates underused Nodes."
  - "It judges by Pod requests, never by real usage, and it talks to the cloud provider API to create machines."
  - "A Node with only DaemonSet and static Pods is empty and easy to remove; removing others recreates their Pods elsewhere."
  - "Cluster Autoscaler works on pre-configured Node groups; Karpenter provisions single machines from NodePool constraints."
  - "Pair it with an HPA and a VPA, but do not run a VPA on DaemonSet Pods."
---

## Why Nodes need scaling too

More replicas or bigger requests only work if there is room for them. A **node autoscaler** keeps the Node count in step with the Pods. It does two jobs:

| Job | Trigger | Result |
|---|---|---|
| **Provisioning** | Pods that cannot be scheduled on any existing Node | new Nodes are added so the Pods fit |
| **Consolidation** | Nodes that are underused | some Nodes are removed, optionally replaced by different ones |

Older material calls these *scale-up* and *scale-down* in Cluster Autoscaler.

Unlike the HPA, a node autoscaler needs two APIs. It reads Pods and Nodes from Kubernetes, and it creates and deletes the machines (most often virtual machines) through the **cloud provider's API**. So each one has to be integrated with the providers it supports, and features can differ between providers.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 170" role="img" aria-label="A node autoscaler sits between Kubernetes and the cloud provider. It gets Pods and Nodes from Kubernetes, it drains Nodes through Kubernetes, it creates and removes the resources that back the Nodes in the cloud provider, and it reads back which resources back which Nodes.">
    <defs><marker id="nas-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M212 55H262" marker-end="url(#nas-head)" />
    <path class="edge" d="M262 105H212" marker-end="url(#nas-head)" />
    <path class="edge" d="M482 55H532" marker-end="url(#nas-head)" />
    <path class="edge" d="M532 105H482" marker-end="url(#nas-head)" />
    <text class="edge-label" x="237" y="44">get Pods, Nodes</text>
    <text class="edge-label" x="237" y="126">drain Nodes</text>
    <text class="edge-label" x="507" y="44">create, remove</text>
    <text class="edge-label" x="507" y="126">list backing VMs</text>
    <g class="node node--proc"><rect x="2" y="50" width="210" height="60" rx="8" /><text x="107" y="75">Kubernetes</text><text x="107" y="95">API server</text></g>
    <g class="node node--call"><rect x="262" y="50" width="220" height="60" rx="8" /><text x="372" y="75">node</text><text x="372" y="95">autoscaler</text></g>
    <g class="node node--muted"><rect x="532" y="50" width="210" height="60" rx="8" /><text x="637" y="75">cloud provider</text><text x="637" y="95">API</text></g>
  </svg>
  <figcaption>The node autoscaler bridges the Kubernetes API and the cloud provider API</figcaption>
</figure>

## Provisioning

The goal is simple: make every Pod schedulable. Two inputs decide which Nodes to add:

- **Pod scheduling constraints.** The main one is the Pods' resource **requests**: the new Node must have room for them. Node affinity, inter-Pod affinity and the need for a certain storage volume also count. The autoscaler never looks at what the Pods really use once they run.
- **Node constraints from the autoscaler's configuration.** The kinds of Node it may create: sizes, labels, limits.

The autoscaler either picks from a **pre-defined set** of Node configurations or uses **auto-provisioning**, where it chooses the configuration itself from the pending Pods and a few constraints, for example a minimum size or a required label.

Provisioning is not always possible: a configured limit may be reached, the settings may not fit the Pods, or the cloud may lack capacity.

## Consolidation

The aim is to run all Pods on as few Nodes as possible, since Node utilization is a rough measure of cost. Consolidation removes underused Nodes and can provision a replacement set. Like provisioning, it judges by **requests**, not real usage.

- A Node is **empty** if only DaemonSet Pods and static Pods run on it. Removing it is easy and autoscalers have shortcuts for it.
- Removing a Node that has other Pods is **disruptive**: the Pods are terminated and recreated by their controllers. They should fit on the remaining or replacement Nodes, so that **no Pod becomes Pending** because of consolidation.

> **Note:** The autoscaler predicts where the recreated Pods go, but the scheduler decides. A brand-new Pod that shows up mid-consolidation can still end up Pending.

Other triggers can start consolidation too, such as a Node reaching a maximum age.

## Two implementations

Both are sponsored by SIG Autoscaling and give a similar experience: provision for unschedulable Pods, consolidate the Nodes no longer needed.

| | Cluster Autoscaler | Karpenter |
|---|---|---|
| Unit it manages | pre-configured **Node groups**, usually a cloud VM group | individual cloud resources (usually single VMs), no groups |
| Configuration | you define each group | you define **NodePool** constraints and it auto-provisions |
| Removal | picks specific Nodes to remove, not just a smaller group | consolidates and also recreates Nodes by age or image version |
| Scope | Node autoscaling only | whole Node lifecycle, including auto-upgrade of Node images |
| Providers | built into the Kubernetes project, many providers including small ones | a library that cloud providers integrate; fewer providers, for example AWS and Azure |

The details of each are in their own documentation. The **descheduler** is a related component: it consolidates Nodes by custom policies and can also delete Pods that restart often.

## Combining with the Pod scalers

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">HPA</span><span class="stack-mode">more load, more Pods</span></div>
    <ul><li>Follows real utilization. Less load means fewer Pods again.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">VPA</span><span class="stack-mode">right requests</span></div>
    <ul><li>Keeps requests close to history, so Nodes are filled well and can be removed.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Node autoscaler</span><span class="stack-mode">right number of Nodes</span></div>
    <ul><li>Adds Nodes for Pending Pods, and consolidates Nodes the Pods no longer need.</li></ul>
  </div>
</figure>

- **With an HPA:** when the load rises the HPA adds Pods, and the node autoscaler adds Nodes to hold them. When the load falls, Pods go first and then the Nodes. You get spare capacity for spikes and do not pay for it the rest of the time.
- **With a VPA:** requests that are too low mean a new Node may not help the Pod; requests that are too high can block consolidation of its Node. A VPA corrects both.

> **Note:** Do not run a VPA on DaemonSet Pods when you use a node autoscaler. The autoscaler must predict how DaemonSet Pods will look on a Node that does not exist yet, and moving sizes break that prediction.

> **Key idea:** A node autoscaler adds Nodes for Pending Pods and removes underused ones, judging only by requests. Cluster Autoscaler works on Node groups; Karpenter provisions single machines from NodePool constraints. Pair either with an HPA and a VPA.

---
title: "Workload kinds"
order: 1
level: deployments
summary: "Why you run Pods through a workload resource, which built-in kind fits which job, and where Deployment and ReplicaSet sit among them."
topics: ["workload", "Deployment", "ReplicaSet", "controller"]
takeaways:
  - "A bare Pod is never repaired if its node fails; a workload resource has a controller that creates and replaces Pods."
  - "Pick by question: Deployment for stateless apps, StatefulSet for stable identity, DaemonSet per node, Job once, CronJob scheduled."
  - "A Deployment creates a ReplicaSet, and the ReplicaSet creates the Pods."
  - "ReplicationController is the old form of ReplicaSet; write ReplicaSets and Deployments in new work."
---

## Why not run Pods yourself

A Pod is not repaired. If the node under it fails, the Pod is gone for good: the control plane treats that as final, and even if the node comes back later you need a new Pod. A bare Pod that you created by hand has nobody to make that new Pod, so your application stays down until you notice.

A **workload resource** fixes that. You describe the Pods you want (how many, from which template) and a controller keeps reality equal to that description. The controller creates Pods, replaces lost ones and removes extra ones. You manage one object instead of dozens of Pods.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 144" role="img" aria-label="You write a workload object. A controller in the control plane reads it, compares it with the Pods that exist, and creates or deletes Pods until the two match. If a node dies, the controller notices the missing Pod and creates a replacement on another node.">
    <defs><marker id="wl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H251" marker-end="url(#wl-head)" />
    <path class="edge" d="M451 40H521" marker-end="url(#wl-head)" />
    <path class="edge" d="M626 62V92" marker-end="url(#wl-head)" />
    <path class="edge" d="M521 112H451" marker-end="url(#wl-head)" />
    <text class="edge-label" x="216" y="28">watches</text>
    <text class="edge-label" x="486" y="28">creates</text>
    <text class="edge-label" x="660" y="80">fails</text>
    <text class="edge-label" x="486" y="132">replaces</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="40" rx="8" /><text x="91" y="40">workload object</text></g>
    <g class="node node--call"><rect x="251" y="20" width="200" height="40" rx="8" /><text x="351" y="40">controller</text></g>
    <g class="node node--ok"><rect x="521" y="20" width="210" height="40" rx="8" /><text x="626" y="40">Pods</text></g>
    <g class="node node--muted"><rect x="521" y="92" width="210" height="40" rx="8" /><text x="626" y="112">lost Pod</text></g>
    <g class="node node--ok"><rect x="241" y="92" width="210" height="40" rx="8" /><text x="346" y="112">new Pod</text></g>
  </svg>
  <figcaption>The workload object holds the wish, the controller does the work, and the Pods are the result</figcaption>
</figure>

## The built-in kinds

Kubernetes ships five workload families. Each one answers a different question about the Pods.

| Kind | Use it when | Pods are |
|---|---|---|
| **Deployment** (with its ReplicaSets) | a stateless app: any Pod can replace any other | interchangeable, long-running |
| **StatefulSet** | each Pod needs a stable identity or its own storage, such as a database node | numbered and individually named |
| **DaemonSet** | a service must run on every node (or a chosen set of nodes), such as log collection | one per node |
| **Job** | a task that runs once to completion | short-lived, then finished |
| **CronJob** | the same task on a schedule | short-lived, repeated |

Deployments are the most common kind and the subject of this section. The StatefulSets & DaemonSets section and the Jobs & CronJobs section cover the others. A Deployment does not create Pods itself: it creates a ReplicaSet, and the ReplicaSet creates the Pods.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Deployment</span><span class="stack-mode">you write this</span></div>
    <ul><li>Owns the Pod template, the replica count and the update plan. Creates one ReplicaSet per version of the template.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">ReplicaSet</span><span class="stack-mode">made by the Deployment</span></div>
    <ul><li>Keeps a fixed number of identical Pods running. Knows nothing about versions or updates.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Pod</span><span class="stack-mode">made by the ReplicaSet</span></div>
    <ul><li>The containers themselves. Disposable and replaceable.</li></ul>
  </div>
</figure>

> **Note:** a **ReplicationController** is the older form of a ReplicaSet. It still exists in the API, but it cannot use set-based selectors and has no Deployment on top. Write ReplicaSets and Deployments in new work, and expect to meet ReplicationControllers only in old manifests.

## Beyond the core kinds

Anything the core kinds cannot express can be added with a custom resource and its own controller. For example, an extension could run a group of Pods and refuse to start work unless all of them are available. Such kinds are not part of Kubernetes itself, and you install them separately.

Recent releases also have a Workload API for groups of Pods that must be placed together, such as gang scheduling for batch and machine-learning jobs. It sits behind feature gates and belongs to the scheduling topics, not to this section.

## Where the manifests live

A real application needs several objects: a Deployment, a Service, a ConfigMap, perhaps storage. Keep them together in one of these ways.

| Way | How | Good for |
|---|---|---|
| One file | several objects separated by `---` | a small app; order does not matter |
| One directory | one file per object, `kubectl apply -f dir/` | a service with several parts |
| A URL | `kubectl apply -f https://...` pointing at a repository | sharing a ready-made setup |

Two outside tools build on this: **Helm** packages manifests as charts with parameters, and **Kustomize** edits manifests by overlay without templates (it is also built into `kubectl`). A pipeline usually runs one of them; the [Deployments]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}) module of the CI/CD course shows where they fit.

> **Key idea:** a workload resource is a promise that a controller keeps: it creates, replaces and removes Pods to match your description. A Deployment is the kind for stateless apps, and it works through ReplicaSets that in turn make the Pods.

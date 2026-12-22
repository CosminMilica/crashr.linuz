---
title: "Cloud controllers"
order: 4
level: architecture
summary: "What the cloud-controller-manager does for a cluster that runs on a cloud: node, route and service controllers, why they are split from the core, and the access they need."
topics: ["cloud-controller-manager", "node controller", "route controller", "service controller"]
takeaways:
  - "The cloud-controller-manager keeps provider-specific code out of the core, so providers release on their own pace."
  - "It runs three loops: Node, Route and Service."
  - "The node controller stamps the cloud ID and labels on a Node and deletes the Node object if the cloud says the server is gone."
  - "The Service controller creates and removes the provider load balancers for Services that need one."
  - "A cluster on your own premises or a laptop has no CCM; on a cloud you install the one your provider supplies."
---

## Why cloud code is kept apart

Kubernetes wants to run on public, private and hybrid clouds without being tied to any of them. A cluster that runs in a cloud still has to ask that cloud for things: is this server still alive, where does traffic to this Service enter, which route reaches the Pods on that node. Code that talks to one provider's API does not belong in the core control plane.

So that code lives in its own component, the **cloud-controller-manager** (CCM). It lets you link your cluster to the provider's API, and it separates the parts that talk to the cloud from the parts that only talk to the cluster. Providers can release features at their own pace instead of at the pace of Kubernetes. The component is marked beta since v1.11.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="The cloud-controller-manager sits between the kube-apiserver and the cloud provider's API. It contains three controllers. The node controller reads and updates Node objects and asks the cloud about virtual machines. The route controller sets up routes in the cloud network. The service controller creates and removes load balancers for Services.">
    <defs><marker id="ccm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 88H250" marker-end="url(#ccm-head)" />
    <path class="edge" d="M250 112H190" marker-end="url(#ccm-head)" />
    <path class="edge" d="M475 71H540" marker-end="url(#ccm-head)" />
    <path class="edge" d="M475 116H540" marker-end="url(#ccm-head)" />
    <path class="edge" d="M475 161H540" marker-end="url(#ccm-head)" />
    <g class="node node--call"><rect x="10" y="75" width="180" height="50" rx="8" /><text x="100" y="100">kube-apiserver</text></g>
    <g class="node node--proc"><rect x="250" y="12" width="250" height="176" rx="8" /><text x="375" y="32">cloud-controller-manager</text></g>
    <g class="node node--muted"><rect x="268" y="52" width="207" height="38" rx="8" /><text x="371" y="71">node controller</text></g>
    <g class="node node--muted"><rect x="268" y="97" width="207" height="38" rx="8" /><text x="371" y="116">route controller</text></g>
    <g class="node node--muted"><rect x="268" y="142" width="207" height="38" rx="8" /><text x="371" y="161">service controller</text></g>
    <g class="node node--ok"><rect x="540" y="52" width="170" height="38" rx="8" /><text x="625" y="71">machines</text></g>
    <g class="node node--ok"><rect x="540" y="97" width="170" height="38" rx="8" /><text x="625" y="116">network routes</text></g>
    <g class="node node--ok"><rect x="540" y="142" width="170" height="38" rx="8" /><text x="625" y="161">load balancers</text></g>
  </svg>
  <figcaption>The CCM is a bridge: it reads objects from the API server and turns them into calls to the cloud provider</figcaption>
</figure>

## What is in it

The CCM is part of the control plane and runs as several replicas, normally as containers in Pods. Like the controller manager, it packs several independent loops into a single binary and a single process, and you can run more than one copy to spread load or tolerate failure. You can also run it as an addon instead of as part of the control plane.

It only runs controllers that depend on the cloud. A cluster on your own premises, or on a laptop, has no CCM. Its three controllers:

| Controller | Purpose | Reads and writes |
|---|---|---|
| **Node** | keeps Node objects in line with the servers in your cloud account | Node objects (full access) |
| **Route** | configures routes in the cloud network so containers on different nodes can reach each other; on some providers it also hands out blocks of IP addresses for the Pod network | reads Nodes |
| **Service** | creates, updates and deletes the provider's load balancers, addresses and health checks for Services that need them | reads Services, updates their status |

### What the node controller does

When a new server appears in your cloud account and its kubelet registers, the node controller fills in the cloud side of the Node object:

1. stores the server's unique ID from the cloud API on the Node;
2. adds labels and annotations with cloud information, such as the region and available resources;
3. reads the node's hostname and network addresses;
4. checks health: if a node stops responding, it asks the cloud whether the server was deactivated, deleted or terminated, and if so deletes the Node object from the cluster.

On some providers the health check lives in a second controller, the node lifecycle controller.

The shared node controller can also keep extra cloud-reported labels up to date on nodes that are already initialized. That is alpha in v1.38, behind the `CloudNodeAdditionalLabelsReconciliation` feature gate, which is off by default, so by default these labels are only applied when a node is first set up. With the gate on, the provider's values win: if a user or another controller changes the same label key, the next reconciliation overwrites it, so decide who owns those labels first. Reconciling a label never moves running Pods.

## The access it needs

A CCM is a client of the API server like any other, and it should have only the access its loops need. In RBAC terms:

| Object | Verbs | Why |
|---|---|---|
| Nodes | get, list, create, update, patch, watch, delete | the node controller manages them fully |
| `nodes/status` | patch | publish cloud-derived status |
| Services | list, get, watch, patch, update | the service controller follows Services |
| `services/status` | patch, update | write the load balancer address back |
| Events | create, patch, update | record what it did |
| ServiceAccounts | create | its own secure operation |
| PersistentVolumes | get, list, update, watch | volume-related lookups and updates |

The route controller only needs `get` on Nodes. For how RBAC rules work, see [RBAC objects]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}).

## Writing one

A provider integrates by implementing the `CloudProvider` Go interface from the `kubernetes/cloud-provider` library. The Node, Route and Service controllers that every provider shares, with their scaffolding, are part of Kubernetes core; the provider-specific code lives outside it. If you need a CCM you rarely write one: you install the one that your cloud provides.

> **Key idea:** the cloud-controller-manager is the control plane component that holds the cloud-specific loops: its node, route and service controllers keep Node objects, network routes and load balancers in step with the cluster, and a cluster that does not run on a cloud has none.

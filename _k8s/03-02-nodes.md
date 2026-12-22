---
title: "Nodes"
order: 2
level: architecture
summary: "How a machine becomes a Node object, how the cluster notices it is gone and what it does about its Pods: registration, cordon, status, heartbeats and the node controller."
topics: ["Node", "kubelet", "cordon", "node controller"]
takeaways:
  - "A Node object stands for a machine; the kubelet self-registers it, and the name must stay tied to the same machine."
  - "`kubectl cordon` stops new Pods landing on a node; `kubectl drain` also evicts the rest (`--ignore-daemonsets` for DaemonSets)."
  - "Heartbeats are updates to the node status and to a Lease named after the node in `kube-node-lease`."
  - "A silent node goes `Ready=Unknown`, is tainted, and its Pods are evicted after 5 minutes by default."
  - "Eviction is rate-limited per zone: it stops in small clusters when 55% of a zone is unhealthy, and when every zone is unhealthy."
---

## A Node is an object that stands for a machine

A node is a virtual or physical machine that runs Pods. In the API it is a **Node** object, one per machine, and the control plane manages the machine through that object. A learning cluster may have one node; real clusters have many.

There are two ways a Node object appears:

| Way | How | When |
|---|---|---|
| **Self-registration** | the kubelet creates its own Node object when it starts | the default, used by most installers |
| **Manual** | you create the Node object yourself and start the kubelet with `--register-node=false` | rare; you must fill in capacity yourself |

After creation, the control plane checks that the Node is valid, then waits for a kubelet that matches its `metadata.name` and is healthy. A node that is not healthy is ignored for all cluster work until it is. Kubernetes keeps the object of an invalid node and keeps checking it: you, or a controller, must delete the object to stop that.

A Node name must be a valid DNS subdomain name, and it is unique: no two nodes may share a name at once. Kubernetes assumes that the same name means the same machine, with the same network settings, disk and labels. If you change a machine significantly, delete its Node object first and let it register again.

> **Note:** node labels, like node taints, are applied at registration. If you restart a kubelet with new `--node-labels` but the same node name, the labels do not change. Re-register the node, which also drains and reschedules its Pods.

### What a self-registering kubelet is told

| Kubelet flag | Purpose |
|---|---|
| `--register-node` | register with the API server (default true) |
| `--kubeconfig` | credentials the kubelet uses to authenticate to the API server |
| `--cloud-provider` | how to ask a cloud provider for metadata about this node |
| `--node-ip` | the node's IP address, one per address family (default: its default IPv4 address, else IPv6) |
| `--node-labels` | labels to put on the Node when it registers |
| `--register-with-taints` | taints to put on the Node when it registers, as `key=value:effect` |
| `--node-status-update-frequency` | how often the kubelet posts the node status |

With the Node authorization mode and the NodeRestriction admission plugin on, a kubelet may only create and change its own Node object. The security side of this is in [Kubelet & nodes]({{ site.baseurl }}{% link _ctr/08-03-kubelet-and-nodes.md %}).

## Looking at and shaping a node

```
$ kubectl get nodes -o wide
$ kubectl describe node worker-1
$ kubectl cordon worker-1
$ kubectl uncordon worker-1
```

`kubectl describe node` prints the status of the node (below). You can change a Node object whatever the `--register-node` setting: add labels, mark it unschedulable, and set its **role** with a label of the form `node-role.kubernetes.io/<role>`. Kubernetes ignores the value of that label; by convention you repeat the role name.

**Cordon** marks a node unschedulable. The scheduler stops placing new Pods on it, but the Pods already there keep running. Use it before a reboot or other maintenance, and `kubectl uncordon` to undo it. DaemonSet Pods tolerate an unschedulable node, because they are node-local services that should stay while the other workloads are drained away. `kubectl drain` goes one step further: it cordons the node and then evicts its Pods (a DaemonSet needs `--ignore-daemonsets`).

Labels on Nodes work together with node selectors on Pods to restrict where a Pod may run. How the scheduler uses them is in the Scheduling section.

## Status and heartbeats

A Node's `status` holds four things:

| Part | Holds |
|---|---|
| Addresses | hostname and IP addresses |
| Conditions | health signals such as `Ready` |
| Capacity and Allocatable | how much CPU, memory and how many Pods the node has, and how much of that Pods may use |
| Info | machine facts such as kernel and kubelet versions |

The cluster needs to know whether a node is alive, so each node sends **heartbeats** in two forms:

- updates to the node's `.status`;
- updates to a **Lease** object with the same name as the node, in the `kube-node-lease` namespace. The Leases module covers it.

## The node controller

The **node controller** is a control-plane controller that looks after nodes. It has three jobs.

| Job | What it does |
|---|---|
| Address ranges | gives a CIDR block to the node at registration, if CIDR assignment is on |
| Cloud sync | on a cloud, asks the provider whether the VM of an unhealthy node still exists, and deletes the Node object if it does not |
| Health | watches heartbeats and reacts when they stop |

By default it checks every node every 5 seconds (`--node-monitor-period` on the controller manager). When a node goes silent:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="A node goes through three steps when its heartbeats stop. A node with Ready condition True stops sending heartbeats. The node controller sets its Ready condition to Unknown. If the node is still unreachable, the node controller starts evicting its Pods, by default 5 minutes after marking the node Unknown. The node controller also adds taints for the problem, so the scheduler places no new Pods there.">
    <defs><marker id="nodes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 50H290" marker-end="url(#nodes-head)" />
    <path class="edge" d="M430 50H570" marker-end="url(#nodes-head)" />
    <text class="edge-label" x="220" y="36">no heartbeats</text>
    <text class="edge-label" x="500" y="36">5 min later</text>
    <g class="node node--ok"><rect x="10" y="25" width="140" height="50" rx="8" /><text x="80" y="50">Ready</text></g>
    <g class="node node--call"><rect x="290" y="25" width="140" height="50" rx="8" /><text x="360" y="50">Unknown</text></g>
    <g class="node node--muted"><rect x="570" y="25" width="140" height="50" rx="8" /><text x="640" y="50">evicting</text></g>
    <g class="node node--call"><rect x="230" y="100" width="260" height="40" rx="8" /><text x="360" y="120">taints block new Pods</text></g>
    <path class="edge" d="M360 75V100" marker-end="url(#nodes-head)" />
  </svg>
  <figcaption>The node controller marks the node Unknown, taints it, and only evicts Pods after a grace period</figcaption>
</figure>

1. It sets the node's `Ready` condition to `Unknown`.
2. If the node stays unreachable, it triggers **API-initiated eviction** of all the node's Pods. By default it waits 5 minutes after marking the node `Unknown` before the first eviction request.
3. It adds **taints** for problems such as unreachable or not ready, so the scheduler places no new Pods on an unhealthy node. It also evicts Pods from nodes with a `NoExecute` taint, unless the Pod tolerates it.

### Eviction rate limits

Evicting many Pods at once is risky: if the control plane just lost its network, "unhealthy" nodes may be perfectly fine. So the controller limits itself. Normally it evicts at `--node-eviction-rate` (default 0.1 per second), which is at most one node's Pods every 10 seconds. It works per availability zone:

| Situation in a zone | Eviction behaviour |
|---|---|
| fewer unhealthy nodes than `--unhealthy-zone-threshold` (default 0.55 of the zone) | normal rate |
| at least that fraction unhealthy, small cluster (at most `--large-cluster-size-threshold` nodes, default 50) | evictions stop |
| at least that fraction unhealthy, larger cluster | rate drops to `--secondary-node-eviction-rate` (default 0.01 per second) |
| every node in the zone unhealthy | normal rate: the workload should move to the other zones |
| every node in every zone unhealthy | no evictions: the controller assumes its own connection is the problem |

The per-zone logic exists because one zone can be cut off from the control plane while the others are fine. A cluster that spans several availability zones can move work away from a failed zone; a single-zone cluster gets none of this special handling.

## Capacity and the scheduler

The Node object records capacity. A self-registering node reports it; for a node you create by hand you must set it. The scheduler guarantees that the sum of the requests of the containers on a node does not exceed its capacity. That sum covers containers the kubelet manages. Containers started directly by the runtime and processes outside the kubelet's control are not counted, so reserve resources for system daemons in the kubelet configuration if the node runs other things. Requests themselves are in the Requests, limits & quotas section.

> **Key idea:** a node is a Node object that its kubelet registers and keeps alive with heartbeats; when they stop, the node controller marks it Unknown, taints it and, after a grace period and under a rate limit that is aware of zones, evicts its Pods.

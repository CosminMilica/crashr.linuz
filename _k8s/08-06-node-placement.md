---
title: "Node placement"
order: 6
level: stateful-daemon
summary: "How daemon Pods reach their nodes: node selection, the node-affinity trick of the DaemonSet controller, the automatic tolerations, priority, ways to reach a daemon, and when not to use a DaemonSet."
topics: ["nodeSelector", "tolerations", "priorityClassName", "hostPort"]
takeaways:
  - "Without extra fields a DaemonSet runs on every node; use `nodeSelector` or node affinity in the template to narrow it."
  - "The controller creates each Pod pinned to its node by affinity, and the normal scheduler places it."
  - "Set a high `priorityClassName` for important daemons, or they may stay pending on a full node."
  - "Tolerations for not-ready, unreachable, pressure and cordoned taints are added, so a network agent can start on a not-ready node."
  - "To reach daemons, push data out, use a `hostPort`, a headless Service or a normal Service."
---

## Which nodes

Without any extra field, a DaemonSet runs on every node. To limit it, use the normal Pod scheduling fields in the Pod template:

| Template field | Effect |
|---|---|
| `spec.nodeSelector` | only nodes with these labels get a Pod |
| `spec.affinity.nodeAffinity` | the same with expressions (`In`, `NotIn`, `Exists`...) |

```yaml
    spec:
      nodeSelector:
        disktype: ssd
```

A label change on a node takes effect immediately: label a node `disktype=ssd` and it gets the Pod, remove the label and the Pod is deleted. The fields are explained in the Scheduling section.

## How the Pod lands on its node

The DaemonSet controller does not bind Pods itself. For each eligible node it creates a Pod whose node affinity points at exactly that node, and the scheduler does the rest.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Four steps. The DaemonSet controller finds an eligible node. It creates a Pod with node affinity on the field metadata.name equal to that node. The default scheduler sees the affinity and binds the Pod to the node. The kubelet on the node starts the containers.">
    <defs><marker id="plc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="6" y="20" width="150" height="50" rx="6" /><text x="81" y="38">DaemonSet</text><text x="81" y="56">controller</text></g>
    <g class="node node--proc"><rect x="186" y="20" width="150" height="50" rx="6" /><text x="261" y="38">Pod pinned</text><text x="261" y="56">to node-b</text></g>
    <g class="node node--call"><rect x="366" y="20" width="150" height="50" rx="6" /><text x="441" y="38">default</text><text x="441" y="56">scheduler</text></g>
    <g class="node node--ok"><rect x="546" y="20" width="148" height="50" rx="6" /><text x="620" y="38">kubelet on</text><text x="620" y="56">node-b</text></g>
    <path class="edge" d="M156 45H184" marker-end="url(#plc-head)" />
    <path class="edge" d="M336 45H364" marker-end="url(#plc-head)" />
    <path class="edge" d="M516 45H544" marker-end="url(#plc-head)" />
    <text class="edge-label" x="81" y="110">1 picks a node</text>
    <text class="edge-label" x="261" y="110">2 creates the Pod</text>
    <text class="edge-label" x="441" y="110">3 binds it</text>
    <text class="edge-label" x="620" y="110">4 runs it</text>
  </svg>
  <figcaption>The controller chooses the node, the scheduler binds the Pod</figcaption>
</figure>

The controller keeps your own `nodeAffinity` for deciding which nodes are eligible, but on the Pod it creates it replaces that affinity with a match on the field `metadata.name` of the chosen node. Because the normal scheduler is involved, the usual rules apply: if the node is full, the scheduler may preempt lower-priority Pods to make room.

> **Note:** if the daemon is important, set `priorityClassName` in the template to a high-priority class. Otherwise, on a full node, the daemon Pod may stay pending while the applications keep the space. Priority and preemption belong to the Scheduling section. You can also name another scheduler with `schedulerName`.

## Tolerations added for you

Nodes get **taints** that repel Pods: a node that is not ready, under memory pressure or cordoned (marked unschedulable). The controller adds tolerations to every daemon Pod so that it still runs there.

| Taint key | Effect | What it means for the daemon |
|---|---|---|
| `node.kubernetes.io/not-ready` | `NoExecute` | it can run on, and is not evicted from, a node that is not ready |
| `node.kubernetes.io/unreachable` | `NoExecute` | the same for a node the control plane cannot reach |
| `node.kubernetes.io/disk-pressure` | `NoSchedule` | it may start on a node with disk pressure |
| `node.kubernetes.io/memory-pressure` | `NoSchedule` | the same for memory pressure |
| `node.kubernetes.io/pid-pressure` | `NoSchedule` | the same for process pressure |
| `node.kubernetes.io/unschedulable` | `NoSchedule` | it may run on a cordoned node |
| `node.kubernetes.io/network-unavailable` | `NoSchedule` | added only when the Pod uses `hostNetwork: true` |

The reason is a deadlock the cluster would otherwise have. A node becomes ready only when its network works, and the network agent is a daemon Pod. If the agent needed a ready node, it could never start, and the node would never become ready. Add your own tolerations to the template when the daemon must also run on nodes with custom taints, such as a pool reserved for one team.

## Reaching the daemons

A daemon has no replica number and the application usually does not call it. If it must be reached, there are four patterns.

| Pattern | How | Good for |
|---|---|---|
| **Push** | the daemon sends its data out (to a log store, a metrics database) and has no clients | collectors and agents; the most common |
| **Node IP and known port** | the Pod uses a `hostPort`, clients know the node addresses and the port | a local agent that Pods on the same node call |
| **DNS** | a headless Service with the same selector; clients read all the addresses | clients that need every daemon |
| **Service** | a normal Service with the same selector reaches one random daemon; a traffic policy that keeps traffic on the same node limits it to the local one | a daemon used by any client, or by Pods on its own node |

## When not to use a DaemonSet

| Option | Verdict |
|---|---|
| Start the daemon with systemd on the node | works, but loses the common tools: no Pod template, no `kubectl logs`, no resource limits through the same config |
| Create bare Pods with a fixed node | nothing replaces them when a node fails or is rebuilt; use a DaemonSet |
| Static Pods (files watched by the kubelet) | the kubelet restarts them without the API server, which is why the control plane uses them to bootstrap; kubectl cannot manage them |
| Deployment | use it for frontends and APIs, where the count matters and the node does not |

The choice between the three workload kinds in this section:

| You need | Use |
|---|---|
| N interchangeable replicas | Deployment |
| N members with names, order and their own disks | StatefulSet |
| one Pod on each (or each selected) node | DaemonSet |

Static Pods are covered in the Pods section.

> **Key idea:** a DaemonSet's controller creates one Pod per eligible node with node affinity pinned to that node, and adds tolerations so daemons run even on nodes that are not ready or are cordoned; limit the nodes with `nodeSelector` or affinity, and give important daemons a high priority.

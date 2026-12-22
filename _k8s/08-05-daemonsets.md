---
title: "DaemonSets"
order: 5
level: stateful-daemon
summary: "The DaemonSet kind: one Pod per node for agents and node-level services, a minimal manifest, the fields that matter, rolling updates with maxUnavailable and maxSurge, and deleting without stopping the Pods."
topics: ["DaemonSet", "updateStrategy", "maxSurge", "cascade=orphan"]
takeaways:
  - "A DaemonSet has no `replicas`: it runs one Pod on every matching node, including nodes that join later."
  - "Typical uses are log collectors, node monitoring agents, storage daemons and networking agents."
  - "`maxUnavailable` (default 1) and `maxSurge` (default 0) tune the rolling update, and they cannot both be 0."
  - "With `maxSurge` above 0 a node briefly runs two copies, which a daemon bound to a host port may not tolerate."
  - "Set requests and limits: the cost repeats on every node, and `--cascade=orphan` lets you rebuild a DaemonSet without a gap."
---

## One Pod on every node

Some programs belong to the **node**, not to the application: a log shipper that reads the node's log files, a metrics exporter for the machine, a storage daemon, the pieces of the cluster network. You want exactly one copy on each node, and a copy on every node that joins later.

A **DaemonSet** does that. There is no `replicas` field: the number of Pods follows the number of matching nodes.

- A node joins the cluster: a Pod is created on it.
- A node leaves: its Pod is garbage collected.
- You delete the DaemonSet: the Pods it created are deleted too.

| Typical DaemonSet | Why per node |
|---|---|
| log collector | reads the log files of the containers on that node |
| node monitoring agent | measures that machine |
| storage daemon | provides volumes on that node |
| networking agent | makes Pod networking work on that node |

## A minimal manifest

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-stats
  labels:
    app: node-stats
spec:
  selector:
    matchLabels:
      app: node-stats
  template:
    metadata:
      labels:
        app: node-stats
    spec:
      containers:
        - name: exporter
          image: prom/node-exporter:v1.9.1
          ports:
            - name: metrics
              containerPort: 9100
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 128Mi
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="A DaemonSet named node-stats creates one Pod on each of three nodes: node-a, node-b and node-c. A fourth node, node-d, joins later and gets a Pod too.">
    <defs><marker id="dms-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="6" width="680" height="34" rx="6" /><text x="350" y="23">DaemonSet node-stats</text></g>
    <g class="node node--muted"><rect x="10" y="100" width="150" height="34" rx="6" /><text x="85" y="117">node-a</text></g>
    <g class="node node--muted"><rect x="190" y="100" width="150" height="34" rx="6" /><text x="265" y="117">node-b</text></g>
    <g class="node node--muted"><rect x="370" y="100" width="150" height="34" rx="6" /><text x="445" y="117">node-c</text></g>
    <g class="node node--ok"><rect x="550" y="100" width="140" height="34" rx="6" /><text x="620" y="117">node-d (new)</text></g>
    <path class="edge" d="M85 40V98" marker-end="url(#dms-head)" />
    <path class="edge" d="M265 40V98" marker-end="url(#dms-head)" />
    <path class="edge" d="M445 40V98" marker-end="url(#dms-head)" />
    <path class="edge" d="M620 40V98" marker-end="url(#dms-head)" />
    <text class="edge-label" x="350" y="160">each arrow is one Pod on that node</text>
  </svg>
  <figcaption>The Pod count is decided by the nodes, not by a replicas field</figcaption>
</figure>

## The rules of the spec

| Field | Rule |
|---|---|
| `metadata.name` | a valid DNS subdomain name |
| `spec.selector` | required; must match the labels in `template.metadata.labels`, or the API rejects the object; it cannot be changed after creation, because changing it would orphan Pods |
| `spec.template` | a normal Pod template |
| `template.spec.restartPolicy` | must be `Always` (the default when you leave it out) |
| `spec.minReadySeconds` | how long a new Pod must stay ready to count as available, default 0 |
| `spec.revisionHistoryLimit` | how many old revisions to keep for rollback, default 10 |

Give the Pod requests and limits, as above. A daemon runs on every node, so its cost is multiplied by the node count, and an agent without limits can starve the applications beside it.

## Updating

If you change the labels of a node, the DaemonSet reacts at once: it adds Pods to nodes that now match and removes them from nodes that no longer do (the next module shows how nodes are selected). If you change the template, `spec.updateStrategy` decides what happens.

| Type | Behaviour |
|---|---|
| `RollingUpdate` (default) | Pods are replaced node by node |
| `OnDelete` | a Pod is replaced only when you delete it |

The rolling update has two knobs, both a number or a percentage:

| Field | Default | Meaning |
|---|---|---|
| `rollingUpdate.maxUnavailable` | 1 | how many nodes may be without a working daemon Pod during the update |
| `rollingUpdate.maxSurge` | 0 | how many nodes may run an extra, updated Pod next to the old one |

They cannot both be 0. With the defaults, the old Pod on a node is stopped before its replacement starts, so that node has a short gap. With `maxSurge` above 0, the new Pod starts first and the old one is deleted when the new one is available. Surge needs care: for a moment a node runs two copies of the daemon, and a daemon that binds a host port or uses much memory may not tolerate it.

```yaml
spec:
  minReadySeconds: 10
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 10%
```

Watch the update, and undo it, with the same commands as for a Deployment:

```
kubectl rollout status daemonset/node-stats
kubectl rollout undo daemonset/node-stats
```

> **Note:** when a **new node** joins, its Pod is made from the DaemonSet's current template, even if a node of the same name existed before. You can edit the Pods of a DaemonSet, but Pods allow few fields to change, so the template is the way to change a daemon.

## Deleting without stopping

`kubectl delete daemonset node-stats` removes the Pods too. With `--cascade=orphan` the Pods are left running on the nodes. If you create a new DaemonSet with the same selector afterwards, it adopts them, and replaces them only if they differ from its template, following its `updateStrategy`. This is how you rename or rebuild a DaemonSet without a gap in the monitoring.

> **Key idea:** a DaemonSet keeps one Pod on every matching node, with no `replicas` field; update it with `RollingUpdate` and tune `maxUnavailable` and `maxSurge`, and set resource limits because the cost repeats on every node.
